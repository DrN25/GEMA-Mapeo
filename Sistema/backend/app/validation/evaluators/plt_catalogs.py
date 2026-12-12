"""PLT catalog classification; callers retain normalization, required checks and counts."""
from ..contracts import EvaluationContext


def invalid_catalog(rule, context):
    value = context.row['normalized_value']
    return bool(value) and value not in [option.upper() for option in rule.parameters['allowed']]


def plt_catalog_invalid(code, normalized_value):
    from ..definitions.plt_catalogs import PLT_CATALOG_RULES_BY_CODE
    from ..engine import evaluate
    # Classification is independent of enabled; report callbacks apply activation separately.
    return evaluate(PLT_CATALOG_RULES_BY_CODE[code], EvaluationContext({'normalized_value':normalized_value}, {}))
