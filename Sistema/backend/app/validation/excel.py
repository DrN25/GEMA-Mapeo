from .evaluators.boundary import excel_required_plan, validate_excel_required, excel_parent_missing, excel_parent_issue
from .definitions.required_policy import EXCEL_STRUCTURAL_COLUMNS as _STRUCTURAL_MANDATORY_COLS
from .workbook_state import WorkbookRuleState
from .evaluators.workbook import validate_code_uniqueness, validate_coordinate_uniqueness, validate_parent_dip
from .evaluators.cell_geometry import prepare_excel_cell, validate_excel_cell
import os
import sys
import json
import math
import time
from datetime import datetime
from collections import defaultdict
import openpyxl
import pandas as pd
import numpy as np

from app.core.catalogs import (
    NORM_GROUP_MAP, MANDATORY_COLS_COUNT,
    CONDICION_AGUA_CATALOG, RESISTENCIA_RATING_CATALOG, CONTROL_ESTRUCTURAL_CATALOG,
    EFECTOS_VOLADURA_CATALOG, RQD_RATINGS_CATALOG, ESPACIAMIENTO_R89_CATALOG,
    ESPACIAMIENTO_R76_CATALOG, TIPO_ESTRUCTURA_CATALOG, TIPO_RELLENO_CATALOG,
    RUGOSIDAD_CATALOG, FORMA_ESTRUCTURA_CATALOG, ALTERACION_CATALOG,
    LITHOLOGY_CLASSIFICATION, RESISTENCIA_DISPLAY_CATALOG, RQD_DISPLAY_CATALOG,
    get_project_geology_config, GROUP_COMPATIBILITY
)
from app.core.excel_styles import dedup_pandas_headers
from app.core.rules import RULES_REGISTRY, CATEGORIES_REGISTRY, GEOMECHANICAL_THRESHOLDS
from app.validation.registry import get_rule_severity
from app.utils.interpolation import rating_continuo_rqd, rating_continuo_r1

class AuditCancelledError(Exception):
    """Se lanza cuando el usuario cancela una auditoría en curso (flag de cancelación presente)."""

# --- Constantes pre-computadas a nivel de módulo para máximo rendimiento ---
_MAPEO_ESTRUCTURAL_COLS = {
    "Dist.Celda", "Altura", "DIP", "AZ_HOLE", "DIP_TALUD", "DIP DIR_TALUD", "INTEMPERISMO",
    "CONDICION DE AGUA  '76.", "CONDICION DE AGUA VALOR  '76", "DUREZA  '76",
    "RESISTENCIA ESTIMADA VALOR  '76", "GSI VISUAL  '76", "CONTROL ESTRUCTURAL  '76",
    "EFECTOS DE VOLADURA  '76", "RQD - VALOR  '76", "RQD  '76",
    "FRECUENCIA DE FRACTURAMIENTO x m.  '76", "TAMAÑO DE BLOQUES  x m3  '76",
    "ESPACIAMIENTO PROMEDIO   '76", "ESPACIAMIENTO - VALOR    '76",
    "CONDICIÓN DE DISCONTINUIDAD - VALOR     '76", "RMR '76", "( UCS )  (Mpa)", "is50 (Mpa)",
    "CONDICION DE AGUA  '89", "CONDICION DE AGUA VALOR '89", "DUREZA '89",
    "RESISTENCIA ESTIMADA VALOR '89", "GSI VISUAL '89", "CONTROL ESTRUCTURAL '89",
    "EFECTOS DE VOLADURA '89", "RQD - VALOR '89", "RQD '89",
    "FRECUENCIA DE FRACTURAMIENTO x m. '89", "TAMAÑO DE BLOQUES  x m3 '89",
    "ESPACIAMIENTO PROMEDIO '89", "ESPACIAMIENTO - VALOR '89",
    "CONDICIÓN DE DISCONTINUIDAD - VALOR '89", "RMR '89", "FECHA", "COMENTARIO GEOTECNICO",
    "Nivel", "Lito 1", "Lito 2", "Lito 3", "Unidad Litologica"
}

def _norm_col(c: str) -> str:
    return "".join(c.upper().split()).replace(".", "").replace("'", "").replace('"', "").replace("(", "").replace(")", "").replace("-", "").replace("_", "")

_MAPEO_ESTRUCTURAL_NORM = frozenset(_norm_col(x) for x in _MAPEO_ESTRUCTURAL_COLS)

def _clean_rename_col_list(raw_cols):
    cols = []
    cota_seen, celda_seen = 0, 0
    dip_seen = 0
    for col in raw_cols:
        col_str = str(col).strip()
        if '.' in col_str:
            parts = col_str.split('.')
            base_name = ".".join(parts[:-1]).strip()
            if parts[-1].isdigit():
                if base_name == 'DIP':
                    cols.append('DIP_ESTRUC')
                    continue
                elif base_name in ['CELDA', 'COTA']:
                    col_str = base_name
        if col_str == 'COTA':
            if cota_seen == 0:
                cols.append('COTA_FROM')
                cota_seen += 1
            else:
                cols.append('COTA_TO')
        elif col_str == 'CELDA':
            if celda_seen == 0:
                cols.append('CELDA_PADRE')
                celda_seen += 1
            else:
                cols.append('CELDA_DUPLICADA_IGNORE')
        elif col_str == 'DIP':
            if dip_seen == 0:
                cols.append('DIP')
                dip_seen += 1
            else:
                cols.append('DIP_ESTRUC')
        else:
            cols.append(col_str)
    return cols


def clean_and_rename_columns(df):
    df.columns = _clean_rename_col_list(df.columns)
    return df

# Compatibility exports: a single implementation shared with interactive validation.
from app.validation.predicates import (
    get_row_val,
    sanitize_value,
    is_within_tolerance,
    match_lito_column,
    normalize_geological_group,
    validate_geotechnical_header,
    validate_geomechanical_properties,
    validate_structural_row,
    validate_lithology_correlation
)

def format_raw_value_for_report(raw_val):
    if raw_val is None or pd.isna(raw_val):
        return None
        
    # Si es float o numpy float, redondear a 2 decimales
    if isinstance(raw_val, (float, np.floating)):
        if math.isnan(raw_val):
            return None
        if raw_val.is_integer():
            return int(raw_val)
        return round(float(raw_val), 2)
        
    # Si es int o numpy int, mantener
    if isinstance(raw_val, (int, np.integer)):
        return int(raw_val)
        
    if isinstance(raw_val, str):
        val_str = raw_val.strip()
        if val_str == '':
            return None
        # Verificar si es numérico decimal o entero
        try:
            f_val = float(val_str)
            if f_val.is_integer():
                return int(f_val)
            return round(f_val, 2)
        except ValueError:
            return val_str
            
    return str(raw_val)

_PANDAS_NA_STRINGS_EXC = frozenset({
    "", "#N/A", "#N/A N/A", "#NA", "-1.#IND", "-1.#QNAN",
    "-NaN", "-nan", "1.#IND", "1.#QNAN", "<NA>", "N/A",
    "NA", "NULL", "NaN", "None", "n/a", "nan", "null",
    "#NULL!", "#DIV/0!", "#VALUE!", "#REF!", "#NAME?", "#NUM!",
})

_NEGATIVE_ONE_VALUES = frozenset({-1, -1.0, '-1', '-1.0'})

_PROPAGATE_COLS = (
    'ESTE_FROM', 'NORTE_FROM', 'COTA_FROM', 'ESTE_TO', 'NORTE_TO', 'COTA_TO',
    'Dist.Celda', 'Altura', 'DIP', 'AZ_HOLE', 'DIP_TALUD', 'DIP_DIR_TALUD',
    'INTEMPERISMO', "CONDICION DE AGUA  '76.", "CONDICION DE AGUA VALOR  '76",
    "DUREZA  '76", "RESISTENCIA ESTIMADA VALOR  '76", "GSI VISUAL  '76",
    "CONTROL ESTRUCTURAL  '76", "EFECTOS DE VOLADURA  '76", "RQD - VALOR  '76",
    "RQD  '76", "FRECUENCIA DE FRACTURAMIENTO x m.  '76", "TAMAÑO DE BLOQUES  x m3  '76",
    "ESPACIAMIENTO PROMEDIO   '76", "ESPACIAMIENTO - VALOR    '76",
    "CONDICIÓN DE DISCONTINUIDAD - VALOR     '76", "RMR '76", "( UCS )  (Mpa)",
    "is50 (Mpa)", "CONDICION DE AGUA  '89", "CONDICION DE AGUA VALOR '89",
    "DUREZA '89", "RESISTENCIA ESTIMADA VALOR '89", "GSI VISUAL '89",
    "CONTROL ESTRUCTURAL '89", "EFECTOS DE VOLADURA '89", "RQD - VALOR '89",
    "RQD '89", "FRECUENCIA DE FRACTURAMIENTO x m. '89", "TAMAÑO DE BLOQUES  x m3 '89",
    "ESPACIAMIENTO PROMEDIO '89", "ESPACIAMIENTO - VALOR '89",
    "CONDICIÓN DE DISCONTINUIDAD - VALOR '89", "RMR '89", "FECHA",
    'GEOTECNICO', 'Nivel', 'Lito 1', 'Lito 2', 'Lito 3', 'Unidad Litologica', 'sector_geotecnico', 'sector_geotecnicos'
)



def _clean_col_name(s) -> str:
    return "".join(str(s).split()).replace(".", "").replace("(", "").replace(")", "").replace("_", "").replace("-", "").upper()


_STRUCTURAL_MANDATORY_CLEAN = frozenset(_clean_col_name(c) for c in _STRUCTURAL_MANDATORY_COLS)


def _norm_excel_cell(v):
    if v is None:
        return None
    if isinstance(v, float) and math.isnan(v):
        return None
    if isinstance(v, str) and v in _PANDAS_NA_STRINGS_EXC:
        return None
    return v


def _is_raw_row_blank(raw_row) -> bool:
    for v in raw_row:
        if v is None:
            continue
        if isinstance(v, float) and math.isnan(v):
            continue
        if isinstance(v, str) and (v in _PANDAS_NA_STRINGS_EXC or v.strip() == ""):
            continue
        return False
    return True


class _ExcelRow(dict):
    __slots__ = ("_norm_lookup",)


def validate_bulk_excel(file_path, output_json_path, cancel_flag_path: str = None, project: str = "ferrobamba"):
    from app.validation.service import evaluate_excel_extensions, ruleset_version
    from app.validation.adapters import resolve_excel_keys

    t_start = time.time()
    print(f"    [*] [QA/QC] Iniciando lectura de archivo (streaming optimizado): {os.path.basename(file_path)}")

    wb = None
    try:
        try:
            wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
            sheet_names = wb.sheetnames

            # Validar si el archivo es un reporte del sistema ya procesado
            is_report = any("DASHBOARD" in s.upper() or "ERRORES" in s.upper() or "INCIDENCIAS" in s.upper() for s in sheet_names)
            if is_report:
                raise ValueError("El archivo cargado es un reporte de revisión generado por el sistema. Por favor, cargue la base de datos geomecánica original con sus celdas de mapeo.")

            ws = wb[sheet_names[0]]
            row_iter = ws.iter_rows(values_only=True)

            try:
                raw_headers = next(row_iter)
            except StopIteration:
                raise ValueError("El archivo Excel está vacío.")

            clean_headers = _clean_rename_col_list(dedup_pandas_headers(raw_headers))
            print(f"    [+] [QA/QC] Encabezados cargados en streaming. Columnas detectadas: {len(clean_headers)}")
        except ValueError as ve:
            raise ve
        except Exception as e:
            print(f"    [-] [QA/QC] Error crítico al leer el archivo Excel: {e}")
            raise ValueError(f"No se pudo leer el archivo Excel. Verifique que no esté corrupto. Detalle: {str(e)}")

        print(f"    [*] [QA/QC] Columnas depuradas. Aplicando propagación de estación y validación QA/QC en streaming...")

        active_cols = [
            (ci, col_name)
            for ci, col_name in enumerate(clean_headers)
            if not str(col_name).startswith('Unnamed:')
        ]
        has_celda_padre = any(col_name == 'CELDA_PADRE' for _, col_name in active_cols)

        df_col_map = {_clean_col_name(c): c for _, c in active_cols}
        sheet_norm_map = {}
        for _, col_name in active_cols:
            sheet_norm_map.setdefault(_clean_col_name(col_name), col_name)
        excel_header_keys, excel_joint_keys = resolve_excel_keys(clean_headers)
        resolved_propagate_cols = []
        for p_col in _PROPAGATE_COLS:
            norm_p = _clean_col_name(p_col)
            if norm_p in df_col_map:
                resolved_propagate_cols.append(df_col_map[norm_p])

        resolved_propagate_no_dip_cols = [
            col for col in resolved_propagate_cols
            if _clean_col_name(col) not in ('DIP', 'DIPTALUD')
        ]

        check_cols = excel_required_plan(clean_headers)

        incidencias, resumen_celdas = [], {}
        total_vacios, total_advertencias, total_alertas, total_ok = 0, 0, 0, 0
        filas_por_campana, filas_por_geotecnico = {}, {}
        vacios_por_campana, vacios_por_geotecnico = {}, {}

        seen_parents = set()
        daughter_counters = {}
        parent_properties = {}
        parent_coords_map = {}
        workbook_rule_state = WorkbookRuleState()
        active_celda_padre = None
        active_block_key = None
        last_celda_padre = None
        idx = 0
        pending_blank_rows = 0

        def _process_row(raw_row):
            nonlocal total_vacios, total_advertencias, total_alertas, total_ok
            nonlocal active_celda_padre, active_block_key, last_celda_padre, idx

            # Cancelación cooperativa: revisar el flag cada 2000 filas para abortar rápido
            if cancel_flag_path and idx % 2000 == 0 and os.path.exists(cancel_flag_path):
                raise AuditCancelledError(f"Revisión cancelada por el usuario en la fila {idx + 2}.")

            fila_excel = idx + 2
            n_raw = len(raw_row)
            row_dict = _ExcelRow(
                (col_name, (_norm_excel_cell(raw_row[ci]) if ci < n_raw else None))
                for ci, col_name in active_cols
            )
            row_dict._norm_lookup = sheet_norm_map

            # 1. Solo propagar CELDA_PADRE para poder asociar las celdas hijas a su estación
            if has_celda_padre:
                celda_raw = row_dict.get('CELDA_PADRE')
                if celda_raw in _NEGATIVE_ONE_VALUES:
                    celda_raw = None
                if celda_raw is not None and str(celda_raw).strip() != "":
                    last_celda_padre = celda_raw
                else:
                    row_dict['CELDA_PADRE'] = last_celda_padre

            # Sanitizar valores sentinelas de Excel sin propagar con ffill
            for col_name in resolved_propagate_no_dip_cols:
                if row_dict.get(col_name) in _NEGATIVE_ONE_VALUES:
                    row_dict[col_name] = None

            celda_padre = sanitize_value(get_row_val(row_dict, 'CELDA_PADRE'), str)
            if excel_parent_missing(celda_padre):
                issue = excel_parent_issue(fila_excel)
                if issue is not None:
                    incidencias.append(issue)
                    if issue['tipo_incidencia'] == 'ALERTA':
                        total_alertas += 1
                    elif issue['tipo_incidencia'] == 'ADVERTENCIA':
                        total_advertencias += 1
                    elif issue['tipo_incidencia'] == 'VACIO':
                        total_vacios += 1
                idx += 1
                return

            camp = sanitize_value(get_row_val(row_dict, 'Campaña'), int)
            geo = sanitize_value(get_row_val(row_dict, 'GEOTECNICO'), str)
            sector = sanitize_value(
                get_row_val(row_dict, 'sector_geotecnicos') or
                get_row_val(row_dict, 'sector_geotecnico') or
                get_row_val(row_dict, 'sector') or
                get_row_val(row_dict, 'Sector Geotecnico') or
                get_row_val(row_dict, 'Sector Geotecnicos'),
                str
            ) or "N/A"
            dist_celda = sanitize_value(get_row_val(row_dict, 'Dist.Celda'), float)

            # Detectar inicio de bloque / nueva fila padre
            # Regla 1: El nombre de celda (CELDA1) cambió → nueva estación
            # Regla 2: Celda duplicada explícita en CELDA2 con mismo nombre → bloque repetido
            # Regla 3: Mismo nombre de celda PERO distinta campaña → misma estación, año diferente
            celda_dup = get_row_val(row_dict, 'CELDA_DUPLICADA_IGNORE')
            is_new_parent_row = False

            if celda_padre != active_celda_padre:
                # El nombre de celda cambió — nueva estación
                is_new_parent_row = True
            elif celda_dup is not None and str(celda_dup).strip().upper() == celda_padre.upper():
                # CELDA2 tiene el mismo nombre que CELDA1 → bloque repetido explícito
                is_new_parent_row = True
            elif camp is not None and active_block_key is not None:
                # Mismo nombre de celda — verificar si la CAMPAÑA cambió respecto al bloque activo
                active_camp = parent_properties.get(active_block_key, {}).get("camp")
                if active_camp is not None and str(camp) != str(active_camp):
                    is_new_parent_row = True

            if is_new_parent_row:
                active_celda_padre = celda_padre
                active_block_key = f"{celda_padre}_row_{fila_excel}"

            is_parent_row = False
            if active_block_key not in seen_parents:
                seen_parents.add(active_block_key)
                is_parent_row = True
                daughter_counters[active_block_key] = 1
                parent_properties[active_block_key] = {
                    "camp": camp,
                    "geo": geo,
                    "sector": sector,
                    "dist_celda": dist_celda,
                    "dip_talud": sanitize_value(get_row_val(row_dict, 'DIP_TALUD'), float, allow_negative=True)
                }
            else:
                daughter_counters[active_block_key] += 1

            props = parent_properties.get(active_block_key, {})
            resolved_camp = props.get("camp") or camp
            resolved_geo = props.get("geo") or geo
            resolved_sector = props.get("sector") or sector
            resolved_dist_celda = props.get("dist_celda") or dist_celda

            if resolved_camp:
                filas_por_campana[str(resolved_camp)] = filas_por_campana.get(str(resolved_camp), 0) + 1
            if resolved_geo:
                filas_por_geotecnico[resolved_geo] = filas_por_geotecnico.get(resolved_geo, 0) + 1

            if celda_padre not in resumen_celdas:
                resumen_celdas[celda_padre] = {
                    "total_hijas": 0,
                    "vacios": 0,
                    "advertencias": 0,
                    "alertas": 0,
                    "estado_celda": "OK",
                    "dist_celda": resolved_dist_celda if resolved_dist_celda is not None else 0.0,
                    "campania": str(resolved_camp) if resolved_camp else "N/A"
                }
            else:
                if resolved_camp and (resumen_celdas[celda_padre]["campania"] == "N/A" or is_new_parent_row):
                    resumen_celdas[celda_padre]["campania"] = str(resolved_camp)

            celda_hija = f"{celda_padre}-{daughter_counters[active_block_key]}"
            resumen_celdas[celda_padre]["total_hijas"] += 1
            row_has_errors = False

            def registrar_error(col, val, rule_code, **msg_kwargs):
                nonlocal row_has_errors, total_vacios, total_advertencias, total_alertas
                rule = RULES_REGISTRY.get(rule_code)
                if not rule:
                    raise ValueError(f"Código de regla desconocido: {rule_code}")
                if not rule.enabled or 'backend' not in rule.scope or 'excel_review' not in rule.operations:
                    return
                tipo = get_rule_severity(rule)
                msg_admin = rule.format_message(es_admin=True, **msg_kwargs)
                msg_no_admin = rule.format_message(es_admin=False, **msg_kwargs)
                try:
                    rec_text = rule.recommendation_template.format(**msg_kwargs) if rule.recommendation_template else ""
                except Exception:
                    rec_text = rule.recommendation_template

                # Clasificación de Tipo de Mapeo — usando constantes pre-computadas a nivel de módulo
                col_clean = str(col).strip()
                is_estructural_specific = (col_clean == "DIP_ESTRUC") or (col_clean == "DIP" and rule_code.startswith("ERR_DIP_ESTRUC"))
                if is_estructural_specific:
                    tipo_mapeo = "Mapeo de Estructuras"
                else:
                    tipo_mapeo = "Mapeo de Celdas" if _norm_col(col_clean) in _MAPEO_ESTRUCTURAL_NORM else "Mapeo de Estructuras"

                # Obtener el valor real e íntegro de la celda de la planilla original
                actual_col = col
                if col == "DIP" and rule_code.startswith("ERR_DIP_ESTRUC") and "DIP_ESTRUC" in row_dict:
                    actual_col = "DIP_ESTRUC"
                    raw_excel_val = get_row_val(row_dict, actual_col)
                    formatted_val = format_raw_value_for_report(raw_excel_val)
                elif col == "x, y, z":
                    vx = get_row_val(row_dict, "x") or get_row_val(row_dict, "X")
                    vy = get_row_val(row_dict, "y") or get_row_val(row_dict, "Y")
                    vz = get_row_val(row_dict, "z") or get_row_val(row_dict, "Z")
                    formatted_val = f"({format_raw_value_for_report(vx)}, {format_raw_value_for_report(vy)}, {format_raw_value_for_report(vz)})"
                else:
                    raw_excel_val = get_row_val(row_dict, actual_col)
                    formatted_val = format_raw_value_for_report(raw_excel_val)

                incidencias.append({
                    "fila_excel": fila_excel, "celda_padre": celda_padre, "celda_hija": celda_hija,
                    "columna": col, "valor_actual": formatted_val,
                    "rule_code": rule_code,
                    "tipo_incidencia": tipo,
                    "mensaje": msg_admin,
                    "mensaje_no_admin": msg_no_admin,
                    "recomendacion": rec_text,
                    "campania": str(resolved_camp) if resolved_camp else "N/A",
                    "geotecnico": resolved_geo if resolved_geo else "N/A",
                    "sector_geotecnico": resolved_sector,
                    "tipo_mapeo": tipo_mapeo
                })
                if tipo == "VACIO":
                    total_vacios += 1
                    resumen_celdas[celda_padre]["vacios"] += 1
                    if resolved_camp: vacios_por_campana[str(resolved_camp)] = vacios_por_campana.get(str(resolved_camp), 0) + 1
                    if resolved_geo: vacios_por_geotecnico[resolved_geo] = vacios_por_geotecnico.get(resolved_geo, 0) + 1
                elif tipo == "ADVERTENCIA":
                    total_advertencias += 1
                    resumen_celdas[celda_padre]["advertencias"] += 1
                elif tipo == "ALERTA":
                    total_alertas += 1
                    resumen_celdas[celda_padre]["alertas"] += 1
                    row_has_errors = True

            # 1. Validar campos obligatorios vacíos (RELLENO 2 es OPCIONAL)
            raw_tipo = (
                get_row_val(row_dict, 'TIPO') or
                get_row_val(row_dict, 'TIPO DE ESTRUCT') or
                get_row_val(row_dict, 'TIPO DE ESTRUCTURA')
            )
            is_tipo_sin_registro = str(raw_tipo).strip() in ['-1', '-1.0'] if raw_tipo is not None else False

            # Comprobación de unicidad de código de celda
            if is_parent_row:
                validate_code_uniqueness(workbook_rule_state, celda_padre, fila_excel, registrar_error)

            validate_excel_required(row_dict, check_cols, is_parent_row, is_tipo_sin_registro, registrar_error)

            # 2. Desglose de validaciones estructuradas
            debe_validar_global = is_parent_row
            if not is_parent_row:
                # Verificamos si hay alguna columna de cabecera o geomecánica que tenga un valor explícito en esta fila secundaria
                for col in resolved_propagate_cols:
                    if sanitize_value(row_dict.get(col), str) is not None:
                        debe_validar_global = True
                        break

            if debe_validar_global:
                # Explicit Excel preparation, including legacy aliases and origin eligibility.
                cell_geometry_context = prepare_excel_cell(row_dict, resolved_dist_celda)
                ef, nf, cf, et, nt, ct = cell_geometry_context['coords']
                coords_valid = cell_geometry_context['coords_valid']
                largo_calc = cell_geometry_context['length']

                # Guardar coordenadas de la celda padre para las estructuras hijas
                if is_parent_row:
                    parent_coords_map[active_block_key] = (ef, nf, cf, et, nt, ct)

                    validate_excel_cell('GEOM_ERR_COORD_FUERA_DE_PROYECTO', cell_geometry_context, registrar_error)
                    validate_excel_cell('GEOM_ERR_SEGMENTO_DEGENERADO', cell_geometry_context, registrar_error)

                    if coords_valid:
                        validate_coordinate_uniqueness(workbook_rule_state, celda_padre, fila_excel,
                                                       cell_geometry_context['coords'], registrar_error)

                    validate_excel_cell('ERR_DISTANCIA_CELDA_DISCREPANCIA_COORD', cell_geometry_context, registrar_error)
                    validate_excel_cell('GEOM_WRN_COTA_VS_NIVEL', cell_geometry_context, registrar_error)

                if not is_parent_row:
                    validate_parent_dip(row_dict, props.get('dip_talud'), registrar_error)

                validate_geotechnical_header(row_dict, registrar_error)
                validate_geomechanical_properties(row_dict, registrar_error, resolved_camp)
                validate_lithology_correlation(row_dict, registrar_error, project=project)

            curr_coords = parent_coords_map.get(active_block_key)
            validate_structural_row(row_dict, resolved_dist_celda, registrar_error, parent_coords=curr_coords)

            evaluate_excel_extensions(
                row_dict,
                resolved_dist_celda,
                registrar_error,
                campaign_year=resolved_camp,
                is_parent=is_parent_row,
                header_keys=excel_header_keys,
                joint_keys=excel_joint_keys,
            )
            if not row_has_errors:
                total_ok += 1
            idx += 1

        for raw_row in row_iter:
            if _is_raw_row_blank(raw_row):
                pending_blank_rows += 1
                continue
            if pending_blank_rows:
                for _ in range(pending_blank_rows):
                    _process_row(())
                pending_blank_rows = 0
            _process_row(raw_row)
    finally:
        if wb is not None:
            wb.close()

    total_filas = idx
    total_celdas_ok = sum(1 for c, data in resumen_celdas.items() if data["alertas"] == 0 and data["vacios"] == 0)
    for c, data in resumen_celdas.items():
        if data["alertas"] > 0: data["estado_celda"] = "ALERTA"
        elif data["vacios"] > 0 or data["advertencias"] > 0: data["estado_celda"] = "ADVERTENCIA"
        else: data["estado_celda"] = "OK"

    output_json = {
        "ruleset_version": ruleset_version(),
        "proyecto": project,
        "total_filas_procesadas": total_filas,
        "total_celdas_evaluadas": total_filas * MANDATORY_COLS_COUNT,
        "metricas_globales": {
            "total_celdas_padre": len(resumen_celdas), "total_celdas_hija_procesadas": total_filas,
            "total_ok": total_ok, "total_vacios": total_vacios, "total_advertencias": total_advertencias,
            "total_alertas": total_alertas, "total_celdas_ok": total_celdas_ok
        },
        "distribucion_filas_campana": filas_por_campana, "distribucion_geotecnico": filas_por_geotecnico,
        "consolidado_tabla": {}
    }

    output_json["incidencias"] = incidencias
    output_json["resumen_por_celda_padre"] = resumen_celdas

    tmp_path = output_json_path + ".tmp"
    with open(tmp_path, 'w', encoding='utf-8') as f:
        json.dump(output_json, f, ensure_ascii=False)

    os.replace(tmp_path, output_json_path)

    elapsed = time.time() - t_start
    print(f"    [+] [QA/QC] Validación geomecánica en streaming finalizada en {elapsed:.2f}s. Alertas: {total_alertas} | Vacíos: {total_vacios} | Advertencias: {total_advertencias}")
    return output_json
