"""
app/utils/plt_validator.py — Motor de Validación QA/QC para Ensayos PLT Irregulares.
Procesa archivos Excel de Ensayos PLT, detecta inconsistencias contra las reglas SSOT (rules_plt.py),
analiza la integridad de celdas A-B-C-D y exporta el diagnóstico estructurado.

Soporta múltiples formatos:
  1. FORMATO ESTÁNDAR 34 COLUMNAS (ej. agos_01_22.xlsx, agosto_plt_cargado.xlsx, junio_julio_26.xlsx)
  2. FORMATO DE CAMPO COMPACTO (ej. 03 feb1.xlsx - Encabezados fila 3, datos fila 6+)
"""

from collections import defaultdict
from datetime import date, datetime, timedelta
import json
import math
import os
import re
import time
import unicodedata
from typing import Any, Callable, Dict, List, Optional, Tuple, Union

import openpyxl
import pandas as pd

from app.core.audit_helpers import json_dump_default, to_json_scalar

from app.core.catalogs import (
    LITHOLOGY_FULL_CATALOG,
    LITHOLOGY_GROUP_SYNONYMS,
    PROJECT_GEOLOGY_CONFIG,
    get_project_geology_config,
    normalize_project_name,
)
from app.core.excel_styles import dedup_pandas_headers
from app.core.rules_plt import RULES_REGISTRY_PLT, CATEGORIES_REGISTRY_PLT, COMPACT_FIELD_CATEGORIES


PLT_MANDATORY_COLS_COUNT = 34
PLT_F_BAND_MIN_CM = 4.5
PLT_F_BAND_MAX_CM = 5.5
PLT_F_EXP_BAND = 0.50
PLT_F_EXP_DEFAULT = 0.45


def get_plt_f_exponent(de_cm: float) -> float:
    """Exponente del factor F: 0.50 cuando 4.5 <= De <= 5.5 cm, caso contrario 0.45."""
    return PLT_F_EXP_BAND if (PLT_F_BAND_MIN_CM <= de_cm <= PLT_F_BAND_MAX_CM) else PLT_F_EXP_DEFAULT


def compute_plt_f(de_cm: Optional[float]) -> Optional[float]:
    """Calcula el factor de corrección por tamaño F para De (cm) redondeado a 4 decimales."""
    if de_cm is None or de_cm <= 0:
        return None
    return round(math.pow(de_cm / 5.0, get_plt_f_exponent(de_cm)), 4)
CAT_DIRECCION_ROTURA = ["Pa", "Pe", "NA", "N/A"]
CAT_TIPO_FRACTURA = ["M", "E", "C"]

INTRUSIVE_LITOS = {
    "MZB", "MZQ", "MZM", "GRD", "TON", "DIO", "POR", "AND", "DAC", "MZD",
    "INTRUSIVO", "INTRUSIVOS", "INTRUSIVA", "INTRUSIVAS", "INTRUS"
}

# ---------------------------------------------------------------------------
# Catálogo oficial ISRM (SSOT)
# ---------------------------------------------------------------------------
ISRM_TABLE_PLT = [
    {"indice": "R0", "min_ucs": 0.25, "max_ucs": 1.0, "denominacion": "Extremadamente débil"},
    {"indice": "R1", "min_ucs": 1.0, "max_ucs": 5.0, "denominacion": "Muy débil"},
    {"indice": "R2", "min_ucs": 5.0, "max_ucs": 25.0, "denominacion": "Débil"},
    {"indice": "R3", "min_ucs": 25.0, "max_ucs": 50.0, "denominacion": "Moderadamente resistente"},
    {"indice": "R4", "min_ucs": 50.0, "max_ucs": 100.0, "denominacion": "Resistente"},
    {"indice": "R5", "min_ucs": 100.0, "max_ucs": 250.0, "denominacion": "Muy resistente"},
    {"indice": "R6", "min_ucs": 250.0, "max_ucs": float("inf"), "denominacion": "Extremadamente resistente"},
]

# Sinónimos canónicos para mapear columnas de ambos formatos de Excel
PLT_CANONICAL_COLUMNS = {
    "campania": ["CAMPANA SRK", "CAMPANA", "CAMPANIA", "ANO", "CAMPAIGN", "YEAR"],
    "fecha_ensayo": ["FECHA DE ENSAYO2", "FECHA DE ENSAYO", "FECHAENSAYO", "FECHA_ENSAYO", "FECHA", "DATE"],
    "tipo_ensayo": ["TIPO DE ENSAYO", "TIPO_ENSAYO", "TIPO ENSAYO", "TEST TYPE"],
    "ejecutado_por": ["EJECUTADO POR", "EJECUCION DE ENSAYO", "EJECUTADOPOR", "TESTED BY"],
    "zona_muestreo": ["ZONA DE MUESTREO", "ZONA MUESTREO", "ZONADEMUESTREO", "ZONA DE MAPEO", "ZONA MAPEO", "ZONA"],
    "nivel": ["NIVEL", "LEVEL"],
    "celda_mapeo": ["CELDA DE MAPEO", "CELDAMAPEO", "CELDA_MAPEO", "CELDA", "ESTACION"],
    "muestra": ["MUESTRA", "LETRA MUESTRA", "SAMPLE"],
    "codigo_muestra": ["CODIGO DE MUESTRA", "CODIGO MUESTRA", "CODIGO_MUESTRA", "COD MUESTRA", "ID MUESTRA", "SAMPLE CODE"],
    "litologia_1": ["LITOLOGIA 1", "LITOLOGIA_1", "LITOLOGIA1", "LITO 1", "LITO1", "LITHO 1", "LITHO1"],
    "litologia_2": ["LITOLOGIA 2", "LITOLOGIA_2", "LITOLOGIA2", "LITO 2", "LITO2", "LITHO 2", "LITHO2"],
    "litologia_3": ["LITOLOGIA 3", "LITOLOGIA_3", "LITOLOGIA3", "LITO 3", "LITO3", "LITHO 3", "LITHO3"],
    "tipo_litologico": ["TIPO LITOLOGICO", "TIPO_LITOLOGICO", "TIPO LITOLICO", "TIPOLITOLOGICO", "GRUPO LITOLOGICO", "UNIDAD LITOLOGICA"],
    "este": ["ESTE (M)", "ESTE(M)", "ESTE", "EAST", "EASTING"],
    "norte": ["NORTE (M)", "NORTE(M)", "NORTE", "NORTH", "NORTHING"],
    "elevacion": ["ELEVACION (MSNM)", "ELEVACION(MSNM)", "ELEVACION", "ELEVATION", "COTA", "RL", "MSNM", "Z"],
    "espesor_d": ["ESPESOR D (CM)", "ESPESOR D", "ESPESORD(CM)", "ESPESORD", "ESPESOR", "D (CM)", "D CM"],
    "longitud_l": ["LONGITUD L (CM)", "LONGITUD L", "LONGITUDL(CM)", "LONGITUDL", "LONGITUD", "L (CM)", "L CM"],
    "ancho_w1": ["ANCHO W1 (CM)", "ANCHO W1", "ANCHOW1(CM)", "ANCHOW1", "W1 (CM)", "W1"],
    "ancho_w2": ["ANCHO W2 (CM)", "ANCHO W2", "ANCHOW2(CM)", "ANCHOW2", "W2 (CM)", "W2"],
    "ancho_w": ["ANCHO W (CM)", "ANCHO W", "ANCHOW(CM)", "ANCHOW", "W (CM)", "W"],
    "muestra_valida_long": ["MUESTRA VALIDA - LONGITUD", "MUESTRA VALIDA LONGITUD", "VALIDA LONGITUD", "VERIF LONGITUD", "VERIF DE LONGITUD"],
    "muestra_valida_ancho": ["MUESTRA VALIDA - ANCHO", "MUESTRA VALIDA ANCHO", "MUESTRA VALIDA ANCHP", "VALIDA ANCHO", "VERIF ANCHO"],
    "fuerza_p": ["FUERZA P (KN)", "FUERZA P", "FUERZAP(KN)", "FUERZAP", "FUERZA", "CARGA P (KN)", "CARGA P", "P INSTR (KN)", "P (KN)"],
    "direccion_rotura": ["DIRECCION DE ROTURA", "DIRECCION DE RUPTURA", "DIRECCION_ROTURA", "DIRECCION ROTURA", "DIR ROTURA"],
    "tipo_fractura": ["TIPO DE FRACTURA", "TIPO FRACTURA", "TIPO_FRACTURA", "TIPO DE ROTURA", "TIPO ROTURA"],
    "diametro_equiv": ["DIAMETRO EQUIVALENTE (CM)", "DIAMETRO EQUIVALENTE", "DIAMETROEQUIVALENTE", "DIAM EQUIV", "DE (CM)"],
    "f": ["F", "FACTOR F", "FACTOR_F", "FACT CORR", "FACTOR DE CORRECCION"],
    "is_mpa": ["IS (MPA)", "IS(MPA)", "IS MPA", "IS"],
    "is50_mpa": ["IS(50) (MPA)", "IS 50 (MPA)", "IS50 (MPA)", "IS50 MPA", "IS(50)", "IS50", "IS 50"],
    "factor_k": ["FACTOR DE CONVERSION K", "FACTOR CONVERSION K", "FACTOR DE CONVERSION", "FACTOR CONVERSION", "FACTOR K", "FACTOR_K", "K"],
    "ucs_mpa": ["RCS/UCS (MPA)", "RCS UCS (MPA)", "RCS (MPA)", "UCS (MPA)", "RCU (MPA)", "RCS", "UCS", "RCU"],
    "resistencia_isrm": ["RESISTENCIA ISRM", "RESISTENCIA_ISRM", "ISRM INDICE R", "INDICE ISRM", "ISRM"],
    "observaciones": ["OBSERVACIONES", "OBSERVACION", "COMENTARIOS", "COMENTARIO", "OBS"],
}


def _strip_accents(text: str) -> str:
    """Remueve acentos y caracteres diacríticos."""
    if not text:
        return ""
    text = unicodedata.normalize('NFD', str(text))
    return "".join(c for c in text if unicodedata.category(c) != 'Mn')


def _norm_str(val: Any) -> str:
    """Normaliza texto eliminando acentos, saltos de línea y espacios redundantes."""
    if val is None or pd.isna(val):
        return ""
    s = _strip_accents(str(val)).strip().replace("\r", " ").replace("\n", " ")
    s = re.sub(r"\s+", " ", s).upper()
    return s


def _norm_header_spaced(val: Any) -> str:
    """Normaliza encabezado separando tokens por un único espacio (sin tildes ni puntuación)."""
    s = _norm_str(val)
    if not s:
        return ""
    return re.sub(r"[^A-Z0-9]+", " ", s).strip()


def _compact_header(val: Any) -> str:
    """Normaliza encabezado colapsando espacios y signos (ej. 'Lito 1' == 'Lito1' == 'LITO_1')."""
    s = _norm_str(val)
    if not s:
        return ""
    return re.sub(r"[^A-Z0-9]+", "", s)


def _digit_sig(val: str) -> str:
    return re.sub(r"[^0-9]+", "", val)


def _has_safe_header_inclusion(norm_header: str, norm_syn: str) -> bool:
    comp_h = norm_header.replace(" ", "")
    comp_s = norm_syn.replace(" ", "")
    if len(comp_s) < 4 or len(comp_h) < 4:
        return False
    if _digit_sig(norm_header) != _digit_sig(norm_syn):
        return False
    if f" {norm_syn} " in f" {norm_header} ":
        return True
    return len(comp_s) >= 5 and comp_s in comp_h


def sanitize_number(val: Any) -> Optional[float]:
    """Convierte cualquier valor a float seguro, o None si es nulo/inválido/error de fórmula."""
    if val is None or pd.isna(val):
        return None
    s = str(val).strip().replace(",", "")
    if s == "" or s.upper() in ("NONE", "NAN", "NULL", "N/A", "-", "#VALUE!", "#REF!", "#DIV/0!", "#NAME?", "#N/A"):
        return None
    try:
        num = float(s)
        return num if math.isfinite(num) else None
    except (ValueError, TypeError):
        return None


def _sanitize_plt_scalar(val: Any) -> Any:
    """Normaliza celdas crudas de Excel para que siempre sean serializables en JSON."""
    if val is None:
        return None
    try:
        if pd.isna(val):
            return None
    except (TypeError, ValueError):
        pass
    return to_json_scalar(val)


MONTH_MAP = {
    "ENE": 1, "JAN": 1, "ENERO": 1, "JANUARY": 1,
    "FEB": 2, "FEBRERO": 2, "FEBRUARY": 2,
    "MAR": 3, "MARZO": 3, "MARCH": 3,
    "ABR": 4, "APR": 4, "ABRIL": 4, "APRIL": 4,
    "MAY": 5, "MAYO": 5,
    "JUN": 6, "JUNIO": 6, "JUNE": 6,
    "JUL": 7, "JULIO": 7, "JULY": 7,
    "AGO": 8, "AUG": 8, "AGOSTO": 8, "AUGUST": 8,
    "SEP": 9, "SET": 9, "SEPT": 9, "SEPTIEMBRE": 9, "SEPTEMBER": 9,
    "OCT": 10, "OCTUBRE": 10, "OCTOBER": 10,
    "NOV": 11, "NOVIEMBRE": 11, "NOVEMBER": 11,
    "DIC": 12, "DEC": 12, "DICIEMBRE": 12, "DECEMBER": 12,
}


def sanitize_date(val: Any) -> Tuple[Optional[datetime], Optional[str]]:
    """Parsea una fecha desde datetime, pandas Timestamp, string o serial numérico de Excel."""
    if val is None or pd.isna(val):
        return None, None

    if isinstance(val, (datetime, pd.Timestamp)):
        dt_val = val.to_pydatetime() if hasattr(val, "to_pydatetime") else val
        return dt_val, dt_val.strftime("%Y-%m-%d")

    if isinstance(val, date):
        dt_val = datetime(val.year, val.month, val.day)
        return dt_val, dt_val.strftime("%Y-%m-%d")

    if isinstance(val, (int, float)):
        try:
            dt_val = datetime(1899, 12, 30) + timedelta(days=float(val))
            return dt_val, dt_val.strftime("%Y-%m-%d")
        except Exception:
            return None, None

    s = str(val).strip()
    if not s or s.upper() in ("NONE", "NAN", "NULL", "N/A", "-"):
        return None, None

    # 1. Patrón con nombre de mes: ej. 4-Sep-25, 04-Sep-2025, 4/set/25, 4-Sept-2025
    m_name = re.match(r"^(\d{1,2})[-/\s\.]+([a-zA-ZáéíóúÁÉÍÓÚ]+)[-/\s\.]+(\d{2,4})$", s)
    if m_name:
        day = int(m_name.group(1))
        mon_str = m_name.group(2).upper().strip()
        year = int(m_name.group(3))
        if year < 100:
            year += 2000 if year <= 69 else 1900
        
        mon_num = MONTH_MAP.get(mon_str) or MONTH_MAP.get(mon_str[:4]) or MONTH_MAP.get(mon_str[:3])
        if mon_num and 1 <= day <= 31:
            try:
                dt_val = datetime(year, mon_num, day)
                return dt_val, dt_val.strftime("%Y-%m-%d")
            except ValueError:
                pass

    # 2. Formatos numéricos directos estándar (incluyendo años a 2 dígitos %y)
    formats = [
        "%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%d/%m/%Y %H:%M:%S", "%d/%m/%Y",
        "%d-%m-%Y", "%Y/%m/%d", "%d.%m.%Y", "%m/%d/%Y",
        "%d/%m/%y", "%d-%m-%y", "%d.%m.%y", "%y-%m-%d"
    ]
    for fmt in formats:
        try:
            dt_val = datetime.strptime(s, fmt)
            return dt_val, dt_val.strftime("%Y-%m-%d")
        except ValueError:
            pass

    # 3. Fallback inteligente con pd.to_datetime
    try:
        dt_val = pd.to_datetime(s, dayfirst=True).to_pydatetime()
        return dt_val, dt_val.strftime("%Y-%m-%d")
    except Exception:
        pass

    return None, s


def is_formula_error(val: Any) -> bool:
    """Detecta si un valor contiene un error típico de fórmulas Excel (#VALUE!, #REF!, #DIV/0!, etc.)."""
    if val is None:
        return False
    s = str(val).strip().upper()
    return any(err in s for err in ("#VALUE!", "#REF!", "#DIV/0!", "#NAME?", "#N/A", "#NUM!", "#NULL!", "#ERR"))


def is_blank(val: Any) -> bool:
    """Verifica si un valor está realmente vacío o nulo en el Excel."""
    if val is None or pd.isna(val):
        return True
    s = str(val).strip()
    return s == "" or s.upper() in ("NONE", "NAN", "NULL", "N/A", "-")


_NORM_GROUP_SYNONYMS_CACHE: Optional[Dict[str, str]] = None
_PROJECT_CATALOG_INDEX_CACHE: Dict[str, Tuple[List[Tuple[str, str, str, Optional[str], Optional[float]]], Dict[Tuple[str, str, str], Tuple[Optional[str], Optional[float]]], frozenset]] = {}


def _get_norm_group_synonyms() -> Dict[str, str]:
    global _NORM_GROUP_SYNONYMS_CACHE
    if _NORM_GROUP_SYNONYMS_CACHE is None:
        table: Dict[str, str] = {}
        for k, v in LITHOLOGY_GROUP_SYNONYMS.items():
            nk = _norm_str(k)
            if isinstance(v, str):
                table[nk] = v
            elif isinstance(v, (list, tuple, set)):
                for syn in v:
                    table[_norm_str(syn)] = k
        _NORM_GROUP_SYNONYMS_CACHE = table
    return _NORM_GROUP_SYNONYMS_CACHE


def _get_project_catalog_index(project: str):
    proj_norm = normalize_project_name(project) if project else "ferrobamba"
    cached = _PROJECT_CATALOG_INDEX_CACHE.get(proj_norm)
    if cached is not None:
        return cached
    cfg = PROJECT_GEOLOGY_CONFIG.get(proj_norm, {})
    catalog = cfg.get("catalog") or cfg.get("lithology_catalog") or LITHOLOGY_FULL_CATALOG
    intrusive_litos = frozenset(cfg.get("intrusive_codes") or cfg.get("intrusive_litos") or INTRUSIVE_LITOS)
    exact_map: Dict[Tuple[str, str, str], Tuple[Optional[str], Optional[float]]] = {}
    fallback_entries: List[Tuple[str, str, str, Optional[str], Optional[float]]] = []
    for item in catalog:
        cl1 = _norm_str(item.get("lito1"))
        cl2 = _norm_str(item.get("lito2"))
        cl3 = _norm_str(item.get("lito3"))
        val = (item.get("grupo") or item.get("tipo_litologico"), item.get("k") or item.get("factor_k"))
        if cl1 in ("INTRUSIVO", "INTRUSIVOS", "INTRUSIVA", "INTRUSIVAS") or not cl1 or not cl2 or not cl3:
            fallback_entries.append((cl1, cl2, cl3, val[0], val[1]))
        else:
            exact_map.setdefault((cl1, cl2, cl3), val)
    cached = (fallback_entries, exact_map, intrusive_litos)
    _PROJECT_CATALOG_INDEX_CACHE[proj_norm] = cached
    return cached


def normalize_lithology_group(group_val: Any) -> str:
    """
    Normaliza el tipo/grupo litológico según los 5 grupos geológicos oficiales:
    INTRUSIVOS, SEDIMENTARIOS, METAMORFICAS, ENDOSKARN, BRECHAS.
    Reconoce variantes como 'ROCA SEDIMENTARIA', 'ROCA INTRUSIVA', 'BRECHA TECTONICA', etc.
    """
    norm = _norm_str(group_val)
    if not norm:
        return ""

    if norm in LITHOLOGY_GROUP_SYNONYMS:
        return LITHOLOGY_GROUP_SYNONYMS[norm]

    norm_map = _get_norm_group_synonyms()
    if norm in norm_map:
        return norm_map[norm]

    clean_norm = re.sub(r"^(ROCA|ROCAS|TIPO|GRUPO)\s+", "", norm).strip()
    if clean_norm in LITHOLOGY_GROUP_SYNONYMS:
        return LITHOLOGY_GROUP_SYNONYMS[clean_norm]
    if clean_norm in norm_map:
        return norm_map[clean_norm]

    return norm


def resolve_expected_lithology(l1: str, l2: str, l3: str, project: str = "ferrobamba") -> Tuple[Optional[str], Optional[float]]:
    """
    Resuelve la combinación litológica según la cascada oficial de Ensayos PLT.
    Soporta sinónimos intrusivos en Lito 1 y perfiles geológicos multi-proyecto (Ferrobamba / Chalcobamba).
    Retorna (tipo_litologico_esperado, factor_k_esperado).
    """
    l1_norm = _norm_str(l1)
    l2_norm = _norm_str(l2)
    l3_norm = _norm_str(l3)

    fallback_entries, exact_map, intrusive_litos = _get_project_catalog_index(project)
    hit = exact_map.get((l1_norm, l2_norm, l3_norm))
    if hit is not None:
        return hit

    for cat_l1, cat_l2, cat_l3, tipo_lito, k_val in fallback_entries:
        if cat_l1 in ("INTRUSIVO", "INTRUSIVOS", "INTRUSIVA", "INTRUSIVAS"):
            m1 = (l1_norm in intrusive_litos) or (l1_norm == cat_l1)
        elif cat_l1:
            m1 = (l1_norm == cat_l1)
        else:
            m1 = True

        m2 = (l2_norm == cat_l2) if cat_l2 else True
        m3 = (l3_norm == cat_l3) if cat_l3 else True

        if m1 and m2 and m3:
            return tipo_lito, k_val
    return None, None


def get_expected_isrm(ucs_val: Optional[float]) -> Optional[str]:
    """Calcula el rango de resistencia ISRM esperado a partir del valor UCS (MPa)."""
    if ucs_val is None:
        return None
    for entry in ISRM_TABLE_PLT:
        if entry["min_ucs"] <= ucs_val < entry["max_ucs"]:
            return entry["indice"]
    if ucs_val >= 250.0:
        return "R6"
    return None


def normalize_sample_code(celda: str, muestra: str) -> str:
    """Formatea el código de muestra oficial (ej. 'AG57A')."""
    return f"{celda.strip().upper()}{muestra.strip().upper()}"


def are_sample_codes_compatible(actual: str, celda: str, muestra: str) -> bool:
    """Verifica si el código de muestra coincide con la celda y letra de muestra."""
    if not actual:
        return False
    act_norm = re.sub(r"[\s\-_]", "", str(actual).strip().upper())
    exp_norm = re.sub(r"[\s\-_]", "", f"{celda}{muestra}".strip().upper())
    return act_norm == exp_norm


def extract_cell_and_sample(codigo_muestra_raw: Any, celda_raw: Any) -> Tuple[str, str]:
    """
    Extrae (celda, muestra) de 'Código de muestra' (ej. 'QV1-A' -> 'QV1', 'A').
    Soporta separadores '-', '_', espacios o concatenación directa.
    """
    cod_str = str(codigo_muestra_raw or "").strip().upper()
    celda_str = str(celda_raw or "").strip().upper()

    if not cod_str and not celda_str:
        return "", ""

    m = re.match(r"^([A-Z0-9_-]+?)[\s\-_]*([A-F])$", cod_str)
    if m:
        c_part = m.group(1).replace("-", "").replace("_", "").strip()
        sample_letter = m.group(2)
        final_cell = celda_str if celda_str else c_part
        return final_cell, sample_letter

    return celda_str, ""


def _score_plt_header_row(row_vals) -> Tuple[int, int]:
    """Puntúa una fila candidata a encabezado PLT: (coincidencias_exactas, coincidencias_totales)."""
    norm_cells = [_norm_header_spaced(v) for v in row_vals if v is not None and str(v).strip() != ""]
    if not norm_cells:
        return 0, 0
    cell_set = set(norm_cells)
    compact_set = {c.replace(" ", "") for c in norm_cells if c}
    exact = 0
    total = 0
    for synonyms in PLT_CANONICAL_COLUMNS.values():
        spaced_syns = [_norm_header_spaced(s) for s in synonyms if s]
        comp_syns = {s.replace(" ", "") for s in spaced_syns if s}
        if any(s in cell_set for s in spaced_syns) or any(cs in compact_set for cs in comp_syns):
            exact += 1
            total += 1
        elif any(_has_safe_header_inclusion(c, s) for c in norm_cells for s in spaced_syns):
            total += 1
    return exact, total


def _select_plt_sheet_and_header(wb, max_check: int = 12, max_col: int = 120) -> Tuple[Any, int, str]:
    """
    Elige la mejor hoja y fila de encabezado (0-indexed) puntuando cada hoja/fila.
    Prioriza hojas cuyo nombre contenga PLT / IRREGULAR en caso de empate.
    """
    best_score = (-1, -1, -1)  # (exact, total, name_bonus)
    best_ws = wb.active
    best_idx = 0
    best_name = getattr(best_ws, "title", "")

    for ws in wb.worksheets:
        title_up = _norm_str(getattr(ws, "title", ""))
        name_bonus = 2 if ("PLT_IR" in title_up or "PLT IR" in title_up or "IRREGULAR" in title_up) else (1 if "PLT" in title_up else 0)
        for idx, row_vals in enumerate(
            ws.iter_rows(min_row=1, max_row=max_check, max_col=max_col, values_only=True)
        ):
            exact, total = _score_plt_header_row(row_vals)
            score = (exact, total, name_bonus)
            if score > best_score:
                best_score = score
                best_ws = ws
                best_idx = idx
                best_name = getattr(ws, "title", "")

    return best_ws, best_idx, best_name


def detect_plt_file_format(file_path: str) -> Tuple[str, int]:
    """
    Autodetecta el formato del archivo Excel de Ensayos PLT.
    Retorna (FORMAT_TYPE, header_row_idx).
    - 'FORMAT_COMPACT_FIELD': Encabezados compactos (ej. fila 3, datos fila 6).
    - 'FORMAT_STANDARD_34': Encabezados estándar puntuados en filas 1..12.
    """
    wb = None
    try:
        wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
        ws, best_idx, _ = _select_plt_sheet_and_header(wb, max_check=12, max_col=120)

        sample_rows = [
            list(r_vals[:40])
            for r_vals in ws.iter_rows(min_row=1, max_row=max(best_idx + 1, 8), max_col=40, values_only=True)
        ]

        # Chequear formato compacto de campo (encabezados en fila 3 / idx 2, sin columnas de campaña/fecha estándar)
        if len(sample_rows) >= 3:
            r3_text = " ".join([_norm_str(v) for v in sample_rows[2] if v is not None])
            if (
                ("CODIGO DE MUESTRA" in r3_text or "MUESTRA VALIDA" in r3_text)
                and ("ESPESOR" in r3_text or "LITO" in r3_text)
                and "FECHA DE ENSAYO" not in r3_text
                and "CAMPANA" not in r3_text
            ):
                return "FORMAT_COMPACT_FIELD", 2

        return "FORMAT_STANDARD_34", best_idx
    except Exception:
        return "FORMAT_STANDARD_34", 1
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
    tolerance: float = 0.1,
    project: str = "ferrobamba",
    column_config: Optional[dict] = None,
) -> dict:
    """
    Audita un archivo Excel de Ensayos PLT en formato estándar de 34 columnas.
    """
    wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
    col_map: Dict[str, str] = {}
    col_pos: Dict[str, int] = {}
    rows_compact: List[Tuple[Any, ...]] = []

    try:
        req_sheet = (column_config or {}).get("sheet") if isinstance(column_config, dict) else None
        if req_sheet and req_sheet in wb.sheetnames:
            ws = wb[req_sheet]
            detected_idx = header_row_idx
        else:
            ws, detected_idx, _ = _select_plt_sheet_and_header(wb, max_check=12, max_col=120)
        cfg_hdr_idx = (column_config or {}).get("header_row_idx") if isinstance(column_config, dict) else None
        if isinstance(cfg_hdr_idx, int) and 0 <= cfg_hdr_idx <= 20:
            effective_hdr_idx = cfg_hdr_idx
        else:
            effective_hdr_idx = header_row_idx if header_row_idx is not None else detected_idx
        hdr_rows = list(ws.iter_rows(
            min_row=effective_hdr_idx + 1,
            max_row=effective_hdr_idx + 1,
            max_col=120,
            values_only=True,
        ))
        if not hdr_rows:
            raise ValueError(
                "No se encontró la fila de encabezados en el archivo PLT. "
                "Verifica que la hoja contenga las columnas estándar (Celda de mapeo, Muestra, Espesor D, Fuerza P, etc.)."
            )

        header_row_idx = effective_hdr_idx
        raw_hdr_list = list(hdr_rows[0])
        col_map_cfg = (column_config or {}).get("column_map") if isinstance(column_config, dict) else None
        if isinstance(col_map_cfg, dict):
            for idx_str, canon_name in col_map_cfg.items():
                try:
                    ci = int(idx_str)
                    if 0 <= ci < len(raw_hdr_list) and isinstance(canon_name, str) and canon_name.strip():
                        raw_hdr_list[ci] = canon_name
                except (ValueError, TypeError):
                    pass
        columns = dedup_pandas_headers(raw_hdr_list)
        col_spaced = [_norm_header_spaced(c) for c in columns]
        col_compact = [c.replace(" ", "") for c in col_spaced]
        col_idx_map: Dict[str, int] = {}
        used_indices = set()

        # Pasada 1: coincidencias exactas normalizadas con espacios
        for canon_key, synonyms in PLT_CANONICAL_COLUMNS.items():
            syn_spaced = {_norm_header_spaced(s) for s in synonyms if s}
            for c_i, raw_col in enumerate(columns):
                if c_i in used_indices:
                    continue
                if col_spaced[c_i] and col_spaced[c_i] in syn_spaced:
                    col_map[canon_key] = str(to_json_scalar(raw_col))
                    col_idx_map[canon_key] = c_i
                    used_indices.add(c_i)
                    break

        # Pasada 2: coincidencias exactas compactas ('Lito 1' == 'Lito1' == 'LITO_1')
        for canon_key, synonyms in PLT_CANONICAL_COLUMNS.items():
            if canon_key in col_idx_map:
                continue
            syn_compact = {_compact_header(s) for s in synonyms if s}
            for c_i, raw_col in enumerate(columns):
                if c_i in used_indices:
                    continue
                if col_compact[c_i] and col_compact[c_i] in syn_compact:
                    col_map[canon_key] = str(to_json_scalar(raw_col))
                    col_idx_map[canon_key] = c_i
                    used_indices.add(c_i)
                    break

        # Pasada 3: inclusión segura por tokens y firma numérica
        for canon_key, synonyms in PLT_CANONICAL_COLUMNS.items():
            if canon_key in col_idx_map:
                continue
            syn_spaced = [_norm_header_spaced(s) for s in synonyms if s]
            for c_i, raw_col in enumerate(columns):
                if c_i in used_indices or not col_spaced[c_i]:
                    continue
                if any(_has_safe_header_inclusion(col_spaced[c_i], s) for s in syn_spaced):
                    col_map[canon_key] = str(to_json_scalar(raw_col))
                    col_idx_map[canon_key] = c_i
                    used_indices.add(c_i)
                    break

        # Verificar columnas mínimas indispensables para evitar revisiones vacías silenciosas
        core_required = {
            "celda_mapeo": "Celda de mapeo",
            "muestra": "Muestra",
            "espesor_d": "Espesor D (cm)",
            "fuerza_p": "Fuerza P (kN)",
        }
        missing_core = [label for key, label in core_required.items() if key not in col_idx_map]
        if len(col_idx_map) < 5 or (missing_core and "codigo_muestra" not in col_idx_map):
            raise ValueError(
                "No se reconocieron las columnas mínimas del formato PLT Irregular "
                f"(fila de encabezados evaluada: {header_row_idx + 1}, hoja: '{ws.title}'). "
                f"Faltan: {', '.join(missing_core) if missing_core else 'columnas estándar PLT'}."
            )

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
    err_check_positions = [col_pos[k] for k in ("is50_mpa", "ucs_mpa", "fuerza_p", "ancho_w") if k in col_pos]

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
        camp_val = _sanitize_plt_scalar(first_row[pos_campania]) if pos_campania is not None else None
        lito_val = normalize_lithology_group(first_row[pos_tipo_lito] if pos_tipo_lito is not None else None)
        nivel_val = sanitize_number(first_row[pos_nivel] if pos_nivel is not None else None)

        cell_summary_key = f"{celda_k} ({fecha_k})" if fecha_k != "SIN_FECHA" else celda_k
        group_alertas = 0
        group_advertencias = 0

        has_formula_err = any(
            is_formula_error(rows_compact[r[2]][ep])
            for r in group_rows
            for ep in err_check_positions
        )

        if has_formula_err:
            estado_secuencia = "ANÓMALA (#ERR FÓRMULA)"
            for r in group_rows:
                rule_obj = RULES_REGISTRY_PLT["ERR_PLT_CELDA_ANOMALA"]
                cat_obj = CATEGORIES_REGISTRY_PLT.get(rule_obj.category_code)
                incidencias.append({
                    "fila_excel": r[0],
                    "tipo_incidencia": cat_obj.severity if cat_obj else "ALERTA",
                    "rule_code": "ERR_PLT_CELDA_ANOMALA",
                    "celda_mapeo": celda_k,
                    "campania": camp_val,
                    "columna": "Celda de mapeo",
                    "valor_actual": "#ERR",
                    "mensaje": f"Celda '{celda_k}': Contiene errores críticos de fórmula (#VALUE!, #REF!, etc.).",
                })
                group_alertas += 1
        elif count_muestras == 4:
            if muestras_secuencia == ["A", "B", "C", "D"]:
                estado_secuencia = "CORRECTO (A-B-C-D)"
            else:
                estado_secuencia = f"ORDEN INCORRECTO ({secuencia_str})"
                rule_obj = RULES_REGISTRY_PLT["WRN_PLT_SECUENCIA_DESORDEN"]
                cat_obj = CATEGORIES_REGISTRY_PLT.get(rule_obj.category_code)
                incidencias.append({
                    "fila_excel": filas_nums[0],
                    "tipo_incidencia": cat_obj.severity if cat_obj else "ADVERTENCIA",
                    "rule_code": "WRN_PLT_SECUENCIA_DESORDEN",
                    "celda_mapeo": celda_k,
                    "campania": camp_val,
                    "columna": "Muestra",
                    "valor_actual": secuencia_str,
                    "mensaje": rule_obj.format_message(celda=celda_k, secuencia=secuencia_str),
                })
                group_advertencias += 1
        elif count_muestras < 4:
            estado_secuencia = f"INCOMPLETA ({count_muestras}/4: {secuencia_str})"
            rule_obj = RULES_REGISTRY_PLT["WRN_PLT_CELDA_INCOMPLETA"]
            cat_obj = CATEGORIES_REGISTRY_PLT.get(rule_obj.category_code)
            incidencias.append({
                "fila_excel": filas_nums[0],
                "tipo_incidencia": cat_obj.severity if cat_obj else "ADVERTENCIA",
                "rule_code": "WRN_PLT_CELDA_INCOMPLETA",
                "celda_mapeo": celda_k,
                "campania": camp_val,
                "columna": "Celda de mapeo",
                "valor_actual": secuencia_str,
                "mensaje": rule_obj.format_message(celda=celda_k, count=count_muestras, secuencia=secuencia_str),
            })
            group_advertencias += 1
        else:
            estado_secuencia = f"EXCEDENTE ({count_muestras}/4: {secuencia_str})"
            rule_obj = RULES_REGISTRY_PLT["WRN_PLT_CELDA_EXCEDENTE"]
            cat_obj = CATEGORIES_REGISTRY_PLT.get(rule_obj.category_code)
            incidencias.append({
                "fila_excel": filas_nums[0],
                "tipo_incidencia": cat_obj.severity if cat_obj else "ADVERTENCIA",
                "rule_code": "WRN_PLT_CELDA_EXCEDENTE",
                "celda_mapeo": celda_k,
                "campania": camp_val,
                "columna": "Celda de mapeo",
                "valor_actual": secuencia_str,
                "mensaje": rule_obj.format_message(celda=celda_k, count=count_muestras, secuencia=secuencia_str),
            })
            group_advertencias += 1

        # Verificar muestras duplicadas en la misma celda/fecha y coordenadas repetidas entre muestras
        seen_muestras = set()
        for fila_ex, m_raw, _ in group_rows:
            if m_raw:
                if m_raw in seen_muestras:
                    rule_dup = RULES_REGISTRY_PLT["ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA"]
                    cat_dup = CATEGORIES_REGISTRY_PLT.get(rule_dup.category_code)
                    incidencias.append({
                        "fila_excel": fila_ex,
                        "tipo_incidencia": cat_dup.severity if cat_dup else "ALERTA",
                        "rule_code": "ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA",
                        "celda_mapeo": celda_k,
                        "campania": camp_val,
                        "columna": col_map.get("muestra", "Muestra"),
                        "valor_actual": m_raw,
                        "mensaje": rule_dup.format_message(muestra=m_raw, celda=celda_k),
                    })
                    group_alertas += 1
                seen_muestras.add(m_raw)

        coord_occurrences: Dict[Tuple[float, float, float], List[Tuple[int, str]]] = defaultdict(list)
        for fila_ex, m_raw, r_idx in group_rows:
            r_t = rows_compact[r_idx]
            e_v = sanitize_number(r_t[pos_este]) if pos_este is not None else None
            n_v = sanitize_number(r_t[pos_norte]) if pos_norte is not None else None
            z_v = sanitize_number(r_t[pos_elev]) if pos_elev is not None else None
            if e_v is not None and n_v is not None and z_v is not None:
                coord_occurrences[(round(e_v, 4), round(n_v, 4), round(z_v, 2))].append(
                    (fila_ex, m_raw or f"F{fila_ex}")
                )

        rule_coord = RULES_REGISTRY_PLT["ERR_PLT_COORD_DUPLICADAS_EN_CELDA"]
        cat_coord = CATEGORIES_REGISTRY_PLT.get(rule_coord.category_code)
        for coord_key, occs in coord_occurrences.items():
            if len(occs) > 1:
                muestras_dup_str = ", ".join(m for _, m in occs)
                coords_str = f"E={coord_key[0]}, N={coord_key[1]}, Z={coord_key[2]}"
                for fila_ex, _ in occs[1:]:
                    incidencias.append({
                        "fila_excel": fila_ex,
                        "tipo_incidencia": cat_coord.severity if cat_coord else "ALERTA",
                        "rule_code": "ERR_PLT_COORD_DUPLICADAS_EN_CELDA",
                        "celda_mapeo": celda_k,
                        "campania": camp_val,
                        "columna": col_map.get("este", "Este (m)"),
                        "valor_actual": coords_str,
                        "mensaje": rule_coord.format_message(
                            celda=celda_k, muestras=muestras_dup_str, coords=coords_str
                        ),
                    })
                    group_alertas += 1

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
            "vacios": 0,
        }

    del cell_groups
    frac_counts: Dict[str, int] = {"M": 0, "E": 0, "C": 0, "otros": 0}

    # Validación fila a fila
    proj_cfg = get_project_geology_config(project)
    proj_catalog = proj_cfg.get("catalog") or LITHOLOGY_FULL_CATALOG
    proj_intrusive_litos = set(INTRUSIVE_LITOS) | set(proj_cfg.get("intrusive_codes") or set())
    valid_litos_set = set(
        [_norm_str(x.get("lito1")) for x in proj_catalog if x.get("lito1")]
        + [_norm_str(x.get("lito2")) for x in proj_catalog if x.get("lito2")]
        + [_norm_str(x.get("lito3")) for x in proj_catalog if x.get("lito3")]
    )

    for idx, row_t in enumerate(rows_compact):
        fila_excel = idx + header_row_idx + 2

        def get_val(key: str) -> Any:
            p = col_pos.get(key)
            if p is not None:
                v = row_t[p]
                return None if pd.isna(v) else v
            return None

        celda_raw = str(get_val("celda_mapeo") or "").strip().upper()
        camp_raw = _sanitize_plt_scalar(get_val("campania"))
        fecha_dt, fecha_str = sanitize_date(get_val("fecha_ensayo"))
        cell_key = f"{celda_raw} ({fecha_str})" if fecha_str else celda_raw

        def reg_err(col_key_name: str, val_actual: Any, rule_code: str, **kwargs):
            rule_obj = RULES_REGISTRY_PLT.get(rule_code)
            if not rule_obj:
                return
            cat_obj = CATEGORIES_REGISTRY_PLT.get(rule_obj.category_code)
            sev = cat_obj.severity if cat_obj else "ALERTA"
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
        else:
            try:
                c_int = int(float(str(camp_raw).strip()))
                if not (2000 <= c_int <= 2050):
                    reg_err("campania", camp_raw, "ERR_PLT_CAMPANIA_RANGO", value=str(camp_raw))
            except (ValueError, TypeError):
                reg_err("campania", camp_raw, "ERR_PLT_CAMPANIA_RANGO", value=str(camp_raw))

        if is_blank(get_val("fecha_ensayo")):
            reg_err("fecha_ensayo", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Fecha de ensayo")
        elif not fecha_dt:
            reg_err("fecha_ensayo", get_val("fecha_ensayo"), "ERR_PLT_FORMATO_FECHA_INVALIDO", value=str(get_val("fecha_ensayo")))

        for col_req in ["tipo_ensayo", "ejecutado_por", "zona_muestreo"]:
            v_req = get_val(col_req)
            if is_blank(v_req):
                reg_err(col_req, None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name=col_map.get(col_req, col_req))

        nivel_raw = get_val("nivel")
        if is_blank(nivel_raw):
            reg_err("nivel", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Nivel")
        else:
            is_range = bool(re.match(r"^\d{3,4}\s*[-/]\s*\d{3,4}$", str(nivel_raw).strip()))
            nivel_num = sanitize_number(nivel_raw)
            if nivel_num is None:
                if not is_range:
                    reg_err("nivel", nivel_raw, "ERR_PLT_NIVEL_NO_NUMERICO", value=str(nivel_raw))
            elif nivel_num < 0:
                reg_err("nivel", nivel_num, "ERR_PLT_NIVEL_NEGATIVO", value=nivel_num)
            elif nivel_num > 4999:
                reg_err("nivel", nivel_num, "ERR_PLT_NIVEL_LIMITE_EXCEDIDO", value=nivel_num)

        # 2. Identificación Geomecánica y Muestras
        if is_blank(celda_raw):
            reg_err("celda_mapeo", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Celda de mapeo")

        muestra_raw = _norm_str(get_val("muestra"))
        if is_blank(muestra_raw):
            reg_err("muestra", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Muestra")
        elif muestra_raw not in ["A", "B", "C", "D"]:
            reg_err("muestra", muestra_raw, "ERR_PLT_MUESTRA_LETRA_INVALIDA", value=muestra_raw)

        cod_muestra_raw = get_val("codigo_muestra")
        if is_blank(cod_muestra_raw):
            reg_err("codigo_muestra", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Código de muestra")
        elif celda_raw and muestra_raw in ["A", "B", "C", "D"]:
            if not are_sample_codes_compatible(str(cod_muestra_raw), celda_raw, muestra_raw):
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
        elif l1 not in valid_litos_set and l1 not in proj_intrusive_litos:
            reg_err("litologia_1", l1, "ERR_PLT_LITO1_NO_RECONOCIDO", value=l1)

        if not l2:
            reg_err("litologia_2", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Litología 2")
        elif l2 not in valid_litos_set:
            reg_err("litologia_2", l2, "ERR_PLT_LITO2_NO_RECONOCIDO", value=l2)

        if not l3:
            reg_err("litologia_3", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Litología 3")
        elif l3 not in valid_litos_set:
            reg_err("litologia_3", l3, "ERR_PLT_LITO3_NO_RECONOCIDO", value=l3)

        exp_tipo, exp_k = resolve_expected_lithology(l1, l2, l3, project=project)
        if l1 and l2 and l3:
            if not exp_tipo:
                reg_err("litologia_1", f"{l1}/{l2}/{l3}", "ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA",
                        lito1=l1, lito2=l2, lito3=l3)
            else:
                if not tipo_lito_raw:
                    reg_err("tipo_litologico", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Tipo litológico")
                elif tipo_lito_norm != normalize_lithology_group(exp_tipo):
                    reg_err("tipo_litologico", tipo_lito_raw, "ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE",
                            actual=tipo_lito_raw, expected=exp_tipo)

        # 4. Coordenadas Espaciales WGS84
        este_raw = get_val("este")
        if is_blank(este_raw):
            reg_err("este", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Este (m)")
        else:
            este_num = sanitize_number(este_raw)
            if este_num is None or not (100000.0 <= este_num <= 9999999.0):
                reg_err("este", este_raw, "ERR_PLT_ESTE_RANGO", value=str(este_raw))

        norte_raw = get_val("norte")
        if is_blank(norte_raw):
            reg_err("norte", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Norte (m)")
        else:
            norte_num = sanitize_number(norte_raw)
            if norte_num is None or not (1000000.0 <= norte_num <= 99999999.0):
                reg_err("norte", norte_raw, "ERR_PLT_NORTE_RANGO", value=str(norte_raw))

        elev_raw = get_val("elevacion")
        if is_blank(elev_raw):
            reg_err("elevacion", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Elevación (msnm)")
        else:
            elev_num = sanitize_number(elev_raw)
            if elev_num is None or not (0.0 <= elev_num <= 6000.0):
                reg_err("elevacion", elev_raw, "ERR_PLT_ELEVACION_RANGO", value=str(elev_raw))

        # 5. Geometría de Probeta y Criterios de Validez
        d_raw = get_val("espesor_d")
        if is_blank(d_raw):
            reg_err("espesor_d", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Espesor D (cm)")
            d_num = None
        else:
            d_num = sanitize_number(d_raw)
            if d_num is None or d_num <= 0:
                reg_err("espesor_d", d_raw, "ERR_PLT_ESPESOR_D_RANGO", value=str(d_raw))

        l_raw = get_val("longitud_l")
        if is_blank(l_raw):
            reg_err("longitud_l", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Longitud L (cm)")
            l_num = None
        else:
            l_num = sanitize_number(l_raw)
            if l_num is None or l_num <= 0:
                reg_err("longitud_l", l_raw, "ERR_PLT_LONGITUD_L_RANGO", value=str(l_raw))

        w1_raw = get_val("ancho_w1")
        if is_blank(w1_raw):
            reg_err("ancho_w1", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W1 (cm)")
            w1_num = None
        else:
            w1_num = sanitize_number(w1_raw)
            if w1_num is None or w1_num <= 0:
                reg_err("ancho_w1", w1_raw, "ERR_PLT_ANCHO_W1_RANGO", value=str(w1_raw))

        w2_raw = get_val("ancho_w2")
        if is_blank(w2_raw):
            reg_err("ancho_w2", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W2 (cm)")
            w2_num = None
        else:
            w2_num = sanitize_number(w2_raw)
            if w2_num is None or w2_num <= 0:
                reg_err("ancho_w2", w2_raw, "ERR_PLT_ANCHO_W2_RANGO", value=str(w2_raw))

        w_raw = get_val("ancho_w")
        w_num = sanitize_number(w_raw) if not is_blank(w_raw) else None

        calc_w = None
        if w1_num is not None and w2_num is not None:
            calc_w = round((w1_num + w2_num) / 2.0, 3)
            if is_blank(w_raw):
                reg_err("ancho_w", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W (cm)")
            elif w_num is None or w_num <= 0:
                reg_err("ancho_w", w_raw, "ERR_PLT_ANCHO_W_RANGO", value=str(w_raw))
            elif abs(w_num - calc_w) > tolerance:
                reg_err("ancho_w", w_num, "ERR_PLT_ANCHO_W_INCONGRUENTE", actual=w_num, w1=w1_num, w2=w2_num, expected=calc_w)

        effective_w = w_num if w_num is not None else calc_w

        valida_l_raw = get_val("muestra_valida_long")
        valida_l_norm = _norm_str(valida_l_raw)
        if d_num is not None and l_num is not None:
            exp_val_l = "SI" if l_num >= d_num else "NO"
            if not valida_l_norm:
                reg_err("muestra_valida_long", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Muestra válida - Longitud")
            elif valida_l_norm != exp_val_l:
                reg_err("muestra_valida_long", valida_l_raw, "ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE",
                        actual=valida_l_raw, l=l_num, d=d_num, expected=exp_val_l)

        valida_w_raw = get_val("muestra_valida_ancho")
        valida_w_norm = _norm_str(valida_w_raw)
        if d_num is not None and effective_w is not None:
            exp_val_w = "SI" if (0.3 * effective_w < d_num < effective_w) else "NO"
            if not valida_w_norm:
                reg_err("muestra_valida_ancho", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Muestra válida - Ancho")
            elif valida_w_norm != exp_val_w:
                reg_err("muestra_valida_ancho", valida_w_raw, "ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE",
                        actual=valida_w_raw, w=effective_w, d=d_num, lim_inf=round(0.3 * effective_w, 2), expected=exp_val_w)

        # Alerta geométrica fuera de norma ASTM/ISRM (ADVERTENCIA)
        geom_failures: List[str] = []
        if d_num is not None and l_num is not None:
            if l_num < d_num:
                geom_failures.append(f"L={l_num} cm < D={d_num} cm (dist. mín. < 0.5D)")
        elif valida_l_norm == "NO":
            geom_failures.append("Longitud L marcada como NO válida")

        if d_num is not None and effective_w is not None:
            if not (0.3 * effective_w < d_num < effective_w):
                geom_failures.append(
                    f"D={d_num} cm fuera de (0.3*W={round(0.3 * effective_w, 2)}, W={effective_w} cm)"
                )
        elif valida_w_norm == "NO":
            geom_failures.append("Ancho W marcado como NO válido")

        if geom_failures:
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
            if fuerza_p is None or fuerza_p <= 0:
                reg_err("fuerza_p", fuerza_raw, "ERR_PLT_FUERZA_P_RANGO", value=str(fuerza_raw))
            elif 55.0 < fuerza_p <= 60.0:
                reg_err("fuerza_p", fuerza_p, "WRN_PLT_CARGA_P_ALTA", value=round(fuerza_p, 3))
            elif fuerza_p > 60.0:
                reg_err("fuerza_p", fuerza_p, "ERR_PLT_CARGA_P_VERIFICACION", value=round(fuerza_p, 3))
                if is_blank(get_val("observaciones")):
                    reg_err("observaciones", None, "ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P", p=round(fuerza_p, 3))
        dir_rot = _norm_str(get_val("direccion_rotura"))
        tipo_frac = _norm_str(get_val("tipo_fractura"))
        de_num = sanitize_number(get_val("diametro_equiv"))
        f_num = sanitize_number(get_val("f"))
        is_num = sanitize_number(get_val("is_mpa"))
        is50_num = sanitize_number(get_val("is50_mpa"))

        if not dir_rot:
            reg_err("direccion_rotura", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Dirección de rotura")
        elif dir_rot not in [x.upper() for x in CAT_DIRECCION_ROTURA]:
            reg_err("direccion_rotura", dir_rot, "ERR_PLT_DIRECCION_ROTURA_CATALOGO", value=dir_rot)

        if not tipo_frac:
            reg_err("tipo_fractura", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Tipo de fractura")
            frac_counts["otros"] += 1
        elif tipo_frac not in [x.upper() for x in CAT_TIPO_FRACTURA]:
            reg_err("tipo_fractura", tipo_frac, "ERR_PLT_TIPO_FRACTURA_CATALOGO", value=tipo_frac)
            frac_counts["otros"] += 1
        else:
            frac_counts[tipo_frac] = frac_counts.get(tipo_frac, 0) + 1

        calc_de = None
        if effective_w is not None and d_num is not None and (effective_w * d_num) > 0:
            raw_de = math.sqrt((4.0 * effective_w * d_num) / math.pi)
            calc_de = round(raw_de, 4)
            if de_num is None:
                reg_err("diametro_equiv", get_val("diametro_equiv"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Diámetro equivalente (cm)")
            elif abs(de_num - raw_de) > 0.005:
                reg_err("diametro_equiv", de_num, "ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE",
                        actual=de_num, w=effective_w, d=d_num, expected=calc_de)

        effective_de = de_num if de_num is not None else calc_de

        calc_f = compute_plt_f(effective_de)
        if calc_f is not None:

            if f_num is None:
                reg_err("f", get_val("f"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Factor F")
            elif abs(f_num - calc_f) > tolerance:
                reg_err("f", f_num, "ERR_PLT_FACTOR_F_INCONGRUENTE",
                        actual=f_num, de_mm=round(effective_de * 10.0, 1), expected=calc_f)

        calc_is = None
        if fuerza_p is not None and effective_de is not None and effective_de > 0:
            calc_is = round((fuerza_p * 1000.0) / math.pow(effective_de * 10.0, 2), 4)
            if is_num is None:
                reg_err("is_mpa", get_val("is_mpa"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Is (MPa)")
            elif abs(is_num - calc_is) > tolerance:
                reg_err("is_mpa", is_num, "ERR_PLT_IS_INCONGRUENTE",
                        actual=is_num, p=fuerza_p, de=effective_de, expected=calc_is)

        effective_is = is_num if is_num is not None else calc_is
        effective_f = f_num if f_num is not None else calc_f
        calc_is50 = None
        if effective_is is not None and effective_f is not None:
            calc_is50 = round(effective_is * effective_f, 4)
            if is50_num is None:
                reg_err("is50_mpa", get_val("is50_mpa"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Is(50) (MPa)")
            elif abs(is50_num - calc_is50) > tolerance:
                reg_err("is50_mpa", is50_num, "ERR_PLT_IS50_INCONGRUENTE",
                        actual=is50_num, f=effective_f, is_val=effective_is, expected=calc_is50)

        # 7. Resistencia de Roca (K, UCS, ISRM)
        factor_k_num = sanitize_number(get_val("factor_k"))
        ucs_num = sanitize_number(get_val("ucs_mpa"))
        isrm_raw = _norm_str(get_val("resistencia_isrm"))

        if factor_k_num is None:
            reg_err("factor_k", get_val("factor_k"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Factor de conversión K")
        else:
            if not (5.0 <= factor_k_num <= 30.0):
                reg_err("factor_k", factor_k_num, "ERR_PLT_FACTOR_K_RANGO", value=factor_k_num)
            elif exp_k is not None and abs(factor_k_num - exp_k) > tolerance:
                reg_err("factor_k", factor_k_num, "ERR_PLT_FACTOR_K_INCORRECTO",
                        actual=factor_k_num, litos=f"{l1}/{l2}/{l3}", expected=exp_k)

        effective_k = factor_k_num if factor_k_num is not None else exp_k
        effective_is50 = is50_num if is50_num is not None else calc_is50

        calc_ucs = None
        if effective_is50 is not None and effective_k is not None:
            calc_ucs = round(effective_is50 * effective_k, 3)
            if ucs_num is None:
                reg_err("ucs_mpa", get_val("ucs_mpa"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="RCS/UCS (MPa)")
            elif abs(ucs_num - calc_ucs) > tolerance:
                reg_err("ucs_mpa", ucs_num, "ERR_PLT_UCS_INCONGRUENTE",
                        actual=ucs_num, is50=effective_is50, k=effective_k, expected=calc_ucs)

        effective_ucs = ucs_num if ucs_num is not None else calc_ucs
        if effective_ucs is not None:
            exp_isrm = get_expected_isrm(effective_ucs)
            if not isrm_raw:
                reg_err("resistencia_isrm", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Resistencia ISRM")
            elif exp_isrm and isrm_raw != exp_isrm:
                reg_err("resistencia_isrm", isrm_raw, "ERR_PLT_RESISTENCIA_ISRM_CATALOGO",
                        actual=isrm_raw, ucs_val=round(effective_ucs, 1), expected=exp_isrm)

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
    tolerance: float = 0.1,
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

        has_formula_err = any(
            is_formula_error(r.get(k))
            for r in group_rows
            for k in ("is50", "ucs", "p", "w")
        )

        if has_formula_err:
            estado_secuencia = "ANÓMALA (#ERR FÓRMULA)"
            for r in group_rows:
                rule_obj = RULES_REGISTRY_PLT["ERR_PLT_CELDA_ANOMALA"]
                cat_obj = CATEGORIES_REGISTRY_PLT.get(rule_obj.category_code)
                incidencias.append({
                    "fila_excel": r["fila_excel"],
                    "tipo_incidencia": cat_obj.severity if cat_obj else "ALERTA",
                    "rule_code": "ERR_PLT_CELDA_ANOMALA",
                    "celda_mapeo": celda_k,
                    "campania": "N/A",
                    "columna": "Celda de mapeo",
                    "valor_actual": "#ERR",
                    "mensaje": f"Celda '{celda_k}': Contiene errores críticos de fórmula (#VALUE!, #REF!, etc.).",
                })
                group_alertas += 1
        elif count_muestras == 4:
            if muestras_secuencia == ["A", "B", "C", "D"]:
                estado_secuencia = "CORRECTO (A-B-C-D)"
            else:
                estado_secuencia = f"ORDEN INCORRECTO ({secuencia_str})"
                rule_obj = RULES_REGISTRY_PLT["WRN_PLT_SECUENCIA_DESORDEN"]
                cat_obj = CATEGORIES_REGISTRY_PLT.get(rule_obj.category_code)
                incidencias.append({
                    "fila_excel": filas_nums[0],
                    "tipo_incidencia": cat_obj.severity if cat_obj else "ADVERTENCIA",
                    "rule_code": "WRN_PLT_SECUENCIA_DESORDEN",
                    "celda_mapeo": celda_k,
                    "campania": "N/A",
                    "columna": "Código de muestra",
                    "valor_actual": secuencia_str,
                    "mensaje": rule_obj.format_message(celda=celda_k, secuencia=secuencia_str),
                })
                group_advertencias += 1
        elif count_muestras < 4:
            estado_secuencia = f"INCOMPLETA ({count_muestras}/4: {secuencia_str})"
            rule_obj = RULES_REGISTRY_PLT["WRN_PLT_CELDA_INCOMPLETA"]
            cat_obj = CATEGORIES_REGISTRY_PLT.get(rule_obj.category_code)
            incidencias.append({
                "fila_excel": filas_nums[0],
                "tipo_incidencia": cat_obj.severity if cat_obj else "ADVERTENCIA",
                "rule_code": "WRN_PLT_CELDA_INCOMPLETA",
                "celda_mapeo": celda_k,
                "campania": "N/A",
                "columna": "Código de muestra",
                "valor_actual": secuencia_str,
                "mensaje": rule_obj.format_message(celda=celda_k, count=count_muestras, secuencia=secuencia_str),
            })
            group_advertencias += 1
        else:
            estado_secuencia = f"EXCEDENTE ({count_muestras}/4: {secuencia_str})"
            rule_obj = RULES_REGISTRY_PLT["WRN_PLT_CELDA_EXCEDENTE"]
            cat_obj = CATEGORIES_REGISTRY_PLT.get(rule_obj.category_code)
            incidencias.append({
                "fila_excel": filas_nums[0],
                "tipo_incidencia": cat_obj.severity if cat_obj else "ADVERTENCIA",
                "rule_code": "WRN_PLT_CELDA_EXCEDENTE",
                "celda_mapeo": celda_k,
                "campania": "N/A",
                "columna": "Código de muestra",
                "valor_actual": secuencia_str,
                "mensaje": rule_obj.format_message(celda=celda_k, count=count_muestras, secuencia=secuencia_str),
            })
            group_advertencias += 1

        # Verificar muestras duplicadas en la misma celda y coordenadas repetidas entre muestras
        seen_muestras = set()
        for r in group_rows:
            m_raw = str(r.get("muestra") or "").strip().upper()
            if m_raw:
                if m_raw in seen_muestras:
                    rule_dup = RULES_REGISTRY_PLT["ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA"]
                    cat_dup = CATEGORIES_REGISTRY_PLT.get(rule_dup.category_code)
                    incidencias.append({
                        "fila_excel": r["fila_excel"],
                        "tipo_incidencia": cat_dup.severity if cat_dup else "ALERTA",
                        "rule_code": "ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA",
                        "celda_mapeo": celda_k,
                        "campania": "N/A",
                        "columna": "Código de muestra",
                        "valor_actual": m_raw,
                        "mensaje": rule_dup.format_message(muestra=m_raw, celda=celda_k),
                    })
                    group_alertas += 1
                seen_muestras.add(m_raw)

        coord_occurrences: Dict[Tuple[float, float, float], List[Tuple[int, str]]] = defaultdict(list)
        for r in group_rows:
            e_v = sanitize_number(r.get("este"))
            n_v = sanitize_number(r.get("norte"))
            z_v = sanitize_number(r.get("cota"))
            if e_v is not None and n_v is not None and z_v is not None:
                m_raw = str(r.get("muestra") or "").strip().upper()
                coord_occurrences[(round(e_v, 4), round(n_v, 4), round(z_v, 2))].append(
                    (r["fila_excel"], m_raw or f"F{r['fila_excel']}")
                )

        rule_coord = RULES_REGISTRY_PLT["ERR_PLT_COORD_DUPLICADAS_EN_CELDA"]
        cat_coord = CATEGORIES_REGISTRY_PLT.get(rule_coord.category_code)
        for coord_key, occs in coord_occurrences.items():
            if len(occs) > 1:
                muestras_dup_str = ", ".join(m for _, m in occs)
                coords_str = f"E={coord_key[0]}, N={coord_key[1]}, Z={coord_key[2]}"
                for fila_ex, _ in occs[1:]:
                    incidencias.append({
                        "fila_excel": fila_ex,
                        "tipo_incidencia": cat_coord.severity if cat_coord else "ALERTA",
                        "rule_code": "ERR_PLT_COORD_DUPLICADAS_EN_CELDA",
                        "celda_mapeo": celda_k,
                        "campania": "N/A",
                        "columna": "Este",
                        "valor_actual": coords_str,
                        "mensaje": rule_coord.format_message(
                            celda=celda_k, muestras=muestras_dup_str, coords=coords_str
                        ),
                    })
                    group_alertas += 1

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
            "vacios": 0,
        }

    frac_counts: Dict[str, int] = {"M": 0, "E": 0, "C": 0, "otros": 0}

    # 2. Validación Fila a Fila sobre columnas presentes en Formato de Campo
    proj_cfg = get_project_geology_config(project)
    proj_catalog = proj_cfg.get("catalog") or LITHOLOGY_FULL_CATALOG
    proj_intrusive_litos = set(INTRUSIVE_LITOS) | set(proj_cfg.get("intrusive_codes") or set())
    valid_litos_set = set(
        [_norm_str(x.get("lito1")) for x in proj_catalog if x.get("lito1")]
        + [_norm_str(x.get("lito2")) for x in proj_catalog if x.get("lito2")]
        + [_norm_str(x.get("lito3")) for x in proj_catalog if x.get("lito3")]
    )

    for rd in rows_data:
        fila_excel = rd["fila_excel"]
        celda_act = rd["celda"]
        muestra_act = rd["muestra"]
        cod_muestra_act = rd["cod_muestra"]

        def reg_err_comp(col_name_display: str, val_actual: Any, rule_code: str, **kwargs):
            rule_obj = RULES_REGISTRY_PLT.get(rule_code)
            if not rule_obj:
                return
            cat_obj = CATEGORIES_REGISTRY_PLT.get(rule_obj.category_code)
            sev = cat_obj.severity if cat_obj else "ALERTA"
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
            reg_err_comp("Celda de mapeo", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Celda de mapeo")

        if is_blank(cod_muestra_act):
            reg_err_comp("Código de muestra", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Código de muestra")
        elif not muestra_act:
            reg_err_comp("Código de muestra", cod_muestra_act, "ERR_PLT_MUESTRA_LETRA_INVALIDA", value=str(cod_muestra_act))
        elif muestra_act not in ["A", "B", "C", "D"]:
            reg_err_comp("Código de muestra", muestra_act, "ERR_PLT_MUESTRA_LETRA_INVALIDA", value=muestra_act)
        elif celda_act and muestra_act:
            if not are_sample_codes_compatible(str(cod_muestra_act), celda_act, muestra_act):
                reg_err_comp("Código de muestra", cod_muestra_act, "ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE",
                             actual=cod_muestra_act, celda=celda_act, muestra=muestra_act)

        # Litologías 1, 2, 3
        lito1_val = _norm_str(rd.get("lito1"))
        lito2_val = _norm_str(rd.get("lito2"))
        lito3_val = _norm_str(rd.get("lito3"))

        if not lito1_val:
            reg_err_comp("Lito 1", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Lito 1")
        elif lito1_val not in valid_litos_set and lito1_val not in proj_intrusive_litos:
            reg_err_comp("Lito 1", lito1_val, "ERR_PLT_LITO1_NO_RECONOCIDO", value=lito1_val)

        if not lito2_val:
            reg_err_comp("Lito 2", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Lito 2")
        elif lito2_val not in valid_litos_set:
            reg_err_comp("Lito 2", lito2_val, "ERR_PLT_LITO2_NO_RECONOCIDO", value=lito2_val)

        if not lito3_val:
            reg_err_comp("Lito 3", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Lito 3")
        elif lito3_val not in valid_litos_set:
            reg_err_comp("Lito 3", lito3_val, "ERR_PLT_LITO3_NO_RECONOCIDO", value=lito3_val)

        exp_tipo, exp_k = resolve_expected_lithology(lito1_val, lito2_val, lito3_val, project=project)
        if lito1_val and lito2_val and lito3_val and not exp_tipo:
            reg_err_comp("Lito 1", f"{lito1_val}/{lito2_val}/{lito3_val}", "ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA",
                         lito1=lito1_val, lito2=lito2_val, lito3=lito3_val)

        # Coordenadas
        este_raw = rd.get("este")
        if is_blank(este_raw):
            reg_err_comp("Este", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Este")
        else:
            este_num = sanitize_number(este_raw)
            if este_num is None or not (100000.0 <= este_num <= 9999999.0):
                reg_err_comp("Este", este_raw, "ERR_PLT_ESTE_RANGO", value=str(este_raw))

        norte_raw = rd.get("norte")
        if is_blank(norte_raw):
            reg_err_comp("Norte", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Norte")
        else:
            norte_num = sanitize_number(norte_raw)
            if norte_num is None or not (1000000.0 <= norte_num <= 99999999.0):
                reg_err_comp("Norte", norte_raw, "ERR_PLT_NORTE_RANGO", value=str(norte_raw))

        cota_raw = rd.get("cota")
        if is_blank(cota_raw):
            reg_err_comp("Elevación", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Elevación")
        else:
            cota_num = sanitize_number(cota_raw)
            if cota_num is None or not (0.0 <= cota_num <= 6000.0):
                reg_err_comp("Elevación", cota_raw, "ERR_PLT_ELEVACION_RANGO", value=str(cota_raw))

        # Dimensiones D, L, W1, W2, W
        d_raw = rd.get("d")
        if is_blank(d_raw):
            reg_err_comp("Espesor D (cm)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Espesor D (cm)")
            d_num = None
        else:
            d_num = sanitize_number(d_raw)
            if d_num is None or d_num <= 0:
                reg_err_comp("Espesor D (cm)", d_raw, "ERR_PLT_ESPESOR_D_RANGO", value=str(d_raw))

        l_raw = rd.get("l")
        if is_blank(l_raw):
            reg_err_comp("Longitud L (cm)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Longitud L (cm)")
            l_num = None
        else:
            l_num = sanitize_number(l_raw)
            if l_num is None or l_num <= 0:
                reg_err_comp("Longitud L (cm)", l_raw, "ERR_PLT_LONGITUD_L_RANGO", value=str(l_raw))

        w1_raw = rd.get("w1")
        if is_blank(w1_raw):
            reg_err_comp("Ancho W1 (cm)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W1 (cm)")
            w1_num = None
        else:
            w1_num = sanitize_number(w1_raw)
            if w1_num is None or w1_num <= 0:
                reg_err_comp("Ancho W1 (cm)", w1_raw, "ERR_PLT_ANCHO_W1_RANGO", value=str(w1_raw))

        w2_raw = rd.get("w2")
        if is_blank(w2_raw):
            reg_err_comp("Ancho W2 (cm)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W2 (cm)")
            w2_num = None
        else:
            w2_num = sanitize_number(w2_raw)
            if w2_num is None or w2_num <= 0:
                reg_err_comp("Ancho W2 (cm)", w2_raw, "ERR_PLT_ANCHO_W2_RANGO", value=str(w2_raw))

        w_raw = rd.get("w")
        w_num = sanitize_number(w_raw) if not is_blank(w_raw) else None
        calc_w = None
        if w1_num is not None and w2_num is not None:
            calc_w = round((w1_num + w2_num) / 2.0, 3)
            if is_blank(w_raw):
                reg_err_comp("Ancho W (cm)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Ancho W (cm)")
            elif w_num is None or w_num <= 0:
                reg_err_comp("Ancho W (cm)", w_raw, "ERR_PLT_ANCHO_W_RANGO", value=str(w_raw))
            elif abs(w_num - calc_w) > tolerance:
                reg_err_comp("Ancho W (cm)", w_num, "ERR_PLT_ANCHO_W_INCONGRUENTE", actual=w_num, w1=w1_num, w2=w2_num, expected=calc_w)

        effective_w = w_num if w_num is not None else calc_w

        valida_l_raw = rd.get("val_l")
        valida_l_norm = _norm_str(valida_l_raw)
        if d_num is not None and l_num is not None:
            exp_val_l = "SI" if l_num >= d_num else "NO"
            if not valida_l_norm:
                reg_err_comp("Muestra válida - longitud", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Muestra válida - longitud")
            elif valida_l_norm != exp_val_l:
                reg_err_comp("Muestra válida - longitud", valida_l_raw, "ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE",
                             actual=valida_l_raw, l=l_num, d=d_num, expected=exp_val_l)

        valida_w_raw = rd.get("val_w")
        valida_w_norm = _norm_str(valida_w_raw)
        if d_num is not None and effective_w is not None:
            exp_val_w = "SI" if (0.3 * effective_w < d_num < effective_w) else "NO"
            if not valida_w_norm:
                reg_err_comp("Muestra válida - ancHP", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Muestra válida - ancHP")
            elif valida_w_norm != exp_val_w:
                reg_err_comp("Muestra válida - ancHP", valida_w_raw, "ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE",
                             actual=valida_w_raw, w=effective_w, d=d_num, lim_inf=round(0.3 * effective_w, 2), expected=exp_val_w)

        # Alerta geométrica fuera de norma ASTM/ISRM (ADVERTENCIA)
        geom_failures: List[str] = []
        if d_num is not None and l_num is not None:
            if l_num < d_num:
                geom_failures.append(f"L={l_num} cm < D={d_num} cm (dist. mín. < 0.5D)")
        elif valida_l_norm == "NO":
            geom_failures.append("Longitud L marcada como NO válida")

        if d_num is not None and effective_w is not None:
            if not (0.3 * effective_w < d_num < effective_w):
                geom_failures.append(
                    f"D={d_num} cm fuera de (0.3*W={round(0.3 * effective_w, 2)}, W={effective_w} cm)"
                )
        elif valida_w_norm == "NO":
            geom_failures.append("Ancho W marcado como NO válido")

        if geom_failures:
            reg_err_comp(
                "Muestra válida - ancHP",
                f"{valida_l_norm or '-'}/{valida_w_norm or '-'}",
                "WRN_PLT_GEOMETRIA_FUERA_NORMA",
                motivo="; ".join(geom_failures),
            )

        # Fuerza P, Dirección de Rotura y Fractura
        p_raw = rd.get("p")
        if is_blank(p_raw):
            reg_err_comp("Fuerza P (kN)", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Fuerza P (kN)")
            p_num = None
        else:
            p_num = sanitize_number(p_raw)
            if p_num is None or p_num <= 0:
                reg_err_comp("Fuerza P (kN)", p_raw, "ERR_PLT_FUERZA_P_RANGO", value=str(p_raw))
            elif 55.0 < p_num <= 60.0:
                reg_err_comp("Fuerza P (kN)", p_num, "WRN_PLT_CARGA_P_ALTA", value=round(p_num, 3))
            elif p_num > 60.0:
                reg_err_comp("Fuerza P (kN)", p_num, "ERR_PLT_CARGA_P_VERIFICACION", value=round(p_num, 3))
                if is_blank(rd.get("obs")):
                    reg_err_comp("Observaciones", None, "ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P", p=round(p_num, 3))

        dir_rot = _norm_str(rd.get("dir"))
        if not dir_rot:
            reg_err_comp("Dirección de rotura", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Dirección de rotura")
        elif dir_rot not in [x.upper() for x in CAT_DIRECCION_ROTURA]:
            reg_err_comp("Dirección de rotura", dir_rot, "ERR_PLT_DIRECCION_ROTURA_CATALOGO", value=dir_rot)

        tipo_frac = _norm_str(rd.get("frac"))
        if not tipo_frac:
            reg_err_comp("Tipo de fractura", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Tipo de fractura")
            frac_counts["otros"] += 1
        elif tipo_frac not in [x.upper() for x in CAT_TIPO_FRACTURA]:
            reg_err_comp("Tipo de fractura", tipo_frac, "ERR_PLT_TIPO_FRACTURA_CATALOGO", value=tipo_frac)
            frac_counts["otros"] += 1
        else:
            frac_counts[tipo_frac] = frac_counts.get(tipo_frac, 0) + 1

        # Diámetro Equivalente De
        de_num = sanitize_number(rd.get("de"))
        calc_de = None
        if effective_w is not None and d_num is not None and (effective_w * d_num) > 0:
            raw_de = math.sqrt((4.0 * effective_w * d_num) / math.pi)
            calc_de = round(raw_de, 4)
            if de_num is None:
                reg_err_comp("Diámetro equiv. (cm)", rd.get("de"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Diámetro equiv. (cm)")
            elif abs(de_num - raw_de) > 0.005:
                reg_err_comp("Diámetro equiv. (cm)", de_num, "ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE",
                             actual=de_num, w=effective_w, d=d_num, expected=calc_de)

        effective_de = de_num if de_num is not None else calc_de

        # Factor F
        f_num = sanitize_number(rd.get("f"))
        calc_f = compute_plt_f(effective_de)
        if calc_f is not None:

            if f_num is None:
                reg_err_comp("F", rd.get("f"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="F")
            elif abs(f_num - calc_f) > tolerance:
                reg_err_comp("F", f_num, "ERR_PLT_FACTOR_F_INCONGRUENTE",
                             actual=f_num, de_mm=round(effective_de * 10.0, 1), expected=calc_f)

        effective_f = f_num if f_num is not None else calc_f

        # Is e Is(50)
        is_num = sanitize_number(rd.get("is"))
        calc_is = None
        if p_num is not None and effective_de is not None and effective_de > 0:
            calc_is = round((p_num * 1000.0) / math.pow(effective_de * 10.0, 2), 4)
            if is_num is None:
                reg_err_comp("Is", rd.get("is"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Is")
            elif abs(is_num - calc_is) > tolerance:
                reg_err_comp("Is", is_num, "ERR_PLT_IS_INCONGRUENTE",
                             actual=is_num, p=p_num, de=effective_de, expected=calc_is)

        effective_is = is_num if is_num is not None else calc_is

        is50_num = sanitize_number(rd.get("is50"))
        calc_is50 = None
        if effective_is is not None and effective_f is not None:
            calc_is50 = round(effective_is * effective_f, 4)
            if is50_num is None:
                reg_err_comp("Is(50) (MPa)", rd.get("is50"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Is(50) (MPa)")
            elif abs(is50_num - calc_is50) > tolerance:
                reg_err_comp("Is(50) (MPa)", is50_num, "ERR_PLT_IS50_INCONGRUENTE",
                             actual=is50_num, f=effective_f, is_val=effective_is, expected=calc_is50)

        effective_is50 = is50_num if is50_num is not None else calc_is50

        # UCS y Resistencia ISRM
        ucs_num = sanitize_number(rd.get("ucs"))
        calc_ucs = None
        if effective_is50 is not None and exp_k is not None:
            calc_ucs = round(effective_is50 * exp_k, 3)
            if ucs_num is None:
                reg_err_comp("RCU (MPa)", rd.get("ucs"), "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="RCU (MPa)")
            elif abs(ucs_num - calc_ucs) > tolerance:
                reg_err_comp("RCU (MPa)", ucs_num, "ERR_PLT_UCS_INCONGRUENTE",
                             actual=ucs_num, is50=effective_is50, k=exp_k, expected=calc_ucs)

        effective_ucs = ucs_num if ucs_num is not None else calc_ucs
        isrm_raw = _norm_str(rd.get("isrm"))
        if effective_ucs is not None:
            exp_isrm = get_expected_isrm(effective_ucs)
            if not isrm_raw:
                reg_err_comp("Resistencia ISRM", None, "ERR_PLT_CAMPO_OBLIGATORIO_VACIO", col_name="Resistencia ISRM")
            elif exp_isrm and isrm_raw != exp_isrm:
                reg_err_comp("Resistencia ISRM", isrm_raw, "ERR_PLT_RESISTENCIA_ISRM_CATALOGO",
                             actual=isrm_raw, ucs_val=round(effective_ucs, 1), expected=exp_isrm)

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
    tolerance: float = 0.1,
    project: str = "ferrobamba",
    column_config: Optional[dict] = None,
) -> dict:
    """
    Audita un archivo Excel de Ensayos PLT (.xlsx / .xlsm) contra las reglas QAQC oficiales.
    Autodetecta el formato (Estándar 34 Columnas vs Formato de Campo Compacto) y ejecuta el validador correspondiente.
    """
    t_start = time.time()
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Archivo Excel no encontrado: {file_path}")

    formato_tipo, header_row_idx = detect_plt_file_format(file_path)

    if "COMPACT" in str(formato_tipo) and not (isinstance(column_config, dict) and column_config.get("column_map")):
        diag = validate_plt_compact_field(file_path, header_row_idx=header_row_idx, tolerance=tolerance, project=project)
    else:
        diag = validate_plt_standard_34(file_path, header_row_idx=header_row_idx, tolerance=tolerance, project=project, column_config=column_config)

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
            json.dump(output_json, f, ensure_ascii=False, indent=2, default=json_dump_default)
        os.replace(tmp_path, output_json_path)

    print(
        f"[QAQC PLT] Formato: {formato_tipo} | Validacion en {elapsed_sec:.2f}s | "
        f"Alertas: {num_alertas} | Advertencias: {num_advertencias} | Vacios: {num_vacios}"
    )

    return output_json
