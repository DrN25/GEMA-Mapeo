"""UI sample groups on consumer-prepared keys; canonical policy/evaluation remain in Python."""
from .contracts import EvaluationContext,severity_for
from .engine import evaluate
from .definitions.plt_groups import PLT_GROUP_UI,PLT_UI_GROUP_RULES_BY_CODE,validate_group_policy
from .plt_preview import UI_TRIM_CHARACTERS
from .service import ruleset_version


def evaluate_plt_groups(rows,*,operation='plt_preview'):
    if operation not in ('plt_preview','plt_save'):raise ValueError('Unsupported PLT operation')
    validate_group_policy(list(PLT_UI_GROUP_RULES_BY_CODE.values()))
    quantity=PLT_UI_GROUP_RULES_BY_CODE['PLT_MUESTRAS_CANTIDAD_ABCD']
    expected=list(quantity.parameters['sequence']);groups={};issues=[]
    for index,row in enumerate(rows):
        key=row.get('group_key','')
        if not key:continue
        if key not in groups:groups[key]={'display':row['display_cell'],'indices':[]}
        groups[key]['indices'].append(index)

    def emit(code,index,message):
        rule=PLT_UI_GROUP_RULES_BY_CODE[code]
        if rule.enabled and 'frontend' in rule.scope and operation in rule.operations:
            issues.append({'fieldId':f'plt-muestra-{index}','type':severity_for(rule,operation),
                'ruleId':PLT_GROUP_UI[code]['id'],'section':'ENSAYOS PLT IRREGULARES','message':message})

    for group in groups.values():
        indices=group['indices'];display=group['display'];seen={};samples=[]
        for index in indices:
            sample=(rows[index].get('sample') or '').strip(UI_TRIM_CHARACTERS).upper()
            samples.append(sample)
            if sample in expected:seen.setdefault(sample,[]).append(index)
        duplicate_code='ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA';duplicate_rule=PLT_UI_GROUP_RULES_BY_CODE[duplicate_code]
        for sample,positions in seen.items():
            history=set()
            for index in positions:
                if evaluate(duplicate_rule,EvaluationContext({'sample':sample,'seen':history},{})):
                    message=PLT_GROUP_UI[duplicate_code]['message'].format(row=index+1,cell=display,sample=sample,first=positions[0]+1)
                    emit(duplicate_code,index,message)
                history.add(sample)
        missing=[sample for sample in expected if sample not in samples]
        # Classification remains independent of emission/activation, including the order gate.
        incomplete=evaluate(quantity,EvaluationContext({'samples':samples},{}))
        if incomplete:
            mode='short' if len(samples)<len(expected) else 'long' if len(samples)>len(expected) else 'members'
            letters_and=', '.join(expected[:-1])+' y '+expected[-1] if len(expected)>1 else expected[0]
            message=PLT_GROUP_UI[quantity.code]['messages'][mode].format(cell=display,count=len(expected),actual=len(samples),letters_and=letters_and,missing=', '.join(missing))
            emit(quantity.code,indices[0],message)
        else:
            code='WRN_PLT_SECUENCIA_DESORDEN';rule=PLT_UI_GROUP_RULES_BY_CODE[code]
            if evaluate(rule,EvaluationContext({'samples':samples},{})):
                message=PLT_GROUP_UI[code]['message'].format(cell=display,count=len(expected),letters_comma=', '.join(expected),actual='-'.join(samples))
                emit(code,indices[0],message)
    return {'status':'complete','coverage':[binding['id'] for binding in PLT_GROUP_UI.values()],
            'row_count':len(rows),'issues':issues,'ruleset_version':ruleset_version()}
