"""Legacy positivity predicate; no new finite-value or normalization policy."""
from ..contracts import EvaluationContext


def invalid_positive(rule, context):
    value = context.row[rule.field]
    return value is None or value <= rule.parameters['min']


def plt_positive_invalid(code, value):
    from ..definitions.plt_positive import PLT_POSITIVE_RULES_BY_CODE
    from ..engine import evaluate
    rule = PLT_POSITIVE_RULES_BY_CODE[code]
    return evaluate(rule, EvaluationContext({rule.field:value}, {}))
