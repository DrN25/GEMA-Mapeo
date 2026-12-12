"""Previous interface identity, explicit Excel/UI comparisons and shared allowed letters."""
from pathlib import Path
from dataclasses import replace
from copy import deepcopy
import json
import pytest
from app.validation.plt_identity_preview import evaluate_plt_identity
from app.validation.definitions.plt_identity import PLT_IDENTITY_RULES_BY_CODE,PLT_IDENTITY_UI
from app.validation.contracts import severity_for,EvaluationContext
from app.validation.engine import evaluate,validate_definitions

BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_ui_identity_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case',BASELINE['cases'])
def test_previous_interface_output(case):
    before=deepcopy(case);result=evaluate_plt_identity(case['projected'])
    assert result['issues']==case['expected'] and case==before
    assert result['coverage']==[r['id'] for r in BASELINE['metadata']]
    assert result['row_count']==len(case['rows']) and 'can_save' not in result


@pytest.mark.parametrize('code',list(PLT_IDENTITY_UI))
@pytest.mark.parametrize('operation',['plt_preview','plt_save'])
def test_explicit_severity_and_activation(code,operation,monkeypatch):
    old=PLT_IDENTITY_RULES_BY_CODE[code];row={'cell':'CELL','sample':'E','code':'BAD'}
    assert next(i for i in evaluate_plt_identity([row],operation=operation)['issues'] if i['ruleId']==PLT_IDENTITY_UI[code]['id'])['type']=='CRITICA'
    for change in [{'enabled':False},{'scope':('backend',)}]:
        monkeypatch.setitem(PLT_IDENTITY_RULES_BY_CODE,code,replace(old,**change))
        assert not any(i['ruleId']==PLT_IDENTITY_UI[code]['id'] for i in evaluate_plt_identity([row],operation=operation)['issues'])
    changed=replace(old,consumer_severities={operation:'ADVERTENCIA'});validate_definitions([changed]);monkeypatch.setitem(PLT_IDENTITY_RULES_BY_CODE,code,changed)
    assert next(i for i in evaluate_plt_identity([row],operation=operation)['issues'] if i['ruleId']==PLT_IDENTITY_UI[code]['id'])['type']=='ADVERTENCIA'


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_one_allowed_list_reaches_real_excel_and_interface(fmt,tmp_path,monkeypatch):
    from test_plt_identity_rules import write_identity,read_input
    from app.core.rules_plt import MIGRATED_RULES_PLT_BY_CODE
    code='ERR_PLT_MUESTRA_LETRA_INVALIDA';old=PLT_IDENTITY_RULES_BY_CODE[code]
    path=tmp_path/'identity.xlsx';write_identity(path,dict(format=fmt,cell='CELL',sample='E',code='CELLE'))
    assert any(i['rule_code']==code for i in read_input(path,fmt)['incidencias'])
    assert any(i['ruleId']=='PLT_MUESTRA_INVALIDA' for i in evaluate_plt_identity([{'cell':'CELL','sample':'E','code':'CELLE'}])['issues'])
    changed=replace(old,parameters={'allowed':['A','B','C','D','E']});validate_definitions([changed])
    monkeypatch.setitem(PLT_IDENTITY_RULES_BY_CODE,code,changed);monkeypatch.setitem(MIGRATED_RULES_PLT_BY_CODE,code,changed)
    assert not any(i['rule_code']==code for i in read_input(path,fmt)['incidencias'])
    assert evaluate_plt_identity([{'cell':'CELL','sample':'E','code':'CELLE'}])['issues']==[]
    issue=evaluate_plt_identity([{'sample':'F'}])['issues'][0];assert '5 opciones' in issue['message'] and 'D o E' in issue['message']


@pytest.mark.parametrize('actual',['CELL-A','CELL_A','CELL A'])
def test_comparators_are_declared_and_preserve_strict_ui(actual,monkeypatch):
    code='ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE';old=PLT_IDENTITY_RULES_BY_CODE[code]
    row={'cell':'CELL','sample':'A','code':actual}
    assert evaluate_plt_identity([row])['issues']
    assert not evaluate(old,EvaluationContext({'cell':'CELL','sample':'A','actual':actual},{}))
    params={'comparison_by_operation':{**old.parameters['comparison_by_operation'],'plt_preview':'compatible'}}
    changed=replace(old,parameters=params);validate_definitions([changed]);monkeypatch.setitem(PLT_IDENTITY_RULES_BY_CODE,code,changed)
    assert evaluate_plt_identity([row])['issues']==[]
    assert evaluate_plt_identity([row],operation='plt_save')['issues']


@pytest.mark.parametrize('comparisons',[None,{}, {'excel_review':'strict'}, {'excel_review':'compatible','plt_preview':'eval','plt_save':'strict'}])
def test_invalid_comparison_config_rejected(comparisons):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_IDENTITY_RULES_BY_CODE['ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE'],parameters={'comparison_by_operation':comparisons})])


def test_empty_boundaries_and_unmapped_operations_are_explicit():
    assert evaluate_plt_identity([{}])['issues']==[]
    with pytest.raises(ValueError):evaluate_plt_identity([],operation='window_save')
    code=PLT_IDENTITY_RULES_BY_CODE['ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE']
    with pytest.raises(ValueError):evaluate(code,EvaluationContext({'cell':'CELL','sample':'A','actual':'CELLA','operation':'unknown'},{}))


def test_identity_browser_fixtures_match_current_engine():
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_plt_catalog_preview.json').read_text(encoding='utf-8'))
    for name in ('identity_invalid','identity_valid','identity_bad_code'):
        assert evaluate_plt_identity(f[name+'_rows'])==f[name]


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_explicit_excel_comparator_reaches_xlsx_without_changing_ui(fmt,tmp_path,monkeypatch):
    from test_plt_identity_rules import write_identity,read_input
    from app.core.rules_plt import MIGRATED_RULES_PLT_BY_CODE
    code='ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE';old=PLT_IDENTITY_RULES_BY_CODE[code]
    path=tmp_path/'identity.xlsx';write_identity(path,dict(format=fmt,cell='CELL',sample='A',code='CELL-A'))
    assert not any(i['rule_code']==code for i in read_input(path,fmt)['incidencias'])
    changed=replace(old,parameters={'comparison_by_operation':{**old.parameters['comparison_by_operation'],'excel_review':'strict'}})
    validate_definitions([changed]);monkeypatch.setitem(PLT_IDENTITY_RULES_BY_CODE,code,changed);monkeypatch.setitem(MIGRATED_RULES_PLT_BY_CODE,code,changed)
    assert any(i['rule_code']==code for i in read_input(path,fmt)['incidencias'])
    assert evaluate_plt_identity([{'cell':'CELL','sample':'A','code':'CELL-A'}])['issues']
