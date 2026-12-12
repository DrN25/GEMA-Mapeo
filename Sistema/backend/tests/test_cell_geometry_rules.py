"""Cell geometry characterization through actual XLSX and window consumers."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.contracts import EvaluationContext
from app.validation.definitions.cell_geometry import CELL_GEOMETRY_RULES,CELL_GEOMETRY_RULES_BY_CODE
from app.validation.evaluators.cell_geometry import prepare_excel_cell,validate_excel_cell,window_segment_check
from app.validation.engine import evaluate,validate_definitions
from app.validation.registry import RULES_REGISTRY,CATEGORIES_REGISTRY,MIGRATED_RULES_BY_CODE,GEOMECHANICAL_THRESHOLDS,get_rule_severity
from app.validation.service import evaluate_window,catalog_data
BASELINE=json.loads((Path(__file__).parent/'fixtures/cell_geometry_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case',BASELINE['scenarios'])
def test_full_xlsx_diagnostics_match_previous_report(case,tmp_path):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    rows=deepcopy(case['rows']);source=tmp_path/'input.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame(rows).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    result=json.loads(output.read_text(encoding='utf-8'));result.pop('ruleset_version',None)
    assert result==case['expected']
    assert rows==case['rows']


@pytest.mark.parametrize('case',BASELINE['windows'])
def test_complete_window_response_preserved(case):
    result=evaluate_window(case['draft']);result.pop('ruleset_version',None)
    assert result==case['expected']


@pytest.mark.parametrize('rule',CELL_GEOMETRY_RULES,ids=lambda r:r.code)
def test_metadata_consumer_policy_and_failure_coverage(rule):
    prior=deepcopy(BASELINE['metadata'][rule.code]);severity=prior.pop('severity')
    assert json.loads(json.dumps(vars(RULES_REGISTRY[rule.code])))==prior
    assert get_rule_severity(RULES_REGISTRY[rule.code])==severity
    assert any(i['rule_code']==rule.code for case in BASELINE['scenarios'] for i in case['expected']['incidencias'])
    assert next(r for r in catalog_data()['rules'] if r['id']==rule.code)['parameters']==rule.parameters


def test_threshold_projection_categories_and_order():
    assert GEOMECHANICAL_THRESHOLDS==BASELINE['thresholds']
    assert list(RULES_REGISTRY)==BASELINE['registry_order']
    for code,prior in BASELINE['categories'].items():assert vars(CATEGORIES_REGISTRY[code])==prior


@pytest.mark.parametrize('key,value',[
    ('min',-.01),('min',True),('min',float('inf')),('min',float('nan')),
])
def test_invalid_segment_threshold_rejected(key,value):
    r=CELL_GEOMETRY_RULES_BY_CODE['GEOM_ERR_SEGMENTO_DEGENERADO']
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={key:value})])


@pytest.mark.parametrize('changes',[{'tolerance':-.1},{'tolerance':True},{'tolerance':float('inf')},
                                     {'display_decimals':True},{'display_decimals':-1},{'display_decimals':2.5}])
def test_invalid_comparison_policy_rejected(changes):
    r=CELL_GEOMETRY_RULES_BY_CODE['GEOM_WRN_COTA_VS_NIVEL']
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**r.parameters,**changes})])


@pytest.mark.parametrize('pair',[[1],[2,1],[False,2],[0,float('nan')],None])
def test_coordinate_range_validation_rejects_bad_pairs(pair):
    r=CELL_GEOMETRY_RULES_BY_CODE['GEOM_ERR_COORD_FUERA_DE_PROYECTO']
    ranges={**r.parameters['ranges'],'ESTE_FROM':pair}
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={'ranges':ranges})])


def test_invalid_coordinate_keys_rejected():
    r=CELL_GEOMETRY_RULES_BY_CODE['GEOM_ERR_COORD_FUERA_DE_PROYECTO']
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={'ranges':{'other':[0,1]}})])


def test_consumer_preparation_preserves_origin_alias_and_level_policy():
    origin={'ESTE_FROM':0,'NORTE_FROM':0,'COTA_FROM':0,'ESTE_TO':0,'NORTE_TO':0,'COTA_TO':0}
    excel=prepare_excel_cell(origin,0)
    assert not excel['coords_valid'] and excel['length'] is None
    assert window_segment_check([0,0,0,0,0,0])
    assert not window_segment_check([0,0,None,0,0,0])
    alias=prepare_excel_cell({**origin,'COTA':4000,'COTA.1':4000,'Nivel':3980},0)
    assert alias['coords'][2]==alias['coords'][5]==4000
    assert alias['level_difference']==20
    assert origin['COTA_FROM']==0


def test_thresholds_are_strict_and_parameters_drive_results(monkeypatch):
    segment=CELL_GEOMETRY_RULES_BY_CODE['GEOM_ERR_SEGMENTO_DEGENERADO']
    assert not evaluate(segment,EvaluationContext({'length':.01},{}))
    assert evaluate(segment,EvaluationContext({'length':.009},{}))
    changed=replace(segment,parameters={'min':.02});validate_definitions([changed])
    monkeypatch.setitem(CELL_GEOMETRY_RULES_BY_CODE,segment.code,changed)
    assert window_segment_check([0,0,0,.015,0,0])
    calls=[];data=prepare_excel_cell({'ESTE_FROM':1,'NORTE_FROM':1,'COTA_FROM':1,'ESTE_TO':1.015,'NORTE_TO':1,'COTA_TO':1},.015)
    validate_excel_cell(segment.code,data,lambda *args,**kw:calls.append(args))
    assert len(calls)==1
    for code,key,bound in [('GEOM_WRN_COTA_VS_NIVEL','level_difference',20),('ERR_DISTANCIA_CELDA_DISCREPANCIA_COORD','length_difference',.3)]:
        r=CELL_GEOMETRY_RULES_BY_CODE[code];ctx=EvaluationContext({key:bound,'coords_valid':True},{})
        assert not evaluate(r,ctx)
        assert evaluate(r,EvaluationContext({key:bound+.001,'coords_valid':True},{}))
        relaxed=replace(r,parameters={**r.parameters,'tolerance':bound+.01})
        assert not evaluate(relaxed,EvaluationContext({key:bound+.001,'coords_valid':True},{}))


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_segment_shared_but_other_rules_remain_excel_only(operation):
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_cell_segment_preview.json').read_text(encoding='utf-8'))
    result=evaluate_window(f['draft'],operation=operation);codes={i['rule_id'] for i in result['issues']}
    assert 'GEOM_ERR_SEGMENTO_DEGENERADO' in codes
    assert not (set(CELL_GEOMETRY_RULES_BY_CODE)-{'GEOM_ERR_SEGMENTO_DEGENERADO'})&codes


def test_severity_and_disable_policy_reach_window_and_excel(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_cell_segment_preview.json').read_text(encoding='utf-8'))
    code='GEOM_ERR_SEGMENTO_DEGENERADO'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='ADVERTENCIA'))
    result=evaluate_window(f['draft']);issue=next(i for i in result['issues'] if i['rule_id']==code)
    assert issue['severity']=='ADVERTENCIA' and not issue['blocking']
    source=tmp_path/'cell.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame([{'CELDA':'TEST-SEG','ESTE_FROM':791000,'NORTE_FROM':8420000,'COTA_FROM':4000,'ESTE_TO':791000,'NORTE_TO':8420000,'COTA_TO':4000}]).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    assert next(i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ADVERTENCIA'
    monkeypatch.setattr(RULES_REGISTRY[code],'enabled',False)
    assert not any(i['rule_id']==code for i in evaluate_window(f['draft'])['issues'])


def test_ui_fixtures_match_current_contract():
    folder=Path(__file__).parents[2]/'tests/fixtures'
    f=json.loads((folder/'ssot_cell_segment_preview.json').read_text(encoding='utf-8'))
    for draft,result in [('draft','invalid'),('validDraft','valid')]:assert evaluate_window(f[draft])['issues']==f[result]['issues']
    f=json.loads((folder/'ssot_cell_geometry_catalog.json').read_text(encoding='utf-8'))
    assert {r['id'] for r in f['rules']}==set(CELL_GEOMETRY_RULES_BY_CODE)-{'GEOM_ERR_SEGMENTO_DEGENERADO'}
    catalog={r['id']:r for r in catalog_data()['rules']}
    for entry in f['rules']:
        current=deepcopy(catalog[entry['id']]);current['message_template']=RULES_REGISTRY[entry['id']].observation_template
        assert json.loads(json.dumps(current))==entry


def test_fractional_configuration_is_not_truncated_in_metadata(monkeypatch):
    from app.validation.definitions import cell_geometry as definitions
    monkeypatch.setitem(definitions.T,'COORD_ESTE_MIN',790000.5)
    code='GEOM_ERR_COORD_FUERA_DE_PROYECTO';r=CELL_GEOMETRY_RULES_BY_CODE[code]
    changed=definitions._rule(code,r.category_code,r.columns,'')
    validate_definitions([changed])
    assert '790 000.5' in changed.message and '790000.5' in changed.technical_formula
    assert evaluate(changed,EvaluationContext({'column':'ESTE_FROM','value':790000.4},{}))
    monkeypatch.setitem(definitions.T,'DISTANCIA_CELDA_MAX_DIFF',.305)
    code='ERR_DISTANCIA_CELDA_DISCREPANCIA_COORD';r=CELL_GEOMETRY_RULES_BY_CODE[code]
    changed=definitions._rule(code,r.category_code,r.columns,'')
    validate_definitions([changed])
    assert '0.305' in changed.message and '0.305' in changed.technical_formula
