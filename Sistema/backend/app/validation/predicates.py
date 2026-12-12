import os
import sys
import json
import math
import time
from datetime import datetime
from collections import defaultdict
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
from app.validation.registry import RULES_REGISTRY, CATEGORIES_REGISTRY, GEOMECHANICAL_THRESHOLDS
from app.utils.interpolation import rating_continuo_rqd, rating_continuo_r1


from functools import lru_cache

from .legacy_values import get_row_val, sanitize_value, _clean_k
from .evaluators.water import validate_water_properties
from .evaluators.rqd import validate_rqd_properties
from .evaluators.spacing import validate_spacing_properties
from .evaluators.resistance import validate_resistance_properties
from .evaluators.header_checks import validate_header_checks
from .evaluators.geology import validate_geology_properties
from .geology_resolution import match_lito_column, normalize_geological_group
from .evaluators.catalogs import validate_control_blast_properties
from .evaluators.structure_catalogs import validate_structure_catalogs
from .evaluators.structure_relations import validate_structure_relations
from .evaluators.structure_geometry import validate_structure_geometry


def is_within_tolerance(val, targets, tolerance):
    if val is None: return False
    return any(abs(val - t) <= tolerance for t in targets)

def validate_geotechnical_header(row_dict, registrar_error):
    validate_header_checks(row_dict, registrar_error, ('ERR_DIP_TALUD_RANGO',))


def validate_geomechanical_properties(row_dict, registrar_error, campania=None):
    validate_water_properties(row_dict, registrar_error)

    validate_resistance_properties(row_dict, registrar_error, campania)

    validate_control_blast_properties(row_dict, registrar_error)

    validate_rqd_properties(row_dict, registrar_error, campania)

    validate_spacing_properties(row_dict, registrar_error)

    validate_header_checks(row_dict, registrar_error, ('ERR_RMR_76_CERO', 'ERR_RMR_89_CERO'))


def validate_structural_row(row_dict, dist_celda, registrar_error, parent_coords=None):
    # 1. Tipo de estructura geológica
    raw_tipo = (
        get_row_val(row_dict, "TIPO") or 
        get_row_val(row_dict, "TIPO DE ESTRUCT") or 
        get_row_val(row_dict, "TIPO DE ESTRUCTURA")
    )
    
    # Manejo del centinela "-1" ("Sin Registro"): No genera error y desactiva validaciones de discontinuidad
    if raw_tipo is not None and str(raw_tipo).strip() in ['-1', '-1.0']:
        return

    tipo_junta = sanitize_value(raw_tipo, str)
    validate_structure_catalogs(row_dict, tipo_junta, registrar_error)
    tipo_junta_clean = tipo_junta.strip().upper() if tipo_junta is not None else ""

    dist_est = validate_structure_relations(row_dict, tipo_junta_clean, dist_celda, registrar_error)

    validate_structure_geometry(row_dict, dist_est, parent_coords, registrar_error)


def validate_lithology_correlation(row_dict, registrar_error, project="ferrobamba"):
    validate_geology_properties(row_dict, registrar_error, project)
