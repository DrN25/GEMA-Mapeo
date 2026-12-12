"""Approved control/blast definitions; new ReportRule instances default disabled."""
from app.core.catalogs import CONTROL_ESTRUCTURAL_CATALOG, EFECTOS_VOLADURA_CATALOG
from ..contracts import ReportRule
from ..engine import validate_definitions

CONTROL_PARAMETERS = {'allowed':list(CONTROL_ESTRUCTURAL_CATALOG), 'ignore':[0]}
BLAST_PARAMETERS = {'min':1, 'max':6, 'allowed':list(EFECTOS_VOLADURA_CATALOG), 'ignore':[0]}
CONTROL_BLAST_RULES = []

RECOMMENDATIONS = {'WRN_EFECTOS_VOLADURA_76_VALOR_MEDIO': ("El valor de efectos de voladura '76 ({value}) no es un "
                                         'valor estándar del catálogo.',
                                         'Valores del catálogo: {allowed_values}.'),
 'WRN_EFECTOS_VOLADURA_89_VALOR_MEDIO': ("El valor de efectos de voladura '89 ({value}) no es un "
                                         'valor estándar del catálogo.',
                                         'Valores del catálogo: {allowed_values}.')}

MESSAGE_TEMPLATES = {'catalog_value': "Control estructural '{edition} fuera de límites permitidos {catalog_bounds}. "
                  'Valor ingresado: {{value}}.',
 'catalog_scale': "El efecto de voladura '{edition} ({{value}}) está fuera de la escala [{min}, "
                  '{max}].',
 'catalog_intermediate': "El valor de efectos de voladura '{edition} ({{value}}) no es un valor "
                         'estándar del catálogo: {{allowed_values}}.'}

def _existing(code, category, columns, kind, edition):
    parameters = CONTROL_PARAMETERS if kind == 'catalog_value' else BLAST_PARAMETERS
    template_parameters = {**parameters, 'edition':edition}
    if kind == 'catalog_value':
        values = parameters['allowed']
        template_parameters['catalog_bounds'] = [min(values), max(values)]
    message = MESSAGE_TEMPLATES[kind].format(**template_parameters)
    observation, recommendation = RECOMMENDATIONS.get(code, ('', ''))
    CONTROL_BLAST_RULES.append(ReportRule(
        code=code, field=columns[0], message=message, kind=kind, parameters=dict(parameters),
        severity='ADVERTENCIA' if kind == 'catalog_intermediate' else 'CRITICA',
        enabled=True, category_code=category, columns=tuple(columns),
        observation_template=observation, recommendation_template=recommendation))

_existing('ERR_CONTROL_ESTRUCTURAL_76_FUERA_LIMITES', 'CAT_CONTROL_ESTRUCTURAL_FUERA_LIMITES', ["CONTROL ESTRUCTURAL  '76"], 'catalog_value', '76')
_existing('ERR_CONTROL_ESTRUCTURAL_89_FUERA_LIMITES', 'CAT_CONTROL_ESTRUCTURAL_FUERA_LIMITES', ["CONTROL ESTRUCTURAL '89"], 'catalog_value', '89')
_existing('ERR_EFECTOS_VOLADURA_76_EXCEDE_ESCALA', 'CAT_EFECTOS_VOLADURA_EXCEDE_ESCALA', ["EFECTOS DE VOLADURA  '76"], 'catalog_scale', '76')
_existing('ERR_EFECTOS_VOLADURA_89_EXCEDE_ESCALA', 'CAT_EFECTOS_VOLADURA_EXCEDE_ESCALA', ["EFECTOS DE VOLADURA '89"], 'catalog_scale', '89')
_existing('WRN_EFECTOS_VOLADURA_76_VALOR_MEDIO', 'CAT_EFECTOS_VOLADURA_VALOR_MEDIO', ["EFECTOS DE VOLADURA  '76"], 'catalog_intermediate', '76')
_existing('WRN_EFECTOS_VOLADURA_89_VALOR_MEDIO', 'CAT_EFECTOS_VOLADURA_VALOR_MEDIO', ["EFECTOS DE VOLADURA '89"], 'catalog_intermediate', '89')

validate_definitions(CONTROL_BLAST_RULES)
CONTROL_BLAST_RULES_BY_CODE = {rule.code:rule for rule in CONTROL_BLAST_RULES}

CATEGORY_TEMPLATES = {'CAT_CONTROL_ESTRUCTURAL_FUERA_LIMITES': "Control estructural '76 / '89 fuera de límites "
                                          'permitidos {catalog_bounds}.',
 'CAT_EFECTOS_VOLADURA_EXCEDE_ESCALA': "Efecto de voladura '76 / '89 fuera de la escala [{min}, "
                                       '{max}].',
 'CAT_EFECTOS_VOLADURA_VALOR_MEDIO': "El puntaje de efectos de voladura '76 / '89 no es un valor "
                                     'estándar del catálogo.'}

def category_names(control=None, blast=None):
    control = CONTROL_PARAMETERS if control is None else control
    blast = BLAST_PARAMETERS if blast is None else blast
    values = control['allowed']
    parameters = {**blast, 'catalog_bounds':[min(values),max(values)]}
    return {code:template.format(**parameters) for code,template in CATEGORY_TEMPLATES.items()}


CONTROL_BLAST_CATEGORY_NAMES = category_names()
