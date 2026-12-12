"""Mandatory decisions on prepared field/consumer subjects; emission remains ordered by adapters."""
from ..contracts import EvaluationContext
from ..plt_required_context import MISSING_CHECKS,ELIGIBILITY_CHECKS


def required_missing(rule,context):
    field,subject=context.row['field'],context.row['subject']
    plan=rule.parameters['fields'].get(field)
    if plan is None:raise ValueError('Unmapped PLT mandatory field: '+str(field))
    return bool(plan['required'].get(subject.consumer,False)) and MISSING_CHECKS[plan['missing']](subject,field) and bool(ELIGIBILITY_CHECKS[plan['when']](subject))


def plt_required_missing(field,subject):
    from ..definitions.plt_required import PLT_REQUIRED_RULES_BY_CODE
    from ..engine import evaluate
    return evaluate(PLT_REQUIRED_RULES_BY_CODE['ERR_PLT_CAMPO_OBLIGATORIO_VACIO'],EvaluationContext({'field':field,'subject':subject},{}))


def remaining_required(subject,attempted):
    from ..definitions.plt_required import PLT_REQUIRED_RULES_BY_CODE
    fields=PLT_REQUIRED_RULES_BY_CODE['ERR_PLT_CAMPO_OBLIGATORIO_VACIO'].parameters['fields']
    for field,plan in fields.items():
        if field not in attempted and plt_required_missing(field,subject):
            value=subject.value(field) if plan['missing']=='number' else None
            yield field,value,plan['column']
