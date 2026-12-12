"""Prepared numeric comparisons, retaining report sentinel and infinity behavior."""
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value


def outside_range(rule, context):
    value = context.row.get(rule.field)
    return value is not None and not rule.parameters['min'] <= value <= rule.parameters['max']


def at_most(rule, context):
    value = context.row.get(rule.field)
    return value is not None and value <= rule.parameters['limit']


def prepare(rule, row):
    value = sanitize_value(get_row_val(row, rule.field), float,
                           allow_negative=rule.parameters['allow_negative'])
    if value is not None and rule.parameters['decimals'] is not None:
        value = round(value, rule.parameters['decimals'])
    return EvaluationContext({rule.field: value}, {})


def validate_header_checks(row, register, codes):
    from ..definitions.header_checks import HEADER_CHECK_RULES_BY_CODE
    from ..engine import evaluate
    for code in codes:
        rule = HEADER_CHECK_RULES_BY_CODE[code]
        if not rule.enabled:
            continue
        context = prepare(rule, row)
        if evaluate(rule, context):
            details = {'value': context.row[rule.field]} if rule.kind == 'report_range' else {}
            register(rule.field, context.row[rule.field], code, **details)
