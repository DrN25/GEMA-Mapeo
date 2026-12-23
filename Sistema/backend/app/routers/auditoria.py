import os
import io
import json
import shutil
import math
import openpyxl
import gc
import time
import traceback
import uuid
from datetime import datetime
from collections import Counter, defaultdict
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks, Form, Query
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse, JSONResponse, FileResponse
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.chart import BarChart, Reference
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.cell_range import CellRange

from typing import Optional
from app import models
from app.auth.dependencies import get_optional_current_user
from app.database import get_db
from app.utils.validator import validate_bulk_excel, AuditCancelledError
from app.core.catalogs import MANDATORY_COLS_COUNT
from app.services.audit_index import ensure_incident_index, list_history_indexed, query_incident_page

router = APIRouter()
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
uploads_dir = os.path.join(BASE_DIR, "uploads")

# --- SISTEMA CENTRALIZADO (SSOT) DE REGLAS DE VALIDACIÓN GEOMECÁNICA ---
from app.core.rules import RULES_REGISTRY, CATEGORIES_REGISTRY, get_rules_catalog_data
from app.core.audit_helpers import (
    safe_int,
    safe_float,
    get_safe_sheet_name,
    safe_replace,
    get_incidence_category_name,
    aggregate_audit_metrics,
)
from app.core.excel_styles import (
    get_styles,
    make_wo_cell,
    wb_to_temp_file_response,
)

from app.services.audit_excel_exporter import generar_excel_reporte_core  # noqa: F401,E402

# --- Helpers de cancelación cooperativa y lock de concurrencia ---
# El pipeline valida en loop con pandas; para poder abortarlo desde la UI se usa un
# flag de cancelación por audit_id que el validator revisa periódicamente, y un lock
# global que impide lanzar dos auditorías pesadas simultáneas en la misma instancia.

def _cancel_flag_path(audit_id: str) -> str:
    return os.path.join(uploads_dir, "history", f"{audit_id}.cancel")

def _lock_file_path() -> str:
    return os.path.join(uploads_dir, "history", "processing.lock")

def _is_cancelled(audit_id: str) -> bool:
    return os.path.exists(_cancel_flag_path(audit_id))

def _cleanup_audit_files(audit_id: str) -> None:
    history_dir = os.path.join(uploads_dir, "history")
    for suffix in [".xlsx", "_diagnostico.json", "_diagnostico.json.idx.sqlite", "_compact.json", "_reporte_completo.xlsx", "_reporte_admin.xlsx", "_reporte_standard.xlsx", ".cancel"]:
        p = os.path.join(history_dir, f"{audit_id}{suffix}")
        for attempt in range(3):
            try:
                os.remove(p)
                break
            except OSError:
                if attempt == 2:
                    break
                time.sleep(0.3)  # reintentar: en Windows puede estar momentáneamente bloqueado

_INPROC_LOCK = None


def _get_inproc_lock():
    global _INPROC_LOCK
    if _INPROC_LOCK is None:
        import threading
        _INPROC_LOCK = threading.Lock()
    return _INPROC_LOCK


def _is_pid_alive(pid) -> bool:
    if not pid or not isinstance(pid, int) or pid <= 0:
        return True
    if os.name == "nt":
        import ctypes
        PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
        STILL_ACTIVE = 259
        handle = ctypes.windll.kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
        if not handle:
            return ctypes.windll.kernel32.GetLastError() == 5
        try:
            exit_code = ctypes.c_ulong()
            ok = ctypes.windll.kernel32.GetExitCodeProcess(handle, ctypes.byref(exit_code))
            return bool(ok and exit_code.value == STILL_ACTIVE)
        finally:
            ctypes.windll.kernel32.CloseHandle(handle)
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True


def _acquire_lock(audit_id: str) -> bool:
    lock_path = _lock_file_path()
    history_dir = os.path.join(uploads_dir, "history")
    with _get_inproc_lock():
        if os.path.exists(lock_path):
            try:
                with open(lock_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                old_audit_id = data.get("audit_id")
                old_pid = data.get("pid")
                compact_path = os.path.join(history_dir, f"{old_audit_id}_compact.json") if old_audit_id else None
                report_done_path = os.path.join(history_dir, f"{old_audit_id}_reporte_completo.xlsx") if old_audit_id else None
                compact_is_error = False
                if compact_path and os.path.exists(compact_path):
                    try:
                        with open(compact_path, "r", encoding="utf-8") as cf:
                            compact_is_error = json.load(cf).get("status") == "error"
                    except Exception:
                        pass

                # 1. Si la auditoría anterior fue cancelada o tiene el flag .cancel
                if old_audit_id and _is_cancelled(old_audit_id):
                    _cleanup_audit_files(old_audit_id)
                # 2. Si el proceso dueño del lock murió
                elif old_pid is not None and not _is_pid_alive(old_pid):
                    pass
                # 3. Si la auditoría anterior terminó TODO el pipeline (incluyendo paso 5) o falló con error
                elif old_audit_id and ((report_done_path and os.path.exists(report_done_path)) or compact_is_error):
                    pass
                # 4. Si no existe ningún archivo de trabajo de la auditoría anterior (proceso huérfano)
                elif old_audit_id and not os.path.exists(os.path.join(history_dir, f"{old_audit_id}.xlsx")) and not os.path.exists(os.path.join(history_dir, f"{old_audit_id}_diagnostico.json")):
                    pass
                else:
                    age = time.time() - data.get("started_at", 0)
                    if age < 3 * 3600:
                        return False
            except Exception:
                pass
            try:
                if os.path.exists(lock_path):
                    os.remove(lock_path)
            except OSError:
                pass
        try:
            fd = os.open(lock_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump({"audit_id": audit_id, "pid": os.getpid(), "started_at": time.time()}, f)
            return True
        except FileExistsError:
            return False


def _release_lock(audit_id: str = None) -> None:
    lock_path = _lock_file_path()
    with _get_inproc_lock():
        try:
            if os.path.exists(lock_path):
                if audit_id is None:
                    os.remove(lock_path)
                else:
                    with open(lock_path, "r", encoding="utf-8") as f:
                        data = json.load(f)
                    if data.get("audit_id") == audit_id:
                        os.remove(lock_path)
        except Exception:
            pass


def run_bulk_pipeline_with_id(file_path: str, audit_id: str, original_filename: str = None, proyecto: str = "ferrobamba", column_config: dict = None):
    """Despacha el pipeline completo (pasos 1..5) al proceso hijo aislado y libera el lock al finalizar."""
    from app.core.audit_executor import submit_heavy_sync, worker_run_bulk_pipeline

    try:
        submit_heavy_sync(
            worker_run_bulk_pipeline,
            file_path,
            audit_id,
            original_filename,
            proyecto,
            uploads_dir,
            column_config,
        )
    except Exception as e:
        print(f"[-] [AUDITORÍA {audit_id}] Error en ejecutor aislado: {e}")
        traceback.print_exc()
        history_dir = os.path.join(uploads_dir, "history")
        os.makedirs(history_dir, exist_ok=True)
        compact_json_out = os.path.join(history_dir, f"{audit_id}_compact.json")
        error_data = {
            "audit_id": audit_id,
            "status": "error",
            "fecha_auditoria": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "nombre_archivo": original_filename or os.path.basename(file_path),
            "error_message": str(e),
            "familia1": {"total_discontinuidades": 0},
            "familia2": {"total_vacios": 0, "total_advertencias": 0, "total_alertas": 0},
        }
        try:
            err_tmp = compact_json_out + ".tmp"
            with open(err_tmp, "w", encoding="utf-8") as f:
                json.dump(error_data, f, ensure_ascii=False)
            safe_replace(err_tmp, compact_json_out)
            pub_tmp = os.path.join(uploads_dir, "resumen_geomecanico_ligero.json.tmp")
            shutil.copyfile(compact_json_out, pub_tmp)
            safe_replace(pub_tmp, os.path.join(uploads_dir, "resumen_geomecanico_ligero.json"))
        except Exception:
            pass
    finally:
        _release_lock(audit_id)

@router.post("/geomecanica/cancelar")
def cancelar_auditoria(audit_id: str = None):
    """
    Cancela cooperativamente una auditoría en curso: crea un flag que el pipeline
    revisa periódicamente (en el loop de validación y entre pasos) para abortar
    y limpiar los archivos parciales.
    """
    if not audit_id:
        lock_path = _lock_file_path()
        if os.path.exists(lock_path):
            try:
                with open(lock_path, "r", encoding="utf-8") as f:
                    audit_id = json.load(f).get("audit_id")
            except Exception:
                pass
        if not audit_id:
            # Si no hay lock ni audit_id, liberar cualquier lock residual
            _release_lock()
            return {"status": "cancelado", "audit_id": None}

    with open(_cancel_flag_path(audit_id), "w", encoding="utf-8") as f:
        f.write("1")
    # No borrar el flag .cancel aquí: el worker lo leerá en su siguiente checkpoint y limpiará sus archivos.
    return {"status": "cancelando", "audit_id": audit_id}

@router.post("/geomecanica/importar-excel-bulk")
async def importar_excel_bulk(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    proyecto: str = Form("ferrobamba"),
    config_json: str = Form(None),
):
    column_config = None
    if config_json:
        try:
            parsed_cfg = json.loads(config_json)
            if isinstance(parsed_cfg, dict):
                column_config = parsed_cfg
        except Exception:
            column_config = None
    safe_name = os.path.basename(file.filename or "")
    if not safe_name.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Formato no soportado. Solo se aceptan archivos .xlsx (Excel 2007+).")
    audit_id = f"audit_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
    history_dir = os.path.join(uploads_dir, "history")
    os.makedirs(history_dir, exist_ok=True)

    if not _acquire_lock(audit_id):
        raise HTTPException(
            status_code=409,
            detail="Ya hay una revisión en proceso en el servidor. Espera a que termine o cancélala antes de subir otro archivo."
        )

    try:
        file_path = os.path.join(history_dir, f"{audit_id}.xlsx")

        def _save_and_check():
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
            wb_check = openpyxl.load_workbook(file_path, read_only=True)
            try:
                return wb_check.sheetnames
            finally:
                wb_check.close()

        try:
            sheet_names = await run_in_threadpool(_save_and_check)
            is_report = any("DASHBOARD" in s.upper() or "ERRORES" in s.upper() or "INCIDENCIAS" in s.upper() for s in sheet_names)
            if is_report:
                try:
                    os.remove(file_path)
                except OSError:
                    pass
                raise HTTPException(
                    status_code=400,
                    detail="El archivo cargado es un reporte de revisión generado por el sistema. Por favor, cargue la base de datos geomecánica original con sus celdas de mapeo."
                )
        except HTTPException:
            raise
        except Exception as e:
            try:
                os.remove(file_path)
            except OSError:
                pass
            raise HTTPException(
                status_code=400,
                detail=f"No se pudo leer el archivo Excel. Verifique que no esté corrupto o posea un formato inválido. Detalle: {str(e)}"
            )

        background_tasks.add_task(run_bulk_pipeline_with_id, file_path, audit_id, safe_name, proyecto, column_config)
        return {"status": "procesando", "audit_id": audit_id, "filename": safe_name, "proyecto": proyecto}
    except BaseException:
        _release_lock(audit_id)
        raise

@router.get("/geomecanica/auditorias")
def listar_auditorias():
    history_dir = os.path.join(uploads_dir, "history")

    def _extract(fname: str, meta: dict) -> dict:
        return {
            "audit_id": fname.replace("_compact.json", ""),
            "fecha": meta.get("fecha_auditoria", "Desconocida"),
            "archivo": meta.get("nombre_archivo", "Desconocido.xlsx"),
            "proyecto": meta.get("proyecto", "ferrobamba"),
            "total_filas": meta.get("familia1", {}).get("total_discontinuidades", 0),
            "total_vacios": meta.get("familia2", {}).get("total_vacios", 0),
            "total_advertencias": meta.get("familia2", {}).get("total_advertencias", 0),
            "total_alertas": meta.get("familia2", {}).get("total_alertas", 0),
        }

    return list_history_indexed(history_dir, _extract, lambda x: x["fecha"], reverse=True)

@router.get("/geomecanica/status")
def obtener_status_auditoria(audit_id: str = None):
    """
    Estado canónico y liviano (~200 bytes) de una auditoría para el polling del frontend.
    Reemplaza el uso de /resumen-ligero como chequeo de estado: no carga JSONs grandes.

    Respuestas:
      {"status": "procesando"}   -> el pipeline aún corre (existe el .xlsx subido o el diagnóstico)
      {"status": "listo", "reporte_listo": bool, "nombre_archivo": ..., "fecha_auditoria": ...}
      {"status": "error", "detail": ...}  -> fallo persistido por el pipeline en el compact
      404                             -> el audit_id ya no existe (archivos perdidos por reinicio/redeploy)
    """
    if not audit_id:
        raise HTTPException(status_code=400, detail="Parámetro 'audit_id' requerido.")

    history_dir = os.path.join(uploads_dir, "history")
    excel_file = os.path.join(history_dir, f"{audit_id}.xlsx")
    raw_file = os.path.join(history_dir, f"{audit_id}_diagnostico.json")
    compact_file = os.path.join(history_dir, f"{audit_id}_compact.json")
    reporte_file = os.path.join(history_dir, f"{audit_id}_reporte_completo.xlsx")

    if os.path.exists(compact_file):
        try:
            with open(compact_file, "r", encoding="utf-8") as f:
                meta = json.load(f)
        except Exception:
            meta = {}
        if meta.get("status") == "error":
            return {"status": "error", "detail": meta.get("error_message", "El procesamiento falló en el servidor.")}
        return {
            "status": "listo",
            "reporte_listo": os.path.exists(reporte_file),
            "nombre_archivo": meta.get("nombre_archivo"),
            "fecha_auditoria": meta.get("fecha_auditoria"),
        }

    if os.path.exists(excel_file) or os.path.exists(raw_file):
        return {"status": "procesando"}

    raise HTTPException(
        status_code=404,
        detail="La revisión solicitada ya no existe en el servidor (sus archivos se perdieron, probablemente por un reinicio o redeploy).",
    )

@router.get("/geomecanica/resumen-ligero")
def obtener_resumen_ligero(audit_id: str = None, years: str = None):
    # 1. Resolver rutas de archivos correspondientes
    if audit_id:
        raw_file = os.path.join(uploads_dir, "history", f"{audit_id}_diagnostico.json")
        compact_file = os.path.join(uploads_dir, "history", f"{audit_id}_compact.json")
        excel_file = os.path.join(uploads_dir, "history", f"{audit_id}.xlsx")
        
        # Check first if the compact_file has error status
        if os.path.exists(compact_file):
            try:
                with open(compact_file, "r", encoding="utf-8") as f:
                    meta = json.load(f)
                if meta.get("status") == "error":
                    raise HTTPException(status_code=400, detail=meta.get("error_message", "Error de procesamiento en segundo plano."))
            except HTTPException:
                raise
            except Exception:
                pass

        if not os.path.exists(compact_file) or not os.path.exists(raw_file):
            if os.path.exists(excel_file):
                return JSONResponse(
                    status_code=202, 
                    content={"status": "procesando", "message": "Procesando base de datos masiva y cruzando variables..."}
                )
            raise HTTPException(status_code=404, detail="La revisión solicitada no existe en el servidor.")
    else:
        raw_file = os.path.join(uploads_dir, "diagnostico_geomecanico.json")
        compact_file = os.path.join(uploads_dir, "resumen_geomecanico_ligero.json")
        if not os.path.exists(raw_file) or not os.path.exists(compact_file):
            history_dir = os.path.join(uploads_dir, "history")
            if os.path.exists(history_dir):
                jsons = [f for f in os.listdir(history_dir) if f.endswith("_diagnostico.json") and not f.endswith(".tmp")]
                if jsons:
                    jsons.sort(key=lambda x: os.path.getmtime(os.path.join(history_dir, x)), reverse=True)
                    latest_id = jsons[0].replace("_diagnostico.json", "")
                    raw_file = os.path.join(history_dir, f"{latest_id}_diagnostico.json")
                    compact_file = os.path.join(history_dir, f"{latest_id}_compact.json")
            
            # Check default compact_file for error
            if os.path.exists(compact_file):
                try:
                    with open(compact_file, "r", encoding="utf-8") as f:
                        meta = json.load(f)
                    if meta.get("status") == "error":
                        raise HTTPException(status_code=400, detail=meta.get("error_message", "Error en segundo plano."))
                except HTTPException:
                    raise
                except Exception:
                    pass

            if not os.path.exists(raw_file) or not os.path.exists(compact_file):
                return JSONResponse(
                    status_code=202, 
                    content={"status": "procesando", "message": "Esperando inicialización de datos de revisión..."}
                )

    # 2. FAST PATH: Cargar el reporte compacto directamente si no hay filtros aplicados
    if (not years or years == "TODOS" or years == "") and os.path.exists(compact_file):
        try:
            with open(compact_file, "r", encoding="utf-8") as f:
                meta = json.load(f)
            if meta.get("status") == "error":
                raise HTTPException(status_code=400, detail=meta.get("error_message", "Error en segundo plano."))
            return meta
        except HTTPException:
            raise
        except Exception:
            pass 

    # 3. BAJO DEMANDA / FILTRADO: Procesar dinámicamente si se especificaron años o falla la caché
    with open(raw_file, "r", encoding="utf-8") as f:
        diag = json.load(f)

    meta_nombre = None
    meta_proyecto = diag.get("proyecto")
    if os.path.exists(compact_file):
        try:
            with open(compact_file, "r", encoding="utf-8") as cf:
                cmeta = json.load(cf)
            meta_nombre = cmeta.get("nombre_archivo")
            if not meta_proyecto:
                meta_proyecto = cmeta.get("proyecto")
        except Exception:
            pass

    compact = aggregate_audit_metrics(diag, years_filter=years)
    compact["audit_id"] = audit_id or "default"
    compact["nombre_archivo"] = meta_nombre or os.path.basename(raw_file)
    if meta_proyecto:
        compact["proyecto"] = meta_proyecto

    return compact

def _mapeo_incident_row(item: dict):
    msg = str(item.get("mensaje", "") or "")
    cat_name = get_incidence_category_name(item)
    search_blob = " ".join((
        msg,
        cat_name,
        str(item.get("columna", "") or ""),
        str(item.get("celda_padre", "") or ""),
    )).lower()
    return (
        str(item.get("tipo_incidencia", "") or "").upper(),
        str(item.get("campania", "") or "").strip(),
        str(item.get("celda_padre", "") or "").upper(),
        str(item.get("celda_hija", "") or "").upper(),
        str(item.get("columna", "") or "").upper(),
        str(item.get("geotecnico", "") or "").upper(),
        str(item.get("sector_geotecnico", "") or "").upper(),
        "",
        str(item.get("rule_code", "") or ""),
        cat_name.lower(),
        search_blob,
    )


@router.get("/geomecanica/incidencias-paginadas")
def obtener_incidencias_paginadas(
    page: int = Query(1, ge=1), limit: int = Query(50, ge=1, le=500), tipo: str = None, celda: str = None, columna: str = None,
    campania: str = None, geotecnico: str = None, sector_geotecnico: str = None, search: str = None, audit_id: str = None
):
    if audit_id:
        raw_file = os.path.join(uploads_dir, "history", f"{audit_id}_diagnostico.json")
        if not os.path.exists(raw_file):
            return {"data": [], "page": 1, "total_pages": 1, "total_records": 0}
    else:
        raw_file = os.path.join(uploads_dir, "diagnostico_geomecanico.json")

    if not os.path.exists(raw_file):
        return {"data": [], "page": 1, "total_pages": 1, "total_records": 0}

    db_path = ensure_incident_index(raw_file, "incidencias", row_mapper=_mapeo_incident_row)
    where = []
    params: list = []
    if tipo:
        where.append("tipo = ?")
        params.append(tipo.upper())
    if celda:
        cel_up = celda.upper()
        where.append("(celda_padre = ? OR celda_hija = ?)")
        params.extend([cel_up, cel_up])
    if columna:
        where.append("columna = ?")
        params.append(columna.upper())
    if campania:
        years_list = [y.strip() for y in campania.split(",") if y.strip()]
        if years_list and "TODOS" not in years_list:
            ph = ",".join("?" for _ in years_list)
            where.append(f"campania IN ({ph})")
            params.extend(years_list)
    if geotecnico:
        where.append("geotecnico = ?")
        params.append(geotecnico.upper())
    if sector_geotecnico:
        where.append("sector = ?")
        params.append(sector_geotecnico.upper())
    if search:
        where.append("search_blob LIKE ?")
        params.append(f"%{search.lower()}%")

    data, total_records, safe_page, total_pages = query_incident_page(db_path, where, params, page, limit)
    return {"page": safe_page, "limit": limit, "total_records": total_records, "total_pages": total_pages, "data": data}

@router.get("/geomecanica/reporte-excel")
def descargar_reporte_excel(
    tipo: str = None, celda: str = None, columna: str = None, campania: str = None,
    geotecnico: str = None, sector_geotecnico: str = None, search: str = None, audit_id: str = None,
    current_user: Optional[models.Usuario] = Depends(get_optional_current_user)
):
    # Control RBAC: Solo el rol 'admin' (estrictamente en minúsculas) recibe recomendaciones
    es_admin = False
    if current_user and current_user.rol and current_user.rol.nombre:
        if current_user.rol.nombre.strip().lower() == "admin":
            es_admin = True

    filtered_vals = []
    for val in [tipo, celda, columna, campania, geotecnico, sector_geotecnico, search]:
        if val is not None:
            v_str = str(val).strip().upper()
            if v_str not in ["", "NONE", "NULL", "UNDEFINED", "TODOS"]:
                filtered_vals.append(val)
                
    is_filtered = len(filtered_vals) > 0
    filename = f"reporte_revision_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    
    if audit_id:
        target_name = f"{audit_id}_reporte_admin.xlsx" if es_admin else f"{audit_id}_reporte_standard.xlsx"
        pregenerated_file = os.path.join(uploads_dir, "history", target_name)
        if not os.path.exists(pregenerated_file) and es_admin:
            fallback_file = os.path.join(uploads_dir, "history", f"{audit_id}_reporte_completo.xlsx")
            if os.path.exists(fallback_file):
                pregenerated_file = fallback_file
    else:
        target_name = "reporte_completo_admin_ultimo.xlsx" if es_admin else "reporte_completo_standard_ultimo.xlsx"
        pregenerated_file = os.path.join(uploads_dir, target_name)
        if not os.path.exists(pregenerated_file) and es_admin:
            fallback_file = os.path.join(uploads_dir, "reporte_completo_ultimo.xlsx")
            if os.path.exists(fallback_file):
                pregenerated_file = fallback_file

    if not is_filtered and os.path.exists(pregenerated_file):
        return FileResponse(
            pregenerated_file,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            filename=filename,
            headers={"Cache-Control": "no-store", "Vary": "Authorization"},
        )

    if audit_id:
        raw_file = os.path.join(uploads_dir, "history", f"{audit_id}_diagnostico.json")
        compact_file = os.path.join(uploads_dir, "history", f"{audit_id}_compact.json")
    else:
        raw_file = os.path.join(uploads_dir, "diagnostico_geomecanico.json")
        compact_file = os.path.join(uploads_dir, "resumen_geomecanico_ligero.json")
        if not os.path.exists(raw_file) or not os.path.exists(compact_file):
            history_dir = os.path.join(uploads_dir, "history")
            if os.path.exists(history_dir):
                jsons = [f for f in os.listdir(history_dir) if f.endswith("_diagnostico.json") and not f.endswith(".tmp")]
                if jsons:
                    jsons.sort(key=lambda x: os.path.getmtime(os.path.join(history_dir, x)), reverse=True)
                    latest_id = jsons[0].replace("_diagnostico.json", "")
                    raw_file = os.path.join(history_dir, f"{latest_id}_diagnostico.json")
                    compact_file = os.path.join(history_dir, f"{latest_id}_compact.json")

    if not os.path.exists(raw_file) or not os.path.exists(compact_file):
        raise HTTPException(status_code=404, detail="El diagnóstico solicitado no ha sido generado o está incompleto.")

    import tempfile
    from starlette.background import BackgroundTask
    from app.core.audit_executor import submit_heavy_sync, worker_generate_mapeo_excel

    out_tmp_path = ""
    if is_filtered:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".xlsx") as tmp:
            out_tmp_path = tmp.name

    filters = {
        "tipo": tipo,
        "celda": celda,
        "columna": columna,
        "campania": campania,
        "geotecnico": geotecnico,
        "sector_geotecnico": sector_geotecnico,
        "search": search,
    }
    try:
        result_path = submit_heavy_sync(
            worker_generate_mapeo_excel,
            raw_file,
            compact_file,
            filters,
            es_admin,
            is_filtered,
            pregenerated_file,
            audit_id,
            uploads_dir,
            out_tmp_path,
        )
    except Exception as exc:
        if out_tmp_path and os.path.exists(out_tmp_path):
            try:
                os.remove(out_tmp_path)
            except OSError:
                pass
        raise HTTPException(status_code=500, detail=f"Error generando reporte Excel: {exc}")

    bg_task = BackgroundTask(os.remove, result_path) if (is_filtered and out_tmp_path and result_path == out_tmp_path) else None
    return FileResponse(
        result_path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=filename,
        headers={"Cache-Control": "no-store", "Vary": "Authorization"},
        background=bg_task,
    )

@router.get("/geomecanica/reglas")
@router.get("/auditoria/reglas")
@router.get("/revision/reglas")
def obtener_catalogo_reglas():
    """
    Retorna el catálogo completo de reglas de consistencia de revisión
    con metadatos, severidades, categorías, columnas y ejemplos didácticos.
    """
    return get_rules_catalog_data()
