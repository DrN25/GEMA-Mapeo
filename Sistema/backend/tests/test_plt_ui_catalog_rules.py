"""Previous interface outputs, shared policy and explicit partial validation transport."""
import json
from pathlib import Path
from copy import deepcopy
from dataclasses import replace
import pytest
from app.validation.plt_preview import evaluate_plt_catalogs,plt_catalog_data
from app.validation.definitions.plt_catalogs import PLT_CATALOG_RULES_BY_CODE,PLT_CATALOG_UI
from app.validation.evaluators.plt_catalogs import plt_catalog_invalid
from app.utils.plt_validator import _norm_str
from app.validation.engine import validate_definitions

BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_ui_catalog_before_ssot.json').read_text(encoding='utf-8'))


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_previous_interface_diagnostics(case):
    before=deepcopy(case)
    result=evaluate_plt_catalogs(case['rows'])
    assert result['issues']==case['expected'] and case==before
    assert result['coverage']==[r['id'] for r in BASELINE['metadata']]
    assert result['status']=='complete' and result['row_count']==len(case['rows'])
    assert 'can_save' not in result  # This is deliberately NOT a complete PLT validator.


def test_public_metadata_and_shared_rule_identity():
    data=plt_catalog_data()
    assert [{k:r[k] for k in ('id','severity','description')} for r in data['rules']]==BASELINE['metadata']
    for r in data['rules']:
        source=PLT_CATALOG_RULES_BY_CODE[r['source_id']]
        assert r['parameters']['allowed']==source.parameters['allowed'] and source.enabled
        assert r['operations']==['excel_review','plt_preview','plt_save']


@pytest.mark.parametrize('code',list(PLT_CATALOG_UI))
def test_one_parameter_controls_both_evaluators(code,monkeypatch):
    old=PLT_CATALOG_RULES_BY_CODE[code]
    changed=replace(old,parameters={'allowed':old.parameters['allowed']+['NEW']})
    validate_definitions([changed]);monkeypatch.setitem(PLT_CATALOG_RULES_BY_CODE,code,changed)
    assert not plt_catalog_invalid(code,_norm_str('NEW'))
    assert evaluate_plt_catalogs([{old.field:'NEW'}])['issues']==[]
    assert 'NEW' in plt_catalog_data()['rules'][list(PLT_CATALOG_UI).index(code)]['parameters']['allowed']
    issues=evaluate_plt_catalogs([{old.field:'BAD'}])['issues']
    assert 'NEW' in issues[0]['message']


@pytest.mark.parametrize('code',list(PLT_CATALOG_UI))
@pytest.mark.parametrize('change',[{'enabled':False},{'scope':('backend',)},{'operations':('excel_review',)}])
def test_explicit_coverage_even_when_not_applied(code,change,monkeypatch):
    old=PLT_CATALOG_RULES_BY_CODE[code]
    monkeypatch.setitem(PLT_CATALOG_RULES_BY_CODE,code,replace(old,**change))
    result=evaluate_plt_catalogs([{old.field:'BAD'}])
    assert result['issues']==[] and PLT_CATALOG_UI[code]['id'] in result['coverage']


@pytest.mark.parametrize('code',list(PLT_CATALOG_UI))
@pytest.mark.parametrize('operation',['plt_preview','plt_save'])
def test_shared_severity_in_preview_and_save(code,operation,monkeypatch):
    old=PLT_CATALOG_RULES_BY_CODE[code]
    monkeypatch.setitem(PLT_CATALOG_RULES_BY_CODE,code,replace(old,severity='ADVERTENCIA'))
    assert evaluate_plt_catalogs([{old.field:'BAD'}],operation=operation)['issues'][0]['type']=='ADVERTENCIA'


def test_boundaries_keep_their_accent_and_sentinel_semantics():
    code='ERR_PLT_DIRECCION_ROTURA_CATALOGO'
    assert not plt_catalog_invalid(code,_norm_str('P\u00e1'))
    assert evaluate_plt_catalogs([{'direccion_rotura':'P\u00e1'}])['issues']
    assert evaluate_plt_catalogs([{'direccion_rotura':'-1'}])['issues']
    with pytest.raises(ValueError):evaluate_plt_catalogs([],operation='window_save')


@pytest.mark.parametrize('code',list(PLT_CATALOG_UI))
@pytest.mark.parametrize('fmt',['standard','compact'])
def test_one_definition_controls_actual_excel_and_interface(code,fmt,tmp_path,monkeypatch):
    from test_plt_catalog_rules import write_input,read_input
    from app.core.rules_plt import MIGRATED_RULES_PLT_BY_CODE
    old=PLT_CATALOG_RULES_BY_CODE[code]
    values={'direction':'Pa','fracture':'M'}
    values['direction' if old.field=='direccion_rotura' else 'fracture']='NEW'
    path=tmp_path/'input.xlsx';write_input(path,{'format':fmt,**values})
    before=read_input(path,fmt)
    assert any(i['rule_code']==code for i in before['incidencias'])
    assert evaluate_plt_catalogs([{old.field:'NEW'}])['issues']
    changed=replace(old,parameters={'allowed':old.parameters['allowed']+['NEW']})
    validate_definitions([changed])
    monkeypatch.setitem(PLT_CATALOG_RULES_BY_CODE,code,changed)
    monkeypatch.setitem(MIGRATED_RULES_PLT_BY_CODE,code,changed)
    assert not any(i['rule_code']==code for i in read_input(path,fmt)['incidencias'])
    assert evaluate_plt_catalogs([{old.field:'NEW'}])['issues']==[]


def test_browser_fixture_matches_current_python_evaluation():
    fixture=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_plt_catalog_preview.json').read_text(encoding='utf-8'))
    assert plt_catalog_data()==fixture['catalog']
    assert evaluate_plt_catalogs(fixture['rows'])==fixture['invalid']
    valid=[dict(row,direccion_rotura='Pa',tipo_fractura='M') for row in fixture['rows']]
    assert evaluate_plt_catalogs(valid)==fixture['valid']


@pytest.mark.parametrize('token,invalid',[('\ufeffM\ufeff',False),('\u0085M\u0085',True),('\u001cM',True)])
def test_interface_whitespace_is_not_python_default_strip(token,invalid):
    assert bool(evaluate_plt_catalogs([{'tipo_fractura':token}])['issues'])==invalid
