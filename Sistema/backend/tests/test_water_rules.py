"""Legacy water characterization and consumer integration; no SQL."""
from copy import deepcopy
from dataclasses import replace
import json
from pathlib import Path
import pytest
from app.validation.definitions.water import WATER_RULES, WATER_RULES_BY_CODE
from app.validation.contracts import EvaluationContext
from app.validation.engine import evaluate, validate_definitions
from app.validation.predicates import validate_geomechanical_properties
from app.validation.service import evaluate_window, catalog_data
from app.validation.registry import RULES_REGISTRY, CATEGORIES_REGISTRY
from app.validation.adapters import header_row

BASELINE = json.loads((Path(__file__).parent/'fixtures/water_rules_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('scenario', BASELINE['scenarios'])
def test_callbacks_match_pre_migration(scenario):
    row = deepcopy(scenario['row'])
    calls = []
    validate_geomechanical_properties(row, lambda col,val,code,**kwargs:calls.append([col,val,code,kwargs]))
    assert calls == scenario['expected']
    formatted = []
    for col,val,code,kwargs in calls:
        rule = RULES_REGISTRY[code]
        rec = rule.recommendation_template.format(**kwargs) if rule.recommendation_template else ''
        formatted.append([code, rule.format_message(es_admin=True,**kwargs),
                          rule.format_message(es_admin=False,**kwargs), rec])
    assert formatted == scenario['formatted']
    assert row == scenario['row']

@pytest.mark.parametrize('rule', WATER_RULES, ids=lambda r:r.code)
def test_each_rule_has_characterized_failure(rule):
    assert any(call[2] == rule.code for case in BASELINE['scenarios'] for call in case['expected'])
    actual = RULES_REGISTRY[rule.code]
    assert actual.message_template == rule.message
    assert actual.columns == list(rule.columns)
    assert actual.enabled == rule.enabled
    assert actual.scope == rule.scope
    assert actual.operations == rule.operations
    category = CATEGORIES_REGISTRY[actual.category_code]
    assert ('CRITICA' if category.severity == 'ALERTA' else category.severity) == rule.severity


def test_original_scope_is_preserved():
    for rule in WATER_RULES:
        expected = ('window_preview','window_save','import_save','excel_review') if rule.kind == 'water_code' else ('excel_review',)
        assert rule.operations == expected


def test_invalid_water_code_reaches_preview_save_import_and_excel():
    draft = {'header':{'condicion_agua':'bad'}, 'joints':[]}
    before = deepcopy(draft)
    expected = {'ERR_AGUA_76_CODIGO_INVALIDO','ERR_AGUA_89_CODIGO_INVALIDO'}
    for operation in ('window_preview','window_save','import_save'):
        result = evaluate_window(draft, operation=operation)
        assert expected <= {i['rule_id'] for i in result['issues']}
        assert all(i['severity']=='CRITICA' for i in result['issues'] if i['rule_id'] in expected)
    calls = []
    validate_geomechanical_properties(header_row(draft['header']), lambda col,val,code,**kw:calls.append(code))
    assert expected <= set(calls)
    assert draft == before


def test_catalog_projects_parameters_from_executable_definition():
    catalog = {r['id']:r for r in catalog_data()['rules']}
    for rule in WATER_RULES:
        assert catalog[rule.code]['parameters'] == rule.parameters
        assert catalog[rule.code]['message_template'] == rule.message


def test_range_uses_configured_parameters():
    rule = WATER_RULES_BY_CODE['ERR_AGUA_76_LIMITE_EXCEDIDO']
    context = EvaluationContext({'code':'C','rating':11}, {})
    assert evaluate(rule, context)
    changed = replace(rule, parameters={**rule.parameters,'max':12})
    validate_definitions([changed])
    assert not evaluate(changed, context)

@pytest.mark.parametrize('changes', [
    {'edition':'90'}, {'rating_key':'r89'}, {'allowed':[float('nan')]},
    {'allowed':[11]}, {'min':11}, {'allowed':[]}, {'allowed':'bad'},
])
def test_invalid_scale_is_rejected(changes):
    rule = WATER_RULES_BY_CODE['ERR_AGUA_76_LIMITE_EXCEDIDO']
    with pytest.raises(ValueError):validate_definitions([replace(rule,parameters={**rule.parameters,**changes})])


def test_catalog_order_is_preserved():
    actual = [code for code in RULES_REGISTRY if code in WATER_RULES_BY_CODE]
    assert actual == BASELINE['registry_order']


def test_definition_severity_reaches_callback_and_catalog(monkeypatch):
    from app.validation.registry import get_rule_severity, MIGRATED_RULES_BY_CODE
    code = 'ERR_AGUA_76_CODIGO_INVALIDO'
    changed = replace(WATER_RULES_BY_CODE[code], severity='ADVERTENCIA')
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE, code, changed)
    assert get_rule_severity(RULES_REGISTRY[code]) == 'ADVERTENCIA'
    result = evaluate_window({'header':{'condicion_agua':'bad'},'joints':[]})
    issue = next(i for i in result['issues'] if i['rule_id']==code)
    assert issue['severity'] == 'ADVERTENCIA'
    assert not issue['blocking']
    catalog = {r['id']:r for r in catalog_data()['rules']}
    assert catalog[code]['severity'] == 'ADVERTENCIA'


def test_generated_messages_and_recommendations_follow_parameters(monkeypatch):
    from app.validation.definitions import water
    monkeypatch.setattr(water, 'WATER_RULES', [])
    water._existing('EXISTING_RANGE','CAT', ['rating'], None, 'water_range', '76',
                    min=0,max=12,allowed=[12,4,0],rating_key='r76')
    rule = water.WATER_RULES[-1]
    assert '[0, 12]' in rule.message
    water._existing('WRN_AGUA_76_VALOR_MEDIO','CAT', ['rating'], None,
                    'water_intermediate','76',min=0,max=12,allowed=[12,4,0],rating_key='r76')
    rule = water.WATER_RULES[-1]
    assert '[12, 4, 0]' in rule.message
    assert '[12, 4, 0]' in rule.recommendation_template


def test_recommendation_compatibility_export_is_a_projection():
    from app.validation.registry import RULE_RECOMMENDATIONS_REGISTRY
    for rule in WATER_RULES:
        if rule.recommendation_template:
            assert RULE_RECOMMENDATIONS_REGISTRY[rule.code] == (rule.observation_template, rule.recommendation_template)
