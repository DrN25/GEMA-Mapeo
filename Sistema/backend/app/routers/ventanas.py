"""
routers/ventanas.py — Alineado a GEMA (SQL Server)

Novedades vs versión anterior:
- Sin sync_to_ventanas_final (tabla eliminada — schema GEMA no la tiene)
- Lookup códigos string → IDs FK usando GEMA (cached en sesión por request)
- Patrón Hybrid Cache Writable: backend recalcula sub-ratings, no confía en UI
- IDs gestionados por IDENTITY de SQL Server (sin MAX(id)+1)
- Foto upload mantenido; PLT eliminado (offline)
"""
import os
import io
import re
import math
import time
import json
import shutil
import openpyxl
from datetime import date, datetime
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, selectinload, attributes
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy import func, or_, case

from app.database import get_db
from app import models, schemas, calculator
from app.core.catalogs import LITHOLOGY_CLASSIFICATION
from app.core.catalog_cache import get_cached_catalog, invalidate_catalog, set_if_changed
from app.core.audit import apply_audit
from app.auth.dependencies import require_role

router = APIRouter()
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
uploads_dir = os.path.join(BASE_DIR, "uploads")


# ============================================================================
# HELPERS — Lookup códigos → IDs en GEMA (cache por request)
# ============================================================================

class GEMACatalogResolver:
    """
    Resuelve codigos string -> IDs FK leyendo catalogos de GEMA.
    Estrategia de 2 niveles:
      Grupo A (Litologia, TipoEstructura, UnidadLitologica): NULL si no existe o inferir
      Grupo B (Sector, Geotecnico): Crear en GEMA si no existe
    Mantiene cache en sesion por request.
    """
    def __init__(self, db: Session):
        self.db = db
        self._cache: Dict[str, Dict[str, int]] = {}

    def _load(self, model_cls, pk_attr: str, code_attr: str, cache_key: str) -> Dict[str, int]:
        if cache_key in self._cache:
            return self._cache[cache_key]
        m = get_cached_catalog(
            self.db,
            f"fwd:{cache_key}",
            lambda: {
                str(getattr(r, code_attr)).strip().upper(): getattr(r, pk_attr)
                for r in self.db.query(model_cls).all()
            },
        )
        self._cache[cache_key] = m
        return m

    def reverse_map(self, model_cls, pk_attr: str, code_attr: str, cache_key: str) -> Dict[int, Any]:
        return get_cached_catalog(
            self.db,
            f"rev:{cache_key}",
            lambda: {
                getattr(r, pk_attr): getattr(r, code_attr)
                for r in self.db.query(model_cls).all()
            },
        )

    # ==================== GRUPO A: NULL si no existe ====================

    def litologia_id(self, codigo: Optional[str]) -> Optional[int]:
        if not codigo: return None
        m = self._load(models.Litologia, "litologia_id", "codigo", "litologias")
        code_clean = codigo.strip().upper()
        if code_clean in m:
            return m[code_clean]
        # Synonym fallbacks
        syns = {
            "LMT_S2": "LMT_S", "LMT_S3": "LMT_S3", "LMT_S4": "LMT_S4",
            "SKARN": "GSK", "SKARN_G": "GSK", "SKARN_P": "PSK",
            "MZB/P": "MZB_P", "MZM/M": "MZM_M", "MZM/F": "MZM_F",
            "ENDO": "ENDO", "ENDOSKARN": "ENDOSKARN"
        }
        target = syns.get(code_clean)
        if target and target in m:
            return m[target]
        return None

    def tipo_estructura_id(self, codigo: Optional[str]) -> Optional[int]:
        if not codigo: return None
        m = self._load(models.TipoEstructura, "tipo_estructura_id", "codigo", "tipos_estructura")
        code_clean = codigo.strip().upper()
        if code_clean in ("J", "JS"): code_clean = "JN"
        if code_clean == "DQ":
            # DB might have 'Dq' or 'DQ'
            return m.get("DQ") or m.get("DQ")
        return m.get(code_clean)

    def unidad_litologica_id(self, codigo: Optional[str]) -> Optional[int]:
        if not codigo: return None
        code_clean = codigo.strip().upper()
        syns = {
            "SEDIMENTARIOS": "SEDIMENTARIAS",
            "SEDIMENTARIO": "SEDIMENTARIAS",
            "SEDIMENTARIA": "SEDIMENTARIAS",
            "INTRUSIVA": "INTRUSIVOS",
            "INTRUSIVAS": "INTRUSIVOS",
            "INTRUSIVO": "INTRUSIVOS",
            "METAMORFICO": "METAMORFICAS",
            "METAMORFICOS": "METAMORFICAS",
            "METAMORFICA": "METAMORFICAS",
            "BRECHA": "BRECHAS",
        }
        target = syns.get(code_clean, code_clean)
        m = self._load(models.UnidadLitologica, "unidad_id", "codigo", "unidades")
        return m.get(target) or m.get(code_clean)

    def infer_unidad_id_from_lito(self, lito_code: Optional[str]) -> Optional[int]:
        if not lito_code: return None
        code_up = lito_code.strip().upper()
        match = next(
            (item for item in LITHOLOGY_CLASSIFICATION if item["lito1"].upper() == code_up or item["lito2"].upper() == code_up or item["lito3"].upper() == code_up),
            None
        )
        if match and match.get("grupo"):
            return self.unidad_litologica_id(match["grupo"])
        return None

    # ==================== GRUPO B: crear en GEMA si no existe ====================

    def sector_id(self, codigo: Optional[str]) -> Optional[int]:
        if not codigo: return None
        m = self._load(models.SectorGeotecnico, "sector_id", "codigo", "sectores")
        code_up = codigo.strip().upper()
        if code_up in m:
            return m[code_up]
        # No existe -> crear
        nuevo = models.SectorGeotecnico(
            codigo=code_up, nombre=code_up,
            proyecto="Ferrobamba", estado="Activo"
        )
        self.db.add(nuevo)
        self.db.flush()
        invalidate_catalog(self.db, "fwd:sectores", "rev:sectores", "plt_sector_map")
        self._cache.pop("sectores", None)
        return nuevo.sector_id

    def geotecnico_id(self, codigo: Optional[str]) -> Optional[int]:
        if not codigo: return None
        m = self._load(models.Geotecnico, "geotecnico_id", "nombre", "geotecnicos")
        code_up = codigo.strip().upper()
        if code_up in m:
            return m[code_up]
        # No existe -> crear
        nuevo = models.Geotecnico(
            nombre=code_up, estado="Activo"
        )
        self.db.add(nuevo)
        self.db.flush()
        invalidate_catalog(self.db, "fwd:geotecnicos", "rev:geotecnicos")
        self._cache.pop("geotecnicos", None)
        return nuevo.geotecnico_id

    # ==================== CAMPAÑAS ====================

    def _campanias_rows(self):
        return get_cached_catalog(
            self.db,
            "campanias_rows",
            lambda: [
                (r.campania_id, (r.nombre or "").lower())
                for r in self.db.query(models.Campania).all()
            ],
        )

    def resolve_campania_id(self, value: Any) -> Optional[int]:
        if not value:
            return None
        val_str = str(value).strip().lower()
        rows = self._campanias_rows()
        try:
            val_int = int(val_str)
            for cid, _ in rows:
                if cid == val_int:
                    return cid
        except ValueError:
            pass
        # Buscar por coincidencia de año o texto (ej. 2021 -> Campaña 2021)
        for cid, nombre in rows:
            if val_str in nombre:
                return cid
        # Fallback a Campaña 2026 (7) o primera disponible
        return rows[0][0] if rows else 1

    def campania_id(self, value: Any) -> bool:
        return self.resolve_campania_id(value) is not None


# ============================================================================
# HELPERS — Serialización ORM → API (IDs → códigos)
# ============================================================================

def serialize_ventana(v: models.Ventana, db: Session) -> schemas.VentanaResponseSchema:
    resolver = GEMACatalogResolver(db)
    tipos_map = resolver.reverse_map(models.TipoEstructura, "tipo_estructura_id", "codigo", "tipos_estructura")
    litos_rev = resolver.reverse_map(models.Litologia, "litologia_id", "codigo", "litologias")
    unidades_rev = resolver.reverse_map(models.UnidadLitologica, "unidad_id", "codigo", "unidades")
    sectores_rev = resolver.reverse_map(models.SectorGeotecnico, "sector_id", "codigo", "sectores")
    geotecnicos_rev = resolver.reverse_map(models.Geotecnico, "geotecnico_id", "nombre", "geotecnicos")

    def _to_int(val):
        if val is None:
            return None
        try:
            return int(float(str(val)))
        except (ValueError, TypeError):
            return None

    def _to_float(val):
        if val is None:
            return None
        try:
            return float(val)
        except (ValueError, TypeError):
            return None

    lito1_code = litos_rev.get(v.litologia1_id) if v.litologia1_id else None
    lito2_code = litos_rev.get(v.litologia2_id) if v.litologia2_id else None
    lito3_code = litos_rev.get(v.litologia3_id) if v.litologia3_id else None
    unidad_code = unidades_rev.get(v.unidad_litologica_id) if v.unidad_litologica_id else None
    if unidad_code:
        u_up = unidad_code.strip().upper()
        syns = {
            "SEDIMENTARIAS": "SEDIMENTARIAS",
            "SEDIMENTARIA": "SEDIMENTARIAS",
            "INTRUSIVOS": "INTRUSIVOS",
            "INTRUSIVO": "INTRUSIVOS",
            "METAMORFICAS": "METAMORFICAS",
            "METAMORFICOS": "METAMORFICAS",
            "METAMORFICA": "METAMORFICAS",
            "BRECHAS": "BRECHAS",
            "BRECHA": "BRECHAS",
            "VOLCANICAS": "VOLCANICAS",
            "VOLCANICA": "VOLCANICAS",
        }
        unidad_code = syns.get(u_up, u_up)

    # Inferencia inteligente de unidad litológica si en BD estaba en NULL
    if not unidad_code and lito1_code:
        l1_up = lito1_code.strip().upper()
        match = next(
            (item for item in LITHOLOGY_CLASSIFICATION if item["lito1"].upper() == l1_up or item["lito2"].upper() == l1_up or item["lito3"].upper() == l1_up),
            None
        )
        if match and match.get("grupo"):
            unidad_code = match["grupo"]

    discs = []
    for idx, e in enumerate(v.discontinuidades, start=1):
        num_est = e.numero_estructura if (e.numero_estructura is not None and e.numero_estructura > 0) else idx
        # Agrupación estricta de 3 estructuras por familia (F1=1..3, F2=4..6, F3=7..9)
        fam_computed = math.ceil(num_est / 3.0)
        tipo_codigo = tipos_map.get(e.tipo_estructura_id) if e.tipo_estructura_id else None
        if tipo_codigo == "J" or tipo_codigo == "JS":
            tipo_codigo = "JN"
        discs.append(schemas.DiscontinuidadResponse(
            estructura_id=e.estructura_id,
            fam=fam_computed,
            dist=float(e.distancia_estructura) if e.distancia_estructura is not None else None,
            tipo=tipo_codigo,
            dip=float(e.dip),
            dipdir=float(e.dip_dir),
            aber=float(e.abertura_mm) if e.abertura_mm is not None else None,
            esp=float(e.espesor_mm) if e.espesor_mm is not None else None,
            cont=float(e.continuidad_m) if e.continuidad_m is not None else None,
            espac=float(e.espaciamiento_m) if e.espaciamiento_m is not None else None,
            nstr=e.numero_estructuras,
            next=e.numero_extremos_visibles,
            term=e.terminacion,
            r1=None if (not e.tipo_relleno_1 or str(e.tipo_relleno_1).strip().lower() in ("-1", "-1.0")) else ("c" if str(e.tipo_relleno_1).strip().lower() == "cwf" else str(e.tipo_relleno_1).strip().lower()),
            r2=None if (not e.tipo_relleno_2 or str(e.tipo_relleno_2).strip().lower() in ("-1", "-1.0")) else ("c" if str(e.tipo_relleno_2).strip().lower() == "cwf" else str(e.tipo_relleno_2).strip().lower()),
            jrc=float(e.jrc) if e.jrc is not None else None,
            rug=int(e.rugosidad_estructura) if e.rugosidad_estructura is not None else None,
            forma=e.forma_estructura,
            alt=e.alteracion,
            numero_estructura=e.numero_estructura,
            altR76=_to_float(e.valor_alteracion_cd76),
            relR76=_to_float(e.valor_relleno_cd76),
            contR76=_to_float(e.continuidad_cd76),
            abR76=_to_float(e.abertura_cd76),
            rugR76=_to_float(e.rugosidad_cd76),
            totalR76=_to_float(e.valor_condicion_cd76),
            altR89=_to_float(e.valor_alteracion_cd89),
            relR89=_to_float(e.valor_relleno_cd89),
            contR89=_to_float(e.continuidad_cd89),
            abR89=_to_float(e.abertura_cd89),
            rugR89=_to_float(e.rugosidad_cd89),
            totalR89=_to_float(e.valor_condicion_cd89),
            teta=_to_float(e.teta),
            alfa=_to_float(e.alfa),
            x=_to_float(e.x),
            y=_to_float(e.y),
            z=_to_float(e.z),
        ))

    has_any_rmr = any(
        x is not None
        for x in (
            v.condicion_agua_rmr76,
            v.dureza_rmr76,
            v.gsi_estructura,
            v.gsi_superficie,
            v.gsi_visual_rmr76,
            v.control_estructural_rmr76,
            v.efectos_voladura_rmr76,
            v.ucs_mpa,
            v.is50_mpa,
            v.comentarios,
        )
    )
    rmr_input = None
    if has_any_rmr:
        rmr_input = schemas.VentanaRmrInputBase(
            agua_codigo=v.condicion_agua_rmr76,
            resistencia_codigo=v.dureza_rmr76,
            gsi_estructura=v.gsi_estructura,
            gsi_superficie=v.gsi_superficie,
            gsi_visual=_to_float(v.gsi_visual_rmr76),
            control_estructural=_to_int(v.control_estructural_rmr76),
            efectos_voladura=_to_int(v.efectos_voladura_rmr76),
            ucs_mpa=_to_float(v.ucs_mpa),
            is50_mpa=_to_float(v.is50_mpa),
            comentario=v.comentarios,
        )

    try:
        ix, iy, ic = float(v.este_from), float(v.norte_from), float(v.cota_from)
        fx, fy, fc = float(v.este_to), float(v.norte_to), float(v.cota_to)
        # Solo calcular largo_m si AMBOS extremos son distintos de (0,0,0)
        # para evitar calcular la magnitud del vector desde el origen (coordenadas UTM brutas)
        origin_from = (ix == 0.0 and iy == 0.0 and ic == 0.0)
        origin_to   = (fx == 0.0 and fy == 0.0 and fc == 0.0)
        if not origin_from and not origin_to:
            largo_m = math.sqrt((fx-ix)**2 + (fy-iy)**2 + (fc-ic)**2)
        else:
            largo_m = float(v.distancia_celda) if v.distancia_celda is not None else None
    except Exception:
        largo_m = float(v.distancia_celda) if v.distancia_celda is not None else None

    return schemas.VentanaResponseSchema(
        codigo=v.codigo_celda,
        campania=v.campania_id,
        sector_geotecnico=sectores_rev.get(v.sector_geotecnico_id) if v.sector_geotecnico_id else None,
        fecha_mapeo=v.fecha_mapeo,
        nivel=v.nivel,
        este_ini=float(v.este_from), norte_ini=float(v.norte_from), cota_ini=float(v.cota_from),
        este_fin=float(v.este_to), norte_fin=float(v.norte_to), cota_fin=float(v.cota_to),
        distancia_celda=_to_float(v.distancia_celda),
        altura=_to_float(v.altura),
        dip=_to_float(v.dip),
        azimut_hole=_to_float(v.azimut_hole),
        dip_talud=_to_float(v.dip_talud),
        dipdir_talud=_to_float(v.dip_dir_talud),
        lito_1=lito1_code,
        lito_2=lito2_code,
        lito_3=lito3_code,
        unidad_litologica=unidad_code,
        intemperismo=v.grado_intemperismo,
        alteracion=v.alteracion if hasattr(v, 'alteracion') and v.alteracion is not None else getattr(v, 'altura_mapeo', None),
        altura_mapeo=v.alteracion if hasattr(v, 'alteracion') and v.alteracion is not None else getattr(v, 'altura_mapeo', None),
        fase=v.fase,
        mapeador=geotecnicos_rev.get(v.geotecnico_id) if v.geotecnico_id else None,
        rmr_input=rmr_input,
        agua_r76=_to_float(v.condicion_agua_valor_rmr76),
        agua_r89=_to_float(v.condicion_agua_valor_rmr89),
        resist_r76=_to_float(v.resistencia_estimada_valor_rmr76),
        resist_r89=_to_float(v.resistencia_estimada_valor_rmr89),
        rqd_r76=_to_float(v.rqd_valor_rmr76),
        rqd_r89=_to_float(v.rqd_valor_rmr89),
        rqd_pct=_to_float(v.rqd_rmr76),
        jv=_to_float(v.frecuencia_fracturamiento_rmr76),
        espac_prom=_to_float(v.espaciamiento_promedio_rmr76),
        spacing_r76=_to_float(v.espaciamiento_valor_rmr76),
        spacing_r89=_to_float(v.espaciamiento_valor_rmr89),
        condisc_r76=_to_float(v.condicion_discontinuidad_valor_rmr76),
        condisc_r89=_to_float(v.condicion_discontinuidad_valor_rmr89),
        rmr_76=_to_float(v.rmr76_total),
        rmr_89=_to_float(v.rmr89_total),
        largo_m=largo_m,
        discontinuidades=discs,
    )


def _safe_distancia_celda(value) -> Optional[float]:
    """Cap distancia_celda al rango máximo de Numeric(8,3) = 99999.999 m.
    Si el valor supera ese límite o es negativo, retorna None para evitar
    un DataError de desbordamiento aritmético en SQL Server."""
    if value is None:
        return None
    try:
        v = float(value)
        if v < 0 or v > 99999.999:
            return None
        return round(v, 3)
    except (ValueError, TypeError):
        return None


def calculate_and_persist_subratings(
    db: Session,
    v: models.Ventana,
    *,
    estructuras: Optional[List[models.EstructuraGeologica]] = None,
    tipos_map: Optional[Dict[int, str]] = None,
    flush_db: bool = True,
):
    """Hybrid Cache Writable: recalcular sub-ratings en backend y persistir."""
    try:
        ix = float(v.este_from or 0)
        iy = float(v.norte_from or 0)
        ic = float(v.cota_from or 0)
        fx = float(v.este_to or 0)
        fy = float(v.norte_to or 0)
        fc = float(v.cota_to or 0)
    except (TypeError, ValueError):
        ix = iy = ic = fx = fy = fc = 0.0

    # Solo calcular largo_m si AMBOS extremos son distintos de (0,0,0)
    # para evitar calcular la magnitud del vector desde el origen (coordenadas UTM brutas)
    origin_from = (ix == 0.0 and iy == 0.0 and ic == 0.0)
    origin_to   = (fx == 0.0 and fy == 0.0 and fc == 0.0)
    valid_coords = not origin_from and not origin_to

    header_data = {
        "este_ini": ix if valid_coords else None,
        "norte_ini": iy if valid_coords else None,
        "cota_ini": ic if valid_coords else None,
        "este_fin": fx if valid_coords else None,
        "norte_fin": fy if valid_coords else None,
        "cota_fin": fc if valid_coords else None,
        "largo_m": _safe_distancia_celda(v.distancia_celda),
    }
    rows_data = []
    # Consultar las discontinuidades por ventana_id (NO por la relationship
    # v.discontinuidades): esta puede quedar cacheada vacía cuando los objetos
    # se insertan después de haberla accedido (celdas nuevas) y el cálculo
    # RMR/RQD/espaciamiento terminaría en 0 silenciosamente.
    estructuras = (
        estructuras
        if estructuras is not None
        else db.query(models.EstructuraGeologica)
        .filter(models.EstructuraGeologica.ventana_id == v.ventana_id)
        .all()
    )
    if tipos_map is None:
        tipos_map = get_cached_catalog(
            db,
            "rev:tipos_estructura",
            lambda: {
                t.tipo_estructura_id: t.codigo
                for t in db.query(models.TipoEstructura).all()
            },
        )
    for e in estructuras:
        tipo_codigo = tipos_map.get(e.tipo_estructura_id) if e.tipo_estructura_id else None
        rows_data.append({
            "fam": e.familia_id,
            "dist": float(e.distancia_estructura) if e.distancia_estructura is not None else None,
            "tipo": tipo_codigo,
            "dip": float(e.dip),
            "dipdir": float(e.dip_dir),
            "aber": float(e.abertura_mm) if e.abertura_mm is not None else None,
            "esp": float(e.espesor_mm) if e.espesor_mm is not None else None,
            "cont": float(e.continuidad_m) if e.continuidad_m is not None else None,
            "espac": float(e.espaciamiento_m) if e.espaciamiento_m is not None else 0.5,
            "nstr": e.numero_estructuras,
            "rug": int(e.rugosidad_estructura) if e.rugosidad_estructura is not None else None,
            "alt": e.alteracion,
            "r1": e.tipo_relleno_1,
            "r2": e.tipo_relleno_2,
        })
    rmr_input = {
        "agua_codigo": v.condicion_agua_rmr76,
        "resistencia_codigo": v.dureza_rmr76,
    }

    res = calculator.calculate_geomechanics(header_data, rows_data, rmr_input)

    set_if_changed(v, "condicion_agua_valor_rmr76", res["agua_r76"], numeric=True)
    set_if_changed(v, "condicion_agua_valor_rmr89", res["agua_r89"], numeric=True)
    set_if_changed(v, "resistencia_estimada_valor_rmr76", res["resist_r76"], numeric=True)
    set_if_changed(v, "resistencia_estimada_valor_rmr89", res["resist_r89"], numeric=True)
    set_if_changed(v, "rqd_valor_rmr76", res["rqd_r76"], numeric=True)
    set_if_changed(v, "rqd_valor_rmr89", res["rqd_r89"], numeric=True)
    frec_frac = round((1.0 / res["espac_prom"]) + 1.0, 2) if res.get("espac_prom") and res["espac_prom"] > 0 else 0.0
    set_if_changed(v, "frecuencia_fracturamiento_rmr76", frec_frac, numeric=True)
    set_if_changed(v, "frecuencia_fracturamiento_rmr89", frec_frac, numeric=True)
    set_if_changed(v, "espaciamiento_promedio_rmr76", res["espac_prom"], numeric=True)
    set_if_changed(v, "espaciamiento_promedio_rmr89", res["espac_prom"], numeric=True)
    set_if_changed(v, "espaciamiento_valor_rmr76", res["spacing_r76"], numeric=True)
    set_if_changed(v, "espaciamiento_valor_rmr89", res["spacing_r89"], numeric=True)
    set_if_changed(v, "condicion_discontinuidad_valor_rmr76", res["condisc_r76"], numeric=True)
    set_if_changed(v, "condicion_discontinuidad_valor_rmr89", res["condisc_r89"], numeric=True)
    set_if_changed(v, "rmr76_total", res["rmr_76"], numeric=True)
    set_if_changed(v, "rmr89_total", res["rmr_89"], numeric=True)
    if res["espac_prom"]:
        bloque = res["espac_prom"] ** 3
        set_if_changed(v, "tamano_bloques_rmr76", bloque, numeric=True)
        set_if_changed(v, "tamano_bloques_rmr89", bloque, numeric=True)
    if v.distancia_celda is None and res.get("largo_m"):
        safe_largo = _safe_distancia_celda(res["largo_m"])
        if safe_largo is not None:
            set_if_changed(v, "distancia_celda", safe_largo, numeric=True)

    for r_calc, e in zip(res["rows"], estructuras):
        set_if_changed(e, "valor_alteracion_cd76", r_calc["alt_r76"], numeric=True)
        set_if_changed(e, "valor_alteracion_cd89", r_calc["alt_r89"], numeric=True)
        set_if_changed(e, "valor_relleno_cd76", r_calc["relleno_r76"], numeric=True)
        set_if_changed(e, "valor_relleno_cd89", r_calc["relleno_r89"], numeric=True)
        set_if_changed(e, "continuidad_cd76", r_calc["cont_r76"], numeric=True)
        set_if_changed(e, "continuidad_cd89", r_calc["cont_r89"], numeric=True)
        set_if_changed(e, "abertura_cd76", r_calc["aber_r76"], numeric=True)
        set_if_changed(e, "abertura_cd89", r_calc["aber_r89"], numeric=True)
        set_if_changed(e, "rugosidad_cd76", r_calc["rug_r76"], numeric=True)
        set_if_changed(e, "rugosidad_cd89", r_calc["rug_r89"], numeric=True)
        set_if_changed(e, "valor_condicion_cd76", r_calc["v76"], numeric=True)
        set_if_changed(e, "valor_condicion_cd89", r_calc["v89"], numeric=True)
        set_if_changed(e, "teta", math.degrees(r_calc["teta"]) if r_calc["teta"] else None, numeric=True)
        set_if_changed(e, "alfa", math.degrees(r_calc["alfa"]) if r_calc["alfa"] else None, numeric=True)
        set_if_changed(e, "x", r_calc["wx"], numeric=True)
        set_if_changed(e, "y", r_calc["wy"], numeric=True)
        set_if_changed(e, "z", r_calc["wz"], numeric=True)
    if flush_db:
        db.flush()


# ============================================================================
# ENDPOINTS — CRUD
# ============================================================================

def _apply_ventana_list_filters(
    query,
    *,
    q: Optional[str],
    search_global: bool,
    fecha_desde: Optional[date],
    fecha_hasta: Optional[date],
    sector: Optional[str],
    mapeador: Optional[str],
    campania: Optional[int],
    proyecto: Optional[str],
    anio: Optional[int],
    rmr76: Optional[float],
    rmr89: Optional[float],
    rqd76: Optional[float],
    rqd89: Optional[float],
    gsi: Optional[float],
):
    """Aplica filtros homogéneos tanto al listado paginado como a KPIs de VentanasMapeo."""
    query = (
        query.outerjoin(
            models.SectorGeotecnico,
            models.Ventana.sector_geotecnico_id == models.SectorGeotecnico.sector_id,
        )
        .outerjoin(
            models.Geotecnico,
            models.Ventana.geotecnico_id == models.Geotecnico.geotecnico_id,
        )
        .outerjoin(
            models.Campania,
            models.Ventana.campania_id == models.Campania.campania_id,
        )
    )

    has_q = q and isinstance(q, str) and not q.startswith("Query(") and q.strip()
    if has_q:
        q_clean = q.strip()
        q_terms = [
            models.Ventana.codigo_celda.ilike(f"%{q_clean}%"),
            models.SectorGeotecnico.codigo.ilike(f"%{q_clean}%"),
            models.Geotecnico.nombre.ilike(f"%{q_clean}%"),
            models.Campania.nombre.ilike(f"%{q_clean}%"),
        ]
        if re.fullmatch(r"(19|20)\d{2}", q_clean):
            yr = int(q_clean)
            q_terms.append(
                (models.Ventana.fecha_mapeo >= date(yr, 1, 1))
                & (models.Ventana.fecha_mapeo <= date(yr, 12, 31))
            )
        query = query.filter(or_(*q_terms))
        if not search_global:
            if fecha_desde and isinstance(fecha_desde, date):
                query = query.filter(models.Ventana.fecha_mapeo >= fecha_desde)
            if fecha_hasta and isinstance(fecha_hasta, date):
                query = query.filter(models.Ventana.fecha_mapeo <= fecha_hasta)
    else:
        if fecha_desde and isinstance(fecha_desde, date):
            query = query.filter(models.Ventana.fecha_mapeo >= fecha_desde)
        if fecha_hasta and isinstance(fecha_hasta, date):
            query = query.filter(models.Ventana.fecha_mapeo <= fecha_hasta)

    if anio and isinstance(anio, int):
        query = query.filter(
            or_(
                (models.Ventana.fecha_mapeo >= date(anio, 1, 1))
                & (models.Ventana.fecha_mapeo <= date(anio, 12, 31)),
                models.Campania.nombre.ilike(f"%{anio}%"),
            )
        )

    if proyecto and isinstance(proyecto, str) and not proyecto.startswith("Query("):
        proj_clean = proyecto.strip().lower()
        if proj_clean and proj_clean not in ("todos", "all", "todos los proyectos"):
            query = query.filter(func.lower(models.Ventana.proyecto) == proj_clean)

    if sector and isinstance(sector, str) and not sector.startswith("Query(") and sector.strip():
        query = query.filter(models.SectorGeotecnico.codigo.ilike(f"%{sector.strip()}%"))
    if mapeador and isinstance(mapeador, str) and not mapeador.startswith("Query(") and mapeador.strip():
        query = query.filter(models.Geotecnico.nombre.ilike(f"%{mapeador.strip()}%"))
    if campania and isinstance(campania, int):
        query = query.filter(models.Ventana.campania_id == campania)
    if rmr76 is not None and isinstance(rmr76, (int, float)):
        query = query.filter(models.Ventana.rmr76_total == rmr76)
    if rmr89 is not None and isinstance(rmr89, (int, float)):
        query = query.filter(models.Ventana.rmr89_total == rmr89)
    if rqd76 is not None and isinstance(rqd76, (int, float)):
        query = query.filter(models.Ventana.rqd_rmr76 == rqd76)
    if rqd89 is not None and isinstance(rqd89, (int, float)):
        query = query.filter(models.Ventana.rqd_rmr89 == rqd89)
    if gsi is not None and isinstance(gsi, (int, float)):
        query = query.filter(models.Ventana.gsi_visual_rmr89 == gsi)
    return query


@router.get("/ventanas", response_model=schemas.VentanasPaginatedResponse)
def get_ventanas(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200, alias="page_size"),
    order_by: str = Query(
        "fecha_mapeo",
        pattern="^(fecha_mapeo|codigo_celda|proyecto|sector|plt_count|rmr76_total|rmr89_total|rqd_rmr76|rqd_rmr89|gsi_visual_rmr89)$",
    ),
    order_dir: str = Query("desc", pattern="^(asc|desc)$"),
    fecha_desde: Optional[date] = Query(None),
    fecha_hasta: Optional[date] = Query(None),
    sector: Optional[str] = Query(None),
    mapeador: Optional[str] = Query(None),
    campania: Optional[int] = Query(None),
    proyecto: Optional[str] = Query(None, description="Filtrar por proyecto (Ferrobamba, Chalcobamba)"),
    anio: Optional[int] = Query(None, ge=1900, le=2100, description="Filtrar por año de mapeo o campaña"),
    q: Optional[str] = Query(None, description="Buscar por código de celda, sector, mapeador o año"),
    rmr76: Optional[float] = Query(None, ge=0, le=100, description="RMR 76 exacto"),
    rmr89: Optional[float] = Query(None, ge=0, le=100, description="RMR 89 exacto"),
    rqd76: Optional[float] = Query(None, ge=0, le=100, description="RQD % 76 exacto"),
    rqd89: Optional[float] = Query(None, ge=0, le=100, description="RQD % 89 exacto"),
    gsi: Optional[float] = Query(None, ge=0, le=100, description="GSI visual exacto"),
    search_global: bool = Query(False, description="Ignorar filtro de fecha y buscar en todo el historial"),
    db: Session = Depends(get_db),
):
    # 1. Query base + joins para resolver códigos
    # Eager loading de relaciones para evitar N+1 (SmarterASP limita conexiones).
    query = db.query(models.Ventana).options(
        selectinload(models.Ventana.discontinuidades),
    )

    # 2. Filtros
    has_q = q and isinstance(q, str) and not q.startswith("Query(") and q.strip()
    filter_kwargs = dict(
        q=q,
        search_global=search_global,
        fecha_desde=fecha_desde,
        fecha_hasta=fecha_hasta,
        sector=sector,
        mapeador=mapeador,
        campania=campania,
        proyecto=proyecto,
        anio=anio,
        rmr76=rmr76,
        rmr89=rmr89,
        rqd76=rqd76,
        rqd89=rqd89,
        gsi=gsi,
    )
    query = _apply_ventana_list_filters(query, **filter_kwargs)

    plt_agg = None
    if order_by == "plt_count":
        plt_agg = (
            db.query(
                models.EnsayoPLT.ventana_id.label("vid"),
                func.count(models.EnsayoPLT.ensayo_plt_id).label("plt_count"),
            )
            .filter(models.EnsayoPLT.ventana_id.isnot(None))
            .group_by(models.EnsayoPLT.ventana_id)
            .subquery()
        )
        query = query.outerjoin(plt_agg, plt_agg.c.vid == models.Ventana.ventana_id)

    # 3. Total antes de paginar
    total_filtered = query.count()

    # 4. Ordenamiento con priorización de coincidencia exacta (A1 primero que DA1 o ZA1)
    order_map = {
        "fecha_mapeo": models.Ventana.fecha_mapeo,
        "codigo_celda": models.Ventana.codigo_celda,
        "proyecto": models.Ventana.proyecto,
        "sector": models.SectorGeotecnico.codigo,
        "plt_count": func.coalesce(plt_agg.c.plt_count, 0) if plt_agg is not None else models.Ventana.fecha_mapeo,
        "rmr76_total": models.Ventana.rmr76_total,
        "rmr89_total": models.Ventana.rmr89_total,
        "rqd_rmr76": models.Ventana.rqd_rmr76,
        "rqd_rmr89": models.Ventana.rqd_rmr89,
        "gsi_visual_rmr89": models.Ventana.gsi_visual_rmr89,
    }
    order_col = order_map.get(order_by, models.Ventana.fecha_mapeo)
    order_expr = order_col.asc() if order_dir == "asc" else order_col.desc()

    if has_q:
        q_clean = q.strip().lower()
        exact_order = case(
            (func.lower(models.Ventana.codigo_celda) == q_clean, 0),
            (func.lower(models.Ventana.codigo_celda).like(f"{q_clean}%"), 1),
            else_=2
        )
        query = query.order_by(exact_order, order_expr, models.Ventana.ventana_id.desc())
    else:
        query = query.order_by(order_expr, models.Ventana.ventana_id.desc())

    # 5. Paginación
    total_pages = max(1, (total_filtered + page_size - 1) // page_size)
    items = query.offset((page - 1) * page_size).limit(page_size).all()

    total_global_q = db.query(func.count(models.Ventana.ventana_id))
    if proyecto and isinstance(proyecto, str) and proyecto.strip().lower() not in ("", "todos", "all", "todos los proyectos"):
        total_global_q = total_global_q.filter(func.lower(models.Ventana.proyecto) == proyecto.strip().lower())
    total_global = total_global_q.scalar() or 0

    # 6. KPIs del subconjunto filtrado
    today_d = date.today()
    rqd_expr = func.coalesce(models.Ventana.rqd_rmr76, models.Ventana.rqd_rmr89)
    kpis_query = db.query(
        func.count(models.Ventana.ventana_id),
        func.coalesce(func.sum(models.Ventana.distancia_celda), 0),
        func.coalesce(
            func.sum(
                case(
                    (models.Ventana.fecha_mapeo == today_d, models.Ventana.distancia_celda),
                    else_=0,
                )
            ),
            0,
        ),
        func.avg(case(((rqd_expr >= 0) & (rqd_expr <= 100), rqd_expr), else_=None)),
        func.min(models.Ventana.fecha_mapeo),
        func.max(models.Ventana.fecha_mapeo),
    )
    kpis_query = _apply_ventana_list_filters(kpis_query, **filter_kwargs)

    kpis_row = kpis_query.first()

    # Total ensayos PLT irregulares asociados al subconjunto filtrado.
    # Sin filtros activos, también sumamos los ensayos irregulares históricos sin VentanaID
    # para que el KPI global coincida con el Resumen de Ensayos PLT Irregulares.
    filtered_vid_q = _apply_ventana_list_filters(
        db.query(models.Ventana.ventana_id),
        **filter_kwargs,
    )
    total_plt = (
        db.query(func.count(models.EnsayoPLT.ensayo_plt_id))
        .filter(
            models.EnsayoPLT.origen_plt == "IRREGULAR",
            models.EnsayoPLT.ventana_id.in_(filtered_vid_q),
        )
        .scalar()
        or 0
    )

    def _is_set_str(val) -> bool:
        return bool(val and isinstance(val, str) and not val.startswith("Query(") and val.strip())

    def _is_set_val(val) -> bool:
        return val is not None and not hasattr(val, "default")

    proyecto_filtrado = (
        _is_set_str(proyecto)
        and proyecto.strip().lower() not in ("todos", "all", "todos los proyectos")
    )
    has_window_filter = any([
        proyecto_filtrado,
        bool(has_q),
        _is_set_str(sector),
        _is_set_str(mapeador),
        _is_set_val(fecha_desde),
        _is_set_val(fecha_hasta),
        _is_set_val(campania),
        _is_set_val(anio),
        _is_set_val(rmr76),
        _is_set_val(rmr89),
        _is_set_val(rqd76),
        _is_set_val(rqd89),
        _is_set_val(gsi),
    ])
    plt_sin_ventana = 0
    if not has_window_filter:
        plt_sin_ventana = (
            db.query(func.count(models.EnsayoPLT.ensayo_plt_id))
            .filter(
                models.EnsayoPLT.origen_plt == "IRREGULAR",
                models.EnsayoPLT.ventana_id.is_(None),
            )
            .scalar()
            or 0
        )
        total_plt += plt_sin_ventana

    # Último mapeador en el subconjunto (más reciente)
    last_mapeador = None
    if mapeador and isinstance(mapeador, str) and not mapeador.startswith("Query(") and mapeador.strip():
        last_mapeador = mapeador.strip()
    else:
        last_v = (
            _apply_ventana_list_filters(db.query(models.Ventana.geotecnico_id), **filter_kwargs)
            .filter(models.Ventana.geotecnico_id.isnot(None))
            .order_by(models.Ventana.fecha_mapeo.desc(), models.Ventana.ventana_id.desc())
            .first()
        )
        if last_v and last_v[0]:
            geo = db.query(models.Geotecnico).filter_by(geotecnico_id=last_v[0]).first()
            if geo:
                last_mapeador = geo.nombre

    kpis = schemas.VentanasKPISchema(
        celdas_count=kpis_row[0] or 0,
        total_global=total_global,
        largo_total_m=round(float(kpis_row[1] or 0), 1),
        largo_hoy_m=round(float(kpis_row[2] or 0), 1),
        total_plt=int(total_plt),
        plt_sin_ventana=int(plt_sin_ventana),
        rqd_promedio=round(float(kpis_row[3]), 1) if kpis_row[3] is not None else None,
        mapeador_mas_reciente=last_mapeador,
        fecha_min=kpis_row[4],
        fecha_max=kpis_row[5],
    )

    # 7. Serializar items (información liviana, sin sub-ratings)
    # Precargar catálogos en lote para evitar N+1 (SmarterASP limita conexiones).
    geo_ids = {v.geotecnico_id for v in items if v.geotecnico_id}
    sec_ids = {v.sector_geotecnico_id for v in items if v.sector_geotecnico_id}
    lito_ids = {v.litologia1_id for v in items if v.litologia1_id}
    win_ids = [v.ventana_id for v in items]

    geo_map = {}
    if geo_ids:
        geo_map = {g.geotecnico_id: g.nombre for g in db.query(models.Geotecnico).filter(models.Geotecnico.geotecnico_id.in_(geo_ids)).all()}
    sec_map = {}
    if sec_ids:
        sec_map = {s.sector_id: s.codigo for s in db.query(models.SectorGeotecnico).filter(models.SectorGeotecnico.sector_id.in_(sec_ids)).all()}
    lito_map = {}
    if lito_ids:
        lito_map = {l.litologia_id: l.codigo for l in db.query(models.Litologia).filter(models.Litologia.litologia_id.in_(lito_ids)).all()}
    plt_map = {}
    if win_ids:
        plt_rows = (
            db.query(models.EnsayoPLT.ventana_id, func.count(models.EnsayoPLT.ensayo_plt_id))
            .filter(models.EnsayoPLT.ventana_id.in_(win_ids))
            .group_by(models.EnsayoPLT.ventana_id)
            .all()
        )
        plt_map = {vid: int(cnt) for vid, cnt in plt_rows}

    camp_ids = {v.campania_id for v in items if v.campania_id}
    camp_map = {}
    if camp_ids:
        camp_map = {c.campania_id: c.nombre for c in db.query(models.Campania).filter(models.Campania.campania_id.in_(camp_ids)).all()}

    items_data = []
    for v in items:
        items_data.append(schemas.VentanaListItemSchema(
            codigo=v.codigo_celda,
            proyecto=v.proyecto,
            campania=camp_map.get(v.campania_id),
            fecha_mapeo=v.fecha_mapeo,
            sector_geotecnico=sec_map.get(v.sector_geotecnico_id),
            mapeador=geo_map.get(v.geotecnico_id),
            lito_1=lito_map.get(v.litologia1_id),
            largo_m=float(v.distancia_celda) if v.distancia_celda is not None else None,
            altura_m=float(v.altura) if v.altura is not None else None,
            nivel=v.nivel,
            rmr_76=float(v.rmr76_total) if v.rmr76_total is not None else None,
            rmr_89=float(v.rmr89_total) if v.rmr89_total is not None else None,
            rqd76_pct=float(v.rqd_rmr76) if v.rqd_rmr76 is not None else None,
            rqd89_pct=float(v.rqd_rmr89) if v.rqd_rmr89 is not None else None,
            gsi_visual=float(v.gsi_visual_rmr89) if v.gsi_visual_rmr89 is not None else None,
            discontinuidades_count=len(v.discontinuidades),
            plt_count=plt_map.get(v.ventana_id, 0),
            creado_en=v.fecha_registro,
        ))

    return schemas.VentanasPaginatedResponse(
        items=items_data,
        total=total_global,
        total_filtered=total_filtered,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        kpis=kpis,
    )


@router.get("/filtros/opciones")
def get_filtros_opciones(db: Session = Depends(get_db)):
    """Devuelve catálogos para popular los selects de filtros del Dashboard."""
    sectores = db.query(models.SectorGeotecnico).order_by(models.SectorGeotecnico.codigo).all()
    geotecnicos = db.query(models.Geotecnico).order_by(models.Geotecnico.nombre).all()
    campanias = db.query(models.Campania).order_by(models.Campania.campania_id.desc()).all()
    anios_rows = (
        db.query(func.year(models.Ventana.fecha_mapeo))
        .filter(models.Ventana.fecha_mapeo.isnot(None))
        .distinct()
        .order_by(func.year(models.Ventana.fecha_mapeo).desc())
        .all()
    )
    proyectos_rows = (
        db.query(models.Ventana.proyecto)
        .filter(models.Ventana.proyecto.isnot(None))
        .distinct()
        .order_by(models.Ventana.proyecto)
        .all()
    )
    return {
        "sectores": [{"codigo": s.codigo, "nombre": s.nombre} for s in sectores if s.estado == "Activo"],
        "mapeadores": [{"codigo": g.nombre, "nombre": g.nombre} for g in geotecnicos if g.estado == "Activo"],
        "campanias": [{"id": c.campania_id, "nombre": c.nombre} for c in campanias if c.estado == "Activa"],
        "anios": [int(r[0]) for r in anios_rows if r[0]],
        "proyectos": [r[0] for r in proyectos_rows if r[0]],
    }


class GeotecnicoCreateSchema(schemas.BaseModel):
    nombre: str

@router.post("/geotecnicos")
def create_geotecnico(data: GeotecnicoCreateSchema, db: Session = Depends(get_db)):
    """Crea un nuevo geotécnico/mapeador en la base de datos si no existe."""
    nombre_clean = data.nombre.strip().upper()
    if not nombre_clean:
        raise HTTPException(status_code=400, detail="Nombre de geotécnico requerido")
    existing = db.query(models.Geotecnico).filter(func.upper(models.Geotecnico.nombre) == nombre_clean).first()
    if existing:
        return {"id": existing.geotecnico_id, "nombre": existing.nombre, "created": False}
    nuevo = models.Geotecnico(nombre=nombre_clean, estado="Activo")
    db.add(nuevo)
    db.commit()
    db.refresh(nuevo)
    return {"id": nuevo.geotecnico_id, "nombre": nuevo.nombre, "created": True}


@router.get("/ventanas-check/{codigo}")
@router.get("/ventanas/check-codigo/{codigo}")
def check_codigo_celda(codigo: str, current_codigo: Optional[str] = Query(None), db: Session = Depends(get_db)):
    clean_code = codigo.strip().upper()
    if not clean_code:
        return {"codigo": "", "exists": False, "valid": False}
    
    query = db.query(models.Ventana).filter(models.Ventana.codigo_celda == clean_code)
    if current_codigo:
        query = query.filter(models.Ventana.codigo_celda != current_codigo.strip().upper())
    
    existing = query.first()
    return {
        "codigo": clean_code,
        "exists": existing is not None,
        "valid": True
    }


@router.get("/ventanas/celdas")
def get_all_celdas(db: Session = Depends(get_db)):
    """Lista ligera de TODOS los códigos de celda existentes en BD (sin filtros
    ni paginación). La usa el modal de import PLT para validar destinos."""
    rows = db.query(models.Ventana.codigo_celda).all()
    return sorted({r[0] for r in rows if r[0]})


@router.get("/ventanas/picker")
def get_ventanas_picker(db: Session = Depends(get_db)):
    """Lista compacta de ventanas (codigo, proyecto, sector, nivel, litologias) para pickers interactivos."""
    sec_rows = db.query(models.SectorGeotecnico.sector_id, models.SectorGeotecnico.codigo).all()
    sec_map = {sid: cod for sid, cod in sec_rows if sid is not None}
    lito_rows = db.query(models.Litologia.litologia_id, models.Litologia.codigo).all()
    lito_map = {lid: str(cod).strip() for lid, cod in lito_rows if lid is not None and cod}
    rows = (
        db.query(
            models.Ventana.codigo_celda,
            models.Ventana.proyecto,
            models.Ventana.sector_geotecnico_id,
            models.Ventana.nivel,
            models.Ventana.litologia1_id,
            models.Ventana.litologia2_id,
            models.Ventana.litologia3_id,
        )
        .order_by(models.Ventana.codigo_celda.asc())
        .all()
    )
    out = []
    seen = set()
    for cod, proy, sec_id, nivel, l1_id, l2_id, l3_id in rows:
        if not cod:
            continue
        cu = str(cod).strip()
        if cu in seen:
            continue
        seen.add(cu)
        out.append({
            "codigo": cu,
            "proyecto": str(proy).strip() if proy else None,
            "sector": sec_map.get(sec_id) if sec_id is not None else None,
            "nivel": str(nivel).strip() if nivel is not None else None,
            "lito1": lito_map.get(l1_id) if l1_id is not None else None,
            "lito2": lito_map.get(l2_id) if l2_id is not None else None,
            "lito3": lito_map.get(l3_id) if l3_id is not None else None,
        })
    return out


@router.get("/ventanas/{codigo}", response_model=schemas.VentanaResponseSchema)
def get_ventana(codigo: str, db: Session = Depends(get_db)):
    code_up = codigo.strip().upper()
    v = db.query(models.Ventana).filter_by(codigo_celda=code_up).first()
    if not v:
        raise HTTPException(status_code=404, detail="Ventana no encontrada")
    return serialize_ventana(v, db)


@router.post("/ventanas")
def save_ventana(
    data: schemas.VentanaSaveSchema,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_role(["admin", "mapeador"]))
):
    # Evaluate the exact data to be persisted before catalog resolution can create rows.
    from app.validation.adapters import from_save
    from app.validation.service import evaluate_window
    from app.validation.context import assert_valid, campaign_year
    validation = evaluate_window(from_save(data), operation='window_save', campaign_year=campaign_year(data.campania))
    assert_valid(validation)
    geometry = validation['derived']['geometry']
    if geometry:
        data.dip = data.dip_hw = geometry['dip_hw']
        data.azimut_hole = data.az_hw = geometry['az_hw']
        data.dipdir_talud = geometry['dipdir_talud']
        if data.distancia_celda is None:
            data.distancia_celda = geometry['length_m']
    if data.rmr_input is not None:
        data.rmr_input.gsi_visual = validation['derived']['gsi_visual']
    code_up = data.codigo.strip().upper()
    resolver = GEMACatalogResolver(db)

    # Celdas sin sector: usar el sector "PENDIENTE" (misma convención que el
    # importador de Excel). Si se enviara None, la columna SectorGeotecnicoID
    # (NOT NULL) viola la integridad → 500 → la celda queda pendiente para
    # siempre aunque el guardado de los demás campos haya sido exitoso.
    sector_geotecnico = data.sector_geotecnico or "PENDIENTE"
    sector_id = resolver.sector_id(sector_geotecnico)
    if data.sector_geotecnico and sector_id is None:
        raise HTTPException(status_code=400, detail=f"Sector '{data.sector_geotecnico}' no encontrado en GEMA")
    
    campania_id = resolver.resolve_campania_id(data.campania)
    if not campania_id:
        raise HTTPException(status_code=400, detail=f"Campaña ID {data.campania} no encontrada en GEMA")

    lito1_id = resolver.litologia_id(data.lito_1)
    lito2_id = resolver.litologia_id(data.lito_2)
    lito3_id = resolver.litologia_id(data.lito_3)
    unidad_id = resolver.unidad_litologica_id(data.unidad_litologica)
    if unidad_id is None and data.lito_1:
        unidad_id = resolver.infer_unidad_id_from_lito(data.lito_1)
    geotecnico_id = resolver.geotecnico_id(data.mapeador)

    def clean(val):
        if val in (-1, -1.0, "-1"):
            return None
        return val

    fecha_mapeo_val = data.fecha_mapeo
    if isinstance(fecha_mapeo_val, str):
        s_f = fecha_mapeo_val.strip()
        if not s_f or s_f == "-1":
            fecha_mapeo_val = None
        else:
            try:
                fecha_mapeo_val = datetime.strptime(s_f[:10], "%Y-%m-%d").date()
            except ValueError:
                fecha_mapeo_val = None

    v = (
        db.query(models.Ventana)
        .options(selectinload(models.Ventana.discontinuidades))
        .filter_by(codigo_celda=code_up)
        .first()
    )
    if v and (data.mode or "").strip().lower() == "create":
        raise HTTPException(
            status_code=409,
            detail=f"La celda '{v.codigo_celda}' ya existe en SQL Server.",
        )
    is_new_v = v is None
    v_changed = is_new_v
    raw_alt_zona = data.alteracion or data.altura_mapeo or data.alteracion_codigo
    alt_zona_val = raw_alt_zona.lower().strip() if raw_alt_zona else None
    safe_dist = _safe_distancia_celda(data.distancia_celda)
    altura_val = data.altura if data.altura is not None else data.altura_m
    dip_val = data.dip if data.dip is not None else data.dip_hw
    az_val = data.azimut_hole if data.azimut_hole is not None else data.az_hw
    intemp_val = data.intemperismo or data.intemperismo_codigo

    if v:
        v_changed |= set_if_changed(v, "campania_id", campania_id)
        v_changed |= set_if_changed(v, "sector_geotecnico_id", sector_id)
        v_changed |= set_if_changed(v, "fecha_mapeo", fecha_mapeo_val)
        v_changed |= set_if_changed(v, "nivel", data.nivel)
        v_changed |= set_if_changed(v, "este_from", data.este_ini, numeric=True)
        v_changed |= set_if_changed(v, "norte_from", data.norte_ini, numeric=True)
        v_changed |= set_if_changed(v, "cota_from", data.cota_ini, numeric=True)
        v_changed |= set_if_changed(v, "este_to", data.este_fin, numeric=True)
        v_changed |= set_if_changed(v, "norte_to", data.norte_fin, numeric=True)
        v_changed |= set_if_changed(v, "cota_to", data.cota_fin, numeric=True)
        v_changed |= set_if_changed(v, "distancia_celda", safe_dist, numeric=True)
        v_changed |= set_if_changed(v, "altura", altura_val, numeric=True)
        v_changed |= set_if_changed(v, "dip", dip_val, numeric=True)
        v_changed |= set_if_changed(v, "azimut_hole", az_val, numeric=True)
        v_changed |= set_if_changed(v, "dip_talud", data.dip_talud, numeric=True)
        v_changed |= set_if_changed(v, "dip_dir_talud", data.dipdir_talud, numeric=True)
        v_changed |= set_if_changed(v, "litologia1_id", lito1_id)
        v_changed |= set_if_changed(v, "litologia2_id", lito2_id)
        v_changed |= set_if_changed(v, "litologia3_id", lito3_id)
        v_changed |= set_if_changed(v, "unidad_litologica_id", unidad_id)
        v_changed |= set_if_changed(v, "grado_intemperismo", intemp_val)
        v_changed |= set_if_changed(v, "alteracion", alt_zona_val)
        v_changed |= set_if_changed(v, "fase", data.fase)
        v_changed |= set_if_changed(v, "geotecnico_id", geotecnico_id)
    else:
        v = models.Ventana(
            codigo_celda=code_up, campania_id=campania_id,
            sector_geotecnico_id=sector_id,
            fecha_mapeo=fecha_mapeo_val, nivel=data.nivel,
            este_from=data.este_ini, norte_from=data.norte_ini, cota_from=data.cota_ini,
            este_to=data.este_fin, norte_to=data.norte_fin, cota_to=data.cota_fin,
            distancia_celda=safe_dist,
            altura=altura_val,
            dip=dip_val,
            azimut_hole=az_val,
            dip_talud=data.dip_talud, dip_dir_talud=data.dipdir_talud,
            litologia1_id=lito1_id, litologia2_id=lito2_id, litologia3_id=lito3_id,
            unidad_litologica_id=unidad_id,
            grado_intemperismo=intemp_val,
            alteracion=alt_zona_val,
            fase=data.fase,
            geotecnico_id=geotecnico_id,
        )
        apply_audit(v, current_user, is_new=True)
        db.add(v)
        db.flush()

    if data.rmr_input:
        ctrl_val = str(data.rmr_input.control_estructural) if data.rmr_input.control_estructural is not None else None
        vol_val = str(data.rmr_input.efectos_voladura) if data.rmr_input.efectos_voladura is not None else None
        v_changed |= set_if_changed(v, "condicion_agua_rmr76", data.rmr_input.agua_codigo)
        v_changed |= set_if_changed(v, "condicion_agua_rmr89", data.rmr_input.agua_codigo)
        v_changed |= set_if_changed(v, "dureza_rmr76", data.rmr_input.resistencia_codigo)
        v_changed |= set_if_changed(v, "dureza_rmr89", data.rmr_input.resistencia_codigo)
        v_changed |= set_if_changed(v, "gsi_visual_rmr76", data.rmr_input.gsi_visual, numeric=True)
        v_changed |= set_if_changed(v, "gsi_visual_rmr89", data.rmr_input.gsi_visual, numeric=True)
        v_changed |= set_if_changed(v, "control_estructural_rmr76", ctrl_val)
        v_changed |= set_if_changed(v, "control_estructural_rmr89", ctrl_val)
        v_changed |= set_if_changed(v, "efectos_voladura_rmr76", vol_val)
        v_changed |= set_if_changed(v, "efectos_voladura_rmr89", vol_val)
        v_changed |= set_if_changed(v, "gsi_superficie", data.rmr_input.gsi_superficie)
        v_changed |= set_if_changed(v, "gsi_estructura", data.rmr_input.gsi_estructura)
        v_changed |= set_if_changed(v, "ucs_mpa", data.rmr_input.ucs_mpa, numeric=True)
        v_changed |= set_if_changed(v, "is50_mpa", data.rmr_input.is50_mpa, numeric=True)
        v_changed |= set_if_changed(v, "comentarios", data.rmr_input.comentario)

    def clean_relleno(val):
        if not val or val in ("-1", "-1.0"):
            return None
        v_clean = str(val).strip().lower()
        if v_clean == "cwf":
            return "c"
        return v_clean

    existing_map = {e.estructura_id: e for e in v.discontinuidades}
    existing_by_num = {e.numero_estructura: e for e in v.discontinuidades}
    incoming_ids = set()
    active_estructuras: List[models.EstructuraGeologica] = []
    struct_states = []

    # Paso 1: identificar filas a conservar vs eliminar y evitar choque en UQ_EstructurasGeo_VentanaNumero
    # Primero reservamos todos los estructura_id explícitos para evitar que un fallback por posición secuestre una fila movida.
    explicit_ids = {
        d.estructura_id
        for d in data.discontinuidades
        if d.estructura_id and d.estructura_id in existing_map
    }
    incoming_ids.update(explicit_ids)
    selected_existing = []
    target_nums: List[int] = []
    for idx, d in enumerate(data.discontinuidades, start=1):
        tipo_id = resolver.tipo_estructura_id(d.tipo) if d.tipo and str(d.tipo) not in ("-1", "-1.0") else None
        if d.tipo and str(d.tipo) not in ("-1", "-1.0") and tipo_id is None:
            raise HTTPException(status_code=400, detail=f"Tipo estructura '{d.tipo}' no encontrado en GEMA")
        e = None
        is_new_struct = False
        if d.estructura_id and d.estructura_id in existing_map:
            e = existing_map[d.estructura_id]
        elif not d.estructura_id and idx in existing_by_num:
            cand = existing_by_num[idx]
            if cand.estructura_id not in incoming_ids:
                e = cand
                incoming_ids.add(cand.estructura_id)
        if e is None:
            # NO llamar db.add(e) todavía: los flush() de borrado/renumeración intentarían insertar NumeroEstructura=NULL (error 515)
            e = models.EstructuraGeologica(ventana_id=v.ventana_id)
            is_new_struct = True
        selected_existing.append((idx, d, e, is_new_struct, tipo_id))
        target_nums.append(idx)

    # Eliminar primero filas quitadas + flush para liberar sus NumeroEstructura en SQL Server
    deleted_any = False
    for old_id, e in existing_map.items():
        if old_id not in incoming_ids:
            db.delete(e)
            deleted_any = True
    if deleted_any:
        db.flush()

    # Renumeración en 2 fases con UN solo UPDATE masivo SQL si alguna fila existente cambia de NumeroEstructura
    needs_temp_renum = any(
        (not is_new_s) and (e.numero_estructura != idx)
        for idx, _d, e, is_new_s, _tid in selected_existing
    )
    if needs_temp_renum:
        db.query(models.EstructuraGeologica).filter_by(ventana_id=v.ventana_id).update(
            {models.EstructuraGeologica.numero_estructura: -models.EstructuraGeologica.estructura_id},
            synchronize_session=False,
        )
        for _idx, _d, e, is_new_s, _tid in selected_existing:
            if not is_new_s and e.estructura_id is not None:
                attributes.set_committed_value(e, "numero_estructura", -int(e.estructura_id))

    for idx, d, e, is_new_struct, tipo_id in selected_existing:
        if is_new_struct:
            db.add(e)
        fam_computed = math.ceil(idx / 3.0)
        rug_val = str(d.rug) if d.rug is not None and str(d.rug) not in ("-1", "-1.0") else None
        forma_val = d.forma if d.forma and str(d.forma) not in ("-1", "-1.0") else None
        alt_val = d.alt if d.alt and str(d.alt) not in ("-1", "-1.0") else None

        e_changed = is_new_struct
        e_changed |= set_if_changed(e, "numero_estructura", idx)
        e_changed |= set_if_changed(e, "familia_id", fam_computed)
        e_changed |= set_if_changed(e, "tipo_estructura_id", tipo_id)
        e_changed |= set_if_changed(e, "dip", clean(d.dip), numeric=True)
        e_changed |= set_if_changed(e, "dip_dir", clean(d.dipdir), numeric=True)
        e_changed |= set_if_changed(e, "distancia_estructura", clean(d.dist), numeric=True)
        e_changed |= set_if_changed(e, "abertura_mm", clean(d.aber), numeric=True)
        e_changed |= set_if_changed(e, "espesor_mm", clean(d.esp), numeric=True)
        e_changed |= set_if_changed(e, "continuidad_m", clean(d.cont), numeric=True)
        e_changed |= set_if_changed(e, "espaciamiento_m", clean(d.espac), numeric=True)
        e_changed |= set_if_changed(e, "numero_estructuras", clean(d.nstr))
        e_changed |= set_if_changed(e, "numero_extremos_visibles", clean(d.next))
        e_changed |= set_if_changed(e, "terminacion", clean(d.term))
        e_changed |= set_if_changed(e, "tipo_relleno_1", clean_relleno(d.r1))
        e_changed |= set_if_changed(e, "tipo_relleno_2", clean_relleno(d.r2))
        e_changed |= set_if_changed(e, "jrc", clean(d.jrc), numeric=True)
        e_changed |= set_if_changed(e, "rugosidad_estructura", rug_val)
        e_changed |= set_if_changed(e, "forma_estructura", forma_val)
        e_changed |= set_if_changed(e, "alteracion", alt_val)

        active_estructuras.append(e)
        struct_states.append((e, is_new_struct, e_changed))

    tipos_map = resolver.reverse_map(models.TipoEstructura, "tipo_estructura_id", "codigo", "tipos_estructura")
    calculate_and_persist_subratings(
        db,
        v,
        estructuras=active_estructuras,
        tipos_map=tipos_map,
        flush_db=False,
    )

    any_struct_mutated = deleted_any
    for e, is_new_struct, e_changed in struct_states:
        if is_new_struct or e_changed or db.is_modified(e, include_collections=False):
            apply_audit(e, current_user, is_new=is_new_struct)
            any_struct_mutated = True

    if not is_new_v and (v_changed or any_struct_mutated or db.is_modified(v, include_collections=False)):
        apply_audit(v, current_user, is_new=False)

    try:
        db.commit()
    except DataError as de:
        db.rollback()
        raise HTTPException(
            status_code=422,
            detail=f"Valor excede la longitud o rango numérico permitido en SQL Server: {str(de.orig)}",
        ) from de
    except IntegrityError as ie:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=f"Conflicto de integridad al guardar ventana '{code_up}': {str(ie.orig)}",
        ) from ie
    return {"status": "success", "message": f"Ventana {code_up} guardada en GEMA", "ventana_id": v.ventana_id}


@router.delete("/ventanas/{codigo}")
def delete_ventana(
    codigo: str,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_role(["admin", "mapeador"]))
):
    code_up = codigo.strip().upper()
    v = db.query(models.Ventana).filter_by(codigo_celda=code_up).first()
    if not v:
        raise HTTPException(status_code=404, detail="Ventana no encontrada")
    # Borrar discontinuidades asociadas (la FK no tiene ON DELETE CASCADE)
    for est in list(v.discontinuidades):
        db.delete(est)
    # Borrar ensayos PLT asociados a la ventana (si existen)
    for plt in db.query(models.EnsayoPLT).filter(models.EnsayoPLT.ventana_id == v.ventana_id).all():
        db.delete(plt)
    db.delete(v)
    db.commit()
    try:
        v_dir = _safe_ventana_dir(code_up)
        if os.path.isdir(v_dir):
            shutil.rmtree(v_dir, ignore_errors=True)
    except HTTPException:
        pass
    return {"status": "success", "message": f"Ventana {code_up} eliminada de GEMA"}


@router.put("/ventanas/{codigo}/rename")
def rename_ventana(
    codigo: str,
    payload: Dict[str, str],
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_role(["admin", "mapeador"]))
):
    old_code = codigo.strip().upper()
    new_code = str(payload.get("new_codigo") or "").strip().upper()
    
    if not new_code:
        raise HTTPException(status_code=400, detail="El nuevo nombre de celda no puede estar vacío.")
    if len(new_code) > 20:
        raise HTTPException(status_code=422, detail="El nuevo nombre de celda excede el máximo de 20 caracteres en SQL Server.")
    if not _SAFE_CELDA_RE.match(new_code):
        raise HTTPException(status_code=422, detail="El nuevo nombre de celda contiene caracteres no permitidos.")
    
    if old_code == new_code:
        return {"status": "ok", "message": "El nombre es idéntico, no se requiere cambio.", "old_codigo": old_code, "new_codigo": new_code}
    
    # Verificar si new_code ya existe en la BD SQL Server (case-insensitive)
    exists = db.query(models.Ventana).filter(func.upper(models.Ventana.codigo_celda) == new_code).first()
    if exists:
        raise HTTPException(status_code=409, detail=f"La celda con el código '{new_code}' ya existe en SQL Server.")
    
    v = db.query(models.Ventana).filter(func.upper(models.Ventana.codigo_celda) == old_code).first()
    if not v:
        # Si la celda aún no ha sido persistida en SQL Server (solo existe localmente)
        return {"status": "ok", "message": "Renombrado local completado.", "old_codigo": old_code, "new_codigo": new_code}
    
    try:
        v.codigo_celda = new_code
        # Actualizar CodigoMuestra de los ensayos PLT vinculados que arrancan con el código anterior
        linked_plts = db.query(models.EnsayoPLT).filter(models.EnsayoPLT.ventana_id == v.ventana_id).all()
        for p in linked_plts:
            cm = str(p.codigo_muestra or "").strip()
            if cm.upper().startswith(old_code):
                new_cm = f"{new_code}{cm[len(old_code):]}"
                if len(new_cm) <= 30:
                    p.codigo_muestra = new_cm
        db.commit()
    except DataError as de:
        db.rollback()
        raise HTTPException(status_code=422, detail=f"Código inválido para SQL Server: {str(de.orig)}") from de
    except IntegrityError as ie:
        db.rollback()
        raise HTTPException(status_code=409, detail=f"Conflicto al renombrar celda: {str(ie.orig)}") from ie

    # Renombrar carpeta y archivos de fotos en disco para no dejar enlaces rotos
    try:
        old_dir = _safe_ventana_dir(old_code)
        new_dir = _safe_ventana_dir(new_code)
        if os.path.isdir(old_dir) and not os.path.exists(new_dir):
            os.rename(old_dir, new_dir)
            for fname in os.listdir(new_dir):
                if fname.upper().startswith(f"{old_code}-VENTANA-"):
                    new_fname = f"{new_code}{fname[len(old_code):]}"
                    os.rename(os.path.join(new_dir, fname), os.path.join(new_dir, new_fname))
    except Exception:
        pass
    return {"status": "ok", "message": f"Celda renombrada de '{old_code}' a '{new_code}'.", "old_codigo": old_code, "new_codigo": new_code}


# ============================================================================
# EXPORTAR EXCEL (Basado en Plantilla Maestra)
# ============================================================================

@router.get("/ventanas/{codigo}/exportar")
def exportar_ventana_excel(codigo: str, db: Session = Depends(get_db)):
    """Exporta una ventana existente en BD rellenando la plantilla Excel maestra."""
    code_up = codigo.strip().upper()
    v = db.query(models.Ventana).filter_by(codigo_celda=code_up).first()
    if not v:
        raise HTTPException(status_code=404, detail=f"Ventana {code_up} no encontrada")
    data = serialize_ventana(v, db)
    db.close()

    try:
        from app.services.excel_exporter import export_ventanas_to_excel
        output = export_ventanas_to_excel(data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generando exportación Excel: {str(e)}")

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=mapeo_ventana_{code_up}.xlsx"}
    )


@router.post("/ventanas/exportar-template")
def exportar_ventanas_template_post(payload: Dict[str, Any]):
    """
    Exporta datos de ventana(s) en memoria directamente a la plantilla Excel.
    Acepta:
      - { "items": [ {...}, {...} ] } para múltiples celdas.
      - { "codigo": "...", "excel_data": {...}, "estructuras": [...] }
      - { "header": {...}, "joints": [...] } (formato WindowData de frontend)
    """
    try:
        from app.services.excel_exporter import export_ventanas_to_excel
        items = payload.get("items")
        if items is None:
            items = [payload]

        output = export_ventanas_to_excel(items)

        # Determinar nombre de archivo
        first_code = "VENTANA"
        if items and isinstance(items[0], dict):
            first_code = (
                items[0].get("codigo")
                or items[0].get("codigo_final")
                or (items[0].get("header") or {}).get("celda")
                or (items[0].get("excel_data") or {}).get("codigo")
                or "VENTANA"
            )
        filename = f"mapeo_ventana_{first_code}.xlsx" if len(items) == 1 else "mapeo_ventanas_export.xlsx"

        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generando exportación Excel: {str(e)}")


# ============================================================================
# IMPORTAR EXCEL — Bulk import desde formato BD/ventana compatible con GEMA
# ============================================================================

# ============================================================================
# HELPERS COMPARTIDOS — para save_ventana e importar_excel
# ============================================================================

def _populate_ventana_from_schema(v: models.Ventana, data: schemas.VentanaSaveSchema, resolver: GEMACatalogResolver):
    """Llena los campos de una ventana ORM desde el schema."""
    v.codigo_celda = data.codigo.strip().upper()
    campania_id = data.campania if isinstance(data.campania, int) else 7
    v.campania_id = campania_id if resolver.campania_id(campania_id) else 7
    sector_id = resolver.sector_id(data.sector_geotecnico) if data.sector_geotecnico else None
    v.sector_geotecnico_id = sector_id
    v.fecha_mapeo = data.fecha_mapeo
    v.nivel = data.nivel
    v.este_from = data.este_ini; v.norte_from = data.norte_ini; v.cota_from = data.cota_ini
    v.este_to = data.este_fin; v.norte_to = data.norte_fin; v.cota_to = data.cota_fin
    v.distancia_celda = data.distancia_celda
    v.altura = data.altura if data.altura is not None else data.altura_m
    v.dip = data.dip if data.dip is not None else data.dip_hw
    v.azimut_hole = data.azimut_hole if data.azimut_hole is not None else data.az_hw
    v.dip_talud = data.dip_talud; v.dip_dir_talud = data.dipdir_talud
    v.litologia1_id = resolver.litologia_id(data.lito_1) if data.lito_1 else None
    v.litologia2_id = resolver.litologia_id(data.lito_2) if data.lito_2 else None
    v.litologia3_id = resolver.litologia_id(data.lito_3) if data.lito_3 else None
    v.unidad_litologica_id = resolver.unidad_litologica_id(data.unidad_litologica) if data.unidad_litologica else None
    v.grado_intemperismo = data.intemperismo
    raw_alt_zona = data.alteracion or data.altura_mapeo or data.alteracion_codigo
    v.alteracion = raw_alt_zona.lower().strip() if raw_alt_zona else None
    v.altura_mapeo = data.altura_mapeo
    v.fase = data.fase
    v.geotecnico_id = resolver.geotecnico_id(data.mapeador) if data.mapeador else None
    if data.rmr_input:
        v.condicion_agua_rmr76 = data.rmr_input.agua_codigo
        v.condicion_agua_rmr89 = data.rmr_input.agua_codigo
        v.dureza_rmr76 = data.rmr_input.resistencia_codigo
        v.dureza_rmr89 = data.rmr_input.resistencia_codigo
        v.gsi_visual_rmr76 = data.rmr_input.gsi_visual
        v.gsi_visual_rmr89 = data.rmr_input.gsi_visual
        v.control_estructural_rmr76 = str(data.rmr_input.control_estructural) if data.rmr_input.control_estructural is not None else None
        v.control_estructural_rmr89 = str(data.rmr_input.control_estructural) if data.rmr_input.control_estructural is not None else None
        v.efectos_voladura_rmr76 = str(data.rmr_input.efectos_voladura) if data.rmr_input.efectos_voladura is not None else None
        v.efectos_voladura_rmr89 = str(data.rmr_input.efectos_voladura) if data.rmr_input.efectos_voladura is not None else None
        v.gsi_superficie = data.rmr_input.gsi_superficie
        v.gsi_estructura = data.rmr_input.gsi_estructura
        v.ucs_mpa = data.rmr_input.ucs_mpa
        v.is50_mpa = data.rmr_input.is50_mpa
        v.comentarios = data.rmr_input.comentario


def _populate_discontinuidades(db: Session, v: models.Ventana, discs: List[schemas.DiscontinuidadBase], resolver: GEMACatalogResolver):
    """Inserta discontinuidades en GEMA desde el schema."""
    for idx, d in enumerate(discs, start=1):
        tipo_id = resolver.tipo_estructura_id(d.tipo) if d.tipo and str(d.tipo) not in ("-1", "-1.0") else None
        e = models.EstructuraGeologica(
            ventana_id=v.ventana_id,
            numero_estructura=idx,
            tipo_estructura_id=tipo_id,
            dip=clean(d.dip), dip_dir=clean(d.dipdir),
            distancia_estructura=clean(d.dist),
            abertura_mm=clean(d.aber),
            espesor_mm=clean(d.esp),
            continuidad_m=clean(d.cont),
            espaciamiento_m=clean(d.espac),
            numero_estructuras=clean(d.nstr),
            numero_extremos_visibles=clean(d.next),
            terminacion=clean(d.term),
            tipo_relleno_1=clean_relleno(d.r1),
            tipo_relleno_2=clean_relleno(d.r2),
            jrc=clean(d.jrc),
            rugosidad_estructura=str(d.rug) if d.rug is not None and str(d.rug) not in ("-1", "-1.0") else None,
            forma_estructura=d.forma if d.forma and str(d.forma) not in ("-1", "-1.0") else None,
            alteracion=d.alt if d.alt and str(d.alt) not in ("-1", "-1.0") else None,
            familia_id=d.fam,

            # Proyección 3D
            teta=clean(d.teta),
            alfa=clean(d.alfa),
            x=clean(d.x),
            y=clean(d.y),
            z=clean(d.z),

            # Sub-ratings RMR '76
            valor_alteracion_cd76=clean(d.altR76),
            valor_relleno_cd76=clean(d.relR76),
            continuidad_cd76=clean(d.contR76),
            abertura_cd76=clean(d.abR76),
            rugosidad_cd76=clean(d.rugR76),
            valor_condicion_cd76=clean(d.totalR76),

            # Sub-ratings RMR '89
            valor_alteracion_cd89=clean(d.altR89),
            valor_relleno_cd89=clean(d.relR89),
            continuidad_cd89=clean(d.contR89),
            abertura_cd89=clean(d.abR89),
            rugosidad_cd89=clean(d.rugR89),
            valor_condicion_cd89=clean(d.totalR89),
        )
        db.add(e)
# ============================================================================

_SAFE_CELDA_RE = re.compile(r"^[A-Z0-9_\-\.]+$")
_ALLOWED_PHOTO_EXTS = ["jpg", "jpeg", "png", "webp", "bmp", "gif", "tiff"]


def _safe_ventana_dir(codigo: str) -> str:
    code_up = str(codigo or "").strip().upper()
    if not code_up or ".." in code_up or not _SAFE_CELDA_RE.match(code_up):
        raise HTTPException(status_code=400, detail="Código de celda inválido.")
    base_dir = os.path.realpath(uploads_dir)
    target = os.path.realpath(os.path.join(base_dir, code_up))
    if not target.startswith(base_dir + os.sep):
        raise HTTPException(status_code=400, detail="Ruta de fotografía inválida.")
    return target


@router.post("/ventanas/{codigo}/fotos")
async def upload_foto(
    codigo: str,
    index: int,
    file: UploadFile = File(...),
    current_user: models.Usuario = Depends(require_role(["admin", "mapeador"])),
):
    from fastapi.concurrency import run_in_threadpool

    code_up = codigo.strip().upper()
    dir_path = _safe_ventana_dir(code_up)
    if index < 0 or index > 3:
        raise HTTPException(status_code=400, detail="Índice de fotografía inválido (0-3).")
    ext = file.filename.split(".")[-1].lower() if file.filename and "." in file.filename else ""
    if ext not in _ALLOWED_PHOTO_EXTS:
        raise HTTPException(status_code=400, detail="Formato no soportado.")

    max_bytes = 5 * 1024 * 1024
    chunks = []
    total_read = 0
    while True:
        chunk = await file.read(256 * 1024)
        if not chunk:
            break
        total_read += len(chunk)
        if total_read > max_bytes:
            raise HTTPException(status_code=400, detail="La fotografía excede los 5MB")
        chunks.append(chunk)
    contents = b"".join(chunks)

    new_filename = f"{code_up}-VENTANA-{index + 1}.{ext}"

    def _write_foto():
        os.makedirs(dir_path, exist_ok=True)
        for e in _ALLOWED_PHOTO_EXTS:
            old_path = os.path.join(dir_path, f"foto_{index}.{e}")
            if os.path.exists(old_path):
                os.remove(old_path)
            new_path_diff_ext = os.path.join(dir_path, f"{code_up}-VENTANA-{index + 1}.{e}")
            if os.path.exists(new_path_diff_ext) and e != ext:
                os.remove(new_path_diff_ext)
        file_path = os.path.join(dir_path, new_filename)
        tmp_path = file_path + ".tmp"
        with open(tmp_path, "wb") as f:
            f.write(contents)
        os.replace(tmp_path, file_path)

    await run_in_threadpool(_write_foto)
    return {"status": "success", "url": f"/api/uploads/{code_up}/{new_filename}"}


@router.delete("/ventanas/{codigo}/fotos/{index}")
def delete_foto(
    codigo: str,
    index: int,
    current_user: models.Usuario = Depends(require_role(["admin", "mapeador"])),
):
    code_up = codigo.strip().upper()
    dir_path = _safe_ventana_dir(code_up)
    if index < 0 or index > 3:
        raise HTTPException(status_code=400, detail="Índice de fotografía inválido (0-3).")
    for e in _ALLOWED_PHOTO_EXTS:
        new_path = os.path.join(dir_path, f"{code_up}-VENTANA-{index + 1}.{e}")
        if os.path.exists(new_path): os.remove(new_path)
        old_path = os.path.join(dir_path, f"foto_{index}.{e}")
        if os.path.exists(old_path): os.remove(old_path)
    return {"status": "success"}


@router.post("/ventanas/{codigo}/fotos/meta")
def save_metadata(
    codigo: str,
    data: Dict[str, Any],
    current_user: models.Usuario = Depends(require_role(["admin", "mapeador"])),
):
    code_up = codigo.strip().upper()
    dir_path = _safe_ventana_dir(code_up)
    os.makedirs(dir_path, exist_ok=True)
    meta_path = os.path.join(dir_path, "metadata.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    return {"status": "success"}


@router.get("/ventanas/{codigo}/fotos")
def get_fotos(codigo: str):
    code_up = codigo.strip().upper()
    dir_path = _safe_ventana_dir(code_up)
    photos = ["", "", "", ""]
    captions = ["", "", "", ""]
    if os.path.exists(dir_path):
        meta_path = os.path.join(dir_path, "metadata.json")
        if os.path.exists(meta_path):
            try:
                with open(meta_path, 'r', encoding='utf-8') as f:
                    meta = json.load(f)
                    captions = meta.get("captions", ["", "", "", ""])
            except Exception:
                pass
        for i in range(4):
            found = False
            for e in _ALLOWED_PHOTO_EXTS:
                file_path = os.path.join(dir_path, f"{code_up}-VENTANA-{i+1}.{e}")
                if os.path.exists(file_path):
                    photos[i] = f"/api/uploads/{code_up}/{code_up}-VENTANA-{i+1}.{e}?t={int(time.time())}"
                    found = True
                    break
            if not found:
                for e in _ALLOWED_PHOTO_EXTS:
                    file_path = os.path.join(dir_path, f"foto_{i}.{e}")
                    if os.path.exists(file_path):
                        photos[i] = f"/api/uploads/{code_up}/foto_{i}.{e}?t={int(time.time())}"
                        break
    return {"photos": photos, "captions": captions}
