"""Spacing report policy; logic and input preparation live in evaluators.spacing."""
from copy import deepcopy
from ..contracts import ReportRule

SPACING_PARAMETERS = {
    '76': {'min': 5, 'max': 30, 'allowed': [5, 10, 20, 25, 30],
           'bands': [(0.05, 5), (0.3, 10), (1.0, 20), (3.0, 25)], 'final_rating': 30},
    '89': {'min': 5, 'max': 20, 'allowed': [5, 8, 10, 15, 20],
           'bands': [(0.06, 5), (0.2, 8), (0.6, 10), (2.0, 15)], 'final_rating': 20},
}
PREPARATION = {'mean_decimals': 3, 'rating_decimals': 2, 'display_decimals': 2, 'boundary_epsilon': 1e-9}


def _make(code, category, columns, kind, edition):
    p = {**deepcopy(SPACING_PARAMETERS[edition]), **PREPARATION, 'edition': edition}
    mean = f"El espaciamiento promedio '{edition}"
    rating = f"El puntaje de espaciamiento '{edition} ({{value}})"
    recommendation = ''
    if kind == 'spacing_negative':
        observation = message = mean + ' no puede ser negativo ({value} m).'
    elif kind == 'spacing_zero':
        observation = mean + ' no puede ser 0.0 m.'
        recommendation = 'Debe ser mayor a cero.'
        message = mean + ' no puede ser 0.0 m (debe ser mayor a cero).'
    elif kind == 'spacing_range':
        observation = message = rating + f" est\u00e1 fuera del rango [{p['min']}, {p['max']}]."
    elif kind == 'spacing_intermediate':
        observation = rating + ' no coincide con los valores del cat\u00e1logo.'
        recommendation = f"Valores del cat\u00e1logo: {p['allowed']}."
        message = rating + f" no coincide con los valores del cat\u00e1logo: {p['allowed']}."
    else:
        observation = rating + ' no coincide con el promedio ({promedio} m).'
        recommendation = 'Debe ser {expected}.'
        message = observation + ' ' + recommendation
    return ReportRule(code=code, field=columns[0], message=message, kind=kind, parameters=p,
        severity='ADVERTENCIA' if kind == 'spacing_intermediate' else 'CRITICA',
        enabled=True, scope=('backend',), operations=('excel_review',),
        category_code=category, columns=tuple(columns), observation_template=observation,
        recommendation_template=recommendation)


SPACING_RULES = [
    _make('ERR_ESPACIAMIENTO_PROMEDIO_76_NEGATIVO', 'CAT_ESPACIAMIENTO_PROMEDIO_NEGATIVO', ["ESPACIAMIENTO PROMEDIO   '76"], 'spacing_negative', '76'),
    _make('ERR_ESPACIAMIENTO_PROMEDIO_89_NEGATIVO', 'CAT_ESPACIAMIENTO_PROMEDIO_NEGATIVO', ["ESPACIAMIENTO PROMEDIO '89"], 'spacing_negative', '89'),
    _make('ERR_ESPACIAMIENTO_PROMEDIO_76_CERO', 'CAT_ESPACIAMIENTO_PROMEDIO_CERO', ["ESPACIAMIENTO PROMEDIO   '76"], 'spacing_zero', '76'),
    _make('ERR_ESPACIAMIENTO_PROMEDIO_89_CERO', 'CAT_ESPACIAMIENTO_PROMEDIO_CERO', ["ESPACIAMIENTO PROMEDIO '89"], 'spacing_zero', '89'),
    _make('ERR_ESPACIAMIENTO_VALOR_76_RANGO', 'CAT_ESPACIAMIENTO_RATING_RANGO', ["ESPACIAMIENTO - VALOR    '76"], 'spacing_range', '76'),
    _make('ERR_ESPACIAMIENTO_VALOR_89_RANGO', 'CAT_ESPACIAMIENTO_RATING_RANGO', ["ESPACIAMIENTO - VALOR '89"], 'spacing_range', '89'),
    _make('WRN_ESPACIAMIENTO_VALOR_76_VALOR_MEDIO', 'CAT_ESPACIAMIENTO_VALOR_MEDIO', ["ESPACIAMIENTO - VALOR    '76"], 'spacing_intermediate', '76'),
    _make('WRN_ESPACIAMIENTO_VALOR_89_VALOR_MEDIO', 'CAT_ESPACIAMIENTO_VALOR_MEDIO', ["ESPACIAMIENTO - VALOR '89"], 'spacing_intermediate', '89'),
    _make('ERR_ESPACIAMIENTO_VALOR_76_NO_ALINEADO', 'CAT_ESPACIAMIENTO_NO_ALINEADO', ["ESPACIAMIENTO - VALOR    '76", "ESPACIAMIENTO PROMEDIO   '76"], 'spacing_match', '76'),
    _make('ERR_ESPACIAMIENTO_VALOR_89_NO_ALINEADO', 'CAT_ESPACIAMIENTO_NO_ALINEADO', ["ESPACIAMIENTO - VALOR '89", "ESPACIAMIENTO PROMEDIO '89"], 'spacing_match', '89'),
 ]
SPACING_RULES_BY_CODE = {rule.code: rule for rule in SPACING_RULES}

from ..engine import validate_definitions
validate_definitions(SPACING_RULES)
