"""Mapping geology migration parity; project resolution prepared once per input."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.definitions.geology import GEOLOGY_RULES,GEOLOGY_RULES_BY_CODE
from app.validation.engine import evaluate,validate_definitions
from app.validation.contracts import EvaluationContext
from app.validation.predicates import validate_lithology_correlation
from app.validation.registry import RULES_REGISTRY,CATEGORIES_REGISTRY,MIGRATED_RULES_BY_CODE,get_rule_severity
from app.validation.service import evaluate_window,catalog_data
BASELINE=json.loads((Path(__file__).parent/'fixtures/geology_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case',BASELINE['scenarios'])
def test_full_project_flow_matches_previous_callbacks(case):
    row=deepcopy(case['row']);calls=[]
    validate_lithology_correlation(row,lambda col,val,code,**kw:calls.append([col,val,code,kw]),case['project'])
    assert calls==case['expected']
    formatted=[]
    for col,val,code,kw in calls:
        r=RULES_REGISTRY[code]
        formatted.append([code,r.format_message(True,**kw),r.format_message(False,**kw),r.recommendation_template.format(**kw) if r.recommendation_template else ''])
    assert formatted==case['formatted']
    assert row==case['row']


@pytest.mark.parametrize('rule',GEOLOGY_RULES,ids=lambda r:r.code)
def test_metadata_consumers_and_failure_coverage(rule):
    prior=deepcopy(BASELINE['metadata'][rule.code]);severity=prior.pop('severity')
    assert json.loads(json.dumps(vars(RULES_REGISTRY[rule.code])))==prior
    assert get_rule_severity(RULES_REGISTRY[rule.code])==severity
    assert any(c[2]==rule.code for case in BASELINE['scenarios'] for c in case['expected'])
    assert rule.scope==('frontend','backend')
    assert rule.operations==('window_preview','window_save','import_save','excel_review')
    assert next(r for r in catalog_data()['rules'] if r['id']==rule.code)['parameters']==rule.parameters


def test_categories_and_order_preserved():
    assert list(RULES_REGISTRY)==BASELINE['registry_order']
    for code,prior in BASELINE['categories'].items():assert vars(CATEGORIES_REGISTRY[code])==prior


@pytest.mark.parametrize('changes',[{'decimals':True},{'decimals':-1},{'decimals':2.5},
                                     {'tolerance':-.1},{'tolerance':float('nan')},{'tolerance':True}])
def test_invalid_strength_policy_rejected(changes):
    r=GEOLOGY_RULES_BY_CODE['WRN_UCS_VS_IS50_K_DIVERGENTE']
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**r.parameters,**changes})])


def test_k_threshold_is_strict_and_configurable():
    r=GEOLOGY_RULES_BY_CODE['WRN_UCS_VS_IS50_K_DIVERGENTE']
    values={'skip':False,'valid':True,'matched':{'k':10},'ucs':11,'is50':1}
    assert not evaluate(r,EvaluationContext(values,{}))
    values['ucs']=11.01
    assert evaluate(r,EvaluationContext(values,{}))
    relaxed=replace(r,parameters={**r.parameters,'tolerance':1.1})
    validate_definitions([relaxed]);assert not evaluate(relaxed,EvaluationContext(values,{}))
    values['ucs']=1
    assert not evaluate(r,EvaluationContext(values,{}))
    physical=GEOLOGY_RULES_BY_CODE['ERR_UCS_DIVERGENTE_IS50']
    assert evaluate(physical,EvaluationContext(values,{}))


def test_heavy_resolution_once_and_config_unchanged(monkeypatch):
    from app.validation.evaluators import geology
    from app.core.catalogs import PROJECT_GEOLOGY_CONFIG
    before=deepcopy(PROJECT_GEOLOGY_CONFIG);original=geology.prepare_geology;calls=[]
    def counted(*args):
        calls.append(args);return original(*args)
    monkeypatch.setattr(geology,'prepare_geology',counted)
    validate_lithology_correlation({'Lito 1':'GSK','Lito 2':'LMT_M','( UCS )  (Mpa)':30,'is50 (Mpa)':1},lambda *a,**k:None)
    assert len(calls)==1
    assert PROJECT_GEOLOGY_CONFIG==before


def test_project_override_k_and_early_skip(monkeypatch):
    from app.core.catalogs import PROJECT_GEOLOGY_CONFIG
    cfg=deepcopy(PROJECT_GEOLOGY_CONFIG['ferrobamba'])
    cfg['overrides']={('SPECIAL','ROCK','NR'):{'grupo':'CUSTOM','lito1':'SPECIAL','lito2':'ROCK','lito3':'NR','k':5}}
    monkeypatch.setitem(PROJECT_GEOLOGY_CONFIG,'ferrobamba',cfg)
    def codes(row):
        out=[];validate_lithology_correlation(row,lambda col,val,code,**kw:out.append((code,kw)))
        return out
    assert codes({'( UCS )  (Mpa)':0,'is50 (Mpa)':1})==[]  # Legacy early omission without lithology.
    row={'Lito 1':'SPECIAL','Lito 2':'ROCK','Lito 3':'NR','Unidad Litologica':'CUSTOM','( UCS )  (Mpa)':7,'is50 (Mpa)':1}
    result=codes(row)
    assert [c for c,kw in result]==['WRN_UCS_VS_IS50_K_DIVERGENTE']
    assert result[0][1]['factor_k']==5 and result[0][1]['expected_ucs']==5
    monkeypatch.setitem(cfg['overrides'],('SPECIAL','ROCK','NR'),{**cfg['overrides'][('SPECIAL','ROCK','NR')],'k':None})
    assert codes(row)==[]


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_all_consumers_share_geology_outcomes(operation):
    folder=Path(__file__).parents[2]/'tests/fixtures'
    for name in ['ssot_geology_invalid_preview.json','ssot_geology_k_preview.json']:
        f=json.loads((folder/name).read_text(encoding='utf-8'))
        result=evaluate_window(f['draft'],operation=operation)
        assert set(f['target_rule_ids'])<={i['rule_id'] for i in result['issues']}


def test_window_severity_and_disable_policy(monkeypatch):
    folder=Path(__file__).parents[2]/'tests/fixtures'
    f=json.loads((folder/'ssot_geology_k_preview.json').read_text(encoding='utf-8'))
    code='WRN_UCS_VS_IS50_K_DIVERGENTE'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='CRITICA'))
    result=evaluate_window(f['draft']);issue=next(i for i in result['issues'] if i['rule_id']==code)
    assert issue['severity']=='CRITICA' and issue['blocking']
    monkeypatch.setattr(RULES_REGISTRY[code],'enabled',False)
    assert not any(i['rule_id']==code for i in evaluate_window(f['draft'])['issues'])


def test_excel_actual_geology_and_severity(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    pairs=[{'ERR_LITOLOGIA_COMBINACION_INVALIDA','ERR_UCS_DIVERGENTE_IS50'},
           {'ERR_UNIDAD_LITOLOGICA_INCONGRUENTE','WRN_UCS_VS_IS50_K_DIVERGENTE'}]
    rows=[]
    for i,targets in enumerate(pairs):
        case=next(c for c in BASELINE['scenarios'] if c['project']=='ferrobamba' and targets<={a[2] for a in c['expected']})
        rows.append({**case['row'],'CELDA':f'TEST-GEOLOGY-{i}'})
    source=tmp_path/'geology.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame(rows).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    codes={i['rule_code']:i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias']}
    assert set(GEOLOGY_RULES_BY_CODE)<=set(codes)
    warning='WRN_UCS_VS_IS50_K_DIVERGENTE';assert codes[warning]['tipo_incidencia']=='ADVERTENCIA'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,warning,replace(MIGRATED_RULES_BY_CODE[warning],severity='CRITICA'))
    validate_bulk_excel(str(source),str(output))
    assert next(i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias'] if i['rule_code']==warning)['tipo_incidencia']=='ALERTA'


def test_browser_fixtures_are_real_service_outcomes():
    folder=Path(__file__).parents[2]/'tests/fixtures'
    seen=set()
    for name in ['ssot_geology_invalid_preview.json','ssot_geology_k_preview.json']:
        f=json.loads((folder/name).read_text(encoding='utf-8'));seen.update(f['target_rule_ids'])
        for draft,result in [('draft','invalid'),('validDraft','valid')]:
            assert evaluate_window(f[draft])['issues']==f[result]['issues']
    assert seen==set(GEOLOGY_RULES_BY_CODE)
