"""PLT interface material alerts with explicit catalog readiness and mapping context."""
from .contracts import EvaluationContext, severity_for
from .engine import evaluate
from .definitions.plt_material import PLT_MATERIAL_RULES_BY_CODE
from .plt_material_context import resolve_ui_expected_k
from .service import ruleset_version
from .plt_preview import UI_TRIM_CHARACTERS

def _lito(value):
    if isinstance(value,dict):value=value.get('text','')
    s=str(value or '').strip(UI_TRIM_CHARACTERS).upper()
    return '' if s in ('','-1','-','NR') else s

def evaluate_plt_material(rows, header, catalog_ready, *, operation='plt_preview'):
    if operation not in ('plt_preview','plt_save'):raise ValueError('Unsupported PLT operation')
    issues=[]
    def emit(rule,index,**values):
        if rule.enabled and 'frontend' in rule.scope and operation in rule.operations:
            issues.append({'fieldId':f'plt-{rule.field}-{index}','type':severity_for(rule,operation),'ruleId':rule.code,'section':'ENSAYOS PLT IRREGULARES','message':rule.message.format(row=index+1,**rule.parameters,**values)})
    for index,row in enumerate(rows):
        material=row['material']
        if header is not None and (not row.get('group_key') or not header.get('cell_key') or row['group_key']==header['cell_key']):
            actual=tuple(_lito(material.get('litologia_'+str(i))) for i in (1,2,3))
            expected=tuple(_lito(header.get('lito_'+str(i))) for i in (1,2,3))
            rule=PLT_MATERIAL_RULES_BY_CODE['PLT_LITOLOGIA_DISTINTA_MAPEO']
            if any(actual[:2]) and any(expected[:2]) and evaluate(rule,EvaluationContext({'actual':actual,'expected':expected},{})):
                emit(rule,index,actual='/'.join(filter(None,actual)),expected='/'.join(filter(None,expected)))
        cell=material['factor_conversion_k'];value=cell.get('value')
        if value is None:continue
        range_rule=PLT_MATERIAL_RULES_BY_CODE['PLT_FACTOR_K_RANGO']
        if evaluate(range_rule,EvaluationContext({'actual':value},{})):
            emit(range_rule,index,actual=cell.get('display') or format(value,'g'))
        else:
            expected=resolve_ui_expected_k(material,catalog_ready)
            rule=PLT_MATERIAL_RULES_BY_CODE['PLT_FACTOR_K_INCONGRUENTE']
            if evaluate(rule,EvaluationContext({'actual':value,'expected':expected},{})):
                emit(rule,index,actual=cell.get('display') or format(value,'g'),expected=format(expected,'g'))
    return {'status':'complete','coverage':list(PLT_MATERIAL_RULES_BY_CODE),'row_count':len(rows),'issues':issues,'ruleset_version':ruleset_version()}
