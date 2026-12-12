"""Previous UI mapping bounds, independent activation and explicit header context."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.plt_mapping_preview import evaluate_plt_mapping
from app.validation.definitions.plt_mapping_bounds import PLT_MAPPING_RULES, PLT_MAPPING_RULES_BY_CODE, validate_mapping_policy, mapping_rule
from app.validation.engine import validate_definitions

BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_ui_mapping_bounds_before_ssot.json').read_text(encoding='utf-8'))


@pytest.mark.parametrize('case',BASELINE['cases'],ids=lambda case:case['name'])
def test_previous_mapping_alerts(case):
    before=deepcopy(case)
    result=evaluate_plt_mapping(case['projected'],case['mapping_header'])
    assert result['issues']==case['expected'] and case==before
    assert result['coverage']==[rule['id'] for rule in BASELINE['metadata']]
    assert result['row_count']==len(case['rows']) and 'can_save' not in result


@pytest.mark.parametrize('rule',PLT_MAPPING_RULES,ids=lambda rule:rule.code)
def test_activation_and_severity_preserve_consumer_classification(rule,monkeypatch):
    case=next(case for case in BASELINE['cases'] if case['name']=='multiple_fields_rows')
    before=evaluate_plt_mapping(case['projected'],case['mapping_header'])
    assert any(issue['ruleId']==rule.code for issue in before['issues'])
    monkeypatch.setitem(PLT_MAPPING_RULES_BY_CODE,rule.code,replace(rule,enabled=False))
    assert evaluate_plt_mapping(case['projected'],case['mapping_header'])['issues']==[issue for issue in before['issues'] if issue['ruleId']!=rule.code]
    updated=replace(rule,consumer_severities={'plt_save':'VACIO'})
    validate_definitions([updated]);monkeypatch.setitem(PLT_MAPPING_RULES_BY_CODE,rule.code,updated)
    assert all(issue['type']=='VACIO' for issue in evaluate_plt_mapping(case['projected'],case['mapping_header'],operation='plt_save')['issues'] if issue['ruleId']==rule.code)
    assert evaluate_plt_mapping(case['projected'],case['mapping_header'])==before


def test_plan_tolerance_is_declared(monkeypatch):
    case=next(case for case in BASELINE['cases'] if case['name']=='este_9.989')
    assert evaluate_plt_mapping(case['projected'],case['mapping_header'])['issues']
    old=PLT_MAPPING_RULES_BY_CODE['PLT_COORD_FUERA_FROM_TO']
    changed=replace(old,parameters={'tolerance':.02});validate_definitions([changed])
    monkeypatch.setitem(PLT_MAPPING_RULES_BY_CODE,old.code,changed)
    assert not evaluate_plt_mapping(case['projected'],case['mapping_header'])['issues']


def test_shared_elevation_bands_change_both_checks_without_activation_changes(monkeypatch):
    case=next(case for case in BASELINE['cases'] if case['name']=='elevacion_111.5')
    for rule in PLT_MAPPING_RULES:
        if rule.kind.startswith('plt_mapping_elevation_'):
            monkeypatch.setitem(PLT_MAPPING_RULES_BY_CODE,rule.code,replace(rule,parameters={**rule.parameters,'warning_min':1.65,'critical_min':2.05}))
    assert not evaluate_plt_mapping(case['projected'],case['mapping_header'])['issues']
    data=deepcopy(case['projected']);data[0]['coordinates']['elevacion']['value']=111.7
    warning=evaluate_plt_mapping(data,case['mapping_header'])['issues'][0]
    assert warning['ruleId']=='PLT_ELEVACION_VARIACION_MAPEO' and 'rango 1.65–2.05 m' in warning['message']
    data[0]['coordinates']['elevacion']['value']=112.1
    assert evaluate_plt_mapping(data,case['mapping_header'])['issues'][0]['ruleId']=='PLT_ELEVACION_FUERA_MAPEO'


def test_incoherent_band_definitions_are_rejected(monkeypatch):
    rule=PLT_MAPPING_RULES_BY_CODE['PLT_ELEVACION_VARIACION_MAPEO']
    monkeypatch.setitem(PLT_MAPPING_RULES_BY_CODE,rule.code,replace(rule,parameters={**rule.parameters,'critical_min':2}))
    with pytest.raises(ValueError,match='shared band policy'):evaluate_plt_mapping([],None)


@pytest.mark.parametrize('parameters',[{'warning_min':True},{'critical_min':float('inf')},{'warning_min':2},
    {'distance_decimals':True},{'distance_decimals':-1},{'display_decimals':13}])
def test_invalid_band_parameters(parameters):
    rule=PLT_MAPPING_RULES[1]
    with pytest.raises(ValueError):validate_definitions([replace(rule,parameters={**rule.parameters,**parameters})])


@pytest.mark.parametrize('tolerance',[-1,True,float('nan')])
def test_invalid_plan_tolerance(tolerance):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_MAPPING_RULES[0],parameters={'tolerance':tolerance})])


def test_mapping_rules_remain_ui_only_and_factory_is_inactive():
    from app.core.rules_plt import RULES_REGISTRY_PLT,MIGRATED_RULES_PLT
    from app.validation.registry import MIGRATED_RULES
    from app.validation.definitions.plt_groups import PLT_UI_GROUP_RULES
    validate_definitions([*MIGRATED_RULES,*MIGRATED_RULES_PLT,*PLT_UI_GROUP_RULES,*PLT_MAPPING_RULES])
    assert all(rule.code not in RULES_REGISTRY_PLT and rule.scope==('frontend',) and rule.operations==('plt_preview','plt_save') for rule in PLT_MAPPING_RULES)
    assert not mapping_rule(code='NEW',field='plan',kind='plt_mapping_plan',parameters={'tolerance':.01},message='x').enabled
    with pytest.raises(ValueError):evaluate_plt_mapping([],None,operation='excel_review')


def test_mapping_browser_fixtures_match_joint_engine():
    from app.validation.plt_sample_preview import evaluate_plt_samples
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_plt_catalog_preview.json').read_text(encoding='utf-8'))
    for name in ('mapping_plan','mapping_warning','mapping_critical'):
        assert evaluate_plt_samples(f[name+'_rows'],mapping_header=f['mapping_header'])==f[name]
