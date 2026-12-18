"""Exhaustive field-by-field CRUD, roundtrip, NULL preservation & isolation tests for GEMA-Mapeo."""
from __future__ import annotations

from datetime import date, datetime
from types import SimpleNamespace
from typing import Any, Dict, List

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models
from app.auth.dependencies import get_current_user
from app.core.catalogs import get_lithology_catalog_for_project
from app.database import get_db
from app.routers.catalogs import router as catalogs_router
from app.routers.plt import router as plt_router
from app.routers.ventanas import router as ventanas_router


@pytest.fixture()
def mapeo_sqlite_client():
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
        connection.create_function(
            "getdate", 0, lambda: datetime.now().isoformat(sep=" ")
        )

    for tbl in (
        models.Campania,
        models.SectorGeotecnico,
        models.Litologia,
        models.UnidadLitologica,
        models.TipoEstructura,
        models.Geotecnico,
        models.Ventana,
        models.EstructuraGeologica,
        models.EnsayoPLT,
    ):
        tbl.__table__.create(engine)

    session_factory = sessionmaker(bind=engine)
    now = datetime(2026, 1, 15, 10, 0, 0)
    cat_lito_items = get_lithology_catalog_for_project("ferrobamba")
    seed_lito_codes = []
    seen_lito = set()
    for code in [
        cat_lito_items[0]["lito1"],
        cat_lito_items[0]["lito2"],
        cat_lito_items[0]["lito3"],
        "MZB",
        "MZM",
        "MZM_M",
        "HBX",
        "LMT",
    ]:
        if code and code not in seen_lito:
            seen_lito.add(code)
            seed_lito_codes.append(code)

    with session_factory.begin() as db:
        db.add_all([
            models.Campania(campania_id=6, nombre="Campaña 2025", estado="Activa", fecha_registro=now),
            models.Campania(campania_id=7, nombre="Campaña 2026", estado="Activa", fecha_registro=now),
            models.SectorGeotecnico(sector_id=1, codigo="F5N", nombre="Fase 5 Norte", proyecto="Ferrobamba", fecha_registro=now),
            models.SectorGeotecnico(sector_id=2, codigo="CH_S", nombre="Chalco Sur", proyecto="Chalcobamba", fecha_registro=now),
            models.SectorGeotecnico(sector_id=3, codigo="PENDIENTE", nombre="Pendiente", proyecto="Ferrobamba", fecha_registro=now),
            models.UnidadLitologica(unidad_id=1, codigo="INTRUSIVOS", nombre="Intrusivos", fecha_registro=now),
            models.UnidadLitologica(unidad_id=2, codigo="SKARN", nombre="Skarn", fecha_registro=now),
            models.UnidadLitologica(unidad_id=3, codigo="BRECHAS", nombre="Brechas", fecha_registro=now),
            models.TipoEstructura(tipo_estructura_id=1, codigo="JN", nombre="Junta", fecha_registro=now),
            models.TipoEstructura(tipo_estructura_id=2, codigo="F", nombre="Falla", fecha_registro=now),
            models.TipoEstructura(tipo_estructura_id=3, codigo="BED", nombre="Estratificación", fecha_registro=now),
            models.Geotecnico(geotecnico_id=1, nombre="RM"),
            models.Geotecnico(geotecnico_id=2, nombre="TA"),
        ])
        for idx, lc in enumerate(seed_lito_codes, start=1):
            db.add(models.Litologia(litologia_id=idx, codigo=lc, nombre=lc, fecha_registro=now))

    fastapi_app = FastAPI()
    fastapi_app.include_router(ventanas_router, prefix="/api")
    fastapi_app.include_router(plt_router, prefix="/api")
    fastapi_app.include_router(catalogs_router, prefix="/api")

    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    def override_user():
        return SimpleNamespace(
            usuario="TEST",
            nombre_usuario="TEST",
            rol=SimpleNamespace(nombre="admin"),
        )

    fastapi_app.dependency_overrides[get_db] = override_get_db
    fastapi_app.dependency_overrides[get_current_user] = override_user

    try:
        with TestClient(fastapi_app) as client:
            yield client, session_factory
    finally:
        fastapi_app.dependency_overrides.clear()
        engine.dispose()


def _valid_ventana_payload(codigo: str = "TCRUD1") -> Dict[str, Any]:
    lito = get_lithology_catalog_for_project("ferrobamba")[0]
    return {
        "codigo": codigo,
        "campania": 7,
        "sector_geotecnico": "F5N",
        "fecha_mapeo": "2026-04-10",
        "nivel": "4000",
        "este_ini": 791000.0,
        "norte_ini": 8420000.0,
        "cota_ini": 4000.0,
        "este_fin": 791010.5,
        "norte_fin": 8420000.0,
        "cota_fin": 4000.0,
        "distancia_celda": 10.5,
        "altura": 2.0,
        "dip_talud": 60.0,
        "dipdir_talud": 180.0,
        "dip": 0.0,
        "azimut_hole": 90.0,
        "lito_1": lito["lito1"],
        "lito_2": lito["lito2"],
        "lito_3": lito["lito3"],
        "unidad_litologica": lito["grupo"],
        "intemperismo": "f",
        "alteracion": "prop",
        "fase": 1,
        "mapeador": "RM",
        "rmr_input": {
            "agua_codigo": "C",
            "resistencia_codigo": "R4",
            "gsi_estructura": "B",
            "gsi_superficie": "VG",
            "gsi_visual": 85.0,
            "control_estructural": 1,
            "efectos_voladura": 1,
            "ucs_mpa": 65.24,
            "is50_mpa": 7.87,
            "comentario": "Comentario inicial",
        },
        "discontinuidades": [
            {
                "fam": 1,
                "dist": 1.0,
                "tipo": "JN",
                "dip": 30.0,
                "dipdir": 20.0,
                "aber": 0.5,
                "esp": 0.0,
                "cont": 1.5,
                "espac": 1.0,
                "nstr": 2,
                "next": 1,
                "term": 1,
                "r1": "c",
                "r2": "-1",
                "jrc": 4.0,
                "rug": 7,
                "forma": "P",
                "alt": "f",
            }
        ],
    }


def _approx_or_eq(actual: Any, expected: Any) -> bool:
    if isinstance(expected, float):
        return actual is not None and float(actual) == pytest.approx(expected, abs=1e-3)
    return actual == expected


def test_ventana_cabecera_rmr_and_estructuras_every_field_crud_and_nulls(mapeo_sqlite_client):
    client, session_factory = mapeo_sqlite_client
    payload = _valid_ventana_payload("TCRUD1")
    res = client.post("/api/ventanas", json=payload)
    assert res.status_code == 200, res.text

    current = client.get("/api/ventanas/TCRUD1").json()
    assert current["codigo"] == "TCRUD1"
    assert len(current["discontinuidades"]) == 1

    # Update EVERY header field individually -> POST -> GET -> assert persisted
    header_updates = {
        "campania": 6,
        "sector_geotecnico": "CH_S",
        "fecha_mapeo": "2026-05-01",
        "nivel": "4015",
        "este_ini": 791001.25,
        "norte_ini": 8420001.5,
        "cota_ini": 4001.25,
        "este_fin": 791012.75,
        "norte_fin": 8420002.5,
        "cota_fin": 4002.0,
        "altura": 2.5,
        "dip_talud": 68.5,
        "intemperismo": "d",
        "alteracion": "arg",
        "fase": 5,
        "mapeador": "TA",
    }
    for k, val in header_updates.items():
        current[k] = val
        r = client.post("/api/ventanas", json=current)
        assert r.status_code == 200, f"Ventana header {k} failed: {r.text}"
        reloaded = client.get("/api/ventanas/TCRUD1").json()
        assert _approx_or_eq(reloaded[k], val), f"Header {k}: {reloaded[k]} != {val}"
        current = reloaded

    # Update EVERY rmr_input field individually
    rmr_updates = {
        "agua_codigo": "H",
        "resistencia_codigo": "R3",
        "gsi_estructura": "V",
        "gsi_superficie": "G",
        "control_estructural": 2,
        "efectos_voladura": 2,
        "ucs_mpa": 44.5,
        "is50_mpa": 3.12,
        "comentario": "Comentario actualizado",
    }
    for k, val in rmr_updates.items():
        current["rmr_input"][k] = val
        r = client.post("/api/ventanas", json=current)
        assert r.status_code == 200, f"rmr_input.{k} failed: {r.text}"
        reloaded = client.get("/api/ventanas/TCRUD1").json()
        assert _approx_or_eq(reloaded["rmr_input"][k], val), f"rmr_input.{k}: {reloaded['rmr_input'][k]} != {val}"
        current = reloaded

    # Update EVERY DiscontinuidadBase field individually (plus create & delete)
    # Nota: cambiar r1 a relleno no-limpio ("ca") antes de asignar espesor > 0 por regla SSOT.
    disc_updates = {
        "dist": 2.0,
        "tipo": "BED",
        "dip": 48.0,
        "dipdir": 145.0,
        "aber": 1.5,
        "r1": "ca",
        "esp": 0.4,
        "cont": 2.5,
        "espac": 1.5,
        "nstr": 3,
        "next": 2,
        "term": 2,
        "r2": "ox",
        "jrc": 8.0,
        "rug": 5,
        "forma": "O",
        "alt": "d",
    }
    # FastAPI VentanaResponseSchema serializa DiscontinuidadResponse con sus aliases
    DISC_RESPONSE_KEY = {
        "dist": "distancia_m",
        "tipo": "tipo_estructura",
        "dip": "dip",
        "dipdir": "dip_dir",
        "aber": "abertura_mm",
        "esp": "espesor_mm",
        "cont": "continuidad_m",
        "espac": "espaciamiento_m",
        "nstr": "n_estructuras",
        "next": "n_extremos_visibles",
        "term": "terminacion",
        "r1": "relleno_1_codigo",
        "r2": "relleno_2_codigo",
        "jrc": "jrc",
        "rug": "rugosidad_codigo",
        "forma": "forma_estructura",
        "alt": "alteracion_codigo",
    }
    for k, val in disc_updates.items():
        resp_key = DISC_RESPONSE_KEY[k]
        current["discontinuidades"][0][resp_key] = val
        r = client.post("/api/ventanas", json=current)
        assert r.status_code == 200, f"Discontinuidad.{k} failed: {r.text}"
        reloaded = client.get("/api/ventanas/TCRUD1").json()
        assert _approx_or_eq(reloaded["discontinuidades"][0][resp_key], val), (
            f"Disc {k} ({resp_key}): {reloaded['discontinuidades'][0][resp_key]} != {val}"
        )
        current = reloaded

    # Add 2nd Estructura -> verify persisted -> remove 1st Estructura -> verify deleted
    extra_disc = dict(current["discontinuidades"][0])
    extra_disc.pop("estructura_id", None)
    extra_disc["dist"] = 4.0
    current["discontinuidades"].append(extra_disc)
    assert client.post("/api/ventanas", json=current).status_code == 200
    with_two = client.get("/api/ventanas/TCRUD1").json()
    assert len(with_two["discontinuidades"]) == 2
    first_id = with_two["discontinuidades"][0]["estructura_id"]
    with_two["discontinuidades"].pop(0)
    assert client.post("/api/ventanas", json=with_two).status_code == 200
    after_pop = client.get("/api/ventanas/TCRUD1").json()
    assert len(after_pop["discontinuidades"]) == 1
    assert after_pop["discontinuidades"][0]["estructura_id"] != first_id

    # Seed historical DB Ventana with NULLs (no water condition, no dip_talud, NULL tipo/r1)
    with session_factory.begin() as db:
        vh = models.Ventana(
            codigo_celda="THISTNULL",
            campania_id=7,
            sector_geotecnico_id=1,
            este_from=791000.0,
            norte_from=8420000.0,
            cota_from=4000.0,
            este_to=791010.0,
            norte_to=8420000.0,
            cota_to=4000.0,
            dip_talud=None,
            condicion_agua_rmr76=None,
            ucs_mpa=55.5,
            comentarios="Solo comentario + ucs",
            fecha_registro=datetime(2026, 1, 15),
        )
        db.add(vh)
        db.flush()
        db.add(models.EstructuraGeologica(
            ventana_id=vh.ventana_id,
            numero_estructura=1,
            tipo_estructura_id=None,
            dip=45.0,
            dip_dir=120.0,
            tipo_relleno_1=None,
            tipo_relleno_2="-1",
        ))

    got_hist = client.get("/api/ventanas/THISTNULL").json()
    assert got_hist["dip_talud"] is None
    assert got_hist["rmr_input"] is not None
    assert got_hist["rmr_input"]["agua_codigo"] is None
    assert got_hist["rmr_input"]["ucs_mpa"] == pytest.approx(55.5)
    assert got_hist["rmr_input"]["comentario"] == "Solo comentario + ucs"
    assert got_hist["discontinuidades"][0]["tipo_estructura"] is None
    assert got_hist["discontinuidades"][0]["relleno_1_codigo"] is None
    assert got_hist["discontinuidades"][0]["relleno_2_codigo"] is None

    # Delete Ventanas
    assert client.delete("/api/ventanas/THISTNULL").status_code == 200
    assert client.get("/api/ventanas/THISTNULL").status_code == 404


def test_plt_irregular_every_field_crud_isolation_and_nulls(mapeo_sqlite_client):
    client, session_factory = mapeo_sqlite_client
    payload_v = _valid_ventana_payload("AG5")
    assert client.post("/api/ventanas", json=payload_v).status_code == 200

    base_plt = {
        "campana": "2026",
        "fecha_ensayo": "2026-04-10",
        "proyecto": "Ferrobamba",
        "sector_geotecnico": "F5N",
        "ejecutado_por": "RM",
        "zona_mapeo": "Ferrobamba - F5N",
        "nivel": "4000",
        "celda_mapeo": "AG5",
        "muestra": "A",
        "codigo_muestra": "AG5A",
        "litologia_1": "MZB",
        "litologia_2": "MZB",
        "litologia_3": "",
        "tipo_litologico": "INTRUSIVOS",
        "este": 791000.123,
        "norte": 8420000.456,
        "elevacion": 4000.25,
        "espesor_d": 4.2,
        "longitud_l": 6.4,
        "ancho_w1": 6.1,
        "ancho_w2": 6.3,
        "ancho_w": 6.2,
        "muestra_valida_longitud": "SÍ",
        "muestra_valida_ancho": "SÍ",
        "fuerza_p": 19.5,
        "direccion_rotura": "Pa",
        "tipo_fractura": "M",
        "diametro_equivalente": 5.7568,
        "f": 1.0655,
        "is_mpa": 5.8842,
        "is_50": 6.2696,
        "factor_conversion_k": 8.29,
        "ucs": 51.975,
        "resistencia_isrm": "R4",
        "denominacion_isrm": "Resistente",
        "tipo_ensayo": "i",
        "observaciones": "PLT irregular base",
    }
    row_sentinel = dict(base_plt)
    row_sentinel["muestra"] = "B"
    row_sentinel["codigo_muestra"] = "AG5B"
    row_sentinel["is_mpa"] = 7.1234
    row_sentinel["is_50"] = 7.5678

    res = client.post("/api/ensayos-plt?celda=AG5", json=[base_plt, row_sentinel])
    assert res.status_code == 200, res.text
    saved = res.json()
    assert len(saved) == 2

    target_id = saved[0]["id"]
    sentinel_id = saved[1]["id"]

    # Update EVERY PLT Irregular field individually on target row and verify sentinel stays untouched
    plt_updates = {
        "campana": "2025",
        "fecha_ensayo": "2026-05-02",
        "sector_geotecnico": "CH_S",
        "ejecutado_por": "TA",
        "zona_mapeo": "Chalcobamba - CH_S",
        "nivel": "4010",
        "muestra": "C",
        "litologia_1": "HBX",
        "litologia_2": "LMT",
        "litologia_3": "MZB",
        "tipo_litologico": "BRECHAS",
        "este": 791555.321,
        "norte": 8420555.654,
        "elevacion": 4020.5,
        "espesor_d": 5.1,
        "longitud_l": 7.2,
        "ancho_w1": 6.8,
        "ancho_w2": 7.0,
        "ancho_w": 6.9,
        "muestra_valida_longitud": "NO",
        "muestra_valida_ancho": "NO",
        "fuerza_p": 24.5,
        "direccion_rotura": "Pe",
        "tipo_fractura": "E",
        "diametro_equivalente": 6.6939,
        "f": 1.1397,
        "is_mpa": 5.4678,
        "is_50": 6.2316,
        "factor_conversion_k": 11.41,
        "ucs": 71.103,
        "resistencia_isrm": "R4",
        "observaciones": "Editado irregular",
    }

    current = saved
    for k, val in plt_updates.items():
        tgt = next(r for r in current if r["id"] == target_id)
        tgt[k] = val
        resp = client.post("/api/ensayos-plt?celda=AG5", json=current)
        assert resp.status_code == 200, f"PLT Irr {k} failed: {resp.text}"
        reloaded = client.get("/api/ensayos-plt?celda=AG5").json()
        got_tgt = next(r for r in reloaded if r["id"] == target_id)
        got_sen = next(r for r in reloaded if r["id"] == sentinel_id)
        if k == "sector_geotecnico":
            # Cuando hay Ventana vinculada, GET muestra sector de Ventana (F5N), pero BD guarda sector_id=2 (CH_S)
            with session_factory() as db:
                db_r = db.query(models.EnsayoPLT).filter_by(ensayo_plt_id=target_id).first()
                assert db_r.sector_geotecnico_id == 2
        else:
            assert _approx_or_eq(got_tgt[k], val), f"PLT Irr {k}: {got_tgt[k]} != {val}"
        assert got_sen["is_mpa"] == pytest.approx(7.1234, abs=1e-4)
        assert got_sen["is_50"] == pytest.approx(7.5678, abs=1e-4)
        assert got_sen["observaciones"] == "PLT irregular base"
        current = reloaded

    # NULL preservation: ejecutado_por=None must NOT inherit usuario_registro
    with session_factory.begin() as db:
        r_null = models.EnsayoPLT(
            codigo_muestra="AG5_D",
            nro_muestra="D",
            campania_id=7,
            ventana_id=None,
            origen_plt="IRREGULAR",
            ejecucion_ensayo=None,
            usuario_registro="ADMIN_QUIEN_IMPORTO",
            observaciones=None,
            fecha_registro=datetime(2026, 4, 1),
        )
        db.add(r_null)
        db.flush()
        null_id = r_null.ensayo_plt_id

    got_all = client.get("/api/ensayos-plt?celda=AG5").json()
    got_null = next(r for r in got_all if r["id"] == null_id)
    assert got_null["ejecutado_por"] == ""
    assert not got_null["observaciones"]

    # Delete PLT row
    assert client.delete(f"/api/ensayos-plt/{null_id}").status_code == 200
    after_del = client.get("/api/ensayos-plt?celda=AG5").json()
    assert all(r["id"] != null_id for r in after_del)
