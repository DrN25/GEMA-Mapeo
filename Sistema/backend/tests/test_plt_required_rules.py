"""PLT mandatory field policy through both Excel consumers and conditional derivations."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_catalog_rules import write_input,read_input,PLT_CANONICAL_COLUMNS

CODE='ERR_PLT_CAMPO_OBLIGATORIO_VACIO'
COMPACT_FIELDS=dict(celda_mapeo=1,codigo_muestra=2,litologia_1=3,litologia_2=4,litologia_3=5,
    este=6,norte=7,elevacion=8,espesor_d=9,longitud_l=10,ancho_w1=11,ancho_w2=12,ancho_w=13,
    muestra_valida_long=14,muestra_valida_ancho=15,fuerza_p=16,direccion_rotura=17,tipo_fractura=18,
    diametro_equiv=19,f=20,is_mpa=21,is50_mpa=22,ucs_mpa=23,resistencia_isrm=24)


def write_required(path,case,base):
    write_input(path,dict(format=case['format'],direction='Pa',fracture='M'))
    wb=openpyxl.load_workbook(path);ws=wb.active
    for field,value in {**base,**case['values']}.items():
        row,col=(3,list(PLT_CANONICAL_COLUMNS).index(field)+1) if case['format']=='standard' else (6,COMPACT_FIELDS[field])
        ws.cell(row,col).value=value
    wb.save(path);wb.close()


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_required_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_required import PLT_REQUIRED_RULES,PLT_REQUIRED_RULES_BY_CODE,required_rule
from app.validation.plt_required_context import RequiredSubject,COMPACT_FIELD_MAP
from app.validation.engine import validate_definitions
from app.utils.plt_validator import is_blank,sanitize_number


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'required.xlsx';write_required(path,case,BASELINE['base_values'][case['format']])
    assert read_input(path,case['format'])==case['expected'] and case==before


@pytest.mark.parametrize('probe',BASELINE['value_probes'])
def test_legacy_scalar_helpers(probe):
    assert is_blank(probe['value'])==probe['blank']
    assert sanitize_number(probe['value'])==probe['number']


def test_metadata_projection_preserved():
    r=PLT_REQUIRED_RULES[0]
    assert vars(registry.RULES_REGISTRY_PLT[CODE])==BASELINE['metadata']
    assert vars(registry.CATEGORIES_REGISTRY_PLT[r.category_code])==BASELINE['category']
    assert r.enabled and r.severity=='VACIO' and r.scope==('backend',) and r.operations==('excel_review',)



def fields_copy():return deepcopy(PLT_REQUIRED_RULES[0].parameters['fields'])


def read_case(path,case):
    write_required(path,case,BASELINE['base_values'][case['format']])
    return read_input(path,case['format'])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_global_activation_keeps_derivations_and_other_issues(fmt,tmp_path,monkeypatch):
    case=dict(format=fmt,values=dict(diametro_equiv=None,f=None,is_mpa=None,is50_mpa=None,ucs_mpa=None,resistencia_isrm=None))
    path=tmp_path/'required.xlsx';expected=read_case(path,case)
    count=sum(i['rule_code']==CODE for i in expected['incidencias']);assert count
    expected['incidencias']=[i for i in expected['incidencias'] if i['rule_code']!=CODE]
    for summary in expected['resumen_por_celda'].values():summary['vacios']-=count
    r=registry.MIGRATED_RULES_PLT_BY_CODE[CODE]
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,CODE,replace(r,enabled=False))
    assert read_input(path,fmt)==expected


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('severity',['CRITICA','ADVERTENCIA','VACIO'])
def test_severity_and_counters(fmt,severity,tmp_path,monkeypatch):
    case=dict(format=fmt,values={'direccion_rotura':None});path=tmp_path/'required.xlsx';expected=read_case(path,case)
    new='ALERTA' if severity=='CRITICA' else severity
    count=0
    for issue in expected['incidencias']:
        if issue['rule_code']==CODE:issue['tipo_incidencia']=new;count+=1
    assert count==1
    for summary in expected['resumen_por_celda'].values():
        summary['vacios']-=count;summary[{'ALERTA':'alertas','ADVERTENCIA':'advertencias','VACIO':'vacios'}[new]]+=count
    r=registry.MIGRATED_RULES_PLT_BY_CODE[CODE]
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,CODE,replace(r,severity=severity))
    assert read_input(path,fmt)==expected
    assert registry.get_plt_category_severity(registry.CATEGORIES_REGISTRY_PLT[r.category_code])==new


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('disabled_format',['standard','compact'])
def test_field_requirement_can_differ_by_excel_format(fmt,disabled_format,tmp_path,monkeypatch):
    case=dict(format=fmt,values={'direccion_rotura':None});path=tmp_path/'required.xlsx';expected=read_case(path,case)
    fields=fields_copy();fields['direccion_rotura']['required'][disabled_format]=False
    r=replace(PLT_REQUIRED_RULES[0],parameters={'fields':fields});validate_definitions([r])
    monkeypatch.setitem(PLT_REQUIRED_RULES_BY_CODE,CODE,r)
    if fmt==disabled_format:
        expected['incidencias']=[i for i in expected['incidencias'] if i['rule_code']!=CODE]
        for summary in expected['resumen_por_celda'].values():summary['vacios']-=1
    assert read_input(path,fmt)==expected


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_disabling_derived_requirement_does_not_create_formula_errors(fmt,tmp_path,monkeypatch):
    case=dict(format=fmt,values={'f':'BAD'});path=tmp_path/'required.xlsx';expected=read_case(path,case)
    assert sum(i['rule_code']==CODE for i in expected['incidencias'])==1
    fields=fields_copy();fields['f']['required'][fmt]=False
    r=replace(PLT_REQUIRED_RULES[0],parameters={'fields':fields});validate_definitions([r])
    monkeypatch.setitem(PLT_REQUIRED_RULES_BY_CODE,CODE,r)
    expected['incidencias']=[i for i in expected['incidencias'] if i['rule_code']!=CODE]
    for summary in expected['resumen_por_celda'].values():summary['vacios']-=1
    assert read_input(path,fmt)==expected


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_condition_change_reaches_field_outside_legacy_call_gate(fmt,tmp_path,monkeypatch):
    case=dict(format=fmt,values={'diametro_equiv':0,'f':None});path=tmp_path/'required.xlsx';before=read_case(path,case)
    assert not any(i['rule_code']==CODE for i in before['incidencias'])
    fields=fields_copy();fields['f']['when']='always'
    r=replace(PLT_REQUIRED_RULES[0],parameters={'fields':fields});validate_definitions([r])
    monkeypatch.setitem(PLT_REQUIRED_RULES_BY_CODE,CODE,r)
    after=read_input(path,fmt);target=[i for i in after['incidencias'] if i['rule_code']==CODE]
    assert len(target)==1 and target[0]['columna']==('F' if fmt=='standard' else 'Factor F') and 'Factor F' in target[0]['mensaje']
    expected=deepcopy(before);expected['incidencias'].extend(target)
    for summary in expected['resumen_por_celda'].values():summary['vacios']+=1
    assert after==expected


def test_new_optional_supported_field_stays_off_until_explicit_requirement(tmp_path,monkeypatch):
    case=dict(format='standard',values={});path=tmp_path/'required.xlsx';before=read_case(path,case)
    assert not any(i['rule_code']==CODE for i in before['incidencias'])
    fields=fields_copy();fields['observaciones']={'column':'Observaciones','required':{'standard':False},'missing':'blank','when':'always'}
    r=replace(PLT_REQUIRED_RULES[0],parameters={'fields':fields});validate_definitions([r])
    monkeypatch.setitem(PLT_REQUIRED_RULES_BY_CODE,CODE,r)
    assert read_input(path,'standard')==before
    fields=deepcopy(fields);fields['observaciones']['required']['standard']=True
    r=replace(r,parameters={'fields':fields});validate_definitions([r])
    monkeypatch.setitem(PLT_REQUIRED_RULES_BY_CODE,CODE,r)
    issues=[i for i in read_input(path,'standard')['incidencias'] if i['rule_code']==CODE]
    assert len(issues)==1 and issues[0]['columna']=='OBSERVACIONES'


def invalid_plan_cases():
    result=[]
    for key,value in [('required',{'standard':1}),('required',{'unknown':True}),('missing','run_code'),('when','unknown'),('column','')]:
        fields=fields_copy();fields['f'][key]=value;result.append(fields)
    fields=fields_copy();fields['factor_k']['required']['compact']=False;result.append(fields)
    return [None,{},*result]


@pytest.mark.parametrize('fields',invalid_plan_cases())
def test_invalid_field_policy_rejected(fields):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_REQUIRED_RULES[0],parameters={'fields':fields})])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_subject_does_not_mutate_input_or_supplied_facts(fmt):
    base=deepcopy(BASELINE['base_values'][fmt]);before=deepcopy(base)
    raw=base if fmt=='standard' else {alias:base[field] for field,alias in COMPACT_FIELD_MAP.items()}
    subject=RequiredSubject(fmt,raw);subject.facts.update(expected_type='INTRUSIVOS',expected_k=8.29)
    assert subject.effective_de is not None and subject.effective_ucs is not None
    assert base==before and subject.facts==dict(expected_type='INTRUSIVOS',expected_k=8.29)


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_observation_by_high_load_remains_an_independent_rule(fmt,tmp_path):
    case=dict(format=fmt,values={'fuerza_p':65});path=tmp_path/'required.xlsx';diag=read_case(path,case)
    assert any(i['rule_code']=='ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P' for i in diag['incidencias'])
    assert 'observaciones' not in PLT_REQUIRED_RULES[0].parameters['fields']


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_severity_in_exported_required_catalog(fmt,tmp_path,monkeypatch):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    case=dict(format=fmt,values={'direccion_rotura':None});path=tmp_path/'required.xlsx';write_required(path,case,BASELINE['base_values'][fmt])
    r=registry.MIGRATED_RULES_PLT_BY_CODE[CODE]
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,CODE,replace(r,severity='ADVERTENCIA'))
    diag=read_input(path,fmt);report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        cat=registry.CATEGORIES_REGISTRY_PLT[r.category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if cat.name in r)
        assert 'ADVERTENCIA' in row
    finally:wb.close()


def test_new_rule_factory_is_inactive():
    r=required_rule();validate_definitions([r]);assert not r.enabled


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_early_field_condition_receives_resolved_catalog_facts(fmt,tmp_path,monkeypatch):
    field='campania' if fmt=='standard' else 'codigo_muestra'
    values={field:None,'ucs_mpa':None}
    if fmt=='standard':values['factor_k']=None
    case=dict(format=fmt,values=values);path=tmp_path/'required.xlsx';before=read_case(path,case)
    fields=fields_copy();fields[field]['when']='ucs_ready'
    r=replace(PLT_REQUIRED_RULES[0],parameters={'fields':fields});validate_definitions([r])
    monkeypatch.setitem(PLT_REQUIRED_RULES_BY_CODE,CODE,r)
    assert read_input(path,fmt)==before
