"""Previous UI group policy, coherent sequence changes and exact consumer differences."""
from pathlib import Path
from copy import deepcopy
from dataclasses import replace
import json
import pytest
from app.validation.plt_group_preview import evaluate_plt_groups
from app.validation.plt_sample_preview import evaluate_plt_samples
from app.validation.definitions.plt_groups import PLT_GROUP_UI,PLT_GROUP_RULES_BY_CODE,PLT_UI_GROUP_RULES_BY_CODE,PLT_UI_GROUP_RULES,validate_group_policy
from app.validation.engine import validate_definitions

BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_ui_groups_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case',BASELINE['cases'])
def test_previous_group_outputs(case):
    before=deepcopy(case);result=evaluate_plt_groups(case['projected'])
    assert result['issues']==case['expected'] and case==before
    assert result['coverage']==[r['id'] for r in BASELINE['metadata']]
    assert result['row_count']==len(case['rows']) and 'can_save' not in result


def rows(samples):return [{'group_key':'CELL','display_cell':'CELL','sample':sample} for sample in samples]

@pytest.mark.parametrize('code',list(PLT_GROUP_UI))
def test_activation_and_severity_do_not_change_classification_gates(code,monkeypatch):
    data=rows('BACD' if code=='WRN_PLT_SECUENCIA_DESORDEN' else 'AACD');before=evaluate_plt_groups(data)
    old=PLT_UI_GROUP_RULES_BY_CODE[code];target=PLT_GROUP_UI[code]['id']
    assert any(i['ruleId']==target for i in before['issues'])
    monkeypatch.setitem(PLT_UI_GROUP_RULES_BY_CODE,code,replace(old,enabled=False))
    assert evaluate_plt_groups(data)['issues']==[i for i in before['issues'] if i['ruleId']!=target]
    changed=replace(old,consumer_severities={'plt_preview':'VACIO'});validate_definitions([changed]);monkeypatch.setitem(PLT_UI_GROUP_RULES_BY_CODE,code,changed)
    assert next(i for i in evaluate_plt_groups(data)['issues'] if i['ruleId']==target)['type']=='VACIO'


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_shared_sequence_reaches_excel_and_ui(fmt,tmp_path,monkeypatch):
    from test_plt_group_rules import write_groups,read_input
    from app.core.rules_plt import MIGRATED_RULES_PLT_BY_CODE
    data=rows('ABC');assert any(i['ruleId']=='PLT_MUESTRAS_CANTIDAD_ABCD' for i in evaluate_plt_groups(data)['issues'])
    changed=[]
    for code,rule in list(PLT_UI_GROUP_RULES_BY_CODE.items()):
        updated=replace(rule,parameters={'sequence':tuple('ABC')}) if 'sequence' in rule.parameters else rule
        changed.append(updated);monkeypatch.setitem(PLT_UI_GROUP_RULES_BY_CODE,code,updated)
        if code in PLT_GROUP_RULES_BY_CODE:monkeypatch.setitem(PLT_GROUP_RULES_BY_CODE,code,updated)
        if code in MIGRATED_RULES_PLT_BY_CODE:monkeypatch.setitem(MIGRATED_RULES_PLT_BY_CODE,code,updated)
    validate_group_policy(changed);assert evaluate_plt_groups(data)['issues']==[]
    path=tmp_path/'groups.xlsx';write_groups(path,dict(format=fmt,rows=[{'sample':sample} for sample in 'ABC']))
    assert not any(i['rule_code'] in PLT_GROUP_RULES_BY_CODE for i in read_input(path,fmt)['incidencias'])
    issue=evaluate_plt_groups(rows('AB'))['issues'][0];assert '3 muestras A, B y C' in issue['message']


def test_incoherent_sequences_rejected_instead_of_silent_divergence(monkeypatch):
    code='PLT_MUESTRAS_CANTIDAD_ABCD';old=PLT_UI_GROUP_RULES_BY_CODE[code]
    monkeypatch.setitem(PLT_UI_GROUP_RULES_BY_CODE,code,replace(old,parameters={'sequence':tuple('ABC')}))
    with pytest.raises(ValueError,match='shared canonical sequence'):evaluate_plt_groups(rows('ABC'))


def test_ui_quantity_does_not_activate_an_excel_rule_and_registry_is_valid():
    from app.core.rules_plt import RULES_REGISTRY_PLT,MIGRATED_RULES_PLT
    from app.validation.registry import MIGRATED_RULES
    rule=PLT_UI_GROUP_RULES[0]
    assert rule.code not in RULES_REGISTRY_PLT and rule.scope==('frontend',) and rule.operations==('plt_preview','plt_save')
    validate_definitions([*MIGRATED_RULES,*MIGRATED_RULES_PLT,*PLT_UI_GROUP_RULES])
    assert evaluate_plt_groups([])['issues']==[]


def test_invalid_canonical_membership_skips_order_even_when_its_emission_is_disabled(monkeypatch):
    code='PLT_MUESTRAS_CANTIDAD_ABCD';old=PLT_UI_GROUP_RULES_BY_CODE[code]
    monkeypatch.setitem(PLT_UI_GROUP_RULES_BY_CODE,code,replace(old,enabled=False))
    issues=evaluate_plt_groups(rows('AACD'))['issues']
    assert [i['ruleId'] for i in issues]==['PLT_MUESTRA_DUPLICADA']


def test_duplicate_order_uses_first_letter_appearance_and_ignores_noncanonical_letters():
    issues=evaluate_plt_groups(rows('ABBA'))['issues']
    assert [i['fieldId'] for i in issues if i['ruleId']=='PLT_MUESTRA_DUPLICADA']==['plt-muestra-3','plt-muestra-2']
    assert not any(i['ruleId']=='PLT_MUESTRA_DUPLICADA' for i in evaluate_plt_groups(rows('XXXX'))['issues'])


def test_joint_sample_fixtures_match_current_engine():
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_plt_catalog_preview.json').read_text(encoding='utf-8'))
    for name in ('invalid','valid','bad_code'):
        assert evaluate_plt_samples(f['identity_'+name+'_rows'],mapping_header=f['mapping_header'])==f['sample_'+name]
    for name in ('group_order','group_duplicate'):assert evaluate_plt_samples(f[name+'_rows'],mapping_header=f['mapping_header'])==f[name]
