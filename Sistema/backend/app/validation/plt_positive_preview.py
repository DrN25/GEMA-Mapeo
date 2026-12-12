"""Interface positivity on prepared IEEE numbers; shared rule/predicate, no SQL or data repair."""
from .contracts import EvaluationContext
from .engine import evaluate
from .definitions.plt_positive import PLT_POSITIVE_RULES_BY_CODE,PLT_POSITIVE_UI
from .service import ruleset_version


def evaluate_plt_positive(rows,*,operation='plt_preview'):
    if operation not in ('plt_preview','plt_save'):
        raise ValueError('Unsupported PLT operation')
    issues=[]
    for index,row in enumerate(rows):
        for code,binding in PLT_POSITIVE_UI.items():
            rule=PLT_POSITIVE_RULES_BY_CODE[code]
            if not rule.enabled or 'frontend' not in rule.scope or operation not in rule.operations:
                continue
            cell=row.get(rule.field) or {}
            value=cell.get('value')
            # Missing/invalid fields remain handled by the existing UI boundary.
            # Excel intentionally retains its own None/normalization behavior.
            if value is None or not evaluate(rule,EvaluationContext({rule.field:value},{})):
                continue
            display=cell.get('display') or format(value,'g')
            issues.append({'fieldId':f'plt-{rule.field}-{index}','type':rule.severity,
                'ruleId':binding['id'],'section':'ENSAYOS PLT IRREGULARES',
                'message':f"PLT Fila {index+1}: {binding['label']} ({display}{binding.get('unit','')}) debe ser mayor a {rule.parameters['min']:g}."})
    return {'status':'complete','coverage':list(dict.fromkeys(b['id'] for b in PLT_POSITIVE_UI.values())),
            'row_count':len(rows),'issues':issues,'ruleset_version':ruleset_version()}
