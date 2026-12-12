"""Spacing comparisons preserving report rounding and branch eligibility."""
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value


def negative(rule, context):
    value = context.row['mean']
    return value is not None and value < 0


def zero(rule, context):
    return context.row['mean'] == 0


def outside_range(rule, context):
    value = context.row['rating']
    return value is not None and not rule.parameters['min'] <= value <= rule.parameters['max']


def _eligible_integer(rule, context):
    value = context.row['rating']
    return (value is not None and rule.parameters['min'] <= value <= rule.parameters['max']
            and value % 1 == 0)


def intermediate(rule, context):
    return _eligible_integer(rule, context) and int(context.row['rating']) not in rule.parameters['allowed']


def expected_rating(mean, parameters, *, displayed=False):
    """Exact and displayed means intentionally use different boundary policies."""
    if displayed:
        mean = round(mean, parameters['display_decimals'])
    epsilon = 0 if displayed else parameters['boundary_epsilon']
    return next((target for upper, target in parameters['bands'] if mean < upper - epsilon),
                parameters['final_rating'])


def mismatch(rule, context):
    mean = context.row['mean']
    if (not _eligible_integer(rule, context) or context.row['rating'] not in rule.parameters['allowed']
            or mean is None or mean <= 0):
        return False
    rating = int(context.row['rating'])
    return (rating != expected_rating(mean, rule.parameters)
            and rating != expected_rating(mean, rule.parameters, displayed=True))


def prepare_spacing(row, parameters, mean_column, rating_column):
    mean = sanitize_value(get_row_val(row, mean_column), float)
    rating = sanitize_value(get_row_val(row, rating_column), float)
    # Raw zero skips rating validation; nonzero rounded to zero still reaches range validation.
    return EvaluationContext({
        'mean': round(mean, parameters['mean_decimals']) if mean is not None else None,
        'rating': round(rating, parameters['rating_decimals']) if rating is not None and rating != 0 else None,
    }, {})


def validate_spacing_properties(row, register):
    from ..definitions.spacing import SPACING_RULES
    from ..engine import evaluate
    order = {'spacing_negative': 0, 'spacing_zero': 1, 'spacing_range': 2,
             'spacing_intermediate': 3, 'spacing_match': 4}
    for rule in sorted(SPACING_RULES, key=lambda r: (r.parameters['edition'], order[r.kind])):
        if not rule.enabled:
            continue
        edition = rule.parameters['edition']
        mean_column = "ESPACIAMIENTO PROMEDIO   '76" if edition == '76' else "ESPACIAMIENTO PROMEDIO '89"
        rating_column = "ESPACIAMIENTO - VALOR    '76" if edition == '76' else "ESPACIAMIENTO - VALOR '89"
        context = prepare_spacing(row, rule.parameters, mean_column, rating_column)
        if not evaluate(rule, context):
            continue
        is_mean = rule.kind in ('spacing_negative', 'spacing_zero')
        value = context.row['mean' if is_mean else 'rating']
        details = {} if rule.kind == 'spacing_zero' else {'value': value}
        if rule.kind in ('spacing_intermediate', 'spacing_match'):
            details['value'] = int(value)
        if rule.kind == 'spacing_match':
            details.update(promedio=context.row['mean'], expected=expected_rating(context.row['mean'], rule.parameters))
        register(rule.field, value, rule.code, **details)
