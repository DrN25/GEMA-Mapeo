"""PLT sample letters and code compatibility through both Excel adapters."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_catalog_rules import write_input,read_input,PLT_CANONICAL_COLUMNS

CODES=['ERR_PLT_MUESTRA_LETRA_INVALIDA','ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE']


def write_identity(path,case):
    write_input(path,dict(format=case['format'],direction='Pa',fracture='M'))
    wb=openpyxl.load_workbook(path);ws=wb.active
    if case['format']=='standard':
        keys=list(PLT_CANONICAL_COLUMNS)
        for field,key in [('celda_mapeo','cell'),('muestra','sample'),('codigo_muestra','code')]:
            ws.cell(3,keys.index(field)+1).value=case[key]
    else:
        rows=case.get('rows',[case])
        template=[c.value for c in ws[6]]
        for offset,row in enumerate(rows):
            if offset:ws.append(template)
            ws.cell(6+offset,1).value=row['cell'];ws.cell(6+offset,2).value=row['code']
    wb.save(path);wb.close()


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_identity_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_identity import PLT_IDENTITY_RULES,PLT_IDENTITY_RULES_BY_CODE,identity_rule
from app.validation.engine import validate_definitions
from app.utils.plt_validator import extract_cell_and_sample,are_sample_codes_compatible,normalize_sample_code


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'identity.xlsx';write_identity(path,case)
    assert read_input(path,case['format'])==case['expected']
    assert case==before


@pytest.mark.parametrize('probe',BASELINE['probes'])
def test_existing_helper_contracts(probe):
    assert extract_cell_and_sample(probe['code'],probe['cell'])==tuple(probe['extracted'])
    assert are_sample_codes_compatible(probe['code'],probe['cell'],probe['sample'])==probe['compatible']
    assert normalize_sample_code(probe['cell'],probe['sample'])==probe['canonical']


@pytest.mark.parametrize('rule',PLT_IDENTITY_RULES,ids=lambda r:r.code)
def test_metadata_and_consumers(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    assert rule.enabled and rule.scope==('backend','frontend') and rule.operations==('excel_review','plt_preview','plt_save')
    assert {c['format'] for c in BASELINE['cases'] for i in c['expected']['incidencias'] if i['rule_code']==rule.code}=={'standard','compact'}


@pytest.mark.parametrize('allowed',[[],None,['A','A'],['a'],['AB'],[True]])
def test_invalid_letter_policy(allowed):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_IDENTITY_RULES[0],parameters={'allowed':allowed})])


def failing_case(code,fmt):
    return dict(format=fmt,cell='CELL',sample='E' if code==CODES[0] else 'A',code='CELLE' if code==CODES[0] else 'OTHER-A')


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_IDENTITY_RULES,ids=lambda r:r.code)
def test_activation_preserves_parsing_grouping_and_other_issues(fmt,rule,tmp_path,monkeypatch):
    case=failing_case(rule.code,fmt);path=tmp_path/'identity.xlsx';write_identity(path,case)
    before=read_input(path,fmt);assert any(i['rule_code']==rule.code for i in before['incidencias'])
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    after=read_input(path,fmt)
    assert after['incidencias']==[i for i in before['incidencias'] if i['rule_code']!=rule.code]
    expected=deepcopy(before['resumen_por_celda'])
    key='advertencias' if rule.severity=='ADVERTENCIA' else 'alertas'
    for summary in expected.values():summary[key]-=1
    assert after['resumen_por_celda']==expected


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_IDENTITY_RULES,ids=lambda r:r.code)
def test_severity_policy(fmt,rule,tmp_path,monkeypatch):
    case=failing_case(rule.code,fmt);path=tmp_path/'identity.xlsx';write_identity(path,case)
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity='VACIO'))
    diag=read_input(path,fmt)
    assert next(i for i in diag['incidencias'] if i['rule_code']==rule.code)['tipo_incidencia']=='VACIO'
    assert registry.get_plt_category_severity(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])=='VACIO'


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_allowed_letters_reach_both_consumers(fmt,tmp_path,monkeypatch):
    case=failing_case(CODES[0],fmt);path=tmp_path/'identity.xlsx';write_identity(path,case)
    assert any(i['rule_code']==CODES[0] for i in read_input(path,fmt)['incidencias'])
    r=PLT_IDENTITY_RULES[0];changed=replace(r,parameters={'allowed':['A','B','C','D','E']});validate_definitions([changed])
    monkeypatch.setitem(PLT_IDENTITY_RULES_BY_CODE,r.code,changed)
    assert not any(i['rule_code']==CODES[0] for i in read_input(path,fmt)['incidencias'])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_missing_sample_preserves_distinct_consumer_policy(fmt,tmp_path):
    case=dict(format=fmt,cell='CELL',sample=None,code=None);path=tmp_path/'identity.xlsx';write_identity(path,case)
    codes={i['rule_code'] for i in read_input(path,fmt)['incidencias']}
    assert (CODES[0] in codes)==(fmt=='compact')
    assert 'ERR_PLT_CAMPO_OBLIGATORIO_VACIO' in codes


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_severity_in_exported_identity_catalog(fmt,tmp_path,monkeypatch):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    r=PLT_IDENTITY_RULES[0];case=failing_case(r.code,fmt);path=tmp_path/'identity.xlsx';write_identity(path,case)
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,r.code,replace(r,severity='CRITICA'))
    diag=read_input(path,fmt);report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        category=registry.CATEGORIES_REGISTRY_PLT[r.category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if category.name in r)
        assert 'ALERTA' in row
    finally:wb.close()


def test_unused_warning_descriptor_not_claimed_migrated():
    code='WRN_PLT_MUESTRA_LETRA_INVALIDA'
    assert vars(registry.RULES_REGISTRY_PLT[code])==BASELINE['unused']
    assert code not in registry.MIGRATED_RULES_PLT_BY_CODE
    assert not any(i['rule_code']==code for c in BASELINE['cases'] for i in c['expected']['incidencias'])


def test_factory_inactive_and_allowed_text_projected():
    r=identity_rule(code='NEW',field='sample',category='CAT_NEW',columns=('Sample',),kind='plt_sample_letter',
                    template='Allowed: {allowed_text}',category_template='{allowed_text}',parameters={'allowed':['A','E']})
    validate_definitions([r])
    assert not r.enabled and r.message=='Allowed: A o E' and r.description=='A o E'
