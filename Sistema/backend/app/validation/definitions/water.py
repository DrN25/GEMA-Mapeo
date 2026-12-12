"""Water rules: original messages, parameters and evaluation references in one place."""
from ..contracts import ReportRule
from app.core.catalogs import CONDICION_AGUA_CATALOG
from ..engine import validate_definitions

# Backwards-compatible alias; report contracts are shared across domain families.
WaterRule = ReportRule

# Numeric casting/rounding intentionally preserves legacy behavior.
SCALES = {
    '76': {'min':0, 'max':10, 'allowed':sorted({item['r76'] for item in CONDICION_AGUA_CATALOG.values()}, reverse=True), 'rating_key':'r76'},
    '89': {'min':0, 'max':15, 'allowed':sorted({item['r89'] for item in CONDICION_AGUA_CATALOG.values()}, reverse=True), 'rating_key':'r89'},
}
WATER_INPUTS = {
    '76': {'code': "CONDICION DE AGUA  '76.", 'rating': "CONDICION DE AGUA VALOR  '76"},
    '89': {'code': "CONDICION DE AGUA  '89", 'rating': "CONDICION DE AGUA VALOR '89"},
}
MESSAGE_TEMPLATES = {'water_range': "El valor de agua '{edition} ({{value}}) está fuera de la escala [{min}, {max}].",
 'water_intermediate': "El valor de agua '{edition} ({{value}}) no es un valor estándar del "
                       'catálogo. Opciones: {allowed}.'}
RECOMMENDATIONS = {'ERR_AGUA_76_CODIGO_INVALIDO': ("Código de agua '76 no admitido. Valor ingresado: '{value}'.",
                                 'Debe ser uno de {allowed_codes} (C, H, M, E, F).'),
 'ERR_AGUA_76_INCONGRUENTE': ("El valor de agua '76 ({value}) no coincide con el código "
                              "'{code_val}'.",
                              'Debe ser {expected}.'),
 'ERR_AGUA_89_CODIGO_INVALIDO': ("Código de agua '89 no admitido. Valor ingresado: '{value}'.",
                                 'Debe ser uno de {allowed_codes} (C, H, M, E, F).'),
 'ERR_AGUA_89_INCONGRUENTE': ("El valor de agua '89 ({value}) no coincide con el código "
                              "'{code_val}'.",
                              'Debe ser {expected}.'),
 'WRN_AGUA_76_VALOR_MEDIO': ("El valor de agua '76 ({value}) no es un valor estándar del catálogo.",
                             'Opciones: {allowed}.'),
 'WRN_AGUA_89_VALOR_MEDIO': ("El valor de agua '89 ({value}) no es un valor estándar del catálogo.",
                             'Opciones: {allowed}.')}
WATER_RULES = []

def _existing(code, category, columns, message, kind, edition, **parameters):
    if message is None:
        message = MESSAGE_TEMPLATES[kind].format(edition=edition, **parameters)
    observation, recommendation = RECOMMENDATIONS.get(code, ('', ''))
    recommendation = recommendation.replace('{allowed}', str(parameters.get('allowed', [])))
    shared = kind == 'water_code'
    WATER_RULES.append(WaterRule(
        code=code, field=columns[0], message=message, kind=kind,
        parameters={'edition':edition, **parameters},
        severity='ADVERTENCIA' if code.startswith('WRN_') else 'CRITICA',
        scope=('frontend','backend') if shared else ('backend',),
        operations=('window_preview','window_save','import_save','excel_review') if shared else ('excel_review',),
        enabled=True, category_code=category, columns=tuple(columns),
        observation_template=observation, recommendation_template=recommendation))

_existing('ERR_AGUA_76_CODIGO_INVALIDO', 'CAT_AGUA_CODIGO_INVALIDO', ["CONDICION DE AGUA  '76."], "Código de agua '76 no admitido. Valor ingresado: '{value}'. Debe ser uno de {allowed_codes} (C, H, M, E, F).", 'water_code', '76')
_existing('ERR_AGUA_89_CODIGO_INVALIDO', 'CAT_AGUA_CODIGO_INVALIDO', ["CONDICION DE AGUA  '89"], "Código de agua '89 no admitido. Valor ingresado: '{value}'. Debe ser uno de {allowed_codes} (C, H, M, E, F).", 'water_code', '89')
_existing('ERR_AGUA_76_LIMITE_EXCEDIDO', 'CAT_AGUA_LIMITE_EXCEDIDO', ["CONDICION DE AGUA VALOR  '76"], None, 'water_range', '76', **SCALES['76'])
_existing('ERR_AGUA_89_LIMITE_EXCEDIDO', 'CAT_AGUA_LIMITE_EXCEDIDO', ["CONDICION DE AGUA VALOR '89"], None, 'water_range', '89', **SCALES['89'])
_existing('ERR_AGUA_76_INCONGRUENTE', 'CAT_AGUA_INCONGRUENTE', ["CONDICION DE AGUA VALOR  '76", "CONDICION DE AGUA  '76."], "El valor de agua '76 ({value}) no coincide con el código '{code_val}'. Debe ser {expected}.", 'water_match', '76', **SCALES['76'])
_existing('ERR_AGUA_89_INCONGRUENTE', 'CAT_AGUA_INCONGRUENTE', ["CONDICION DE AGUA VALOR '89", "CONDICION DE AGUA  '89"], "El valor de agua '89 ({value}) no coincide con el código '{code_val}'. Debe ser {expected}.", 'water_match', '89', **SCALES['89'])
_existing('WRN_AGUA_76_VALOR_MEDIO', 'CAT_AGUA_VALOR_MEDIO', ["CONDICION DE AGUA VALOR  '76"], None, 'water_intermediate', '76', **SCALES['76'])
_existing('WRN_AGUA_89_VALOR_MEDIO', 'CAT_AGUA_VALOR_MEDIO', ["CONDICION DE AGUA VALOR '89"], None, 'water_intermediate', '89', **SCALES['89'])

validate_definitions(WATER_RULES)
WATER_RULES_BY_CODE = {rule.code:rule for rule in WATER_RULES}
