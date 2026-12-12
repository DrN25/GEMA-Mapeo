"""Characterization of every migrated ID against pre-migration observations."""
from copy import deepcopy
from dataclasses import replace
import json
from pathlib import Path
import pytest
from app.validation.contracts import RuleSpec, EvaluationContext
from app.validation.engine import evaluate, validate_definitions
from app.validation.window_rules import WINDOW_RULES

BASELINE = json.loads((Path(__file__).parent / 'fixtures/window_rules_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('rule', WINDOW_RULES, ids=lambda r: r.code)
def test_every_window_rule_preserves_baseline(rule):
    for scenario in BASELINE['scenarios']:
        context = EvaluationContext(**{k:v for k,v in scenario.items() if k != 'expected'})
        before = deepcopy(context)
        assert evaluate(rule, context) == scenario['expected'][rule.code], scenario
        assert context == before

def test_new_rule_is_disabled_until_approved():
    rule = RuleSpec('NEW_RULE', 'x', 'Review x', 'range', {'min':0, 'max':20})
    assert not rule.enabled
    validate_definitions([rule])
    assert evaluate(rule, EvaluationContext({'x':21}, {}))

@pytest.mark.parametrize('changes', [
    {'kind':'unregistered'}, {'parameters':{'max':20}},
    {'parameters':{'min':20,'max':0}},
    {'parameters':{'min':0,'max':20,'unknown':1}},
    {'parameters':{'min':float('nan'),'max':20}},
    {'parameters':{'min':0,'max':float('inf')}},
    {'parameters':{'min':False,'max':20}},
    {'parameters':{'min':'0','max':20}},
    {'operations':('typo',)}, {'scope':('unknown',)}, {'severity':'typo'},
])
def test_invalid_configuration_is_rejected(changes):
    rule = RuleSpec('X', 'x', 'Review', 'range', {'min':0,'max':20})
    with pytest.raises(ValueError):validate_definitions([replace(rule, **changes)])

def test_duplicate_id_is_rejected():
    with pytest.raises(ValueError):validate_definitions([WINDOW_RULES[0], WINDOW_RULES[0]])

def test_gsi_cap_and_jrc_domain_are_definition_parameters():
    gsi = next(r for r in WINDOW_RULES if r.code == 'GSI_VISUAL_RANGO')
    context = EvaluationContext({}, {'gsi_estructura':'B','gsi_superficie':'VG'}, effective_gsi=85)
    assert not evaluate(gsi, context)
    assert evaluate(replace(gsi, parameters={'max':80}), context)
    jrc = next(r for r in WINDOW_RULES if r.code == 'JRC_RUGOSIDAD_CATALOGO')
    assert jrc.parameters['min'] == 0
    assert jrc.parameters['bands'][-1][0] == 20

def test_version_tracks_nested_definition_modules(monkeypatch, tmp_path):
    from app.validation import service
    # Exercise the actual file walk with an isolated fake validation tree.
    app = tmp_path / 'app'
    val = app / 'validation'; (val/'definitions').mkdir(parents=True)
    (app/'core').mkdir(); (app/'utils').mkdir()
    (app/'core/catalogs.py').write_text('CATALOG = 1')
    (app/'utils/interpolation.py').write_text('INTERPOLATION = 1')
    module = val/'service.py';module.write_text('SERVICE = 1')
    definitions = val/'definitions/windows.py';definitions.write_text('LIMIT = 20')
    monkeypatch.setattr(service, '__file__', str(module))
    service.ruleset_version.cache_clear()
    try:
        before = service.ruleset_version()
        definitions.write_text('LIMIT = 21')
        service.ruleset_version.cache_clear()
        assert service.ruleset_version() != before
    finally:service.ruleset_version.cache_clear()


def test_registration_helper_keeps_new_rules_disabled(monkeypatch):
    from app.validation.definitions import windows
    monkeypatch.setattr(windows, 'WINDOW_RULES', [])
    windows.add('NEW', 'x', 'Review x', 'range', min=0, max=20)
    assert not windows.WINDOW_RULES[0].enabled

@pytest.mark.parametrize('parameters', [
    {'min':0,'bands':[]}, {'min':0,'bands':[(2,9),(1,8)]},
    {'min':0,'bands':[(2,float('nan'))]}, {'min':0,'bands':'bad'},
])
def test_invalid_domain_bands_are_rejected(parameters):
    rule = RuleSpec('X', 'jrc', 'Review', 'jrc_profile', parameters)
    with pytest.raises(ValueError):validate_definitions([rule])
