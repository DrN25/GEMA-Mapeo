"""Project PLT context and legacy first-match resolver; no database or per-rule catalog copies."""
from dataclasses import dataclass
from typing import Any,Tuple,Optional
import re
from app.core.catalogs import LITHOLOGY_FULL_CATALOG,LITHOLOGY_GROUP_SYNONYMS,PROJECT_GEOLOGY_CONFIG,get_project_geology_config,normalize_project_name
from .plt_text import _norm_str
from .plt_lithology_policy import INTRUSIVE_LITOS,INTRUSIVE_GROUP_ALIASES


@dataclass(frozen=True)
class PltLithologyContext:
    valid_codes: frozenset
    intrusive_codes: frozenset


def prepare_lithology_context(project):
    cfg = get_project_geology_config(project)
    catalog = cfg.get('catalog') or LITHOLOGY_FULL_CATALOG
    intrusive = set(INTRUSIVE_LITOS) | set(cfg.get('intrusive_codes') or set())
    valid = set(
        [_norm_str(x.get('lito1')) for x in catalog if x.get('lito1')]
        + [_norm_str(x.get('lito2')) for x in catalog if x.get('lito2')]
        + [_norm_str(x.get('lito3')) for x in catalog if x.get('lito3')]
    )
    return PltLithologyContext(frozenset(valid),frozenset(intrusive))


def normalize_lithology_group(group_val: Any) -> str:
    """
    Normaliza el tipo/grupo litológico según los 5 grupos geológicos oficiales:
    INTRUSIVOS, SEDIMENTARIOS, METAMORFICAS, ENDOSKARN, BRECHAS.
    Reconoce variantes como 'ROCA SEDIMENTARIA', 'ROCA INTRUSIVA', 'BRECHA TECTONICA', etc.
    """
    norm = _norm_str(group_val)
    if not norm:
        return ""

    # 1. Match directo contra el diccionario de sinónimos
    if norm in LITHOLOGY_GROUP_SYNONYMS:
        return LITHOLOGY_GROUP_SYNONYMS[norm]

    # 2. Match iterando sobre canonical / synonyms
    for k, v in LITHOLOGY_GROUP_SYNONYMS.items():
        if norm == _norm_str(k):
            return v if isinstance(v, str) else k
        if isinstance(v, (list, tuple, set)) and any(norm == _norm_str(syn) for syn in v):
            return k

    # 3. Limpieza de prefijos comunes como 'ROCA ', 'ROCAS ', 'TIPO ', 'GRUPO '
    clean_norm = re.sub(r"^(ROCA|ROCAS|TIPO|GRUPO)\s+", "", norm).strip()
    if clean_norm in LITHOLOGY_GROUP_SYNONYMS:
        return LITHOLOGY_GROUP_SYNONYMS[clean_norm]

    # 4. Fallback directo al texto limpio en mayúsculas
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

    proj_norm = normalize_project_name(project) if project else "ferrobamba"
    cfg = PROJECT_GEOLOGY_CONFIG.get(proj_norm, {})
    catalog = cfg.get("catalog") or cfg.get("lithology_catalog") or LITHOLOGY_FULL_CATALOG
    intrusive_litos = cfg.get("intrusive_codes") or cfg.get("intrusive_litos") or INTRUSIVE_LITOS

    for item in catalog:
        cat_l1 = _norm_str(item.get("lito1"))
        cat_l2 = _norm_str(item.get("lito2"))
        cat_l3 = _norm_str(item.get("lito3"))

        if cat_l1 in INTRUSIVE_GROUP_ALIASES:
            m1 = (l1_norm in intrusive_litos) or (l1_norm == cat_l1)
        elif cat_l1:
            m1 = (l1_norm == cat_l1)
        else:
            m1 = True

        m2 = (l2_norm == cat_l2) if cat_l2 else True
        m3 = (l3_norm == cat_l3) if cat_l3 else True

        if m1 and m2 and m3:
            tipo_lito = item.get("grupo") or item.get("tipo_litologico")
            k_val = item.get("k") or item.get("factor_k")
            return tipo_lito, k_val
    return None, None


