"""Actual previous JavaScript outputs across the last five inventoried UI rules."""
from copy import deepcopy
from pathlib import Path
import json
from dataclasses import replace
import pytest
from app.validation.plt_remaining_preview import evaluate_plt_remaining


def test_previous_combined_outputs_and_order():
    fixture = json.loads((Path(__file__).parent/'fixtures/plt_ui_remaining_before_ssot.json').read_text(encoding='utf-8'))
    before = deepcopy(fixture)
    for case in fixture['cases']:
        source = case['header']
        header = None if source is None else {**source, 'cell_key': source.get('celda', '')}
        result = evaluate_plt_remaining(case['projected'], header, case['ready'])
        assert result['issues'] == case['expected'], case['name']
        assert result['coverage'] == fixture['ids']
        assert 'can_save' not in result
    assert fixture == before


@pytest.mark.parametrize('code', ['PLT_LITOLOGIA_DISTINTA_MAPEO', 'PLT_FACTOR_K_RANGO',
    'PLT_FACTOR_K_INCONGRUENTE', 'PLT_GEOMETRIA_FUERA_NORMA', 'PLT_DIAMETRO_EQUIV_TOLERANCIA'])
def test_final_rule_activation_and_consumer_severity(code, monkeypatch):
    from app.validation.definitions.plt_material import PLT_MATERIAL_RULES_BY_CODE
    from app.validation import plt_specimen_preview
    from app.validation.engine import validate_definitions
    fixture = json.loads((Path(__file__).parent/'fixtures/plt_ui_remaining_before_ssot.json').read_text(encoding='utf-8'))
    case = next(case for case in fixture['cases'] if case['name'] == 'multi' and case['ready'])
    header = {**case['header'], 'cell_key': 'CELL'}
    before = evaluate_plt_remaining(case['projected'], header, True)
    assert any(issue['ruleId'] == code for issue in before['issues'])
    specimen = code not in PLT_MATERIAL_RULES_BY_CODE
    old = next(rule for rule in plt_specimen_preview.PLT_SPECIMEN_RULES if rule.code == code) if specimen else PLT_MATERIAL_RULES_BY_CODE[code]

    def install(rule):
        if specimen:
            monkeypatch.setattr(plt_specimen_preview, 'PLT_SPECIMEN_RULES', [rule if item.code == code else item for item in plt_specimen_preview.PLT_SPECIMEN_RULES])
        else:
            monkeypatch.setitem(PLT_MATERIAL_RULES_BY_CODE, code, rule)

    install(replace(old, enabled=False))
    assert evaluate_plt_remaining(case['projected'], header, True)['issues'] == [issue for issue in before['issues'] if issue['ruleId'] != code]
    changed = replace(old, consumer_severities={'plt_save': 'VACIO'})
    validate_definitions([changed])
    install(changed)
    assert evaluate_plt_remaining(case['projected'], header, True) == before
    assert all(issue['type'] == 'VACIO' for issue in evaluate_plt_remaining(case['projected'], header, True, operation='plt_save')['issues'] if issue['ruleId'] == code)


def test_final_browser_fixtures_match_current_engine():
    from app.validation.plt_sample_preview import evaluate_plt_samples
    f = json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_plt_catalog_preview.json').read_text(encoding='utf-8'))
    for name in ('material_range', 'material_match', 'specimen_invalid'):
        assert evaluate_plt_samples(f[name+'_rows'], mapping_header=f['mapping_header'], catalog_ready=False) == f[name]
