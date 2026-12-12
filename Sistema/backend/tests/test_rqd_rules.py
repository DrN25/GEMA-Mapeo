"""Golden RQD parity against the pre-migration geomechanical validator."""
from copy import deepcopy
from pathlib import Path
import json
import pytest
from app.validation.definitions.rqd import RQD_RULES, RQD_RULES_BY_CODE, category_names
from app.validation.predicates import validate_geomechanical_properties
from app.validation.registry import RULES_REGISTRY, CATEGORIES_REGISTRY, get_rule_severity

BASELINE = json.loads((Path(__file__).parent / 'fixtures/rqd_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('scenario', BASELINE['scenarios'] + BASELINE['alias_scenarios'])
def test_complete_validator_legacy_parity(scenario):
    row = deepcopy(scenario['row'])
    calls = []
    validate_geomechanical_properties(row, lambda col, val, code, **kw: calls.append([col, val, code, kw]), scenario['campania'])
    assert calls == scenario['expected']
    formatted = []
    for col, val, code, kw in calls:
        rule = RULES_REGISTRY[code]
        formatted.append([code, rule.format_message(True, **kw), rule.format_message(False, **kw),
                          rule.recommendation_template.format(**kw) if rule.recommendation_template else ''])
    assert formatted == scenario['formatted']
    assert row == scenario['row']

@pytest.mark.parametrize('rule', RQD_RULES, ids=lambda r: r.code)
def test_rule_metadata_and_failing_examples(rule):
    original = BASELINE['metadata'][rule.code]
    assert any(call[2] == rule.code for case in BASELINE['scenarios'] for call in case['expected'])
    assert rule.category_code == original['category_code']
    assert list(rule.columns) == original['columns']
    assert rule.message == original['message']
    assert rule.observation_template == original['observation']
    assert rule.recommendation_template == original['recommendation']
    assert rule.scope == tuple(original['scope']) == ('backend',)
    assert rule.operations == tuple(original['operations']) == ('excel_review',)
    assert rule.enabled == original['enabled']
    assert rule.severity == ('CRITICA' if original['severity'] == 'ALERTA' else original['severity'])
    actual = RULES_REGISTRY[rule.code]
    assert actual.message_template == original['message']
    assert actual.columns == original['columns']
    assert get_rule_severity(actual) == original['severity']


def test_category_and_registry_order_preserved():
    assert list(RULES_REGISTRY) == BASELINE['registry_order']
    for code, original in BASELINE['categories'].items():
        assert vars(CATEGORIES_REGISTRY[code]) == original
        assert category_names()[code] == original['name']


def test_parameter_derived_text():
    p = dict(RQD_RULES_BY_CODE['ERR_RQD_76_SUPERIOR_100'].parameters, max=99)
    assert '99%' in category_names(p)['CAT_RQD_SUPERIOR_100']


from dataclasses import replace
from app.validation.contracts import EvaluationContext
from app.validation.engine import evaluate, validate_definitions
from app.validation.evaluators.rqd import prepare_expected
from app.validation.service import catalog_data, evaluate_window
from app.validation.registry import MIGRATED_RULES_BY_CODE


@pytest.mark.parametrize('key,value', [
    ('max',0),('max',True),('max',float('nan')),('tolerance',-.1),
    ('tolerance',float('inf')),('edition','90'),('rating_min',21),
    ('rating_max',None),('final_rating',19),('discrete_targets',[]),
    ('discrete_targets',[3,8,8,20]),('discrete_targets',[False,8,20]),
    ('bands',[(50,3),(25,8)]),('bands',[(100,3)]),('bands',[(25,7)]),
    ('bands',[(25,3,8)]),('discrete_campaigns',[True]),('discrete_campaigns','2021'),
])
def test_invalid_rqd_configuration_is_rejected(key,value):
    rule=RQD_RULES[0]
    with pytest.raises(ValueError):
        validate_definitions([replace(rule,parameters={**rule.parameters,key:value})])


def test_parameter_changes_drive_comparison_and_campaign_selection():
    rule=RQD_RULES_BY_CODE['ERR_RQD_76_SUPERIOR_100']
    ctx=EvaluationContext({'percent':100,'rating':None},{})
    assert not evaluate(rule,ctx)
    assert evaluate(replace(rule,parameters={**rule.parameters,'max':99}),ctx)
    rule=RQD_RULES_BY_CODE['ERR_RQD_89_INCONGRUENTE']
    def fails(year):
        ctx=EvaluationContext({'percent':25,'rating':8},{},year=year)
        return evaluate(rule,prepare_expected(rule,ctx))
    assert not fails(2021)
    assert fails(2026)
    ctx=EvaluationContext({'percent':25,'rating':8.21},{},year=2021)
    assert evaluate(rule,prepare_expected(rule,ctx))
    relaxed=replace(rule,parameters={**rule.parameters,'tolerance':.3})
    assert not evaluate(relaxed,prepare_expected(relaxed,ctx))


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_excel_only_rqd_does_not_activate_in_window(operation):
    draft=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_structure_preview.json').read_text(encoding='utf-8'))['validDraft']
    result=evaluate_window(draft,operation=operation)
    assert not set(RQD_RULES_BY_CODE).intersection(i['rule_id'] for i in result['issues'])


def test_actual_excel_consumes_rqd_definitions_and_severity(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    source=tmp_path/'rqd.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame([{'CELDA':'TEST-RQD',"RQD  '76":101,"RQD '89":102,
                   "RQD - VALOR  '76":4,"RQD - VALOR '89":21}]).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    codes={i['rule_code']:i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias']}
    expected=set(RQD_RULES_BY_CODE)-{'ERR_RQD_89_INCONGRUENTE'}
    assert expected<=set(codes)
    code='WRN_RQD_VAL_76_VALOR_ALEJADO'
    assert codes[code]['tipo_incidencia']=='ADVERTENCIA'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='CRITICA'))
    validate_bulk_excel(str(source),str(output))
    assert next(i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ALERTA'


def test_public_rqd_catalog_fixture_matches_definitions():
    fixture=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_rqd_catalog.json').read_text(encoding='utf-8'))
    catalog={r['id']:r for r in catalog_data()['rules']}
    assert {r['id'] for r in fixture['rules']}==set(RQD_RULES_BY_CODE)
    for entry in fixture['rules']:
        current=deepcopy(catalog[entry['id']])
        current['message_template']=RULES_REGISTRY[entry['id']].observation_template
        assert json.loads(json.dumps(current))==entry
        assert entry['scope']==['backend'] and entry['operations']==['excel_review']
