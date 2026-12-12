"""Water code/rating checks; parsing is an explicit compatibility boundary."""
from app.core.catalogs import CONDICION_AGUA_CATALOG
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value


def _known_code(context):
    code = context.row['code']
    return code is not None and code.upper() in CONDICION_AGUA_CATALOG


def _within_scale(rule, context):
    rating = context.row['rating']
    return rating is not None and rule.parameters['min'] <= rating <= rule.parameters['max']


def invalid_code(rule, context):
    return context.row['code'] is not None and not _known_code(context)


def rating_range(rule, context):
    return context.row['rating'] is not None and not _within_scale(rule, context)


def rating_mismatch(rule, context):
    if not _within_scale(rule, context) or not _known_code(context):
        return False
    expected = CONDICION_AGUA_CATALOG[context.row['code'].upper()][rule.parameters['rating_key']]
    return context.row['rating'] != expected


def intermediate_rating(rule, context):
    return (_within_scale(rule, context) and not _known_code(context)
            and context.row['rating'] not in rule.parameters['allowed'])


def validate_water_properties(row, register):
    # Imports are deferred to keep definition registration independent of callers.
    from ..definitions.water import WATER_RULES, WATER_INPUTS
    from ..engine import evaluate
    contexts = {}
    for edition, inputs in WATER_INPUTS.items():
        contexts[edition] = EvaluationContext({
            'code': sanitize_value(get_row_val(row, inputs['code']), str),
            'rating': sanitize_value(get_row_val(row, inputs['rating']), int),
        }, {})
    # Preserve original callback precedence: both codes, then each edition's rating.
    priority = {'water_code':0, 'water_range':1, 'water_match':2, 'water_intermediate':3}
    rules = sorted(WATER_RULES, key=lambda r: (r.kind != 'water_code', r.parameters['edition'], priority[r.kind]))
    for rule in rules:
        if not rule.enabled:
            continue
        context = contexts[rule.parameters['edition']]
        if not evaluate(rule, context):
            continue
        value = context.row['code'] if rule.kind == 'water_code' else context.row['rating']
        details = {'value': value}
        if rule.kind == 'water_code':
            details['allowed_codes'] = list(CONDICION_AGUA_CATALOG.keys())
        elif rule.kind == 'water_match':
            code = context.row['code']
            details.update(code_val=code, expected=CONDICION_AGUA_CATALOG[code.upper()][rule.parameters['rating_key']])
        register(rule.columns[0], value, rule.code, **details)
