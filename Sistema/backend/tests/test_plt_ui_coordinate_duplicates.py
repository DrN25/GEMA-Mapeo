"""Characterized UI rounding, shared precision and consumer-specific boundaries."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.plt_coordinate_preview import evaluate_plt_coordinate_duplicates, ui_fixed_key
from app.validation.definitions.plt_group_integrity import PLT_GROUP_INTEGRITY_RULES_BY_CODE, integrity_rule
from app.validation.engine import validate_definitions

BASELINE = json.loads((Path(__file__).parent/'fixtures/plt_ui_coordinate_duplicates_before_ssot.json').read_text(encoding='utf-8'))
CODE = 'ERR_PLT_COORD_DUPLICADAS_EN_CELDA'


@pytest.mark.parametrize('case', BASELINE['cases'], ids=lambda case: case['name'])
def test_previous_alerts_and_no_input_mutation(case):
    before = deepcopy(case)
    result = evaluate_plt_coordinate_duplicates(case['projected'])
    assert result['issues'] == case['expected'] and case == before
    assert result['coverage'] == ['PLT_COORD_DUPLICADAS']
    assert result['row_count'] == len(case['rows']) and 'can_save' not in result


@pytest.mark.parametrize('probe', BASELINE['rounding_probes'])
def test_javascript_fixed_equality_key(probe):
    key = ui_fixed_key(probe['value'], probe['decimals'])
    assert key == (('large', probe['value']) if probe['expected'] is None else probe['expected'])


@pytest.mark.parametrize('operation', ['plt_preview', 'plt_save'])
def test_enable_and_consumer_severity(operation, monkeypatch):
    rows = next(case['projected'] for case in BASELINE['cases'] if case['name'] == 'duplicate')
    rule = PLT_GROUP_INTEGRITY_RULES_BY_CODE[CODE]
    monkeypatch.setitem(PLT_GROUP_INTEGRITY_RULES_BY_CODE, CODE, replace(rule, enabled=False))
    assert evaluate_plt_coordinate_duplicates(rows, operation=operation)['issues'] == []
    changed = replace(rule, consumer_severities={operation: 'ADVERTENCIA'})
    validate_definitions([changed])
    monkeypatch.setitem(PLT_GROUP_INTEGRITY_RULES_BY_CODE, CODE, changed)
    assert evaluate_plt_coordinate_duplicates(rows, operation=operation)['issues'][0]['type'] == 'ADVERTENCIA'
    assert evaluate_plt_coordinate_duplicates(rows, operation='plt_save' if operation == 'plt_preview' else 'plt_preview')['issues'][0]['type'] == 'CRITICA'


@pytest.mark.parametrize('fmt', ['standard', 'compact'])
def test_precision_change_reaches_both_excel_and_preview(fmt, tmp_path, monkeypatch):
    from test_plt_group_integrity_rules import write_integrity, read_input
    from app.core.rules_plt import MIGRATED_RULES_PLT_BY_CODE
    rows = deepcopy(next(case['projected'] for case in BASELINE['cases'] if case['name'] == 'duplicate'))
    rows[1]['coordinates']['elevacion'] = {'value': 4000.04, 'display': '4000.04'}
    case = {'format': fmt, 'rows': [{'sample': sample, 'values': {'este': 791000, 'norte': 8420000, 'elevacion': elevation}}
        for sample, elevation in [('A', 4000), ('B', 4000.04)]]}
    path = tmp_path/'coordinates.xlsx'
    write_integrity(path, case)
    assert not evaluate_plt_coordinate_duplicates(rows)['issues']
    assert not any(issue['rule_code'] == CODE for issue in read_input(path, fmt)['incidencias'])
    old = PLT_GROUP_INTEGRITY_RULES_BY_CODE[CODE]
    changed = replace(old, parameters={**old.parameters, 'elevation_decimals': 1})
    validate_definitions([changed])
    monkeypatch.setitem(PLT_GROUP_INTEGRITY_RULES_BY_CODE, CODE, changed)
    monkeypatch.setitem(MIGRATED_RULES_PLT_BY_CODE, CODE, changed)
    assert len(evaluate_plt_coordinate_duplicates(rows)['issues']) == 1
    assert any(issue['rule_code'] == CODE for issue in read_input(path, fmt)['incidencias'])


def test_rounding_difference_is_explicit_and_excel_helper_unchanged():
    from app.validation.evaluators.plt_group_integrity import coordinate_key
    assert coordinate_key(791000, 8420000, 1.125)[2] == 1.12
    assert ui_fixed_key(1.125, 2) == '1.13'
    assert ui_fixed_key(-0.0, 2) == '0.00'
    assert ui_fixed_key(-1e-8, 2) == '-0.00'


def test_factory_inactive_and_other_operations_rejected():
    rule = integrity_rule(code=CODE, category='CAT', columns=(), kind='plt_group_coordinate_duplicate',
        template='x', category_template='x', parameters=PLT_GROUP_INTEGRITY_RULES_BY_CODE[CODE].parameters)
    assert not rule.enabled
    with pytest.raises(ValueError):
        evaluate_plt_coordinate_duplicates([], operation='excel_review')


def test_coordinate_browser_fixture_matches_joint_engine():
    from app.validation.plt_sample_preview import evaluate_plt_samples
    f = json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_plt_catalog_preview.json').read_text(encoding='utf-8'))
    assert evaluate_plt_samples(f['coordinate_duplicate_rows'],mapping_header=f['mapping_header']) == f['coordinate_duplicate']
