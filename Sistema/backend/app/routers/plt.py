"""
routers/plt.py — Ensayos PLT Irregulares en SQL Server (plt.EnsayoPLT).
Incluye:
- Consulta y guardado por celda geomecánica (compatible con registros históricos sin VentanaID)
- Resumen global SQL para Dashboard (/ensayos-plt/resumen)
- Explorador paginado con filtros en servidor (/ensayos-plt/search)
- Exportación Excel multi-hoja filtrada (/ensayos-plt/export)
"""
from datetime import date
import io
import math
import re
import statistics
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
import openpyxl
from sqlalchemy import and_, case, desc, func, or_, text
from sqlalchemy.exc import DataError, IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app import models, schemas as s
from app.auth.dependencies import require_role
from app.core.audit import apply_audit
from app.core.catalogs import LITHOLOGY_CLASSIFICATION
from app.core.catalog_cache import get_cached_catalog, set_if_changed
from app.database import get_db

router = APIRouter()

_ISRM_SPECS: Tuple[Tuple[str, str, float, float], ...] = (
    ("Suelo", "Suelo", 0.0, 0.25),
    ("R0", "Extremadamente débil", 0.25, 1.0),
    ("R1", "Muy débil", 1.0, 5.0),
    ("R2", "Débil", 5.0, 25.0),
    ("R3", "Moderadamente resistente", 25.0, 50.0),
    ("R4", "Resistente", 50.0, 100.0),
    ("R5", "Muy resistente", 100.0, 250.0),
    ("R6", "Extremadamente resistente", 250.0, float("inf")),
)

_ISRM_TEXT_ALIASES: Dict[str, str] = {
    "suelo": "Suelo",
    "extremadamente debil": "R0",
    "extremadamente débil": "R0",
    "muy debil": "R1",
    "muy débil": "R1",
    "debil": "R2",
    "débil": "R2",
    "moderadamente resistente": "R3",
    "resistente": "R4",
    "muy resistente": "R5",
    "extremadamente resistente": "R6",
}

_SAMPLE_SUFFIXES = tuple("ABCDEFGHIJKLMNOPQRSTUVWXYZ")


def _resolve_direccion_id(dir_str: Optional[str]) -> Optional[int]:
    if not dir_str or str(dir_str).strip() == "":
        return None
    cleaned = str(dir_str).strip().upper().replace("/", "").replace(".", "")
    if cleaned in ("PA", "PARALELA"):
        return 1
    if cleaned in ("PE", "PERPENDICULAR"):
        return 2
    if cleaned in ("NA", "N/A"):
        return 3
    if cleaned == "PAPE":
        return 5
    return None


def _resolve_tipo_fractura_id(frac_str: Optional[str]) -> Optional[int]:
    if not frac_str or str(frac_str).strip() == "":
        return None
    cleaned = str(frac_str).strip().upper()
    mapping = {
        "M": 1,
        "E": 2,
        "C": 3,
        "M-E": 4,
        "ME": 4,
        "E-M": 5,
        "EM": 5,
    }
    return mapping.get(cleaned)


_FRACTURA_CODE_MAP: Dict[int, str] = {1: "M", 2: "E", 3: "C", 4: "M-E", 5: "E-M"}
_ISRM_ID_TO_CODE: Dict[int, str] = {1: "R0", 2: "R1", 3: "R2", 4: "R3", 5: "R4", 6: "R5", 7: "R6"}
_ISRM_CODE_TO_ID: Dict[str, int] = {v: k for k, v in _ISRM_ID_TO_CODE.items()}
_ISRM_DENOM_BY_CODE: Dict[str, str] = {code: denom for code, denom, _, _ in _ISRM_SPECS}

_LITO_TO_GRUPO: Dict[str, str] = {}
for _item in LITHOLOGY_CLASSIFICATION:
    _grp = str(_item.get("grupo") or "").strip().upper()
    if _grp == "SEDIMENTARIOS":
        _grp = "SEDIMENTARIAS"
    for _k in ("lito1", "lito2", "lito3"):
        _lv = str(_item.get(_k) or "").strip().upper()
        if _lv and _grp and _lv not in _LITO_TO_GRUPO:
            _LITO_TO_GRUPO[_lv] = _grp


def _normalize_grupo_lito(raw: Optional[str], lito_code: Optional[str] = None) -> Optional[str]:
    if not raw:
        return None
    up = str(raw).strip().upper()
    if not up:
        return None
    if up == "SEDIMENTARIOS":
        return "SEDIMENTARIAS"
    if up == "CARBONATOS":
        l_up = (lito_code or "").strip().upper()
        if l_up in ("MBC", "MBL", "GSK", "PSK", "MSK", "ESK"):
            return "METAMORFICAS"
        return "SEDIMENTARIAS"
    if up == "SKARN":
        return "METAMORFICAS"
    if up in ("INTRUSIVOS", "SEDIMENTARIAS", "METAMORFICAS", "BRECHAS", "ENDOSKARN"):
        return up
    return None


def _load_factor_k_catalog(db: Session) -> Dict[int, Tuple[Optional[str], Optional[float]]]:
    """Lee cat.FactorK_PLT si existe en la BD (tolera SQLite en tests unitarios)."""
    def _loader():
        try:
            rows = db.execute(text("SELECT FactorK_ID, UnidadGeotecnica, FactorK, Lito1 FROM cat.FactorK_PLT")).all()
            out: Dict[int, Tuple[Optional[str], Optional[float]]] = {}
            for fk_id, ug, val, lito1 in rows:
                if fk_id is not None:
                    out[int(fk_id)] = (_normalize_grupo_lito(ug, lito1), float(val) if val is not None else None)
            return out
        except SQLAlchemyError:
            return {}

    return get_cached_catalog(db, "plt_factor_k_catalog", _loader)


def _load_res_isrm_catalog(db: Session) -> Dict[int, str]:
    """Lee cat.ResistenciaISRM si existe en la BD (tolera SQLite en tests unitarios)."""
    def _loader():
        try:
            rows = db.execute(text("SELECT ResistenciaISRM_ID, Codigo FROM cat.ResistenciaISRM")).all()
            return {int(rid): str(cod).strip() for rid, cod in rows if rid is not None and cod}
        except SQLAlchemyError:
            return dict(_ISRM_ID_TO_CODE)

    return get_cached_catalog(db, "plt_res_isrm_catalog", _loader)


def _parse_bool_validation(val: Any) -> Optional[bool]:
    if val is None or val == "":
        return None
    if isinstance(val, bool):
        return val
    cleaned = str(val).strip().upper().replace("Í", "I")
    if cleaned in ("SI", "1", "TRUE", "S"):
        return True
    if cleaned in ("NO", "0", "FALSE", "N"):
        return False
    return None


def _extract_year_label(nombre: Optional[str], fallback_id: Any) -> Any:
    if nombre:
        m = re.search(r"(20\d{2})", str(nombre))
        if m:
            return m.group(1)
        return str(nombre).strip()
    return fallback_id


def _normalize_isrm_code(denominacion: Optional[str], ucs: Any) -> Optional[str]:
    if denominacion:
        txt = str(denominacion).strip()
        m = re.match(r"^(Suelo|R[0-6])\b", txt, re.IGNORECASE)
        if m:
            tok = m.group(1)
            return "Suelo" if tok.lower() == "suelo" else tok.upper()
        alias = _ISRM_TEXT_ALIASES.get(txt.lower())
        if alias:
            return alias
    if ucs is not None:
        try:
            u = float(ucs)
            if math.isfinite(u) and u > 0:
                for code, _, lo, hi in _ISRM_SPECS:
                    if u <= hi and (u > lo or code == "Suelo"):
                        return code
                return "R6"
        except (TypeError, ValueError):
            pass
    return None


def _build_cell_clause(db: Session, celda_clean: str):
    """
    Construye filtro seguro por celda geomecánica soportando:
    1) FK VentanaID cuando existe
    2) CodigoMuestra exacto o con sufijo de muestra ('AG57A', 'AG57_A', 'AG57-A')
       para rescatar registros históricos con VentanaID = NULL sin colisionar prefijos numéricos.
    """
    v = (
        db.query(models.Ventana)
        .filter(func.upper(models.Ventana.codigo_celda) == celda_clean)
        .first()
    )
    upper_cod = func.upper(models.EnsayoPLT.codigo_muestra)
    exact_candidates = [celda_clean] + [f"{celda_clean}{ltr}" for ltr in _SAMPLE_SUFFIXES]
    code_clause = or_(
        upper_cod.in_(exact_candidates),
        upper_cod.like(f"{celda_clean}\\_%", escape="\\"),
        upper_cod.like(f"{celda_clean}-%"),
    )
    v_id = getattr(v, "ventana_id", None) if v is not None else None
    if isinstance(v_id, int):
        return or_(models.EnsayoPLT.ventana_id == v_id, code_clause)
    return code_clause


def _extract_id_label_pairs(rows: Any) -> List[Tuple[int, Any]]:
    pairs: List[Tuple[int, Any]] = []
    for row in rows or ():
        if hasattr(row, "ensayo_plt_id"):
            continue
        try:
            k, v = row[0], row[1]
            if isinstance(k, int):
                pairs.append((k, v))
        except (TypeError, KeyError, IndexError):
            continue
    return pairs


def _iter_chunks(items: Any, size: int = 800):
    seq = list(items)
    for i in range(0, len(seq), size):
        yield seq[i : i + size]


def _serialize_plt_rows(sql_rows: List[Any], db: Session) -> List[s.EnsayoPLTSaveSchema]:
    """Convierte filas ORM de plt.EnsayoPLT en esquemas API resolviendo catálogos y VentanaID en lote."""
    if not sql_rows:
        return []

    ventana_ids = {r.ventana_id for r in sql_rows if getattr(r, "ventana_id", None)}
    lito_ids = set()
    sector_ids = set()
    campana_ids = set()
    for r in sql_rows:
        if getattr(r, "litologia1_id", None):
            lito_ids.add(r.litologia1_id)
        if getattr(r, "litologia2_id", None):
            lito_ids.add(r.litologia2_id)
        if getattr(r, "litologia3_id", None):
            lito_ids.add(r.litologia3_id)
        if getattr(r, "sector_geotecnico_id", None):
            sector_ids.add(r.sector_geotecnico_id)
        if getattr(r, "campania_id", None):
            campana_ids.add(r.campania_id)

    ventana_map: Dict[int, Tuple[str, Optional[int], Optional[str]]] = {}
    if ventana_ids:
        for chunk in _iter_chunks(ventana_ids):
            for vid, code, v_sec_id, v_proy in (
                db.query(
                    models.Ventana.ventana_id,
                    models.Ventana.codigo_celda,
                    models.Ventana.sector_geotecnico_id,
                    models.Ventana.proyecto,
                )
                .filter(models.Ventana.ventana_id.in_(chunk))
                .all()
            ):
                ventana_map[vid] = (code, v_sec_id, v_proy)
                if isinstance(v_sec_id, int):
                    sector_ids.add(v_sec_id)

    lito_map: Dict[int, str] = (
        get_cached_catalog(
            db,
            "rev:litologias",
            lambda: {
                lid: code
                for lid, code in _extract_id_label_pairs(
                    db.query(models.Litologia.litologia_id, models.Litologia.codigo).all()
                )
            },
        )
        if lito_ids
        else {}
    )

    sector_map: Dict[int, Tuple[str, Optional[str]]] = (
        get_cached_catalog(
            db,
            "plt_sector_map",
            lambda: {
                sid: (code, s_proy)
                for sid, code, s_proy in (
                    db.query(models.SectorGeotecnico.sector_id, models.SectorGeotecnico.codigo, models.SectorGeotecnico.proyecto).all()
                )
                if isinstance(sid, int)
            },
        )
        if sector_ids
        else {}
    )

    campana_map: Dict[int, str] = (
        get_cached_catalog(
            db,
            "plt_campana_map",
            lambda: {
                cid: str(_extract_year_label(nombre, cid))
                for cid, nombre in _extract_id_label_pairs(
                    db.query(models.Campania.campania_id, models.Campania.nombre).all()
                )
            },
        )
        if campana_ids
        else {}
    )

    fk_catalog = _load_factor_k_catalog(db)
    isrm_id_catalog = _load_res_isrm_catalog(db)

    result: List[s.EnsayoPLTSaveSchema] = []
    for r in sql_rows:
        dir_code = (
            "Pa" if r.direccion_id == 1 else (
                "Pe" if r.direccion_id == 2 else (
                    "NA" if r.direccion_id == 3 else (
                        "Pa/Pe" if r.direccion_id == 5 else ""
                    )
                )
            )
        )
        frac_code = _FRACTURA_CODE_MAP.get(r.tipo_fractura_id or 0, "")

        win_info = ventana_map.get(r.ventana_id) if r.ventana_id else None
        celda_code = win_info[0] if win_info else ""
        if not celda_code and r.codigo_muestra:
            raw_cod = str(r.codigo_muestra).strip()
            nro_m = str(r.nro_muestra).strip() if r.nro_muestra else ""
            if nro_m and len(raw_cod) > len(nro_m) and raw_cod.upper().endswith(nro_m.upper()):
                celda_code = raw_cod[:-len(nro_m)].rstrip("_- ") or raw_cod
            elif "_" in raw_cod:
                celda_code = raw_cod.split("_")[0]
            else:
                celda_code = raw_cod

        eff_sec_id = win_info[1] if (win_info and win_info[1] is not None) else r.sector_geotecnico_id
        sec_info = sector_map.get(eff_sec_id) if eff_sec_id else None
        sector_code = sec_info[0] if sec_info else ""

        proyecto_val = (win_info[2] if win_info else None) or (sec_info[1] if sec_info else None)
        if not proyecto_val and r.zona_muestreo:
            zm_low = str(r.zona_muestreo).lower()
            if "chalco" in zm_low:
                proyecto_val = "Chalcobamba"
            elif "ferro" in zm_low or "fase" in zm_low:
                proyecto_val = "Ferrobamba"

        val_long = "SÍ" if r.muestra_valida_long is True else ("NO" if r.muestra_valida_long is False else None)
        val_ancho = "SÍ" if r.muestra_valida_ancho is True else ("NO" if r.muestra_valida_ancho is False else None)
        ucs_float = float(r.ucs_mpa) if r.ucs_mpa is not None else None
        res_id = getattr(r, "resistencia_isrm_id", None)
        isrm_norm = isrm_id_catalog.get(res_id) if isinstance(res_id, int) else None
        if not isrm_norm:
            isrm_norm = _normalize_isrm_code(r.denominacion_isrm, ucs_float)
        camp_val = campana_map.get(r.campania_id, r.campania_id)

        fk_id = getattr(r, "factor_k_id", None)
        fk_info = fk_catalog.get(fk_id) if isinstance(fk_id, int) else None
        fk_val = float(r.factor_k_valor) if r.factor_k_valor is not None else (fk_info[1] if fk_info else None)
        lito1_code = lito_map.get(r.litologia1_id, "")
        tipo_lito_val = (
            _normalize_grupo_lito(r.tipo_litologico, lito1_code)
            or _normalize_grupo_lito(fk_info[0] if fk_info else None, lito1_code)
            or _LITO_TO_GRUPO.get(lito1_code.upper(), "")
        )

        result.append(
            s.EnsayoPLTSaveSchema(
                id=r.ensayo_plt_id,
                campana=camp_val,
                fecha_ensayo=r.fecha_ensayo,
                proyecto=proyecto_val,
                sector_geotecnico=sector_code,
                ejecutado_por=r.ejecucion_ensayo or "",
                zona_mapeo=r.zona_muestreo or "",
                nivel=r.nivel or "",
                celda_mapeo=celda_code,
                muestra=r.nro_muestra or "",
                codigo_muestra=r.codigo_muestra or "",
                litologia_1=lito1_code,
                litologia_2=lito_map.get(r.litologia2_id, ""),
                litologia_3=lito_map.get(r.litologia3_id, ""),
                tipo_litologico=tipo_lito_val or "",
                este=float(r.coordenada_este) if r.coordenada_este is not None else None,
                norte=float(r.coordenada_norte) if r.coordenada_norte is not None else None,
                elevacion=float(r.elevacion) if r.elevacion is not None else None,
                espesor_d=float(r.espesor_d_cm) if r.espesor_d_cm is not None else None,
                longitud_l=float(r.longitud_l_cm) if r.longitud_l_cm is not None else None,
                ancho_w1=float(r.ancho_w1_cm) if r.ancho_w1_cm is not None else None,
                ancho_w2=float(r.ancho_w2_cm) if r.ancho_w2_cm is not None else None,
                ancho_w=float(r.ancho_w_cm) if r.ancho_w_cm is not None else None,
                muestra_valida_longitud=val_long,
                muestra_valida_ancho=val_ancho,
                fuerza_p=float(r.fuerza_p_kn) if r.fuerza_p_kn is not None else None,
                direccion_rotura=dir_code,
                tipo_fractura=frac_code,
                diametro_equivalente=float(r.diametro_equiv_cm) if r.diametro_equiv_cm is not None else None,
                f=float(r.factor_f) if r.factor_f is not None else None,
                is_mpa=float(r.is_mpa) if r.is_mpa is not None else None,
                is_50=float(r.is50_mpa) if r.is50_mpa is not None else None,
                factor_conversion_k=fk_val,
                ucs=ucs_float,
                resistencia_isrm=isrm_norm or r.denominacion_isrm,
                denominacion_isrm=r.denominacion_isrm,
                tipo_ensayo="i",
                observaciones=r.observaciones,
            )
        )
    return result


def _isrm_sql_filter(isrm_code: str):
    """Construye filtro SQL equivalente a la clasificación ISRM (ID, código, denominación o rango UCS)."""
    code_up = isrm_code.strip().upper()
    if code_up == "SUELO":
        return or_(
            func.upper(models.EnsayoPLT.denominacion_isrm) == "SUELO",
            and_(models.EnsayoPLT.ucs_mpa > 0, models.EnsayoPLT.ucs_mpa <= 0.25),
        )
    res_id = _ISRM_CODE_TO_ID.get(code_up)
    for spec_code, spec_name, lo, hi in _ISRM_SPECS:
        if spec_code.upper() == code_up:
            conds = [
                func.upper(models.EnsayoPLT.denominacion_isrm).like(f"{spec_code}%"),
                func.lower(models.EnsayoPLT.denominacion_isrm) == spec_name.lower(),
            ]
            if res_id is not None:
                conds.append(models.EnsayoPLT.resistencia_isrm_id == res_id)
            if math.isfinite(hi):
                conds.append(and_(models.EnsayoPLT.ucs_mpa > lo, models.EnsayoPLT.ucs_mpa <= hi))
            else:
                conds.append(models.EnsayoPLT.ucs_mpa > lo)
            return or_(*conds)
    return func.upper(models.EnsayoPLT.denominacion_isrm).like(f"%{code_up}%")


def _apply_plt_filters(
    query: Any,
    db: Session,
    *,
    celda: Optional[str] = None,
    q: Optional[str] = None,
    proyecto: Optional[str] = None,
    campana: Optional[str] = None,
    sector: Optional[str] = None,
    lito1: Optional[str] = None,
    tipo_litologico: Optional[str] = None,
    tipo_fractura: Optional[str] = None,
    direccion: Optional[str] = None,
    isrm: Optional[str] = None,
    ucs_min: Optional[float] = None,
    ucs_max: Optional[float] = None,
    is50_min: Optional[float] = None,
    is50_max: Optional[float] = None,
    fecha_desde: Optional[date] = None,
    fecha_hasta: Optional[date] = None,
    solo_validos: bool = False,
):
    query = query.filter(models.EnsayoPLT.origen_plt == "IRREGULAR")

    if celda and celda.strip():
        query = query.filter(_build_cell_clause(db, celda.strip().upper()))

    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.EnsayoPLT.codigo_muestra.ilike(term),
                models.EnsayoPLT.zona_muestreo.ilike(term),
                models.EnsayoPLT.nro_muestra.ilike(term),
                models.EnsayoPLT.ejecucion_ensayo.ilike(term),
            )
        )

    if proyecto and proyecto.strip():
        proy_clean = proyecto.strip()
        sec_subq = (
            db.query(models.SectorGeotecnico.sector_id)
            .filter(models.SectorGeotecnico.proyecto.ilike(f"%{proy_clean}%"))
        )
        win_subq = (
            db.query(models.Ventana.ventana_id)
            .filter(
                or_(
                    models.Ventana.proyecto.ilike(f"%{proy_clean}%"),
                    and_(
                        or_(models.Ventana.proyecto.is_(None), models.Ventana.proyecto == ""),
                        models.Ventana.sector_geotecnico_id.in_(sec_subq),
                    ),
                )
            )
        )
        # Si tiene VentanaID, manda el proyecto de la ventana (evita falsos cruces por UTM/Zona);
        # solo usa SectorGeotecnicoID o ZonaMuestreo cuando VentanaID es NULL.
        null_win_clause = or_(
            models.EnsayoPLT.zona_muestreo.ilike(f"%{proy_clean}%"),
            models.EnsayoPLT.sector_geotecnico_id.in_(sec_subq),
        )
        query = query.filter(
            or_(
                models.EnsayoPLT.ventana_id.in_(win_subq),
                and_(models.EnsayoPLT.ventana_id.is_(None), null_win_clause),
            )
        )

    if campana and campana.strip():
        c_clean = campana.strip()
        camp_rows = db.query(models.Campania).all()
        camp_ids = [
            c.campania_id
            for c in camp_rows
            if c_clean.lower() in str(c.nombre or "").lower() or str(c.campania_id) == c_clean
        ]
        if c_clean.isdigit():
            yr_id = int(c_clean)
            if yr_id not in camp_ids:
                camp_ids.append(yr_id)
        if camp_ids:
            query = query.filter(models.EnsayoPLT.campania_id.in_(camp_ids))
        else:
            query = query.filter(models.EnsayoPLT.campania_id == -999999)

    if sector and sector.strip():
        sec_clean = sector.strip()
        if sec_clean.upper() in ("SIN_VENTANA", "SIN VENTANA", "SIN ASIGNAR"):
            query = query.filter(models.EnsayoPLT.ventana_id.is_(None))
        else:
            sec_subq = db.query(models.SectorGeotecnico.sector_id).filter(
                or_(
                    models.SectorGeotecnico.codigo.ilike(f"%{sec_clean}%"),
                    models.SectorGeotecnico.nombre.ilike(f"%{sec_clean}%"),
                )
            )
            win_subq_sec = db.query(models.Ventana.ventana_id).filter(
                models.Ventana.sector_geotecnico_id.in_(sec_subq)
            )
            query = query.filter(
                or_(
                    models.EnsayoPLT.zona_muestreo.ilike(f"%{sec_clean}%"),
                    models.EnsayoPLT.sector_geotecnico_id.in_(sec_subq),
                    models.EnsayoPLT.ventana_id.in_(win_subq_sec),
                )
            )

    if lito1 and lito1.strip():
        lito_ids = [
            row[0]
            for row in db.query(models.Litologia.litologia_id)
            .filter(func.upper(models.Litologia.codigo) == lito1.strip().upper())
            .all()
        ]
        if lito_ids:
            query = query.filter(models.EnsayoPLT.litologia1_id.in_(lito_ids))
        else:
            query = query.filter(models.EnsayoPLT.litologia1_id == -999999)

    if tipo_litologico and tipo_litologico.strip():
        grp_up = _normalize_grupo_lito(tipo_litologico) or tipo_litologico.strip().upper()
        fk_cat = _load_factor_k_catalog(db)
        matching_fk_ids = [
            fid for fid, (ug, _) in fk_cat.items()
            if ug == grp_up
        ]
        matching_litos = [l for l, g in _LITO_TO_GRUPO.items() if g == grp_up]
        matching_lito_ids = (
            [
                row[0]
                for row in db.query(models.Litologia.litologia_id)
                .filter(func.upper(models.Litologia.codigo).in_(matching_litos))
                .all()
            ]
            if matching_litos
            else []
        )
        tl_clauses = [func.upper(models.EnsayoPLT.tipo_litologico) == grp_up]
        if matching_fk_ids:
            tl_clauses.append(models.EnsayoPLT.factor_k_id.in_(matching_fk_ids))
        if matching_lito_ids:
            tl_clauses.append(
                and_(
                    models.EnsayoPLT.factor_k_id.is_(None),
                    models.EnsayoPLT.litologia1_id.in_(matching_lito_ids),
                )
            )
        query = query.filter(or_(*tl_clauses))

    if tipo_fractura and tipo_fractura.strip():
        tf_up = tipo_fractura.strip().upper()
        if tf_up == "SIN":
            query = query.filter(models.EnsayoPLT.tipo_fractura_id.is_(None))
        else:
            tf_id = _resolve_tipo_fractura_id(tf_up)
            if tf_id is not None:
                query = query.filter(models.EnsayoPLT.tipo_fractura_id == tf_id)

    if direccion and direccion.strip():
        dir_id = _resolve_direccion_id(direccion)
        if dir_id is not None:
            query = query.filter(models.EnsayoPLT.direccion_id == dir_id)

    if isrm and isrm.strip():
        query = query.filter(_isrm_sql_filter(isrm))

    if ucs_min is not None:
        query = query.filter(models.EnsayoPLT.ucs_mpa >= ucs_min)
    if ucs_max is not None:
        query = query.filter(models.EnsayoPLT.ucs_mpa <= ucs_max)
    if is50_min is not None:
        query = query.filter(models.EnsayoPLT.is50_mpa >= is50_min)
    if is50_max is not None:
        query = query.filter(models.EnsayoPLT.is50_mpa <= is50_max)
    if fecha_desde is not None:
        query = query.filter(models.EnsayoPLT.fecha_ensayo >= fecha_desde)
    if fecha_hasta is not None:
        query = query.filter(models.EnsayoPLT.fecha_ensayo <= fecha_hasta)
    if solo_validos:
        query = query.filter(
            models.EnsayoPLT.muestra_valida_long == True,
            models.EnsayoPLT.muestra_valida_ancho == True,
        )

    return query


@router.get("/ensayos-plt/resumen")
def get_ensayos_plt_resumen(
    proyecto: Optional[str] = Query(None),
    campana: Optional[str] = Query(None),
    sector: Optional[str] = Query(None),
    lito1: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Resumen global SQL de PLT Irregulares: KPIs, distribuciones y muestras recientes."""
    base_q = _apply_plt_filters(
        db.query(models.EnsayoPLT),
        db,
        proyecto=proyecto,
        campana=campana,
        sector=sector,
        lito1=lito1,
    )

    camp_rows = db.query(models.Campania.campania_id, models.Campania.nombre).all()
    camp_labels = {cid: str(nombre).strip() for cid, nombre in camp_rows}
    lito_rows = db.query(models.Litologia.litologia_id, models.Litologia.codigo).all()
    lito_labels = {lid: str(code).strip() for lid, code in lito_rows}
    sec_rows = db.query(models.SectorGeotecnico.sector_id, models.SectorGeotecnico.codigo, models.SectorGeotecnico.nombre).all()
    sec_labels = {sid: (str(cod).strip(), str(nom).strip()) for sid, cod, nom in sec_rows}
    win_sec_rows = db.query(models.Ventana.ventana_id, models.Ventana.sector_geotecnico_id).all()
    win_sec_map = {vid: sid for vid, sid in win_sec_rows}

    fk_catalog = _load_factor_k_catalog(db)
    isrm_id_catalog = _load_res_isrm_catalog(db)

    proj = base_q.with_entities(
        models.EnsayoPLT.ventana_id,
        models.EnsayoPLT.campania_id,
        models.EnsayoPLT.litologia1_id,
        models.EnsayoPLT.sector_geotecnico_id,
        models.EnsayoPLT.zona_muestreo,
        models.EnsayoPLT.tipo_fractura_id,
        models.EnsayoPLT.muestra_valida_long,
        models.EnsayoPLT.muestra_valida_ancho,
        models.EnsayoPLT.espesor_d_cm,
        models.EnsayoPLT.ancho_w_cm,
        models.EnsayoPLT.is50_mpa,
        models.EnsayoPLT.ucs_mpa,
        models.EnsayoPLT.factor_k_id,
        models.EnsayoPLT.factor_k_valor,
        models.EnsayoPLT.resistencia_isrm_id,
        models.EnsayoPLT.denominacion_isrm,
        models.EnsayoPLT.tipo_litologico,
    ).all()

    total = len(proj)
    vinculados_ventana = 0
    ventanas_set = set()
    rot_counts = {"M": 0, "E": 0, "C": 0, "M-E": 0, "E-M": 0, "sin_clasificar": 0}
    val_long = 0
    val_ancho = 0
    val_ambos = 0

    is50_m_vals: List[float] = []
    ucs_m_vals: List[float] = []
    k_m_vals: List[float] = []
    w_vals: List[float] = []
    d_vals: List[float] = []
    isrm_counts: Dict[str, int] = {code: 0 for code, _, _, _ in _ISRM_SPECS}
    camp_buckets: Dict[str, Dict[str, Any]] = {}
    zona_buckets: Dict[str, Dict[str, Any]] = {}
    lito_buckets: Dict[str, Dict[str, Any]] = {}
    unidad_buckets: Dict[str, Dict[str, Any]] = {}
    zonas_set = set()
    sectores_set = set()
    litos_set = set()

    for (
        vid, cid, lid, direct_sid, zona, tf_id,
        v_long, v_ancho, d_cm, w_cm, is50, ucs, fk_id, fk_val, res_id, denom_isrm, tipo_lito_raw,
    ) in proj:
        if vid is not None:
            vinculados_ventana += 1
            ventanas_set.add(vid)
        eff_sid = win_sec_map.get(vid) if vid is not None else direct_sid

        if zona and str(zona).strip():
            zonas_set.add(str(zona).strip())
        if eff_sid and eff_sid in sec_labels:
            sec_cod, sec_nom = sec_labels[eff_sid]
            sectores_set.add(sec_cod)
            zona_key = sec_nom or sec_cod
            zona_filter = sec_cod
        else:
            zona_key = "Sin asignar"
            zona_filter = "SIN_VENTANA"

        zb = zona_buckets.setdefault(zona_key, {"total": 0, "filtro": zona_filter})
        zb["total"] += 1

        lito_code = lito_labels.get(lid, "Sin litología") if lid else "Sin litología"
        if lid and lid in lito_labels:
            litos_set.add(lito_labels[lid])

        if v_long is True:
            val_long += 1
        if v_ancho is True:
            val_ancho += 1
        if v_long is True and v_ancho is True:
            val_ambos += 1

        w_f = float(w_cm) if w_cm is not None else None
        d_f = float(d_cm) if d_cm is not None else None
        if w_f is not None and w_f > 0:
            w_vals.append(w_f)
        if d_f is not None and d_f > 0:
            d_vals.append(d_f)

        is_m = tf_id == 1
        frac_lbl = _FRACTURA_CODE_MAP.get(tf_id or 0)
        if frac_lbl:
            rot_counts[frac_lbl] += 1
        else:
            rot_counts["sin_clasificar"] += 1

        ucs_f = float(ucs) if ucs is not None else None
        is50_f = float(is50) if is50 is not None else None
        fk_info = fk_catalog.get(fk_id) if fk_id is not None else None
        fk_f = float(fk_val) if fk_val is not None else (fk_info[1] if fk_info else None)

        isrm_code = isrm_id_catalog.get(res_id) if res_id is not None else None
        if not isrm_code:
            isrm_code = _normalize_isrm_code(denom_isrm, ucs_f) or "Sin clase"

        grupo_lito = (
            _normalize_grupo_lito(tipo_lito_raw, lito_code)
            or _normalize_grupo_lito(fk_info[0] if fk_info else None, lito_code)
            or _LITO_TO_GRUPO.get(lito_code.upper())
        )
        if grupo_lito:
            ub = unidad_buckets.setdefault(grupo_lito, {"total": 0, "litos": {}, "ucs_sum": 0.0, "ucs_n": 0})
            ub["total"] += 1
            if lito_code != "Sin litología":
                ub["litos"][lito_code] = ub["litos"].get(lito_code, 0) + 1
            if is_m and ucs_f is not None and ucs_f > 0:
                ub["ucs_sum"] += ucs_f
                ub["ucs_n"] += 1

        if is_m:
            if is50_f is not None and is50_f > 0:
                is50_m_vals.append(is50_f)
            if ucs_f is not None and ucs_f > 0:
                ucs_m_vals.append(ucs_f)
            if fk_f is not None and fk_f > 0:
                k_m_vals.append(fk_f)
            if isrm_code in isrm_counts:
                isrm_counts[isrm_code] += 1

        camp_name = camp_labels.get(cid) or (f"Campaña {cid}" if isinstance(cid, int) and 2000 <= cid <= 2099 else "Sin campaña")
        cb = camp_buckets.setdefault(camp_name, {"total": 0, "series": {}})
        cb["total"] += 1
        cb["series"][isrm_code] = cb["series"].get(isrm_code, 0) + 1

        lb = lito_buckets.setdefault(
            lito_code,
            {"total": 0, "m_count": 0, "ucs_sum": 0.0, "ucs_n": 0, "is50_sum": 0.0, "is50_n": 0, "series": {}},
        )
        lb["total"] += 1
        lb["series"][isrm_code] = lb["series"].get(isrm_code, 0) + 1
        if is_m:
            lb["m_count"] += 1
            if ucs_f is not None and ucs_f > 0:
                lb["ucs_sum"] += ucs_f
                lb["ucs_n"] += 1
            if is50_f is not None and is50_f > 0:
                lb["is50_sum"] += is50_f
                lb["is50_n"] += 1

    def _stats(vals: List[float]) -> Dict[str, Optional[float]]:
        if not vals:
            return {"avg": None, "median": None, "cv": None, "min": None, "max": None}
        mean_v = sum(vals) / len(vals)
        med_v = statistics.median(vals)
        cv_v = None
        if len(vals) >= 2 and mean_v != 0:
            cv_v = (statistics.stdev(vals) / abs(mean_v)) * 100.0
        return {
            "avg": round(mean_v, 2),
            "median": round(med_v, 2),
            "cv": round(cv_v, 1) if cv_v is not None else None,
            "min": round(min(vals), 2),
            "max": round(max(vals), 2),
        }

    ucs_stats = _stats(ucs_m_vals)
    is50_stats = _stats(is50_m_vals)
    k_stats = _stats(k_m_vals)
    w_stats = _stats(w_vals)
    d_stats = _stats(d_vals)

    por_campana = [
        {
            "etiqueta": k,
            "ensayos": v["total"],
            "series": [{"etiqueta": sk, "ensayos": sv} for sk, sv in sorted(v["series"].items())],
        }
        for k, v in sorted(camp_buckets.items(), key=lambda kv: kv[0])
    ]

    por_zona = [
        {
            "etiqueta": k,
            "ensayos": v["total"],
            "filtro_sector": v["filtro"],
        }
        for k, v in sorted(zona_buckets.items(), key=lambda kv: (-kv[1]["total"], kv[0]))[:8]
    ]

    por_litologia = [
        {
            "etiqueta": k,
            "ensayos": v["total"],
            "m_count": v["m_count"],
            "ucs_prom": round(v["ucs_sum"] / v["ucs_n"], 1) if v["ucs_n"] else None,
            "is50_prom": round(v["is50_sum"] / v["is50_n"], 2) if v["is50_n"] else None,
            "series": [{"etiqueta": sk, "ensayos": sv} for sk, sv in sorted(v["series"].items())],
        }
        for k, v in sorted(lito_buckets.items(), key=lambda kv: (-kv[1]["total"], kv[0]))[:8]
    ]

    classified_unit_total = sum(v["total"] for v in unidad_buckets.values())
    por_unidad = [
        {
            "grupo": k,
            "ensayos": v["total"],
            "pct": round((v["total"] / classified_unit_total) * 100.0, 1) if classified_unit_total > 0 else 0.0,
            "lito_top": max(v["litos"].items(), key=lambda x: x[1])[0] if v["litos"] else None,
            "ucs_prom": round(v["ucs_sum"] / v["ucs_n"], 1) if v["ucs_n"] else None,
        }
        for k, v in sorted(unidad_buckets.items(), key=lambda kv: (-kv[1]["total"], kv[0]))
    ]
    unidad_pred = por_unidad[0] if por_unidad else None

    m_total = rot_counts["M"]
    isrm_total_cls = sum(isrm_counts.values())
    top_isrm_code = max(isrm_counts.items(), key=lambda kv: kv[1])[0] if isrm_total_cls > 0 else None
    isrm_pred = (
        {
            "indice": top_isrm_code,
            "denominacion": _ISRM_DENOM_BY_CODE.get(top_isrm_code, ""),
            "ensayos": isrm_counts[top_isrm_code],
            "pct": round((isrm_counts[top_isrm_code] / m_total) * 100.0, 1) if m_total > 0 else 0.0,
        }
        if top_isrm_code
        else None
    )

    recent_orm = base_q.order_by(desc(models.EnsayoPLT.ensayo_plt_id)).limit(6).all()
    recientes = [item.model_dump() for item in _serialize_plt_rows(recent_orm, db)]

    avail_litos = sorted(
        {
            lito_labels[r[0]]
            for r in db.query(models.EnsayoPLT.litologia1_id)
            .filter(models.EnsayoPLT.origen_plt == "IRREGULAR", models.EnsayoPLT.litologia1_id.isnot(None))
            .distinct()
            .all()
            if r[0] in lito_labels
        }
    )
    plt_camp_ids = {
        r[0]
        for r in db.query(models.EnsayoPLT.campania_id)
        .filter(models.EnsayoPLT.origen_plt == "IRREGULAR")
        .distinct()
        .all()
        if r[0] is not None
    }
    avail_campanas = [
        {"id": cid, "nombre": name, "anio": str(_extract_year_label(name, cid))}
        for cid, name in sorted(camp_rows, key=lambda x: str(x[1]))
        if not plt_camp_ids or cid in plt_camp_ids
    ]
    existing_years = {c["anio"] for c in avail_campanas}
    for cid in sorted(yr for yr in plt_camp_ids if isinstance(yr, int) and 2000 <= yr <= 2099):
        if str(cid) not in existing_years:
            avail_campanas.insert(0, {"id": cid, "nombre": f"Campaña {cid}", "anio": str(cid)})
            existing_years.add(str(cid))
    avail_proyectos = sorted(
        {
            str(r[0]).strip()
            for r in db.query(models.SectorGeotecnico.proyecto).distinct().all()
            if r and r[0] and str(r[0]).strip()
        }
    )

    return {
        "total_ensayos": total,
        "vinculados_ventana": vinculados_ventana,
        "tipo_rotura": rot_counts,
        "validez": {
            "ambos": val_ambos,
            "longitud": val_long,
            "ancho": val_ancho,
            "pct_ambos": round((val_ambos / total) * 100.0, 1) if total > 0 else 0.0,
        },
        "metricas_tipo_m": {
            "count": rot_counts["M"],
            "is50_prom": is50_stats["avg"],
            "is50_min": is50_stats["min"],
            "is50_max": is50_stats["max"],
            "ucs_prom": ucs_stats["avg"],
            "ucs_mediana": ucs_stats["median"],
            "ucs_cv": ucs_stats["cv"],
            "ucs_min": ucs_stats["min"],
            "ucs_max": ucs_stats["max"],
            "factor_k_prom": k_stats["avg"],
        },
        "geometria": {
            "w_prom": w_stats["avg"],
            "w_min": w_stats["min"],
            "w_max": w_stats["max"],
            "d_prom": d_stats["avg"],
            "d_min": d_stats["min"],
            "d_max": d_stats["max"],
        },
        "isrm_predominante": isrm_pred,
        "unidad_predominante": unidad_pred,
        "por_unidad": por_unidad,
        "cobertura": {
            "ventanas": len(ventanas_set),
            "sectores": len(sectores_set),
            "zonas": len(zonas_set),
            "litologias": len(litos_set),
            "campanas": len(camp_buckets),
        },
        "por_isrm": [
            {"indice": code, "denominacion": denom, "ensayos": isrm_counts[code]}
            for code, denom, _, _ in _ISRM_SPECS
        ],
        "por_campana": por_campana,
        "por_zona": por_zona,
        "por_litologia": por_litologia,
        "recientes": recientes,
        "catalogs": {
            "campanas": avail_campanas,
            "litologias": avail_litos,
            "proyectos": avail_proyectos,
        },
    }


def _apply_plt_sort(query: Any, sort_by: str, sort_dir: str):
    sort_cols = {
        "id": models.EnsayoPLT.ensayo_plt_id,
        "fecha_ensayo": models.EnsayoPLT.fecha_ensayo,
        "codigo_muestra": models.EnsayoPLT.codigo_muestra,
        "campana": models.EnsayoPLT.campania_id,
        "espesor_d": models.EnsayoPLT.espesor_d_cm,
        "longitud_l": models.EnsayoPLT.longitud_l_cm,
        "ancho_w": models.EnsayoPLT.ancho_w_cm,
        "fuerza_p": models.EnsayoPLT.fuerza_p_kn,
        "tipo_fractura": models.EnsayoPLT.tipo_fractura_id,
        "is_50": models.EnsayoPLT.is50_mpa,
        "factor_conversion_k": models.EnsayoPLT.factor_k_valor,
        "ucs": models.EnsayoPLT.ucs_mpa,
    }
    col = sort_cols.get(sort_by, models.EnsayoPLT.ensayo_plt_id)
    return query.order_by(col.asc() if sort_dir == "asc" else col.desc())


@router.get("/ensayos-plt/search", response_model=s.PltSearchResponseSchema)
def search_ensayos_plt(
    page: int = Query(1, ge=1),
    page_size: int = Query(100, ge=0, le=50000),
    celda: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    proyecto: Optional[str] = Query(None),
    campana: Optional[str] = Query(None),
    sector: Optional[str] = Query(None),
    lito1: Optional[str] = Query(None),
    tipo_litologico: Optional[str] = Query(None),
    tipo_fractura: Optional[str] = Query(None),
    direccion: Optional[str] = Query(None),
    isrm: Optional[str] = Query(None),
    ucs_min: Optional[float] = Query(None),
    ucs_max: Optional[float] = Query(None),
    is50_min: Optional[float] = Query(None),
    is50_max: Optional[float] = Query(None),
    fecha_desde: Optional[date] = Query(None),
    fecha_hasta: Optional[date] = Query(None),
    solo_validos: bool = Query(False),
    sort_by: str = Query("id"),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
):
    """Búsqueda global paginada en servidor sobre toda la tabla plt.EnsayoPLT (Irregulares)."""
    filtered_q = _apply_plt_filters(
        db.query(models.EnsayoPLT),
        db,
        celda=celda,
        q=q,
        proyecto=proyecto,
        campana=campana,
        sector=sector,
        lito1=lito1,
        tipo_litologico=tipo_litologico,
        tipo_fractura=tipo_fractura,
        direccion=direccion,
        isrm=isrm,
        ucs_min=ucs_min,
        ucs_max=ucs_max,
        is50_min=is50_min,
        is50_max=is50_max,
        fecha_desde=fecha_desde,
        fecha_hasta=fecha_hasta,
        solo_validos=solo_validos,
    )

    total_global = (
        db.query(func.count(models.EnsayoPLT.ensayo_plt_id))
        .filter(models.EnsayoPLT.origen_plt == "IRREGULAR")
        .scalar()
        or 0
    )

    agg = filtered_q.with_entities(
        func.count(models.EnsayoPLT.ensayo_plt_id),
        func.sum(case((models.EnsayoPLT.tipo_fractura_id == 1, 1), else_=0)),
        func.sum(
            case(
                (and_(models.EnsayoPLT.muestra_valida_long == True, models.EnsayoPLT.muestra_valida_ancho == True), 1),
                else_=0,
            )
        ),
        func.avg(case((and_(models.EnsayoPLT.tipo_fractura_id == 1, models.EnsayoPLT.is50_mpa > 0), models.EnsayoPLT.is50_mpa), else_=None)),
        func.avg(case((and_(models.EnsayoPLT.tipo_fractura_id == 1, models.EnsayoPLT.ucs_mpa > 0), models.EnsayoPLT.ucs_mpa), else_=None)),
        func.count(func.distinct(models.EnsayoPLT.zona_muestreo)),
    ).first()

    total_filtered = int(agg[0] or 0) if agg else 0
    sorted_q = _apply_plt_sort(filtered_q, sort_by, sort_dir)

    if page_size == 0:
        total_pages = 1
        safe_page = 1
        sql_rows = sorted_q.all()
        resp_page_size = len(sql_rows)
    else:
        total_pages = max(1, (total_filtered + page_size - 1) // page_size)
        safe_page = min(page, total_pages)
        sql_rows = (
            sorted_q
            .offset((safe_page - 1) * page_size)
            .limit(page_size)
            .all()
        )
        resp_page_size = page_size

    return s.PltSearchResponseSchema(
        items=_serialize_plt_rows(sql_rows, db),
        page=safe_page,
        page_size=resp_page_size,
        total_filtered=total_filtered,
        total_pages=total_pages,
        total_global=int(total_global),
        kpis=s.PltSearchKpiSchema(
            total_filtered=total_filtered,
            tipo_m_count=int(agg[1] or 0) if agg else 0,
            geom_valid_count=int(agg[2] or 0) if agg else 0,
            is50_avg_m=round(float(agg[3]), 2) if agg and agg[3] is not None else None,
            ucs_avg_m=round(float(agg[4]), 2) if agg and agg[4] is not None else None,
            zonas_count=int(agg[5] or 0) if agg else 0,
        ),
    )


@router.get("/ensayos-plt/export")
def export_ensayos_plt_excel(
    celda: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    proyecto: Optional[str] = Query(None),
    campana: Optional[str] = Query(None),
    sector: Optional[str] = Query(None),
    lito1: Optional[str] = Query(None),
    tipo_litologico: Optional[str] = Query(None),
    tipo_fractura: Optional[str] = Query(None),
    direccion: Optional[str] = Query(None),
    isrm: Optional[str] = Query(None),
    ucs_min: Optional[float] = Query(None),
    ucs_max: Optional[float] = Query(None),
    is50_min: Optional[float] = Query(None),
    is50_max: Optional[float] = Query(None),
    fecha_desde: Optional[date] = Query(None),
    fecha_hasta: Optional[date] = Query(None),
    solo_validos: bool = Query(False),
    db: Session = Depends(get_db),
):
    """Exporta a Excel (.xlsx) los ensayos PLT irregulares filtrados en servidor."""
    rows_orm = (
        _apply_plt_filters(
            db.query(models.EnsayoPLT),
            db,
            celda=celda,
            q=q,
            proyecto=proyecto,
            campana=campana,
            sector=sector,
            lito1=lito1,
            tipo_litologico=tipo_litologico,
            tipo_fractura=tipo_fractura,
            direccion=direccion,
            isrm=isrm,
            ucs_min=ucs_min,
            ucs_max=ucs_max,
            is50_min=is50_min,
            is50_max=is50_max,
            fecha_desde=fecha_desde,
            fecha_hasta=fecha_hasta,
            solo_validos=solo_validos,
        )
        .order_by(desc(models.EnsayoPLT.ensayo_plt_id))
        .limit(40000)
        .all()
    )
    items = _serialize_plt_rows(rows_orm, db)
    db.close()

    from app.services.plt_irregular_exporter import export_plt_irregulares_to_excel

    buf, filename = export_plt_irregulares_to_excel(
        items,
        proyecto_filtro=proyecto,
    )
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/ensayos-plt/exportar-template")
def export_ensayos_plt_template_post(payload: Dict[str, Any] = Body(...)):
    """
    Exporta filas PLT Irregulares en memoria usando la plantilla oficial `plt_irregular_template.xlsx`.
    Usado por Vista de Celda (antes o después de guardar) y Página Actual del Explorador.
    """
    from app.services.plt_irregular_exporter import export_plt_irregulares_to_excel

    items = payload.get("items")
    if items is None:
        items = [payload]
    if not isinstance(items, list):
        raise HTTPException(status_code=400, detail="'items' debe ser una lista de registros PLT.")

    proyecto = payload.get("proyecto")
    celda = payload.get("celda")

    buf, filename = export_plt_irregulares_to_excel(
        items,
        proyecto_filtro=proyecto,
        celda_filtro=celda,
    )
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/ensayos-plt", response_model=List[s.EnsayoPLTSaveSchema])
def get_ensayos_plt(celda: Optional[str] = Query(None), db: Session = Depends(get_db)):
    query = db.query(models.EnsayoPLT).filter(models.EnsayoPLT.origen_plt == "IRREGULAR")

    if celda and celda.strip():
        query = query.filter(_build_cell_clause(db, celda.strip().upper()))
    else:
        query = query.limit(500)

    sql_rows = query.all()
    return _serialize_plt_rows(sql_rows, db)


@router.delete("/ensayos-plt/{plt_id}")
def delete_ensayo_plt(
    plt_id: int,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_role(["admin", "mapeador"])),
):
    sql_row = db.query(models.EnsayoPLT).filter_by(ensayo_plt_id=plt_id).first()
    if not sql_row:
        raise HTTPException(status_code=404, detail=f"Registro PLT {plt_id} no encontrado.")
    db.delete(sql_row)
    db.commit()
    return {"status": "success", "message": f"Registro PLT {plt_id} eliminado permanentemente de SQL Server"}


@router.post("/ensayos-plt", response_model=List[s.EnsayoPLTSaveSchema])
def save_ensayos_plt(
    data: List[s.EnsayoPLTSaveSchema],
    celda: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_role(["admin", "mapeador"])),
):
    celda_origen = celda.strip().upper() if celda and celda.strip() else None
    affected_celdas = set()
    if celda_origen:
        affected_celdas.add(celda_origen)
    for item in data:
        if item.celda_mapeo and item.celda_mapeo.strip():
            affected_celdas.add(item.celda_mapeo.strip().upper())

    ventana_map = {}
    if affected_celdas:
        v_objs = db.query(models.Ventana).filter(models.Ventana.codigo_celda.in_(affected_celdas)).all()
        ventana_map = {v.codigo_celda: v.ventana_id for v in v_objs}

    existing_db_rows: List[models.EnsayoPLT] = []
    if affected_celdas:
        cell_clauses = [_build_cell_clause(db, c) for c in affected_celdas]
        existing_db_rows = (
            db.query(models.EnsayoPLT)
            .filter(
                models.EnsayoPLT.origen_plt == "IRREGULAR",
                or_(*cell_clauses),
            )
            .all()
        )

    existing_by_id: Dict[int, models.EnsayoPLT] = {
        r.ensayo_plt_id: r for r in existing_db_rows if r.ensayo_plt_id is not None
    }
    extra_ids = [
        d.id
        for d in data
        if d.id and isinstance(d.id, int) and d.id < 1000000000 and d.id not in existing_by_id
    ]
    if extra_ids:
        for chunk in _iter_chunks(extra_ids):
            for row in db.query(models.EnsayoPLT).filter(models.EnsayoPLT.ensayo_plt_id.in_(chunk)).all():
                existing_by_id[row.ensayo_plt_id] = row

    from app.routers.ventanas import GEMACatalogResolver

    resolver = GEMACatalogResolver(db)
    processed_rows = []
    added_new = False

    for d in data:
        celda_clean = d.celda_mapeo.strip().upper() if d.celda_mapeo and d.celda_mapeo.strip() else ""
        v_id = ventana_map.get(celda_clean)
        muestra_str = d.muestra.strip() if d.muestra and str(d.muestra).strip() else ""

        # CodigoMuestra: {celda}{muestra} (ej. AG57A) si muestra tiene valor, o celda si muestra está vacía
        if d.codigo_muestra and str(d.codigo_muestra).strip():
            codigo_m = str(d.codigo_muestra).strip()
        elif celda_clean and muestra_str:
            codigo_m = f"{celda_clean}{muestra_str}"
        elif celda_clean:
            codigo_m = celda_clean
        else:
            codigo_m = muestra_str or "M"

        # Resolver relaciones de catálogo SQL Server
        lito1_id = resolver.litologia_id(d.litologia_1)
        lito2_id = resolver.litologia_id(d.litologia_2)
        lito3_id = resolver.litologia_id(d.litologia_3)
        sector_id = resolver.sector_id(d.sector_geotecnico)
        resolved_camp_id = resolver.resolve_campania_id(d.campana) if hasattr(resolver, "resolve_campania_id") else None
        campania_id = (
            resolved_camp_id
            if isinstance(resolved_camp_id, int)
            else (int(d.campana) if d.campana and str(d.campana).isdigit() and int(d.campana) < 100 else 7)
        )

        sql_row = None
        if d.id and isinstance(d.id, int) and d.id < 1000000000:
            sql_row = existing_by_id.get(d.id)

        dir_id = _resolve_direccion_id(d.direccion_rotura)
        frac_id = _resolve_tipo_fractura_id(d.tipo_fractura)

        is_valid_l = _parse_bool_validation(d.muestra_valida_longitud)
        is_valid_w = _parse_bool_validation(d.muestra_valida_ancho)
        ejecutado_val = d.ejecutado_por.strip() if d.ejecutado_por and str(d.ejecutado_por).strip() else None
        zona_val = d.zona_mapeo if d.zona_mapeo and str(d.zona_mapeo).strip() else None
        isrm_val = d.resistencia_isrm or d.denominacion_isrm or None
        obs_val = d.observaciones if d.observaciones and str(d.observaciones).strip() else None
        nro_m_val = d.muestra if d.muestra and str(d.muestra).strip() else None
        tipo_lito_val = d.tipo_litologico if d.tipo_litologico and str(d.tipo_litologico).strip() else None
        nivel_val = str(d.nivel).strip() if d.nivel is not None and str(d.nivel).strip() else None

        if not sql_row:
            sql_row = models.EnsayoPLT(
                codigo_muestra=codigo_m,
                campania_id=campania_id,
                litologia1_id=lito1_id,
                litologia2_id=lito2_id,
                litologia3_id=lito3_id,
                sector_geotecnico_id=sector_id,
                ventana_id=v_id,
                tipo_ensayo_id=4,  # 'i'
                direccion_id=dir_id,
                tipo_fractura_id=frac_id,
                factor_k_valor=d.factor_conversion_k,
                fecha_ensayo=d.fecha_ensayo,
                ejecucion_ensayo=ejecutado_val,
                zona_muestreo=zona_val,
                coordenada_este=d.este,
                coordenada_norte=d.norte,
                elevacion=d.elevacion,
                espesor_d_cm=d.espesor_d,
                longitud_l_cm=d.longitud_l,
                ancho_w1_cm=d.ancho_w1,
                ancho_w2_cm=d.ancho_w2,
                ancho_w_cm=d.ancho_w,
                muestra_valida_long=is_valid_l,
                muestra_valida_ancho=is_valid_w,
                fuerza_p_kn=d.fuerza_p,
                diametro_equiv_cm=d.diametro_equivalente,
                factor_f=d.f,
                is_mpa=d.is_mpa,
                is50_mpa=d.is_50,
                ucs_mpa=d.ucs,
                denominacion_isrm=isrm_val,
                observaciones=obs_val,
                origen_plt="IRREGULAR",
                nro_muestra=nro_m_val,
                tipo_litologico=tipo_lito_val,
                nivel=nivel_val,
            )
            apply_audit(sql_row, current_user, is_new=True)
            db.add(sql_row)
            added_new = True
        else:
            row_changed = False
            row_changed |= set_if_changed(sql_row, "codigo_muestra", codigo_m)
            row_changed |= set_if_changed(sql_row, "campania_id", campania_id)
            row_changed |= set_if_changed(sql_row, "litologia1_id", lito1_id)
            row_changed |= set_if_changed(sql_row, "litologia2_id", lito2_id)
            row_changed |= set_if_changed(sql_row, "litologia3_id", lito3_id)
            row_changed |= set_if_changed(sql_row, "sector_geotecnico_id", sector_id)
            row_changed |= set_if_changed(sql_row, "ventana_id", v_id)
            row_changed |= set_if_changed(sql_row, "direccion_id", dir_id)
            row_changed |= set_if_changed(sql_row, "tipo_fractura_id", frac_id)
            row_changed |= set_if_changed(sql_row, "factor_k_valor", d.factor_conversion_k, numeric=True)
            row_changed |= set_if_changed(sql_row, "fecha_ensayo", d.fecha_ensayo)
            row_changed |= set_if_changed(sql_row, "ejecucion_ensayo", ejecutado_val)
            row_changed |= set_if_changed(sql_row, "zona_muestreo", zona_val)
            row_changed |= set_if_changed(sql_row, "coordenada_este", d.este, numeric=True)
            row_changed |= set_if_changed(sql_row, "coordenada_norte", d.norte, numeric=True)
            row_changed |= set_if_changed(sql_row, "elevacion", d.elevacion, numeric=True)
            row_changed |= set_if_changed(sql_row, "espesor_d_cm", d.espesor_d, numeric=True)
            row_changed |= set_if_changed(sql_row, "longitud_l_cm", d.longitud_l, numeric=True)
            row_changed |= set_if_changed(sql_row, "ancho_w1_cm", d.ancho_w1, numeric=True)
            row_changed |= set_if_changed(sql_row, "ancho_w2_cm", d.ancho_w2, numeric=True)
            row_changed |= set_if_changed(sql_row, "ancho_w_cm", d.ancho_w, numeric=True)
            row_changed |= set_if_changed(sql_row, "muestra_valida_long", is_valid_l)
            row_changed |= set_if_changed(sql_row, "muestra_valida_ancho", is_valid_w)
            row_changed |= set_if_changed(sql_row, "fuerza_p_kn", d.fuerza_p, numeric=True)
            row_changed |= set_if_changed(sql_row, "diametro_equiv_cm", d.diametro_equivalente, numeric=True)
            row_changed |= set_if_changed(sql_row, "factor_f", d.f, numeric=True)
            row_changed |= set_if_changed(sql_row, "is_mpa", d.is_mpa, numeric=True)
            row_changed |= set_if_changed(sql_row, "is50_mpa", d.is_50, numeric=True)
            row_changed |= set_if_changed(sql_row, "ucs_mpa", d.ucs, numeric=True)
            row_changed |= set_if_changed(sql_row, "denominacion_isrm", isrm_val)
            row_changed |= set_if_changed(sql_row, "observaciones", obs_val)
            row_changed |= set_if_changed(sql_row, "nro_muestra", nro_m_val)
            row_changed |= set_if_changed(sql_row, "tipo_litologico", tipo_lito_val)
            row_changed |= set_if_changed(sql_row, "nivel", nivel_val)
            if row_changed:
                apply_audit(sql_row, current_user, is_new=False)

        processed_rows.append(sql_row)

    # Asignar EnsayoPLT_ID generados por SQL Server solo cuando hubo nuevas inserciones
    if added_new:
        db.flush()

    incoming_ids = {r.ensayo_plt_id for r in processed_rows if r.ensayo_plt_id}

    # Eliminar físicamente los registros de la celda cuyos EnsayoPLT_ID no están en la lista entrante
    for db_row in existing_db_rows:
        if db_row.ensayo_plt_id not in incoming_ids:
            db.delete(db_row)

    try:
        db.commit()
    except DataError as de:
        db.rollback()
        raise HTTPException(
            status_code=422,
            detail=f"Valor PLT excede la longitud o rango numérico permitido en SQL Server: {str(de.orig)}",
        ) from de
    except IntegrityError as ie:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=f"Conflicto de integridad al guardar Ensayos PLT: {str(ie.orig)}",
        ) from ie
    except SQLAlchemyError as se:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Error al guardar Ensayos PLT: {str(se)}",
        ) from se

    return get_ensayos_plt(celda=celda_origen, db=db)
