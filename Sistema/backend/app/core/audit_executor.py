"""
app/core/audit_executor.py
Ejecutor aislado en proceso hijo único (ProcessPoolExecutor(max_workers=1)) para tareas
intensivas de CPU/RAM en Excel (auditoría geomecánica, PLT, comparativo, congruencia e importador).

Reglas críticas para compatibilidad con Windows (start method 'spawn'):
  - NO importar app.main, app.database ni modelos ORM en este módulo a nivel superior.
  - Todas las funciones worker_* son de nivel superior y solo reciben argumentos serializables.
  - El pool se inicializa de forma perezosa y se reinicia automáticamente ante BrokenProcessPool.
  - El cierre limpio se ejecuta desde el lifespan de FastAPI con shutdown_audit_executor().
"""
from __future__ import annotations

import asyncio
import gc
import json
import os
import shutil
import threading
import time
import traceback
from concurrent.futures import ProcessPoolExecutor
from concurrent.futures.process import BrokenProcessPool
from datetime import datetime
from typing import Any, Callable, Dict, Optional

_POOL_LOCK = threading.Lock()
_POOL: Optional[ProcessPoolExecutor] = None
_ACTIVE_JOBS = 0
_QUEUED_JOBS = 0
_STATS_LOCK = threading.Lock()


def _get_pool() -> ProcessPoolExecutor:
    global _POOL
    with _POOL_LOCK:
        if _POOL is None:
            _POOL = ProcessPoolExecutor(max_workers=1)
        return _POOL


def _reset_pool_if_same(broken_pool: ProcessPoolExecutor) -> None:
    global _POOL
    with _POOL_LOCK:
        if _POOL is broken_pool:
            try:
                _POOL.shutdown(wait=False, cancel_futures=True)
            except Exception:
                pass
            _POOL = None


def shutdown_audit_executor() -> None:
    global _POOL
    with _POOL_LOCK:
        pool = _POOL
        _POOL = None
    if pool is not None:
        try:
            pool.shutdown(wait=False, cancel_futures=True)
        except Exception:
            pass


def get_executor_status() -> Dict[str, Any]:
    with _STATS_LOCK:
        return {
            "active_jobs": _ACTIVE_JOBS,
            "queued_jobs": _QUEUED_JOBS,
            "pool_initialized": _POOL is not None,
        }


def submit_heavy_sync(fn: Callable[..., Any], *args: Any) -> Any:
    """Ejecuta fn(*args) en el proceso hijo único y bloquea solo al hilo llamante (no al event loop)."""
    global _ACTIVE_JOBS, _QUEUED_JOBS
    with _STATS_LOCK:
        _QUEUED_JOBS += 1
    pool = _get_pool()
    try:
        future = pool.submit(fn, *args)
        with _STATS_LOCK:
            _QUEUED_JOBS = max(0, _QUEUED_JOBS - 1)
            _ACTIVE_JOBS += 1
        try:
            return future.result()
        finally:
            with _STATS_LOCK:
                _ACTIVE_JOBS = max(0, _ACTIVE_JOBS - 1)
    except BrokenProcessPool as exc:
        _reset_pool_if_same(pool)
        raise RuntimeError(
            "El proceso aislado de revisión se detuvo inesperadamente (posible falta de memoria). Intenta nuevamente."
        ) from exc
    except Exception:
        with _STATS_LOCK:
            if _QUEUED_JOBS > 0 and _ACTIVE_JOBS == 0:
                _QUEUED_JOBS = max(0, _QUEUED_JOBS - 1)
        raise


async def run_heavy_async(fn: Callable[..., Any], *args: Any) -> Any:
    """Ejecuta fn(*args) en el proceso hijo único sin bloquear el event loop."""
    global _ACTIVE_JOBS, _QUEUED_JOBS
    loop = asyncio.get_running_loop()
    with _STATS_LOCK:
        _QUEUED_JOBS += 1
    pool = _get_pool()
    try:
        fut = loop.run_in_executor(pool, fn, *args)
        with _STATS_LOCK:
            _QUEUED_JOBS = max(0, _QUEUED_JOBS - 1)
            _ACTIVE_JOBS += 1
        try:
            return await fut
        finally:
            with _STATS_LOCK:
                _ACTIVE_JOBS = max(0, _ACTIVE_JOBS - 1)
    except BrokenProcessPool as exc:
        _reset_pool_if_same(pool)
        raise RuntimeError(
            "El proceso aislado de revisión se detuvo inesperadamente (posible falta de memoria). Intenta nuevamente."
        ) from exc
    except Exception:
        with _STATS_LOCK:
            if _QUEUED_JOBS > 0 and _ACTIVE_JOBS == 0:
                _QUEUED_JOBS = max(0, _QUEUED_JOBS - 1)
        raise


# ---------------------------------------------------------------------------
# Helpers internos sin dependencias de FastAPI ni BD
# ---------------------------------------------------------------------------

def _cancel_flag_path(history_dir: str, audit_id: str) -> str:
    return os.path.join(history_dir, f"{audit_id}.cancel")


def _cleanup_mapeo_files(history_dir: str, audit_id: str) -> None:
    for suffix in (
        ".xlsx", "_diagnostico.json", "_diagnostico.json.idx.sqlite",
        "_compact.json", "_reporte_completo.xlsx", "_reporte_admin.xlsx",
        "_reporte_standard.xlsx", ".cancel",
    ):
        p = os.path.join(history_dir, f"{audit_id}{suffix}")
        for attempt in range(3):
            try:
                os.remove(p)
                break
            except OSError:
                if attempt == 2:
                    break
                time.sleep(0.3)


def _cleanup_plt_files(plt_history_dir: str, audit_id: str) -> None:
    for ext in (".xlsx", ".cancel", "_diag.json", "_diag.json.idx.sqlite", "_compact.json", "_reporte_completo.xlsx"):
        p = os.path.join(plt_history_dir, f"{audit_id}{ext}")
        if os.path.exists(p):
            try:
                os.remove(p)
            except OSError:
                pass


def _atomic_copy(src: str, dst: str, safe_replace_fn: Callable[[str, str], None]) -> None:
    tmp_dst = dst + ".tmp"
    shutil.copyfile(src, tmp_dst)
    safe_replace_fn(tmp_dst, dst)


# ---------------------------------------------------------------------------
# Workers: Auditoría Geomecánica Masiva
# ---------------------------------------------------------------------------

def worker_run_bulk_pipeline(
    file_path: str,
    audit_id: str,
    original_filename: Optional[str],
    proyecto: str,
    uploads_dir: str,
    column_config: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    from app.core.audit_helpers import aggregate_audit_metrics, json_dump_default, safe_replace
    from app.services.audit_excel_exporter import generar_excel_reporte_core
    from app.utils.validator import AuditCancelledError, validate_bulk_excel

    t_start = time.time()
    print(f"\n======================================================================")
    print(f"[*] [AUDITORÍA {audit_id}] INICIANDO PIPELINE EN PROCESO AISLADO")
    print(f"[*] Archivo cargado: {os.path.basename(file_path)} | Proyecto: {proyecto}")
    print(f"======================================================================")

    history_dir = os.path.join(uploads_dir, "history")
    os.makedirs(history_dir, exist_ok=True)
    cancel_flag = _cancel_flag_path(history_dir, audit_id)
    raw_json_out = os.path.join(history_dir, f"{audit_id}_diagnostico.json")
    compact_json_out = os.path.join(history_dir, f"{audit_id}_compact.json")
    excel_pregenerated_out = os.path.join(history_dir, f"{audit_id}_reporte_completo.xlsx")

    def _cancelled() -> bool:
        return os.path.exists(cancel_flag)

    try:
        print(f"[*] [AUDITORÍA {audit_id}] Paso 1/5: Ejecutando motor de validación QA/QC geomecánica...")
        diag = validate_bulk_excel(file_path, raw_json_out, cancel_flag_path=cancel_flag, project=proyecto, column_config=column_config)
        if _cancelled():
            _cleanup_mapeo_files(history_dir, audit_id)
            return {"status": "cancelled"}

        print(f"[*] [AUDITORÍA {audit_id}] Paso 2/5: Publicando diagnóstico en caché pública...")
        if _cancelled():
            _cleanup_mapeo_files(history_dir, audit_id)
            return {"status": "cancelled"}
        _atomic_copy(raw_json_out, os.path.join(uploads_dir, "diagnostico_geomecanico.json"), safe_replace)

        print(f"[*] [AUDITORÍA {audit_id}] Paso 3/5: Compilando métricas compactas para Dashboard...")
        if _cancelled():
            _cleanup_mapeo_files(history_dir, audit_id)
            return {"status": "cancelled"}
        if diag is None:
            with open(raw_json_out, "r", encoding="utf-8") as f:
                diag = json.load(f)

        diag["nombre_archivo"] = original_filename or os.path.basename(file_path)
        diag["proyecto"] = proyecto
        compact = aggregate_audit_metrics(diag)
        compact["audit_id"] = audit_id
        compact["nombre_archivo"] = diag["nombre_archivo"]
        compact["proyecto"] = proyecto

        print(f"[*] [AUDITORÍA {audit_id}] Paso 4/5: Escribiendo JSON de resumen ligero...")
        if _cancelled():
            _cleanup_mapeo_files(history_dir, audit_id)
            return {"status": "cancelled"}
        compact_json_tmp = compact_json_out + ".tmp"
        with open(compact_json_tmp, "w", encoding="utf-8") as f:
            json.dump(compact, f, ensure_ascii=False, default=json_dump_default)
        safe_replace(compact_json_tmp, compact_json_out)

        _atomic_copy(compact_json_out, os.path.join(uploads_dir, "resumen_geomecanico_ligero.json"), safe_replace)

        print(f"[*] [AUDITORÍA {audit_id}] Paso 5/5: Pre-generando reporte de Excel (.xlsx)...")
        if _cancelled():
            _cleanup_mapeo_files(history_dir, audit_id)
            return {"status": "cancelled"}
        incidencias_list = diag.pop("incidencias", [])

        excel_admin_out = os.path.join(history_dir, f"{audit_id}_reporte_admin.xlsx")
        wb_admin = generar_excel_reporte_core(diag, compact, incidencias_list, es_admin=True)
        excel_admin_tmp = excel_admin_out + ".tmp"
        wb_admin.save(excel_admin_tmp)
        wb_admin.close()
        safe_replace(excel_admin_tmp, excel_admin_out)
        del wb_admin
        gc.collect()

        excel_std_out = os.path.join(history_dir, f"{audit_id}_reporte_standard.xlsx")
        wb_std = generar_excel_reporte_core(diag, compact, incidencias_list, es_admin=False)
        excel_std_tmp = excel_std_out + ".tmp"
        wb_std.save(excel_std_tmp)
        wb_std.close()
        safe_replace(excel_std_tmp, excel_std_out)
        del wb_std
        del incidencias_list
        gc.collect()

        if _cancelled():
            _cleanup_mapeo_files(history_dir, audit_id)
            return {"status": "cancelled"}

        _atomic_copy(excel_std_out, excel_pregenerated_out, safe_replace)
        _atomic_copy(excel_admin_out, os.path.join(uploads_dir, "reporte_completo_admin_ultimo.xlsx"), safe_replace)
        _atomic_copy(excel_std_out, os.path.join(uploads_dir, "reporte_completo_standard_ultimo.xlsx"), safe_replace)
        _atomic_copy(excel_std_out, os.path.join(uploads_dir, "reporte_completo_ultimo.xlsx"), safe_replace)

        elapsed = time.time() - t_start
        print(f"[+] [AUDITORÍA {audit_id}] PIPELINE COMPLETADO EXITOSAMENTE en {elapsed:.2f}s")
        return {"status": "ok", "elapsed": elapsed}

    except AuditCancelledError as e:
        print(f"[x] [AUDITORÍA {audit_id}] AUDITORÍA CANCELADA POR EL USUARIO: {e}")
        _cleanup_mapeo_files(history_dir, audit_id)
        return {"status": "cancelled"}

    except Exception as e:
        elapsed = time.time() - t_start
        print(f"[-] [AUDITORÍA {audit_id}] PIPELINE ABORTADO POR ERROR CRÍTICO ({elapsed:.2f}s): {e}")
        traceback.print_exc()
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
                json.dump(error_data, f, ensure_ascii=False, default=json_dump_default)
            safe_replace(err_tmp, compact_json_out)
            _atomic_copy(compact_json_out, os.path.join(uploads_dir, "resumen_geomecanico_ligero.json"), safe_replace)
        except Exception as write_err:
            print(f"[-] Error al guardar JSON de contingencia: {write_err}")
        return {"status": "error", "error": str(e)}


def worker_generate_mapeo_excel(
    raw_file: str,
    compact_file: str,
    filters: Dict[str, Optional[str]],
    es_admin: bool,
    is_filtered: bool,
    pregenerated_file: str,
    audit_id: Optional[str],
    uploads_dir: str,
    out_tmp_path: str,
) -> str:
    from app.core.audit_helpers import get_incidence_category_name, safe_replace
    from app.services.audit_excel_exporter import generar_excel_reporte_core

    with open(raw_file, "r", encoding="utf-8") as f:
        diag = json.load(f)
    with open(compact_file, "r", encoding="utf-8") as f:
        compact = json.load(f)

    filtered = diag.pop("incidencias", [])
    tipo = filters.get("tipo")
    celda = filters.get("celda")
    columna = filters.get("columna")
    campania = filters.get("campania")
    geotecnico = filters.get("geotecnico")
    sector_geotecnico = filters.get("sector_geotecnico")
    search = filters.get("search")

    if tipo:
        filtered = [i for i in filtered if i.get("tipo_incidencia") == tipo.upper()]
    if celda:
        celda_up = celda.upper()
        filtered = [i for i in filtered if i.get("celda_padre") == celda_up or i.get("celda_hija") == celda_up]
    if columna:
        filtered = [i for i in filtered if i.get("columna", "").upper() == columna.upper()]
    if campania:
        years_list = [y.strip() for y in campania.split(",") if y.strip()]
        if len(years_list) > 0 and "TODOS" not in years_list:
            filtered = [i for i in filtered if str(i.get("campania")) in years_list]
    if geotecnico:
        geo_up = geotecnico.upper()
        filtered = [i for i in filtered if i.get("geotecnico", "").upper() == geo_up]
    if sector_geotecnico:
        sect_up = sector_geotecnico.upper()
        filtered = [i for i in filtered if i.get("sector_geotecnico", "").upper() == sect_up]
    if search:
        search_lower = search.lower()
        filtered = [
            i for i in filtered
            if search_lower in i.get("mensaje", "").lower()
            or search_lower in get_incidence_category_name(i).lower()
            or search_lower in i.get("columna", "").lower()
            or search_lower in i.get("celda_padre", "").lower()
        ]

    wb = generar_excel_reporte_core(diag, compact, filtered, es_admin=es_admin)
    try:
        if not is_filtered:
            os.makedirs(os.path.dirname(pregenerated_file), exist_ok=True)
            excel_tmp = pregenerated_file + ".tmp"
            wb.save(excel_tmp)
            wb.close()
            safe_replace(excel_tmp, pregenerated_file)
            if not audit_id:
                _atomic_copy(pregenerated_file, os.path.join(uploads_dir, "reporte_completo_ultimo.xlsx"), safe_replace)
            return pregenerated_file

        wb.save(out_tmp_path)
        return out_tmp_path
    finally:
        try:
            wb.close()
        except Exception:
            pass


# ---------------------------------------------------------------------------
# Workers: Auditoría QA/QC PLT Irregulares
# ---------------------------------------------------------------------------

def worker_run_plt_audit(
    saved_excel_path: str,
    audit_id: str,
    original_filename: str,
    proyecto: str,
    tolerance: float,
    plt_history_dir: str,
    uploads_dir: str,
    column_config: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    from app.core.audit_helpers import json_dump_default, safe_replace
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    from app.utils.plt_validator import validate_plt_excel

    cancel_flag = os.path.join(plt_history_dir, f"{audit_id}.cancel")
    latest_diag = os.path.join(uploads_dir, "plt_diagnostico_ultimo.json")
    latest_compact = os.path.join(uploads_dir, "plt_compact_ultimo.json")
    latest_excel = os.path.join(uploads_dir, "plt_reporte_completo_ultimo.xlsx")

    try:
        start_time = datetime.now()
        diag = validate_plt_excel(saved_excel_path, tolerance=tolerance, project=proyecto, column_config=column_config)
        elapsed_sec = (datetime.now() - start_time).total_seconds()

        if os.path.exists(cancel_flag):
            _cleanup_plt_files(plt_history_dir, audit_id)
            return {"status": "cancelled"}

        diag["nombre_archivo"] = original_filename
        diag["proyecto"] = proyecto
        diag["fecha_auditoria"] = datetime.now().strftime("%d/%m/%Y %H:%M:%S")
        diag["audit_id"] = audit_id

        metricas = aggregate_plt_audit_metrics(diag)
        metricas["nombre_archivo"] = original_filename
        metricas["proyecto"] = proyecto
        metricas["fecha_auditoria"] = diag["fecha_auditoria"]
        metricas["audit_id"] = audit_id

        hist_diag = os.path.join(plt_history_dir, f"{audit_id}_diag.json")
        hist_comp = os.path.join(plt_history_dir, f"{audit_id}_compact.json")
        hist_excel = os.path.join(plt_history_dir, f"{audit_id}_reporte_completo.xlsx")

        for target, payload in ((hist_diag, diag), (hist_comp, metricas)):
            tmp_fp = target + ".tmp"
            with open(tmp_fp, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False, default=json_dump_default)
            safe_replace(tmp_fp, target)

        _atomic_copy(hist_diag, latest_diag, safe_replace)
        _atomic_copy(hist_comp, latest_compact, safe_replace)

        wb = None
        try:
            incidencias_list = diag.pop("incidencias", [])
            wb = export_plt_audit_to_excel(diag, metricas, incidencias_list)
            tmp_excel = hist_excel + ".tmp"
            wb.save(tmp_excel)
            wb.close()
            wb = None
            safe_replace(tmp_excel, hist_excel)
            _atomic_copy(hist_excel, latest_excel, safe_replace)
        except Exception as exc:
            print(f"[QAQC PLT] [ERROR PRE-GENERACIÓN] Error al generar Excel: {exc}")
        finally:
            if wb is not None:
                try:
                    wb.close()
                except Exception:
                    pass

        print(f"[QAQC PLT] [ÉXITO] Validación aislada en {elapsed_sec:.2f}s -> '{audit_id}'")
        return {
            "status": "success",
            "audit_id": audit_id,
            "filename": original_filename,
            "metricas": metricas,
        }
    except ValueError as ve:
        _cleanup_plt_files(plt_history_dir, audit_id)
        return {"status": "bad_request", "detail": str(ve)}
    except Exception as e:
        _cleanup_plt_files(plt_history_dir, audit_id)
        return {"status": "error", "detail": str(e)}


def worker_generate_plt_excel(
    diag_path: str,
    campania: Optional[str],
    is_filtered: bool,
    pregenerated_file: str,
    cached_filtered: Optional[str],
    audit_id: Optional[str],
    latest_plt_excel: str,
    out_tmp_path: str,
) -> str:
    from app.core.audit_helpers import safe_replace
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel

    with open(diag_path, "r", encoding="utf-8") as f:
        diag = json.load(f)

    compact = aggregate_plt_audit_metrics(diag, years_filter=campania)
    filtered = diag.pop("incidencias", [])
    camps = [c.strip().upper() for c in campania.split(",") if c.strip()] if (is_filtered and campania) else []
    if camps and "TODAS" not in camps:
        camps_set = set(camps)
        filtered = [i for i in filtered if str(i.get("campania", "")).strip().upper() in camps_set]

    wb = export_plt_audit_to_excel(diag, compact, filtered)
    try:
        if not is_filtered:
            os.makedirs(os.path.dirname(pregenerated_file), exist_ok=True)
            tmp_pre = pregenerated_file + ".tmp"
            wb.save(tmp_pre)
            wb.close()
            safe_replace(tmp_pre, pregenerated_file)
            if not audit_id:
                _atomic_copy(pregenerated_file, latest_plt_excel, safe_replace)
            return pregenerated_file

        if cached_filtered:
            tmp_cf = cached_filtered + ".tmp"
            wb.save(tmp_cf)
            wb.close()
            safe_replace(tmp_cf, cached_filtered)
            return cached_filtered

        wb.save(out_tmp_path)
        return out_tmp_path
    finally:
        try:
            wb.close()
        except Exception:
            pass


# ---------------------------------------------------------------------------
# Workers: Comparativo de Auditorías
# ---------------------------------------------------------------------------

def worker_comparativo_from_history(
    audit_id_a: str,
    audit_id_b: str,
    uploads_dir: str,
    out_tmp_path: str,
) -> Dict[str, Any]:
    from fastapi import HTTPException
    from app.routers.comparativo import _compare_audits, _load_audit_files, generar_excel_comparativo_core

    try:
        diag_a, compact_a = _load_audit_files(audit_id_a)
        diag_b, compact_b = _load_audit_files(audit_id_b)
        excel_path_a = os.path.join(uploads_dir, "history", f"{audit_id_a}.xlsx")
        excel_path_b = os.path.join(uploads_dir, "history", f"{audit_id_b}.xlsx")
        datos = _compare_audits(diag_a, compact_a, diag_b, compact_b, excel_path_a=excel_path_a, excel_path_b=excel_path_b)
        del diag_a, compact_a, diag_b, compact_b
        gc.collect()
        wb = generar_excel_comparativo_core(datos)
        del datos
        gc.collect()
        try:
            wb.save(out_tmp_path)
        finally:
            wb.close()
        return {"status": "ok", "out_path": out_tmp_path}
    except HTTPException as exc:
        return {"status": "http_error", "status_code": exc.status_code, "detail": exc.detail}


def worker_comparativo_import(
    path_a: str,
    path_b: str,
    name_a: str,
    name_b: str,
    proyecto: str,
    out_tmp_path: str,
) -> Dict[str, Any]:
    from app.core.audit_helpers import aggregate_audit_metrics
    from app.routers.comparativo import _compare_audits, generar_excel_comparativo_core
    from app.validation.excel import validate_bulk_excel

    diag_a = validate_bulk_excel(path_a, None, project=proyecto)
    diag_a["nombre_archivo"] = name_a
    diag_a["proyecto"] = proyecto

    diag_b = validate_bulk_excel(path_b, None, project=proyecto)
    diag_b["nombre_archivo"] = name_b
    diag_b["proyecto"] = proyecto

    compact_a = aggregate_audit_metrics(diag_a)
    compact_a["fecha_auditoria"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    compact_b = aggregate_audit_metrics(diag_b)
    compact_b["fecha_auditoria"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    datos = _compare_audits(diag_a, compact_a, diag_b, compact_b, excel_path_a=path_a, excel_path_b=path_b)
    del diag_a, compact_a, diag_b, compact_b
    gc.collect()
    wb = generar_excel_comparativo_core(datos)
    del datos
    gc.collect()
    try:
        wb.save(out_tmp_path)
    finally:
        wb.close()
    return {"status": "ok", "out_path": out_tmp_path}


# ---------------------------------------------------------------------------
# Workers: Congruencia Geomecánica
# ---------------------------------------------------------------------------

def worker_congruencia_auditar(temp_path: str, out_tmp_path: str) -> Dict[str, Any]:
    from fastapi import HTTPException
    from app.routers.congruencia import build_congruencia_auditar_workbook

    try:
        wb = build_congruencia_auditar_workbook(temp_path)
        try:
            wb.save(out_tmp_path)
        finally:
            wb.close()
        return {"status": "ok", "out_path": out_tmp_path}
    except HTTPException as exc:
        return {"status": "http_error", "status_code": exc.status_code, "detail": exc.detail}


def worker_congruencia_comparar(path_antes: str, path_despues: str, out_tmp_path: str) -> Dict[str, Any]:
    from fastapi import HTTPException
    from app.routers.congruencia import build_congruencia_comparar_workbook

    try:
        wb = build_congruencia_comparar_workbook(path_antes, path_despues)
        try:
            wb.save(out_tmp_path)
        finally:
            wb.close()
        return {"status": "ok", "out_path": out_tmp_path}
    except HTTPException as exc:
        return {"status": "http_error", "status_code": exc.status_code, "detail": exc.detail}


# ---------------------------------------------------------------------------
# Worker: Importador Preview (sin conexión a BD en proceso hijo)
# ---------------------------------------------------------------------------

def worker_preview_import_excel(tmp_path: str, formato: str, hoja: Optional[str]) -> Dict[str, Any]:
    from fastapi import HTTPException
    from app.services.import_excel_parser import parse_import_excel_payload

    try:
        payload = parse_import_excel_payload(tmp_path, formato=formato, hoja=hoja)
        return {"status": "ok", "payload": payload}
    except HTTPException as exc:
        return {"status": "http_error", "status_code": exc.status_code, "detail": exc.detail}
