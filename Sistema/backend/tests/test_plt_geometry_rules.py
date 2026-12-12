"""PLT relational geometry through both existing Excel formats."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_positive_rules import write_values,FIELDS as POSITIVE_FIELDS
from test_plt_catalog_rules import PLT_CANONICAL_COLUMNS
from app.utils.plt_validator import validate_plt_standard_34,validate_plt_compact_field

FIELDS={**POSITIVE_FIELDS,'muestra_valida_long':('',14),'muestra_valida_ancho':('',15)}
CODES=['ERR_PLT_ANCHO_W_INCONGRUENTE','ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE',
       'ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE','WRN_PLT_GEOMETRIA_FUERA_NORMA']


def write_geometry(path,case):
    write_values(path,dict(format=case['format'],values={}))
    wb=openpyxl.load_workbook(path);ws=wb.active
    for field,value in case['values'].items():
        row,col=(3,list(PLT_CANONICAL_COLUMNS).index(field)+1) if case['format']=='standard' else (6,FIELDS[field][1])
        ws.cell(row,col).value=value
    wb.save(path);wb.close()


def read_geometry(path,case):
    validator=validate_plt_standard_34 if case['format']=='standard' else validate_plt_compact_field
    return validator(str(path),**({'tolerance':case['tolerance']} if 'tolerance' in case else {}))


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_geometry_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_geometry import PLT_GEOMETRY_RULES,PLT_GEOMETRY_RULES_BY_CODE,geometry_rule,PLT_REVIEW_TOLERANCE
from app.validation.evaluators.plt_geometry import mean_width,length_flag,width_flag,geometry_failures
from app.validation.engine import validate_definitions


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'geometry.xlsx';write_geometry(path,case)
    assert read_geometry(path,case)==case['expected']
    assert case==before


@pytest.mark.parametrize('rule',PLT_GEOMETRY_RULES,ids=lambda r:r.code)
def test_metadata_and_failure_coverage(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    assert rule.enabled and rule.scope==('backend',) and rule.operations==('excel_review',)
    for fmt in ['standard','compact']:
        assert any(i['rule_code']==rule.code for c in BASELINE['cases'] if c['format']==fmt for i in c['expected']['incidencias'])


@pytest.mark.parametrize('fraction',[0,1,-.3,True,float('inf'),'0.3'])
def test_invalid_fraction(fraction):
    r=PLT_GEOMETRY_RULES_BY_CODE[CODES[2]]
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**r.parameters,'width_fraction':fraction})])


@pytest.mark.parametrize('precision',[-1,True,1.5,13])
def test_invalid_precision(precision):
    r=PLT_GEOMETRY_RULES_BY_CODE[CODES[0]]
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={'mean_decimals':precision})])


def failing_values(code):
    if code==CODES[0]:return {'ancho_w':6}
    if code==CODES[1]:return {'muestra_valida_long':'NO'}
    if code==CODES[2]:return {'muestra_valida_ancho':'NO'}
    return {'espesor_d':1,'muestra_valida_ancho':'NO'}


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_GEOMETRY_RULES,ids=lambda r:r.code)
def test_activation_preserves_derived_values_and_other_issues(fmt,rule,tmp_path,monkeypatch):
    path=tmp_path/'geometry.xlsx';case=dict(format=fmt,values=failing_values(rule.code));write_geometry(path,case)
    before=read_geometry(path,case);assert any(i['rule_code']==rule.code for i in before['incidencias'])
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    after=read_geometry(path,case)
    assert after['incidencias']==[i for i in before['incidencias'] if i['rule_code']!=rule.code]
    expected=deepcopy(before['resumen_por_celda'])
    key='advertencias' if rule.severity=='ADVERTENCIA' else 'alertas'
    for summary in expected.values():summary[key]-=1
    assert after['resumen_por_celda']==expected and after['resumen_fractura']==before['resumen_fractura']


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_GEOMETRY_RULES,ids=lambda r:r.code)
def test_severity_policy(fmt,rule,tmp_path,monkeypatch):
    case=dict(format=fmt,values=failing_values(rule.code));path=tmp_path/'geometry.xlsx';write_geometry(path,case)
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity='VACIO'))
    diag=read_geometry(path,case)
    assert next(i for i in diag['incidencias'] if i['rule_code']==rule.code)['tipo_incidencia']=='VACIO'
    assert registry.get_plt_category_severity(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])=='VACIO'


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_fraction_policy_changes_flags_warning_and_message(fmt,tmp_path,monkeypatch):
    case=dict(format=fmt,values={'espesor_d':2});path=tmp_path/'geometry.xlsx';write_geometry(path,case)
    before=read_geometry(path,case);assert not any(i['rule_code'] in CODES[2:] for i in before['incidencias'])
    for code in CODES[2:]:
        r=PLT_GEOMETRY_RULES_BY_CODE[code]
        monkeypatch.setitem(PLT_GEOMETRY_RULES_BY_CODE,code,replace(r,parameters={**r.parameters,'width_fraction':.5}))
    after=read_geometry(path,case)
    flag=next(i for i in after['incidencias'] if i['rule_code']==CODES[2])
    assert '2.5' in str(flag)
    warning=next(i for i in after['incidencias'] if i['rule_code']==CODES[3])
    assert '0.5*W=2.5' in str(warning)


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_mean_precision_is_shared(fmt,tmp_path,monkeypatch):
    case=dict(format=fmt,values={'ancho_w1':5.3,'ancho_w':5});path=tmp_path/'geometry.xlsx';write_geometry(path,case)
    assert any(i['rule_code']==CODES[0] for i in read_geometry(path,case)['incidencias'])
    r=PLT_GEOMETRY_RULES_BY_CODE[CODES[0]]
    monkeypatch.setitem(PLT_GEOMETRY_RULES_BY_CODE,r.code,replace(r,parameters={'mean_decimals':0}))
    assert not any(i['rule_code']==CODES[0] for i in read_geometry(path,case)['incidencias'])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_report_tolerance_override_is_preserved(fmt,tmp_path):
    case=dict(format=fmt,values={'ancho_w':5.15});path=tmp_path/'geometry.xlsx';write_geometry(path,case)
    assert any(i['rule_code']==CODES[0] for i in read_geometry(path,case)['incidencias'])
    case['tolerance']=.2
    assert not any(i['rule_code']==CODES[0] for i in read_geometry(path,case)['incidencias'])


def test_legacy_boundaries_and_warning_fallback():
    assert length_flag(3,3)=='SI'
    assert width_flag(1.5,5)=='NO' and width_flag(1.5001,5)=='SI' and width_flag(5,5)=='NO'
    assert len(geometry_failures(None,None,None,'NO','NO'))==2
    assert geometry_failures(None,None,None,'SI','SI')==[]
    # Backend still evaluates non-positive prepared dimensions; positivity is another rule.
    assert geometry_failures(0,0,0,'SI','SI')


def test_factory_inactive_and_fraction_text_projected():
    r=geometry_rule(code='NEW',field='x',category='CAT_NEW',columns=('X',),kind='plt_width_flag',
                    template='{fraction:g}W < D < W', category_template='Ratio {fraction:g}',
                    parameters={'width_fraction':.4,'limit_decimals':2})
    validate_definitions([r])
    assert not r.enabled and r.message=='0.4W < D < W' and r.description=='Ratio 0.4'


def test_report_defaults_project_single_tolerance():
    from inspect import signature
    from app.utils.plt_validator import validate_plt_excel
    for fn in [validate_plt_standard_34,validate_plt_compact_field,validate_plt_excel]:
        assert signature(fn).parameters['tolerance'].default==PLT_REVIEW_TOLERANCE
