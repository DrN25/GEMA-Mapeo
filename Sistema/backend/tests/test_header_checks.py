"""Header scalar migration parity; no real DB or application startup."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.definitions.header_checks import HEADER_CHECK_RULES, HEADER_CHECK_RULES_BY_CODE
from app.validation.evaluators.header_checks import prepare
from app.validation.engine import evaluate, validate_definitions
from app.validation.predicates import validate_geotechnical_header,validate_geomechanical_properties
from app.validation.registry import RULES_REGISTRY,CATEGORIES_REGISTRY,MIGRATED_RULES_BY_CODE,get_rule_severity
from app.validation.service import evaluate_window,catalog_data
BASELINE=json.loads((Path(__file__).parent/'fixtures/header_checks_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case',BASELINE['scenarios'])
def test_prior_complete_callbacks_and_messages(case):
    row=deepcopy(case['row']);calls=[]
    register=lambda col,val,code,**kw:calls.append([col,val,code,kw])
    validate_geotechnical_header(row,register);validate_geomechanical_properties(row,register)
    assert calls==case['expected']
    formatted=[]
    for col,val,code,kw in calls:
        r=RULES_REGISTRY[code]
        formatted.append([code,r.format_message(True,**kw),r.format_message(False,**kw),r.recommendation_template.format(**kw) if r.recommendation_template else ''])
    assert formatted==case['formatted']
    assert row==case['row']


@pytest.mark.parametrize('rule',HEADER_CHECK_RULES,ids=lambda r:r.code)
def test_metadata_and_failure_coverage(rule):
    prior=deepcopy(BASELINE['metadata'][rule.code]);severity=prior.pop('severity')
    assert json.loads(json.dumps(vars(RULES_REGISTRY[rule.code])))==prior
    assert get_rule_severity(RULES_REGISTRY[rule.code])==severity
    assert any(c[2]==rule.code for case in BASELINE['scenarios'] for c in case['expected'])
    entry=next(r for r in catalog_data()['rules'] if r['id']==rule.code)
    assert entry['parameters']==rule.parameters


def test_categories_and_catalog_order_unchanged():
    assert list(RULES_REGISTRY)==BASELINE['registry_order']
    for code,prior in BASELINE['categories'].items():assert vars(CATEGORIES_REGISTRY[code])==prior


@pytest.mark.parametrize('changes',[
    {'min':91},{'max':True},{'decimals':True},{'decimals':-1},{'decimals':2.5},
    {'allow_negative':1},{'min':float('nan')},{'extra':0},
])
def test_invalid_range_policy_rejected(changes):
    rule=HEADER_CHECK_RULES_BY_CODE['ERR_DIP_TALUD_RANGO']
    with pytest.raises(ValueError):validate_definitions([replace(rule,parameters={**rule.parameters,**changes})])


@pytest.mark.parametrize('limit',[None,True,'0',float('inf'),float('nan')])
def test_invalid_rmr_limit_rejected(limit):
    rule=HEADER_CHECK_RULES_BY_CODE['ERR_RMR_76_CERO']
    with pytest.raises(ValueError):validate_definitions([replace(rule,parameters={**rule.parameters,'limit':limit})])


def test_rounding_sentinel_and_changed_policy():
    dip=HEADER_CHECK_RULES_BY_CODE['ERR_DIP_TALUD_RANGO']
    assert not evaluate(dip,prepare(dip,{'DIP_TALUD':90.004}))
    assert evaluate(dip,prepare(dip,{'DIP_TALUD':90.006}))
    strict=replace(dip,parameters={**dip.parameters,'decimals':None})
    validate_definitions([strict]);assert evaluate(strict,prepare(strict,{'DIP_TALUD':90.004}))
    narrow=replace(dip,parameters={**dip.parameters,'max':89})
    assert evaluate(narrow,prepare(narrow,{'DIP_TALUD':90}))
    assert prepare(dip,{'DIP_TALUD':-1}).row['DIP_TALUD']==-1
    rmr=HEADER_CHECK_RULES_BY_CODE['ERR_RMR_76_CERO']
    assert not evaluate(rmr,prepare(rmr,{rmr.field:-1}))
    assert evaluate(rmr,prepare(rmr,{rmr.field:-2}))
    assert not evaluate(rmr,prepare(rmr,{rmr.field:.0001}))
    changed=replace(rmr,parameters={**rmr.parameters,'limit':1})
    validate_definitions([changed]);assert evaluate(changed,prepare(changed,{rmr.field:.0001}))


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_window_consumes_dip_but_not_reported_rmr(operation):
    result=evaluate_window({'header':{'dip_talud':91},'joints':[]},operation=operation)
    codes={i['rule_id'] for i in result['issues']}
    assert 'ERR_DIP_TALUD_RANGO' in codes
    assert not {'ERR_RMR_76_CERO','ERR_RMR_89_CERO'}&codes


def test_consumer_severity_and_disable_policy(monkeypatch):
    code='ERR_DIP_TALUD_RANGO'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='ADVERTENCIA'))
    result=evaluate_window({'header':{'dip_talud':91},'joints':[]})
    assert next(i for i in result['issues'] if i['rule_id']==code)['severity']=='ADVERTENCIA'
    monkeypatch.setattr(RULES_REGISTRY[code],'enabled',False)
    assert not any(i['rule_id']==code for i in evaluate_window({'header':{'dip_talud':91},'joints':[]})['issues'])


def test_actual_excel_supplies_reported_rmr_and_uses_policy(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    source=tmp_path/'header.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame([{'CELDA':'TEST-HEADER','DIP_TALUD':91,"RMR  '76":0,"RMR '89":-2}]).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    codes={i['rule_code']:i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias']}
    assert set(HEADER_CHECK_RULES_BY_CODE)<=set(codes)
    code='ERR_RMR_76_CERO';assert codes[code]['tipo_incidencia']=='ALERTA'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='ADVERTENCIA'))
    validate_bulk_excel(str(source),str(output))
    assert next(i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ADVERTENCIA'


def test_ui_fixtures_match_service():
    folder=Path(__file__).parents[2]/'tests/fixtures'
    fixture=json.loads((folder/'ssot_header_checks_preview.json').read_text(encoding='utf-8'))
    for draft,result in [('draft','invalid'),('validDraft','valid')]:
        assert evaluate_window(fixture[draft])['issues']==fixture[result]['issues']
    fixture=json.loads((folder/'ssot_rmr_catalog.json').read_text(encoding='utf-8'))
    catalog={r['id']:r for r in catalog_data()['rules']}
    assert {r['id'] for r in fixture['rules']}=={'ERR_RMR_76_CERO','ERR_RMR_89_CERO'}
    for entry in fixture['rules']:
        current=deepcopy(catalog[entry['id']]);current['message_template']=RULES_REGISTRY[entry['id']].observation_template
        assert json.loads(json.dumps(current))==entry


def test_parameter_derived_category_text():
    from app.validation.definitions.header_checks import category_names, DIP_PARAMETERS, RMR_PARAMETERS
    names=category_names(dip={**DIP_PARAMETERS,'max':89},rmr={**RMR_PARAMETERS,'limit':1})
    assert '[-90, 89]' in names['CAT_DIP_TALUD_RANGO']
    assert 'ser 1.' in names['CAT_RMR_CERO']
