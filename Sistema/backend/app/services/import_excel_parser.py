"""
app/services/import_excel_parser.py
Parser puro de importación Excel (Formatos A y B) sin dependencias de BD.
Apto para ejecutarse dentro de ProcessPoolExecutor sin abrir conexiones SQL Server.
"""
import gc
import math
from datetime import datetime
from typing import Any, Dict, List, Optional

import openpyxl
import pandas as pd
from fastapi import HTTPException

from app.core.catalogs import infer_lithology_from_lito3
from app.core.excel_styles import dedup_pandas_headers
from app.parsers.excel_a import detect_format, normalize_station_to_celda, parse_excel_a
from app.utils.validator import get_row_val, sanitize_value


def clean_num(val):
    if val is None or pd.isna(val):
        return None
    try:
        f = float(val)
        if f in (-1.0, -1):
            return None
        return f
    except (ValueError, TypeError):
        return None


def clean_str(val):
    if val is None or pd.isna(val):
        return None
    s = str(val).strip()
    if s in ("", "-1", "-1.0", "None", "nan", "NaN"):
        return None
    return s


def get_row_val_robust(row_dict: dict, possible_names):
    if isinstance(possible_names, str):
        possible_names = [possible_names]
        
    cleaned_row = {}
    for k, v in row_dict.items():
        k_str = str(k).strip().upper()
        k_clean = " ".join(k_str.replace("'", "").replace('"', '').split())
        cleaned_row[k_clean] = v
        
    for name in possible_names:
        name_str = str(name).strip().upper()
        name_clean = " ".join(name_str.replace("'", "").replace('"', '').split())
        if name_clean in cleaned_row:
            val = cleaned_row[name_clean]
            if pd.notna(val) and val not in (-1, -1.0, "-1", "-1.0", "NAN", "None"):
                return val
            
    for name in possible_names:
        val = get_row_val(row_dict, name)
        if val is not None and val not in (-1, -1.0, "-1", "-1.0"):
            return val
            
    return None




STANDARD_FIELD_MAPPINGS = {    "codigo_celda": ["CELDA", "CELDA_PADRE", "CODIGOCELDA", "CELDA.1"],
    "este_from": ["ESTE_FROM", "ESTE_INI", "ESTE"],
    "norte_from": ["NORTE_FROM", "NORTE_INI", "NORTE"],
    "cota_from": ["COTA", "COTA_FROM", "COTA_INI", "ELEVACION"],
    "este_to": ["ESTE_TO", "ESTE_FIN"],
    "norte_to": ["NORTE_TO", "NORTE_FIN"],
    "cota_to": ["COTA.1", "COTA_TO", "COTA_FIN"],
    "distancia_celda": ["Dist.Celda", "DISTANCIA_CELDA", "LARGO"],
    "altura": ["Altura", "ALTURA"],
    "dip": ["DIP"],
    "azimut_hole": ["AZ_HOLE", "AZIMUT_HOLE"],
    "dip_talud": ["DIP_TALUD"],
    "dip_dir_talud": ["DIP DIR_TALUD", "DIPDIR_TALUD"],
    "intemperismo": ["INTEMPERISMO"],
    "mapeador": ["GEOTECNICO", "Mapeador", "GEOLOGO"],
    "nivel": ["Nivel", "NIVEL"],
    "lito_1": ["Lito 1", "LITO1"],
    "lito_2": ["Lito 2", "LITO2"],
    "lito_3": ["Lito 3", "LITO3"],
    "unidad_litologica": ["Unidad Litologica", "UNIDAD_LITO"],
    "sector": ["Sector Geotecnicos", "Sector", "SECTOR_GEOTECNICO"],
    "fecha": ["FECHA", "FechaMapeo"],
    "comentarios": ["COMENTARIO", "Comentarios"],

    # Campos Estructura
    "struct_dist": ["Dist. de estr.", "DISTANCIA_ESTRUCTURA"],
    "struct_tipo": ["TIPO", "TIPO_ESTRUCTURA"],
    "struct_dip": ["DIP.1", "DIP_ESTR", "DIP"],
    "struct_dipdir": ["DIP DIR", "DIPDIR"],
    "struct_abertura": ["ABERTURA mm.", "ABERTURA"],
    "struct_espesor": ["ESPESOR mm.", "ESPESOR"],
    "struct_continuidad": ["CONTINUIDAD m.", "CONTINUIDAD"],
    "struct_espaciamiento": ["ESPACIAMIENTO m.", "ESPACIAMIENTO"],
    "struct_n_estructuras": ["NUMERO DE ESTRUCTURAS"],
    "struct_extremos": ["NUMERO DE EXTREMOS VISIBLES"],
    "struct_relleno1": ["TIPO DE  RELLENO 1", "TIPO_RELLENO_1"],
    "struct_relleno2": ["TIPO DE  RELLENO 2", "TIPO_RELLENO_2"],
    "struct_jrc": ["JRC"],
    "struct_rugosidad": ["RUGOSIDAD DE ESTRUCTURAS", "RUGOSIDAD"],
    "struct_forma": ["FORMA DE ESTRUCTURA", "FORMA"],
    "struct_alteracion": ["ALTERACION"]
}


_PANDAS_NA_STRINGS_IMP = frozenset({
    "", "#N/A", "#N/A N/A", "#NA", "-1.#IND", "-1.#QNAN",
    "-NaN", "-nan", "1.#IND", "1.#QNAN", "<NA>", "N/A",
    "NA", "NULL", "NaN", "None", "n/a", "nan", "null",
    "#NULL!", "#DIV/0!", "#VALUE!", "#REF!", "#NAME?", "#NUM!",
})
_IMP_EMPTY_MARKERS = (-1, -1.0, "-1", "-1.0", "NAN", "None")


def _is_pd_na_imp(val) -> bool:
    if val is None:
        return True
    if isinstance(val, float) and math.isnan(val):
        return True
    if isinstance(val, str) and val in _PANDAS_NA_STRINGS_IMP:
        return True
    return False


def _parse_imp_numeric_str(s: str):
    """Replica el parseo numérico de cadenas de pandas TextParser."""
    if "_" in s:
        return None
    s_strip = s.strip()
    if not s_strip:
        return None
    try:
        return int(s_strip)
    except ValueError:
        pass
    try:
        fv = float(s_strip)
        if not math.isnan(fv):
            return fv
    except ValueError:
        pass
    return None


def _resolve_import_col_candidates(excel_cols: list, possible_names) -> tuple:
    if isinstance(possible_names, str):
        possible_names = [possible_names]

    cleaned_col_map = {}
    for idx, k in enumerate(excel_cols):
        k_clean = " ".join(str(k).strip().upper().replace("'", "").replace('"', "").split())
        cleaned_col_map[k_clean] = idx

    phase1 = []
    for name in possible_names:
        n_clean = " ".join(str(name).strip().upper().replace("'", "").replace('"', "").split())
        if n_clean in cleaned_col_map:
            phase1.append(cleaned_col_map[n_clean])

    def _clean_k(s):
        return "".join(str(s).split()).replace(".", "").replace("(", "").replace(")", "").replace("_", "").replace("-", "").upper()

    exact_idx_map = {}
    norm_idx_map = {}
    for idx, k in enumerate(excel_cols):
        if k not in exact_idx_map:
            exact_idx_map[k] = idx
        nk = _clean_k(k)
        if nk not in norm_idx_map:
            norm_idx_map[nk] = idx

    phase2 = []
    for name in possible_names:
        if name in exact_idx_map:
            phase2.append(exact_idx_map[name])
        else:
            tn = _clean_k(name)
            if tn in norm_idx_map:
                phase2.append(norm_idx_map[tn])

    return tuple(phase1), tuple(phase2)


def _lookup_imp_val(row_seq, cands: tuple):
    phase1, phase2 = cands
    for idx in phase1:
        val = row_seq[idx]
        if not _is_pd_na_imp(val) and val not in _IMP_EMPTY_MARKERS:
            return val
    for idx in phase2:
        val = row_seq[idx]
        if val is not None and not _is_pd_na_imp(val) and val not in (-1, -1.0, "-1", "-1.0"):
            return val
    return None




def _parse_excel_a(ws, hoja: str):
    """Procesa una hoja en formato A (estaciones) y devuelve la misma
    estructura de respuesta que el preview del formato B."""
    stations = parse_excel_a(ws)
    if not stations:
        raise HTTPException(
            status_code=400,
            detail=(
                "No se detectaron estaciones de mapeo en la hoja seleccionada. "
                "Verifique que la hoja contenga bloques de estación (TD1, TD2, ...) "
                "o intente con otra hoja del archivo."
            )
        )
    celdas_preview = []

    for station in stations:
        celda = normalize_station_to_celda(station, infer_lito=infer_lithology_from_lito3)
        if not celda.get("codigo"):
            continue
        celdas_preview.append(celda)

    if not celdas_preview:
        raise HTTPException(
            status_code=400,
            detail=(
                "La hoja seleccionada no contiene celdas de mapeo válidas. "
                "Verifique que el archivo tenga el formato de mapeo esperado "
                "o intente con otra hoja del libro."
            )
        )

    for celda in celdas_preview:
        celda["is_duplicate"] = False
        celda["existing_data"] = None
    all_existing_codes = []

    return {
        "status": "success",
        "formato_detectado": "a",
        "hoja": hoja,
        "total_celdas": len(celdas_preview),
        "total_duplicados": 0,
        "columns_detected": [],
        "mapping_detected": {},
        "existing_codes": all_existing_codes,
        "celdas": celdas_preview
    }




def parse_import_excel_payload(tmp_path: str, formato: str = "auto", hoja: Optional[str] = None) -> Dict[str, Any]:
    try:
        try:
            wb_ro = openpyxl.load_workbook(tmp_path, data_only=True, read_only=True)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"No se pudo leer el archivo Excel: {e}")

        try:
            sheet_names = wb_ro.sheetnames
            if hoja and hoja in sheet_names:
                ws_ro = wb_ro[hoja]
            else:
                ws_ro = wb_ro[sheet_names[0]]
                hoja = sheet_names[0]

            fmt = detect_format(ws_ro)
            if fmt == "unknown":
                raise HTTPException(
                    status_code=400,
                    detail=(
                        "El formato del archivo no es soportado o la hoja seleccionada no contiene datos de mapeo. "
                        "Verifique que esté usando una plantilla válida de mapeo geomecánico "
                        "e intente con otra hoja del libro."
                    )
                )

            if fmt == "a":
                wb_ro.close()
                wb_dom = openpyxl.load_workbook(tmp_path, data_only=True, read_only=False)
                try:
                    return _parse_excel_a(wb_dom[hoja], hoja)
                finally:
                    wb_dom.close()

            if formato == "estaciones":
                raise HTTPException(
                    status_code=400,
                    detail="El modo de importación seleccionado no está disponible. Por favor utilice el modo Automático."
                )

            # ---- Formato B: streaming con read_only=True en 2 pasadas (sin DOM ni DataFrames) ----
            # Pasada 1: determinar rango efectivo de columnas/filas y columnas float64 (con NaNs o floats)
            row_iter1 = ws_ro.iter_rows(values_only=True)
            raw_header = next(row_iter1, None)
            if not raw_header:
                raise HTTPException(
                    status_code=400,
                    detail="Formato no reconocido: No se encontró la columna obligatoria 'CELDA' o 'CELDA_PADRE' en el archivo Excel. Se detectaron las columnas: []. Verifique la plantilla."
                )

            last_hdr_col = -1
            for ci, v in enumerate(raw_header):
                if v is not None:
                    last_hdr_col = ci

            saw_int = []
            saw_float = []
            saw_other = []
            non_na_counts = []

            def _ensure_cap(n: int):
                if n > len(saw_int):
                    delta = n - len(saw_int)
                    saw_int.extend([False] * delta)
                    saw_float.extend([False] * delta)
                    saw_other.extend([False] * delta)
                    non_na_counts.extend([0] * delta)

            _ensure_cap(max(last_hdr_col + 1, 1))
            max_used_col = last_hdr_col
            last_non_empty_row = 1
            has_any_non_na_row = False

            for row_num, row in enumerate(row_iter1, start=2):
                r_len = len(row)
                last_non_none = -1
                for ci in range(r_len - 1, -1, -1):
                    if row[ci] is not None:
                        last_non_none = ci
                        break
                if last_non_none < 0:
                    continue

                if last_non_none > max_used_col:
                    max_used_col = last_non_none
                _ensure_cap(max_used_col + 1)

                row_has_non_na = False
                for ci in range(last_non_none + 1):
                    v = row[ci]
                    if _is_pd_na_imp(v):
                        continue
                    row_has_non_na = True
                    non_na_counts[ci] += 1
                    tv = type(v)
                    if tv is int:
                        saw_int[ci] = True
                    elif tv is float:
                        saw_float[ci] = True
                    elif tv is str:
                        parsed = _parse_imp_numeric_str(v)
                        if parsed is None:
                            saw_other[ci] = True
                        elif type(parsed) is int:
                            saw_int[ci] = True
                        else:
                            saw_float[ci] = True
                    else:
                        saw_other[ci] = True

                if row_has_non_na:
                    last_non_empty_row = row_num
                    has_any_non_na_row = True

            effective_ncols = max_used_col + 1 if max_used_col >= 0 else 0
            raw_hdr_slice = [raw_header[i] if i < len(raw_header) else None for i in range(effective_ncols)]
            excel_cols = [str(c) for c in dedup_pandas_headers(raw_hdr_slice)]

            # Encontrar la columna de Celda
            celda_col = None
            celda_col_idx = None
            for idx, c in enumerate(excel_cols):
                c_upper = c.strip().upper()
                if c_upper in ("CELDA", "CELDA_PADRE", "CODIGOCELDA", "CODIGO_CELDA", "CELDA.1", "CELDA_ORIGEN"):
                    celda_col = c
                    celda_col_idx = idx
                    break

            if not celda_col:
                cols_preview = ", ".join([f"'{c}'" for c in excel_cols[:6]])
                raise HTTPException(
                    status_code=400,
                    detail=f"Formato no reconocido: No se encontró la columna obligatoria 'CELDA' o 'CELDA_PADRE' en el archivo Excel. Se detectaron las columnas: [{cols_preview}]. Verifique la plantilla."
                )

            if not has_any_non_na_row:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        "La hoja seleccionada está vacía o no contiene datos de mapeo. "
                        "Verifique que esté usando una plantilla válida de mapeo geomecánico "
                        "o intente con otra hoja del libro."
                    )
                )

            total_data_rows = last_non_empty_row - 1
            is_numeric_col = [
                (not saw_other[ci]) and (saw_int[ci] or saw_float[ci])
                for ci in range(effective_ncols)
            ]
            coerce_to_float = [
                is_numeric_col[ci] and (saw_float[ci] or non_na_counts[ci] < total_data_rows)
                for ci in range(effective_ncols)
            ]

            def _coerce_imp_cell(v, ci: int):
                if is_numeric_col[ci]:
                    tv = type(v)
                    if tv is int:
                        return float(v) if coerce_to_float[ci] else v
                    if tv is float:
                        return v
                    if tv is str:
                        parsed = _parse_imp_numeric_str(v)
                        if parsed is not None:
                            return float(parsed) if coerce_to_float[ci] else parsed
                return v

            # Detectar mapeo de columnas encontradas
            detected_mapping = {}
            for sys_field, candidates in STANDARD_FIELD_MAPPINGS.items():
                found = None
                for col in excel_cols:
                    col_clean = " ".join(col.strip().upper().replace("'", "").replace('"', "").split())
                    for cand in candidates:
                        cand_clean = " ".join(cand.strip().upper().replace("'", "").replace('"', "").split())
                        if col_clean == cand_clean:
                            found = col
                            break
                    if found:
                        break
                detected_mapping[sys_field] = found or candidates[0]

            # Forward fill columnas de cabecera
            header_cols_set = {
                celda_col, "ESTE_FROM", "NORTE_FROM", "COTA", "ESTE_TO", "NORTE_TO", "COTA.1",
                "Dist.Celda", "Altura", "DIP", "AZ_HOLE", "DIP_TALUD", "DIP DIR_TALUD", "INTEMPERISMO",
                "CONDICION DE AGUA  '76.", "CONDICION DE AGUA VALOR  '76", "DUREZA  '76", "RESISTENCIA ESTIMADA VALOR  '76",
                "GSI VISUAL  '76", "CONTROL ESTRUCTURAL  '76", "EFECTOS DE VOLADURA  '76", "RQD - VALOR  '76", "RQD  '76",
                "FRECUENCIA DE FRACTURAMIENTO x m.  '76", "TAMAÑO DE BLOQUES  x m3  '76", "ESPACIAMIENTO PROMEDIO   '76",
                "ESPACIAMIENTO - VALOR    '76", "CONDICIÓN DE DISCONTINUIDAD - VALOR     '76", "RMR '76",
                "( UCS )  (Mpa)", "is50 (Mpa)", "CONDICION DE AGUA  '89", "CONDICION DE AGUA VALOR '89", "DUREZA '89",
                "RESISTENCIA ESTIMADA VALOR '89", "GSI VISUAL '89", "CONTROL ESTRUCTURAL '89", "EFECTOS DE VOLADURA '89",
                "RQD - VALOR '89", "RQD '89", "FRECUENCIA DE FRACTURAMIENTO x m. '89", "TAMAÑO DE BLOQUES  x m3 '89",
                "ESPACIAMIENTO PROMEDIO '89", "ESPACIAMIENTO - VALOR '89", "CONDICIÓN DE DISCONTINUIDAD - VALOR '89", "RMR '89",
                "FECHA", "COMENTARIO", "GEOTECNICO", "Nivel", "Lito 1", "Lito 2", "Lito 3", "Unidad Litologica",
                "Sector Geotecnicos", "Campaña", "Año", "Ano",
            }
            ffill_indices = [i for i, col in enumerate(excel_cols) if col in header_cols_set]
            ffill_state = {i: None for i in ffill_indices}

            # Precomputar índices de columnas una sola vez para cabecera y estructuras
            cands_este_from = _resolve_import_col_candidates(excel_cols, ["ESTE_FROM"])
            cands_norte_from = _resolve_import_col_candidates(excel_cols, ["NORTE_FROM"])
            cands_cota_from = _resolve_import_col_candidates(excel_cols, ["COTA"])
            cands_este_to = _resolve_import_col_candidates(excel_cols, ["ESTE_TO"])
            cands_norte_to = _resolve_import_col_candidates(excel_cols, ["NORTE_TO"])
            cands_cota_to = _resolve_import_col_candidates(excel_cols, ["COTA.1", "COTA_TO"])
            cands_altura = _resolve_import_col_candidates(excel_cols, ["Altura"])
            cands_largo = _resolve_import_col_candidates(excel_cols, ["Dist.Celda"])
            cands_lito1 = _resolve_import_col_candidates(excel_cols, ["Lito 1", "LITO1"])
            cands_lito2 = _resolve_import_col_candidates(excel_cols, ["Lito 2", "LITO2"])
            cands_lito3 = _resolve_import_col_candidates(excel_cols, ["Lito 3", "LITO3"])
            cands_unidad = _resolve_import_col_candidates(excel_cols, ["Unidad Litologica"])
            cands_mapeador = _resolve_import_col_candidates(excel_cols, ["GEOTECNICO"])
            cands_sector = _resolve_import_col_candidates(excel_cols, ["Sector Geotecnicos", "Sector"])
            cands_camp = _resolve_import_col_candidates(excel_cols, ["Campaña", "Año", "Ano", "Campania"])
            cands_fecha = _resolve_import_col_candidates(excel_cols, ["FECHA", "FechaMapeo"])
            cands_rmr76 = _resolve_import_col_candidates(excel_cols, ["RMR '76"])
            cands_rmr89 = _resolve_import_col_candidates(excel_cols, ["RMR '89"])
            cands_dip = _resolve_import_col_candidates(excel_cols, ["DIP"])
            cands_az = _resolve_import_col_candidates(excel_cols, ["AZ_HOLE", "AZIMUT", "AZIMUT_HOLE"])
            cands_dip_t = _resolve_import_col_candidates(excel_cols, ["DIP_TALUD", "DIPTALUD"])
            cands_dipdir_t = _resolve_import_col_candidates(excel_cols, ["DIP DIR_TALUD", "DIPDIR_TALUD", "DIPDIR"])
            cands_intem = _resolve_import_col_candidates(excel_cols, ["INTEMPERISMO", "ALTERACION"])
            cands_nivel = _resolve_import_col_candidates(excel_cols, ["Nivel", "NIVEL"])
            cands_coment = _resolve_import_col_candidates(excel_cols, ["COMENTARIO", "COMENTARIOS"])
            cands_ucs = _resolve_import_col_candidates(excel_cols, ["( UCS )  (Mpa)", "UCS", "UCS_MPA"])
            cands_is50 = _resolve_import_col_candidates(excel_cols, ["is50 (Mpa)", "IS50", "IS50_MPA"])
            cands_cw76 = _resolve_import_col_candidates(excel_cols, ["CONDICION DE AGUA  '76."])
            cands_cwv76 = _resolve_import_col_candidates(excel_cols, ["CONDICION DE AGUA VALOR  '76"])
            cands_dur76 = _resolve_import_col_candidates(excel_cols, ["DUREZA  '76"])
            cands_resv76 = _resolve_import_col_candidates(excel_cols, ["RESISTENCIA ESTIMADA VALOR  '76"])
            cands_gsi76 = _resolve_import_col_candidates(excel_cols, ["GSI VISUAL  '76"])
            cands_ce76 = _resolve_import_col_candidates(excel_cols, ["CONTROL ESTRUCTURAL  '76"])
            cands_ev76 = _resolve_import_col_candidates(excel_cols, ["EFECTOS DE VOLADURA  '76"])
            cands_rqdv76 = _resolve_import_col_candidates(excel_cols, ["RQD - VALOR  '76"])
            cands_rqd76 = _resolve_import_col_candidates(excel_cols, ["RQD  '76"])
            cands_ff76 = _resolve_import_col_candidates(excel_cols, ["FRECUENCIA DE FRACTURAMIENTO x m.  '76"])
            cands_tb76 = _resolve_import_col_candidates(excel_cols, ["TAMAÑO DE BLOQUES  x m3  '76"])
            cands_ep76 = _resolve_import_col_candidates(excel_cols, ["ESPACIAMIENTO PROMEDIO   '76"])
            cands_evl76 = _resolve_import_col_candidates(excel_cols, ["ESPACIAMIENTO - VALOR    '76"])
            cands_cdv76 = _resolve_import_col_candidates(excel_cols, ["CONDICIÓN DE DISCONTINUIDAD - VALOR     '76"])
            cands_cw89 = _resolve_import_col_candidates(excel_cols, ["CONDICION DE AGUA  '89"])
            cands_cwv89 = _resolve_import_col_candidates(excel_cols, ["CONDICION DE AGUA VALOR '89"])
            cands_dur89 = _resolve_import_col_candidates(excel_cols, ["DUREZA '89"])
            cands_resv89 = _resolve_import_col_candidates(excel_cols, ["RESISTENCIA ESTIMADA VALOR '89"])
            cands_gsi89 = _resolve_import_col_candidates(excel_cols, ["GSI VISUAL '89"])
            cands_ce89 = _resolve_import_col_candidates(excel_cols, ["CONTROL ESTRUCTURAL '89"])
            cands_ev89 = _resolve_import_col_candidates(excel_cols, ["EFECTOS DE VOLADURA '89"])
            cands_rqdv89 = _resolve_import_col_candidates(excel_cols, ["RQD - VALOR '89"])
            cands_rqd89 = _resolve_import_col_candidates(excel_cols, ["RQD '89"])
            cands_ff89 = _resolve_import_col_candidates(excel_cols, ["FRECUENCIA DE FRACTURAMIENTO x m. '89"])
            cands_tb89 = _resolve_import_col_candidates(excel_cols, ["TAMAÑO DE BLOQUES  x m3 '89"])
            cands_ep89 = _resolve_import_col_candidates(excel_cols, ["ESPACIAMIENTO PROMEDIO '89"])
            cands_evl89 = _resolve_import_col_candidates(excel_cols, ["ESPACIAMIENTO - VALOR '89"])
            cands_cdv89 = _resolve_import_col_candidates(excel_cols, ["CONDICIÓN DE DISCONTINUIDAD - VALOR '89"])

            st_dip = _resolve_import_col_candidates(excel_cols, ["DIP.1", "DIP_ESTR", "DIP"])
            st_dipdir = _resolve_import_col_candidates(excel_cols, ["DIP DIR", "DIPDIR"])
            st_tipo = _resolve_import_col_candidates(excel_cols, ["TIPO"])
            st_dist = _resolve_import_col_candidates(excel_cols, ["Dist. de estr."])
            st_aber = _resolve_import_col_candidates(excel_cols, ["ABERTURA mm."])
            st_esp = _resolve_import_col_candidates(excel_cols, ["ESPESOR mm."])
            st_cont = _resolve_import_col_candidates(excel_cols, ["CONTINUIDAD m."])
            st_espac = _resolve_import_col_candidates(excel_cols, ["ESPACIAMIENTO m."])
            st_nest = _resolve_import_col_candidates(excel_cols, ["NUMERO DE ESTRUCTURAS"])
            st_ext = _resolve_import_col_candidates(excel_cols, ["NUMERO DE EXTREMOS VISIBLES"])
            st_rel1 = _resolve_import_col_candidates(excel_cols, ["TIPO DE  RELLENO 1"])
            st_rel2 = _resolve_import_col_candidates(excel_cols, ["TIPO DE  RELLENO 2"])
            st_jrc = _resolve_import_col_candidates(excel_cols, ["JRC"])
            st_rug = _resolve_import_col_candidates(excel_cols, ["RUGOSIDAD DE ESTRUCTURAS"])
            st_frm = _resolve_import_col_candidates(excel_cols, ["FORMA DE ESTRUCTURA"])
            st_alt = _resolve_import_col_candidates(excel_cols, ["ALTERACION"])

            struct_needed_indices = sorted({
                idx
                for cands in (
                    st_dip, st_dipdir, st_tipo, st_dist, st_aber, st_esp,
                    st_cont, st_espac, st_nest, st_ext, st_rel1, st_rel2,
                    st_jrc, st_rug, st_frm, st_alt,
                )
                for group in cands
                for idx in group
            })
            # Map from column index within full row -> same index in compact row_vec (only allocated for used cols)
            groups_map: Dict[Any, Dict[str, Any]] = {}

            # Pasada 2: agrupar en streaming conservando solo 1 fila cabecera por celda + estructuras compactas
            row_iter2 = ws_ro.iter_rows(
                min_row=2, max_row=last_non_empty_row, max_col=effective_ncols, values_only=True
            )
            row_buf = [None] * effective_ncols
            for raw_row in row_iter2:
                r_len = len(raw_row)
                for ci in ffill_indices:
                    v = raw_row[ci] if ci < r_len else None
                    if not _is_pd_na_imp(v):
                        ffill_state[ci] = _coerce_imp_cell(v, ci)

                code_raw = ffill_state[celda_col_idx]
                if _is_pd_na_imp(code_raw):
                    continue
                code_celda = clean_str(code_raw)
                if not code_celda:
                    continue

                grp = groups_map.get(code_raw)
                if grp is None:
                    # Solo para la primera fila de la celda normalizamos todas sus columnas
                    full_hdr = [None] * effective_ncols
                    for ci in range(effective_ncols):
                        if ci in ffill_state:
                            full_hdr[ci] = ffill_state[ci]
                        else:
                            v = raw_row[ci] if ci < r_len else None
                            if _is_pd_na_imp(v):
                                full_hdr[ci] = None
                            else:
                                full_hdr[ci] = _coerce_imp_cell(v, ci)
                    grp = {
                        "code_celda": code_celda,
                        "header_vals": tuple(full_hdr),
                        "row_count": 0,
                        "estructuras": [],
                    }
                    groups_map[code_raw] = grp
                    row_seq = full_hdr
                else:
                    # En filas hijas únicamente leemos los ~16 campos de estructura + ffill DIP si aplica
                    for ci in struct_needed_indices:
                        if ci in ffill_state:
                            row_buf[ci] = ffill_state[ci]
                        else:
                            v = raw_row[ci] if ci < r_len else None
                            if _is_pd_na_imp(v):
                                row_buf[ci] = None
                            else:
                                row_buf[ci] = _coerce_imp_cell(v, ci)
                    row_seq = row_buf

                struct_idx = grp["row_count"]
                grp["row_count"] = struct_idx + 1

                dip_val = clean_num(_lookup_imp_val(row_seq, st_dip))
                dipdir_val = clean_num(_lookup_imp_val(row_seq, st_dipdir))
                if dip_val is None and dipdir_val is None:
                    continue

                num_est = struct_idx + 1
                grp["estructuras"].append({
                    "numero_estructura": num_est,
                    "familia_id": math.ceil(num_est / 3.0),
                    "tipo_estructura": clean_str(_lookup_imp_val(row_seq, st_tipo)) or "JN",
                    "dip": dip_val if dip_val is not None else 0.0,
                    "dip_dir": dipdir_val if dipdir_val is not None else 0.0,
                    "distancia_m": clean_num(_lookup_imp_val(row_seq, st_dist)),
                    "abertura_mm": clean_num(_lookup_imp_val(row_seq, st_aber)),
                    "espesor_mm": clean_num(_lookup_imp_val(row_seq, st_esp)),
                    "continuidad_m": clean_num(_lookup_imp_val(row_seq, st_cont)),
                    "espaciamiento_m": clean_num(_lookup_imp_val(row_seq, st_espac)),
                    "n_estructuras": sanitize_value(_lookup_imp_val(row_seq, st_nest), int),
                    "n_extremos_visibles": sanitize_value(_lookup_imp_val(row_seq, st_ext), int),
                    "relleno_1_codigo": clean_str(_lookup_imp_val(row_seq, st_rel1)),
                    "relleno_2_codigo": clean_str(_lookup_imp_val(row_seq, st_rel2)),
                    "jrc": clean_num(_lookup_imp_val(row_seq, st_jrc)),
                    "rugosidad_codigo": clean_str(_lookup_imp_val(row_seq, st_rug)),
                    "forma_estructura": clean_str(_lookup_imp_val(row_seq, st_frm)),
                    "alteracion_codigo": clean_str(_lookup_imp_val(row_seq, st_alt)),
                })
        finally:
            try:
                wb_ro.close()
            except Exception:
                pass
    finally:
        pass

    group_list = list(groups_map.values())
    groups_map.clear()
    gc.collect()

    celdas_preview = []

    for g in group_list:
        code_celda = g["code_celda"]
        header_vals = g["header_vals"]
        estructuras_preview = g["estructuras"]

        este_from_val = clean_num(_lookup_imp_val(header_vals, cands_este_from))
        este_from = este_from_val if este_from_val is not None else 0.0

        norte_from_val = clean_num(_lookup_imp_val(header_vals, cands_norte_from))
        norte_from = norte_from_val if norte_from_val is not None else 0.0

        cota_from_val = clean_num(_lookup_imp_val(header_vals, cands_cota_from))
        cota_from = cota_from_val if cota_from_val is not None else 0.0

        este_to_val = clean_num(_lookup_imp_val(header_vals, cands_este_to))
        este_to = este_to_val if este_to_val is not None else 0.0

        norte_to_val = clean_num(_lookup_imp_val(header_vals, cands_norte_to))
        norte_to = norte_to_val if norte_to_val is not None else 0.0

        cota_to_val = clean_num(_lookup_imp_val(header_vals, cands_cota_to))
        cota_to = cota_to_val if cota_to_val is not None else 0.0

        altura_val = clean_num(_lookup_imp_val(header_vals, cands_altura))
        altura = altura_val if altura_val is not None else 15.0

        largo_val = clean_num(_lookup_imp_val(header_vals, cands_largo))
        largo = largo_val if largo_val is not None else 15.0

        lito1 = clean_str(_lookup_imp_val(header_vals, cands_lito1)) or ""
        lito2 = clean_str(_lookup_imp_val(header_vals, cands_lito2)) or ""
        lito3 = clean_str(_lookup_imp_val(header_vals, cands_lito3)) or ""
        unidad = clean_str(_lookup_imp_val(header_vals, cands_unidad)) or ""
        mapeador = clean_str(_lookup_imp_val(header_vals, cands_mapeador)) or "SRK"
        sector = clean_str(_lookup_imp_val(header_vals, cands_sector)) or "NW1_B"

        campania_raw = _lookup_imp_val(header_vals, cands_camp)
        if not campania_raw:
            fecha_raw = _lookup_imp_val(header_vals, cands_fecha)
            campania_raw = str(fecha_raw)[:4] if fecha_raw else "2026"

        c_str = str(campania_raw).strip()
        if c_str.isdigit() or (len(c_str) == 4 and c_str.startswith("20")):
            campania_val = f"Campaña {c_str}"
        elif c_str.startswith("20") and len(c_str) >= 10:
            campania_val = f"Campaña {c_str[:4]}"
        elif not c_str.lower().startswith("campa"):
            campania_val = f"Campaña {c_str}"
        else:
            campania_val = c_str

        rmr_76_val = clean_num(_lookup_imp_val(header_vals, cands_rmr76))
        rmr_89_val = clean_num(_lookup_imp_val(header_vals, cands_rmr89))

        fecha_val = _lookup_imp_val(header_vals, cands_fecha)
        fecha_str = str(fecha_val)[:10] if fecha_val else datetime.now().strftime("%Y-%m-%d")

        is_duplicate = False
        existing_data = None

        excel_data = {
            "codigo": code_celda,
            "campania": campania_val,
            "sector": sector,
            "este_ini": este_from,
            "norte_ini": norte_from,
            "cota_ini": cota_from,
            "este_fin": este_to,
            "norte_fin": norte_to,
            "cota_fin": cota_to,
            "largo_m": largo,
            "altura_m": altura,
            "dip": clean_num(_lookup_imp_val(header_vals, cands_dip)),
            "azimut_hole": clean_num(_lookup_imp_val(header_vals, cands_az)),
            "dip_talud": clean_num(_lookup_imp_val(header_vals, cands_dip_t)),
            "dipdir_talud": clean_num(_lookup_imp_val(header_vals, cands_dipdir_t)),
            "intemperismo": clean_str(_lookup_imp_val(header_vals, cands_intem)),
            "nivel": clean_str(_lookup_imp_val(header_vals, cands_nivel)),
            "comentarios": clean_str(_lookup_imp_val(header_vals, cands_coment)),
            "lito_1": lito1,
            "lito_2": lito2,
            "lito_3": lito3,
            "unidad_litologica": unidad,
            "mapeador": mapeador,
            "fecha": fecha_str,
            "n_discontinuidades": len(estructuras_preview),
            "ucs_mpa": clean_num(_lookup_imp_val(header_vals, cands_ucs)),
            "is50_mpa": clean_num(_lookup_imp_val(header_vals, cands_is50)),
            # RMR 76
            "condicion_agua_rmr76": clean_str(_lookup_imp_val(header_vals, cands_cw76)),
            "condicion_agua_valor_rmr76": clean_num(_lookup_imp_val(header_vals, cands_cwv76)),
            "dureza_rmr76": clean_str(_lookup_imp_val(header_vals, cands_dur76)),
            "resistencia_estimada_valor_rmr76": clean_num(_lookup_imp_val(header_vals, cands_resv76)),
            "gsi_visual_rmr76": clean_num(_lookup_imp_val(header_vals, cands_gsi76)),
            "control_estructural_rmr76": clean_str(_lookup_imp_val(header_vals, cands_ce76)),
            "efectos_voladura_rmr76": clean_str(_lookup_imp_val(header_vals, cands_ev76)),
            "rqd_valor_rmr76": clean_num(_lookup_imp_val(header_vals, cands_rqdv76)),
            "rqd_rmr76": clean_num(_lookup_imp_val(header_vals, cands_rqd76)),
            "frecuencia_fracturamiento_rmr76": clean_num(_lookup_imp_val(header_vals, cands_ff76)),
            "tamano_bloques_rmr76": clean_num(_lookup_imp_val(header_vals, cands_tb76)),
            "espaciamiento_promedio_rmr76": clean_num(_lookup_imp_val(header_vals, cands_ep76)),
            "espaciamiento_valor_rmr76": clean_num(_lookup_imp_val(header_vals, cands_evl76)),
            "condicion_discontinuidad_valor_rmr76": clean_num(_lookup_imp_val(header_vals, cands_cdv76)),
            "rmr_76": rmr_76_val,
            # RMR 89
            "condicion_agua_rmr89": clean_str(_lookup_imp_val(header_vals, cands_cw89)),
            "condicion_agua_valor_rmr89": clean_num(_lookup_imp_val(header_vals, cands_cwv89)),
            "dureza_rmr89": clean_str(_lookup_imp_val(header_vals, cands_dur89)),
            "resistencia_estimada_valor_rmr89": clean_num(_lookup_imp_val(header_vals, cands_resv89)),
            "gsi_visual_rmr89": clean_num(_lookup_imp_val(header_vals, cands_gsi89)),
            "control_estructural_rmr89": clean_str(_lookup_imp_val(header_vals, cands_ce89)),
            "efectos_voladura_rmr89": clean_str(_lookup_imp_val(header_vals, cands_ev89)),
            "rqd_valor_rmr89": clean_num(_lookup_imp_val(header_vals, cands_rqdv89)),
            "rqd_rmr89": clean_num(_lookup_imp_val(header_vals, cands_rqd89)),
            "frecuencia_fracturamiento_rmr89": clean_num(_lookup_imp_val(header_vals, cands_ff89)),
            "tamano_bloques_rmr89": clean_num(_lookup_imp_val(header_vals, cands_tb89)),
            "espaciamiento_promedio_rmr89": clean_num(_lookup_imp_val(header_vals, cands_ep89)),
            "espaciamiento_valor_rmr89": clean_num(_lookup_imp_val(header_vals, cands_evl89)),
            "condicion_discontinuidad_valor_rmr89": clean_num(_lookup_imp_val(header_vals, cands_cdv89)),
            "rmr_89": rmr_89_val,
            "raw_header_row": {k: (str(v) if v is not None else None) for k, v in zip(excel_cols, header_vals)},
        }

        celdas_preview.append({
            "codigo": code_celda,
            "is_duplicate": is_duplicate,
            "excel_data": excel_data,
            "existing_data": existing_data,
            "estructuras": estructuras_preview,
        })

    group_list.clear()

    return {
        "status": "success",
        "formato_detectado": "bd",
        "hoja": hoja,
        "total_celdas": len(celdas_preview),
        "total_duplicados": 0,
        "columns_detected": excel_cols,
        "mapping_detected": detected_mapping,
        "existing_codes": [],
        "celdas": celdas_preview,
    }


