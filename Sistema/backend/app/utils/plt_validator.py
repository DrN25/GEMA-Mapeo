"""
app/utils/plt_validator.py — Motor de Validación QA/QC para Ensayos PLT Irregulares.
Procesa archivos Excel de Ensayos PLT, detecta inconsistencias contra las reglas SSOT (rules_plt.py),
analiza la integridad de celdas A-B-C-D y exporta el diagnóstico estructurado.

Soporta múltiples formatos:
  1. FORMATO ESTÁNDAR 34 COLUMNAS (ej. agos_01_22.xlsx, agosto_plt_cargado.xlsx, junio_julio_26.xlsx)
  2. FORMATO DE CAMPO COMPACTO (ej. 03 feb1.xlsx - Encabezados fila 3, datos fila 6+)
"""

from collections import defaultdict
from datetime import datetime
import json
import math
import os
import re
import time
import unicodedata
from typing import Any, Callable, Dict, List, Optional, Tuple, Union

import openpyxl
import pandas as pd

from app.core.catalogs import (
    LITHOLOGY_FULL_CATALOG,
    LITHOLOGY_GROUP_SYNONYMS,
    PROJECT_GEOLOGY_CONFIG,
    get_project_geology_config,
    normalize_project_name,
)
from app.core.excel_styles import dedup_pandas_headers
from app.core.rules_plt import RULES_REGISTRY_PLT, CATEGORIES_REGISTRY_PLT, COMPACT_FIELD_CATEGORIES, plt_rule_applies, get_plt_rule_severity
from app.validation.definitions.plt_catalogs import PLT_CATALOG_RULES_BY_CODE
from app.validation.evaluators.plt_catalogs import plt_catalog_invalid
from app.validation.evaluators.plt_load import plt_load_fails
from app.validation.evaluators.plt_coordinates import plt_coordinate_invalid
from app.validation.evaluators.plt_positive import plt_positive_invalid
from app.validation.definitions.plt_geometry import PLT_REVIEW_TOLERANCE
from app.validation.definitions.plt_strength import ISRM_BANDS
from app.validation.plt_date_parsing import MONTH_MAP, sanitize_date as parse_plt_date
from app.validation.evaluators.plt_administrative import plt_administrative_invalid
from app.validation.evaluators.plt_level import plt_level_invalid
from app.validation.plt_text import _strip_accents, _norm_str
from app.validation.plt_lithology_policy import INTRUSIVE_LITOS
from app.validation.plt_lithology_context import prepare_lithology_context, normalize_lithology_group as normalize_plt_group, resolve_expected_lithology as resolve_plt_lithology
from app.validation.evaluators.plt_lithology import plt_lithology_invalid
from app.validation.plt_values import sanitize_number, is_blank
from app.validation.plt_required_context import RequiredSubject
from app.validation.evaluators.plt_required import plt_required_missing, remaining_required
from app.validation.evaluators.plt_groups import expected_sample_sequence, expected_sample_count, plt_group_invalid
from app.validation.plt_group_reporting import record_group_issue
from app.validation.evaluators.plt_group_integrity import coordinate_key, formula_value_error, formula_fields, anomaly_message, plt_integrity_invalid
from app.validation.evaluators.plt_identity import canonical_sample_code, compatible_sample_code, extract_identity, plt_identity_invalid
from app.validation.evaluators.plt_strength import calculate_ucs, expected_isrm, isrm_display, plt_strength_invalid
from app.validation.evaluators.plt_formulas import calculate_formula, diameter_mm_for_message, plt_formula_invalid
from app.validation.evaluators.plt_geometry import (mean_width, length_flag, width_flag, width_limit, geometry_failures, plt_geometry_invalid)


PLT_MANDATORY_COLS_COUNT = 34
CAT_DIRECCION_ROTURA = PLT_CATALOG_RULES_BY_CODE['ERR_PLT_DIRECCION_ROTURA_CATALOGO'].parameters['allowed']
CAT_TIPO_FRACTURA = PLT_CATALOG_RULES_BY_CODE['ERR_PLT_TIPO_FRACTURA_CATALOGO'].parameters['allowed']


# ---------------------------------------------------------------------------
# Catálogo oficial ISRM (SSOT)
# ---------------------------------------------------------------------------
ISRM_TABLE_PLT = ISRM_BANDS
# Sinónimos canónicos para mapear columnas de ambos formatos de Excel
PLT_CANONICAL_COLUMNS = {
    "campania": ["CAMPANA SRK", "CAMPANA", "CAMPANIA"],
    "fecha_ensayo": ["FECHA DE ENSAYO2", "FECHA DE ENSAYO", "FECHAENSAYO", "FECHA_ENSAYO", "FECHA"],
    "tipo_ensayo": ["TIPO DE ENSAYO", "TIPO_ENSAYO", "TIPO ENSAYO"],
    "ejecutado_por": ["EJECUTADO POR", "EJECUCION DE ENSAYO", "EJECUTADOPOR"],
    "zona_muestreo": ["ZONA DE MUESTREO", "ZONADEMUESTREO", "ZONA DE MAPEO", "ZONA_MAPEO", "ZONA"],
    "nivel": ["NIVEL"],
    "celda_mapeo": ["CELDA DE MAPEO", "CELDAMAPEO", "CELDA_MAPEO", "CELDA"],
    "muestra": ["MUESTRA"],
    "codigo_muestra": ["CODIGO DE MUESTRA", "CODIGO MUESTRA", "CODIGO_MUESTRA"],
    "litologia_1": ["LITOLOGIA 1", "LITOLOGIA_1", "LITO 1", "LITO1"],
    "litologia_2": ["LITOLOGIA 2", "LITOLOGIA_2", "LITO 2", "LITO2"],
    "litologia_3": ["LITOLOGIA 3", "LITOLOGIA_3", "LITO 3", "LITO3"],
    "tipo_litologico": ["TIPO LITOLOGICO", "TIPO_LITOLOGICO", "TIPO LITOLICO", "TIPOLITOLOGICO"],
    "este": ["ESTE (M)", "ESTE(M)", "ESTE", "EAST"],
    "norte": ["NORTE (M)", "NORTE(M)", "NORTE", "NORTH"],
    "elevacion": ["ELEVACION (MSNM)", "ELEVACION(MSNM)", "ELEVACION", "COTA", "Z"],
    "espesor_d": ["ESPESOR D (CM)", "ESPESOR D", "ESPESORD(CM)", "ESPESORD", "ESPESOR"],
    "longitud_l": ["LONGITUD L (CM)", "LONGITUD L", "LONGITUDL(CM)", "LONGITUDL", "LONGITUD"],
    "ancho_w1": ["ANCHO W1 (CM)", "ANCHO W1", "ANCHOW1(CM)", "ANCHOW1"],
    "ancho_w2": ["ANCHO W2 (CM)", "ANCHO W2", "ANCHOW2(CM)", "ANCHOW2"],
    "ancho_w": ["ANCHO W (CM)", "ANCHO W", "ANCHOW(CM)", "ANCHOW"],
    "muestra_valida_long": ["MUESTRA VALIDA - LONGITUD", "MUESTRA VALIDA LONGITUD", "VALIDA LONGITUD"],
    "muestra_valida_ancho": ["MUESTRA VALIDA - ANCHO", "MUESTRA VALIDA ANCHO", "VALIDA ANCHO"],
    "fuerza_p": ["FUERZA P (KN)", "FUERZA P", "FUERZAP(KN)", "FUERZAP", "FUERZA"],
    "direccion_rotura": ["DIRECCION DE ROTURA", "DIRECCION DE RUPTURA", "DIRECCION_ROTURA", "DIRECCION ROTURA"],
    "tipo_fractura": ["TIPO DE FRACTURA", "TIPO FRACTURA", "TIPO_FRACTURA"],
    "diametro_equiv": ["DIAMETRO EQUIVALENTE (CM)", "DIAMETRO EQUIVALENTE", "DIAMETROEQUIVALENTE"],
    "f": ["F", "FACTOR F", "FACTOR_F"],
    "is_mpa": ["IS (MPA)", "IS(MPA)", "IS"],
    "is50_mpa": ["IS(50) (MPA)", "IS50 (MPA)", "IS(50)", "IS50"],
    "factor_k": ["FACTOR DE CONVERSION K", "FACTOR DE CONVERSION", "FACTOR K", "FACTOR_K", "K"],
    "ucs_mpa": ["RCS/UCS (MPA)", "RCS (MPA)", "UCS (MPA)", "RCS", "UCS"],
    "resistencia_isrm": ["RESISTENCIA ISRM", "RESISTENCIA_ISRM", "ISRM"],
    "observaciones": ["OBSERVACIONES", "OBSERVACION", "COMENTARIOS", "COMENTARIO"],
}


def sanitize_date(val: Any) -> Tuple[Optional[datetime], Optional[str]]:
    """Compatibility facade over the shared legacy PLT date parser."""
    return parse_plt_date(val)


def is_formula_error(val: Any) -> bool:
    """Compatibility facade over declared PLT formula markers."""
    return formula_value_error(val)


def normalize_lithology_group(group_val: Any) -> str:
    """Compatibility facade for legacy PLT group normalization."""
    return normalize_plt_group(group_val)


def resolve_expected_lithology(l1: str, l2: str, l3: str, project: str = "ferrobamba") -> Tuple[Optional[str], Optional[float]]:
    """Compatibility facade over the shared legacy first-match PLT resolver."""
    return resolve_plt_lithology(l1,l2,l3,project=project)


def get_expected_isrm(ucs_val: Optional[float]) -> Optional[str]:
    """Compatibility facade over the declared PLT classification policy."""
    return expected_isrm(ucs_val)


def normalize_sample_code(celda: str, muestra: str) -> str:
    """Compatibility facade for canonical identity formatting."""
    return canonical_sample_code(celda, muestra)


def are_sample_codes_compatible(actual: str, celda: str, muestra: str) -> bool:
    """Compatibility facade for existing separator-tolerant matching."""
    return compatible_sample_code(actual, celda, muestra)


def extract_cell_and_sample(codigo_muestra_raw: Any, celda_raw: Any) -> Tuple[str, str]:
    """Compatibility facade preserving compact-format extraction and inheritance."""
    return extract_identity(codigo_muestra_raw, celda_raw)


def detect_plt_file_format(file_path: str) -> Tuple[str, int]:
    """
    Autodetecta el formato del archivo Excel de Ensayos PLT.
    Retorna (FORMAT_TYPE, header_row_idx).
    - 'COMPACT_FIELD': Encabezados en fila 3 (index 2), datos desde fila 6.
    - 'STANDARD_34': Encabezados en fila 0 o 1, 34 columnas estándar.
    """
    wb = None
    try:
        wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
        ws = wb.active

        sample_rows = [
            list(r_vals[:29])
            for r_vals in ws.iter_rows(min_row=1, max_row=8, max_col=29, values_only=True)
        ]

        # Chequear si fila 3 (index 2) tiene 'Código de muestra' o 'Espesor'
        if len(sample_rows) >= 3:
            r3_text = " ".join([_norm_str(v) for v in sample_rows[2] if v is not None])
            if ("CODIGO DE MUESTRA" in r3_text or "MUESTRA VALIDA" in r3_text) and ("ESPESOR" in r3_text or "LITO" in r3_text):
                return "FORMAT_COMPACT_FIELD", 2

        # Chequear formato estándar
        for idx in range(min(4, len(sample_rows))):
            r_text = " ".join([_norm_str(v) for v in sample_rows[idx] if v is not None])
            if "CAMPANA" in r_text or "FECHA DE ENSAYO" in r_text or "LABORATORIO" in r_text:
                return "FORMAT_STANDARD_34", idx

        return "FORMAT_STANDARD_34", 1
    except Exception:
        return "STANDARD_34", 1
    finally:
        if wb is not None:
            try:
                wb.close()
            except Exception:
                pass


def detect_header_row(file_path: str, max_check: int = 10) -> int:
    """Detecta el índice de fila (0-indexed) donde residen los nombres de columna reales."""
    _, header_idx = detect_plt_file_format(file_path)
    return header_idx


# =============================================================================
# VALIDADOR 1: FORMATO ESTÁNDAR 34 COLUMNAS
# =============================================================================
def validate_plt_standard_34(
    file_path: str,
    header_row_idx: int = 1,
    tolerance: float = PLT_REVIEW_TOLERANCE,
    project: str = "ferrobamba",
) -> dict:
    """
    Audita un archivo Excel de Ensayos PLT en formato estándar de 34 columnas.
    """
    wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
    col_map: Dict[str, str] = {}
    col_pos: Dict[str, int] = {}
    rows_compact: List[Tuple[Any, ...]] = []

    try:
        ws = wb.worksheets[0]
        hdr_rows = list(ws.iter_rows(
            min_row=header_row_idx + 1,
            max_row=header_row_idx + 1,
            values_only=True,
        ))
        if not hdr_rows:
            return {
                "formato_detectado": "FORMAT_STANDARD_34",
                "total_filas_procesadas": 0,
                "incidencias": [],
                "resumen_por_celda": {},
                "resumen_fractura": {"M": 0, "E": 0, "C": 0, "otros": 0},
            }

        columns = dedup_pandas_headers(hdr_rows[0])
        col_idx_map: Dict[str, int] = {}

        for canon_key, synonyms in PLT_CANONICAL_COLUMNS.items():
            found = False
            for c_i, raw_col in enumerate(columns):
                raw_norm = _norm_str(raw_col)
                if raw_norm in synonyms:
                    col_map[canon_key] = raw_col
                    col_idx_map[canon_key] = c_i
                    found = True
                    break
            if not found:
                for c_i, raw_col in enumerate(columns):
                    raw_norm = _norm_str(raw_col)
                    if any(s in raw_norm for s in synonyms if len(s) > 3):
                        col_map[canon_key] = raw_col
                        col_idx_map[canon_key] = c_i
                        break

        mapped_keys = list(col_idx_map.keys())
        col_pos = {k: pos for pos, k in enumerate(mapped_keys)}
        mapped_indices = [col_idx_map[k] for k in mapped_keys]
        max_col_to_read = (max(mapped_indices) + 1) if mapped_indices else 1

        for row_tuple in ws.iter_rows(
            min_row=header_row_idx + 2,
            max_col=max_col_to_read,
            values_only=True,
        ):
            rlen = len(row_tuple)
            compact_row = tuple(
                ("" if row_tuple[ci] is None else row_tuple[ci]) if ci < rlen else ""
                for ci in mapped_indices
            )
            rows_compact.append(compact_row)
    finally:
        wb.close()

    # Paridad con pandas: recortar filas completamente vacías al final de la hoja
    while rows_compact and all(v == "" for v in rows_compact[-1]):
        rows_compact.pop()

    incidencias: List[dict] = []
    total_filas = len(rows_compact)

    pos_fecha = col_pos.get("fecha_ensayo")
    pos_celda = col_pos.get("celda_mapeo")
    pos_muestra = col_pos.get("muestra")
    pos_campania = col_pos.get("campania")
    pos_tipo_lito = col_pos.get("tipo_litologico")
    pos_nivel = col_pos.get("nivel")
    pos_este = col_pos.get("este")
    pos_norte = col_pos.get("norte")
    pos_elev = col_pos.get("elevacion")
    err_check_positions = [col_pos[k] for k in formula_fields() if k in col_pos]

    cell_groups: Dict[Tuple[str, str], List[Tuple[int, str, int]]] = defaultdict(list)
    for idx, row_t in enumerate(rows_compact):
        fila_excel = idx + header_row_idx + 2
        fecha_raw = row_t[pos_fecha] if pos_fecha is not None else None
        _, fecha_str = sanitize_date(fecha_raw)
        celda_raw = str((row_t[pos_celda] if pos_celda is not None else "") or "").strip().upper()
        muestra_raw = str((row_t[pos_muestra] if pos_muestra is not None else "") or "").strip().upper()

        group_key = (fecha_str or "SIN_FECHA", celda_raw or f"FILA_{fila_excel}")
        cell_groups[group_key].append((fila_excel, muestra_raw, idx))

    resumen_celdas: Dict[str, dict] = {}
    for (fecha_k, celda_k), group_rows in cell_groups.items():
        count_muestras = len(group_rows)
        muestras_secuencia = [r[1] for r in group_rows]
        secuencia_str = "-".join(muestras_secuencia) if muestras_secuencia else "VACÍA"
        filas_nums = [r[0] for r in group_rows]

        first_row = rows_compact[group_rows[0][2]]
        camp_val = first_row[pos_campania] if pos_campania is not None else None
        lito_val = normalize_lithology_group(first_row[pos_tipo_lito] if pos_tipo_lito is not None else None)
        nivel_val = sanitize_number(first_row[pos_nivel] if pos_nivel is not None else None)

        cell_summary_key = f"{celda_k} ({fecha_k})" if fecha_k != "SIN_FECHA" else celda_k
        group_alertas = 0
        group_advertencias = 0
        group_vacios = 0

        has_formula_err = plt_integrity_invalid('ERR_PLT_CELDA_ANOMALA', values=(
            rows_compact[r[2]][ep] for r in group_rows for ep in err_check_positions
        ))

        if has_formula_err:
            estado_secuencia = "ANÓMALA (#ERR FÓRMULA)"
            for r in group_rows:
                rule_obj = RULES_REGISTRY_PLT["ERR_PLT_CELDA_ANOMALA"]
                group_issue_severity = record_group_issue(incidencias, rule_obj, {
                    "fila_excel": r[0],
                    "celda_mapeo": celda_k,
                    "campania": camp_val,
                    "columna": "Celda de mapeo",
                    "valor_actual": "#ERR",
                    "mensaje": anomaly_message(celda_k),
                })
                group_alertas += group_issue_severity == 'ALERTA'
                group_advertencias += group_issue_severity == 'ADVERTENCIA'
                group_vacios += group_issue_severity == 'VACIO'
        elif count_muestras == expected_sample_count():
            if not plt_group_invalid('WRN_PLT_SECUENCIA_DESORDEN', samples=muestras_secuencia):
                estado_secuencia = f"CORRECTO ({'-'.join(expected_sample_sequence())})"
            else:
                estado_secuencia = f"ORDEN INCORRECTO ({secuencia_str})"
                rule_obj = RULES_REGISTRY_PLT["WRN_PLT_SECUENCIA_DESORDEN"]
                group_issue_severity = record_group_issue(incidencias, rule_obj, {
                    "fila_excel": filas_nums[0],
                    "celda_mapeo": celda_k,
                    "campania": camp_val,
                    "columna": "Muestra",
                    "valor_actual": secuencia_str,
                    "mensaje": rule_obj.format_message(celda=celda_k, secuencia=secuencia_str),
                })
                group_alertas += group_issue_severity == 'ALERTA'
                group_advertencias += group_issue_severity == 'ADVERTENCIA'
                group_vacios += group_issue_severity == 'VACIO'
        elif plt_group_invalid('WRN_PLT_CELDA_INCOMPLETA', samples=muestras_secuencia):
            estado_secuencia = f"INCOMPLETA ({count_muestras}/{expected_sample_count()}: {secuencia_str})"
            rule_obj = RULES_REGISTRY_PLT["WRN_PLT_CELDA_INCOMPLETA"]
            group_issue_severity = record_group_issue(incidencias, rule_obj, {
                "fila_excel": filas_nums[0],
                "celda_mapeo": celda_k,
                "campania": camp_val,
                "columna": "Celda de mapeo",
                "valor_actual": secuencia_str,
                "mensaje": rule_obj.format_message(celda=celda_k, count=count_muestras, secuencia=secuencia_str),
            })
            group_alertas += group_issue_severity == 'ALERTA'
            group_advertencias += group_issue_severity == 'ADVERTENCIA'
            group_vacios += group_issue_severity == 'VACIO'
        elif plt_group_invalid('WRN_PLT_CELDA_EXCEDENTE', samples=muestras_secuencia):
            estado_secuencia = f"EXCEDENTE ({count_muestras}/{expected_sample_count()}: {secuencia_str})"
            rule_obj = RULES_REGISTRY_PLT["WRN_PLT_CELDA_EXCEDENTE"]
            group_issue_severity = record_group_issue(incidencias, rule_obj, {
                "fila_excel": filas_nums[0],
                "celda_mapeo": celda_k,
                "campania": camp_val,
                "columna": "Celda de mapeo",
                "valor_actual": secuencia_str,
                "mensaje": rule_obj.format_message(celda=celda_k, count=count_muestras, secuencia=secuencia_str),
            })
            group_alertas += group_issue_severity == 'ALERTA'
            group_advertencias += group_issue_severity == 'ADVERTENCIA'
            group_vacios += group_issue_severity == 'VACIO'

        # Verificar muestras duplicadas en la misma celda/fecha y coordenadas repetidas entre muestras
        seen_muestras = set()
        for fila_ex, m_raw, _ in group_rows:
            if m_raw:
                if plt_group_invalid('ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA', sample=m_raw, seen=seen_muestras):
                    rule_dup = RULES_REGISTRY_PLT["ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA"]
                    group_issue_severity = record_group_issue(incidencias, rule_dup, {
                        "fila_excel": fila_ex,
                        "celda_mapeo": celda_k,
                        "campania": camp_val,
                        "columna": col_map.get("muestra", "Muestra"),
                        "valor_actual": m_raw,
                        "mensaje": rule_dup.format_message(muestra=m_raw, celda=celda_k),
                    })
                    group_alertas += group_issue_severity == 'ALERTA'
                    group_advertencias += group_issue_severity == 'ADVERTENCIA'
                    group_vacios += group_issue_severity == 'VACIO'
                seen_muestras.add(m_raw)

        coord_occurrences: Dict[Tuple[float, float, float], List[Tuple[int, str]]] = defaultdict(list)
        for fila_ex, m_raw, r_idx in group_rows:
            r_t = rows_compact[r_idx]
            e_v = sanitize_number(r_t[pos_este]) if pos_este is not None else None
            n_v = sanitize_number(r_t[pos_norte]) if pos_norte is not None else None
            z_v = sanitize_number(r_t[pos_elev]) if pos_elev is not None else None
            if e_v is not None and n_v is not None and z_v is not None:
                coord_occurrences[coordinate_key(e_v, n_v, z_v)].append(
                    (fila_ex, m_raw or f"F{fila_ex}")
                )

        rule_coord = RULES_REGISTRY_PLT["ERR_PLT_COORD_DUPLICADAS_EN_CELDA"]
        for coord_key, occs in coord_occurrences.items():
            if plt_integrity_invalid('ERR_PLT_COORD_DUPLICADAS_EN_CELDA', occurrences=occs):
                muestras_dup_str = ", ".join(m for _, m in occs)
                coords_str = f"E={coord_key[0]}, N={coord_key[1]}, Z={coord_key[2]}"
                for fila_ex, _ in occs[1:]:
                    group_issue_severity = record_group_issue(incidencias, rule_coord, {
                        "fila_excel": fila_ex,
                        "celda_mapeo": celda_k,
                        "campania": camp_val,
                        "columna": col_map.get("este", "Este (m)"),
                        "valor_actual": coords_str,
                        "mensaje": rule_coord.format_message(
                            celda=celda_k, muestras=muestras_dup_str, coords=coords_str
                        ),
                    })
                    group_alertas += group_issue_severity == 'ALERTA'
                    group_advertencias += group_issue_severity == 'ADVERTENCIA'
                    group_vacios += group_issue_severity == 'VACIO'

        resumen_celdas[cell_summary_key] = {
            "celda": celda_k,
            "fecha": fecha_k,
            "campania": camp_val,
            "tipo_litologico": lito_val,
            "nivel": nivel_val,
            "total_muestras": count_muestras,
            "secuencia": secuencia_str,
            "estado_secuencia": estado_secuencia,
            "filas": filas_nums,
            "alertas": group_alertas,
            "advertencias": group_advertencias,
            "vacios": group_vacios,
        }

    del cell_groups
    frac_counts: Dict[str, int] = {"M": 0, "E": 0, "C": 0, "otros": 0}

    # Validación fila a fila
    lithology_context = prepare_lithology_context(project)

    for idx, row_t in enumerate(rows_compact):
        fila_excel = idx + header_row_idx + 2

        def get_val(key: str) -> Any:
            p = col_pos.get(key)
            if p is not None:
                v = row_t[p]
                return None if pd.isna(v) else v
            return None

        celda_raw = str(get_val("celda_mapeo") or "").strip().upper()
        camp_raw = get_val("campania")
        fecha_dt, fecha_str = sanitize_date(get_val("fecha_ensayo"))
        cell_key = f"{celda_raw} ({fecha_str})" if fecha_str else celda_raw

        required_subject = RequiredSubject('standard', {key:get_val(key) for key in PLT_CANONICAL_COLUMNS})
        exp_tipo, exp_k = resolve_expected_lithology(
            *(required_subject.value('litologia_'+str(n)) for n in (1,2,3)), project=project)
        required_subject.facts.update(expected_type=exp_tipo,expected_k=exp_k)
        required_attempted = set()

        def reg_err(col_key_name: str, val_actual: Any, rule_code: str, **kwargs):
            rule_obj = RULES_REGISTRY_PLT.get(rule_code)
            if not rule_obj or not plt_rule_applies(rule_code):
                return
            if rule_code == 'ERR_PLT_CAMPO_OBLIGATORIO_VACIO':
                required_attempted.add(col_key_name)
                if not plt_required_missing(col_key_name,required_subject):return
            sev = get_plt_rule_severity(rule_obj)
            msg = rule_obj.format_message(**kwargs)

            display_col = col_map.get(col_key_name, col_key_name)

            incidencias.append({
                "fila_excel": fila_excel,
                "tipo_incidencia": sev,
                "rule_code": rule_code,
                "celda_mapeo": celda_raw,
                "campania": camp_raw,
                "columna": display_col,
                "valor_actual": str(val_actual) if val_actual is not None else "—",
                "mensaje": msg,
            })

            if cell_key in resumen_celdas:
                if sev == "ALERTA":
                    resumen_celdas[cell_key]["alertas"] += 1
                elif sev == "ADVERTENCIA":
                    resumen_celdas[cell_key]["advertencias"] += 1
                elif sev == "VACIO":
                    resumen_celdas[cell_key]["vacios"] += 1

        # 1. Metadata Administrativa y Proyecto
        if is_blank(camp_raw):
            reg_err("campania", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Campaña")
        elif plt_administrative_invalid('ERR_PLT_CAMPANIA_RANGO', value=camp_raw):
            reg_err("campania", camp_raw, "ERR_PLT_CAMPANIA_RANGO", value=str(camp_raw))

        if is_blank(get_val("fecha_ensayo")):
            reg_err("fecha_ensayo", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Fecha de ensayo")
        elif plt_administrative_invalid('ERR_PLT_FORMATO_FECHA_INVALIDO', parsed_date=fecha_dt):
            reg_err("fecha_ensayo", get_val("fecha_ensayo"), "ERR_PLT_FORMATO_FECHA_INVALIDO", value=str(get_val("fecha_ensayo")))

        for col_req in ["tipo_ensayo", "ejecutado_por", "zona_muestreo"]:
            v_req = get_val(col_req)
            if is_blank(v_req):
                reg_err(col_req, None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name=col_map.get(col_req, col_req))

        nivel_raw = get_val("nivel")
        if is_blank(nivel_raw):
            reg_err("nivel", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Nivel")
        else:
            nivel_num = sanitize_number(nivel_raw)
            if nivel_num is None:
                if plt_level_invalid('ERR_PLT_NIVEL_NO_NUMERICO', raw=nivel_raw, number=nivel_num):
                    reg_err("nivel", nivel_raw, "ERR_PLT_NIVEL_NO_NUMERICO", value=str(nivel_raw))
            elif nivel_num < 0:
                reg_err("nivel", nivel_num, "ERR_PLT_NIVEL_NEGATIVO", value=nivel_num)
            elif plt_level_invalid('ERR_PLT_NIVEL_LIMITE_EXCEDIDO', number=nivel_num):
                reg_err("nivel", nivel_num, "ERR_PLT_NIVEL_LIMITE_EXCEDIDO", value=nivel_num)

        # 2. Identificación Geomecánica y Muestras
        if is_blank(celda_raw):
            reg_err("celda_mapeo", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Celda de mapeo")

        muestra_raw = _norm_str(get_val("muestra"))
        if is_blank(muestra_raw):
            reg_err("muestra", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Muestra")
        elif plt_identity_invalid('ERR_PLT_MUESTRA_LETRA_INVALIDA', value=muestra_raw):
            reg_err("muestra", muestra_raw, "ERR_PLT_MUESTRA_LETRA_INVALIDA", value=muestra_raw)

        cod_muestra_raw = get_val("codigo_muestra")
        if is_blank(cod_muestra_raw):
            reg_err("codigo_muestra", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Código de muestra")
        elif celda_raw and not plt_identity_invalid('ERR_PLT_MUESTRA_LETRA_INVALIDA', value=muestra_raw):
            if plt_identity_invalid('ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE', actual=str(cod_muestra_raw), cell=celda_raw, sample=muestra_raw):
                reg_err("codigo_muestra", cod_muestra_raw, "ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE",
                        actual=cod_muestra_raw, celda=celda_raw, muestra=muestra_raw)

        # 3. Clasificación Litológica y Factor K
        l1 = _norm_str(get_val("litologia_1"))
        l2 = _norm_str(get_val("litologia_2"))
        l3 = _norm_str(get_val("litologia_3"))
        tipo_lito_raw = _norm_str(get_val("tipo_litologico"))
        tipo_lito_norm = normalize_lithology_group(tipo_lito_raw)

        if not l1:
            reg_err("litologia_1", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Litología 1")
        elif plt_lithology_invalid('ERR_PLT_LITO1_NO_RECONOCIDO', value=l1, catalog=lithology_context):
            reg_err("litologia_1", l1, "ERR_PLT_LITO1_NO_RECONOCIDO", value=l1)

        if not l2:
            reg_err("litologia_2", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Litología 2")
        elif plt_lithology_invalid('ERR_PLT_LITO2_NO_RECONOCIDO', value=l2, catalog=lithology_context):
            reg_err("litologia_2", l2, "ERR_PLT_LITO2_NO_RECONOCIDO", value=l2)

        if not l3:
            reg_err("litologia_3", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Litología 3")
        elif plt_lithology_invalid('ERR_PLT_LITO3_NO_RECONOCIDO', value=l3, catalog=lithology_context):
            reg_err("litologia_3", l3, "ERR_PLT_LITO3_NO_RECONOCIDO", value=l3)

        if l1 and l2 and l3:
            if plt_lithology_invalid('ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA', expected_type=exp_tipo):
                reg_err("litologia_1", f"{l1}/{l2}/{l3}", "ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA",
                        lito1=l1, lito2=l2, lito3=l3)
            else:
                if not tipo_lito_raw:
                    reg_err("tipo_litologico", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Tipo litológico")
                elif plt_lithology_invalid('ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE', actual=tipo_lito_norm, expected=normalize_lithology_group(exp_tipo)):
                    reg_err("tipo_litologico", tipo_lito_raw, "ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE",
                            actual=tipo_lito_raw, expected=exp_tipo)

        # 4. Coordenadas Espaciales WGS84
        este_raw = get_val("este")
        if is_blank(este_raw):
            reg_err("este", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Este (m)")
        else:
            este_num = sanitize_number(este_raw)
            if plt_coordinate_invalid('ERR_PLT_ESTE_RANGO', este_num):
                reg_err("este", este_raw, "ERR_PLT_ESTE_RANGO", value=str(este_raw))

        norte_raw = get_val("norte")
        if is_blank(norte_raw):
            reg_err("norte", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Norte (m)")
        else:
            norte_num = sanitize_number(norte_raw)
            if plt_coordinate_invalid('ERR_PLT_NORTE_RANGO', norte_num):
                reg_err("norte", norte_raw, "ERR_PLT_NORTE_RANGO", value=str(norte_raw))

        elev_raw = get_val("elevacion")
        if is_blank(elev_raw):
            reg_err("elevacion", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Elevación (msnm)")
        else:
            elev_num = sanitize_number(elev_raw)
            if plt_coordinate_invalid('ERR_PLT_ELEVACION_RANGO', elev_num):
                reg_err("elevacion", elev_raw, "ERR_PLT_ELEVACION_RANGO", value=str(elev_raw))

        # 5. Geometría de Probeta y Criterios de Validez
        d_raw = get_val("espesor_d")
        if is_blank(d_raw):
            reg_err("espesor_d", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Espesor D (cm)")
            d_num = None
        else:
            d_num = sanitize_number(d_raw)
            if plt_positive_invalid('ERR_PLT_ESPESOR_D_RANGO', d_num):
                reg_err("espesor_d", d_raw, "ERR_PLT_ESPESOR_D_RANGO", value=str(d_raw))

        l_raw = get_val("longitud_l")
        if is_blank(l_raw):
            reg_err("longitud_l", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Longitud L (cm)")
            l_num = None
        else:
            l_num = sanitize_number(l_raw)
            if plt_positive_invalid('ERR_PLT_LONGITUD_L_RANGO', l_num):
                reg_err("longitud_l", l_raw, "ERR_PLT_LONGITUD_L_RANGO", value=str(l_raw))

        w1_raw = get_val("ancho_w1")
        if is_blank(w1_raw):
            reg_err("ancho_w1", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W1 (cm)")
            w1_num = None
        else:
            w1_num = sanitize_number(w1_raw)
            if plt_positive_invalid('ERR_PLT_ANCHO_W1_RANGO', w1_num):
                reg_err("ancho_w1", w1_raw, "ERR_PLT_ANCHO_W1_RANGO", value=str(w1_raw))

        w2_raw = get_val("ancho_w2")
        if is_blank(w2_raw):
            reg_err("ancho_w2", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W2 (cm)")
            w2_num = None
        else:
            w2_num = sanitize_number(w2_raw)
            if plt_positive_invalid('ERR_PLT_ANCHO_W2_RANGO', w2_num):
                reg_err("ancho_w2", w2_raw, "ERR_PLT_ANCHO_W2_RANGO", value=str(w2_raw))

        w_raw = get_val("ancho_w")
        w_num = sanitize_number(w_raw) if not is_blank(w_raw) else None

        calc_w = None
        if w1_num is not None and w2_num is not None:
            calc_w = mean_width(w1_num, w2_num)
            if is_blank(w_raw):
                reg_err("ancho_w", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W (cm)")
            elif plt_positive_invalid('ERR_PLT_ANCHO_W_RANGO', w_num):
                reg_err("ancho_w", w_raw, "ERR_PLT_ANCHO_W_RANGO", value=str(w_raw))
            elif plt_geometry_invalid('ERR_PLT_ANCHO_W_INCONGRUENTE', actual=w_num, expected=calc_w, tolerance=tolerance):
                reg_err("ancho_w", w_num, "ERR_PLT_ANCHO_W_INCONGRUENTE", actual=w_num, w1=w1_num, w2=w2_num, expected=calc_w)

        effective_w = w_num if w_num is not None else calc_w

        valida_l_raw = get_val("muestra_valida_long")
        valida_l_norm = _norm_str(valida_l_raw)
        if d_num is not None and l_num is not None:
            exp_val_l = length_flag(d_num, l_num)
            if not valida_l_norm:
                reg_err("muestra_valida_long", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Muestra válida - Longitud")
            elif plt_geometry_invalid('ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE', actual=valida_l_norm, d=d_num, l=l_num):
                reg_err("muestra_valida_long", valida_l_raw, "ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE",
                        actual=valida_l_raw, l=l_num, d=d_num, expected=exp_val_l)

        valida_w_raw = get_val("muestra_valida_ancho")
        valida_w_norm = _norm_str(valida_w_raw)
        if d_num is not None and effective_w is not None:
            exp_val_w = width_flag(d_num, effective_w)
            if not valida_w_norm:
                reg_err("muestra_valida_ancho", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Muestra válida - Ancho")
            elif plt_geometry_invalid('ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE', actual=valida_w_norm, d=d_num, w=effective_w):
                reg_err("muestra_valida_ancho", valida_w_raw, "ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE",
                        actual=valida_w_raw, w=effective_w, d=d_num, lim_inf=width_limit(effective_w), expected=exp_val_w)

        # Alerta geométrica fuera de norma ASTM/ISRM (ADVERTENCIA)
        geom_failures = geometry_failures(d_num, l_num, effective_w, valida_l_norm, valida_w_norm)
        if plt_geometry_invalid('WRN_PLT_GEOMETRIA_FUERA_NORMA', d=d_num, l=l_num, w=effective_w, length=valida_l_norm, width=valida_w_norm):
            reg_err(
                "muestra_valida_ancho",
                f"{valida_l_norm or '-'}/{valida_w_norm or '-'}",
                "WRN_PLT_GEOMETRIA_FUERA_NORMA",
                motivo="; ".join(geom_failures),
            )

        # 6. Ensayo Físico, Fractura y Parámetros PLT
        fuerza_raw = get_val("fuerza_p")
        if is_blank(fuerza_raw):
            reg_err("fuerza_p", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Fuerza P (kN)")
            fuerza_p = None
        else:
            fuerza_p = sanitize_number(fuerza_raw)
            if plt_positive_invalid('ERR_PLT_FUERZA_P_RANGO', fuerza_p):
                reg_err("fuerza_p", fuerza_raw, "ERR_PLT_FUERZA_P_RANGO", value=str(fuerza_raw))
            elif plt_load_fails('WRN_PLT_CARGA_P_ALTA', fuerza_p):
                reg_err("fuerza_p", fuerza_p, "WRN_PLT_CARGA_P_ALTA", value=round(fuerza_p, 3))
            elif plt_load_fails('ERR_PLT_CARGA_P_VERIFICACION', fuerza_p):
                reg_err("fuerza_p", fuerza_p, "ERR_PLT_CARGA_P_VERIFICACION", value=round(fuerza_p, 3))
        if plt_load_fails('ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P', fuerza_p, is_blank(get_val("observaciones"))):
            reg_err("observaciones", None, "ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P", p=round(fuerza_p, 3))
        dir_rot = _norm_str(get_val("direccion_rotura"))
        tipo_frac = _norm_str(get_val("tipo_fractura"))
        de_num = sanitize_number(get_val("diametro_equiv"))
        f_num = sanitize_number(get_val("f"))
        is_num = sanitize_number(get_val("is_mpa"))
        is50_num = sanitize_number(get_val("is50_mpa"))

        if not dir_rot:
            reg_err("direccion_rotura", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Dirección de rotura")
        elif plt_catalog_invalid('ERR_PLT_DIRECCION_ROTURA_CATALOGO', dir_rot):
            reg_err("direccion_rotura", dir_rot, "ERR_PLT_DIRECCION_ROTURA_CATALOGO", value=dir_rot)

        if not tipo_frac:
            reg_err("tipo_fractura", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Tipo de fractura")
            frac_counts["otros"] += 1
        elif plt_catalog_invalid('ERR_PLT_TIPO_FRACTURA_CATALOGO', tipo_frac):
            reg_err("tipo_fractura", tipo_frac, "ERR_PLT_TIPO_FRACTURA_CATALOGO", value=tipo_frac)
            frac_counts["otros"] += 1
        else:
            frac_counts[tipo_frac] = frac_counts.get(tipo_frac, 0) + 1

        calc_de = None
        if effective_w is not None and d_num is not None and (effective_w * d_num) > 0:
            de_result = calculate_formula('ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE', w=effective_w, d=d_num)
            raw_de, calc_de = de_result.comparison, de_result.display
            if de_num is None:
                reg_err("diametro_equiv", get_val("diametro_equiv"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Diámetro equivalente (cm)")
            elif plt_formula_invalid('ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE', actual=de_num, expected=raw_de):
                reg_err("diametro_equiv", de_num, "ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE",
                        actual=de_num, w=effective_w, d=d_num, expected=calc_de)

        effective_de = de_num if de_num is not None else calc_de

        calc_f = None
        if effective_de is not None and effective_de > 0:
            calc_f = calculate_formula('ERR_PLT_FACTOR_F_INCONGRUENTE', de=effective_de).display

            if f_num is None:
                reg_err("f", get_val("f"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Factor F")
            elif plt_formula_invalid('ERR_PLT_FACTOR_F_INCONGRUENTE', actual=f_num, expected=calc_f, tolerance=tolerance):
                reg_err("f", f_num, "ERR_PLT_FACTOR_F_INCONGRUENTE",
                        actual=f_num, de_mm=diameter_mm_for_message(effective_de), expected=calc_f)

        calc_is = None
        if fuerza_p is not None and effective_de is not None and effective_de > 0:
            calc_is = calculate_formula('ERR_PLT_IS_INCONGRUENTE', p=fuerza_p, de=effective_de).display
            if is_num is None:
                reg_err("is_mpa", get_val("is_mpa"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Is (MPa)")
            elif plt_formula_invalid('ERR_PLT_IS_INCONGRUENTE', actual=is_num, expected=calc_is, tolerance=tolerance):
                reg_err("is_mpa", is_num, "ERR_PLT_IS_INCONGRUENTE",
                        actual=is_num, p=fuerza_p, de=effective_de, expected=calc_is)

        effective_is = is_num if is_num is not None else calc_is
        effective_f = f_num if f_num is not None else calc_f
        calc_is50 = None
        if effective_is is not None and effective_f is not None:
            calc_is50 = calculate_formula('ERR_PLT_IS50_INCONGRUENTE', is_value=effective_is, f=effective_f).display
            if is50_num is None:
                reg_err("is50_mpa", get_val("is50_mpa"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Is(50) (MPa)")
            elif plt_formula_invalid('ERR_PLT_IS50_INCONGRUENTE', actual=is50_num, expected=calc_is50, tolerance=tolerance):
                reg_err("is50_mpa", is50_num, "ERR_PLT_IS50_INCONGRUENTE",
                        actual=is50_num, f=effective_f, is_val=effective_is, expected=calc_is50)

        # 7. Resistencia de Roca (K, UCS, ISRM)
        factor_k_num = sanitize_number(get_val("factor_k"))
        ucs_num = sanitize_number(get_val("ucs_mpa"))
        isrm_raw = _norm_str(get_val("resistencia_isrm"))

        if factor_k_num is None:
            reg_err("factor_k", get_val("factor_k"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Factor de conversión K")
        else:
            if plt_strength_invalid('ERR_PLT_FACTOR_K_RANGO', actual=factor_k_num):
                reg_err("factor_k", factor_k_num, "ERR_PLT_FACTOR_K_RANGO", value=factor_k_num)
            elif plt_strength_invalid('ERR_PLT_FACTOR_K_INCORRECTO', actual=factor_k_num, expected=exp_k, tolerance=tolerance):
                reg_err("factor_k", factor_k_num, "ERR_PLT_FACTOR_K_INCORRECTO",
                        actual=factor_k_num, litos=f"{l1}/{l2}/{l3}", expected=exp_k)

        effective_k = factor_k_num if factor_k_num is not None else exp_k
        effective_is50 = is50_num if is50_num is not None else calc_is50

        calc_ucs = None
        if effective_is50 is not None and effective_k is not None:
            calc_ucs = calculate_ucs(effective_is50, effective_k)
            if ucs_num is None:
                reg_err("ucs_mpa", get_val("ucs_mpa"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="RCS/UCS (MPa)")
            elif plt_strength_invalid('ERR_PLT_UCS_INCONGRUENTE', actual=ucs_num, expected=calc_ucs, tolerance=tolerance):
                reg_err("ucs_mpa", ucs_num, "ERR_PLT_UCS_INCONGRUENTE",
                        actual=ucs_num, is50=effective_is50, k=effective_k, expected=calc_ucs)

        effective_ucs = ucs_num if ucs_num is not None else calc_ucs
        if effective_ucs is not None:
            exp_isrm = get_expected_isrm(effective_ucs)
            if not isrm_raw:
                reg_err("resistencia_isrm", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Resistencia ISRM")
            elif plt_strength_invalid('ERR_PLT_RESISTENCIA_ISRM_CATALOGO', actual=isrm_raw, ucs=effective_ucs):
                reg_err("resistencia_isrm", isrm_raw, "ERR_PLT_RESISTENCIA_ISRM_CATALOGO",
                        actual=isrm_raw, ucs_val=isrm_display(effective_ucs), expected=exp_isrm)

        for field,value,label in remaining_required(required_subject,required_attempted):
            reg_err(field,value,'ERR_PLT_CAMPO_OBLIGATORIO_VACIO',col_name=label)

    del rows_compact

    return {
        "formato_detectado": "FORMAT_STANDARD_34",
        "total_filas_procesadas": total_filas,
        "incidencias": incidencias,
        "resumen_por_celda": resumen_celdas,
        "resumen_fractura": frac_counts,
    }


# =============================================================================
# VALIDADOR 2: FORMATO DE CAMPO COMPACTO (03 feb1.xlsx)
# =============================================================================
def validate_plt_compact_field(
    file_path: str,
    header_row_idx: int = 2,
    tolerance: float = PLT_REVIEW_TOLERANCE,
    project: str = "ferrobamba",
) -> dict:
    """
    Valida planillas de campo compactas de Ensayos PLT (ej. 03 feb1.xlsx).
    Encabezados en fila 3 (index 2), datos desde fila 6 (index 5).
    """
    wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
    rows_data: List[dict] = []
    current_cell = ""

    try:
        ws = wb.active

        for r, row_tuple in enumerate(ws.iter_rows(min_row=6, max_col=29, values_only=True), start=6):
            row_vals = list(row_tuple)
            if len(row_vals) < 29:
                row_vals.extend([None] * (29 - len(row_vals)))
            if not any(v is not None for v in row_vals):
                continue

            celda_raw = row_vals[0]
            cod_muestra_raw = row_vals[1]

            if celda_raw and str(celda_raw).strip():
                current_cell = str(celda_raw).strip().upper()

            extracted_cell, extracted_sample = extract_cell_and_sample(cod_muestra_raw, current_cell)
            if extracted_cell:
                current_cell = extracted_cell

            rows_data.append({
                "fila_excel": r,
                "celda": current_cell,
                "muestra": extracted_sample,
                "cod_muestra": cod_muestra_raw,
                "lito1": row_vals[2],
                "lito2": row_vals[3],
                "lito3": row_vals[4],
                "este": row_vals[5],
                "norte": row_vals[6],
                "cota": row_vals[7],
                "d": row_vals[8],
                "l": row_vals[9],
                "w1": row_vals[10],
                "w2": row_vals[11],
                "w": row_vals[12],
                "val_l": row_vals[13],
                "val_w": row_vals[14],
                "p": row_vals[15],
                "dir": row_vals[16],
                "frac": row_vals[17],
                "de": row_vals[18],
                "f": row_vals[19],
                "is": row_vals[20],
                "is50": row_vals[21],
                "ucs": row_vals[22],
                "isrm": row_vals[23],
                "obs": row_vals[24] if len(row_vals) > 24 else None,
            })
    finally:
        wb.close()

    incidencias: List[dict] = []
    total_filas = len(rows_data)

    # 1. Agrupamiento por Celda para evaluar Secuencia ABCD
    cell_groups: Dict[str, List[dict]] = defaultdict(list)
    for rd in rows_data:
        cell_groups[rd["celda"] or f"FILA_{rd['fila_excel']}"].append(rd)

    resumen_celdas: Dict[str, dict] = {}
    for celda_k, group_rows in cell_groups.items():
        count_muestras = len(group_rows)
        muestras_secuencia = [r["muestra"] for r in group_rows]
        secuencia_str = "-".join(muestras_secuencia) if muestras_secuencia else "VACÍA"
        filas_nums = [r["fila_excel"] for r in group_rows]

        first_row = group_rows[0]
        lito_val = str(first_row.get("lito1") or "").strip().upper()
        group_alertas = 0
        group_advertencias = 0
        group_vacios = 0

        has_formula_err = plt_integrity_invalid('ERR_PLT_CELDA_ANOMALA', values=(
            r.get(k) for r in group_rows for k in formula_fields().values()
        ))

        if has_formula_err:
            estado_secuencia = "ANÓMALA (#ERR FÓRMULA)"
            for r in group_rows:
                rule_obj = RULES_REGISTRY_PLT["ERR_PLT_CELDA_ANOMALA"]
                group_issue_severity = record_group_issue(incidencias, rule_obj, {
                    "fila_excel": r["fila_excel"],
                    "celda_mapeo": celda_k,
                    "campania": "N/A",
                    "columna": "Celda de mapeo",
                    "valor_actual": "#ERR",
                    "mensaje": anomaly_message(celda_k),
                })
                group_alertas += group_issue_severity == 'ALERTA'
                group_advertencias += group_issue_severity == 'ADVERTENCIA'
                group_vacios += group_issue_severity == 'VACIO'
        elif count_muestras == expected_sample_count():
            if not plt_group_invalid('WRN_PLT_SECUENCIA_DESORDEN', samples=muestras_secuencia):
                estado_secuencia = f"CORRECTO ({'-'.join(expected_sample_sequence())})"
            else:
                estado_secuencia = f"ORDEN INCORRECTO ({secuencia_str})"
                rule_obj = RULES_REGISTRY_PLT["WRN_PLT_SECUENCIA_DESORDEN"]
                group_issue_severity = record_group_issue(incidencias, rule_obj, {
                    "fila_excel": filas_nums[0],
                    "celda_mapeo": celda_k,
                    "campania": "N/A",
                    "columna": "Código de muestra",
                    "valor_actual": secuencia_str,
                    "mensaje": rule_obj.format_message(celda=celda_k, secuencia=secuencia_str),
                })
                group_alertas += group_issue_severity == 'ALERTA'
                group_advertencias += group_issue_severity == 'ADVERTENCIA'
                group_vacios += group_issue_severity == 'VACIO'
        elif plt_group_invalid('WRN_PLT_CELDA_INCOMPLETA', samples=muestras_secuencia):
            estado_secuencia = f"INCOMPLETA ({count_muestras}/{expected_sample_count()}: {secuencia_str})"
            rule_obj = RULES_REGISTRY_PLT["WRN_PLT_CELDA_INCOMPLETA"]
            group_issue_severity = record_group_issue(incidencias, rule_obj, {
                "fila_excel": filas_nums[0],
                "celda_mapeo": celda_k,
                "campania": "N/A",
                "columna": "Código de muestra",
                "valor_actual": secuencia_str,
                "mensaje": rule_obj.format_message(celda=celda_k, count=count_muestras, secuencia=secuencia_str),
            })
            group_alertas += group_issue_severity == 'ALERTA'
            group_advertencias += group_issue_severity == 'ADVERTENCIA'
            group_vacios += group_issue_severity == 'VACIO'
        elif plt_group_invalid('WRN_PLT_CELDA_EXCEDENTE', samples=muestras_secuencia):
            estado_secuencia = f"EXCEDENTE ({count_muestras}/{expected_sample_count()}: {secuencia_str})"
            rule_obj = RULES_REGISTRY_PLT["WRN_PLT_CELDA_EXCEDENTE"]
            group_issue_severity = record_group_issue(incidencias, rule_obj, {
                "fila_excel": filas_nums[0],
                "celda_mapeo": celda_k,
                "campania": "N/A",
                "columna": "Código de muestra",
                "valor_actual": secuencia_str,
                "mensaje": rule_obj.format_message(celda=celda_k, count=count_muestras, secuencia=secuencia_str),
            })
            group_alertas += group_issue_severity == 'ALERTA'
            group_advertencias += group_issue_severity == 'ADVERTENCIA'
            group_vacios += group_issue_severity == 'VACIO'

        # Verificar muestras duplicadas en la misma celda y coordenadas repetidas entre muestras
        seen_muestras = set()
        for r in group_rows:
            m_raw = str(r.get("muestra") or "").strip().upper()
            if m_raw:
                if plt_group_invalid('ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA', sample=m_raw, seen=seen_muestras):
                    rule_dup = RULES_REGISTRY_PLT["ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA"]
                    group_issue_severity = record_group_issue(incidencias, rule_dup, {
                        "fila_excel": r["fila_excel"],
                        "celda_mapeo": celda_k,
                        "campania": "N/A",
                        "columna": "Código de muestra",
                        "valor_actual": m_raw,
                        "mensaje": rule_dup.format_message(muestra=m_raw, celda=celda_k),
                    })
                    group_alertas += group_issue_severity == 'ALERTA'
                    group_advertencias += group_issue_severity == 'ADVERTENCIA'
                    group_vacios += group_issue_severity == 'VACIO'
                seen_muestras.add(m_raw)

        coord_occurrences: Dict[Tuple[float, float, float], List[Tuple[int, str]]] = defaultdict(list)
        for r in group_rows:
            e_v = sanitize_number(r.get("este"))
            n_v = sanitize_number(r.get("norte"))
            z_v = sanitize_number(r.get("cota"))
            if e_v is not None and n_v is not None and z_v is not None:
                m_raw = str(r.get("muestra") or "").strip().upper()
                coord_occurrences[coordinate_key(e_v, n_v, z_v)].append(
                    (r["fila_excel"], m_raw or f"F{r['fila_excel']}")
                )

        rule_coord = RULES_REGISTRY_PLT["ERR_PLT_COORD_DUPLICADAS_EN_CELDA"]
        for coord_key, occs in coord_occurrences.items():
            if plt_integrity_invalid('ERR_PLT_COORD_DUPLICADAS_EN_CELDA', occurrences=occs):
                muestras_dup_str = ", ".join(m for _, m in occs)
                coords_str = f"E={coord_key[0]}, N={coord_key[1]}, Z={coord_key[2]}"
                for fila_ex, _ in occs[1:]:
                    group_issue_severity = record_group_issue(incidencias, rule_coord, {
                        "fila_excel": fila_ex,
                        "celda_mapeo": celda_k,
                        "campania": "N/A",
                        "columna": "Este",
                        "valor_actual": coords_str,
                        "mensaje": rule_coord.format_message(
                            celda=celda_k, muestras=muestras_dup_str, coords=coords_str
                        ),
                    })
                    group_alertas += group_issue_severity == 'ALERTA'
                    group_advertencias += group_issue_severity == 'ADVERTENCIA'
                    group_vacios += group_issue_severity == 'VACIO'

        resumen_celdas[celda_k] = {
            "celda": celda_k,
            "fecha": "N/A",
            "campania": "N/A",
            "tipo_litologico": lito_val,
            "nivel": "N/A",
            "total_muestras": count_muestras,
            "secuencia": secuencia_str,
            "estado_secuencia": estado_secuencia,
            "filas": filas_nums,
            "alertas": group_alertas,
            "advertencias": group_advertencias,
            "vacios": group_vacios,
        }

    frac_counts: Dict[str, int] = {"M": 0, "E": 0, "C": 0, "otros": 0}

    # 2. Validación Fila a Fila sobre columnas presentes en Formato de Campo
    lithology_context = prepare_lithology_context(project)

    for rd in rows_data:
        fila_excel = rd["fila_excel"]
        celda_act = rd["celda"]
        muestra_act = rd["muestra"]
        cod_muestra_act = rd["cod_muestra"]

        required_subject = RequiredSubject('compact', rd)
        exp_tipo, exp_k = resolve_expected_lithology(
            *(required_subject.value('litologia_'+str(n)) for n in (1,2,3)), project=project)
        required_subject.facts.update(expected_type=exp_tipo,expected_k=exp_k)
        required_attempted = set()

        def reg_err_comp(col_name_display: str, val_actual: Any, rule_code: str, **kwargs):
            rule_obj = RULES_REGISTRY_PLT.get(rule_code)
            if not rule_obj or not plt_rule_applies(rule_code):
                return
            if rule_code == 'ERR_PLT_CAMPO_OBLIGATORIO_VACIO':
                field=kwargs.pop('_required_field',None)
                required_attempted.add(field)
                if not plt_required_missing(field,required_subject):return
            sev = get_plt_rule_severity(rule_obj)
            msg = rule_obj.format_message(**kwargs)

            incidencias.append({
                "fila_excel": fila_excel,
                "tipo_incidencia": sev,
                "rule_code": rule_code,
                "celda_mapeo": celda_act,
                "campania": "N/A",
                "columna": col_name_display,
                "valor_actual": str(val_actual) if val_actual is not None else "—",
                "mensaje": msg,
            })

            if celda_act in resumen_celdas:
                if sev == "ALERTA":
                    resumen_celdas[celda_act]["alertas"] += 1
                elif sev == "ADVERTENCIA":
                    resumen_celdas[celda_act]["advertencias"] += 1
                elif sev == "VACIO":
                    resumen_celdas[celda_act]["vacios"] += 1

        # Celda y Muestra
        if not celda_act:
            reg_err_comp("Celda de mapeo", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Celda de mapeo", _required_field='celda_mapeo')

        if plt_identity_invalid('ERR_PLT_MUESTRA_LETRA_INVALIDA', value=muestra_act):
            if not muestra_act:
                reg_err_comp("Código de muestra", cod_muestra_act, "ERR_PLT_MUESTRA_LETRA_INVALIDA", value=str(cod_muestra_act))
            else:
                reg_err_comp("Código de muestra", muestra_act, "ERR_PLT_MUESTRA_LETRA_INVALIDA", value=muestra_act)

        if not cod_muestra_act:
            reg_err_comp("Código de muestra", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Código de muestra", _required_field='codigo_muestra')
        elif celda_act and muestra_act:
            if plt_identity_invalid('ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE', actual=str(cod_muestra_act), cell=celda_act, sample=muestra_act):
                reg_err_comp("Código de muestra", cod_muestra_act, "ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE",
                             actual=cod_muestra_act, celda=celda_act, muestra=muestra_act)

        # Litologías 1, 2, 3
        lito1_val = _norm_str(rd.get("lito1"))
        lito2_val = _norm_str(rd.get("lito2"))
        lito3_val = _norm_str(rd.get("lito3"))

        if not lito1_val:
            reg_err_comp("Lito 1", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Lito 1", _required_field='litologia_1')
        elif plt_lithology_invalid('ERR_PLT_LITO1_NO_RECONOCIDO', value=lito1_val, catalog=lithology_context):
            reg_err_comp("Lito 1", lito1_val, "ERR_PLT_LITO1_NO_RECONOCIDO", value=lito1_val)

        if not lito2_val:
            reg_err_comp("Lito 2", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Lito 2", _required_field='litologia_2')
        elif plt_lithology_invalid('ERR_PLT_LITO2_NO_RECONOCIDO', value=lito2_val, catalog=lithology_context):
            reg_err_comp("Lito 2", lito2_val, "ERR_PLT_LITO2_NO_RECONOCIDO", value=lito2_val)

        if not lito3_val:
            reg_err_comp("Lito 3", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Lito 3", _required_field='litologia_3')
        elif plt_lithology_invalid('ERR_PLT_LITO3_NO_RECONOCIDO', value=lito3_val, catalog=lithology_context):
            reg_err_comp("Lito 3", lito3_val, "ERR_PLT_LITO3_NO_RECONOCIDO", value=lito3_val)

        if lito1_val and lito2_val and lito3_val and plt_lithology_invalid('ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA', expected_type=exp_tipo):
            reg_err_comp("Lito 1", f"{lito1_val}/{lito2_val}/{lito3_val}", "ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA",
                         lito1=lito1_val, lito2=lito2_val, lito3=lito3_val)

        # Coordenadas
        este_raw = rd.get("este")
        if is_blank(este_raw):
            reg_err_comp("Este", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Este", _required_field='este')
        else:
            este_num = sanitize_number(este_raw)
            if plt_coordinate_invalid('ERR_PLT_ESTE_RANGO', este_num):
                reg_err_comp("Este", este_raw, "ERR_PLT_ESTE_RANGO", value=str(este_raw))

        norte_raw = rd.get("norte")
        if is_blank(norte_raw):
            reg_err_comp("Norte", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Norte", _required_field='norte')
        else:
            norte_num = sanitize_number(norte_raw)
            if plt_coordinate_invalid('ERR_PLT_NORTE_RANGO', norte_num):
                reg_err_comp("Norte", norte_raw, "ERR_PLT_NORTE_RANGO", value=str(norte_raw))

        cota_raw = rd.get("cota")
        if is_blank(cota_raw):
            reg_err_comp("Elevación", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Elevación", _required_field='elevacion')
        else:
            cota_num = sanitize_number(cota_raw)
            if plt_coordinate_invalid('ERR_PLT_ELEVACION_RANGO', cota_num):
                reg_err_comp("Elevación", cota_raw, "ERR_PLT_ELEVACION_RANGO", value=str(cota_raw))

        # Dimensiones D, L, W1, W2, W
        d_raw = rd.get("d")
        if is_blank(d_raw):
            reg_err_comp("Espesor D (cm)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Espesor D (cm)", _required_field='espesor_d')
            d_num = None
        else:
            d_num = sanitize_number(d_raw)
            if plt_positive_invalid('ERR_PLT_ESPESOR_D_RANGO', d_num):
                reg_err_comp("Espesor D (cm)", d_raw, "ERR_PLT_ESPESOR_D_RANGO", value=str(d_raw))

        l_raw = rd.get("l")
        if is_blank(l_raw):
            reg_err_comp("Longitud L (cm)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Longitud L (cm)", _required_field='longitud_l')
            l_num = None
        else:
            l_num = sanitize_number(l_raw)
            if plt_positive_invalid('ERR_PLT_LONGITUD_L_RANGO', l_num):
                reg_err_comp("Longitud L (cm)", l_raw, "ERR_PLT_LONGITUD_L_RANGO", value=str(l_raw))

        w1_raw = rd.get("w1")
        if is_blank(w1_raw):
            reg_err_comp("Ancho W1 (cm)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W1 (cm)", _required_field='ancho_w1')
            w1_num = None
        else:
            w1_num = sanitize_number(w1_raw)
            if plt_positive_invalid('ERR_PLT_ANCHO_W1_RANGO', w1_num):
                reg_err_comp("Ancho W1 (cm)", w1_raw, "ERR_PLT_ANCHO_W1_RANGO", value=str(w1_raw))

        w2_raw = rd.get("w2")
        if is_blank(w2_raw):
            reg_err_comp("Ancho W2 (cm)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W2 (cm)", _required_field='ancho_w2')
            w2_num = None
        else:
            w2_num = sanitize_number(w2_raw)
            if plt_positive_invalid('ERR_PLT_ANCHO_W2_RANGO', w2_num):
                reg_err_comp("Ancho W2 (cm)", w2_raw, "ERR_PLT_ANCHO_W2_RANGO", value=str(w2_raw))

        w_raw = rd.get("w")
        w_num = sanitize_number(w_raw) if not is_blank(w_raw) else None
        calc_w = None
        if w1_num is not None and w2_num is not None:
            calc_w = mean_width(w1_num, w2_num)
            if is_blank(w_raw):
                reg_err_comp("Ancho W (cm)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W (cm)", _required_field='ancho_w')
            elif plt_positive_invalid('ERR_PLT_ANCHO_W_RANGO', w_num):
                reg_err_comp("Ancho W (cm)", w_raw, "ERR_PLT_ANCHO_W_RANGO", value=str(w_raw))
            elif plt_geometry_invalid('ERR_PLT_ANCHO_W_INCONGRUENTE', actual=w_num, expected=calc_w, tolerance=tolerance):
                reg_err_comp("Ancho W (cm)", w_num, "ERR_PLT_ANCHO_W_INCONGRUENTE", actual=w_num, w1=w1_num, w2=w2_num, expected=calc_w)

        effective_w = w_num if w_num is not None else calc_w

        valida_l_raw = rd.get("val_l")
        valida_l_norm = _norm_str(valida_l_raw)
        if d_num is not None and l_num is not None:
            exp_val_l = length_flag(d_num, l_num)
            if not valida_l_norm:
                reg_err_comp("Muestra válida - longitud", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Muestra válida - longitud", _required_field='muestra_valida_long')
            elif plt_geometry_invalid('ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE', actual=valida_l_norm, d=d_num, l=l_num):
                reg_err_comp("Muestra válida - longitud", valida_l_raw, "ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE",
                             actual=valida_l_raw, l=l_num, d=d_num, expected=exp_val_l)

        valida_w_raw = rd.get("val_w")
        valida_w_norm = _norm_str(valida_w_raw)
        if d_num is not None and effective_w is not None:
            exp_val_w = width_flag(d_num, effective_w)
            if not valida_w_norm:
                reg_err_comp("Muestra válida - ancHP", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Muestra válida - ancHP", _required_field='muestra_valida_ancho')
            elif plt_geometry_invalid('ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE', actual=valida_w_norm, d=d_num, w=effective_w):
                reg_err_comp("Muestra válida - ancHP", valida_w_raw, "ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE",
                             actual=valida_w_raw, w=effective_w, d=d_num, lim_inf=width_limit(effective_w), expected=exp_val_w)

        # Alerta geométrica fuera de norma ASTM/ISRM (ADVERTENCIA)
        geom_failures = geometry_failures(d_num, l_num, effective_w, valida_l_norm, valida_w_norm)
        if plt_geometry_invalid('WRN_PLT_GEOMETRIA_FUERA_NORMA', d=d_num, l=l_num, w=effective_w, length=valida_l_norm, width=valida_w_norm):
            reg_err_comp(
                "Muestra válida - ancHP",
                f"{valida_l_norm or '-'}/{valida_w_norm or '-'}",
                "WRN_PLT_GEOMETRIA_FUERA_NORMA",
                motivo="; ".join(geom_failures),
            )

        # Fuerza P, Dirección de Rotura y Fractura
        p_raw = rd.get("p")
        if is_blank(p_raw):
            reg_err_comp("Fuerza P (kN)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Fuerza P (kN)", _required_field='fuerza_p')
            p_num = None
        else:
            p_num = sanitize_number(p_raw)
            if plt_positive_invalid('ERR_PLT_FUERZA_P_RANGO', p_num):
                reg_err_comp("Fuerza P (kN)", p_raw, "ERR_PLT_FUERZA_P_RANGO", value=str(p_raw))
            elif plt_load_fails('WRN_PLT_CARGA_P_ALTA', p_num):
                reg_err_comp("Fuerza P (kN)", p_num, "WRN_PLT_CARGA_P_ALTA", value=round(p_num, 3))
            elif plt_load_fails('ERR_PLT_CARGA_P_VERIFICACION', p_num):
                reg_err_comp("Fuerza P (kN)", p_num, "ERR_PLT_CARGA_P_VERIFICACION", value=round(p_num, 3))
        if plt_load_fails('ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P', p_num, is_blank(rd.get("obs"))):
            reg_err_comp("Observaciones", None, "ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P", p=round(p_num, 3))

        dir_rot = _norm_str(rd.get("dir"))
        if not dir_rot:
            reg_err_comp("Dirección de rotura", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Dirección de rotura", _required_field='direccion_rotura')
        elif plt_catalog_invalid('ERR_PLT_DIRECCION_ROTURA_CATALOGO', dir_rot):
            reg_err_comp("Dirección de rotura", dir_rot, "ERR_PLT_DIRECCION_ROTURA_CATALOGO", value=dir_rot)

        tipo_frac = _norm_str(rd.get("frac"))
        if not tipo_frac:
            reg_err_comp("Tipo de fractura", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Tipo de fractura", _required_field='tipo_fractura')
            frac_counts["otros"] += 1
        elif plt_catalog_invalid('ERR_PLT_TIPO_FRACTURA_CATALOGO', tipo_frac):
            reg_err_comp("Tipo de fractura", tipo_frac, "ERR_PLT_TIPO_FRACTURA_CATALOGO", value=tipo_frac)
            frac_counts["otros"] += 1
        else:
            frac_counts[tipo_frac] = frac_counts.get(tipo_frac, 0) + 1

        # Diámetro Equivalente De
        de_num = sanitize_number(rd.get("de"))
        calc_de = None
        if effective_w is not None and d_num is not None and (effective_w * d_num) > 0:
            de_result = calculate_formula('ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE', w=effective_w, d=d_num)
            raw_de, calc_de = de_result.comparison, de_result.display
            if de_num is None:
                reg_err_comp("Diámetro equiv. (cm)", rd.get("de"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Diámetro equiv. (cm)", _required_field='diametro_equiv')
            elif plt_formula_invalid('ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE', actual=de_num, expected=raw_de):
                reg_err_comp("Diámetro equiv. (cm)", de_num, "ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE",
                             actual=de_num, w=effective_w, d=d_num, expected=calc_de)

        effective_de = de_num if de_num is not None else calc_de

        # Factor F
        f_num = sanitize_number(rd.get("f"))
        calc_f = None
        if effective_de is not None and effective_de > 0:
            calc_f = calculate_formula('ERR_PLT_FACTOR_F_INCONGRUENTE', de=effective_de).display

            if f_num is None:
                reg_err_comp("F", rd.get("f"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="F", _required_field='f')
            elif plt_formula_invalid('ERR_PLT_FACTOR_F_INCONGRUENTE', actual=f_num, expected=calc_f, tolerance=tolerance):
                reg_err_comp("F", f_num, "ERR_PLT_FACTOR_F_INCONGRUENTE",
                             actual=f_num, de_mm=diameter_mm_for_message(effective_de), expected=calc_f)

        effective_f = f_num if f_num is not None else calc_f

        # Is e Is(50)
        is_num = sanitize_number(rd.get("is"))
        calc_is = None
        if p_num is not None and effective_de is not None and effective_de > 0:
            calc_is = calculate_formula('ERR_PLT_IS_INCONGRUENTE', p=p_num, de=effective_de).display
            if is_num is None:
                reg_err_comp("Is", rd.get("is"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Is", _required_field='is_mpa')
            elif plt_formula_invalid('ERR_PLT_IS_INCONGRUENTE', actual=is_num, expected=calc_is, tolerance=tolerance):
                reg_err_comp("Is", is_num, "ERR_PLT_IS_INCONGRUENTE",
                             actual=is_num, p=p_num, de=effective_de, expected=calc_is)

        effective_is = is_num if is_num is not None else calc_is

        is50_num = sanitize_number(rd.get("is50"))
        calc_is50 = None
        if effective_is is not None and effective_f is not None:
            calc_is50 = calculate_formula('ERR_PLT_IS50_INCONGRUENTE', is_value=effective_is, f=effective_f).display
            if is50_num is None:
                reg_err_comp("Is(50) (MPa)", rd.get("is50"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Is(50) (MPa)", _required_field='is50_mpa')
            elif plt_formula_invalid('ERR_PLT_IS50_INCONGRUENTE', actual=is50_num, expected=calc_is50, tolerance=tolerance):
                reg_err_comp("Is(50) (MPa)", is50_num, "ERR_PLT_IS50_INCONGRUENTE",
                             actual=is50_num, f=effective_f, is_val=effective_is, expected=calc_is50)

        effective_is50 = is50_num if is50_num is not None else calc_is50

        # UCS y Resistencia ISRM
        ucs_num = sanitize_number(rd.get("ucs"))
        calc_ucs = None
        if effective_is50 is not None and exp_k is not None:
            calc_ucs = calculate_ucs(effective_is50, exp_k)
            if ucs_num is None:
                reg_err_comp("RCU (MPa)", rd.get("ucs"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="RCU (MPa)", _required_field='ucs_mpa')
            elif plt_strength_invalid('ERR_PLT_UCS_INCONGRUENTE', actual=ucs_num, expected=calc_ucs, tolerance=tolerance):
                reg_err_comp("RCU (MPa)", ucs_num, "ERR_PLT_UCS_INCONGRUENTE",
                             actual=ucs_num, is50=effective_is50, k=exp_k, expected=calc_ucs)

        effective_ucs = ucs_num if ucs_num is not None else calc_ucs
        isrm_raw = _norm_str(rd.get("isrm"))
        if effective_ucs is not None:
            exp_isrm = get_expected_isrm(effective_ucs)
            if not isrm_raw:
                reg_err_comp("Resistencia ISRM", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Resistencia ISRM", _required_field='resistencia_isrm')
            elif plt_strength_invalid('ERR_PLT_RESISTENCIA_ISRM_CATALOGO', actual=isrm_raw, ucs=effective_ucs):
                reg_err_comp("Resistencia ISRM", isrm_raw, "ERR_PLT_RESISTENCIA_ISRM_CATALOGO",
                             actual=isrm_raw, ucs_val=isrm_display(effective_ucs), expected=exp_isrm)

        for field,value,label in remaining_required(required_subject,required_attempted):
            reg_err_comp(label,value,'ERR_PLT_CAMPO_OBLIGATORIO_VACIO',col_name=label,_required_field=field)

    return {
        "formato_detectado": "FORMAT_COMPACT_FIELD",
        "total_filas_procesadas": total_filas,
        "incidencias": incidencias,
        "resumen_por_celda": resumen_celdas,
        "resumen_fractura": frac_counts,
    }


# =============================================================================
# DESPACHADOR PRINCIPAL (SSOT)
# =============================================================================
def validate_plt_excel(
    file_path: str,
    output_json_path: Optional[str] = None,
    tolerance: float = PLT_REVIEW_TOLERANCE,
    project: str = "ferrobamba",
) -> dict:
    """
    Audita un archivo Excel de Ensayos PLT (.xlsx / .xlsm) contra las reglas QAQC oficiales.
    Autodetecta el formato (Estándar 34 Columnas vs Formato de Campo Compacto) y ejecuta el validador correspondiente.
    """
    t_start = time.time()
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Archivo Excel no encontrado: {file_path}")

    formato_tipo, header_row_idx = detect_plt_file_format(file_path)

    if "COMPACT" in str(formato_tipo):
        diag = validate_plt_compact_field(file_path, header_row_idx=header_row_idx, tolerance=tolerance, project=project)
    else:
        diag = validate_plt_standard_34(file_path, header_row_idx=header_row_idx, tolerance=tolerance, project=project)

    elapsed_sec = time.time() - t_start
    total_filas = diag.get("total_filas_procesadas", 0)
    incidencias = diag.get("incidencias", [])
    num_alertas = sum(1 for i in incidencias if i.get("tipo_incidencia") == "ALERTA")
    num_advertencias = sum(1 for i in incidencias if i.get("tipo_incidencia") == "ADVERTENCIA")
    num_vacios = sum(1 for i in incidencias if i.get("tipo_incidencia") == "VACIO")

    output_json = {
        "nombre_archivo": os.path.basename(file_path),
        "formato_detectado": formato_tipo,
        "total_filas_procesadas": total_filas,
        "total_celdas_evaluadas": total_filas * (24 if "COMPACT" in str(formato_tipo) else PLT_MANDATORY_COLS_COUNT),
        "metricas_globales": {
            "total_registros": total_filas,
            "total_celdas": len(diag.get("resumen_por_celda", {})),
            "total_alertas": num_alertas,
            "total_advertencias": num_advertencias,
            "total_vacios": num_vacios,
        },
        "incidencias": incidencias,
        "resumen_por_celda": diag.get("resumen_por_celda", {}),
        "resumen_fractura": diag.get("resumen_fractura", {"M": 0, "E": 0, "C": 0, "otros": 0}),
    }

    if output_json_path:
        os.makedirs(os.path.dirname(output_json_path), exist_ok=True)
        tmp_path = output_json_path + ".tmp"
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(output_json, f, ensure_ascii=False, indent=2)
        os.replace(tmp_path, output_json_path)

    print(
        f"[QAQC PLT] Formato: {formato_tipo} | Validacion en {elapsed_sec:.2f}s | "
        f"Alertas: {num_alertas} | Advertencias: {num_advertencias} | Vacios: {num_vacios}"
    )

    return output_json
