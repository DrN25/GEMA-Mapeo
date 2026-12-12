"""Existing conditional observation, including UI vacancy and independent Excel thresholds."""
from pathlib import Path
from copy import deepcopy
from dataclasses import replace
import json
import pytest
from app.validation.plt_load_preview import evaluate_plt_load
from app.validation.definitions.plt_load import PLT_LOAD_RULES_BY_CODE
from app.validation.engine import validate_definitions

CODE='ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P'
BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_ui_observation_before_ssot.json').read_text(encoding='utf-8'))

def observations(result):return [issue for issue in result['issues'] if issue['fieldId'].startswith('plt-observaciones-')]

@pytest.mark.parametrize('case',BASELINE['cases'])
def test_previous_observation_output(case):
    before=deepcopy(case);result=evaluate_plt_load(case['projected'])
    assert observations(result)==case['expected'] and case==before
    assert CODE in result['coverage'] and 'can_save' not in result


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('limit,load,required',[(55,57,True),(70,65,False),(60,60,False),(60,60.001,True)])
def test_own_threshold_reaches_both_excel_and_ui_outside_verification_branch(fmt,limit,load,required,tmp_path,monkeypatch):
    from test_plt_load_rules import write_load,read_input
    from app.core.rules_plt import MIGRATED_RULES_PLT_BY_CODE
    old=PLT_LOAD_RULES_BY_CODE[CODE]
    rule=replace(old,parameters={**old.parameters,'warning_min':50,'verification_min':limit})
    validate_definitions([rule]);monkeypatch.setitem(PLT_LOAD_RULES_BY_CODE,CODE,rule);monkeypatch.setitem(MIGRATED_RULES_PLT_BY_CODE,CODE,rule)
    path=tmp_path/'observations.xlsx';write_load(path,dict(format=fmt,load=load,observation=''))
    assert any(i['rule_code']==CODE for i in read_input(path,fmt)['incidencias'])==required
    result=evaluate_plt_load([{'fuerza_p':{'value':load,'display':str(load)},'observation_blank':True}])
    assert bool(observations(result))==required
    if required:assert f'> {limit} kN' in observations(result)[0]['message']


def test_frontend_vacancy_is_explicit_not_excel_blank_policy():
    row={'fuerza_p':{'value':65,'display':'65'},'observation_blank':False}
    assert observations(evaluate_plt_load([row]))==[]
    row['observation_blank']=True
    issue=observations(evaluate_plt_load([row]))[0]
    assert issue['type']=='VACIO' and issue['ruleId']=='CAMPO_OBLIGATORIO_VACIO'


def test_browser_observation_fixture_matches_current_engine():
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_plt_catalog_preview.json').read_text(encoding='utf-8'))
    assert evaluate_plt_load(f['load_missing_rows'])==f['load_missing']
