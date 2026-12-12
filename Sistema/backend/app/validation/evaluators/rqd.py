"""RQD comparisons with edition/campaign policy and legacy numeric preparation."""
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value
from app.utils.interpolation import rating_continuo_rqd


def excessive_percentage(rule, context):
    value=context.row['percent']
    return value is not None and value>rule.parameters['max']


def rating_warning(rule, context):
    value=context.row['rating'];p=rule.parameters
    if value is None:return False
    if p['edition']=='76':
        return not any(abs(value-target)<=p['tolerance'] for target in p['discrete_targets'])
    return not p['rating_min']<=value<=p['rating_max']


def prepare_expected(rule, context):
    p=rule.parameters;pct=context.row['percent'];rating=context.row['rating']
    expected=label=None
    if rating is not None and pct is not None and (p['edition']=='76' or p['rating_min']<=rating<=p['rating_max']):
        if p['edition']=='76' or context.year in p['discrete_campaigns']:
            rounded=int(round(pct))
            expected=next((target for upper,target in p['bands'] if rounded<upper),p['final_rating'])
            label=expected if p['edition']=='76' else f'{expected} (Discreto)'
        else:
            expected=rating_continuo_rqd(pct)
            label=f'{expected:.2f} (Ábaco RQD)'
    return EvaluationContext({**context.row,'expected':expected,'expected_label':label},{},year=context.year)


def rating_mismatch(rule, context):
    expected=context.row.get('expected')
    return expected is not None and abs(context.row['rating']-expected)>rule.parameters['tolerance']


def validate_rqd_properties(row, register, campaign=None):
    from ..definitions.rqd import RQD_RULES
    from ..engine import evaluate
    contexts={}
    for edition in ('76','89'):
        percent_column="RQD  '76" if edition=='76' else "RQD '89"
        rating_column="RQD - VALOR  '76" if edition=='76' else "RQD - VALOR '89"
        pct=sanitize_value(get_row_val(row,percent_column),float)
        rating=sanitize_value(get_row_val(row,rating_column),float)
        contexts[edition]=EvaluationContext({'percent':pct,'rating':round(rating,2) if rating is not None else None},{},year=campaign)
    # Preserve callback order: percent76/89, then warning/match for each edition.
    rules=sorted(RQD_RULES,key=lambda r:(r.kind!='rqd_percentage',r.parameters['edition'],r.kind=='rqd_rating_match'))
    for rule in rules:
        if not rule.enabled:continue
        context=contexts[rule.parameters['edition']]
        if rule.kind=='rqd_rating_match':context=prepare_expected(rule,context)
        if not evaluate(rule,context):continue
        value=context.row['percent'] if rule.kind=='rqd_percentage' else context.row['rating']
        details={'value':round(value,2) if rule.kind=='rqd_percentage' else value}
        if rule.kind=='rqd_rating_match':
            details.update(pct=round(context.row['percent'],2),expected=context.row['expected_label'])
        register(rule.field,value,rule.code,**details)
