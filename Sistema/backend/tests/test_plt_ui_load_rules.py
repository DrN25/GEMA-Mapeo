"""Interface load parity and explicit per-operation severity with shared Excel limits."""
from pathlib import Path
from copy import deepcopy
from dataclasses import replace
import json
import pytest
from app.validation.plt_load_preview import evaluate_plt_load
from app.validation.definitions.plt_load import PLT_LOAD_RULES_BY_CODE,PLT_LOAD_UI,load_rule,LOAD_DECLARATIONS
from app.validation.contracts import ConsumerRule,severity_for
from app.validation.engine import validate_definitions

BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_ui_load_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case',BASELINE['cases'])
def test_previous_interface_output(case):
    before=deepcopy(case);result=evaluate_plt_load(case['projected'])
    assert result['issues']==case['expected'] and case==before
    assert result['coverage'][:len(BASELINE['metadata'])]==[r['id'] for r in BASELINE['metadata']]
    assert result['row_count']==len(case['rows']) and 'can_save' not in result


@pytest.mark.parametrize('code',list(PLT_LOAD_UI))
@pytest.mark.parametrize('operation',['plt_preview','plt_save'])
def test_activation_scope_and_operation_do_not_emit_new_alerts(code,operation,monkeypatch):
    old=PLT_LOAD_RULES_BY_CODE[code];value=57 if old.parameters['mode']=='precaution' else 65
    row={'fuerza_p':{'value':value,'display':str(value)},'observation_blank':True}
    assert next(i for i in evaluate_plt_load([row],operation=operation)['issues'] if i['ruleId']==PLT_LOAD_UI[code]['id'])['type']==severity_for(old,operation)
    for change in [{'enabled':False},{'scope':('backend',)},{'operations':('excel_review',),'consumer_severities':{}}]:
        changed=replace(old,**change);validate_definitions([changed]);monkeypatch.setitem(PLT_LOAD_RULES_BY_CODE,code,changed)
        assert not any(i['ruleId']==PLT_LOAD_UI[code]['id'] for i in evaluate_plt_load([row],operation=operation)['issues'])


@pytest.mark.parametrize('code',list(PLT_LOAD_UI))
@pytest.mark.parametrize('fmt',['standard','compact'])
def test_shared_limits_reach_actual_excel_and_interface(code,fmt,tmp_path,monkeypatch):
    from test_plt_load_rules import write_load,read_input
    from app.core.rules_plt import MIGRATED_RULES_PLT_BY_CODE
    old=PLT_LOAD_RULES_BY_CODE[code]
    value=56 if old.parameters['mode']=='precaution' else 61
    path=tmp_path/'load.xlsx';write_load(path,dict(format=fmt,load=value,observation='' if old.parameters['mode']=='observation' else 'present'))
    assert any(i['rule_code']==code for i in read_input(path,fmt)['incidencias'])
    assert any(i['ruleId']==PLT_LOAD_UI[code]['id'] for i in evaluate_plt_load([{'fuerza_p':{'value':value,'display':str(value)},'observation_blank':True}])['issues'])
    parameters={**old.parameters,'warning_min':57,'verification_min':62}
    changed=replace(old,parameters=parameters);validate_definitions([changed])
    monkeypatch.setitem(PLT_LOAD_RULES_BY_CODE,code,changed);monkeypatch.setitem(MIGRATED_RULES_PLT_BY_CODE,code,changed)
    assert not any(i['rule_code']==code for i in read_input(path,fmt)['incidencias'])
    assert not any(i['ruleId']==PLT_LOAD_UI[code]['id'] for i in evaluate_plt_load([{'fuerza_p':{'value':value,'display':str(value)},'observation_blank':True}])['issues'])


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_declared_severity_changes_only_its_operation_and_exports(fmt,tmp_path,monkeypatch):
    import openpyxl
    from test_plt_load_rules import write_load,read_input
    from app.core.rules_plt import MIGRATED_RULES_PLT_BY_CODE,CATEGORIES_REGISTRY_PLT,get_plt_category_severity
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    code='ERR_PLT_CARGA_P_VERIFICACION';old=PLT_LOAD_RULES_BY_CODE[code]
    assert severity_for(old,'excel_review')=='CRITICA'
    changed=replace(old,consumer_severities={'plt_preview':'CRITICA','plt_save':'ADVERTENCIA','excel_review':'VACIO'})
    validate_definitions([changed]);monkeypatch.setitem(PLT_LOAD_RULES_BY_CODE,code,changed);monkeypatch.setitem(MIGRATED_RULES_PLT_BY_CODE,code,changed)
    row={'fuerza_p':{'value':65,'display':'65'}}
    assert evaluate_plt_load([row])['issues'][0]['type']=='CRITICA'
    assert evaluate_plt_load([row],operation='plt_save')['issues'][0]['type']=='ADVERTENCIA'
    path=tmp_path/'input.xlsx';write_load(path,dict(format=fmt,load=65,observation='present'));diag=read_input(path,fmt)
    assert next(i for i in diag['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='VACIO'
    cat=CATEGORIES_REGISTRY_PLT[old.category_code];assert get_plt_category_severity(cat)=='VACIO'
    report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias']);output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if cat.name in r)
        assert 'VACIO' in row
    finally:wb.close()


@pytest.mark.parametrize('overrides',[None,[],{'unknown':'CRITICA'},{'window_save':'ADVERTENCIA'},
    {'plt_preview':'UNKNOWN'},{'plt_preview':True}])
def test_invalid_consumer_severity_rejected(overrides):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_LOAD_RULES_BY_CODE['ERR_PLT_CARGA_P_VERIFICACION'],consumer_severities=overrides)])


def test_overrides_cannot_silently_apply_to_unintegrated_rule_kinds():
    from app.validation.definitions.plt_positive import PLT_POSITIVE_RULES
    rule=PLT_POSITIVE_RULES[0]
    unsupported=ConsumerRule(**vars(rule),consumer_severities={'plt_preview':'ADVERTENCIA'})
    with pytest.raises(ValueError):validate_definitions([unsupported])


def test_observation_consumer_is_explicit_and_factory_inactive():
    code='ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P'
    assert code in PLT_LOAD_UI and PLT_LOAD_RULES_BY_CODE[code].scope==('backend','frontend')
    assert PLT_LOAD_RULES_BY_CODE[code].severity=='VACIO'
    rule=load_rule(*LOAD_DECLARATIONS[0][:7]);assert not rule.enabled
    with pytest.raises(ValueError):evaluate_plt_load([],operation='window_save')


def test_browser_load_fixture_matches_current_engine():
    fixture=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_plt_catalog_preview.json').read_text(encoding='utf-8'))
    for name in ('load_valid','load_high','load_precaution'):
        assert evaluate_plt_load(fixture[name+'_rows'])==fixture[name]
