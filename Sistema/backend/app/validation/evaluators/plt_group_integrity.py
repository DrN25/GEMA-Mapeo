"""Prepared group integrity predicates and precision helpers; no mutation of imported data."""
from ..contracts import EvaluationContext


def _rule(code):
    from ..definitions.plt_group_integrity import PLT_GROUP_INTEGRITY_RULES_BY_CODE
    return PLT_GROUP_INTEGRITY_RULES_BY_CODE[code]


def coordinate_key(east, north, elevation):
    p = _rule('ERR_PLT_COORD_DUPLICADAS_EN_CELDA').parameters
    return round(east,p['east_decimals']),round(north,p['north_decimals']),round(elevation,p['elevation_decimals'])


def coordinates_duplicated(rule, context):
    return len(context.row['occurrences']) > 1


def _formula_error(rule, value):
    if value is None:return False
    text = str(value).strip().upper()
    return any(marker in text for marker in rule.parameters['markers'])


def formula_value_error(value):
    return _formula_error(_rule('ERR_PLT_CELDA_ANOMALA'),value)


def formula_fields():
    return _rule('ERR_PLT_CELDA_ANOMALA').parameters['fields']


def formula_group_invalid(rule, context):
    return any(_formula_error(rule,value) for value in context.row['values'])


def anomaly_message(cell):
    return _rule('ERR_PLT_CELDA_ANOMALA').observation_template.format(celda=cell)


def plt_integrity_invalid(code, **values):
    from ..engine import evaluate
    return evaluate(_rule(code), EvaluationContext(values, {}))
