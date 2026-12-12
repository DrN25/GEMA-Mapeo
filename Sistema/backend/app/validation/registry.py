from .definitions.dormant_rules import DORMANT_RULES_BY_CODE
from .definitions.numeric import NUMERIC_RULE
from .definitions.boundary import BOUNDARY_RULES, BOUNDARY_RULES_BY_CODE
from .definitions.workbook import WORKBOOK_RULES, WORKBOOK_RULES_BY_CODE
from .definitions.cell_geometry import CELL_GEOMETRY_RULES, CELL_GEOMETRY_RULES_BY_CODE
from .definitions.cell_geometry_policy import CELL_THRESHOLDS
from .definitions.geology import GEOLOGY_RULES, GEOLOGY_RULES_BY_CODE
from .definitions.header_checks import HEADER_CHECK_RULES, HEADER_CHECK_RULES_BY_CODE, HEADER_CATEGORY_NAMES
from .definitions.resistance import RESISTANCE_RULES, RESISTANCE_RULES_BY_CODE
from .definitions.spacing import SPACING_RULES, SPACING_RULES_BY_CODE
from .definitions.rqd import RQD_RULES, RQD_RULES_BY_CODE, RQD_CATEGORY_NAMES
from .definitions.structure_geometry import STRUCTURE_GEOMETRY_RULES, STRUCTURE_GEOMETRY_RULES_BY_CODE
from .definitions.structure_relations import STRUCTURE_RELATION_RULES, STRUCTURE_RELATION_RULES_BY_CODE, DIP_CATEGORY_NAME
from .thresholds import STRUCTURE_DISTANCE_TOLERANCE, STRUCTURE_COORD_TOLERANCE
from .definitions.structure_catalogs import STRUCTURE_CATALOG_RULES, STRUCTURE_CATALOG_RULES_BY_CODE, STRUCTURE_CATEGORY_NAMES
from .definitions.control_blast import CONTROL_BLAST_RULES, CONTROL_BLAST_CATEGORY_NAMES
from .definitions.water import WATER_RULES, WATER_RULES_BY_CODE
# Canonical mapping rule metadata. Compatibility exports live in core/rules.py.

class RuleCategory:
    def __init__(self, code: str, name: str, severity: str, observation_name: str = ""):
        self.code = code
        self.name = name  # Nombre completo para administrador (con recomendaciones si las hubiera)
        self.observation_name = observation_name or name  # Nombre limpio sin recomendaciones para otros roles
        self.severity = severity

    def get_name(self, es_admin: bool = True) -> str:
        return self.name if es_admin else self.observation_name


class ErrorRule:
    def __init__(
        self, 
        code: str, 
        category_code: str, 
        columns: list, 
        message_template: str,
        description: str = "",
        technical_formula: str = "",
        example_ok: str = "",
        example_error: str = "",
        tipo_mapeo: str = "Mapeo de Celdas",
        observation_template: str = "",
        recommendation_template: str = ""
    ):
        self.code = code
        self.category_code = category_code
        self.columns = columns
        self.message_template = message_template
        self.observation_template = observation_template or message_template
        self.recommendation_template = recommendation_template
        self.description = description
        self.technical_formula = technical_formula
        self.example_ok = example_ok
        self.example_error = example_error
        self.tipo_mapeo = tipo_mapeo

    def format_message(self, es_admin: bool = True, **kwargs) -> str:
        template = self.message_template if (es_admin or not self.recommendation_template) else self.observation_template
        try:
            return template.format(**kwargs)
        except Exception:
            # Fallback in case of formatting error
            return template


def _dormant_rule(code):
    descriptor = DORMANT_RULES_BY_CODE[code]
    return ErrorRule(descriptor.code, descriptor.category_code, list(descriptor.columns), descriptor.message_template)


def _report_rule(definition):
    return ErrorRule(definition.code,definition.category_code,list(definition.columns),definition.message,
                     observation_template=definition.observation_template,
                     recommendation_template=definition.recommendation_template,
                     description=definition.description,technical_formula=definition.technical_formula,
                     example_ok=definition.example_ok,example_error=definition.example_error,
                     tipo_mapeo=definition.tipo_mapeo)


# 1. CATEGORÍAS MAESTRAS (Reemplaza la lista estática y desordenada anterior)
CATEGORIES_REGISTRY = {
    # Alertas (Física, Rangos y Catálogos obligatorios)
    "CAT_DIP_TALUD_RANGO": RuleCategory(
        "CAT_DIP_TALUD_RANGO", 
        HEADER_CATEGORY_NAMES['CAT_DIP_TALUD_RANGO'],
        "ALERTA"
    ),
    "CAT_AGUA_CODIGO_INVALIDO": RuleCategory(
        "CAT_AGUA_CODIGO_INVALIDO", 
        "Código de agua '76 / '89 no admitido. Debe ser C, H, M, E o F.", 
        "ALERTA"
    ),
    "CAT_AGUA_LIMITE_EXCEDIDO": RuleCategory(
        "CAT_AGUA_LIMITE_EXCEDIDO", 
        "Valor de agua '76 / '89 fuera del rango de la escala.", 
        "ALERTA"
    ),
    "CAT_AGUA_INCONGRUENTE": RuleCategory(
        "CAT_AGUA_INCONGRUENTE", 
        "El valor de agua '76 / '89 no coincide con el código.", 
        "ALERTA"
    ),
    "CAT_DUREZA_INVALIDA": RuleCategory(
        "CAT_DUREZA_INVALIDA", 
        "Dureza '76 / '89 no admitida. Debe ser R0 a R6.", 
        "ALERTA"
    ),
    "CAT_RESISTENCIA_LIMITE_EXCEDIDO": RuleCategory(
        "CAT_RESISTENCIA_LIMITE_EXCEDIDO", 
        "Puntaje de resistencia '76 / '89 fuera del rango permitido.", 
        "ALERTA"
    ),
    "CAT_RESISTENCIA_INCONGRUENTE": RuleCategory(
        "CAT_RESISTENCIA_INCONGRUENTE", 
        "El puntaje de resistencia '76 / '89 no coincide con la dureza.", 
        "ALERTA"
    ),
    "CAT_CONTROL_ESTRUCTURAL_FUERA_LIMITES": RuleCategory(
        "CAT_CONTROL_ESTRUCTURAL_FUERA_LIMITES", 
        CONTROL_BLAST_CATEGORY_NAMES['CAT_CONTROL_ESTRUCTURAL_FUERA_LIMITES'],
        "ALERTA"
    ),
    "CAT_EFECTOS_VOLADURA_EXCEDE_ESCALA": RuleCategory(
        "CAT_EFECTOS_VOLADURA_EXCEDE_ESCALA", 
        CONTROL_BLAST_CATEGORY_NAMES['CAT_EFECTOS_VOLADURA_EXCEDE_ESCALA'],
        "ALERTA"
    ),
    "CAT_RQD_SUPERIOR_100": RuleCategory(
        "CAT_RQD_SUPERIOR_100", 
        RQD_CATEGORY_NAMES['CAT_RQD_SUPERIOR_100'],
        "ALERTA"
    ),
    "CAT_RQD_INCONGRUENTE": RuleCategory(
        "CAT_RQD_INCONGRUENTE", 
        RQD_CATEGORY_NAMES['CAT_RQD_INCONGRUENTE'],
        "ALERTA"
    ),
    "CAT_ESPACIAMIENTO_PROMEDIO_CERO": RuleCategory(
        "CAT_ESPACIAMIENTO_PROMEDIO_CERO", 
        "El espaciamiento promedio '76 / '89 no puede ser 0.0 m (debe ser mayor a cero).", 
        "ALERTA"
    ),
    "CAT_ESPACIAMIENTO_PROMEDIO_NEGATIVO": RuleCategory(
        "CAT_ESPACIAMIENTO_PROMEDIO_NEGATIVO", 
        "El espaciamiento promedio '76 / '89 debe ser positivo.", 
        "ALERTA"
    ),
    "CAT_ESPACIAMIENTO_RATING_RANGO": RuleCategory(
        "CAT_ESPACIAMIENTO_RATING_RANGO", 
        "Puntaje de espaciamiento '76 / '89 fuera de rango.", 
        "ALERTA"
    ),
    "CAT_ESPACIAMIENTO_NO_ALINEADO": RuleCategory(
        "CAT_ESPACIAMIENTO_NO_ALINEADO", 
        "El puntaje de espaciamiento '76 / '89 no coincide con el promedio.", 
        "ALERTA"
    ),
    "CAT_TIPO_ESTRUCTURA_INVALIDO": RuleCategory(
        "CAT_TIPO_ESTRUCTURA_INVALIDO", 
        "Tipo de estructura geológica no permitida.", 
        "ALERTA"
    ),
    "CAT_RELLENO_INVALIDO": RuleCategory(
        "CAT_RELLENO_INVALIDO", 
        "Tipo de relleno no pertenece al catálogo.", 
        "ALERTA"
    ),
    "CAT_JRC_RANGO": RuleCategory(
        "CAT_JRC_RANGO", 
        STRUCTURE_CATEGORY_NAMES['CAT_JRC_RANGO'],
        "ALERTA"
    ),
    "CAT_RUGOSIDAD_RANGO": RuleCategory(
        "CAT_RUGOSIDAD_RANGO", 
        STRUCTURE_CATEGORY_NAMES['CAT_RUGOSIDAD_RANGO'],
        "ALERTA"
    ),
    "CAT_FORMA_ESTRUCTURA_INVALIDA": RuleCategory(
        "CAT_FORMA_ESTRUCTURA_INVALIDA", 
        STRUCTURE_CATEGORY_NAMES['CAT_FORMA_ESTRUCTURA_INVALIDA'],
        "ALERTA"
    ),
    "CAT_ALTERACION_INVALIDA": RuleCategory(
        "CAT_ALTERACION_INVALIDA", 
        "Código de alteración inválido.", 
        "ALERTA"
    ),
    "CAT_ESPESOR_SUPERIOR_ABERTURA": RuleCategory(
        "CAT_ESPESOR_SUPERIOR_ABERTURA", 
        "Espesor del relleno es superior a la abertura total.", 
        "ALERTA"
    ),
    "CAT_ABERTURA_EXCEDE_CELDA": RuleCategory(
        "CAT_ABERTURA_EXCEDE_CELDA", 
        "La abertura de la falla supera la longitud de la celda.", 
        "ALERTA"
    ),
    "CAT_UCS_DIVERGENTE_IS50": RuleCategory(
        "CAT_UCS_DIVERGENTE_IS50", 
        "Los valores de UCS e Is50 no guardan relación física válida.", 
        "ALERTA"
    ),
    "CAT_LITOLOGIA_COMBINACION_INVALIDA": RuleCategory(
        "CAT_LITOLOGIA_COMBINACION_INVALIDA", 
        "Combinación litológica Lito 1-2-3 inválida según el catálogo.", 
        "ALERTA"
    ),
    "CAT_UNIDAD_LITOLOGICA_INCONGRUENTE": RuleCategory(
        "CAT_UNIDAD_LITOLOGICA_INCONGRUENTE", 
        "La unidad litológica no coincide con la litología.", 
        "ALERTA"
    ),
    "CAT_DIP_ESTRUC_RANGO": RuleCategory(
        "CAT_DIP_ESTRUC_RANGO", 
        DIP_CATEGORY_NAME,
        "ALERTA"
    ),

    "CAT_ESPESOR_NEGATIVO": RuleCategory(
        "CAT_ESPESOR_NEGATIVO", 
        "El espesor del relleno no puede ser un valor negativo.", 
        "ALERTA"
    ),
    "CAT_ABERTURA_NEGATIVO": RuleCategory(
        "CAT_ABERTURA_NEGATIVO", 
        "La abertura total no puede ser un valor negativo.", 
        "ALERTA"
    ),
    "CAT_CONTINUIDAD_NEGATIVA": RuleCategory(
        "CAT_CONTINUIDAD_NEGATIVA", 
        "La continuidad no puede ser un valor negativo.", 
        "ALERTA"
    ),
    "CAT_ESPACIAMIENTO_NEGATIVO": RuleCategory(
        "CAT_ESPACIAMIENTO_NEGATIVO", 
        "El espaciamiento no puede ser un valor negativo.", 
        "ALERTA"
    ),
    "CAT_NUMERO_ESTRUCTURAS_DECIMAL": RuleCategory(
        "CAT_NUMERO_ESTRUCTURAS_DECIMAL", 
        "En número de estructuras solamente se permiten números enteros.", 
        "ALERTA"
    ),
    "CAT_CELDA_PADRE_MISSING": RuleCategory(
        "CAT_CELDA_PADRE_MISSING", 
        "La fila no tiene una celda de mapeo asociada en CELDA.", 
        "ALERTA"
    ),

    # Advertencias de Consistencia y Formato
    "CAT_AGUA_VALOR_MEDIO": RuleCategory(
        "CAT_AGUA_VALOR_MEDIO", 
        "El valor de agua '76 / '89 no es un valor estándar del catálogo.", 
        "ADVERTENCIA"
    ),
    "CAT_RESISTENCIA_VALOR_ALEJADO": RuleCategory(
        "CAT_RESISTENCIA_VALOR_ALEJADO", 
        "El puntaje de resistencia '76 / '89 no coincide con el catálogo.", 
        "ADVERTENCIA"
    ),
    "CAT_EFECTOS_VOLADURA_VALOR_MEDIO": RuleCategory(
        "CAT_EFECTOS_VOLADURA_VALOR_MEDIO", 
        CONTROL_BLAST_CATEGORY_NAMES['CAT_EFECTOS_VOLADURA_VALOR_MEDIO'],
        "ADVERTENCIA"
    ),
    "CAT_RQD_VAL_VALOR_ALEJADO": RuleCategory(
        "CAT_RQD_VAL_VALOR_ALEJADO", 
        RQD_CATEGORY_NAMES['CAT_RQD_VAL_VALOR_ALEJADO'],
        "ADVERTENCIA"
    ),
    "CAT_ESPACIAMIENTO_VALOR_MEDIO": RuleCategory(
        "CAT_ESPACIAMIENTO_VALOR_MEDIO", 
        "El puntaje de espaciamiento '76 / '89 no es un valor estándar del catálogo.", 
        "ADVERTENCIA"
    ),
    "CAT_TIPO_ESTRUCTURA_J": RuleCategory(
        "CAT_TIPO_ESTRUCTURA_J", 
        STRUCTURE_CATEGORY_NAMES['CAT_TIPO_ESTRUCTURA_J'],
        "ADVERTENCIA"
    ),
    "CAT_UCS_VS_IS50_K_DIVERGENTE": RuleCategory(
        "CAT_UCS_VS_IS50_K_DIVERGENTE", 
        "El valor de UCS difiere del producto Is50 * K.", 
        "ADVERTENCIA"
    ),
    
    # RMR y Consistencia Geométrica de Dips y Coordenadas
    "CAT_RMR_CERO": RuleCategory(
        "CAT_RMR_CERO",
        HEADER_CATEGORY_NAMES['CAT_RMR_CERO'],
        "ALERTA"
    ),
    "CAT_DIP_TALUD_DISCREPANCIA": RuleCategory(
        "CAT_DIP_TALUD_DISCREPANCIA",
        "Diferencia entre DIP_TALUD y el valor esperado de la celda.",
        "ADVERTENCIA"
    ),
    "CAT_DIP_DISCREPANCIA_COORD": RuleCategory(
        "CAT_DIP_DISCREPANCIA_COORD",
        "Diferencia entre DIP y el calculado por coordenadas.",
        "ADVERTENCIA"
    ),
    "CAT_AZ_HOLE_DISCREPANCIA": RuleCategory(
        "CAT_AZ_HOLE_DISCREPANCIA",
        "Diferencia entre AZ_HOLE y el calculado por coordenadas.",
        "ADVERTENCIA"
    ),

    # Nuevas Categorías Geométricas, Duplicados y Estructurales
    "CAT_GEOM_COORDENADAS": RuleCategory(
        "CAT_GEOM_COORDENADAS",
        "Coordenadas fuera del rango del proyecto.",
        "ALERTA"
    ),
    "CAT_GEOM_LONGITUD": RuleCategory(
        "CAT_GEOM_LONGITUD",
        "Celda con distancia cero (FROM y TO iguales).",
        "ALERTA"
    ),
    "CAT_GEOM_NIVEL": RuleCategory(
        "CAT_GEOM_NIVEL",
        "Diferencia entre la Cota promedio y el Nivel.",
        "ADVERTENCIA"
    ),
    "CAT_DUPLICADOS_CELDA": RuleCategory(
        "CAT_DUPLICADOS_CELDA",
        "Código de celda repetido en el archivo.",
        "ALERTA"
    ),
    "CAT_DUPLICADOS_GEOMETRIA": RuleCategory(
        "CAT_DUPLICADOS_GEOMETRIA",
        "Coordenadas FROM-TO repetidas en otra celda.",
        "ALERTA"
    ),
    "CAT_DISTANCIA_CELDA": RuleCategory(
        "CAT_DISTANCIA_CELDA",
        "Diferencia entre Dist.Celda y coordenadas 3D.",
        "ALERTA"
    ),
    "CAT_ESTRUCTURA_LIMITES": RuleCategory(
        "CAT_ESTRUCTURA_LIMITES",
        "Dist. de estr. supera la longitud de la celda.",
        "ALERTA"
    ),
    "CAT_ESTRUCTURA_GEOMETRIA": RuleCategory(
        "CAT_ESTRUCTURA_GEOMETRIA",
        "Coordenadas (x, y, z) de la estructura fuera de la línea de la celda.",
        "ALERTA"
    ),
    "CAT_ESTRUCTURA_CALCULO": RuleCategory(
        "CAT_ESTRUCTURA_CALCULO",
        "Diferencia entre coordenadas declaradas (x, y, z) y coordenadas calculadas.",
        "ADVERTENCIA"
    ),

    # Vacíos
    "CAT_CAMPO_OBLIGATORIO_VACIO": RuleCategory(
        "CAT_CAMPO_OBLIGATORIO_VACIO", 
        "Campo obligatorio se encuentra vacío.", 
        "VACIO"
    )
}

# =============================================================================
# UMBRALES Y PARÁMETROS GEOMECÁNICOS DEL PROYECTO (SSOT CENTRALIZADO)
# =============================================================================
# Edita aquí los límites y tolerancias para que se sincronicen automáticamente
# tanto en el motor de validación del Excel como en el Diccionario de Reglas.
GEOMECHANICAL_THRESHOLDS = {
    **CELL_THRESHOLDS,
    'ESTRUCTURA_DISTANCIA_TOLERANCIA': STRUCTURE_DISTANCE_TOLERANCE,
    'ESTRUCTURA_COORD_TOLERANCIA': STRUCTURE_COORD_TOLERANCE,
}


# 2. REGLAS ESPECÍFICAS DE ERROR
RULES_REGISTRY = {
    # DIP_TALUD
    "ERR_DIP_TALUD_RANGO": _report_rule(HEADER_CHECK_RULES_BY_CODE['ERR_DIP_TALUD_RANGO']),

    # CONDICION DE AGUA
    **{rule.code: ErrorRule(rule.code, rule.category_code, list(rule.columns), rule.message,
                          observation_template=rule.observation_template,
                          recommendation_template=rule.recommendation_template)
       for rule in WATER_RULES},

    # DUREZA & RESISTENCIA
    "ERR_DUREZA_76_INVALIDA": _report_rule(RESISTANCE_RULES_BY_CODE['ERR_DUREZA_76_INVALIDA']),
    "ERR_DUREZA_89_INVALIDA": _report_rule(RESISTANCE_RULES_BY_CODE['ERR_DUREZA_89_INVALIDA']),
    "ERR_RESISTENCIA_76_LIMITE_EXCEDIDO": _report_rule(RESISTANCE_RULES_BY_CODE['ERR_RESISTENCIA_76_LIMITE_EXCEDIDO']),
    "ERR_RESISTENCIA_89_LIMITE_EXCEDIDO": _report_rule(RESISTANCE_RULES_BY_CODE['ERR_RESISTENCIA_89_LIMITE_EXCEDIDO']),
    "ERR_RESISTENCIA_76_INCONGRUENTE": _report_rule(RESISTANCE_RULES_BY_CODE['ERR_RESISTENCIA_76_INCONGRUENTE']),
    "ERR_RESISTENCIA_89_INCONGRUENTE": _report_rule(RESISTANCE_RULES_BY_CODE['ERR_RESISTENCIA_89_INCONGRUENTE']),
    "WRN_RESISTENCIA_76_VALOR_ALEJADO": _report_rule(RESISTANCE_RULES_BY_CODE['WRN_RESISTENCIA_76_VALOR_ALEJADO']),
    "WRN_RESISTENCIA_89_VALOR_ALEJADO": _dormant_rule("WRN_RESISTENCIA_89_VALOR_ALEJADO"),

    # CONTROL ESTRUCTURAL
    **{rule.code: ErrorRule(rule.code, rule.category_code, list(rule.columns), rule.message,
                          observation_template=rule.observation_template,
                          recommendation_template=rule.recommendation_template)
       for rule in CONTROL_BLAST_RULES if rule.code.startswith('ERR_CONTROL_')},

    # EFECTOS DE VOLADURA
    **{rule.code: ErrorRule(rule.code, rule.category_code, list(rule.columns), rule.message,
                          observation_template=rule.observation_template,
                          recommendation_template=rule.recommendation_template)
       for rule in CONTROL_BLAST_RULES if rule.code.startswith(('ERR_EFECTOS_', 'WRN_EFECTOS_'))},

    # RQD
    'WRN_RQD_VAL_76_VALOR_ALEJADO': _report_rule(RQD_RULES_BY_CODE['WRN_RQD_VAL_76_VALOR_ALEJADO']),
    'WRN_RQD_VAL_89_VALOR_ALEJADO': _report_rule(RQD_RULES_BY_CODE['WRN_RQD_VAL_89_VALOR_ALEJADO']),
    'ERR_RQD_76_SUPERIOR_100': _report_rule(RQD_RULES_BY_CODE['ERR_RQD_76_SUPERIOR_100']),
    'ERR_RQD_89_SUPERIOR_100': _report_rule(RQD_RULES_BY_CODE['ERR_RQD_89_SUPERIOR_100']),
    'ERR_RQD_76_INCONGRUENTE': _report_rule(RQD_RULES_BY_CODE['ERR_RQD_76_INCONGRUENTE']),
    'ERR_RQD_89_INCONGRUENTE': _report_rule(RQD_RULES_BY_CODE['ERR_RQD_89_INCONGRUENTE']),

    # ESPACIAMIENTO
    "ERR_ESPACIAMIENTO_PROMEDIO_76_NEGATIVO": _report_rule(SPACING_RULES_BY_CODE['ERR_ESPACIAMIENTO_PROMEDIO_76_NEGATIVO']),
    "ERR_ESPACIAMIENTO_PROMEDIO_89_NEGATIVO": _report_rule(SPACING_RULES_BY_CODE['ERR_ESPACIAMIENTO_PROMEDIO_89_NEGATIVO']),
    "ERR_ESPACIAMIENTO_PROMEDIO_76_CERO": _report_rule(SPACING_RULES_BY_CODE['ERR_ESPACIAMIENTO_PROMEDIO_76_CERO']),
    "ERR_ESPACIAMIENTO_PROMEDIO_89_CERO": _report_rule(SPACING_RULES_BY_CODE['ERR_ESPACIAMIENTO_PROMEDIO_89_CERO']),
    "ERR_ESPACIAMIENTO_VALOR_76_RANGO": _report_rule(SPACING_RULES_BY_CODE['ERR_ESPACIAMIENTO_VALOR_76_RANGO']),
    "ERR_ESPACIAMIENTO_VALOR_89_RANGO": _report_rule(SPACING_RULES_BY_CODE['ERR_ESPACIAMIENTO_VALOR_89_RANGO']),
    "WRN_ESPACIAMIENTO_VALOR_76_VALOR_MEDIO": _report_rule(SPACING_RULES_BY_CODE['WRN_ESPACIAMIENTO_VALOR_76_VALOR_MEDIO']),
    "WRN_ESPACIAMIENTO_VALOR_89_VALOR_MEDIO": _report_rule(SPACING_RULES_BY_CODE['WRN_ESPACIAMIENTO_VALOR_89_VALOR_MEDIO']),
    "ERR_ESPACIAMIENTO_VALOR_76_NO_ALINEADO": _report_rule(SPACING_RULES_BY_CODE['ERR_ESPACIAMIENTO_VALOR_76_NO_ALINEADO']),
    "ERR_ESPACIAMIENTO_VALOR_89_NO_ALINEADO": _report_rule(SPACING_RULES_BY_CODE['ERR_ESPACIAMIENTO_VALOR_89_NO_ALINEADO']),

    # TIPO DE ESTRUCTURA
    'WRN_TIPO_ESTRUCTURA_J': _report_rule(STRUCTURE_CATALOG_RULES_BY_CODE['WRN_TIPO_ESTRUCTURA_J']),
    'ERR_TIPO_ESTRUCTURA_INVALIDO': _report_rule(STRUCTURE_CATALOG_RULES_BY_CODE['ERR_TIPO_ESTRUCTURA_INVALIDO']),

    # RELLENOS
    'ERR_RELLENO_1_INVALIDO': _report_rule(STRUCTURE_CATALOG_RULES_BY_CODE['ERR_RELLENO_1_INVALIDO']),
    'ERR_RELLENO_2_INVALIDO': _report_rule(STRUCTURE_CATALOG_RULES_BY_CODE['ERR_RELLENO_2_INVALIDO']),

    # JRC
    'ERR_JRC_RANGO': _report_rule(STRUCTURE_CATALOG_RULES_BY_CODE['ERR_JRC_RANGO']),

    # RUGOSIDAD
    'ERR_RUGOSIDAD_RANGO': _report_rule(STRUCTURE_CATALOG_RULES_BY_CODE['ERR_RUGOSIDAD_RANGO']),

    # FORMA
    'ERR_FORMA_ESTRUCTURA_INVALIDA': _report_rule(STRUCTURE_CATALOG_RULES_BY_CODE['ERR_FORMA_ESTRUCTURA_INVALIDA']),

    # ALTERACIÓN
    'ERR_ALTERACION_INVALIDA': _report_rule(STRUCTURE_CATALOG_RULES_BY_CODE['ERR_ALTERACION_INVALIDA']),

    # ESPESOR & ABERTURA
    'ERR_ESPESOR_NEGATIVO': _report_rule(STRUCTURE_RELATION_RULES_BY_CODE['ERR_ESPESOR_NEGATIVO']),
    'ERR_ABERTURA_NEGATIVO': _report_rule(STRUCTURE_RELATION_RULES_BY_CODE['ERR_ABERTURA_NEGATIVO']),
    'ERR_ESPESOR_SUPERIOR_ABERTURA': _report_rule(STRUCTURE_RELATION_RULES_BY_CODE['ERR_ESPESOR_SUPERIOR_ABERTURA']),
    'ERR_ABERTURA_EXCEDE_CELDA': _report_rule(STRUCTURE_RELATION_RULES_BY_CODE['ERR_ABERTURA_EXCEDE_CELDA']),

    # CONTINUIDAD & ESPACIAMIENTO STRUCT
    'ERR_CONTINUIDAD_NEGATIVA': _report_rule(STRUCTURE_RELATION_RULES_BY_CODE['ERR_CONTINUIDAD_NEGATIVA']),
    'ERR_ESPACIAMIENTO_NEGATIVO': _report_rule(STRUCTURE_RELATION_RULES_BY_CODE['ERR_ESPACIAMIENTO_NEGATIVO']),

    # DIP & DIP DIR
    'ERR_DIP_ESTRUC_RANGO': _report_rule(STRUCTURE_RELATION_RULES_BY_CODE['ERR_DIP_ESTRUC_RANGO']),

    # NÚMERO DE ESTRUCTURAS
    'ERR_NUMERO_ESTRUCTURAS_DECIMAL': _report_rule(STRUCTURE_RELATION_RULES_BY_CODE['ERR_NUMERO_ESTRUCTURAS_DECIMAL']),

    # LITOLOGÍA & UCS
    "ERR_LITOLOGIA_COMBINACION_INVALIDA": _report_rule(GEOLOGY_RULES_BY_CODE['ERR_LITOLOGIA_COMBINACION_INVALIDA']),
    "ERR_UNIDAD_LITOLOGICA_INCONGRUENTE": _report_rule(GEOLOGY_RULES_BY_CODE['ERR_UNIDAD_LITOLOGICA_INCONGRUENTE']),
    "ERR_UCS_DIVERGENTE_IS50": _report_rule(GEOLOGY_RULES_BY_CODE['ERR_UCS_DIVERGENTE_IS50']),
    "WRN_UCS_VS_IS50_K_DIVERGENTE": _report_rule(GEOLOGY_RULES_BY_CODE['WRN_UCS_VS_IS50_K_DIVERGENTE']),

    # CELDA PADRE MISSING
    "ERR_CELDA_PADRE_MISSING": _report_rule(BOUNDARY_RULES_BY_CODE['ERR_CELDA_PADRE_MISSING']),

    # CAMPO OBLIGATORIO VACÍO
    "ERR_CAMPO_OBLIGATORIO_VACIO": _report_rule(BOUNDARY_RULES_BY_CODE['ERR_CAMPO_OBLIGATORIO_VACIO']),

    # RMR CERO
    "ERR_RMR_76_CERO": _report_rule(HEADER_CHECK_RULES_BY_CODE['ERR_RMR_76_CERO']),
    "ERR_RMR_89_CERO": _report_rule(HEADER_CHECK_RULES_BY_CODE['ERR_RMR_89_CERO']),

    # CONSISTENCIA GEOMÉTRICA DE DIPS Y COORDENADAS (Tolerancia: 2 grados)
    "WRN_DIP_TALUD_DISCREPANCIA": _report_rule(WORKBOOK_RULES_BY_CODE['WRN_DIP_TALUD_DISCREPANCIA']),
    "WRN_DIP_DISCREPANCIA_COORD": _dormant_rule("WRN_DIP_DISCREPANCIA_COORD"),
    "WRN_AZ_HOLE_DISCREPANCIA": _dormant_rule("WRN_AZ_HOLE_DISCREPANCIA"),
    "WRN_DIP_DIR_TALUD_DISCREPANCIA": _dormant_rule("WRN_DIP_DIR_TALUD_DISCREPANCIA"),

    # =========================================================================
    # NUEVAS REGLAS DE REVISIÓN (Spec SDD Noviembre 2026)
    # =========================================================================

    # 1. Coordenadas fuera de rango de proyecto
    "GEOM_ERR_COORD_FUERA_DE_PROYECTO": _report_rule(CELL_GEOMETRY_RULES_BY_CODE['GEOM_ERR_COORD_FUERA_DE_PROYECTO']),

    # 2. Segmento de celda con distancia cero
    "GEOM_ERR_SEGMENTO_DEGENERADO": _report_rule(CELL_GEOMETRY_RULES_BY_CODE['GEOM_ERR_SEGMENTO_DEGENERADO']),

    # 3. Cota promedio vs Nivel
    "GEOM_WRN_COTA_VS_NIVEL": _report_rule(CELL_GEOMETRY_RULES_BY_CODE['GEOM_WRN_COTA_VS_NIVEL']),

    # 4. Código de celda repetido en el libro Excel
    "ERR_CODIGO_CELDA_DUPLICADO": _report_rule(WORKBOOK_RULES_BY_CODE['ERR_CODIGO_CELDA_DUPLICADO']),

    # 5. Coordenadas de celda repetidas en otra celda
    "ERR_COORDENADAS_CELDA_DUPLICADAS": _report_rule(WORKBOOK_RULES_BY_CODE['ERR_COORDENADAS_CELDA_DUPLICADAS']),

    # 6. Distancia euclidiana 3D vs Distancia declarada (> 0.30 m)
    "ERR_DISTANCIA_CELDA_DISCREPANCIA_COORD": _report_rule(CELL_GEOMETRY_RULES_BY_CODE['ERR_DISTANCIA_CELDA_DISCREPANCIA_COORD']),

    # 7. Distancia de estructura excede celda
    'ERR_DISTANCIA_ESTRUCTURA_EXCEDE_CELDA': _report_rule(STRUCTURE_RELATION_RULES_BY_CODE['ERR_DISTANCIA_ESTRUCTURA_EXCEDE_CELDA']),

    # 8. Coordenadas de estructura fuera de la línea de la celda
    'ERR_COORD_ESTRUCTURA_FUERA_DE_CELDA': _report_rule(STRUCTURE_GEOMETRY_RULES_BY_CODE['ERR_COORD_ESTRUCTURA_FUERA_DE_CELDA']),

    # 9. Coordenadas calculadas vs declaradas de estructura (Advertencia fila por fila)
    'ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO': _report_rule(STRUCTURE_GEOMETRY_RULES_BY_CODE['ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO']),
}

# 3. REGISTRO DE OBSERVACIONES Y RECOMENDACIONES NATIVAS (CONTROL RBAC)
# Permite aislar limpiamente la observación descriptiva de la recomendación prescriptiva
# para roles distintos a 'admin' (p. ej. mapeador, lectura).

CATEGORY_OBSERVATIONS_REGISTRY: dict[str, str] = {
    "CAT_AGUA_CODIGO_INVALIDO": "Código de agua '76 / '89 no admitido.",
    "CAT_DUREZA_INVALIDA": "Dureza '76 / '89 no admitida.",
    "CAT_ESPACIAMIENTO_PROMEDIO_CERO": "El espaciamiento promedio '76 / '89 no puede ser 0.0 m.",
    "CAT_ESPACIAMIENTO_PROMEDIO_NEGATIVO": "El espaciamiento promedio '76 / '89 no puede ser negativo.",
    "CAT_FORMA_ESTRUCTURA_INVALIDA": "Forma de estructura inválida.",
}

RULE_RECOMMENDATIONS_REGISTRY: dict[str, tuple[str, str]] = {
    "WRN_RESISTENCIA_89_VALOR_ALEJADO": (
        DORMANT_RULES_BY_CODE["WRN_RESISTENCIA_89_VALOR_ALEJADO"].observation_template,
        DORMANT_RULES_BY_CODE["WRN_RESISTENCIA_89_VALOR_ALEJADO"].recommendation_template,
    ),
}

# Inicializar observaciones en categorías
for _cat_code, _obs_name in CATEGORY_OBSERVATIONS_REGISTRY.items():
    if _cat_code in CATEGORIES_REGISTRY:
        CATEGORIES_REGISTRY[_cat_code].observation_name = _obs_name

# Inicializar observaciones y recomendaciones nativas en reglas
# Compatibility export generated from migrated definitions, never hand-maintained.
RULE_RECOMMENDATIONS_REGISTRY.update({
    rule.code: (rule.observation_template, rule.recommendation_template)
    for rule in (*WATER_RULES, *CONTROL_BLAST_RULES, *STRUCTURE_CATALOG_RULES, *STRUCTURE_RELATION_RULES, *STRUCTURE_GEOMETRY_RULES, *RQD_RULES, *SPACING_RULES, *RESISTANCE_RULES, *GEOLOGY_RULES) if rule.recommendation_template
})

for _rule_code, (_obs_tmpl, _rec_tmpl) in RULE_RECOMMENDATIONS_REGISTRY.items():
    if _rule_code in RULES_REGISTRY:
        RULES_REGISTRY[_rule_code].observation_template = _obs_tmpl
        RULES_REGISTRY[_rule_code].recommendation_template = _rec_tmpl



from app.validation.window_rules import WINDOW_RULES, JOINT_FIELDS
from app.validation.adapters import HEADER_COLUMNS, JOINT_COLUMNS

_WINDOW_CATEGORY_NAMES = {
    'CRITICA': 'Inconsistencia crítica de datos de mapeo.',
    'ADVERTENCIA': 'Advertencia de datos de mapeo.',
}

_WINDOW_RULE_RBAC = {
    'LARGO_CERO': ('La distancia de celda registrada es 0.', 'La distancia de celda debe ser mayor a cero.'),
    'LARGO_NEGATIVO': ('La distancia de celda registrada es negativa.', 'La distancia de celda debe ser positiva.'),
    'LARGO_MAXIMO': ('La distancia de celda supera los 30 m.', 'Verifique que la distancia de celda no exceda 30 m.'),
    'ALTURA_CERO': ('La altura de ventana registrada es 0.', 'La altura de ventana debe ser mayor a cero.'),
    'ALTURA_NEGATIVA': ('La altura de ventana registrada es negativa.', 'La altura de ventana debe ser positiva.'),
    'ALTURA_MAXIMA': ('La altura de ventana supera los 30 m.', 'Verifique que la altura de ventana no exceda 30 m.'),
    'DIP_HW_RANGO': ('Dip HW fuera del rango permitido.', 'Debe estar entre -90 y 90 grados.'),
    'DIPDIR_TALUD_RANGO': ('DipDir talud fuera del rango permitido.', 'Debe estar entre 0 y 359.99 grados.'),
    'AZ_HW_RANGO': ('Azimut HW fuera del rango permitido.', 'Debe estar entre 0 y 359.99 grados.'),
    'DIP_DIR_RANGO': ('DipDir de estructura fuera del rango permitido.', 'Debe estar entre 0 y 359 grados.'),
    'FASE_CERO': ('El valor de fase registrado es 0.', 'Fase debe ser mayor a cero.'),
    'FASE_NEGATIVA': ('El valor de fase registrado es negativo.', 'Fase debe ser positivo.'),
    'NIVEL_CERO': ('El valor de nivel registrado es 0.', 'Nivel debe ser distinto de cero.'),
    'NIVEL_NEGATIVO': ('El valor de nivel registrado es negativo.', 'Nivel debe ser positivo.'),
    'N_ESTRUCTURAS_CERO': ('El número de estructuras registrado es 0.', 'El número de estructuras debe ser mayor a cero.'),
    'N_ESTRUCTURAS_NEGATIVO': ('El número de estructuras registrado es negativo.', 'El número de estructuras debe ser positivo.'),
    'DIP_ESTRUCTURA_ENTERO': ('Dip de estructura no es un valor entero.', 'Dip debe ser un número entero.'),
    'DIP_DIR_ENTERO': ('DipDir de estructura no es un valor entero.', 'DipDir debe ser un número entero.'),
    'JRC_ENTERO': ('JRC no es un valor entero.', 'JRC debe ser un número entero.'),
    'RUGOSIDAD_ENTERO': ('La rugosidad registrada no es un valor entero.', 'Rugosidad debe ser un número entero.'),
    'GSI_VISUAL_ENTERO': ('GSI visual no es un valor entero.', 'GSI visual debe ser un número entero.'),
    'DISTANCIA_CERO': ('La distancia de estructura registrada es 0.', 'La distancia de estructura debe ser mayor a cero.'),
    'ABERTURA_CERO_CON_ESPESOR': ('Abertura nula registrada con espesor de relleno positivo.', 'Cuando existe espesor de relleno positivo, revise la abertura.'),
    'ESPESOR_SUPERA_LARGO': ('El espesor de relleno supera el largo de la celda.', 'El espesor convertido a metros no debe superar el largo de celda.'),
    'ESPESOR_NO_CERO_RELLENO_LIMPIO': ('Relleno limpio registrado con espesor distinto de cero.', 'El relleno limpio (c/cwf) debe tener espesor cero.'),
    'ESPACIAMIENTO_EXCEDE_LARGO': ('El espaciamiento supera el largo de la celda.', 'El espaciamiento no debe superar el largo de celda.'),
    'FECHA_CAMPANA_ANIO': ('La fecha de mapeo no coincide con el año de la campaña.', 'Verifique que el año de fecha corresponda a la campaña.'),
    'JRC_RUGOSIDAD_CATALOGO': ('Combinación de JRC y perfil de rugosidad fuera de catálogo.', 'Ajuste JRC y rugosidad según las bandas del catálogo.'),
    'GSI_VISUAL_NEGATIVO': ('GSI visual registrado es negativo.', 'El GSI visual debe ser mayor o igual a cero.'),
    'GSI_VISUAL_RANGO': ('GSI visual efectivo inconsistente con estructura y superficie seleccionadas.', 'Debe estar dentro del rango combinado de estructura y superficie (máx. 85).'),
}

# A rule's definition and evaluator are owned by the same Python record.
for _extension in WINDOW_RULES:
    _category = 'CAT_WINDOW_' + _extension.severity
    if _category not in CATEGORIES_REGISTRY:
        CATEGORIES_REGISTRY[_category] = RuleCategory(
            _category,
            _WINDOW_CATEGORY_NAMES.get(_extension.severity, f'Validación de datos de mapeo ({_extension.severity}).'),
            'ALERTA' if _extension.severity == 'CRITICA' else _extension.severity,
        )
    if _extension.code in RULES_REGISTRY:
        raise ValueError('Duplicate validation rule: ' + _extension.code)
    _obs_tmpl, _rec_tmpl = _WINDOW_RULE_RBAC.get(_extension.code, (_extension.message, ''))
    RULES_REGISTRY[_extension.code] = ErrorRule(
        _extension.code, _category,
        [(JOINT_COLUMNS if _extension.field in JOINT_FIELDS else HEADER_COLUMNS).get(_extension.field, _extension.field)],
        _extension.message, description=_extension.message,
        tipo_mapeo='Mapeo de Estructuras' if _extension.field in JOINT_FIELDS else 'Mapeo de Celdas',
        observation_template=_obs_tmpl,
        recommendation_template=_rec_tmpl)

RULES_REGISTRY['ERR_VALOR_NUMERICO_INVALIDO'] = _report_rule(NUMERIC_RULE)


INACTIVE = frozenset(('WRN_RESISTENCIA_89_VALOR_ALEJADO','WRN_DIP_DISCREPANCIA_COORD','WRN_AZ_HOLE_DISCREPANCIA','WRN_DIP_DIR_TALUD_DISCREPANCIA'))
ALIASES = {
 'DIP_TALUD_RANGO':'ERR_DIP_TALUD_RANGO','DIP_ESTRUCTURA_RANGO':'ERR_DIP_ESTRUC_RANGO',
 'N_ESTRUCTURAS_ENTERO':'ERR_NUMERO_ESTRUCTURAS_DECIMAL','LITOLOGIA_COMBINACION_INVALIDA':'ERR_LITOLOGIA_COMBINACION_INVALIDA',
 'DISTANCIA_NEGATIVA':'ERR_DISTANCIA_ESTRUCTURA_EXCEDE_CELDA','DISTANCIA_EXCEDE_LARGO':'ERR_DISTANCIA_ESTRUCTURA_EXCEDE_CELDA',
 'ABERTURA_NEGATIVA':'ERR_ABERTURA_NEGATIVO','ESPESOR_NEGATIVO':'ERR_ESPESOR_NEGATIVO',
 'ESPESOR_SUPERA_ABERTURA':'ERR_ESPESOR_SUPERIOR_ABERTURA','CONTINUIDAD_NEGATIVA':'ERR_CONTINUIDAD_NEGATIVA',
 'ESPACIAMIENTO_NEGATIVO':'ERR_ESPACIAMIENTO_NEGATIVO','JRC_NEGATIVO':'ERR_JRC_RANGO','RUGOSIDAD_NEGATIVA':'ERR_RUGOSIDAD_RANGO',
 'CELDA_OBLIGATORIA':'ERR_CAMPO_OBLIGATORIO_VACIO','COORDS_FROM_TO_IDENTICAS':'GEOM_ERR_SEGMENTO_DEGENERADO',
}

from .engine import validate_definitions

MIGRATED_RULES = tuple(WINDOW_RULES) + tuple(WATER_RULES) + tuple(CONTROL_BLAST_RULES) + tuple(STRUCTURE_CATALOG_RULES) + tuple(STRUCTURE_RELATION_RULES) + tuple(STRUCTURE_GEOMETRY_RULES) + tuple(RQD_RULES) + tuple(SPACING_RULES) + tuple(RESISTANCE_RULES) + tuple(HEADER_CHECK_RULES) + tuple(GEOLOGY_RULES) + tuple(CELL_GEOMETRY_RULES) + tuple(WORKBOOK_RULES) + tuple(BOUNDARY_RULES) + (NUMERIC_RULE,)
validate_definitions(MIGRATED_RULES)
MIGRATED_RULES_BY_CODE = {rule.code:rule for rule in MIGRATED_RULES}

shared=set(ALIASES.values())|{'ERR_VALOR_NUMERICO_INVALIDO','ERR_AGUA_76_CODIGO_INVALIDO','ERR_AGUA_89_CODIGO_INVALIDO','ERR_DUREZA_76_INVALIDA','ERR_DUREZA_89_INVALIDA','ERR_RELLENO_1_INVALIDO','ERR_RELLENO_2_INVALIDO','ERR_TIPO_ESTRUCTURA_INVALIDO','ERR_FORMA_ESTRUCTURA_INVALIDA','ERR_ALTERACION_INVALIDA','ERR_UNIDAD_LITOLOGICA_INCONGRUENTE','ERR_UCS_DIVERGENTE_IS50','WRN_UCS_VS_IS50_K_DIVERGENTE','WRN_TIPO_ESTRUCTURA_J','ERR_ABERTURA_EXCEDE_CELDA'}
shared.update(c for c in RULES_REGISTRY if c.startswith(('ERR_CONTROL_ESTRUCTURAL_','ERR_EFECTOS_VOLADURA_','WRN_EFECTOS_VOLADURA_')))

for _code, _rule in RULES_REGISTRY.items():
    _ext = next((r for r in WINDOW_RULES if r.code == _code), None)
    _both = _ext is not None or _code in shared
    _definition = MIGRATED_RULES_BY_CODE.get(_code)
    _rule.enabled = _code not in INACTIVE and (_definition.enabled if _definition else True)
    _rule.scope = _definition.scope if _definition else ('frontend', 'backend') if _both else ('backend',)
    _rule.operations = _definition.operations if _definition else ('window_preview','window_save','import_save','excel_review') if _both else ('excel_review',)
    _rule.views = ('mapeo_ventana','carga_revision') if _both else ('carga_revision',)


def get_rule_severity(rule):
    """Legacy report labels, projected from migrated policy when available."""
    definition = MIGRATED_RULES_BY_CODE.get(rule.code)
    if definition is not None:
        return 'ALERTA' if definition.severity == 'CRITICA' else definition.severity
    category = CATEGORIES_REGISTRY.get(rule.category_code)
    return category.severity if category else 'ALERTA'


def get_rules_catalog_data():
    """
    Retorna el diccionario completo de reglas con sus metadatos, severidad,
    categoría, columnas afectadas, explicaciones y ejemplos para la UI.
    """
    catalog = []
    for code, rule in RULES_REGISTRY.items():
        cat = CATEGORIES_REGISTRY.get(rule.category_code)
        severity = get_rule_severity(rule)
        category_name = cat.name if cat else rule.category_code
        
        catalog.append({
            "code": rule.code,
            "category_code": rule.category_code,
            "category_name": category_name,
            "severity": severity,
            "columns": rule.columns,
            "message_template": rule.message_template,
            "description": rule.description or category_name,
            "technical_formula": rule.technical_formula,
            "example_ok": rule.example_ok,
            "example_error": rule.example_error,
            "tipo_mapeo": rule.tipo_mapeo
        })
    return catalog
