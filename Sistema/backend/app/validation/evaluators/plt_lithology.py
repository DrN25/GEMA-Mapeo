"""PLT membership/cross-field predicates on legacy-normalized project facts."""
from ..contracts import EvaluationContext


def member_invalid(rule, context):
    row = context.row
    catalog = row['catalog']
    return row['value'] not in catalog.valid_codes and (not rule.parameters['allow_intrusive'] or row['value'] not in catalog.intrusive_codes)


def combination_invalid(rule, context):
    return not context.row['expected_type']


def type_invalid(rule, context):
    return context.row['actual'] != context.row['expected']


def plt_lithology_invalid(code, **values):
    from ..definitions.plt_lithology import PLT_LITHOLOGY_RULES_BY_CODE
    from ..engine import evaluate
    return evaluate(PLT_LITHOLOGY_RULES_BY_CODE[code], EvaluationContext(values, {}))
