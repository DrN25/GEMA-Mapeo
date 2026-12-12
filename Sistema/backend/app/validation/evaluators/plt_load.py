"""Pure load predicates on legacy-prepared numbers and explicit vacancy."""
from ..contracts import EvaluationContext


def load_failure(rule, context):
    value = context.row['load']
    if value is None or value <= 0:
        return False
    p = rule.parameters
    if p['mode'] == 'precaution':
        return p['warning_min'] < value <= p['verification_min']
    high = value > p['verification_min']
    return high and (p['mode'] != 'observation' or context.row['observation_blank'])


def plt_load_fails(code, value, observation_blank=False):
    from ..definitions.plt_load import PLT_LOAD_RULES_BY_CODE
    from ..engine import evaluate
    # Emission is gated by the report callback, independently of branch classification.
    return evaluate(PLT_LOAD_RULES_BY_CODE[code], EvaluationContext(
        {'load': value, 'observation_blank': observation_blank}, {}))
