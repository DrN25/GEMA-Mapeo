"""Pre-migration parity plus consumer/policy coverage for resistance."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.contracts import EvaluationContext
from app.validation.definitions.resistance import RESISTANCE_RULES, RESISTANCE_RULES_BY_CODE
from app.validation.evaluators.resistance import prepare_expected
from app.validation.engine import evaluate, validate_definitions
from app.validation.predicates import validate_geomechanical_properties
from app.validation.registry import RULES_REGISTRY, CATEGORIES_REGISTRY, MIGRATED_RULES_BY_CODE, get_rule_severity
from app.validation.service import catalog_data, evaluate_window
BASELINE=json.loads((Path(__file__).parent/'fixtures/resistance_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case',BASELINE['scenarios'])
def test_full_flow_matches_previous_behavior(case):
    row=deepcopy(case['row']);calls=[]
    validate_geomechanical_properties(row,lambda col,val,code,**kw:calls.append([col,val,code,kw]),case['campaign'])
    assert calls==case['expected']
    formatted=[]
    for col,val,code,kw in calls:
        r=RULES_REGISTRY[code]
        formatted.append([code,r.format_message(True,**kw),r.format_message(False,**kw),r.recommendation_template.format(**kw) if r.recommendation_template else ''])
    assert formatted==case['formatted']
    assert row==case['row']


@pytest.mark.parametrize('rule',RESISTANCE_RULES,ids=lambda r:r.code)
def test_metadata_and_failure_coverage(rule):
    prior=deepcopy(BASELINE['metadata'][rule.code]);severity=prior.pop('severity')
    assert json.loads(json.dumps(vars(RULES_REGISTRY[rule.code])))==prior
    assert get_rule_severity(RULES_REGISTRY[rule.code])==severity
    assert any(c[2]==rule.code for case in BASELINE['scenarios'] for c in case['expected'])
    entry=next(r for r in catalog_data()['rules'] if r['id']==rule.code)
    assert entry['parameters']==rule.parameters


def test_categories_and_order_preserved():
    assert list(RULES_REGISTRY)==BASELINE['registry_order']
    for code,prior in BASELINE['categories'].items():assert vars(CATEGORIES_REGISTRY[code])==prior


@pytest.mark.parametrize('key,value',[
    ('min',16),('max',True),('tolerance',-.1),('tolerance',float('nan')),
    ('ratings',{}),('ratings',{'r0':0}),('ratings',{'R0':True}),('ratings',{'R0':16}),
    ('rating_decimals',True),('rating_decimals',-1),('continuous_campaigns',[True]),
    ('continuous_campaigns','2021'),('edition','90'),
])
def test_invalid_configuration_rejected(key,value):
    rule=RESISTANCE_RULES[0]
    with pytest.raises(ValueError):validate_definitions([replace(rule,parameters={**rule.parameters,key:value})])


def test_campaign_ucs_and_parameter_effects():
    rule=RESISTANCE_RULES_BY_CODE['ERR_RESISTENCIA_89_INCONGRUENTE']
    def context(year):return EvaluationContext({'hardness':'R6','rating':15,'ucs':25},{},year=year)
    assert evaluate(rule,prepare_expected(rule,context(2021)))
    assert not evaluate(rule,prepare_expected(rule,context(2026)))
    changed=replace(rule,parameters={**rule.parameters,'continuous_campaigns':[]})
    validate_definitions([changed])
    assert not evaluate(changed,prepare_expected(changed,context(2021)))
    discrete=EvaluationContext({'hardness':'R6','rating':14.79,'ucs':None},{},year=2026)
    assert evaluate(rule,prepare_expected(rule,discrete))
    relaxed=replace(rule,parameters={**rule.parameters,'tolerance':.3})
    assert not evaluate(relaxed,prepare_expected(relaxed,discrete))


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_shared_hardness_reaches_window_but_excel_ratings_do_not(operation):
    result=evaluate_window({'header':{'resistencia_ucs':'BAD'},'joints':[]},operation=operation)
    expected={'ERR_DUREZA_76_INVALIDA','ERR_DUREZA_89_INVALIDA'}
    found={i['rule_id'] for i in result['issues']}
    assert expected<=found
    assert not (set(RESISTANCE_RULES_BY_CODE)-expected)&found
    assert all(i['severity']=='CRITICA' for i in result['issues'] if i['rule_id'] in expected)


def test_preview_severity_and_disable_policy(monkeypatch):
    code='ERR_DUREZA_89_INVALIDA'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='ADVERTENCIA'))
    result=evaluate_window({'header':{'resistencia_ucs':'BAD'},'joints':[]})
    assert next(i for i in result['issues'] if i['rule_id']==code)['severity']=='ADVERTENCIA'
    monkeypatch.setattr(RULES_REGISTRY[code],'enabled',False)
    assert not any(i['rule_id']==code for i in evaluate_window({'header':{'resistencia_ucs':'BAD'},'joints':[]})['issues'])


def test_inactive_89_warning_remains_outside_migrated_family():
    code='WRN_RESISTENCIA_89_VALOR_ALEJADO'
    assert code not in RESISTANCE_RULES_BY_CODE and not RULES_REGISTRY[code].enabled
    assert not any(c[2]==code for case in BASELINE['scenarios'] for c in case['expected'])


def test_actual_excel_preserves_rules_and_severity(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    source=tmp_path/'resistance.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame([{'CELDA':'TEST-RESISTANCE',"DUREZA  '76":'BAD',"RESISTENCIA ESTIMADA VALOR  '76":3,
                   "DUREZA '89":'R6',"RESISTENCIA ESTIMADA VALOR '89":0}]).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    codes={i['rule_code']:i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias']}
    warning='WRN_RESISTENCIA_76_VALOR_ALEJADO'
    assert {'ERR_DUREZA_76_INVALIDA','ERR_RESISTENCIA_89_INCONGRUENTE',warning}<=set(codes)
    assert codes[warning]['tipo_incidencia']=='ADVERTENCIA'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,warning,replace(MIGRATED_RULES_BY_CODE[warning],severity='CRITICA'))
    validate_bulk_excel(str(source),str(output))
    assert next(i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias'] if i['rule_code']==warning)['tipo_incidencia']=='ALERTA'


def test_ui_fixtures_match_current_service():
    folder=Path(__file__).parents[2]/'tests/fixtures'
    fixture=json.loads((folder/'ssot_resistance_preview.json').read_text(encoding='utf-8'))
    for draft_key,result_key in [('draft','invalid'),('validDraft','valid')]:
        result=evaluate_window(fixture[draft_key])
        assert result['issues']==fixture[result_key]['issues']
    fixture=json.loads((folder/'ssot_resistance_catalog.json').read_text(encoding='utf-8'))
    catalog={r['id']:r for r in catalog_data()['rules']}
    for entry in fixture['rules']:
        current=deepcopy(catalog[entry['id']]);current['message_template']=RULES_REGISTRY[entry['id']].observation_template
        assert json.loads(json.dumps(current))==entry
