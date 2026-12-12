"""PLT positivity migration, preserving contextual W gates and raw values."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_catalog_rules import write_input,read_input,PLT_CANONICAL_COLUMNS

FIELDS={'espesor_d':('ERR_PLT_ESPESOR_D_RANGO',9),
        'longitud_l':('ERR_PLT_LONGITUD_L_RANGO',10),
        'ancho_w1':('ERR_PLT_ANCHO_W1_RANGO',11),
        'ancho_w2':('ERR_PLT_ANCHO_W2_RANGO',12),
        'ancho_w':('ERR_PLT_ANCHO_W_RANGO',13),
        'fuerza_p':('ERR_PLT_FUERZA_P_RANGO',16)}


def write_values(path,case):
    write_input(path,dict(format=case['format'],direction='Pa',fracture='M'))
    wb=openpyxl.load_workbook(path);ws=wb.active
    for field,value in case['values'].items():
        row,column=(3,list(PLT_CANONICAL_COLUMNS).index(field)+1) if case['format']=='standard' else (6,FIELDS[field][1])
        ws.cell(row,column).value=value
    wb.save(path);wb.close()


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_positive_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_positive import PLT_POSITIVE_RULES,PLT_POSITIVE_RULES_BY_CODE,positive_rule,PLT_POSITIVE_UI
from app.validation.engine import evaluate,validate_definitions
from app.validation.contracts import EvaluationContext


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'positive.xlsx';write_values(path,case)
    assert read_input(path,case['format'])==case['expected']
    assert case==before


@pytest.mark.parametrize('rule',PLT_POSITIVE_RULES,ids=lambda r:r.code)
def test_metadata_and_failure_coverage(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    ui=rule.code in PLT_POSITIVE_UI
    assert rule.enabled and rule.scope==(('backend','frontend') if ui else ('backend',))
    assert rule.operations==(('excel_review','plt_preview','plt_save') if ui else ('excel_review',))
    for fmt in ['standard','compact']:
        assert any(i['rule_code']==rule.code for c in BASELINE['cases'] if c['format']==fmt for i in c['expected']['incidencias'])


@pytest.mark.parametrize('parameters',[{'min':True},{'min':float('inf')},{'min':float('nan')},
    {'min':-1},{'min':'0'},{},{'min':0,'extra':0}])
def test_invalid_configuration(parameters):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_POSITIVE_RULES[0],parameters=parameters)])


@pytest.mark.parametrize('rule',PLT_POSITIVE_RULES,ids=lambda r:r.code)
def test_strict_minimum_preserves_legacy_numeric_comparison(rule):
    for value,expected in [(None,True),(-1,True),(0,True),(.001,False),(float('inf'),False),(float('nan'),False)]:
        assert evaluate(rule,EvaluationContext({rule.field:value},{}))==expected


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_POSITIVE_RULES,ids=lambda r:r.code)
def test_activation_preserves_derivations_and_other_issues(fmt,rule,tmp_path,monkeypatch):
    path=tmp_path/'positive.xlsx';write_values(path,dict(format=fmt,values={rule.field:0}))
    before=read_input(path,fmt);assert any(i['rule_code']==rule.code for i in before['incidencias'])
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    after=read_input(path,fmt)
    assert after['incidencias']==[i for i in before['incidencias'] if i['rule_code']!=rule.code]
    expected=deepcopy(before['resumen_por_celda'])
    for summary in expected.values():summary['alertas']-=1
    assert after['resumen_por_celda']==expected
    assert after['resumen_fractura']==before['resumen_fractura']


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_POSITIVE_RULES,ids=lambda r:r.code)
def test_parameter_change_reaches_both_consumers(fmt,rule,tmp_path,monkeypatch):
    path=tmp_path/'positive.xlsx';write_values(path,dict(format=fmt,values={rule.field:1}))
    assert not any(i['rule_code']==rule.code for i in read_input(path,fmt)['incidencias'])
    monkeypatch.setitem(PLT_POSITIVE_RULES_BY_CODE,rule.code,replace(rule,parameters={'min':2}))
    assert any(i['rule_code']==rule.code for i in read_input(path,fmt)['incidencias'])


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_POSITIVE_RULES,ids=lambda r:r.code)
def test_severity_in_diagnostic(fmt,rule,tmp_path,monkeypatch):
    path=tmp_path/'positive.xlsx';write_values(path,dict(format=fmt,values={rule.field:0}))
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity='ADVERTENCIA'))
    diag=read_input(path,fmt)
    assert next(i for i in diag['incidencias'] if i['rule_code']==rule.code)['tipo_incidencia']=='ADVERTENCIA'


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_severity_in_exported_catalog(fmt,tmp_path,monkeypatch):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    rule=PLT_POSITIVE_RULES[0];path=tmp_path/'positive.xlsx'
    write_values(path,dict(format=fmt,values={rule.field:0}))
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity='ADVERTENCIA'))
    diag=read_input(path,fmt)
    report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        category=registry.CATEGORIES_REGISTRY_PLT[rule.category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if category.name in r)
        assert 'ADVERTENCIA' in row
    finally:wb.close()


def test_shared_w_category_requires_consistent_severity(monkeypatch):
    w1=PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_ANCHO_W1_RANGO'];w=PLT_POSITIVE_RULES_BY_CODE['ERR_PLT_ANCHO_W_RANGO']
    assert w.category_code==w1.category_code
    cat=registry.CATEGORIES_REGISTRY_PLT[w.category_code]
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,w1.code,replace(w1,severity='ADVERTENCIA'))
    with pytest.raises(ValueError,match='explicit report policy'):registry.get_plt_category_severity(cat)
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,w.code,replace(w,severity='ADVERTENCIA'))
    assert registry.get_plt_category_severity(cat)=='ADVERTENCIA'


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('w1',[None,'BAD',0])
def test_w_range_retains_prepared_width_gate(fmt,w1,tmp_path):
    path=tmp_path/'positive.xlsx';write_values(path,dict(format=fmt,values={'ancho_w':-1,'ancho_w1':w1}))
    found=any(i['rule_code']=='ERR_PLT_ANCHO_W_RANGO' for i in read_input(path,fmt)['incidencias'])
    assert found==(w1==0)


def test_factory_inactive_and_text_from_minimum():
    r=positive_rule(code='NEW',field='x',category='CAT_NEW',column='X',
                    template='X > {minimum:g}, mayor a {minimum_text}',
                    category_template='Mayor a {minimum_text}',minimum=2)
    validate_definitions([r])
    assert not r.enabled and r.message=='X > 2, mayor a 2' and r.description=='Mayor a 2'
