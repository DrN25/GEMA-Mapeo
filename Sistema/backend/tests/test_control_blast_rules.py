"""Control/blast migration: legacy outputs and role text, no database."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.contracts import EvaluationContext, ReportRule
from app.validation.definitions.control_blast import CONTROL_BLAST_RULES, CONTROL_BLAST_RULES_BY_CODE
from app.validation.engine import evaluate, validate_definitions
from app.validation.predicates import validate_geomechanical_properties
from app.validation.registry import (RULES_REGISTRY, MIGRATED_RULES_BY_CODE,
                                     RULE_RECOMMENDATIONS_REGISTRY, get_rule_severity)
from app.validation.service import evaluate_window, catalog_data
from app.validation.adapters import header_row

BASELINE = json.loads((Path(__file__).parent/'fixtures/control_blast_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('scenario', BASELINE['scenarios'])
def test_full_outputs_match_previous_version(scenario):
    row = deepcopy(scenario['row'])
    calls = []
    validate_geomechanical_properties(row, lambda col,val,code,**kw:calls.append([col,val,code,kw]))
    assert calls == scenario['expected']
    formatted = []
    for col,val,code,kw in calls:
        rule = RULES_REGISTRY[code]
        formatted.append([code,rule.format_message(True,**kw),rule.format_message(False,**kw),
                          rule.recommendation_template.format(**kw) if rule.recommendation_template else ''])
    assert formatted == scenario['formatted']
    assert row == scenario['row']

@pytest.mark.parametrize('rule',CONTROL_BLAST_RULES,ids=lambda r:r.code)
def test_definition_matches_all_projections_and_has_failure_case(rule):
    assert any(call[2]==rule.code for case in BASELINE['scenarios'] for call in case['expected'])
    assert MIGRATED_RULES_BY_CODE[rule.code] is rule
    actual = RULES_REGISTRY[rule.code]
    assert actual.columns == list(rule.columns)
    assert actual.message_template == rule.message
    assert actual.enabled == rule.enabled
    assert actual.scope == rule.scope == ('frontend','backend')
    assert actual.operations == rule.operations
    assert ('CRITICA' if get_rule_severity(actual)=='ALERTA' else get_rule_severity(actual)) == rule.severity
    if rule.recommendation_template:
        assert RULE_RECOMMENDATIONS_REGISTRY[rule.code] == (rule.observation_template,rule.recommendation_template)
    catalog = {r['id']:r for r in catalog_data()['rules']}
    assert catalog[rule.code]['parameters'] == rule.parameters
    assert catalog[rule.code]['severity'] == rule.severity


def test_global_registry_order_and_ids_are_unchanged():
    assert list(RULES_REGISTRY) == BASELINE['registry_order']


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_live_consumers_preserve_critical_control_and_warning_blast(operation):
    draft = {'header':{'control_estructural':6,'efectos_voladura':4},'joints':[]}
    result = evaluate_window(draft,operation=operation)
    issues = {i['rule_id']:i for i in result['issues']}
    for edition in ('76','89'):
        critical = issues[f'ERR_CONTROL_ESTRUCTURAL_{edition}_FUERA_LIMITES']
        assert critical['severity']=='CRITICA' and critical['blocking']
        warning = issues[f'WRN_EFECTOS_VOLADURA_{edition}_VALOR_MEDIO']
        assert warning['severity']=='ADVERTENCIA' and not warning['blocking']
        assert f'ERR_EFECTOS_VOLADURA_{edition}_EXCEDE_ESCALA' not in issues
    # Excel legacy entry uses the same prepared row and implementation.
    calls = []
    validate_geomechanical_properties(header_row(draft['header']),lambda col,val,code,**kw:calls.append(code))
    assert {r for r in issues if r in CONTROL_BLAST_RULES_BY_CODE} == set(calls)


def test_zero_and_integer_cast_remain_explicit_legacy_semantics():
    for control,blast in [(0,0),(.9,.9),(-1,-1)]:
        calls=[]
        validate_geomechanical_properties(header_row({'control_estructural':control,'efectos_voladura':blast}),lambda *a,**k:calls.append(a))
        assert not calls
    calls=[]
    validate_geomechanical_properties(header_row({'efectos_voladura':4.9}),lambda col,val,code,**kw:calls.append((val,code)))
    assert calls == [(4,'WRN_EFECTOS_VOLADURA_76_VALOR_MEDIO'),(4,'WRN_EFECTOS_VOLADURA_89_VALOR_MEDIO')]


def test_configured_catalog_ignore_and_bounds_are_executed():
    rule = CONTROL_BLAST_RULES_BY_CODE['ERR_CONTROL_ESTRUCTURAL_76_FUERA_LIMITES']
    context = EvaluationContext({rule.field:6},{})
    assert evaluate(rule,context)
    changed = replace(rule,parameters={'allowed':[1,2,3,4,5,6],'ignore':[0]})
    validate_definitions([changed]);assert not evaluate(changed,context)
    assert not evaluate(rule,EvaluationContext({rule.field:0},{}))
    assert evaluate(replace(rule,parameters={**rule.parameters,'ignore':[]}),EvaluationContext({rule.field:0},{}))
    blast = CONTROL_BLAST_RULES_BY_CODE['ERR_EFECTOS_VOLADURA_76_EXCEDE_ESCALA']
    assert evaluate(blast,EvaluationContext({blast.field:7},{}))
    changed = replace(blast,parameters={**blast.parameters,'max':7})
    validate_definitions([changed]);assert not evaluate(changed,EvaluationContext({blast.field:7},{}))


@pytest.mark.parametrize('changes',[
    {'allowed':[]},{'allowed':'bad'},{'allowed':[True]},{'allowed':[float('nan')]},
    {'ignore':None},{'ignore':[float('inf')]},{'min':7},{'max':5},{'extra':1},
])
def test_invalid_numeric_catalog_configuration_is_rejected(changes):
    rule=CONTROL_BLAST_RULES_BY_CODE['ERR_EFECTOS_VOLADURA_76_EXCEDE_ESCALA']
    with pytest.raises(ValueError):validate_definitions([replace(rule,parameters={**rule.parameters,**changes})])


def test_global_duplicate_ids_are_rejected():
    migrated=list(MIGRATED_RULES_BY_CODE.values())
    with pytest.raises(ValueError):validate_definitions([*migrated,replace(CONTROL_BLAST_RULES[0],code=migrated[0].code)])


def test_new_report_rule_is_disabled_by_default():
    assert not ReportRule('NEW','x','Review','catalog_value',{'allowed':[1],'ignore':[]}).enabled


def test_severity_and_enabled_gates_reach_consumers(monkeypatch):
    code='WRN_EFECTOS_VOLADURA_76_VALOR_MEDIO'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='CRITICA'))
    result=evaluate_window({'header':{'efectos_voladura':4},'joints':[]})
    issue=next(i for i in result['issues'] if i['rule_id']==code)
    assert issue['severity']=='CRITICA' and issue['blocking']
    assert next(r for r in catalog_data()['rules'] if r['id']==code)['severity']=='CRITICA'
    monkeypatch.setattr(RULES_REGISTRY[code],'enabled',False)
    assert not any(i['rule_id']==code for i in evaluate_window({'header':{'efectos_voladura':4},'joints':[]})['issues'])


def test_category_names_preserve_current_text_and_follow_configuration():
    from app.validation.registry import CATEGORIES_REGISTRY
    from app.validation.definitions.control_blast import category_names, BLAST_PARAMETERS
    assert {code:CATEGORIES_REGISTRY[code].name for code in BASELINE['category_names']} == BASELINE['category_names']
    changed=category_names(control={'allowed':[1,2,3,4,5,6]},blast={**BLAST_PARAMETERS,'max':7})
    assert '[1, 6]' in changed['CAT_CONTROL_ESTRUCTURAL_FUERA_LIMITES']
    assert '[1, 7]' in changed['CAT_EFECTOS_VOLADURA_EXCEDE_ESCALA']


def test_real_excel_diagnostic_uses_migrated_rules_and_severity(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    row={'CELDA':'TEST-CONTROL','Campana':2026,'TIPO':'-1',
         "CONTROL ESTRUCTURAL  '76":6,"CONTROL ESTRUCTURAL '89":6,
         "EFECTOS DE VOLADURA  '76":4,"EFECTOS DE VOLADURA '89":7}
    source=tmp_path/'control.xlsx';output=tmp_path/'diagnostic.json'
    pd.DataFrame([row]).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    diag=json.loads(output.read_text(encoding='utf-8'))
    by_code={i['rule_code']:i for i in diag['incidencias']}
    assert by_code['ERR_CONTROL_ESTRUCTURAL_76_FUERA_LIMITES']['tipo_incidencia']=='ALERTA'
    warning='WRN_EFECTOS_VOLADURA_76_VALOR_MEDIO'
    assert by_code[warning]['tipo_incidencia']=='ADVERTENCIA'
    assert by_code['ERR_EFECTOS_VOLADURA_89_EXCEDE_ESCALA']['tipo_incidencia']=='ALERTA'
    assert 'WRN_EFECTOS_VOLADURA_89_VALOR_MEDIO' not in by_code
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,warning,replace(MIGRATED_RULES_BY_CODE[warning],severity='CRITICA'))
    validate_bulk_excel(str(source),str(output))
    changed=json.loads(output.read_text(encoding='utf-8'))
    assert next(i for i in changed['incidencias'] if i['rule_code']==warning)['tipo_incidencia']=='ALERTA'
