"""PLT K/UCS/ISRM through standard and compact Excel, preserving their distinct K sources."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_formula_rules import write_formulas
from test_plt_catalog_rules import PLT_CANONICAL_COLUMNS
from app.utils.plt_validator import validate_plt_standard_34,validate_plt_compact_field

FIELDS={'factor_k':None,'ucs_mpa':23,'resistencia_isrm':24,'litologia_1':3,'litologia_2':4,'litologia_3':5}
CODES=['ERR_PLT_FACTOR_K_RANGO','ERR_PLT_FACTOR_K_INCORRECTO','ERR_PLT_UCS_INCONGRUENTE','ERR_PLT_RESISTENCIA_ISRM_CATALOGO']


def write_strength(path,case):
    write_formulas(path,dict(format=case['format'],values={}))
    wb=openpyxl.load_workbook(path);ws=wb.active
    for field,value in case['values'].items():
        col=list(PLT_CANONICAL_COLUMNS).index(field)+1 if case['format']=='standard' else FIELDS.get(field,{'diametro_equiv':19,'f':20,'is_mpa':21,'is50_mpa':22}.get(field))
        if col is None:raise ValueError('No compact field for '+field)
        ws.cell(3 if case['format']=='standard' else 6,col).value=value
    wb.save(path);wb.close()


def read_strength(path,case):
    fn=validate_plt_standard_34 if case['format']=='standard' else validate_plt_compact_field
    return fn(str(path),project=case.get('project','ferrobamba'),**({'tolerance':case['tolerance']} if 'tolerance' in case else {}))


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_strength_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_strength import PLT_STRENGTH_RULES,PLT_STRENGTH_RULES_BY_CODE,strength_rule
from app.validation.evaluators.plt_strength import calculate_ucs,expected_isrm
from app.validation.engine import validate_definitions
from app.utils.plt_validator import get_expected_isrm,ISRM_TABLE_PLT


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'strength.xlsx';write_strength(path,case)
    assert read_strength(path,case)==case['expected']
    assert case==before


@pytest.mark.parametrize('probe',BASELINE['classification'])
def test_previous_classification(probe):
    assert get_expected_isrm(probe['value'])==probe['expected']


@pytest.mark.parametrize('rule',PLT_STRENGTH_RULES,ids=lambda r:r.code)
def test_metadata_and_consumers(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    assert rule.enabled and rule.operations==('excel_review',) and rule.scope==('backend',)
    formats={c['format'] for c in BASELINE['cases'] for i in c['expected']['incidencias'] if i['rule_code']==rule.code}
    assert formats==({'standard'} if rule.code in CODES[:2] else {'standard','compact'})


def base_case(fmt='standard',project='ferrobamba'):
    base=BASELINE['bases'][project]
    return dict(format=fmt,project=project,values={**base['values'],**({'factor_k':base['k']} if fmt=='standard' else {})})


def failing_case(rule,fmt):
    case=base_case(fmt)
    if rule.code==CODES[0]:case['values']['factor_k']=31
    elif rule.code==CODES[1]:case['values']['factor_k']+=.5
    elif rule.code==CODES[2]:case['values']['ucs_mpa']+=5
    else:case['values']['resistencia_isrm']='BAD'
    return case


CONSUMERS=[(r,fmt) for r in PLT_STRENGTH_RULES for fmt in (['standard'] if r.code in CODES[:2] else ['standard','compact'])]


@pytest.mark.parametrize('rule,fmt',CONSUMERS,ids=[r.code+'-'+fmt for r,fmt in CONSUMERS])
def test_activation_preserves_other_checks(rule,fmt,tmp_path,monkeypatch):
    case=failing_case(rule,fmt);path=tmp_path/'strength.xlsx';write_strength(path,case)
    before=read_strength(path,case);assert any(i['rule_code']==rule.code for i in before['incidencias'])
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    after=read_strength(path,case)
    assert after['incidencias']==[i for i in before['incidencias'] if i['rule_code']!=rule.code]
    expected=deepcopy(before['resumen_por_celda'])
    key='advertencias' if rule.severity=='ADVERTENCIA' else 'alertas'
    for summary in expected.values():summary[key]-=1
    assert after['resumen_por_celda']==expected


@pytest.mark.parametrize('rule,fmt',CONSUMERS,ids=[r.code+'-'+fmt for r,fmt in CONSUMERS])
def test_severity_policy(rule,fmt,tmp_path,monkeypatch):
    case=failing_case(rule,fmt);path=tmp_path/'strength.xlsx';write_strength(path,case)
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity='VACIO'))
    diag=read_strength(path,case)
    assert next(i for i in diag['incidencias'] if i['rule_code']==rule.code)['tipo_incidencia']=='VACIO'
    assert registry.get_plt_category_severity(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])=='VACIO'


@pytest.mark.parametrize('project',['ferrobamba','chalco'])
@pytest.mark.parametrize('fmt',['standard','compact'])
def test_ucs_preserves_consumer_k_source(project,fmt,tmp_path):
    case=base_case(fmt,project);is50=case['values']['is50_mpa']
    case['values']['ucs_mpa']=round(is50*20,3)
    if fmt=='standard':case['values']['factor_k']=20
    path=tmp_path/'strength.xlsx';write_strength(path,case)
    found=any(i['rule_code']==CODES[2] for i in read_strength(path,case)['incidencias'])
    assert found==(fmt=='compact')


def test_k_range_parameter_and_match_gate(tmp_path,monkeypatch):
    r=PLT_STRENGTH_RULES[0];case=base_case();case['values']['factor_k']=31
    path=tmp_path/'strength.xlsx';write_strength(path,case)
    before=read_strength(path,case)
    assert any(i['rule_code']==CODES[0] for i in before['incidencias'])
    assert not any(i['rule_code']==CODES[1] for i in before['incidencias'])
    monkeypatch.setitem(PLT_STRENGTH_RULES_BY_CODE,r.code,replace(r,parameters={'min':5,'max':40}))
    after=read_strength(path,case)
    assert not any(i['rule_code']==CODES[0] for i in after['incidencias'])
    assert any(i['rule_code']==CODES[1] for i in after['incidencias'])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_band_parameter_reaches_classifier_and_consumer(fmt,tmp_path,monkeypatch):
    r=PLT_STRENGTH_RULES[3];case=base_case(fmt);case['values'].update(ucs_mpa=1.5,resistencia_isrm='R0')
    path=tmp_path/'strength.xlsx';write_strength(path,case)
    assert any(i['rule_code']==CODES[3] for i in read_strength(path,case)['incidencias'])
    bands=deepcopy(r.parameters['bands']);bands[0]['max_ucs']=2;bands[1]['min_ucs']=2
    changed=replace(r,parameters={**r.parameters,'bands':bands});validate_definitions([changed])
    monkeypatch.setitem(PLT_STRENGTH_RULES_BY_CODE,r.code,changed)
    assert get_expected_isrm(1.5)=='R0'
    assert not any(i['rule_code']==CODES[3] for i in read_strength(path,case)['incidencias'])


def invalid_bands():
    original=BASELINE['isrm_table'];result=[[],None]
    for index,key,value in [(0,'max_ucs',2),(1,'indice','R0'),(-1,'max_ucs',1000),(0,'min_ucs',True),(0,'denominacion',None)]:
        bands=deepcopy(original);bands[index][key]=value;result.append(bands)
    return result


@pytest.mark.parametrize('bands',invalid_bands())
def test_invalid_band_configuration(bands):
    r=PLT_STRENGTH_RULES[3]
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**r.parameters,'bands':bands})])


@pytest.mark.parametrize('parameters',[{'min':True,'max':30},{'min':30,'max':5},{'min':5,'max':float('inf')}])
def test_invalid_k_range(parameters):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_STRENGTH_RULES[0],parameters=parameters)])


@pytest.mark.parametrize('precision',[True,-1,1.5,13])
def test_invalid_ucs_precision(precision):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_STRENGTH_RULES[2],parameters={'decimals':precision})])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_ucs_precision_reaches_consumer(fmt,tmp_path,monkeypatch):
    r=PLT_STRENGTH_RULES[2];case=base_case(fmt);case['tolerance']=.0001
    path=tmp_path/'strength.xlsx';write_strength(path,case)
    assert not any(i['rule_code']==CODES[2] for i in read_strength(path,case)['incidencias'])
    monkeypatch.setitem(PLT_STRENGTH_RULES_BY_CODE,r.code,replace(r,parameters={'decimals':0}))
    assert any(i['rule_code']==CODES[2] for i in read_strength(path,case)['incidencias'])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_severity_in_exported_strength_catalog(fmt,tmp_path,monkeypatch):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    rule=PLT_STRENGTH_RULES[3];case=failing_case(rule,fmt);path=tmp_path/'strength.xlsx';write_strength(path,case)
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity='ADVERTENCIA'))
    diag=read_strength(path,case);report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        cat=registry.CATEGORIES_REGISTRY_PLT[rule.category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if cat.name in r)
        assert 'ADVERTENCIA' in row
    finally:wb.close()


def test_legacy_table_facade_and_terminal_fallback():
    assert ISRM_TABLE_PLT==BASELINE['isrm_table']
    assert ISRM_TABLE_PLT is PLT_STRENGTH_RULES[3].parameters['bands']
    assert expected_isrm(float('inf'))=='R6' and expected_isrm(float('nan')) is None
    assert expected_isrm(.2499) is None


def test_factory_inactive_and_k_text_projected():
    r=strength_rule(code='NEW',field='k',category='CAT_NEW',columns=('K',),kind='plt_k_range',
                    template='K [{min:g}, {max:g}]',category_template='Range [{min:g}, {max:g}]',parameters={'min':6,'max':20})
    validate_definitions([r])
    assert not r.enabled and r.message=='K [6, 20]' and r.description=='Range [6, 20]'
