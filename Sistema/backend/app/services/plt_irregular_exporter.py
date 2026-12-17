"""
plt_irregular_exporter.py — Exportador oficial de Ensayos PLT Irregulares usando plantilla Excel.

Genera archivos `.xlsx` estandarizados a partir de `backend/templates/plt_irregular_template.xlsx`
(rango A1:AI6, hoja `PLT_IR`), normalizando:
- Fórmulas de Excel sin `#REF!` (ISRM R0..R6 autónomo, factor F con 0.50 en [4.5, 5.5] y 0.45 fuera).
- Validaciones geométricas `V` y `W` normalizadas a `"SI"` / `"NO"` (sin `"CHECK"`).
- Proyecto Ferrobamba (`FBB`) / Chalcobamba (`CHB`); con filtro "Todos" genera 1 archivo con
  2 hojas (`PLT_IR_FBB` y `PLT_IR_CHB`), ubicando ensayos sin proyecto en `PLT_IR_FBB` con columna Proyecto vacía.
"""
from __future__ import annotations

from copy import copy
from datetime import date, datetime
import io
import os
import re
from typing import Any, Dict, Iterable, List, Optional, Tuple

import openpyxl
from openpyxl.cell.cell import Cell
from openpyxl.formatting.formatting import ConditionalFormattingList
from openpyxl.worksheet.filters import AutoFilter
from openpyxl.worksheet.table import Table


BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEMPLATE_PATH = os.path.join(BASE_DIR, "templates", "plt_irregular_template.xlsx")

TITLE_PREFIX = "BASE DE DATOS ENSAYO DE CARGA PUNTUAL EN BLOQUES IRREGULARES-"

_PROJECT_SPECS: Dict[str, Dict[str, str]] = {
    "FBB": {
        "prefix": "FBB",
        "title": f"{TITLE_PREFIX}FBB",
        "project_name": "Ferrobamba",
        "sheet_multi": "PLT_IR_FBB",
        "filename": "GT_FBB_PLT_IRREGULAR.xlsx",
    },
    "CHB": {
        "prefix": "CHB",
        "title": f"{TITLE_PREFIX}CHB",
        "project_name": "Chalcobamba",
        "sheet_multi": "PLT_IR_CHB",
        "filename": "GT_CHB_PLT_IRREGULAR.xlsx",
    },
}


def _to_mapping(item: Any) -> Dict[str, Any]:
    if isinstance(item, dict):
        return item
    if hasattr(item, "model_dump"):
        return item.model_dump()
    if hasattr(item, "dict"):
        return item.dict()
    return vars(item)


def _norm_project_code(raw: Optional[str]) -> Optional[str]:
    if not raw:
        return None
    s = str(raw).strip().lower()
    if not s:
        return None
    if "chalco" in s or s in ("chb", "cbb", "chalcobamba"):
        return "CHB"
    if "ferro" in s or "fase" in s or s in ("fbb", "ferrobamba"):
        return "FBB"
    return None


def resolve_plt_export_project(row: Dict[str, Any]) -> Tuple[str, Optional[str]]:
    """
    Resuelve a qué hoja/proyecto pertenece una fila:
    - Ferrobamba -> ("FBB", "Ferrobamba")
    - Chalcobamba -> ("CHB", "Chalcobamba")
    - Sin proyecto detectable -> ("FBB", None) (va en hoja Ferrobamba, col. Proyecto vacía)
    """
    code = _norm_project_code(row.get("proyecto"))
    if code == "CHB":
        return "CHB", "Chalcobamba"
    if code == "FBB":
        return "FBB", "Ferrobamba"

    zona = row.get("zona_mapeo") or row.get("zona_muestreo") or row.get("sector_geotecnico")
    code_z = _norm_project_code(zona)
    if code_z == "CHB":
        return "CHB", "Chalcobamba"
    if code_z == "FBB":
        return "FBB", "Ferrobamba"

    return "FBB", None


def _norm_si_no(val: Any) -> Optional[str]:
    if val is True:
        return "SI"
    if val is False:
        return "NO"
    if val is None:
        return None
    s = str(val).strip().upper()
    if s in ("SI", "SÍ", "1", "TRUE", "S"):
        return "SI"
    if s in ("NO", "CHECK", "0", "FALSE", "N"):
        return "NO"
    return None


def _to_num(val: Any) -> Optional[float]:
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        return float(val) if val == val else None
    s = str(val).strip()
    if not s or s.lower() in ("none", "null", "nan", "-"):
        return None
    try:
        return float(s.replace(",", "."))
    except ValueError:
        return None


def _to_campana(val: Any) -> Any:
    if val is None or str(val).strip() == "":
        return None
    s = str(val).strip()
    if s.isdigit():
        return int(s)
    return s


def _to_date(val: Any) -> Any:
    if val is None or val == "":
        return None
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    s = str(val).strip()
    if not s:
        return None
    for fmt in ("%Y-%m-%d", "%Y-%m-%dT%H:%M:%S", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(s[:19], fmt).date()
        except ValueError:
            continue
    try:
        return date.fromisoformat(s[:10])
    except ValueError:
        return s


def _clean_text(val: Any) -> Optional[str]:
    if val is None:
        return None
    s = str(val).strip()
    return s if s else None


def _sanitized_cell_suffix(celda: Optional[str]) -> str:
    if not celda:
        return ""
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", celda.strip().upper()).strip("_")
    return f"_{cleaned}" if cleaned else ""


def _capture_row6_styles(ws) -> List[Any]:
    """Extrae los StyleArray base de la fila 6 una sola vez (20x más rápido en exportes masivos)."""
    return [copy(ws.cell(6, col_idx)._style) for col_idx in range(1, 36)]


def _clone_table_for_sheet(src_table: Table, new_id: int, new_name: str, ref: str) -> Table:
    return Table(
        id=new_id,
        name=new_name,
        displayName=new_name,
        ref=ref,
        headerRowCount=src_table.headerRowCount,
        totalsRowShown=src_table.totalsRowShown,
        headerRowDxfId=src_table.headerRowDxfId,
        dataDxfId=src_table.dataDxfId,
        tableBorderDxfId=src_table.tableBorderDxfId,
        autoFilter=AutoFilter(ref=ref),
        tableColumns=[copy(tc) for tc in src_table.tableColumns],
        tableStyleInfo=copy(src_table.tableStyleInfo) if src_table.tableStyleInfo else None,
    )


def _apply_table_and_cf_ranges(
    ws,
    last_row: int,
    orig_cfs: List[Tuple[str, List[Any]]],
) -> None:
    """Actualiza Tabla2 (bandas zebra TableStyleMedium1 y autofiltro) y rangos CF hasta last_row."""
    table_ref = f"A5:AI{last_row}"
    ws.auto_filter.ref = None
    for tbl in ws.tables.values():
        tbl.ref = table_ref
        tbl.autoFilter = AutoFilter(ref=table_ref)

    ws.conditional_formatting = ConditionalFormattingList()
    for orig_sq, rules in orig_cfs:
        if "W" in orig_sq:
            new_sq = f"W6:W{last_row}"
        elif "X" in orig_sq:
            new_sq = f"X6:X{last_row}"
        elif "AA" in orig_sq:
            new_sq = f"AA6:AA{last_row} AD6:AD{last_row}"
        elif "AG" in orig_sq:
            new_sq = f"AG6:AG{last_row}"
        else:
            continue
        for rule in rules:
            ws.conditional_formatting.add(new_sq, copy(rule))


def _clone_sheet_from_template(
    wb: openpyxl.Workbook,
    template_ws,
    new_title: str,
    src_table: Optional[Table],
    table_id: int,
    table_name: str,
) -> Any:
    ws = wb.copy_worksheet(template_ws)
    ws.title = new_title
    ws.freeze_panes = template_ws.freeze_panes
    ws.views.sheetView[0].showGridLines = True
    for r_idx in range(1, 7):
        ws.row_dimensions[r_idx].height = template_ws.row_dimensions[r_idx].height
    for c_idx in range(1, 36):
        col_let = openpyxl.utils.get_column_letter(c_idx)
        ws.column_dimensions[col_let].width = template_ws.column_dimensions[col_let].width
    if src_table is not None:
        ws.add_table(_clone_table_for_sheet(src_table, table_id, table_name, "A5:AI6"))
    return ws


def _populate_sheet(
    ws,
    rows: List[Tuple[Dict[str, Any], Optional[str]]],
    title_text: str,
    row6_styles: List[Any],
    row_height: Optional[float],
    orig_cfs: List[Tuple[str, List[Any]]],
) -> None:
    ws["F2"].value = title_text

    if not rows:
        _apply_table_and_cf_ranges(ws, 6, orig_cfs)
        return

    for offset, (row_dict, proyecto_col_val) in enumerate(rows):
        r = 6 + offset
        if row_height:
            ws.row_dimensions[r].height = row_height

        d_num = _to_num(row_dict.get("espesor_d"))
        l_num = _to_num(row_dict.get("longitud_l"))
        w1_num = _to_num(row_dict.get("ancho_w1"))
        w2_num = _to_num(row_dict.get("ancho_w2"))
        w_num = _to_num(row_dict.get("ancho_w"))
        if w_num is None and w1_num is not None and w2_num is not None:
            w_num = round((w1_num + w2_num) / 2.0, 3)

        p_num = _to_num(row_dict.get("fuerza_p"))
        de_num = _to_num(row_dict.get("diametro_equivalente"))
        f_num = _to_num(row_dict.get("f"))
        is_num = _to_num(row_dict.get("is_mpa"))
        is50_num = _to_num(row_dict.get("is_50"))
        k_num = _to_num(row_dict.get("factor_conversion_k"))
        ucs_num = _to_num(row_dict.get("ucs"))

        has_geom_de = (d_num is not None and d_num > 0 and w_num is not None and w_num > 0)
        has_de = has_geom_de or (de_num is not None and de_num > 0)

        val_long: Any = (
            f'=IF(AND(ISNUMBER(Q{r}),ISNUMBER(R{r})),IF(R{r}>=Q{r},"SI","NO"),"")'
            if (d_num is not None and l_num is not None)
            else _norm_si_no(row_dict.get("muestra_valida_longitud"))
        )
        val_ancho: Any = (
            f'=IF(AND(ISNUMBER(Q{r}),ISNUMBER(U{r})),IF(AND(Q{r}>0.3*U{r},Q{r}<U{r}),"SI","NO"),"")'
            if (d_num is not None and w_num is not None)
            else _norm_si_no(row_dict.get("muestra_valida_ancho"))
        )
        val_de: Any = (
            f'=IF(AND(ISNUMBER(Q{r}),ISNUMBER(U{r}),Q{r}>0,U{r}>0),SQRT((4*Q{r}*U{r})/PI()),"")'
            if has_geom_de
            else de_num
        )
        val_f: Any = (
            f'=IF(AND(ISNUMBER(AA{r}),AA{r}>0),IF(AND(AA{r}<=5.5,AA{r}>=4.5),POWER(AA{r}/5,0.5),POWER(AA{r}/5,0.45)),"")'
            if has_de
            else f_num
        )
        val_is: Any = (
            f'=IF(AND(ISNUMBER(X{r}),ISNUMBER(AA{r}),AA{r}>0),(X{r}*1000)/POWER(AA{r}*10,2),"")'
            if (p_num is not None and has_de)
            else is_num
        )
        has_is_or_formula = (p_num is not None and has_de) or (is_num is not None)
        has_f_or_formula = has_de or (f_num is not None)
        val_is50: Any = (
            f'=IF(AND(ISNUMBER(AB{r}),ISNUMBER(AC{r})),AB{r}*AC{r},"")'
            if (has_is_or_formula and has_f_or_formula)
            else is50_num
        )
        has_is50_or_formula = (has_is_or_formula and has_f_or_formula) or (is50_num is not None)
        val_ucs: Any = (
            f'=IF(AND(ISNUMBER(AD{r}),ISNUMBER(AE{r})),AD{r}*AE{r},"")'
            if (has_is50_or_formula and k_num is not None)
            else ucs_num
        )
        has_ucs_or_formula = (has_is50_or_formula and k_num is not None) or (ucs_num is not None)
        val_isrm: Any = (
            f'=IF(NOT(ISNUMBER(AF{r})),"",IF(AF{r}<0.25,"",IF(AF{r}<1,"R0",IF(AF{r}<5,"R1",'
            f'IF(AF{r}<25,"R2",IF(AF{r}<50,"R3",IF(AF{r}<100,"R4",IF(AF{r}<250,"R5","R6"))))))))'
            if has_ucs_or_formula
            else _clean_text(row_dict.get("resistencia_isrm"))
        )

        zona_val = (
            _clean_text(row_dict.get("zona_mapeo"))
            or _clean_text(row_dict.get("zona_muestreo"))
            or _clean_text(row_dict.get("sector_geotecnico"))
        )
        tipo_ensayo_val = (_clean_text(row_dict.get("tipo_ensayo")) or "I").upper()
        dir_rot = _clean_text(row_dict.get("direccion_rotura"))
        tipo_frac = _clean_text(row_dict.get("tipo_fractura"))

        row_values = [
            _to_campana(row_dict.get("campana")),
            _to_date(row_dict.get("fecha_ensayo")),
            tipo_ensayo_val,
            _clean_text(row_dict.get("ejecutado_por")),
            zona_val,
            _clean_text(row_dict.get("nivel")),
            _clean_text(row_dict.get("celda_mapeo")),
            _clean_text(row_dict.get("muestra")),
            _clean_text(row_dict.get("codigo_muestra")),
            _clean_text(row_dict.get("litologia_1")),
            _clean_text(row_dict.get("litologia_2")),
            _clean_text(row_dict.get("litologia_3")),
            _clean_text(row_dict.get("tipo_litologico")),
            _to_num(row_dict.get("este")),
            _to_num(row_dict.get("norte")),
            _to_num(row_dict.get("elevacion")),
            d_num,
            l_num,
            w1_num,
            w2_num,
            w_num,
            val_long,
            val_ancho,
            p_num,
            dir_rot,
            tipo_frac.upper() if tipo_frac else None,
            val_de,
            val_f,
            val_is,
            val_is50,
            k_num,
            val_ucs,
            val_isrm,
            _clean_text(row_dict.get("observaciones")),
            proyecto_col_val,
        ]

        for col_idx, val in enumerate(row_values, start=1):
            cell: Cell = ws.cell(row=r, column=col_idx, value=val)
            cell._style = row6_styles[col_idx - 1]

    _apply_table_and_cf_ranges(ws, 5 + len(rows), orig_cfs)


def export_plt_irregulares_to_excel(
    rows: Iterable[Any],
    *,
    proyecto_filtro: Optional[str] = None,
    celda_filtro: Optional[str] = None,
) -> Tuple[io.BytesIO, str]:
    """
    Genera el libro `.xlsx` oficial usando `plt_irregular_template.xlsx`.
    Retorna `(BytesIO, filename)`.
    """
    if not os.path.exists(TEMPLATE_PATH):
        raise FileNotFoundError(f"Plantilla PLT irregular no encontrada en: {TEMPLATE_PATH}")

    wb = openpyxl.load_workbook(TEMPLATE_PATH)
    base_ws = wb["PLT_IR"]
    row6_styles = _capture_row6_styles(base_ws)
    row_height = base_ws.row_dimensions[6].height
    orig_cfs = [(str(cf.sqref), list(cf.rules)) for cf in base_ws.conditional_formatting]
    orig_table = next(iter(base_ws.tables.values()), None)

    row_dicts = [_to_mapping(r) for r in rows]
    explicit_code = _norm_project_code(proyecto_filtro)
    celda_sfx = _sanitized_cell_suffix(celda_filtro)

    # Si no se filtró proyecto pero es exportación de una celda puntual y todas sus filas comparten
    # un proyecto explícito, generamos la plantilla de ese proyecto directamente.
    effective_mode = explicit_code
    if not effective_mode and celda_filtro and row_dicts:
        resolved_codes = {resolve_plt_export_project(rd)[1] for rd in row_dicts}
        if resolved_codes == {"Ferrobamba"}:
            effective_mode = "FBB"
        elif resolved_codes == {"Chalcobamba"}:
            effective_mode = "CHB"

    if effective_mode in ("FBB", "CHB"):
        spec = _PROJECT_SPECS[effective_mode]
        sheet_rows: List[Tuple[Dict[str, Any], Optional[str]]] = []
        for rd in row_dicts:
            bucket, col_proj = resolve_plt_export_project(rd)
            if effective_mode == "FBB":
                if bucket == "FBB":
                    sheet_rows.append((rd, col_proj))
            else:
                if bucket == "CHB":
                    sheet_rows.append((rd, "Chalcobamba"))
                elif col_proj is None and celda_filtro:
                    sheet_rows.append((rd, "Chalcobamba"))
        _populate_sheet(base_ws, sheet_rows, spec["title"], row6_styles, row_height, orig_cfs)
        filename = (
            f"GT_{spec['prefix']}_PLT_IRREGULAR{celda_sfx}.xlsx"
            if celda_sfx
            else spec["filename"]
        )
    else:
        fbb_rows: List[Tuple[Dict[str, Any], Optional[str]]] = []
        chb_rows: List[Tuple[Dict[str, Any], Optional[str]]] = []
        for rd in row_dicts:
            bucket, col_proj = resolve_plt_export_project(rd)
            if bucket == "CHB":
                chb_rows.append((rd, col_proj))
            else:
                fbb_rows.append((rd, col_proj))

        if fbb_rows and chb_rows:
            ws_chb = _clone_sheet_from_template(
                wb, base_ws, _PROJECT_SPECS["CHB"]["sheet_multi"], orig_table, 2, "Tabla2_CHB"
            )
            base_ws.title = _PROJECT_SPECS["FBB"]["sheet_multi"]
            _populate_sheet(base_ws, fbb_rows, _PROJECT_SPECS["FBB"]["title"], row6_styles, row_height, orig_cfs)
            _populate_sheet(ws_chb, chb_rows, _PROJECT_SPECS["CHB"]["title"], row6_styles, row_height, orig_cfs)
        elif chb_rows and not fbb_rows:
            base_ws.title = _PROJECT_SPECS["CHB"]["sheet_multi"]
            _populate_sheet(base_ws, chb_rows, _PROJECT_SPECS["CHB"]["title"], row6_styles, row_height, orig_cfs)
        else:
            # Solo Ferrobamba (o ambos vacíos): no crea hoja vacía de Chalcobamba
            base_ws.title = _PROJECT_SPECS["FBB"]["sheet_multi"]
            _populate_sheet(base_ws, fbb_rows, _PROJECT_SPECS["FBB"]["title"], row6_styles, row_height, orig_cfs)
        filename = f"GT_PLT_IRREGULAR{celda_sfx}.xlsx" if celda_sfx else "GT_PLT_IRREGULAR.xlsx"

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf, filename
