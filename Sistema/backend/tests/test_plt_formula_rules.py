"""PLT De/F/Is/Is50 migration through both existing Excel consumers."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_geometry_rules import read_geometry
from test_plt_positive_rules import write_values,FIELDS as POSITIVE_FIELDS
from test_plt_catalog_rules import PLT_CANONICAL_COLUMNS

FIELDS={**POSITIVE_FIELDS,'diametro_equiv':('',19),'f':('',20),'is_mpa':('',21),'is50_mpa':('',22)}
CODES=['ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE','ERR_PLT_FACTOR_F_INCONGRUENTE',
       'ERR_PLT_IS_INCONGRUENTE','ERR_PLT_IS50_INCONGRUENTE']


def write_formulas(path,case):
    write_values(path,dict(format=case['format'],values={}))
    wb=openpyxl.load_workbook(path);ws=wb.active
    for field,value in case['values'].items():
        row,col=(3,list(PLT_CANONICAL_COLUMNS).index(field)+1) if case['format']=='standard' else (6,FIELDS[field][1])
        ws.cell(row,col).value=value
    wb.save(path);wb.close()


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_formulas_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_formulas import PLT_FORMULA_RULES,PLT_FORMULA_RULES_BY_CODE,formula_rule
from app.validation.evaluators.plt_formulas import calculate_formula,plt_formula_invalid
from app.validation.engine import validate_definitions


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'formulas.xlsx';write_formulas(path,case)
    assert read_geometry(path,case)==case['expected']
    assert case==before


@pytest.mark.parametrize('rule',PLT_FORMULA_RULES,ids=lambda r:r.code)
def test_metadata_and_failure_coverage(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    assert rule.enabled and rule.scope==('backend',) and rule.operations==('excel_review',)
    for fmt in ['standard','compact']:
        assert any(i['rule_code']==rule.code for c in BASELINE['cases'] if c['format']==fmt for i in c['expected']['incidencias'])


@pytest.mark.parametrize('parameters',[
    {'calculation':'unknown','decimals':4}, {'calculation':[],'decimals':4},
    {'calculation':'is','decimals':True}, {'calculation':'is','decimals':-1},
    {'calculation':'is','decimals':1.5}, {'calculation':'is','decimals':13},
    {'calculation':'diameter','decimals':4,'tolerance':-1},
    {'calculation':'diameter','decimals':4,'tolerance':float('inf')},
    {'calculation':'diameter','decimals':4,'tolerance':True},
    {'calculation':'factor','decimals':4,'exponent':.45,'reference_cm':0,'de_display_decimals':1},
    {'calculation':'factor','decimals':4,'exponent':True,'reference_cm':5,'de_display_decimals':1},
    {'calculation':'is','decimals':4,'tolerance':.1},
])
def test_invalid_configuration(parameters):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_FORMULA_RULES[0],parameters=parameters)])


def failing_case(fmt,rule):
    values={**BASELINE['base'],rule.field:BASELINE['base'][rule.field]+1}
    return dict(format=fmt,values=values)


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_FORMULA_RULES,ids=lambda r:r.code)
def test_activation_preserves_downstream_checks(fmt,rule,tmp_path,monkeypatch):
    path=tmp_path/'formulas.xlsx';case=failing_case(fmt,rule);write_formulas(path,case)
    before=read_geometry(path,case);assert any(i['rule_code']==rule.code for i in before['incidencias'])
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    after=read_geometry(path,case)
    assert after['incidencias']==[i for i in before['incidencias'] if i['rule_code']!=rule.code]
    expected=deepcopy(before['resumen_por_celda'])
    for summary in expected.values():summary['alertas']-=1
    assert after['resumen_por_celda']==expected


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_FORMULA_RULES,ids=lambda r:r.code)
def test_severity_policy(fmt,rule,tmp_path,monkeypatch):
    case=failing_case(fmt,rule);path=tmp_path/'formulas.xlsx';write_formulas(path,case)
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity='ADVERTENCIA'))
    diag=read_geometry(path,case)
    assert next(i for i in diag['incidencias'] if i['rule_code']==rule.code)['tipo_incidencia']=='ADVERTENCIA'
    assert registry.get_plt_category_severity(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])=='ADVERTENCIA'


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_diameter_tolerance_is_independent_of_report_tolerance(fmt,tmp_path,monkeypatch):
    rule=PLT_FORMULA_RULES[0]
    case=dict(format=fmt,values={**BASELINE['base'],'diametro_equiv':BASELINE['base']['diametro_equiv']+.01},tolerance=1)
    path=tmp_path/'formulas.xlsx';write_formulas(path,case)
    assert any(i['rule_code']==rule.code for i in read_geometry(path,case)['incidencias'])
    monkeypatch.setitem(PLT_FORMULA_RULES_BY_CODE,rule.code,replace(rule,parameters={**rule.parameters,'tolerance':.02}))
    assert not any(i['rule_code']==rule.code for i in read_geometry(path,case)['incidencias'])


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('parameter,value',[('exponent',1),('reference_cm',10)])
def test_factor_parameter_reaches_consumer(fmt,parameter,value,tmp_path,monkeypatch):
    rule=PLT_FORMULA_RULES[1];case=dict(format=fmt,values=BASELINE['base'],tolerance=.001)
    path=tmp_path/'formulas.xlsx';write_formulas(path,case)
    assert not any(i['rule_code']==rule.code for i in read_geometry(path,case)['incidencias'])
    monkeypatch.setitem(PLT_FORMULA_RULES_BY_CODE,rule.code,replace(rule,parameters={**rule.parameters,parameter:value}))
    assert any(i['rule_code']==rule.code for i in read_geometry(path,case)['incidencias'])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_is50_precision_reaches_consumer(fmt,tmp_path,monkeypatch):
    rule=PLT_FORMULA_RULES[3];case=dict(format=fmt,values=BASELINE['base'],tolerance=.001)
    path=tmp_path/'formulas.xlsx';write_formulas(path,case)
    assert not any(i['rule_code']==rule.code for i in read_geometry(path,case)['incidencias'])
    monkeypatch.setitem(PLT_FORMULA_RULES_BY_CODE,rule.code,replace(rule,parameters={**rule.parameters,'decimals':0}))
    assert any(i['rule_code']==rule.code for i in read_geometry(path,case)['incidencias'])


def test_comparison_precision_and_numerical_formulas():
    import math
    raw=math.sqrt(60/math.pi);de=calculate_formula(CODES[0],w=5,d=3)
    assert de.comparison==raw and de.display==round(raw,4) and de.comparison!=de.display
    assert not plt_formula_invalid(CODES[0],actual=raw+.004999,expected=raw)
    assert plt_formula_invalid(CODES[0],actual=raw+.005001,expected=raw)
    factor=calculate_formula(CODES[1],de=de.display)
    strength=calculate_formula(CODES[2],p=10,de=de.display)
    normalized=calculate_formula(CODES[3],is_value=strength.display,f=factor.display)
    assert factor.comparison==factor.display==round(math.pow(de.display/5,.45),4)
    assert strength.comparison==strength.display==round(10000/math.pow(de.display*10,2),4)
    assert normalized.comparison==normalized.display==round(strength.display*factor.display,4)


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_severity_in_exported_formula_catalog(fmt,tmp_path,monkeypatch):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    rule=PLT_FORMULA_RULES[1];case=failing_case(fmt,rule);path=tmp_path/'formulas.xlsx';write_formulas(path,case)
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity='ADVERTENCIA'))
    diag=read_geometry(path,case);report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        cat=registry.CATEGORIES_REGISTRY_PLT[rule.category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if cat.name in r)
        assert 'ADVERTENCIA' in row
    finally:wb.close()


def test_factory_inactive_and_text_from_parameters():
    r=PLT_FORMULA_RULES[1]
    new=formula_rule(code='NEW',field='f',category='CAT_NEW',columns=('F',),calculation='factor',
        template='((De*10)/{reference_mm:g})^{exponent:g}',category_template='Exponent {exponent:g}',
        parameters={**r.parameters,'reference_cm':10,'exponent':1})
    validate_definitions([new])
    assert not new.enabled and new.message=='((De*10)/100)^1' and new.description=='Exponent 1'
