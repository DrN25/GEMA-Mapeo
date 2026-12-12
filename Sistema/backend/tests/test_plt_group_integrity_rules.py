"""PLT rounded coordinate duplicates and group formula anomalies."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_group_rules import write_groups
from test_plt_catalog_rules import read_input,PLT_CANONICAL_COLUMNS

CODES=['ERR_PLT_COORD_DUPLICADAS_EN_CELDA','ERR_PLT_CELDA_ANOMALA']
EXTRA_COLUMNS={'este':6,'norte':7,'elevacion':8,'f':20,'diametro_equiv':19,'direccion_rotura':17}


def write_integrity(path,case):
    base=deepcopy(case)
    for row in base['rows']:row['values']={k:v for k,v in row.get('values',{}).items() if k not in EXTRA_COLUMNS}
    write_groups(path,base)
    wb=openpyxl.load_workbook(path);ws=wb.active
    start=3 if case['format']=='standard' else 6
    for index,row in enumerate(case['rows']):
        for field,value in row.get('values',{}).items():
            if field not in EXTRA_COLUMNS:continue
            col=list(PLT_CANONICAL_COLUMNS).index(field)+1 if case['format']=='standard' else EXTRA_COLUMNS[field]
            ws.cell(start+index,col).value=value
    wb.save(path);wb.close()


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_group_integrity_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_group_integrity import PLT_GROUP_INTEGRITY_RULES,PLT_GROUP_INTEGRITY_RULES_BY_CODE,integrity_rule
from app.validation.engine import validate_definitions
from app.utils.plt_validator import is_formula_error


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'integrity.xlsx';write_integrity(path,case)
    assert read_input(path,case['format'])==case['expected']
    assert case==before


@pytest.mark.parametrize('probe',BASELINE['formula_probes'])
def test_existing_formula_helper(probe):
    assert is_formula_error(probe['value'])==probe['expected']


@pytest.mark.parametrize('rule',PLT_GROUP_INTEGRITY_RULES,ids=lambda r:r.code)
def test_metadata_and_consumers(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    ui=rule.code=='ERR_PLT_COORD_DUPLICADAS_EN_CELDA'
    assert rule.enabled and rule.scope==(('backend','frontend') if ui else ('backend',))
    assert rule.operations==(('excel_review','plt_preview','plt_save') if ui else ('excel_review',))
    assert {c['format'] for c in BASELINE['cases'] for i in c['expected']['incidencias'] if i['rule_code']==rule.code}=={'standard','compact'}


@pytest.mark.parametrize('precision',[True,-1,1.5,13])
def test_invalid_coordinate_precision(precision):
    r=PLT_GROUP_INTEGRITY_RULES[0]
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**r.parameters,'elevation_decimals':precision})])


@pytest.mark.parametrize('markers',[[],None,['#ERR','#ERR'],['#ref!'],[True]])
def test_invalid_markers(markers):
    r=PLT_GROUP_INTEGRITY_RULES[1]
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**r.parameters,'markers':markers})])


@pytest.mark.parametrize('fields',[{},None,{'x':None},{'':'x'}])
def test_invalid_field_mapping(fields):
    r=PLT_GROUP_INTEGRITY_RULES[1]
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**r.parameters,'fields':fields})])


def failing_case(code,fmt):
    rows=[dict(sample=m) for m in ('AB' if code==CODES[0] else 'BACD')]
    if code==CODES[0]:
        for row in rows:row['values']={'este':791000,'norte':8420000,'elevacion':4000}
    else:rows[0]['values']={'fuerza_p':'#REF!'}
    return dict(format=fmt,rows=rows)


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_GROUP_INTEGRITY_RULES,ids=lambda r:r.code)
def test_activation_preserves_classification_and_other_issues(fmt,rule,tmp_path,monkeypatch):
    case=failing_case(rule.code,fmt);path=tmp_path/'integrity.xlsx';write_integrity(path,case)
    before=read_input(path,fmt);target=[i for i in before['incidencias'] if i['rule_code']==rule.code];assert target
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    expected=deepcopy(before);expected['incidencias']=[i for i in expected['incidencias'] if i['rule_code']!=rule.code]
    for summary in expected['resumen_por_celda'].values():summary['alertas']-=len(target)
    assert read_input(path,fmt)==expected


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_GROUP_INTEGRITY_RULES,ids=lambda r:r.code)
@pytest.mark.parametrize('severity',['CRITICA','ADVERTENCIA','VACIO'])
def test_severity_and_counters(fmt,rule,severity,tmp_path,monkeypatch):
    case=failing_case(rule.code,fmt);path=tmp_path/'integrity.xlsx';write_integrity(path,case)
    expected=read_input(path,fmt);new='ALERTA' if severity=='CRITICA' else severity
    count=0
    for issue in expected['incidencias']:
        if issue['rule_code']==rule.code:issue['tipo_incidencia']=new;count+=1
    assert count
    for summary in expected['resumen_por_celda'].values():
        summary['alertas']-=count;summary[{'ALERTA':'alertas','ADVERTENCIA':'advertencias','VACIO':'vacios'}[new]]+=count
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity=severity))
    assert read_input(path,fmt)==expected
    assert registry.get_plt_category_severity(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==new


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_precision_changes_duplicate_key_in_both_consumers(fmt,tmp_path,monkeypatch):
    case=dict(format=fmt,rows=[dict(sample='A',values={'este':791000,'norte':8420000,'elevacion':1.125}),dict(sample='B',values={'este':791000,'norte':8420000,'elevacion':1.12})])
    path=tmp_path/'integrity.xlsx';write_integrity(path,case)
    assert any(i['rule_code']==CODES[0] for i in read_input(path,fmt)['incidencias'])
    r=PLT_GROUP_INTEGRITY_RULES[0]
    monkeypatch.setitem(PLT_GROUP_INTEGRITY_RULES_BY_CODE,r.code,replace(r,parameters={**r.parameters,'elevation_decimals':3}))
    assert not any(i['rule_code']==CODES[0] for i in read_input(path,fmt)['incidencias'])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_marker_parameter_reaches_group_detection(fmt,tmp_path,monkeypatch):
    case=failing_case(CODES[1],fmt);case['rows'][0]['values']['fuerza_p']='CUSTOM'
    path=tmp_path/'integrity.xlsx';write_integrity(path,case)
    assert not any(i['rule_code']==CODES[1] for i in read_input(path,fmt)['incidencias'])
    r=PLT_GROUP_INTEGRITY_RULES[1]
    monkeypatch.setitem(PLT_GROUP_INTEGRITY_RULES_BY_CODE,r.code,replace(r,parameters={**r.parameters,'markers':[*r.parameters['markers'],'CUSTOM']}))
    issues=read_input(path,fmt)['incidencias']
    assert sum(i['rule_code']==CODES[1] for i in issues)==len(case['rows'])
    assert not any(i['rule_code']=='WRN_PLT_SECUENCIA_DESORDEN' for i in issues)


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_field_mapping_reaches_existing_column_in_both_consumers(fmt,tmp_path,monkeypatch):
    case=failing_case(CODES[1],fmt);case['rows'][0]['values']={'direccion_rotura':'#REF!'}
    path=tmp_path/'integrity.xlsx';write_integrity(path,case)
    assert not any(i['rule_code']==CODES[1] for i in read_input(path,fmt)['incidencias'])
    r=PLT_GROUP_INTEGRITY_RULES[1]
    monkeypatch.setitem(PLT_GROUP_INTEGRITY_RULES_BY_CODE,r.code,replace(r,parameters={**r.parameters,'fields':{'direccion_rotura':'dir'}}))
    assert sum(i['rule_code']==CODES[1] for i in read_input(path,fmt)['incidencias'])==len(case['rows'])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_disabled_formula_emission_keeps_anomalous_state_and_priority(fmt,tmp_path,monkeypatch):
    case=failing_case(CODES[1],fmt);path=tmp_path/'integrity.xlsx';write_integrity(path,case)
    r=PLT_GROUP_INTEGRITY_RULES[1]
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,r.code,replace(r,enabled=False))
    diag=read_input(path,fmt)
    assert not any(i['rule_code'] in [CODES[1],'WRN_PLT_SECUENCIA_DESORDEN'] for i in diag['incidencias'])
    assert all('#ERR' in s['estado_secuencia'] for s in diag['resumen_por_celda'].values())


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_severity_in_exported_integrity_catalog(fmt,tmp_path,monkeypatch):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    r=PLT_GROUP_INTEGRITY_RULES[0];case=failing_case(r.code,fmt);path=tmp_path/'integrity.xlsx';write_integrity(path,case)
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,r.code,replace(r,severity='ADVERTENCIA'))
    diag=read_input(path,fmt);report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        cat=registry.CATEGORIES_REGISTRY_PLT[r.category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if cat.name in r)
        assert 'ADVERTENCIA' in row
    finally:wb.close()


def test_formula_catalog_and_emission_templates_are_both_declared():
    r=PLT_GROUP_INTEGRITY_RULES[1]
    assert r.message==BASELINE['metadata'][r.code]['message_template']
    assert r.message!=r.observation_template
    sample=next(i for c in BASELINE['cases'] for i in c['expected']['incidencias'] if i['rule_code']==r.code)
    assert r.observation_template.format(celda=sample['celda_mapeo'])==sample['mensaje']


def test_new_integrity_rule_is_disabled():
    r=integrity_rule(code='NEW',category='CAT_NEW',columns=('X',),kind='plt_group_coordinate_duplicate',
                     template='X',category_template='X',parameters={'east_decimals':4,'north_decimals':4,'elevation_decimals':2})
    validate_definitions([r]);assert not r.enabled
