"""PLT strength checks on consumer-prepared K, UCS and normalized ISRM values."""
from ..contracts import EvaluationContext


def _rule(code):
    from ..definitions.plt_strength import PLT_STRENGTH_RULES_BY_CODE
    return PLT_STRENGTH_RULES_BY_CODE[code]


def k_range(rule, context):
    return not rule.parameters['min'] <= context.row['actual'] <= rule.parameters['max']


def difference(rule, context):
    r = context.row
    return r['expected'] is not None and abs(r['actual'] - r['expected']) > r['tolerance']


def calculate_ucs(is50, k):
    p = _rule('ERR_PLT_UCS_INCONGRUENTE').parameters
    return round(is50 * k, p['decimals'])


def expected_isrm(ucs, rule=None):
    if ucs is None:return None
    rule = _rule('ERR_PLT_RESISTENCIA_ISRM_CATALOGO') if rule is None else rule
    bands = rule.parameters['bands']
    for entry in bands:
        if entry['min_ucs'] <= ucs < entry['max_ucs']:return entry['indice']
    # Retains the legacy terminal fallback, including +infinity, without a second threshold.
    if ucs >= bands[-1]['min_ucs']:return bands[-1]['indice']
    return None


def isrm_invalid(rule, context):
    expected = expected_isrm(context.row['ucs'], rule)
    return bool(expected) and context.row['actual'] != expected


def isrm_display(ucs):
    return round(ucs, _rule('ERR_PLT_RESISTENCIA_ISRM_CATALOGO').parameters['display_decimals'])


def plt_strength_invalid(code, **values):
    from ..engine import evaluate
    return evaluate(_rule(code), EvaluationContext(values, {}))
