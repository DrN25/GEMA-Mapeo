"""Structural catalog characterization, shared service and Excel integration."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.contracts import EvaluationContext
from app.validation.engine import evaluate, validate_definitions
from app.validation.definitions.structure_catalogs import STRUCTURE_CATALOG_RULES, STRUCTURE_CATALOG_RULES_BY_CODE
from app.validation.predicates import validate_structural_row
from app.validation.registry import RULES_REGISTRY, MIGRATED_RULES_BY_CODE, get_rule_severity
from app.validation.service import evaluate_window, catalog_data

BASELINE=json.loads((Path(__file__).parent/'fixtures/structure_catalog_before_ssot.json').read_text(encoding='utf-8'))
UI_FIXTURE=Path(__file__).parents[2]/'tests/fixtures/ssot_structure_preview.json'

@pytest.mark.parametrize('scenario',BASELINE['scenarios'])
def test_previous_callbacks_and_role_text_are_preserved(scenario):
    row=deepcopy(scenario['row']);calls=[]
    validate_structural_row(row,10,lambda col,val,code,**kw:calls.append([col,val,code,kw]))
    assert calls==scenario['expected']
    formatted=[]
    for col,val,code,kw in calls:
        rule=RULES_REGISTRY[code]
        formatted.append([code,rule.format_message(True,**kw),rule.format_message(False,**kw),
                          rule.recommendation_template.format(**kw) if rule.recommendation_template else ''])
    assert formatted==scenario['formatted']
    assert row==scenario['row']

@pytest.mark.parametrize('rule',STRUCTURE_CATALOG_RULES,ids=lambda r:r.code)
def test_every_id_has_failure_and_consistent_projections(rule):
    assert any(call[2]==rule.code for case in BASELINE['scenarios'] for call in case['expected'])
    assert MIGRATED_RULES_BY_CODE[rule.code] is rule
    actual=RULES_REGISTRY[rule.code]
    assert actual.message_template==rule.message
    assert actual.columns==list(rule.columns)
    assert actual.enabled==rule.enabled
    assert actual.scope==('frontend','backend')
    assert actual.operations==('window_preview','window_save','import_save','excel_review')
    expected='ALERTA' if rule.severity=='CRITICA' else rule.severity
    assert get_rule_severity(actual)==expected
    catalog=next(r for r in catalog_data()['rules'] if r['id']==rule.code)
    assert catalog['parameters']==rule.parameters
    assert catalog['severity']==rule.severity


def test_registry_order_preserved():
    assert list(RULES_REGISTRY)==BASELINE['registry_order']


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_ui_fixture_is_backed_by_current_service(operation):
    fixture=json.loads(UI_FIXTURE.read_text(encoding='utf-8'))
    bad=deepcopy(fixture['draft']);before=deepcopy(bad)
    result=evaluate_window(bad,operation=operation)
    assert {i['rule_id'] for i in result['issues']}=={r.code for r in STRUCTURE_CATALOG_RULES}
    assert result['issues']==fixture['invalid']['issues']
    assert result['can_save'] is False
    clean=evaluate_window(fixture['validDraft'],operation=operation)
    assert clean['issues']==fixture['valid']['issues']==[]
    assert clean['can_save'] is True
    assert bad==before


@pytest.mark.parametrize('raw',[-1,'-1','-1.0',' -1 '])
def test_type_sentinel_still_skips_the_whole_structural_validator(raw):
    calls=[]
    validate_structural_row({'TIPO':raw,'JRC':21,'ESPESOR mm.':-2},10,lambda *a,**kw:calls.append(a))
    assert not calls


def test_prepared_negative_integer_is_not_erased_by_a_second_parser():
    # Original int(-1.5) is -1 but it is an invalid JRC, unlike raw sentinel -1.
    calls=[]
    validate_structural_row({'TIPO':'JN','JRC':-1.5},10,lambda col,val,code,**kw:calls.append((code,val)))
    assert ('ERR_JRC_RANGO',-1) in calls
    rule=STRUCTURE_CATALOG_RULES_BY_CODE['ERR_JRC_RANGO']
    assert evaluate(rule,EvaluationContext({rule.field:-1},{}))


def test_string_case_and_alias_are_definition_driven():
    alias=STRUCTURE_CATALOG_RULES_BY_CODE['WRN_TIPO_ESTRUCTURA_J']
    assert evaluate(alias,EvaluationContext({'TIPO':'j'},{}))
    changed=replace(alias,parameters={**alias.parameters,'allowed':[*alias.parameters['allowed'],'J']})
    validate_definitions([changed]);assert not evaluate(changed,EvaluationContext({'TIPO':'j'},{}))
    fill=STRUCTURE_CATALOG_RULES_BY_CODE['ERR_RELLENO_1_INVALIDO']
    assert not evaluate(fill,EvaluationContext({fill.field:'CWF'},{}))


@pytest.mark.parametrize('changes',[
    {'allowed':[]},{'allowed':[1]},{'case':'other'},{'ignore':None},{'extra':True},
])
def test_invalid_text_configuration_is_rejected(changes):
    rule=STRUCTURE_CATALOG_RULES_BY_CODE['ERR_RELLENO_1_INVALIDO']
    with pytest.raises(ValueError):validate_definitions([replace(rule,parameters={**rule.parameters,**changes})])


@pytest.mark.parametrize('changes',[{'min':21},{'ignore':None},{'max':float('nan')}])
def test_invalid_prepared_range_is_rejected(changes):
    rule=STRUCTURE_CATALOG_RULES_BY_CODE['ERR_JRC_RANGO']
    with pytest.raises(ValueError):validate_definitions([replace(rule,parameters={**rule.parameters,**changes})])


def test_bounds_and_category_text_follow_parameters():
    from app.validation.definitions.structure_catalogs import category_names,JRC_PARAMETERS,ROUGHNESS_PARAMETERS
    rule=STRUCTURE_CATALOG_RULES_BY_CODE['ERR_JRC_RANGO']
    assert evaluate(rule,EvaluationContext({'JRC':21},{}))
    changed=replace(rule,parameters={**rule.parameters,'max':21})
    validate_definitions([changed]);assert not evaluate(changed,EvaluationContext({'JRC':21},{}))
    names=category_names(jrc={**JRC_PARAMETERS,'max':21},roughness={**ROUGHNESS_PARAMETERS,'allowed':[1,2,3]})
    assert '[0, 21]' in names['CAT_JRC_RANGO']
    assert '[1, 3]' in names['CAT_RUGOSIDAD_RANGO']


def test_real_excel_uses_structural_definitions_and_severity(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    source=tmp_path/'structures.xlsx';output=tmp_path/'diagnostic.json'
    pd.DataFrame([{'CELDA':'TEST-STRUCTURE','TIPO':'JN','JRC':21,'RUGOSIDAD DE ESTRUCTURAS':10}]).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    diag=json.loads(output.read_text(encoding='utf-8'));code='ERR_JRC_RANGO'
    assert next(i for i in diag['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ALERTA'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='ADVERTENCIA'))
    validate_bulk_excel(str(source),str(output))
    diag=json.loads(output.read_text(encoding='utf-8'))
    assert next(i for i in diag['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ADVERTENCIA'


def test_category_and_form_alias_text_are_single_source():
    from app.validation.registry import CATEGORIES_REGISTRY
    from app.validation.definitions import structure_catalogs as defs
    assert {c:CATEGORIES_REGISTRY[c].name for c in BASELINE['category_names']}==BASELINE['category_names']
    changed=defs.category_names(form={'allowed':['X','Y']},alias={'value':'OLD','replacement':'NEW'})
    assert 'X o Y' in changed['CAT_FORMA_ESTRUCTURA_INVALIDA']
    assert 'OLD' in changed['CAT_TIPO_ESTRUCTURA_J']
    assert 'NEW' in changed['CAT_TIPO_ESTRUCTURA_J']
    assert defs.TYPE_PARAMETERS['ignore']==[defs.TYPE_ALIAS['value']]
    assert defs.TYPE_ALIAS_PARAMETERS['alias']==defs.TYPE_ALIAS['value']
    assert defs.TYPE_ALIAS_PARAMETERS['replacement']==defs.TYPE_ALIAS['replacement']


def test_form_message_and_recommendation_follow_catalog(monkeypatch):
    from app.validation.definitions import structure_catalogs as defs
    monkeypatch.setitem(defs.FORM_PARAMETERS,'allowed',['X','Y'])
    monkeypatch.setattr(defs,'STRUCTURE_CATALOG_RULES',[])
    defs._existing('ERR_FORMA_ESTRUCTURA_INVALIDA','CAT', ['FORMA'],
                   'Expected {form_codes}', 'catalog_string',defs.FORM_PARAMETERS)
    result=defs.STRUCTURE_CATALOG_RULES[0]
    assert result.message=='Expected X o Y'
    assert 'X o Y' in result.recommendation_template
