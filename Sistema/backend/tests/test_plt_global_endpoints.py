from datetime import date, datetime
import io

from fastapi import FastAPI
from fastapi.testclient import TestClient
import openpyxl
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models
from app.database import get_db
from app.routers.catalogs import router as catalogs_router
from app.routers.plt import router as plt_router
from app.routers.ventanas import router as ventanas_router


@pytest.fixture
def plt_client():
    engine = create_engine(
        "sqlite://",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def attach_schemas(connection, _):
        connection.execute("ATTACH DATABASE ':memory:' AS dbo")
        connection.execute("ATTACH DATABASE ':memory:' AS mapeo")
        connection.execute("ATTACH DATABASE ':memory:' AS plt")
        connection.execute("ATTACH DATABASE ':memory:' AS auth")

    tables_needed = [
        models.Campania,
        models.SectorGeotecnico,
        models.Litologia,
        models.Geotecnico,
        models.Ventana,
        models.EnsayoPLT,
    ]
    for tbl in tables_needed:
        tbl.__table__.create(engine)

    session_factory = sessionmaker(bind=engine)
    now = datetime(2025, 5, 10, 12, 0, 0)
    with session_factory.begin() as db:
        db.add_all([
            models.Campania(campania_id=5, nombre="Campaña 2024", estado="Activa", fecha_registro=now),
            models.Campania(campania_id=6, nombre="Campaña 2025", estado="Activa", fecha_registro=now),
        ])
        db.add_all([
            models.SectorGeotecnico(sector_id=1, codigo="F5N", nombre="Fase 5 Norte", proyecto="Ferrobamba", fecha_registro=now),
            models.SectorGeotecnico(sector_id=2, codigo="CH_S", nombre="Chalco Sur", proyecto="Chalcobamba", fecha_registro=now),
        ])
        db.add_all([
            models.Litologia(litologia_id=1, codigo="LMT", nombre="Limonita", fecha_registro=now),
            models.Litologia(litologia_id=2, codigo="MZB", nombre="Monzonita", fecha_registro=now),
        ])
        db.add(models.Geotecnico(geotecnico_id=1, nombre="RM"))
        db.flush()

        db.add(
            models.Ventana(
                ventana_id=10,
                codigo_celda="AG5",
                campania_id=6,
                sector_geotecnico_id=1,
                proyecto="Ferrobamba",
                litologia1_id=2,
                litologia2_id=1,
                este_from=790000.0,
                norte_from=8440000.0,
                cota_from=4100.0,
                este_to=790015.0,
                norte_to=8440000.0,
                cota_to=4100.0,
                fecha_registro=now,
            )
        )
        db.flush()

        # 3 irregulares (uno con etiqueta española 'Resistente' y otro sin DenominacionISRM pero con UCS)
        # + 1 regular (debe ser EXCLUIDO en todos los endpoints de Mapeo PLT Irregulares)
        db.add_all([
            models.EnsayoPLT(
                ensayo_plt_id=1,
                codigo_muestra="AG5A",
                nro_muestra="A",
                campania_id=6,
                litologia1_id=1,
                sector_geotecnico_id=1,
                ventana_id=None,
                tipo_fractura_id=1,
                fecha_ensayo=date(2025, 4, 1),
                zona_muestreo="Ferrobamba - Fase 5 Norte",
                espesor_d_cm=4.0,
                longitud_l_cm=6.0,
                ancho_w1_cm=6.0,
                ancho_w2_cm=6.2,
                ancho_w_cm=6.1,
                muestra_valida_long=True,
                muestra_valida_ancho=True,
                fuerza_p_kn=18.0,
                is50_mpa=6.5,
                ucs_mpa=82.0,
                factor_k_valor=12.6,
                denominacion_isrm="Resistente",
                origen_plt="IRREGULAR",
                fecha_registro=now,
            ),
            models.EnsayoPLT(
                ensayo_plt_id=2,
                codigo_muestra="AG57A",
                nro_muestra="A",
                campania_id=5,
                litologia1_id=2,
                sector_geotecnico_id=2,
                ventana_id=None,
                tipo_fractura_id=1,
                fecha_ensayo=date(2024, 9, 15),
                zona_muestreo="Chalco Sur",
                espesor_d_cm=4.5,
                longitud_l_cm=6.5,
                ancho_w1_cm=6.5,
                ancho_w2_cm=6.5,
                ancho_w_cm=6.5,
                muestra_valida_long=True,
                muestra_valida_ancho=True,
                fuerza_p_kn=25.0,
                is50_mpa=8.0,
                ucs_mpa=118.0,
                factor_k_valor=14.75,
                denominacion_isrm=None,
                origen_plt="IRREGULAR",
                fecha_registro=now,
            ),
            models.EnsayoPLT(
                ensayo_plt_id=3,
                codigo_muestra="AG5B",
                nro_muestra="B",
                campania_id=6,
                litologia1_id=1,
                sector_geotecnico_id=1,
                ventana_id=10,
                tipo_fractura_id=2,
                fecha_ensayo=date(2025, 4, 2),
                zona_muestreo="Ferrobamba - Fase 5 Norte",
                espesor_d_cm=7.0,
                longitud_l_cm=5.0,
                ancho_w1_cm=6.0,
                ancho_w2_cm=6.0,
                ancho_w_cm=6.0,
                muestra_valida_long=False,
                muestra_valida_ancho=False,
                fuerza_p_kn=12.0,
                is50_mpa=3.1,
                ucs_mpa=38.0,
                factor_k_valor=12.2,
                denominacion_isrm="Moderadamente resistente",
                origen_plt="IRREGULAR",
                fecha_registro=now,
            ),
            models.EnsayoPLT(
                ensayo_plt_id=4,
                codigo_muestra="SOND-01-M1",
                nro_muestra="M1",
                campania_id=6,
                litologia1_id=1,
                tipo_fractura_id=1,
                fecha_ensayo=date(2025, 5, 1),
                is50_mpa=9.0,
                ucs_mpa=130.0,
                origen_plt="REGULAR",
                fecha_registro=now,
            ),
        ])

    app = FastAPI()
    app.include_router(plt_router, prefix="/api")
    app.include_router(ventanas_router, prefix="/api")
    app.include_router(catalogs_router, prefix="/api")

    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client


def test_resumen_global_excluye_regular_y_normaliza_isrm(plt_client: TestClient):
    res = plt_client.get("/api/ensayos-plt/resumen")
    assert res.status_code == 200
    body = res.json()

    assert body["total_ensayos"] == 3
    assert body["tipo_rotura"] == {"M": 2, "E": 1, "C": 0, "M-E": 0, "E-M": 0, "sin_clasificar": 0}
    assert body["validez"]["ambos"] == 2
    assert body["metricas_tipo_m"]["ucs_prom"] == 100.0
    assert body["metricas_tipo_m"]["is50_prom"] == 7.25

    isrm_map = {item["indice"]: item["ensayos"] for item in body["por_isrm"]}
    assert isrm_map["R4"] == 1
    assert isrm_map["R5"] == 1  # inferido desde ucs_mpa=118.0 aunque denominacion_isrm=None
    assert len(body["por_campana"]) == 2
    assert body["por_litologia"][0]["etiqueta"] == "LMT"
    assert sorted(body["catalogs"]["proyectos"]) == ["Chalcobamba", "Ferrobamba"]


def test_search_paginado_y_filtros_combinados(plt_client: TestClient):
    res = plt_client.get("/api/ensayos-plt/search?campana=2025&lito1=LMT&tipo_fractura=M&isrm=R4")
    assert res.status_code == 200
    body = res.json()
    assert body["total_global"] == 3
    assert body["total_filtered"] == 1
    assert body["items"][0]["codigo_muestra"] == "AG5A"
    assert body["items"][0]["campana"] == "2025"
    assert body["items"][0]["resistencia_isrm"] == "R4"

    res_proy = plt_client.get("/api/ensayos-plt/search?proyecto=Chalcobamba&page=1&page_size=10")
    assert res_proy.status_code == 200
    pbody = res_proy.json()
    assert pbody["total_filtered"] == 1
    assert pbody["items"][0]["codigo_muestra"] == "AG57A"

    res_all = plt_client.get("/api/ensayos-plt/search?page_size=0&sort_by=ucs&sort_dir=desc")
    assert res_all.status_code == 200
    abody = res_all.json()
    assert abody["total_pages"] == 1
    assert len(abody["items"]) == 3

    res_celda = plt_client.get("/api/ensayos-plt/search?celda=AG5")
    assert res_celda.status_code == 200
    cbody = res_celda.json()
    assert {r["codigo_muestra"] for r in cbody["items"]} == {"AG5A", "AG5B"}


def test_export_excel_y_celda_no_colisiona_prefijos(plt_client: TestClient):
    res_cell = plt_client.get("/api/ensayos-plt?celda=AG5")
    assert res_cell.status_code == 200
    codes = {r["codigo_muestra"] for r in res_cell.json()}
    assert codes == {"AG5A", "AG5B"}  # AG57A no debe colisionar con AG5

    res_xlsx = plt_client.get("/api/ensayos-plt/export?tipo_fractura=M")
    assert res_xlsx.status_code == 200
    assert "GT_PLT_IRREGULAR.xlsx" in res_xlsx.headers.get("content-disposition", "")
    wb = openpyxl.load_workbook(io.BytesIO(res_xlsx.content))
    assert wb.sheetnames == ["PLT_IR_FBB", "PLT_IR_CHB"]
    ws = wb["PLT_IR_FBB"]
    ws_chb = wb["PLT_IR_CHB"]
    assert ws["F2"].value == "BASE DE DATOS ENSAYO DE CARGA PUNTUAL EN BLOQUES IRREGULARES-FBB"
    assert ws_chb["F2"].value == "BASE DE DATOS ENSAYO DE CARGA PUNTUAL EN BLOQUES IRREGULARES-CHB"
    assert ws.max_row == 6  # filas 1..5 cabecera plantilla + 1 fila Tipo M Ferrobamba (AG5A)
    assert ws_chb.max_row == 6  # filas 1..5 cabecera plantilla + 1 fila Tipo M Chalcobamba (AG57A)
    assert ws["C6"].value == "I"
    assert ws["AI6"].value == "Ferrobamba"
    assert ws_chb["AI6"].value == "Chalcobamba"
    assert "#REF!" not in str(ws["AG6"].value or "")

    # Filtro por proyecto específico -> 1 hoja PLT_IR y nombre GT_FBB_PLT_IRREGULAR.xlsx
    res_fbb = plt_client.get("/api/ensayos-plt/export?proyecto=Ferrobamba&tipo_fractura=M")
    assert res_fbb.status_code == 200
    assert "GT_FBB_PLT_IRREGULAR.xlsx" in res_fbb.headers.get("content-disposition", "")
    wb_fbb = openpyxl.load_workbook(io.BytesIO(res_fbb.content))
    assert wb_fbb.sheetnames == ["PLT_IR"]
    assert wb_fbb["PLT_IR"].max_row == 6


def test_picker_incluye_litologias_y_catalogs_campaigns_desde_bd(plt_client: TestClient):
    res_picker = plt_client.get("/api/ventanas/picker")
    assert res_picker.status_code == 200
    items = res_picker.json()
    assert len(items) == 1
    assert items[0]["codigo"] == "AG5"
    assert items[0]["proyecto"] == "Ferrobamba"
    assert items[0]["lito1"] == "MZB"
    assert items[0]["lito2"] == "LMT"
    assert items[0]["lito3"] is None

    res_cat = plt_client.get("/api/catalogs/all?proyecto=ferrobamba")
    assert res_cat.status_code == 200
    camps = res_cat.json()["campaigns"]
    assert camps == [
        {"id": 5, "label": "Campaña 2024"},
        {"id": 6, "label": "Campaña 2025"},
    ]


def test_ventanas_dashboard_kpis_rqd_plt_y_avance_hoy():
    engine = create_engine(
        "sqlite://",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def attach_schemas(connection, _):
        connection.execute("ATTACH DATABASE ':memory:' AS dbo")
        connection.execute("ATTACH DATABASE ':memory:' AS mapeo")
        connection.execute("ATTACH DATABASE ':memory:' AS plt")
        connection.execute("ATTACH DATABASE ':memory:' AS auth")

    for tbl in [
        models.Campania,
        models.SectorGeotecnico,
        models.Litologia,
        models.Geotecnico,
        models.Ventana,
        models.Discontinuidad,
        models.EnsayoPLT,
    ]:
        tbl.__table__.create(engine)

    session_factory = sessionmaker(bind=engine)
    now = datetime(2026, 4, 10, 12, 0, 0)
    today_d = date.today()
    with session_factory.begin() as db:
        db.add(models.Campania(campania_id=1, nombre="Campaña 2026", estado="Activa", fecha_registro=now))
        db.add(models.SectorGeotecnico(sector_id=1, codigo="F5N", nombre="Fase 5 Norte", proyecto="Ferrobamba", fecha_registro=now))
        db.add_all([
            models.Geotecnico(geotecnico_id=1, nombre="EQ-AS"),
            models.Geotecnico(geotecnico_id=2, nombre="EQ-SS"),
        ])
        db.flush()
        db.add_all([
            models.Ventana(
                ventana_id=1,
                codigo_celda="VV1",
                campania_id=1,
                sector_geotecnico_id=1,
                geotecnico_id=1,
                proyecto="Ferrobamba",
                fecha_mapeo=date(2026, 4, 1),
                este_from=790000.0,
                norte_from=8440000.0,
                cota_from=4100.0,
                este_to=790012.5,
                norte_to=8440000.0,
                cota_to=4100.0,
                distancia_celda=12.5,
                rqd_rmr76=80.0,
                rqd_rmr89=80.0,
                fecha_registro=now,
            ),
            models.Ventana(
                ventana_id=2,
                codigo_celda="VV2",
                campania_id=1,
                sector_geotecnico_id=1,
                geotecnico_id=2,
                proyecto="Ferrobamba",
                fecha_mapeo=today_d,
                este_from=790100.0,
                norte_from=8440000.0,
                cota_from=4100.0,
                este_to=790107.5,
                norte_to=8440000.0,
                cota_to=4100.0,
                distancia_celda=7.5,
                rqd_rmr76=60.0,
                rqd_rmr89=60.0,
                fecha_registro=now,
            ),
            models.Ventana(
                ventana_id=3,
                codigo_celda="VV3",
                campania_id=1,
                sector_geotecnico_id=1,
                geotecnico_id=1,
                proyecto="Chalcobamba",
                fecha_mapeo=date(2026, 4, 2),
                este_from=790200.0,
                norte_from=8440000.0,
                cota_from=4100.0,
                este_to=790210.0,
                norte_to=8440000.0,
                cota_to=4100.0,
                distancia_celda=10.0,
                rqd_rmr76=-1.0,  # centinela inválido debe ignorarse en promedio
                rqd_rmr89=None,
                fecha_registro=now,
            ),
        ])
        db.flush()
        db.add_all([
            models.EnsayoPLT(ensayo_plt_id=1, codigo_muestra="VV1-A", campania_id=1, ventana_id=1, origen_plt="IRREGULAR", fecha_registro=now),
            models.EnsayoPLT(ensayo_plt_id=2, codigo_muestra="VV2-A", campania_id=1, ventana_id=2, origen_plt="IRREGULAR", fecha_registro=now),
            models.EnsayoPLT(ensayo_plt_id=3, codigo_muestra="VV3-A", campania_id=1, ventana_id=3, origen_plt="IRREGULAR", fecha_registro=now),
            models.EnsayoPLT(ensayo_plt_id=4, codigo_muestra="REG-1", campania_id=1, ventana_id=2, origen_plt="REGULAR", fecha_registro=now),
            models.EnsayoPLT(ensayo_plt_id=5, codigo_muestra="ORPH-1", campania_id=1, ventana_id=None, origen_plt="IRREGULAR", fecha_registro=now),
        ])

    app = FastAPI()
    app.include_router(ventanas_router, prefix="/api")

    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        res_all = client.get("/api/ventanas")
        assert res_all.status_code == 200
        k_all = res_all.json()["kpis"]
        assert k_all["celdas_count"] == 3
        assert k_all["largo_total_m"] == 30.0
        assert k_all["largo_hoy_m"] == 7.5
        assert k_all["total_plt"] == 4  # incluye 1 irregular sin ventana y excluye REGULAR
        assert k_all["plt_sin_ventana"] == 1
        assert k_all["rqd_promedio"] == 70.0  # promedio de 80 y 60 (ignora -1)

        res_fbb = client.get("/api/ventanas?proyecto=Ferrobamba")
        assert res_fbb.status_code == 200
        k_fbb = res_fbb.json()["kpis"]
        assert k_fbb["celdas_count"] == 2
        assert k_fbb["largo_total_m"] == 20.0
        assert k_fbb["largo_hoy_m"] == 7.5
        assert k_fbb["total_plt"] == 2  # filtrado por proyecto: solo vinculados
        assert k_fbb["plt_sin_ventana"] == 0
        assert k_fbb["rqd_promedio"] == 70.0
        assert k_fbb["mapeador_mas_reciente"] == "EQ-SS"
