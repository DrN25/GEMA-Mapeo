"""Applied-load PLT regression through both Excel formats."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_catalog_rules import write_input,read_input,PLT_CANONICAL_COLUMNS

CODES=['WRN_PLT_CARGA_P_ALTA','ERR_PLT_CARGA_P_VERIFICACION','ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P']


def write_load(path,case):
    write_input(path,dict(format=case['format'],direction='Pa',fracture='M'))
    wb=openpyxl.load_workbook(path);ws=wb.active
    if case['format']=='standard':
        keys=list(PLT_CANONICAL_COLUMNS)
        ws.cell(3,keys.index('fuerza_p')+1,case['load'])
        ws.cell(3,keys.index('observaciones')+1,case['observation'])
        if case['load'] is None:ws.cell(3,keys.index('fuerza_p')+1).value=None
    else:
        ws.cell(6,16).value=case['load'];ws.cell(6,25).value=case['observation']
    wb.save(path);wb.close()


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_load_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_load import PLT_LOAD_RULES,PLT_LOAD_RULES_BY_CODE,load_rule,LOAD_DECLARATIONS,PLT_LOAD_UI
from app.validation.engine import evaluate,validate_definitions
from app.validation.contracts import EvaluationContext


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'load.xlsx';write_load(path,case)
    assert read_input(path,case['format'])==case['expected']
    assert case==before


@pytest.mark.parametrize('rule',PLT_LOAD_RULES,ids=lambda r:r.code)
def test_metadata_and_category(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    ui=rule.code in PLT_LOAD_UI
    assert rule.enabled and rule.scope==(('backend','frontend') if ui else ('backend',))
    assert rule.operations==(('excel_review','plt_preview','plt_save') if ui else ('excel_review',))
    for fmt in ['standard','compact']:
        assert any(i['rule_code']==rule.code for c in BASELINE['cases'] if c['format']==fmt for i in c['expected']['incidencias'])


@pytest.mark.parametrize('limits',[
    {'warning_min':True,'verification_min':60}, {'warning_min':55,'verification_min':float('inf')},
    {'warning_min':60,'verification_min':55}, {'warning_min':55,'verification_min':55},
    {'warning_min':0,'verification_min':60}, {'warning_min':'55','verification_min':60},
])
def test_invalid_limits(limits):
    r=PLT_LOAD_RULES[0]
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**limits,'mode':'precaution'})])


def test_factory_inactive_and_parameterized_text():
    r=load_rule(*LOAD_DECLARATIONS[0][:7],limits={'warning_min':40,'verification_min':50})
    assert not r.enabled
    assert '40' in r.message and '40\u201350' in r.message and '55' not in r.message
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**r.parameters,'mode':'typo'})])


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('code',CODES)
def test_activation_preserves_other_issues(fmt,code,tmp_path,monkeypatch):
    case=dict(format=fmt,load=57 if code==CODES[0] else 65,observation=None)
    path=tmp_path/'load.xlsx';write_load(path,case);before=read_input(path,fmt)
    assert any(i['rule_code']==code for i in before['incidencias'])
    r=registry.MIGRATED_RULES_PLT_BY_CODE[code]
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,code,replace(r,enabled=False))
    after=read_input(path,fmt)
    assert after['incidencias']==[i for i in before['incidencias'] if i['rule_code']!=code]
    assert after['resumen_fractura']==before['resumen_fractura']


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('code',CODES)
def test_severity_policy(fmt,code,tmp_path,monkeypatch):
    path=tmp_path/'load.xlsx'
    write_load(path,dict(format=fmt,load=57 if code==CODES[0] else 65,observation=None))
    r=registry.MIGRATED_RULES_PLT_BY_CODE[code]
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,code,replace(r,severity='ADVERTENCIA'))
    diag=read_input(path,fmt)
    assert next(i for i in diag['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ADVERTENCIA'
    assert registry.get_plt_category_severity(registry.CATEGORIES_REGISTRY_PLT[r.category_code])=='ADVERTENCIA'


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_shared_limit_change_in_both_consumers(fmt,tmp_path,monkeypatch):
    for r in PLT_LOAD_RULES:
        monkeypatch.setitem(PLT_LOAD_RULES_BY_CODE,r.code,replace(r,parameters={**r.parameters,'warning_min':40,'verification_min':50}))
    path=tmp_path/'load.xlsx';write_load(path,dict(format=fmt,load=52,observation=None))
    codes={i['rule_code'] for i in read_input(path,fmt)['incidencias']}
    assert CODES[0] not in codes and set(CODES[1:])<=codes


def test_observation_requires_high_load_and_explicit_vacancy():
    r=PLT_LOAD_RULES_BY_CODE[CODES[2]]
    for load,blank,expected in [(None,True,False),(0,True,False),(60,True,False),(60.001,True,True),(70,False,False)]:
        assert evaluate(r,EvaluationContext({'load':load,'observation_blank':blank},{}))==expected
