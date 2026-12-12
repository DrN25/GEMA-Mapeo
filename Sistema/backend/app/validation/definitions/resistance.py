"""Resistance report policy, using the existing authoritative ISRM catalog."""
from ..contracts import ReportRule
from app.core.catalogs import RESISTENCIA_RATING_CATALOG

TOLERANCE = 0.2
CONTINUOUS_CAMPAIGNS = (2021, 2022, 2023)
RATING_DECIMALS = 2


def _make(code, category, columns, kind, edition, shared=False):
    ratings = {key: value['r' + edition] for key, value in RESISTENCIA_RATING_CATALOG.items()}
    targets = sorted(set(ratings.values()))
    codes = sorted(ratings)
    catalog_label = (codes[0] + ' a ' + codes[-1]
                     if codes == ['R' + str(i) for i in range(len(codes))] else ', '.join(codes))
    p = {'edition': edition, 'ratings': ratings, 'min': 0, 'max': 15,
         'tolerance': TOLERANCE, 'continuous_campaigns': list(CONTINUOUS_CAMPAIGNS),
         'rating_decimals': RATING_DECIMALS}
    recommendation = ''
    if kind == 'resistance_code':
        observation = f"Dureza '{edition} '{{value}}' no admitida."
        recommendation = f'Debe ser {catalog_label}.'
    elif kind == 'resistance_range':
        observation = f"El puntaje de resistencia '{edition} ({{value}}) est\u00e1 fuera de la escala [{p['min']}, {p['max']}]."
    elif kind == 'resistance_intermediate':
        observation = f"El puntaje de resistencia '{edition} ({{value}}) no coincide con los valores del cat\u00e1logo."
        recommendation = f'Valores del cat\u00e1logo: {targets}.'
    else:
        observation = f"El puntaje de resistencia '{edition} ({{value}}) no coincide con la dureza '{{dureza_val}}'."
        recommendation = (f"Debe ser {{expected}} (tolerancia \u00b1{p['tolerance']})." if edition == '76'
                          else 'Debe estar en el rango {expected}.')
    message = observation + (' ' + recommendation if recommendation else '')
    if kind == 'resistance_intermediate':
        message = f"El puntaje de resistencia '{edition} ({{value}}) no coincide con los valores del cat\u00e1logo: {targets}."
    return ReportRule(code=code, field=columns[0], message=message, kind=kind, parameters=p,
        severity='ADVERTENCIA' if kind == 'resistance_intermediate' else 'CRITICA', enabled=True,
        scope=('frontend','backend') if shared else ('backend',),
        operations=('window_preview','window_save','import_save','excel_review') if shared else ('excel_review',),
        category_code=category, columns=tuple(columns), observation_template=observation,
        recommendation_template=recommendation)


RESISTANCE_RULES = [
    _make('ERR_DUREZA_76_INVALIDA', 'CAT_DUREZA_INVALIDA', ["DUREZA  '76"], 'resistance_code', '76', shared=True),
    _make('ERR_DUREZA_89_INVALIDA', 'CAT_DUREZA_INVALIDA', ["DUREZA '89"], 'resistance_code', '89', shared=True),
    _make('ERR_RESISTENCIA_76_LIMITE_EXCEDIDO', 'CAT_RESISTENCIA_LIMITE_EXCEDIDO', ["RESISTENCIA ESTIMADA VALOR  '76"], 'resistance_range', '76', shared=False),
    _make('ERR_RESISTENCIA_89_LIMITE_EXCEDIDO', 'CAT_RESISTENCIA_LIMITE_EXCEDIDO', ["RESISTENCIA ESTIMADA VALOR '89"], 'resistance_range', '89', shared=False),
    _make('ERR_RESISTENCIA_76_INCONGRUENTE', 'CAT_RESISTENCIA_INCONGRUENTE', ["RESISTENCIA ESTIMADA VALOR  '76", "DUREZA  '76"], 'resistance_match', '76', shared=False),
    _make('ERR_RESISTENCIA_89_INCONGRUENTE', 'CAT_RESISTENCIA_INCONGRUENTE', ["RESISTENCIA ESTIMADA VALOR '89", "DUREZA '89"], 'resistance_match', '89', shared=False),
    _make('WRN_RESISTENCIA_76_VALOR_ALEJADO', 'CAT_RESISTENCIA_VALOR_ALEJADO', ["RESISTENCIA ESTIMADA VALOR  '76"], 'resistance_intermediate', '76', shared=False),
 ]
RESISTANCE_RULES_BY_CODE = {rule.code: rule for rule in RESISTANCE_RULES}

from ..engine import validate_definitions
validate_definitions(RESISTANCE_RULES)
