"""Spacing migration parity and policy tests, with synthetic inputs only."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.contracts import EvaluationContext
from app.validation.definitions.spacing import SPACING_RULES, SPACING_RULES_BY_CODE
from app.validation.engine import evaluate, validate_definitions
from app.validation.evaluators.spacing import expected_rating, validate_spacing_properties
from app.validation.predicates import validate_geomechanical_properties
from app.validation.registry import RULES_REGISTRY, CATEGORIES_REGISTRY, MIGRATED_RULES_BY_CODE, get_rule_severity
from app.validation.service import catalog_data, evaluate_window

BASELINE = json.loads((Path(__file__).parent/'fixtures/spacing_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case', BASELINE['scenarios'])
def test_full_geomechanical_flow_matches_prior_output(case):
    row = deepcopy(case['row'])
    calls = []
    validate_geomechanical_properties(row, lambda col,val,code,**kw: calls.append([col,val,code,kw]))
    assert calls == case['expected']
    formatted = []
    for col,val,code,kw in calls:
        r = RULES_REGISTRY[code]
        formatted.append([code,r.format_message(True,**kw),r.format_message(False,**kw),
                          r.recommendation_template.format(**kw) if r.recommendation_template else ''])
    assert formatted == case['formatted']
    assert row == case['row']


@pytest.mark.parametrize('rule',SPACING_RULES,ids=lambda r:r.code)
def test_metadata_policy_and_failing_coverage(rule):
    prior=deepcopy(BASELINE['metadata'][rule.code]); prior.pop('severity')
    current=deepcopy(vars(RULES_REGISTRY[rule.code]))
    assert json.loads(json.dumps(current))==prior
    assert rule.enabled and rule.scope==('backend',) and rule.operations==('excel_review',)
    assert get_rule_severity(RULES_REGISTRY[rule.code])==BASELINE['metadata'][rule.code]['severity']
    assert any(call[2]==rule.code for case in BASELINE['scenarios'] for call in case['expected'])


def test_categories_and_registry_order_preserved():
    assert list(RULES_REGISTRY)==BASELINE['registry_order']
    for code,prior in BASELINE['categories'].items():
        assert vars(CATEGORIES_REGISTRY[code])==prior


@pytest.mark.parametrize('key,value',[
    ('min',31),('max',True),('max',float('nan')),('edition','90'),
    ('mean_decimals',True),('rating_decimals',-1),('display_decimals',2.5),
    ('boundary_epsilon',-.1),('boundary_epsilon',float('inf')),
    ('allowed',[]),('allowed',[5,5,30]),('allowed',[5,8.5,30]),
    ('bands',[(.3,5),(.05,10)]),('bands',[(0,5)]),('bands',[(.05,6)]),
    ('final_rating',29),('bands',[(.05,5,10)]),('bands',None),
])
def test_invalid_configuration_rejected(key,value):
    rule=SPACING_RULES[0]
    with pytest.raises(ValueError):
        validate_definitions([replace(rule,parameters={**rule.parameters,key:value})])


def test_changed_parameters_drive_comparison():
    rule=SPACING_RULES_BY_CODE['ERR_ESPACIAMIENTO_VALOR_76_RANGO']
    ctx=EvaluationContext({'mean':1,'rating':30},{})
    assert not evaluate(rule,ctx)
    assert evaluate(replace(rule,parameters={**rule.parameters,'max':29}),ctx)
    rule=SPACING_RULES_BY_CODE['ERR_ESPACIAMIENTO_VALOR_76_NO_ALINEADO']
    ctx=EvaluationContext({'mean':.049,'rating':10},{})
    assert not evaluate(rule,ctx)  # Displayed .05 is accepted alongside exact .049.
    assert evaluate(replace(rule,parameters={**rule.parameters,'display_decimals':3}),ctx)
    p=rule.parameters
    assert expected_rating(.05,p)==10
    assert expected_rating(.05-5e-10,p)==10
    assert expected_rating(.05-2e-9,p)==5


def test_branch_eligibility_raw_zero_and_fractional_rating_are_preserved():
    def calls(mean,rating):
        out=[]
        validate_spacing_properties({"ESPACIAMIENTO PROMEDIO   '76":mean,"ESPACIAMIENTO - VALOR    '76":rating},
                                    lambda col,val,code,**kw:out.append(code))
        return out
    assert calls(None,0)==[]
    assert calls(None,.001)==['ERR_ESPACIAMIENTO_VALOR_76_RANGO']
    assert calls(1,5.1)==[]  # Existing fractional ratings skip catalog/match logic.
    assert calls(-1,5)==[]  # Legacy sentinel; no new negative-value policy.
    assert calls(-2,5)==['ERR_ESPACIAMIENTO_PROMEDIO_76_NEGATIVO']


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_window_operations_do_not_activate_excel_only_spacing(operation):
    draft=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_structure_preview.json').read_text(encoding='utf-8'))['validDraft']
    result=evaluate_window(draft,operation=operation)
    assert not set(SPACING_RULES_BY_CODE).intersection(i['rule_id'] for i in result['issues'])


def test_actual_excel_uses_spacing_and_definition_severity(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    source=tmp_path/'spacing.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame([{'CELDA':'TEST-SPACING',"ESPACIAMIENTO PROMEDIO   '76":0,
                   "ESPACIAMIENTO - VALOR    '76":6,"ESPACIAMIENTO PROMEDIO '89":2,
                   "ESPACIAMIENTO - VALOR '89":8}]).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    codes={i['rule_code']:i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias']}
    assert {'ERR_ESPACIAMIENTO_PROMEDIO_76_CERO','WRN_ESPACIAMIENTO_VALOR_76_VALOR_MEDIO',
            'ERR_ESPACIAMIENTO_VALOR_89_NO_ALINEADO'}<=set(codes)
    code='WRN_ESPACIAMIENTO_VALOR_76_VALOR_MEDIO'
    assert codes[code]['tipo_incidencia']=='ADVERTENCIA'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='CRITICA'))
    validate_bulk_excel(str(source),str(output))
    assert next(i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ALERTA'


def test_public_catalog_fixture_matches_current_contract():
    fixture=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_spacing_catalog.json').read_text(encoding='utf-8'))
    catalog={r['id']:r for r in catalog_data()['rules']}
    assert {r['id'] for r in fixture['rules']}==set(SPACING_RULES_BY_CODE)
    for entry in fixture['rules']:
        current=deepcopy(catalog[entry['id']])
        current['message_template']=RULES_REGISTRY[entry['id']].observation_template
        assert json.loads(json.dumps(current))==entry
