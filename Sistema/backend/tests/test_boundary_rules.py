"""Required fields and association parity across consumer-specific boundaries."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.definitions.boundary import BOUNDARY_RULES,BOUNDARY_RULES_BY_CODE
from app.validation.evaluators.boundary import excel_required_plan,validate_excel_required,window_required_fields,window_missing_fields,excel_parent_issue
from app.validation.engine import validate_definitions
from app.validation.registry import RULES_REGISTRY,CATEGORIES_REGISTRY,MIGRATED_RULES_BY_CODE,get_rule_severity
from app.validation.service import evaluate_window,catalog_data
BASELINE=json.loads((Path(__file__).parent/'fixtures/boundary_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case',BASELINE['scenarios'],ids=lambda c:c['name'])
def test_complete_xlsx_diagnostic_preserved(case,tmp_path):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    rows=deepcopy(case['rows']);source=tmp_path/'input.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame(rows).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    result=json.loads(output.read_text(encoding='utf-8'));result.pop('ruleset_version',None)
    assert result==case['expected']
    assert rows==case['rows']


@pytest.mark.parametrize('case',BASELINE['windows'],ids=lambda c:c['name'])
def test_complete_window_response_preserved(case):
    row=deepcopy(case['draft']);result=evaluate_window(row);result.pop('ruleset_version',None)
    assert result==case['expected']
    assert row==case['draft']


@pytest.mark.parametrize('rule',BOUNDARY_RULES,ids=lambda r:r.code)
def test_metadata_policy_and_failure_coverage(rule):
    prior=deepcopy(BASELINE['metadata'][rule.code]);severity=prior.pop('severity')
    assert json.loads(json.dumps(vars(RULES_REGISTRY[rule.code])))==prior
    assert get_rule_severity(RULES_REGISTRY[rule.code])==severity
    assert any(i['rule_code']==rule.code for c in BASELINE['scenarios'] for i in c['expected']['incidencias'])
    assert next(r for r in catalog_data()['rules'] if r['id']==rule.code)['parameters']==rule.parameters


def test_policy_exports_groups_categories_and_catalog_order():
    from app.validation.fields import REQUIRED
    assert window_required_fields()==REQUIRED==BASELINE['required']
    p=BOUNDARY_RULES_BY_CODE['ERR_CAMPO_OBLIGATORIO_VACIO'].parameters
    assert p['excel_structural_columns']==BASELINE['structural']
    assert catalog_data()['required_fields']==BASELINE['required']
    assert list(RULES_REGISTRY)==BASELINE['registry_order']
    for code,prior in BASELINE['categories'].items():assert vars(CATEGORIES_REGISTRY[code])==prior


@pytest.mark.parametrize('changes',[
    {'window_fields':{}},{'window_fields':{'header':[],'discontinuities':[],'rmrGsi':False}},
    {'excel_structural_columns':[True]},{'excel_optional_columns':['EXTRA','EXTRA']},
    {'window_vacant_extra_fields':['']},{'excel_negative_columns':'DIP'},
])
def test_invalid_required_policy_rejected(changes):
    r=BOUNDARY_RULES_BY_CODE['ERR_CAMPO_OBLIGATORIO_VACIO']
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**r.parameters,**changes})])


@pytest.mark.parametrize('messages',[{}, {'wrong':'message'},{'window':False},{'window':''}])
def test_invalid_consumer_messages_rejected(messages):
    r=BOUNDARY_RULES_BY_CODE['ERR_CAMPO_OBLIGATORIO_VACIO']
    with pytest.raises(ValueError):validate_definitions([replace(r,consumer_messages=messages)])


def test_single_field_change_reaches_window_and_catalog(monkeypatch):
    code='ERR_CAMPO_OBLIGATORIO_VACIO';r=BOUNDARY_RULES_BY_CODE[code]
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_structure_preview.json').read_text(encoding='utf-8'))
    draft=deepcopy(f['validDraft']);draft['header']['mapeador']=None
    assert any(i['rule_id']==code and i['path']=='header.mapeador' for i in evaluate_window(draft)['issues'])
    policy=deepcopy(r.parameters);policy['window_fields']['header'].remove('mapeador')
    # Removing a field needs no second edit of its vacancy exclusion list.
    policy['window_fields']['discontinuities'].remove('alteracion')
    changed=replace(r,parameters=policy);validate_definitions([changed])
    monkeypatch.setitem(BOUNDARY_RULES_BY_CODE,code,changed)
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,changed)
    assert not any(i['rule_id']==code and i['path']=='header.mapeador' for i in evaluate_window(draft)['issues'])
    catalog=catalog_data()
    assert 'mapeador' not in catalog['required_fields']['header']
    assert next(v for v in catalog['rules'] if v['id']==code)['parameters']['window_fields']==catalog['required_fields']
    assert 'mapeador' not in window_missing_fields(draft['header'],'header')


def test_excel_optional_policy_is_independent_of_window_field_list(monkeypatch):
    code='ERR_CAMPO_OBLIGATORIO_VACIO';r=BOUNDARY_RULES_BY_CODE[code]
    before=deepcopy(window_required_fields());row={'CELDA':'A','EXTRA':None};calls=[]
    register=lambda col,val,code,**kw:calls.append(col)
    validate_excel_required(row,excel_required_plan(row.keys()),True,False,register)
    assert calls==['EXTRA']
    p=deepcopy(r.parameters);p['excel_optional_columns'].append('EXTRA')
    changed=replace(r,parameters=p);validate_definitions([changed])
    monkeypatch.setitem(BOUNDARY_RULES_BY_CODE,code,changed)
    calls.clear();validate_excel_required(row,excel_required_plan(row.keys()),True,False,register)
    assert calls==[] and window_required_fields()==before


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_required_shared_but_association_not_activated_in_window(operation):
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_required_preview.json').read_text(encoding='utf-8'))
    codes={i['rule_id'] for i in evaluate_window(f['draft'],operation=operation)['issues']}
    assert 'ERR_CAMPO_OBLIGATORIO_VACIO' in codes and 'ERR_CELDA_PADRE_MISSING' not in codes


def test_required_severity_and_disable_reach_window(monkeypatch):
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_required_preview.json').read_text(encoding='utf-8'))
    code='ERR_CAMPO_OBLIGATORIO_VACIO'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='ADVERTENCIA'))
    result=evaluate_window(f['draft']);issues=[i for i in result['issues'] if i['rule_id']==code]
    assert issues and all(i['severity']=='ADVERTENCIA' and not i['blocking'] for i in issues)
    assert result['can_save']
    monkeypatch.setattr(RULES_REGISTRY[code],'enabled',False)
    assert not any(i['rule_id']==code for i in evaluate_window(f['draft'])['issues'])


def test_association_report_message_and_severity_metrics(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    source=tmp_path/'missing.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame([{'CELDA':None,'TIPO':'JN'}]).to_excel(source,index=False)
    code='ERR_CELDA_PADRE_MISSING'
    validate_bulk_excel(str(source),str(output));before=json.loads(output.read_text(encoding='utf-8'))
    assert before['incidencias']==[excel_parent_issue(2)]
    assert before['metricas_globales']['total_alertas']==1
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='ADVERTENCIA'))
    validate_bulk_excel(str(source),str(output));after=json.loads(output.read_text(encoding='utf-8'))
    assert after['incidencias'][0]['tipo_incidencia']=='ADVERTENCIA'
    assert after['metricas_globales']['total_alertas']==0
    assert after['metricas_globales']['total_advertencias']==1
    monkeypatch.setattr(RULES_REGISTRY[code],'enabled',False)
    validate_bulk_excel(str(source),str(output));disabled=json.loads(output.read_text(encoding='utf-8'))
    assert disabled['incidencias']==[]
    assert disabled['total_filas_procesadas']==1  # Still skips an unassociated row, as before.


def test_required_severity_reaches_excel_counts(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    source=tmp_path/'required.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame([{'CELDA':'A','TIPO':'-1','EXTRA':None}]).to_excel(source,index=False)
    code='ERR_CAMPO_OBLIGATORIO_VACIO'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='ADVERTENCIA'))
    validate_bulk_excel(str(source),str(output));result=json.loads(output.read_text(encoding='utf-8'))
    issue=next(i for i in result['incidencias'] if i['rule_code']==code)
    assert issue['tipo_incidencia']=='ADVERTENCIA'
    assert result['metricas_globales']['total_vacios']==0
    assert result['metricas_globales']['total_advertencias']>=1


def test_ui_fixtures_match_service():
    folder=Path(__file__).parents[2]/'tests/fixtures'
    f=json.loads((folder/'ssot_required_preview.json').read_text(encoding='utf-8'))
    for draft,result in [('draft','invalid'),('validDraft','valid')]:assert evaluate_window(f[draft])['issues']==f[result]['issues']
    f=json.loads((folder/'ssot_association_catalog.json').read_text(encoding='utf-8'))
    assert {r['id'] for r in f['rules']}=={'ERR_CELDA_PADRE_MISSING'}
    catalog={r['id']:r for r in catalog_data()['rules']}
    for entry in f['rules']:
        current=deepcopy(catalog[entry['id']]);current['message_template']=RULES_REGISTRY[entry['id']].observation_template
        assert json.loads(json.dumps(current))==entry
