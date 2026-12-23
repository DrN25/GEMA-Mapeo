"""
app/routers/auditoria_plt.py — Endpoints API para Auditoría QA/QC de Ensayos PLT Irregulares.
Incluye validación de 34 columnas, cálculo de KPIs, filtrado dinámico, pre-generación y persistencia de Excel en uploads/,
así como endpoints de status, cancelación e historial.
"""

import os
import json
import shutil
import uuid
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, HTTPException, UploadFile, File, Query, Form
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, JSONResponse

from app.core.excel_styles import save_upload_to_temp, wb_to_temp_file_response
from app.utils.plt_validator import validate_plt_excel
from app.core.audit_plt_helpers import (
    aggregate_plt_audit_metrics,
    get_plt_incidence_category_name,
)
from app.services.plt_excel_exporter import export_plt_audit_to_excel, generar_excel_reporte_plt
from app.services.audit_index import (
    campaigns_cache_hash, ensure_incident_index, list_history_indexed, query_incident_page,
)

router = APIRouter()

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
uploads_dir = os.path.join(BASE_DIR, "uploads")
plt_history_dir = os.path.join(uploads_dir, "plt_history")
os.makedirs(plt_history_dir, exist_ok=True)

# Archivos de caché persistentes en uploads/
LATEST_PLT_DIAG = os.path.join(uploads_dir, "plt_diagnostico_ultimo.json")
LATEST_PLT_COMPACT = os.path.join(uploads_dir, "plt_compact_ultimo.json")
LATEST_PLT_EXCEL = os.path.join(uploads_dir, "plt_reporte_completo_ultimo.xlsx")


def _cancel_flag_path(audit_id: str) -> str:
    return os.path.join(plt_history_dir, f"{audit_id}.cancel")


def _is_cancelled(audit_id: str) -> bool:
    return os.path.exists(_cancel_flag_path(audit_id))


def _cleanup_audit_files(audit_id: str):
    """Elimina los archivos generados de una auditoría cancelada."""
    for ext in [".xlsx", ".cancel", "_diag.json", "_diag.json.idx.sqlite", "_compact.json", "_reporte_completo.xlsx"]:
        p = os.path.join(plt_history_dir, f"{audit_id}{ext}")
        if os.path.exists(p):
            try:
                os.remove(p)
            except Exception:
                pass


def _pregenerate_plt_excel(diag: dict, compact: dict, excel_out_path: str, public_out_path: str):
    """Genera y guarda el libro Excel completo en disco."""
    wb = None
    try:
        incidencias_list = diag.get("incidencias", [])
        wb = export_plt_audit_to_excel(diag, compact, incidencias_list)

        # 1. Guardar en histórico de forma atómica (una sola llamada a wb.save para write_only)
        tmp_excel = excel_out_path + ".tmp"
        wb.save(tmp_excel)
        wb.close()
        wb = None
        os.replace(tmp_excel, excel_out_path)

        # 2. Copiar atómicamente a caché pública
        if public_out_path and public_out_path != excel_out_path:
            try:
                tmp_pub = public_out_path + ".tmp"
                shutil.copyfile(excel_out_path, tmp_pub)
                os.replace(tmp_pub, public_out_path)
            except Exception:
                pass

        size_kb = os.path.getsize(excel_out_path) / 1024.0
        print(f"[QAQC PLT] [PRE-GENERACIÓN EXCEL] Reporte Excel guardado en disco ({size_kb:.1f} KB) -> '{os.path.basename(excel_out_path)}'")
    except Exception as e:
        print(f"[QAQC PLT] [ERROR PRE-GENERACIÓN] Error al generar Excel: {e}")
    finally:
        if wb is not None:
            try:
                wb.close()
            except Exception:
                pass


@router.post("/auditoria/plt/cancelar")
def cancel_plt_audit(audit_id: Optional[str] = Query(None)):
    """
    Cancela una revisión PLT en curso, marca el flag de cancelación y limpia archivos temporales.
    """
    if not audit_id:
        return {"status": "ok", "message": "No se especificó audit_id."}

    flag_path = _cancel_flag_path(audit_id)
    try:
        with open(flag_path, "w", encoding="utf-8") as f:
            f.write("cancelled")
    except Exception:
        pass

    _cleanup_audit_files(audit_id)
    print(f"[QAQC PLT] [CANCELACIÓN] Revisión '{audit_id}' cancelada por el usuario.")
    return {"status": "ok", "message": f"Revisión '{audit_id}' cancelada correctamente."}


@router.post("/auditoria/plt/upload")
async def upload_plt_audit_file(
    file: UploadFile = File(...),
    tolerance: float = Query(0.1, description="Tolerancia numérica para fórmulas (default: 0.1)"),
    proyecto: Optional[str] = Form(None),
    proyecto_query: Optional[str] = Query(None, alias="proyecto"),
):
    """
    Recibe un archivo Excel de Ensayos PLT, ejecuta la validación integral,
    guarda el diagnóstico, métricas compactas y pre-genera el reporte Excel (.xlsx) en uploads/.
    """
    resolved_proyecto = proyecto or proyecto_query or "ferrobamba"
    if not file.filename.lower().endswith(('.xlsx', '.xlsm', '.xls')):
        raise HTTPException(
            status_code=400,
            detail="Formato no soportado. Solo se aceptan libros de Excel (.xlsx, .xlsm, .xls).",
        )

    print(f"\n[QAQC PLT] [CARGA] [{datetime.now().strftime('%H:%M:%S')}] Recibiendo archivo '{file.filename}' | Proyecto: {resolved_proyecto}...")

    safe_filename = os.path.basename(file.filename or "planilla_plt.xlsx")
    audit_id = f"plt_audit_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
    saved_excel_path = os.path.join(plt_history_dir, f"{audit_id}.xlsx")
    temp_path = None

    try:
        file_ext = os.path.splitext(safe_filename)[1] or ".xlsx"
        temp_path = await save_upload_to_temp(file, suffix=file_ext)
        shutil.move(temp_path, saved_excel_path)
        temp_path = None

        file_size_kb = os.path.getsize(saved_excel_path) / 1024.0
        print(f"[QAQC PLT] [ARCHIVO] Archivo guardado en uploads/plt_history ({file_size_kb:.1f} KB). Iniciando motor de validación QAQC...")

        # 1. Ejecutar motor de validación
        start_time = datetime.now()
        diag = await run_in_threadpool(
            validate_plt_excel,
            saved_excel_path,
            tolerance=tolerance,
            project=resolved_proyecto,
        )
        elapsed_sec = (datetime.now() - start_time).total_seconds()

        if _is_cancelled(audit_id):
            _cleanup_audit_files(audit_id)
            print(f"[x] [QAQC PLT] Revisión '{audit_id}' cancelada durante la validación.")
            return JSONResponse(content={"status": "cancelled", "message": "Revisión cancelada por el usuario."})

        diag["nombre_archivo"] = file.filename
        diag["proyecto"] = resolved_proyecto
        diag["fecha_auditoria"] = datetime.now().strftime("%d/%m/%Y %H:%M:%S")
        diag["audit_id"] = audit_id

        # 2. Generar métricas y KPIs
        metricas = aggregate_plt_audit_metrics(diag)
        metricas["nombre_archivo"] = file.filename
        metricas["proyecto"] = resolved_proyecto
        metricas["fecha_auditoria"] = diag["fecha_auditoria"]
        metricas["audit_id"] = audit_id

        # 3. Serializar una sola vez de forma atómica (sin indent=2) y copiar a caché pública
        hist_diag = os.path.join(plt_history_dir, f"{audit_id}_diag.json")
        hist_comp = os.path.join(plt_history_dir, f"{audit_id}_compact.json")
        hist_excel = os.path.join(plt_history_dir, f"{audit_id}_reporte_completo.xlsx")

        for target, payload in ((hist_diag, diag), (hist_comp, metricas)):
            tmp_fp = target + ".tmp"
            with open(tmp_fp, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False)
            os.replace(tmp_fp, target)

        for src, dst in ((hist_diag, LATEST_PLT_DIAG), (hist_comp, LATEST_PLT_COMPACT)):
            tmp_dst = dst + ".tmp"
            shutil.copyfile(src, tmp_dst)
            os.replace(tmp_dst, dst)

        # 5. Pre-generar y guardar el reporte Excel (.xlsx) en uploads/
        await run_in_threadpool(
            _pregenerate_plt_excel,
            diag,
            metricas,
            hist_excel,
            LATEST_PLT_EXCEL,
        )

        integ = metricas.get("integridad_celdas", {})
        print(
            f"[QAQC PLT] [ÉXITO] Validación finalizada con éxito en {elapsed_sec:.2f}s:\n"
            f"           - Registros procesados: {diag.get('total_filas_procesadas', 0)} | Celdas: {len(diag.get('resumen_por_celda', {}))}\n"
            f"           - Integridad global: {metricas.get('integridad_global_pct', 0.0):.2f}%\n"
            f"           - Alertas: {metricas.get('total_alertas', 0)} | Advertencias: {metricas.get('total_advertencias', 0)} | Vacíos: {metricas.get('total_vacios', 0)}\n"
            f"           - Celdas ABCD: {integ.get('correctas_abcd', 0)} OK | {integ.get('desorden_abcd', 0)} desorden | {integ.get('incompletas_abcd', 0)} incompletas | {integ.get('excedentes_abcd', 0)} excedentes\n"
            f"           - Reporte Excel pre-generado en: {hist_excel}"
        )

        return JSONResponse(
            content={
                "status": "success",
                "message": "Revisión PLT ejecutada correctamente",
                "audit_id": audit_id,
                "filename": file.filename,
                "metricas": metricas,
            }
        )

    except ValueError as ve:
        _cleanup_audit_files(audit_id)
        print(f"[QAQC PLT] [VALIDACIÓN ARCHIVO] {str(ve)}")
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        _cleanup_audit_files(audit_id)
        print(f"[QAQC PLT] [ERROR] Error durante la revisión PLT: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error durante la revisión PLT: {str(e)}")
    finally:
        if temp_path and os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass


@router.get("/auditoria/plt/status")
def get_plt_audit_status(audit_id: Optional[str] = Query(None)):
    """
    Estado ligero (~200 bytes) de la revisión PLT para el polling del frontend y verificación de reporte Excel.
    """
    if audit_id:
        compact_file = os.path.join(plt_history_dir, f"{audit_id}_compact.json")
        reporte_file = os.path.join(plt_history_dir, f"{audit_id}_reporte_completo.xlsx")
    else:
        compact_file = LATEST_PLT_COMPACT
        reporte_file = LATEST_PLT_EXCEL

    if os.path.exists(compact_file):
        try:
            with open(compact_file, "r", encoding="utf-8") as f:
                meta = json.load(f)
        except Exception:
            meta = {}
        return {
            "status": "listo",
            "reporte_listo": os.path.exists(reporte_file),
            "nombre_archivo": meta.get("nombre_archivo"),
            "fecha_auditoria": meta.get("fecha_auditoria"),
            "audit_id": meta.get("audit_id", audit_id),
        }

    if not audit_id and os.path.exists(LATEST_PLT_DIAG):
        return {"status": "procesando", "reporte_listo": False}

    raise HTTPException(status_code=404, detail="No se encontró ninguna revisión PLT activa.")


@router.get("/auditoria/plt/resumen-ligero")
def get_plt_resumen_ligero(
    audit_id: Optional[str] = Query(None),
    campania: Optional[str] = Query(None, description="Filtro opcional de campañas separadas por coma"),
):
    """
    Retorna los KPIs ejecutivos y estadísticas de la revisión PLT.
    Soporta filtrado dinámico por campañas y selección de histórico por audit_id.
    """
    if audit_id:
        diag_path = os.path.join(plt_history_dir, f"{audit_id}_diag.json")
        compact_path = os.path.join(plt_history_dir, f"{audit_id}_compact.json")
    else:
        diag_path = LATEST_PLT_DIAG
        compact_path = LATEST_PLT_COMPACT

    is_unfiltered = not campania or campania.strip().upper() in ("", "TODAS", "ALL", "TODOS", "NONE", "NULL")
    if is_unfiltered and os.path.exists(compact_path):
        try:
            with open(compact_path, "r", encoding="utf-8") as f:
                cached = json.load(f)
            return JSONResponse(content=cached)
        except Exception:
            pass

    if not os.path.exists(diag_path):
        raise HTTPException(status_code=404, detail="No hay ninguna revisión PLT cargada en memoria.")

    with open(diag_path, "r", encoding="utf-8") as f:
        diag = json.load(f)

    metricas = aggregate_plt_audit_metrics(diag, years_filter=campania)
    metricas["nombre_archivo"] = diag.get("nombre_archivo", "Planilla PLT")
    metricas["audit_id"] = diag.get("audit_id", audit_id)

    camp_log = campania if campania else "TODAS"
    print(f"[QAQC PLT] [CONSULTA] Resumen ligero consultado (Campanias: {camp_log}) -> {metricas.get('total_registros_evaluados', 0)} registros.")
    return JSONResponse(content=metricas)


def _mapeo_plt_row(item: dict):
    cel_p = str(item.get("celda_mapeo", item.get("celda_padre", "")) or "").upper()
    muestra = str(item.get("muestra", item.get("celda_hija", "")) or "").upper()
    tipo_lito = str(item.get("tipo_litologico", "") or "").upper()
    lito1 = str(item.get("litologia_1", "") or "").upper()
    msg = str(item.get("mensaje", "") or "").upper()
    rule_code = str(item.get("rule_code", "") or "").upper()
    cat_name = str(get_plt_incidence_category_name(item) or "").upper()
    col = str(item.get("columna", "") or "").upper()
    return (
        str(item.get("tipo_incidencia", "") or "").upper(),
        str(item.get("campania", "") or "").strip().upper(),
        cel_p,
        muestra,
        col,
        "",
        "",
        f"{tipo_lito} {lito1} {msg}",
        rule_code,
        f"{msg} {rule_code} {cat_name}",
        f"{cel_p} {muestra} {col} {msg} {rule_code} {tipo_lito}",
    )


@router.get("/auditoria/plt/incidencias-paginadas")
def get_plt_incidencias_paginadas(
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=500),
    tipo_incidencia: Optional[str] = Query(None, description="ALERTA, ADVERTENCIA, VACIO"),
    rule_code: Optional[str] = Query(None, description="Código de regla específica"),
    campania: Optional[str] = Query(None, description="Filtro de campañas separadas por coma"),
    celda: Optional[str] = Query(None, description="Filtro por código de celda"),
    litologia: Optional[str] = Query(None, description="Filtro por tipo litológico o litología"),
    observacion: Optional[str] = Query(None, description="Filtro por texto de observación/categoría"),
    search: Optional[str] = Query(None, description="Búsqueda por texto en celda, columna o mensaje"),
    audit_id: Optional[str] = Query(None),
):
    """
    Retorna la lista paginada y filtrada de inconsistencias PLT vía índice SQLite (<5 ms).
    """
    if audit_id:
        diag_path = os.path.join(plt_history_dir, f"{audit_id}_diag.json")
    else:
        diag_path = LATEST_PLT_DIAG

    if not os.path.exists(diag_path):
        raise HTTPException(status_code=404, detail="No hay ninguna revisión PLT cargada en memoria.")

    db_path = ensure_incident_index(diag_path, "incidencias", row_mapper=_mapeo_plt_row)
    where = []
    params: list = []

    if campania:
        camps = [c.strip().upper() for c in campania.split(",") if c.strip()]
        if camps and "TODAS" not in camps:
            ph = ",".join("?" for _ in camps)
            where.append(f"campania IN ({ph})")
            params.extend(camps)

    if tipo_incidencia and tipo_incidencia.upper() != "TODOS":
        where.append("tipo = ?")
        params.append(tipo_incidencia.upper())

    if rule_code:
        where.append("rule_code = ?")
        params.append(rule_code.upper())

    if celda and celda.strip():
        q_cel = f"%{celda.strip().upper()}%"
        where.append("(celda_padre LIKE ? OR celda_hija LIKE ?)")
        params.extend([q_cel, q_cel])

    if litologia and litologia.strip():
        where.append("litologia LIKE ?")
        params.append(f"%{litologia.strip().upper()}%")

    if observacion and observacion.strip():
        where.append("obs_blob LIKE ?")
        params.append(f"%{observacion.strip().upper()}%")

    if search and search.strip():
        where.append("search_blob LIKE ?")
        params.append(f"%{search.strip().upper()}%")

    page_items, total_items, safe_page, total_pages = query_incident_page(db_path, where, params, page, limit)
    return JSONResponse(
        content={
            "page": safe_page,
            "limit": limit,
            "total_items": total_items,
            "total_pages": total_pages,
            "items": page_items,
        }
    )


@router.get("/auditoria/plt/reporte-excel")
def download_plt_excel_report(
    campania: Optional[str] = Query(None),
    audit_id: Optional[str] = Query(None),
):
    """
    Descarga el libro Excel (.xlsx) profesional multi-hoja con Dashboard Ejecutivo,
    Catálogo de Errores, Integridad de Celdas e Incidencias Detalladas.
    Si no hay filtros, descarga inmediatamente el archivo pre-generado guardado en uploads/.
    """
    if audit_id:
        pregenerated_file = os.path.join(plt_history_dir, f"{audit_id}_reporte_completo.xlsx")
        diag_path = os.path.join(plt_history_dir, f"{audit_id}_diag.json")
    else:
        pregenerated_file = LATEST_PLT_EXCEL
        diag_path = LATEST_PLT_DIAG

    is_filtered = bool(campania and campania.strip().upper() not in ["", "TODAS", "NONE", "NULL"])
    filename = f"reporte_revision_qaqc_plt_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"

    # Si no hay filtros y el archivo pre-generado existe en uploads, servir directamente
    if not is_filtered and os.path.exists(pregenerated_file):
        print(f"[QAQC PLT] [DESCARGA RÁPIDA] Sirviendo reporte pre-generado desde disco: {pregenerated_file}")
        return FileResponse(
            pregenerated_file,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            filename=filename,
        )

    if not os.path.exists(diag_path):
        raise HTTPException(status_code=404, detail="No hay ninguna revisión PLT cargada en memoria.")

    camps = [c.strip().upper() for c in campania.split(",") if c.strip()] if (is_filtered and campania) else []
    if is_filtered and camps and "TODAS" not in camps:
        chash = campaigns_cache_hash(camps)
        cached_filtered = os.path.join(plt_history_dir, f"{audit_id or 'latest'}_reporte_f_{chash}.xlsx")
        if os.path.exists(cached_filtered) and os.path.getmtime(cached_filtered) >= os.path.getmtime(diag_path):
            return FileResponse(
                cached_filtered,
                media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                filename=filename,
            )

    print(f"\n[QAQC PLT] [REPORTE] Generando reporte Excel con filtros...")
    start_time = datetime.now()

    with open(diag_path, "r", encoding="utf-8") as f:
        diag = json.load(f)

    compact = aggregate_plt_audit_metrics(diag, years_filter=campania)
    filtered = diag.get("incidencias", [])

    if camps and "TODAS" not in camps:
        camps_set = set(camps)
        filtered = [i for i in filtered if str(i.get("campania", "")).strip().upper() in camps_set]

    wb = export_plt_audit_to_excel(diag, compact, filtered)

    if not is_filtered:
        os.makedirs(os.path.dirname(pregenerated_file), exist_ok=True)
        tmp_pre = pregenerated_file + ".tmp"
        try:
            wb.save(tmp_pre)
        finally:
            wb.close()
        os.replace(tmp_pre, pregenerated_file)
        if not audit_id:
            tmp_pub = LATEST_PLT_EXCEL + ".tmp"
            shutil.copyfile(pregenerated_file, tmp_pub)
            os.replace(tmp_pub, LATEST_PLT_EXCEL)
        return FileResponse(
            pregenerated_file,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            filename=filename,
        )

    if camps and "TODAS" not in camps:
        chash = campaigns_cache_hash(camps)
        cached_filtered = os.path.join(plt_history_dir, f"{audit_id or 'latest'}_reporte_f_{chash}.xlsx")
        tmp_cf = cached_filtered + ".tmp"
        try:
            wb.save(tmp_cf)
        finally:
            wb.close()
        os.replace(tmp_cf, cached_filtered)
        elapsed_sec = (datetime.now() - start_time).total_seconds()
        size_kb = os.path.getsize(cached_filtered) / 1024.0
        print(f"[QAQC PLT] [ENVIADO] Reporte Excel filtrado cacheado ({size_kb:.1f} KB) en {elapsed_sec:.2f}s -> '{filename}'")
        return FileResponse(
            cached_filtered,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            filename=filename,
        )

    response = wb_to_temp_file_response(wb, filename)
    elapsed_sec = (datetime.now() - start_time).total_seconds()
    size_kb = os.path.getsize(response.path) / 1024.0
    print(f"[QAQC PLT] [ENVIADO] Reporte Excel generado ({size_kb:.1f} KB) en {elapsed_sec:.2f}s -> '{filename}'")
    return response


@router.get("/auditoria/plt/auditorias")
def list_plt_audit_history():
    """
    Lista el historial de todas las revisiones PLT procesadas usando índice cacheado en disco.
    """
    def _extract(fname: str, data: dict) -> dict:
        a_id = data.get("audit_id", fname.replace("_compact.json", ""))
        a_file = data.get("nombre_archivo", "Planilla PLT")
        a_date = data.get("fecha_auditoria", "—")
        return {
            "id": a_id,
            "audit_id": a_id,
            "archivo": a_file,
            "nombre_archivo": a_file,
            "proyecto": data.get("proyecto", "ferrobamba"),
            "fecha": a_date,
            "fecha_auditoria": a_date,
            "total_registros": data.get("total_registros_evaluados", 0),
            "integridad_global_pct": data.get("integridad_global_pct", 0.0),
            "total_alertas": data.get("total_alertas", 0),
            "total_advertencias": data.get("total_advertencias", 0),
            "total_vacios": data.get("total_vacios", 0),
        }

    history = list_history_indexed(plt_history_dir, _extract, lambda x: str(x.get("audit_id", "")), reverse=True)
    return JSONResponse(content={"historial": history})
