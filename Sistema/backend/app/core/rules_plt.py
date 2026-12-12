"""
app/core/rules_plt.py — Catálogo Oficial de Reglas de Consistencia Geomecánica para Ensayos PLT.
Define las categorías canónicas de error y las reglas específicas evaluadas por el sistema.
"""

from app.validation.definitions.dormant_rules import DORMANT_RULES_BY_CODE

from typing import Dict, List, Set
from app.validation.contracts import severity_for
from app.validation.definitions.plt_catalogs import (
    PLT_CATALOG_RULES, PLT_CATALOG_RULES_BY_CODE, PLT_CATALOG_CATEGORY_NAMES,
)


from app.validation.definitions.plt_load import PLT_LOAD_RULES, PLT_LOAD_RULES_BY_CODE, PLT_LOAD_CATEGORY_NAMES


from app.validation.definitions.plt_coordinates import PLT_COORDINATE_RULES, PLT_COORDINATE_RULES_BY_CODE


from app.validation.definitions.plt_positive import PLT_POSITIVE_RULES, PLT_POSITIVE_RULES_BY_CODE


from app.validation.definitions.plt_geometry import PLT_GEOMETRY_RULES, PLT_GEOMETRY_RULES_BY_CODE


from app.validation.definitions.plt_formulas import PLT_FORMULA_RULES, PLT_FORMULA_RULES_BY_CODE


from app.validation.definitions.plt_strength import PLT_STRENGTH_RULES, PLT_STRENGTH_RULES_BY_CODE


from app.validation.definitions.plt_identity import PLT_IDENTITY_RULES, PLT_IDENTITY_RULES_BY_CODE


from app.validation.definitions.plt_groups import PLT_GROUP_RULES, PLT_GROUP_RULES_BY_CODE


from app.validation.definitions.plt_group_integrity import PLT_GROUP_INTEGRITY_RULES, PLT_GROUP_INTEGRITY_RULES_BY_CODE


from app.validation.definitions.plt_administrative import PLT_ADMINISTRATIVE_RULES, PLT_ADMINISTRATIVE_RULES_BY_CODE


from app.validation.definitions.plt_level import PLT_LEVEL_RULES, PLT_LEVEL_RULES_BY_CODE


from app.validation.definitions.plt_lithology import PLT_LITHOLOGY_RULES, PLT_LITHOLOGY_RULES_BY_CODE


from app.validation.definitions.plt_required import PLT_REQUIRED_RULES, PLT_REQUIRED_RULES_BY_CODE


class RuleCategoryPLT:
    """Categoría canónica mostrada en el Catálogo de Errores del Excel y Dashboard."""
    def __init__(self, code: str, name: str, severity: str):
        self.code = code
        self.name = name
        self.severity = severity  # 'ALERTA', 'ADVERTENCIA', 'VACIO'


class ErrorRulePLT:
    """Regla específica de validación geomecánica."""
    def __init__(self, code: str, category_code: str, columns: List[str], message_template: str):
        self.code = code
        self.category_code = category_code
        self.columns = columns
        self.message_template = message_template

    def format_message(self, **kwargs) -> str:
        try:
            return self.message_template.format(**kwargs)
        except Exception:
            return self.message_template


def _plt_rule_projection(definition):
    return ErrorRulePLT(definition.code, definition.category_code, list(definition.columns), definition.message)


def _plt_category_projection(definition):
    severity = 'ALERTA' if definition.severity == 'CRITICA' else definition.severity
    name = definition.description or {**PLT_CATALOG_CATEGORY_NAMES, **PLT_LOAD_CATEGORY_NAMES}[definition.category_code]
    return RuleCategoryPLT(definition.category_code, name, severity)


# ===========================================================================
# 1. CATEGORÍAS CANÓNICAS DE ERROR (SSOT)
# ===========================================================================
CATEGORIES_REGISTRY_PLT: Dict[str, RuleCategoryPLT] = {
    "CAT_CAMPO_OBLIGATORIO_VACIO": _plt_category_projection(PLT_REQUIRED_RULES_BY_CODE['ERR_PLT_CAMPO_OBLIGATORIO_VACIO']),
    "CAT_PLT_CAMPANA_INVALIDA": _plt_category_projection(PLT_ADMINISTRATIVE_RULES_BY_CODE['ERR_PLT_CAMPANIA_RANGO']),
    "CAT_PLT_FECHA_INVALIDA": _plt_category_projection(PLT_ADMINISTRATIVE_RULES_BY_CODE['ERR_PLT_FORMATO_FECHA_INVALIDO']),
    "CAT_PLT_FECHA_FUTURA": RuleCategoryPLT(
        "CAT_PLT_FECHA_FUTURA", "Fecha de ensayo posterior a la fecha actual del sistema.", "ALERTA"
    ),
    "CAT_PLT_TIPO_ENSAYO_INVALIDO": RuleCategoryPLT(
        "CAT_PLT_TIPO_ENSAYO_INVALIDO", "Tipo de ensayo no admitido (debe ser 'i' para irregular).", "ALERTA"
    ),
    "CAT_PLT_NIVEL_NO_NUMERICO": _plt_category_projection(PLT_LEVEL_RULES_BY_CODE['ERR_PLT_NIVEL_NO_NUMERICO']),
    "CAT_PLT_NIVEL_NEGATIVO": RuleCategoryPLT(
        "CAT_PLT_NIVEL_NEGATIVO", "Valor de nivel no puede ser negativo.", "ALERTA"
    ),
    "CAT_PLT_NIVEL_LIMITE_EXCEDIDO": _plt_category_projection(PLT_LEVEL_RULES_BY_CODE['ERR_PLT_NIVEL_LIMITE_EXCEDIDO']),
    "CAT_PLT_MUESTRA_INVALIDA": _plt_category_projection(PLT_IDENTITY_RULES_BY_CODE['ERR_PLT_MUESTRA_LETRA_INVALIDA']),
    "CAT_PLT_MUESTRA_DUPLICADA": _plt_category_projection(PLT_GROUP_RULES_BY_CODE['ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA']),
    "CAT_PLT_CODIGO_MUESTRA_INCONGRUENTE": _plt_category_projection(PLT_IDENTITY_RULES_BY_CODE['ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE']),
    "CAT_PLT_LITO1_INVALIDA": _plt_category_projection(PLT_LITHOLOGY_RULES_BY_CODE['ERR_PLT_LITO1_NO_RECONOCIDO']),
    "CAT_PLT_LITOLOGIA_COMBINACION_INVALIDA": _plt_category_projection(PLT_LITHOLOGY_RULES_BY_CODE['ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA']),
    "CAT_PLT_TIPO_LITOLOGICO_INVALIDO": RuleCategoryPLT(
        "CAT_PLT_TIPO_LITOLOGICO_INVALIDO", "Tipo litológico no pertenece a los 5 grupos admitidos.", "ALERTA"
    ),
    "CAT_PLT_TIPO_LITOLOGICO_INCONGRUENTE": _plt_category_projection(PLT_LITHOLOGY_RULES_BY_CODE['ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE']),
    "CAT_PLT_COORD_ESTE_RANGO": _plt_category_projection(PLT_COORDINATE_RULES_BY_CODE['ERR_PLT_ESTE_RANGO']),
    "CAT_PLT_COORD_NORTE_RANGO": _plt_category_projection(PLT_COORDINATE_RULES_BY_CODE['ERR_PLT_NORTE_RANGO']),
    "CAT_PLT_ELEVACION_RANGO": _plt_category_projection(PLT_COORDINATE_RULES_BY_CODE['ERR_PLT_ELEVACION_RANGO']),
    "CAT_PLT_ESPESOR_D_RANGO": _plt_category_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_ESPESOR_D_RANGO']),
    "CAT_PLT_LONGITUD_L_RANGO": _plt_category_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_LONGITUD_L_RANGO']),
    "CAT_PLT_ANCHO_W1_RANGO": _plt_category_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_ANCHO_W1_RANGO']),
    "CAT_PLT_ANCHO_W2_RANGO": _plt_category_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_ANCHO_W2_RANGO']),
    "CAT_PLT_ANCHO_W_INCONGRUENTE": _plt_category_projection(PLT_GEOMETRY_RULES_BY_CODE['ERR_PLT_ANCHO_W_INCONGRUENTE']),
    "CAT_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE": _plt_category_projection(PLT_GEOMETRY_RULES_BY_CODE['ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE']),
    "CAT_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE": _plt_category_projection(PLT_GEOMETRY_RULES_BY_CODE['ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE']),
    "CAT_PLT_FUERZA_P_RANGO": _plt_category_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_FUERZA_P_RANGO']),
    "CAT_PLT_DIRECCION_ROTURA_INVALIDA": _plt_category_projection(PLT_CATALOG_RULES_BY_CODE['ERR_PLT_DIRECCION_ROTURA_CATALOGO']),
    "CAT_PLT_TIPO_FRACTURA_INVALIDO": _plt_category_projection(PLT_CATALOG_RULES_BY_CODE['ERR_PLT_TIPO_FRACTURA_CATALOGO']),
    "CAT_PLT_DIAMETRO_EQUIV_INCONGRUENTE": _plt_category_projection(PLT_FORMULA_RULES_BY_CODE['ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE']),
    "CAT_PLT_FACTOR_F_INCONGRUENTE": _plt_category_projection(PLT_FORMULA_RULES_BY_CODE['ERR_PLT_FACTOR_F_INCONGRUENTE']),
    "CAT_PLT_IS_INCONGRUENTE": _plt_category_projection(PLT_FORMULA_RULES_BY_CODE['ERR_PLT_IS_INCONGRUENTE']),
    "CAT_PLT_IS50_INCONGRUENTE": _plt_category_projection(PLT_FORMULA_RULES_BY_CODE['ERR_PLT_IS50_INCONGRUENTE']),
    "CAT_PLT_FACTOR_K_INCONGRUENTE": _plt_category_projection(PLT_STRENGTH_RULES_BY_CODE['ERR_PLT_FACTOR_K_INCORRECTO']),
    "CAT_PLT_FACTOR_K_RANGO": _plt_category_projection(PLT_STRENGTH_RULES_BY_CODE['ERR_PLT_FACTOR_K_RANGO']),
    "CAT_PLT_UCS_INCONGRUENTE": _plt_category_projection(PLT_STRENGTH_RULES_BY_CODE['ERR_PLT_UCS_INCONGRUENTE']),
    "CAT_PLT_RESISTENCIA_ISRM_INCONGRUENTE": _plt_category_projection(PLT_STRENGTH_RULES_BY_CODE['ERR_PLT_RESISTENCIA_ISRM_CATALOGO']),
    "CAT_PLT_FORMULA_ERROR": _plt_category_projection(PLT_GROUP_INTEGRITY_RULES_BY_CODE['ERR_PLT_CELDA_ANOMALA']),
    "CAT_PLT_SECUENCIA_DESORDEN": _plt_category_projection(PLT_GROUP_RULES_BY_CODE['WRN_PLT_SECUENCIA_DESORDEN']),
    "CAT_PLT_CELDA_INCOMPLETA": _plt_category_projection(PLT_GROUP_RULES_BY_CODE['WRN_PLT_CELDA_INCOMPLETA']),
    "CAT_PLT_CELDA_EXCEDENTE": _plt_category_projection(PLT_GROUP_RULES_BY_CODE['WRN_PLT_CELDA_EXCEDENTE']),
    "CAT_PLT_COORD_DUPLICADAS_MUESTRAS": _plt_category_projection(PLT_GROUP_INTEGRITY_RULES_BY_CODE['ERR_PLT_COORD_DUPLICADAS_EN_CELDA']),
    "CAT_PLT_CARGA_P_PRECAUCION": _plt_category_projection(PLT_LOAD_RULES_BY_CODE['WRN_PLT_CARGA_P_ALTA']),
    "CAT_PLT_CARGA_P_VERIFICACION": _plt_category_projection(PLT_LOAD_RULES_BY_CODE['ERR_PLT_CARGA_P_VERIFICACION']),
    "CAT_PLT_OBSERVACION_OBLIGATORIA_P": _plt_category_projection(PLT_LOAD_RULES_BY_CODE['ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P']),
    "CAT_PLT_GEOMETRIA_INVALIDA": _plt_category_projection(PLT_GEOMETRY_RULES_BY_CODE['WRN_PLT_GEOMETRIA_FUERA_NORMA']),
}

# Categorías que aplican exclusivamente al Formato de Campo Compacto (03 feb1.xlsx)
COMPACT_FIELD_CATEGORIES: Set[str] = {
    "CAT_CAMPO_OBLIGATORIO_VACIO",
    "CAT_PLT_MUESTRA_INVALIDA",
    "CAT_PLT_MUESTRA_DUPLICADA",
    "CAT_PLT_CODIGO_MUESTRA_INCONGRUENTE",
    "CAT_PLT_LITO1_INVALIDA",
    "CAT_PLT_LITOLOGIA_COMBINACION_INVALIDA",
    "CAT_PLT_COORD_ESTE_RANGO",
    "CAT_PLT_COORD_NORTE_RANGO",
    "CAT_PLT_ELEVACION_RANGO",
    "CAT_PLT_COORD_DUPLICADAS_MUESTRAS",
    "CAT_PLT_ESPESOR_D_RANGO",
    "CAT_PLT_LONGITUD_L_RANGO",
    "CAT_PLT_ANCHO_W1_RANGO",
    "CAT_PLT_ANCHO_W2_RANGO",
    "CAT_PLT_ANCHO_W_INCONGRUENTE",
    "CAT_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE",
    "CAT_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE",
    "CAT_PLT_GEOMETRIA_INVALIDA",
    "CAT_PLT_FUERZA_P_RANGO",
    "CAT_PLT_CARGA_P_PRECAUCION",
    "CAT_PLT_CARGA_P_VERIFICACION",
    "CAT_PLT_OBSERVACION_OBLIGATORIA_P",
    "CAT_PLT_DIRECCION_ROTURA_INVALIDA",
    "CAT_PLT_TIPO_FRACTURA_INVALIDO",
    "CAT_PLT_DIAMETRO_EQUIV_INCONGRUENTE",
    "CAT_PLT_FACTOR_F_INCONGRUENTE",
    "CAT_PLT_IS_INCONGRUENTE",
    "CAT_PLT_IS50_INCONGRUENTE",
    "CAT_PLT_UCS_INCONGRUENTE",
    "CAT_PLT_RESISTENCIA_ISRM_INCONGRUENTE",
    "CAT_PLT_FORMULA_ERROR",
    "CAT_PLT_SECUENCIA_DESORDEN",
    "CAT_PLT_CELDA_INCOMPLETA",
    "CAT_PLT_CELDA_EXCEDENTE",
}


def _dormant_plt_rule(code):
    descriptor = DORMANT_RULES_BY_CODE[code]
    return ErrorRulePLT(descriptor.code, descriptor.category_code, list(descriptor.columns), descriptor.message_template)


# ===========================================================================
# 2. REGLAS DETALLADAS DE ERROR
# ===========================================================================
RULES_REGISTRY_PLT: Dict[str, ErrorRulePLT] = {
    "ERR_PLT_CAMPO_OBLIGATORIO_VACIO": _plt_rule_projection(PLT_REQUIRED_RULES_BY_CODE['ERR_PLT_CAMPO_OBLIGATORIO_VACIO']),
    "ERR_PLT_CAMPANIA_RANGO": _plt_rule_projection(PLT_ADMINISTRATIVE_RULES_BY_CODE['ERR_PLT_CAMPANIA_RANGO']),
    "ERR_PLT_FORMATO_FECHA_INVALIDO": _plt_rule_projection(PLT_ADMINISTRATIVE_RULES_BY_CODE['ERR_PLT_FORMATO_FECHA_INVALIDO']),
    "ERR_PLT_FECHA_FUTURA": _dormant_plt_rule("ERR_PLT_FECHA_FUTURA"),
    "ERR_PLT_TIPO_ENSAYO_CATALOGO": _dormant_plt_rule("ERR_PLT_TIPO_ENSAYO_CATALOGO"),
    "ERR_PLT_NIVEL_NO_NUMERICO": _plt_rule_projection(PLT_LEVEL_RULES_BY_CODE['ERR_PLT_NIVEL_NO_NUMERICO']),
    "ERR_PLT_NIVEL_RANGO": _dormant_plt_rule("ERR_PLT_NIVEL_RANGO"),
    "ERR_PLT_NIVEL_LIMITE_EXCEDIDO": _plt_rule_projection(PLT_LEVEL_RULES_BY_CODE['ERR_PLT_NIVEL_LIMITE_EXCEDIDO']),
    "ERR_PLT_MUESTRA_LETRA_INVALIDA": _plt_rule_projection(PLT_IDENTITY_RULES_BY_CODE['ERR_PLT_MUESTRA_LETRA_INVALIDA']),
    "WRN_PLT_MUESTRA_LETRA_INVALIDA": _dormant_plt_rule("WRN_PLT_MUESTRA_LETRA_INVALIDA"),
    "ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA": _plt_rule_projection(PLT_GROUP_RULES_BY_CODE['ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA']),
    "ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE": _plt_rule_projection(PLT_IDENTITY_RULES_BY_CODE['ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE']),
    "ERR_PLT_LITO1_NO_RECONOCIDO": _plt_rule_projection(PLT_LITHOLOGY_RULES_BY_CODE['ERR_PLT_LITO1_NO_RECONOCIDO']),
    "ERR_PLT_LITO2_NO_RECONOCIDO": _plt_rule_projection(PLT_LITHOLOGY_RULES_BY_CODE['ERR_PLT_LITO2_NO_RECONOCIDO']),
    "ERR_PLT_LITO3_NO_RECONOCIDO": _plt_rule_projection(PLT_LITHOLOGY_RULES_BY_CODE['ERR_PLT_LITO3_NO_RECONOCIDO']),
    "ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA": _plt_rule_projection(PLT_LITHOLOGY_RULES_BY_CODE['ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA']),
    "ERR_PLT_TIPO_LITOLOGICO_CATALOGO": _dormant_plt_rule("ERR_PLT_TIPO_LITOLOGICO_CATALOGO"),
    "ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE": _plt_rule_projection(PLT_LITHOLOGY_RULES_BY_CODE['ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE']),
    "ERR_PLT_ESTE_RANGO": _plt_rule_projection(PLT_COORDINATE_RULES_BY_CODE['ERR_PLT_ESTE_RANGO']),
    "ERR_PLT_NORTE_RANGO": _plt_rule_projection(PLT_COORDINATE_RULES_BY_CODE['ERR_PLT_NORTE_RANGO']),
    "ERR_PLT_ELEVACION_RANGO": _plt_rule_projection(PLT_COORDINATE_RULES_BY_CODE['ERR_PLT_ELEVACION_RANGO']),
    "ERR_PLT_ESPESOR_D_RANGO": _plt_rule_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_ESPESOR_D_RANGO']),
    "ERR_PLT_LONGITUD_L_RANGO": _plt_rule_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_LONGITUD_L_RANGO']),
    "ERR_PLT_ANCHO_W1_RANGO": _plt_rule_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_ANCHO_W1_RANGO']),
    "ERR_PLT_ANCHO_W2_RANGO": _plt_rule_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_ANCHO_W2_RANGO']),
    "ERR_PLT_ANCHO_W_RANGO": _plt_rule_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_ANCHO_W_RANGO']),
    "ERR_PLT_ANCHO_W_INCONGRUENTE": _plt_rule_projection(PLT_GEOMETRY_RULES_BY_CODE['ERR_PLT_ANCHO_W_INCONGRUENTE']),
    "ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE": _plt_rule_projection(PLT_GEOMETRY_RULES_BY_CODE['ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE']),
    "ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE": _plt_rule_projection(PLT_GEOMETRY_RULES_BY_CODE['ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE']),
    "ERR_PLT_FUERZA_P_RANGO": _plt_rule_projection(PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_FUERZA_P_RANGO']),
    "ERR_PLT_DIRECCION_ROTURA_CATALOGO": _plt_rule_projection(PLT_CATALOG_RULES_BY_CODE['ERR_PLT_DIRECCION_ROTURA_CATALOGO']),
    "ERR_PLT_TIPO_FRACTURA_CATALOGO": _plt_rule_projection(PLT_CATALOG_RULES_BY_CODE['ERR_PLT_TIPO_FRACTURA_CATALOGO']),
    "ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE": _plt_rule_projection(PLT_FORMULA_RULES_BY_CODE['ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE']),
    "ERR_PLT_FACTOR_F_INCONGRUENTE": _plt_rule_projection(PLT_FORMULA_RULES_BY_CODE['ERR_PLT_FACTOR_F_INCONGRUENTE']),
    "ERR_PLT_IS_INCONGRUENTE": _plt_rule_projection(PLT_FORMULA_RULES_BY_CODE['ERR_PLT_IS_INCONGRUENTE']),
    "ERR_PLT_IS50_INCONGRUENTE": _plt_rule_projection(PLT_FORMULA_RULES_BY_CODE['ERR_PLT_IS50_INCONGRUENTE']),
    "ERR_PLT_FACTOR_K_INCORRECTO": _plt_rule_projection(PLT_STRENGTH_RULES_BY_CODE['ERR_PLT_FACTOR_K_INCORRECTO']),
    "ERR_PLT_FACTOR_K_RANGO": _plt_rule_projection(PLT_STRENGTH_RULES_BY_CODE['ERR_PLT_FACTOR_K_RANGO']),
    "ERR_PLT_UCS_INCONGRUENTE": _plt_rule_projection(PLT_STRENGTH_RULES_BY_CODE['ERR_PLT_UCS_INCONGRUENTE']),
    "ERR_PLT_RESISTENCIA_ISRM_CATALOGO": _plt_rule_projection(PLT_STRENGTH_RULES_BY_CODE['ERR_PLT_RESISTENCIA_ISRM_CATALOGO']),
    "ERR_PLT_CELDA_ANOMALA": _plt_rule_projection(PLT_GROUP_INTEGRITY_RULES_BY_CODE['ERR_PLT_CELDA_ANOMALA']),
    "WRN_PLT_SECUENCIA_DESORDEN": _plt_rule_projection(PLT_GROUP_RULES_BY_CODE['WRN_PLT_SECUENCIA_DESORDEN']),
    "WRN_PLT_CELDA_INCOMPLETA": _plt_rule_projection(PLT_GROUP_RULES_BY_CODE['WRN_PLT_CELDA_INCOMPLETA']),
    "WRN_PLT_CELDA_EXCEDENTE": _plt_rule_projection(PLT_GROUP_RULES_BY_CODE['WRN_PLT_CELDA_EXCEDENTE']),
    "ERR_PLT_COORD_DUPLICADAS_EN_CELDA": _plt_rule_projection(PLT_GROUP_INTEGRITY_RULES_BY_CODE['ERR_PLT_COORD_DUPLICADAS_EN_CELDA']),
    "WRN_PLT_CARGA_P_ALTA": _plt_rule_projection(PLT_LOAD_RULES_BY_CODE['WRN_PLT_CARGA_P_ALTA']),
    "ERR_PLT_CARGA_P_VERIFICACION": _plt_rule_projection(PLT_LOAD_RULES_BY_CODE['ERR_PLT_CARGA_P_VERIFICACION']),
    "ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P": _plt_rule_projection(PLT_LOAD_RULES_BY_CODE['ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P']),
    "WRN_PLT_GEOMETRIA_FUERA_NORMA": _plt_rule_projection(PLT_GEOMETRY_RULES_BY_CODE['WRN_PLT_GEOMETRIA_FUERA_NORMA']),
}


MIGRATED_RULES_PLT = tuple([*PLT_CATALOG_RULES, *PLT_LOAD_RULES, *PLT_COORDINATE_RULES, *PLT_POSITIVE_RULES, *PLT_GEOMETRY_RULES, *PLT_FORMULA_RULES, *PLT_STRENGTH_RULES, *PLT_IDENTITY_RULES, *PLT_GROUP_RULES, *PLT_GROUP_INTEGRITY_RULES, *PLT_ADMINISTRATIVE_RULES, *PLT_LEVEL_RULES, *PLT_LITHOLOGY_RULES, *PLT_REQUIRED_RULES])
MIGRATED_RULES_PLT_BY_CODE = {rule.code: rule for rule in MIGRATED_RULES_PLT}


def plt_rule_applies(code):
    if code in DORMANT_RULES_BY_CODE:return False
    definition = MIGRATED_RULES_PLT_BY_CODE.get(code)
    return definition is None or (definition.enabled and 'backend' in definition.scope and 'excel_review' in definition.operations)


def get_plt_rule_severity(rule):
    definition = MIGRATED_RULES_PLT_BY_CODE.get(rule.code)
    if definition is not None:
        severity = severity_for(definition,'excel_review')
        return 'ALERTA' if severity == 'CRITICA' else severity
    category = CATEGORIES_REGISTRY_PLT.get(rule.category_code)
    return category.severity if category else 'ALERTA'


def get_plt_category_severity(category):
    severities = {'ALERTA' if severity_for(rule,'excel_review') == 'CRITICA' else severity_for(rule,'excel_review')
                  for rule in MIGRATED_RULES_PLT_BY_CODE.values() if rule.category_code == category.code}
    if len(severities) > 1:
        raise ValueError('Mixed migrated PLT category severities require an explicit report policy: ' + category.code)
    return next(iter(severities)) if severities else category.severity
