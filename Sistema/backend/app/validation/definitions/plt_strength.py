"""Existing PLT K/UCS/ISRM policy; project K resolution remains prepared context."""
from ..contracts import ReportRule

K_MINIMUM = 5.0
K_MAXIMUM = 30.0
UCS_DECIMALS = 3
ISRM_DISPLAY_DECIMALS = 1

ISRM_BANDS = [
    {"indice": "R0", "min_ucs": 0.25, "max_ucs": 1.0, "denominacion": "Extremadamente débil"},
    {"indice": "R1", "min_ucs": 1.0, "max_ucs": 5.0, "denominacion": "Muy débil"},
    {"indice": "R2", "min_ucs": 5.0, "max_ucs": 25.0, "denominacion": "Débil"},
    {"indice": "R3", "min_ucs": 25.0, "max_ucs": 50.0, "denominacion": "Moderadamente resistente"},
    {"indice": "R4", "min_ucs": 50.0, "max_ucs": 100.0, "denominacion": "Resistente"},
    {"indice": "R5", "min_ucs": 100.0, "max_ucs": 250.0, "denominacion": "Muy resistente"},
    {"indice": "R6", "min_ucs": 250.0, "max_ucs": float("inf"), "denominacion": "Extremadamente resistente"},
]



def strength_rule(*, code, field, category, columns, kind, template, category_template,
                  parameters=None, severity='CRITICA', enabled=False):
    p = {} if parameters is None else dict(parameters)
    def text(value):
        for name in ('min','max'):
            if name in p:value = value.replace('{'+name+':g}',format(p[name],'g'))
        return value
    message = text(template)
    return ReportRule(code,field,message,kind,p,severity=severity,scope=('backend',),
                      operations=('excel_review',),enabled=enabled,category_code=category,
                      columns=tuple(columns),observation_template=message,description=text(category_template))


PLT_STRENGTH_RULES = [
    strength_rule(code='ERR_PLT_FACTOR_K_RANGO',field='factor_k',
                  category='CAT_PLT_FACTOR_K_RANGO',columns=('Factor de conversión K',),kind='plt_k_range',
                  template='Factor K ({value}) fuera de rango razonable [{min:g}, {max:g}].',
                  category_template='Factor de conversión K fuera de rango razonable [{min:g}, {max:g}].',parameters={'min':K_MINIMUM,'max':K_MAXIMUM},
                  severity='CRITICA',enabled=True),
    strength_rule(code='ERR_PLT_FACTOR_K_INCORRECTO',field='factor_k',
                  category='CAT_PLT_FACTOR_K_INCONGRUENTE',columns=('Factor de conversión K',),kind='plt_k_match',
                  template="El factor K ({actual}) no coincide con el asignado a la litología '{litos}' (debe ser K = {expected}).",
                  category_template='Factor de conversión K no coincide con el valor asignado por el catálogo litológico.',parameters={},
                  severity='ADVERTENCIA',enabled=True),
    strength_rule(code='ERR_PLT_UCS_INCONGRUENTE',field='ucs_mpa',
                  category='CAT_PLT_UCS_INCONGRUENTE',columns=('RCS/UCS (MPa)',),kind='plt_ucs_match',
                  template='El valor de UCS ({actual} MPa) no coincide con Is(50) * K = {expected} MPa.',
                  category_template='Resistencia UCS (MPa) no coincide con la fórmula Is(50) * K.',parameters={'decimals':UCS_DECIMALS},
                  severity='CRITICA',enabled=True),
    strength_rule(code='ERR_PLT_RESISTENCIA_ISRM_CATALOGO',field='resistencia_isrm',
                  category='CAT_PLT_RESISTENCIA_ISRM_INCONGRUENTE',columns=('Resistencia ISRM',),kind='plt_isrm_match',
                  template="Resistencia ISRM '{actual}' no coincide con rango esperado '{expected}' para UCS = {ucs_val} MPa.",
                  category_template='Clasificación de resistencia ISRM no corresponde al rango de UCS según tabla oficial.',parameters={'bands':ISRM_BANDS,'display_decimals':ISRM_DISPLAY_DECIMALS},
                  severity='CRITICA',enabled=True),
]
PLT_STRENGTH_RULES_BY_CODE = {rule.code:rule for rule in PLT_STRENGTH_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_STRENGTH_RULES)
