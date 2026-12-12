"""Group predicates on consumer-prepared sample sequences; no emission or state mutation."""
from ..contracts import EvaluationContext


def order_invalid(rule, context):
    samples = context.row['samples']
    expected = rule.parameters['sequence']
    return len(samples)==len(expected) and list(samples)!=list(expected)


def incomplete(rule, context):
    return len(context.row['samples']) < len(rule.parameters['sequence'])


def excessive(rule, context):
    return len(context.row['samples']) > len(rule.parameters['sequence'])


def duplicate(rule, context):
    sample = context.row['sample']
    return bool(sample) and sample in context.row['seen']


def expected_sample_sequence():
    from ..definitions.plt_groups import PLT_GROUP_RULES_BY_CODE
    return list(PLT_GROUP_RULES_BY_CODE['WRN_PLT_SECUENCIA_DESORDEN'].parameters['sequence'])


def expected_sample_count():
    return len(expected_sample_sequence())


def plt_group_invalid(code, **values):
    from ..definitions.plt_groups import PLT_GROUP_RULES_BY_CODE
    from ..engine import evaluate
    return evaluate(PLT_GROUP_RULES_BY_CODE[code], EvaluationContext(values, {}))



def membership_invalid(rule,context):
    samples=context.row['samples'];expected=rule.parameters['sequence']
    return len(samples)!=len(expected) or set(samples)!=set(expected)
