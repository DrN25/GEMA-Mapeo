"""Previous interface positivity, shared definitions, boundary differences and real XLSX adapters."""
from pathlib import Path
import json
from copy import deepcopy
from dataclasses import replace
import pytest
from app.validation.plt_positive_preview import evaluate_plt_positive
from app.validation.definitions.plt_positive import PLT_POSITIVE_RULES_BY_CODE,PLT_POSITIVE_UI
from app.validation.engine import validate_definitions

BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_ui_positive_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case',BASELINE['cases'])
def test_previous_interface_output(case):
    before=deepcopy(case)
    result=evaluate_plt_positive(case['projected'])
    assert result['issues']==case['expected'] and case==before
    assert result['coverage']==[r['id'] for r in BASELINE['metadata']]
    assert result['row_count']==len(case['rows']) and 'can_save' not in result


@pytest.mark.parametrize('code',list(PLT_POSITIVE_UI))
@pytest.mark.parametrize('operation',['plt_preview','plt_save'])
def test_activation_scope_operation_and_severity(code,operation,monkeypatch):
    old=PLT_POSITIVE_RULES_BY_CODE[code];row={old.field:{'value':0,'display':'0'}}
    for change in [{'enabled':False},{'scope':('backend',)},{'operations':('excel_review',)}]:
        monkeypatch.setitem(PLT_POSITIVE_RULES_BY_CODE,code,replace(old,**change))
        assert evaluate_plt_positive([row],operation=operation)['issues']==[]
    monkeypatch.setitem(PLT_POSITIVE_RULES_BY_CODE,code,replace(old,severity='ADVERTENCIA'))
    assert evaluate_plt_positive([row],operation=operation)['issues'][0]['type']=='ADVERTENCIA'


@pytest.mark.parametrize('code',list(PLT_POSITIVE_UI))
@pytest.mark.parametrize('fmt',['standard','compact'])
def test_one_minimum_controls_interface_and_actual_excel(code,fmt,tmp_path,monkeypatch):
    from test_plt_positive_rules import write_values,read_input
    from app.core.rules_plt import MIGRATED_RULES_PLT_BY_CODE
    old=PLT_POSITIVE_RULES_BY_CODE[code]
    path=tmp_path/'positive.xlsx';case={'format':fmt,'values':{old.field:0.5}};write_values(path,case)
    before=read_input(path,fmt)
    row={old.field:{'value':0.5,'display':'0.5'}}
    assert not any(i['rule_code']==code for i in before['incidencias'])
    assert evaluate_plt_positive([row])['issues']==[]
    changed=replace(old,parameters={'min':1.0});validate_definitions([changed])
    monkeypatch.setitem(PLT_POSITIVE_RULES_BY_CODE,code,changed)
    monkeypatch.setitem(MIGRATED_RULES_PLT_BY_CODE,code,changed)
    assert any(i['rule_code']==code for i in read_input(path,fmt)['incidencias'])
    issue=evaluate_plt_positive([row])['issues'][0]
    assert issue['ruleId']==PLT_POSITIVE_UI[code]['id'] and issue['message'].endswith('mayor a 1.')


def test_reported_width_and_absence_do_not_become_new_interface_rules():
    assert 'ERR_PLT_ANCHO_W_RANGO' not in PLT_POSITIVE_UI
    assert evaluate_plt_positive([{}])['issues']==[]
    assert evaluate_plt_positive([{'ancho_w':{'value':0,'display':'0'}}])['issues']==[]
    with pytest.raises(ValueError):evaluate_plt_positive([],operation='window_save')


def test_positive_browser_fixture_matches_current_engine():
    fixture=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_plt_catalog_preview.json').read_text(encoding='utf-8'))
    assert evaluate_plt_positive(fixture['positive_rows'])==fixture['positive_invalid']
    clean=deepcopy(fixture['positive_rows']);clean[0]['espesor_d']={'value':3,'display':'3'};clean[0]['fuerza_p']={'value':10,'display':'10'}
    assert evaluate_plt_positive(clean)==fixture['positive_valid']
