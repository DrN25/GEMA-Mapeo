"""Workbook-state migration characterization, using synthetic XLSX only."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.contracts import EvaluationContext
from app.validation.definitions.workbook import WORKBOOK_RULES,WORKBOOK_RULES_BY_CODE
from app.validation.evaluators.workbook import validate_code_uniqueness,validate_coordinate_uniqueness,validate_parent_dip
from app.validation.workbook_state import WorkbookRuleState
from app.validation.engine import evaluate,validate_definitions
from app.validation.registry import RULES_REGISTRY,CATEGORIES_REGISTRY,MIGRATED_RULES_BY_CODE,get_rule_severity
from app.validation.service import evaluate_window,catalog_data
BASELINE=json.loads((Path(__file__).parent/'fixtures/workbook_rules_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case',BASELINE['scenarios'],ids=lambda c:c['name'])
def test_full_xlsx_diagnostic_matches_previous_stream(case,tmp_path):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    rows=deepcopy(case['rows']);source=tmp_path/'input.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame(rows).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    result=json.loads(output.read_text(encoding='utf-8'));result.pop('ruleset_version',None)
    assert result==case['expected']
    assert rows==case['rows']


@pytest.mark.parametrize('rule',WORKBOOK_RULES,ids=lambda r:r.code)
def test_metadata_and_failure_coverage(rule):
    prior=deepcopy(BASELINE['metadata'][rule.code]);severity=prior.pop('severity')
    assert json.loads(json.dumps(vars(RULES_REGISTRY[rule.code])))==prior
    assert get_rule_severity(RULES_REGISTRY[rule.code])==severity
    assert rule.scope==('backend',) and rule.operations==('excel_review',)
    assert any(i['rule_code']==rule.code for case in BASELINE['scenarios'] for i in case['expected']['incidencias'])
    assert next(r for r in catalog_data()['rules'] if r['id']==rule.code)['parameters']==rule.parameters


def test_registry_order_and_categories_preserved():
    assert list(RULES_REGISTRY)==BASELINE['registry_order']
    for code,prior in BASELINE['categories'].items():assert vars(CATEGORIES_REGISTRY[code])==prior


@pytest.mark.parametrize('decimals',[None,True,-1,2.5,'2'])
def test_invalid_key_precision_rejected(decimals):
    r=WORKBOOK_RULES_BY_CODE['ERR_COORDENADAS_CELDA_DUPLICADAS']
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={'decimals':decimals})])


@pytest.mark.parametrize('tolerance',[-.1,True,float('nan'),float('inf')])
def test_invalid_dip_tolerance_rejected(tolerance):
    r=WORKBOOK_RULES_BY_CODE['WRN_DIP_TALUD_DISCREPANCIA']
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={'tolerance':tolerance})])


def test_first_code_reference_and_state_isolation():
    one,two=WorkbookRuleState(),WorkbookRuleState();out=[]
    register=lambda col,val,code,**kw:out.append((col,val,code,kw))
    validate_code_uniqueness(one,'A',2,register)
    validate_code_uniqueness(one,'A',2,register)
    validate_code_uniqueness(one,'B',3,register)
    validate_code_uniqueness(one,'A',4,register)
    validate_code_uniqueness(one,'A',6,register)
    validate_code_uniqueness(two,'A',2,register)
    assert [x[3]['fila_orig'] for x in out]==[2,2]
    assert one.codes=={'A':2,'B':3} and two.codes=={'A':2}
    assert one.coordinates==two.coordinates=={}


def test_coordinate_reference_is_first_case_sensitive_and_directional():
    state=WorkbookRuleState();out=[];coords=(1,2,3,4,5,6)
    register=lambda col,val,code,**kw:out.append(kw)
    validate_coordinate_uniqueness(state,'A',2,coords,register)
    validate_coordinate_uniqueness(state,'A',4,coords,register)
    validate_coordinate_uniqueness(state,'B',6,coords,register)
    validate_coordinate_uniqueness(state,'a',7,coords,register)
    validate_coordinate_uniqueness(state,'C',8,coords[3:]+coords[:3],register)
    assert [(r['otro_codigo'],r['fila_orig']) for r in out]==[('A',2),('A',2)]
    assert len(state.coordinates)==2 and coords==(1,2,3,4,5,6)


def test_disabled_detection_still_collects_original_reference(monkeypatch):
    code='ERR_CODIGO_CELDA_DUPLICADO';r=WORKBOOK_RULES_BY_CODE[code]
    monkeypatch.setitem(WORKBOOK_RULES_BY_CODE,code,replace(r,enabled=False))
    state=WorkbookRuleState();out=[]
    register=lambda col,val,code,**kw:out.append(kw)
    validate_code_uniqueness(state,'A',2,register)
    validate_code_uniqueness(state,'A',3,register)
    assert out==[]
    monkeypatch.setitem(WORKBOOK_RULES_BY_CODE,code,r)
    validate_code_uniqueness(state,'A',4,register)
    assert out==[{'codigo':'A','fila_orig':2}]


def test_key_precision_changes_actual_duplicate_comparison(monkeypatch):
    code='ERR_COORDENADAS_CELDA_DUPLICADAS';r=WORKBOOK_RULES_BY_CODE[code]
    def calls():
        state=WorkbookRuleState();out=[]
        validate_coordinate_uniqueness(state,'A',2,(1,2,3,4,5,6),lambda *a,**kw:out.append(kw))
        validate_coordinate_uniqueness(state,'B',3,(1.004,2,3,4.004,5,6),lambda *a,**kw:out.append(kw))
        return out
    assert len(calls())==1
    changed=replace(r,parameters={'decimals':3});validate_definitions([changed])
    monkeypatch.setitem(WORKBOOK_RULES_BY_CODE,code,changed)
    assert calls()==[]


def test_dip_uses_absolute_angles_without_rounding_and_configured_tolerance():
    r=WORKBOOK_RULES_BY_CODE['WRN_DIP_TALUD_DISCREPANCIA']
    assert not evaluate(r,EvaluationContext({'actual':-52,'expected':50},{}))
    assert evaluate(r,EvaluationContext({'actual':-52.001,'expected':50},{}))
    assert not evaluate(r,EvaluationContext({'actual':None,'expected':50},{}))
    relaxed=replace(r,parameters={'tolerance':2.01});validate_definitions([relaxed])
    assert not evaluate(relaxed,EvaluationContext({'actual':-52.001,'expected':50},{}))
    calls=[];row={'DIP_TALUD':-1}
    validate_parent_dip(row,-50,lambda col,val,code,**kw:calls.append((val,kw)))
    assert calls==[(-1,{'actual':-1,'expected':-50})]
    assert row=={'DIP_TALUD':-1}


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_no_workbook_rules_activated_in_window(operation):
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_structure_preview.json').read_text(encoding='utf-8'))
    codes={i['rule_id'] for i in evaluate_window(f['validDraft'],operation=operation)['issues']}
    assert not set(WORKBOOK_RULES_BY_CODE)&codes


def test_real_campaign_change_reopens_code_but_keeps_same_cell_coordinates(tmp_path):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    row={'CELDA':'A','ESTE_FROM':791000,'NORTE_FROM':8420000,'COTA_FROM':4000,
         'ESTE_TO':791010,'NORTE_TO':8420000,'COTA_TO':4000,'TIPO':'-1'}
    source=tmp_path/'campaign.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame([{**row,'Campa\u00f1a':2021},{**row,'Campa\u00f1a':2022}]).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output));inc=json.loads(output.read_text(encoding='utf-8'))['incidencias']
    duplicate=next(i for i in inc if i['rule_code']=='ERR_CODIGO_CELDA_DUPLICADO')
    assert duplicate['fila_excel']==3 and 'fila 2' in duplicate['mensaje']
    assert not any(i['rule_code']=='ERR_COORDENADAS_CELDA_DUPLICADAS' for i in inc)


def test_actual_excel_severity_and_per_book_reset(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    case=next(c for c in BASELINE['scenarios'] if c['name']=='dip-50-52.001')
    source=tmp_path/'dip.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame(case['rows']).to_excel(source,index=False)
    code='WRN_DIP_TALUD_DISCREPANCIA'
    validate_bulk_excel(str(source),str(output))
    before=json.loads(output.read_text(encoding='utf-8'));before.pop('ruleset_version',None)
    validate_bulk_excel(str(source),str(output))
    again=json.loads(output.read_text(encoding='utf-8'));again.pop('ruleset_version',None)
    assert before==again
    assert next(i for i in before['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ADVERTENCIA'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='CRITICA'))
    validate_bulk_excel(str(source),str(output))
    assert next(i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ALERTA'


def test_catalog_fixture_matches_service_and_retains_flagged_legacy_formula():
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_workbook_catalog.json').read_text(encoding='utf-8'))
    catalog={r['id']:r for r in catalog_data()['rules']}
    assert {r['id'] for r in f['rules']}==set(WORKBOOK_RULES_BY_CODE)
    for entry in f['rules']:
        current=deepcopy(catalog[entry['id']]);current['message_template']=RULES_REGISTRY[entry['id']].observation_template
        assert json.loads(json.dumps(current))==entry
    assert '0.05' in RULES_REGISTRY['ERR_COORDENADAS_CELDA_DUPLICADAS'].technical_formula
