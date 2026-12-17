"""
tests/test_plt_irregular_exporter.py — Pruebas unitarias para el exportador oficial PLT Irregulares
basado en `backend/templates/plt_irregular_template.xlsx`.
"""
from datetime import date
import io

from fastapi.testclient import TestClient
import openpyxl

from app.main import app
from app.services.plt_irregular_exporter import export_plt_irregulares_to_excel


def _sample_row(
    *,
    proyecto=None,
    zona="Sector Este",
    celda="AG57",
    muestra="A",
    d=4.0,
    l=6.0,
    w1=6.0,
    w2=6.4,
    p=12.0,
    val_l="SÍ",
    val_w="CHECK",
):
    return {
        "campana": "2026",
        "fecha_ensayo": date(2026, 8, 15),
        "tipo_ensayo": "i",
        "ejecutado_por": "SRK",
        "zona_mapeo": zona,
        "nivel": "3900",
        "celda_mapeo": celda,
        "muestra": muestra,
        "codigo_muestra": f"{celda}-{muestra}",
        "litologia_1": "MZQ",
        "litologia_2": "MZQ",
        "litologia_3": "MZQ",
        "tipo_litologico": "INTRUSIVOS",
        "este": 793150.12,
        "norte": 8440000.5,
        "elevacion": 3900.5,
        "espesor_d": d,
        "longitud_l": l,
        "ancho_w1": w1,
        "ancho_w2": w2,
        "ancho_w": round((w1 + w2) / 2.0, 2),
        "muestra_valida_longitud": val_l,
        "muestra_valida_ancho": val_w,
        "fuerza_p": p,
        "direccion_rotura": "Pa",
        "tipo_fractura": "M",
        "factor_conversion_k": 12.29,
        "observaciones": "Prueba plantilla",
        "proyecto": proyecto,
    }


def test_export_todos_genera_dos_hojas_y_sin_proyecto_en_ferrobamba():
    rows = [
        _sample_row(proyecto="Ferrobamba", zona="Ferrobamba Fase 3", celda="FBB-01", muestra="A"),
        _sample_row(proyecto="Chalcobamba", zona="Chalcobamba Norte", celda="CHB-01", muestra="A"),
        _sample_row(proyecto=None, zona="Sector Este", celda="AG57", muestra="B"),
    ]
    buf, filename = export_plt_irregulares_to_excel(rows)
    assert filename == "GT_PLT_IRREGULAR.xlsx"

    wb = openpyxl.load_workbook(buf)
    assert wb.sheetnames == ["PLT_IR_FBB", "PLT_IR_CHB"]

    ws_fbb = wb["PLT_IR_FBB"]
    ws_chb = wb["PLT_IR_CHB"]

    assert ws_fbb["F2"].value == "BASE DE DATOS ENSAYO DE CARGA PUNTUAL EN BLOQUES IRREGULARES-FBB"
    assert ws_chb["F2"].value == "BASE DE DATOS ENSAYO DE CARGA PUNTUAL EN BLOQUES IRREGULARES-CHB"
    assert ws_fbb.freeze_panes == "B6"
    assert ws_chb.freeze_panes == "B6"
    assert ws_fbb.max_column == 35
    assert ws_chb.max_column == 35

    t_fbb = ws_fbb.tables["Tabla2"]
    t_chb = ws_chb.tables["Tabla2_CHB"]
    assert t_fbb.ref == "A5:AI7"
    assert t_fbb.tableStyleInfo.name == "TableStyleMedium1"
    assert t_fbb.tableStyleInfo.showRowStripes is True
    assert t_chb.ref == "A5:AI6"
    assert t_chb.tableStyleInfo.name == "TableStyleMedium1"
    assert t_chb.tableStyleInfo.showRowStripes is True

    # Estilos originales, decimales y formatos condicionales preservados y expandidos
    assert ws_fbb["G6"].font.color.rgb == "FFFF0000"
    assert ws_fbb["AE6"].font.color.theme == 4
    assert ws_fbb["E4"].fill.fill_type == "gray0625"
    assert ws_fbb["O6"].number_format == "0.0"
    assert ws_fbb["AB6"].number_format == "0.00"
    assert ws_fbb["AC6"].number_format == "0.00"
    cf_sqrefs = {str(cf.sqref) for cf in ws_fbb.conditional_formatting}
    assert "W6:W7" in cf_sqrefs
    assert "AG6:AG7" in cf_sqrefs

    # Fila 6 FBB: proyecto explícito; Fila 7 FBB: sin proyecto detectable -> va a FBB pero AI vacío
    assert ws_fbb["AI6"].value == "Ferrobamba"
    assert ws_fbb["AI7"].value is None
    assert ws_chb["AI6"].value == "Chalcobamba"


def test_export_por_proyecto_y_formulas_normalizadas():
    rows = [
        _sample_row(proyecto="Chalcobamba", zona="Chalcobamba", celda="CHB-02", muestra="A"),
    ]
    buf, filename = export_plt_irregulares_to_excel(
        rows, proyecto_filtro="Chalcobamba", celda_filtro="CHB-02"
    )
    assert filename == "GT_CHB_PLT_IRREGULAR_CHB-02.xlsx"

    wb = openpyxl.load_workbook(buf)
    assert wb.sheetnames == ["PLT_IR"]
    ws = wb["PLT_IR"]
    assert ws["F2"].value == "BASE DE DATOS ENSAYO DE CARGA PUNTUAL EN BLOQUES IRREGULARES-CHB"
    assert ws["C6"].value == "I"
    assert ws["AI6"].value == "Chalcobamba"

    # Fórmulas: SI/NO normalizado (sin CHECK), F híbrido 0.50/0.45, ISRM R0..R6 sin #REF!
    assert ws["V6"].value == '=IF(AND(ISNUMBER(Q6),ISNUMBER(R6)),IF(R6>=Q6,"SI","NO"),"")'
    assert ws["W6"].value == '=IF(AND(ISNUMBER(Q6),ISNUMBER(U6)),IF(AND(Q6>0.3*U6,Q6<U6),"SI","NO"),"")'
    assert '"CHECK"' not in str(ws["W6"].value)
    assert ws["AB6"].value == (
        '=IF(AND(ISNUMBER(AA6),AA6>0),IF(AND(AA6<=5.5,AA6>=4.5),POWER(AA6/5,0.5),POWER(AA6/5,0.45)),"")'
    )
    assert "#REF!" not in str(ws["AG6"].value)
    assert "R0" in str(ws["AG6"].value) and "R6" in str(ws["AG6"].value)

    # Cuando faltan Q/R/U pero existe texto booleano heredado, normaliza CHECK -> NO y SÍ -> SI
    legacy_row = _sample_row(proyecto="Ferrobamba", val_l="SÍ", val_w="CHECK")
    legacy_row["espesor_d"] = None
    legacy_row["longitud_l"] = None
    legacy_row["ancho_w1"] = None
    legacy_row["ancho_w2"] = None
    legacy_row["ancho_w"] = None
    buf2, fname2 = export_plt_irregulares_to_excel([legacy_row], proyecto_filtro="Ferrobamba")
    assert fname2 == "GT_FBB_PLT_IRREGULAR.xlsx"
    wb2 = openpyxl.load_workbook(buf2)
    ws2 = wb2["PLT_IR"]
    assert ws2["V6"].value == "SI"
    assert ws2["W6"].value == "NO"


def test_export_todos_omite_hoja_vacia_y_respeta_orden_fbb_luego_chb():
    only_fbb = [_sample_row(proyecto="Ferrobamba", zona="Ferrobamba", celda="FBB-01", muestra="A")]
    buf_fbb, fname_fbb = export_plt_irregulares_to_excel(only_fbb)
    assert fname_fbb == "GT_PLT_IRREGULAR.xlsx"
    wb_fbb = openpyxl.load_workbook(buf_fbb)
    assert wb_fbb.sheetnames == ["PLT_IR_FBB"]

    only_chb = [_sample_row(proyecto="Chalcobamba", zona="Chalcobamba", celda="CHB-01", muestra="A")]
    buf_chb, fname_chb = export_plt_irregulares_to_excel(only_chb)
    assert fname_chb == "GT_PLT_IRREGULAR.xlsx"
    wb_chb = openpyxl.load_workbook(buf_chb)
    assert wb_chb.sheetnames == ["PLT_IR_CHB"]
    assert wb_chb["PLT_IR_CHB"]["F2"].value == "BASE DE DATOS ENSAYO DE CARGA PUNTUAL EN BLOQUES IRREGULARES-CHB"

    # Incluso si Chalcobamba entra primero en las filas, el orden siempre es FBB primero y CHB después
    mixed_chb_first = [
        _sample_row(proyecto="Chalcobamba", zona="Chalcobamba", celda="CHB-01", muestra="A"),
        _sample_row(proyecto="Ferrobamba", zona="Ferrobamba", celda="FBB-01", muestra="A"),
    ]
    buf_mix, _ = export_plt_irregulares_to_excel(mixed_chb_first)
    wb_mix = openpyxl.load_workbook(buf_mix)
    assert wb_mix.sheetnames == ["PLT_IR_FBB", "PLT_IR_CHB"]


def test_post_exportar_template_endpoint_devuelve_xlsx_oficial():
    client = TestClient(app)
    row = _sample_row(proyecto="Chalcobamba", zona="Chalcobamba", celda="CHB-10", muestra="A")
    row["fecha_ensayo"] = "2026-08-15"
    res = client.post(
        "/api/ensayos-plt/exportar-template",
        json={
            "proyecto": "Chalcobamba",
            "celda": "CHB-10",
            "items": [row],
        },
    )
    assert res.status_code == 200
    assert "GT_CHB_PLT_IRREGULAR_CHB-10.xlsx" in res.headers.get("content-disposition", "")
    wb = openpyxl.load_workbook(io.BytesIO(res.content))
    assert wb.sheetnames == ["PLT_IR"]
    assert wb["PLT_IR"]["F2"].value.endswith("-CHB")
