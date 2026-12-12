"""Standard PLT administrative predicates on raw campaign or already parsed date."""
from ..contracts import EvaluationContext


def campaign_invalid(rule, context):
    try:
        year = int(float(str(context.row['value']).strip()))
    except (ValueError,TypeError,OverflowError):
        # Overflow used to abort the report; it now follows the existing invalid-campaign path.
        return True
    return not rule.parameters['min'] <= year <= rule.parameters['max']


def date_format_invalid(rule, context):
    return not context.row['parsed_date']


def plt_administrative_invalid(code, **values):
    from ..definitions.plt_administrative import PLT_ADMINISTRATIVE_RULES_BY_CODE
    from ..engine import evaluate
    return evaluate(PLT_ADMINISTRATIVE_RULES_BY_CODE[code], EvaluationContext(values, {}))
