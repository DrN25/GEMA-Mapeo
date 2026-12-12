"""Range failure on numbers prepared by the existing PLT adapters."""
from ..contracts import EvaluationContext


def outside_range(rule, context):
    value = context.row[rule.field]
    return value is None or not rule.parameters['min'] <= value <= rule.parameters['max']


def plt_coordinate_invalid(code, value):
    from ..definitions.plt_coordinates import PLT_COORDINATE_RULES_BY_CODE
    from ..engine import evaluate
    rule = PLT_COORDINATE_RULES_BY_CODE[code]
    return evaluate(rule, EvaluationContext({rule.field:value}, {}))
