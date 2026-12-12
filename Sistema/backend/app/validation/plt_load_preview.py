"""Interface load alerts share Excel predicates/limits; severity differences are declared."""
from .contracts import EvaluationContext,severity_for
from .engine import evaluate
from .definitions.plt_load import PLT_LOAD_RULES_BY_CODE,PLT_LOAD_UI,_text
from .service import ruleset_version


def evaluate_plt_load(rows,*,operation='plt_preview'):
    if operation not in ('plt_preview','plt_save'):
        raise ValueError('Unsupported PLT operation')
    issues=[]
    for index,row in enumerate(rows):
        cell=row.get('fuerza_p') or {};value=cell.get('value')
        for code,binding in PLT_LOAD_UI.items():
            rule=PLT_LOAD_RULES_BY_CODE[code]
            if not rule.enabled or 'frontend' not in rule.scope or operation not in rule.operations:
                continue
            if not evaluate(rule,EvaluationContext({'load':value,'observation_blank':row.get('observation_blank',False)},{})):
                continue
            display=cell.get('display') or format(value,'g')
            issues.append({'fieldId':f"plt-{binding.get('field','fuerza_p')}-{index}",'type':severity_for(rule,operation),
                'ruleId':binding['id'],'section':'ENSAYOS PLT IRREGULARES',
                'message':_text(binding['message'],rule.parameters).format(row=index+1,value=display)})
    return {'status':'complete','coverage':[binding.get('coverage_id',binding['id']) for binding in PLT_LOAD_UI.values()],
            'row_count':len(rows),'issues':issues,'ruleset_version':ruleset_version()}
