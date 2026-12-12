"""Sample identity UI boundary: declared comparison modes and severity exceptions."""
from .contracts import EvaluationContext,severity_for
from .engine import evaluate
from .definitions.plt_identity import PLT_IDENTITY_RULES_BY_CODE,PLT_IDENTITY_UI
from .definitions.plt_catalogs import options_text
from .plt_preview import UI_TRIM_CHARACTERS
from .service import ruleset_version


def evaluate_plt_identity(rows,*,operation='plt_preview'):
    if operation not in ('plt_preview','plt_save'):raise ValueError('Unsupported PLT operation')
    issues=[]
    for index,row in enumerate(rows):
        cell=(row.get('cell') or '').strip(UI_TRIM_CHARACTERS)
        sample=(row.get('sample') or '').strip(UI_TRIM_CHARACTERS)
        actual=(row.get('code') or '').strip(UI_TRIM_CHARACTERS)
        for code,binding in PLT_IDENTITY_UI.items():
            rule=PLT_IDENTITY_RULES_BY_CODE[code]
            if not rule.enabled or 'frontend' not in rule.scope or operation not in rule.operations:continue
            if rule.kind=='plt_sample_letter':
                if not sample:continue
                context={'value':sample.upper()}
                template=binding['message'];value=sample
                text={'allowed':options_text(rule.parameters['allowed']),'count':len(rule.parameters['allowed'])}
            else:
                if not cell or not sample or not actual:continue
                context={'actual':actual,'cell':cell,'sample':sample.upper(),'operation':operation}
                template=binding['messages'][rule.parameters['comparison_by_operation'][operation]];value=actual
                text={'expected':f'{cell.upper()}{sample.upper()}'}
            if evaluate(rule,EvaluationContext(context,{})):
                issues.append({'fieldId':f"plt-{binding['field']}-{index}",'type':severity_for(rule,operation),
                    'ruleId':binding['id'],'section':'ENSAYOS PLT IRREGULARES',
                    'message':template.format(row=index+1,value=value,**text)})
    return {'status':'complete','coverage':[binding['id'] for binding in PLT_IDENTITY_UI.values()],
            'row_count':len(rows),'issues':issues,'ruleset_version':ruleset_version()}
