"""PLT level checks on legacy-prepared numbers and raw range notation."""
import re
from ..contracts import EvaluationContext


def non_numeric(rule, context):
    row = context.row
    if row['number'] is not None:return False
    p = rule.parameters
    lo,hi = p['range_min_digits'],p['range_max_digits']
    pattern = rf"^\d{{{lo},{hi}}}\s*[-/]\s*\d{{{lo},{hi}}}$"
    return not bool(re.match(pattern,str(row['raw']).strip()))


def above_maximum(rule, context):
    value = context.row['number']
    return value is not None and value > rule.parameters['max']


def plt_level_invalid(code, **values):
    from ..definitions.plt_level import PLT_LEVEL_RULES_BY_CODE
    from ..engine import evaluate
    return evaluate(PLT_LEVEL_RULES_BY_CODE[code], EvaluationContext(values, {}))
