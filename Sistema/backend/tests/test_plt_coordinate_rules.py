"""Coordinate range PLT migration through both Excel formats."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_catalog_rules import write_input,read_input,PLT_CANONICAL_COLUMNS

FIELDS={'este':('ERR_PLT_ESTE_RANGO',6,100000,9999999),
        'norte':('ERR_PLT_NORTE_RANGO',7,1000000,99999999),
        'elevacion':('ERR_PLT_ELEVACION_RANGO',8,0,6000)}


def write_coordinates(path,case):
    write_input(path,dict(format=case['format'],direction='Pa',fracture='M'))
    wb=openpyxl.load_workbook(path);ws=wb.active
    for field,value in case['values'].items():
        row,column=(3,list(PLT_CANONICAL_COLUMNS).index(field)+1) if case['format']=='standard' else (6,FIELDS[field][1])
        ws.cell(row,column).value=value
    wb.save(path);wb.close()


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_coordinates_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_coordinates import PLT_COORDINATE_RULES,PLT_COORDINATE_RULES_BY_CODE,coordinate_rule
from app.validation.engine import evaluate,validate_definitions
from app.validation.contracts import EvaluationContext


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'coordinates.xlsx';write_coordinates(path,case)
    assert read_input(path,case['format'])==case['expected']
    assert case==before


@pytest.mark.parametrize('rule',PLT_COORDINATE_RULES,ids=lambda r:r.code)
def test_metadata_and_failure_coverage(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    assert rule.enabled and rule.scope==('backend',) and rule.operations==('excel_review',)
    for fmt in ['standard','compact']:
        assert any(i['rule_code']==rule.code for c in BASELINE['cases'] if c['format']==fmt for i in c['expected']['incidencias'])


@pytest.mark.parametrize('parameters',[{'min':True,'max':2},{'min':1,'max':float('inf')},
    {'min':2,'max':1},{'min':float('nan'),'max':2},{'min':'1','max':2},{'min':1},{'min':1,'max':2,'extra':0}])
def test_invalid_configuration(parameters):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_COORDINATE_RULES[0],parameters=parameters)])


@pytest.mark.parametrize('rule',PLT_COORDINATE_RULES,ids=lambda r:r.code)
def test_closed_bounds_and_invalid_number(rule):
    lo,hi=rule.parameters['min'],rule.parameters['max']
    for value,expected in [(None,True),(lo,False),(hi,False),(lo-0.001,True),(hi+0.001,True),(float('inf'),True),(float('nan'),True)]:
        assert evaluate(rule,EvaluationContext({rule.field:value},{}))==expected


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_COORDINATE_RULES,ids=lambda r:r.code)
def test_activation_preserves_other_incidents(fmt,rule,tmp_path,monkeypatch):
    case=dict(format=fmt,values={'este':'BAD','norte':1,'elevacion':6001})
    path=tmp_path/'coordinates.xlsx';write_coordinates(path,case);before=read_input(path,fmt)
    assert any(i['rule_code']==rule.code for i in before['incidencias'])
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    after=read_input(path,fmt)
    assert after['incidencias']==[i for i in before['incidencias'] if i['rule_code']!=rule.code]
    expected_summary=deepcopy(before['resumen_por_celda'])
    for summary in expected_summary.values():summary['alertas']-=1
    assert after['resumen_por_celda']==expected_summary


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_COORDINATE_RULES,ids=lambda r:r.code)
def test_parameter_change_reaches_consumer(fmt,rule,tmp_path,monkeypatch):
    value=rule.parameters['max']+1;path=tmp_path/'coordinates.xlsx'
    write_coordinates(path,dict(format=fmt,values={rule.field:value}))
    assert any(i['rule_code']==rule.code for i in read_input(path,fmt)['incidencias'])
    monkeypatch.setitem(PLT_COORDINATE_RULES_BY_CODE,rule.code,replace(rule,parameters={**rule.parameters,'max':value}))
    assert not any(i['rule_code']==rule.code for i in read_input(path,fmt)['incidencias'])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_severity_in_diagnostic_and_exported_catalog(fmt,tmp_path,monkeypatch):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    rule=PLT_COORDINATE_RULES[2];path=tmp_path/'coordinates.xlsx'
    write_coordinates(path,dict(format=fmt,values={'elevacion':6001}))
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity='ADVERTENCIA'))
    diag=read_input(path,fmt)
    assert next(i for i in diag['incidencias'] if i['rule_code']==rule.code)['tipo_incidencia']=='ADVERTENCIA'
    report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        category=registry.CATEGORIES_REGISTRY_PLT[rule.category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if category.name in r)
        assert 'ADVERTENCIA' in row
    finally:wb.close()


def test_factory_inactive_and_range_text_generated():
    r=coordinate_rule(code='NEW',field='elevacion',category='CAT_NEW',column='Z',label='Z',
                      minimum=1,maximum=2,category_description='Legacy',show_range=True)
    validate_definitions([r])
    assert not r.enabled and '(1 a 2 msnm)' in r.message and '6000' not in r.message
