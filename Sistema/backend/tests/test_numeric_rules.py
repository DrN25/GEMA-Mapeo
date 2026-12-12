"""Finite-number migration parity with distinct field groups and consumer preparation."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import pytest
from app.validation.definitions import numeric as definitions
from app.validation.evaluators.numeric import invalid_numeric_fields,numeric_updates,numeric_fields
from app.validation.contracts import EvaluationContext
from app.validation.engine import evaluate,validate_definitions
from app.validation.registry import RULES_REGISTRY,CATEGORIES_REGISTRY,MIGRATED_RULES_BY_CODE,get_rule_severity
from app.validation.service import evaluate_window,catalog_data,evaluate_excel_extensions
BASELINE=json.loads((Path(__file__).parent/'fixtures/numeric_before_ssot.json').read_text(encoding='utf-8'))
CODE='ERR_VALOR_NUMERICO_INVALIDO'

@pytest.mark.parametrize('case',BASELINE['scenarios'],ids=lambda c:c['name'])
def test_full_xlsx_diagnostics_preserved(case,tmp_path):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    rows=deepcopy(case['rows']);source=tmp_path/'input.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame(rows).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output))
    result=json.loads(output.read_text(encoding='utf-8'));result.pop('ruleset_version',None)
    assert result==case['expected']
    assert rows==case['rows']


@pytest.mark.parametrize('case',BASELINE['windows'],ids=lambda c:c['name'])
def test_full_window_response_preserved(case):
    row=deepcopy(case['draft']);result=evaluate_window(row);result.pop('ruleset_version',None)
    assert result==case['expected']
    assert row==case['draft']


def test_metadata_scope_and_failing_cases():
    prior=deepcopy(BASELINE['metadata'][CODE]);severity=prior.pop('severity')
    assert json.loads(json.dumps(vars(RULES_REGISTRY[CODE])))==prior
    assert get_rule_severity(RULES_REGISTRY[CODE])==severity
    assert any(i['rule_code']==CODE for c in BASELINE['scenarios'] for i in c['expected']['incidencias'])
    assert any(i['rule_id']==CODE for c in BASELINE['windows'] for i in c['expected']['issues'])
    assert definitions.NUMERIC_RULE.parameters==BASELINE['policy']
    assert definitions.NUMERIC_RULE.scope==('frontend','backend')
    assert definitions.NUMERIC_RULE.operations==('window_preview','window_save','import_save','excel_review')


def test_catalog_categories_order_and_frozen_joint_order():
    assert list(RULES_REGISTRY)==BASELINE['registry_order']
    for code,prior in BASELINE['categories'].items():assert vars(CATEGORIES_REGISTRY[code])==prior
    assert next(r for r in catalog_data()['rules'] if r['id']==CODE)['parameters']==BASELINE['policy']
    assert numeric_fields('excel_joint_fields')==BASELINE['policy']['excel_joint_fields']


@pytest.mark.parametrize('value,fails',[
    (None,False),('',False),(-1,False),('-1.0',False),('NaN',False),('N/A',False),
    ('1,25',False),(' 2.5 ',False),(0,False),(-2,False),
    (True,True),(False,True),('BAD',True),('Infinity',True),(float('inf'),True),
])
def test_shared_parsing_contract(value,fails):
    assert evaluate(definitions.NUMERIC_RULE,EvaluationContext({'value':value},{}))==fails


@pytest.mark.parametrize('values',[None,True,'key',[''],[False],['jrc','jrc']])
def test_invalid_field_groups_rejected(values):
    r=definitions.NUMERIC_RULE
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={**r.parameters,'window_joint_fields':values})])


def test_normalization_does_not_mutate_original_and_is_not_disabled_with_warning(monkeypatch):
    row={'ucs_mpa':'BAD','altura':'1,25','dip_talud':-1};before=deepcopy(row)
    updates=numeric_updates(row,'window_header_coercion_fields')
    assert updates['ucs_mpa'] is None and updates['altura']==1.25
    assert 'dip_talud' not in updates  # Preserve the sentinel omission, not silent replacement.
    assert row==before
    monkeypatch.setattr(definitions,'NUMERIC_RULE',replace(definitions.NUMERIC_RULE,enabled=False))
    assert invalid_numeric_fields(row,'window_header_fields')==[]
    assert numeric_updates(row,'window_header_coercion_fields')==updates


def test_field_membership_changes_only_selected_consumer(monkeypatch):
    original=definitions.NUMERIC_RULE;p=deepcopy(original.parameters)
    p['excel_joint_fields'].remove('jrc')
    changed=replace(original,parameters=p);validate_definitions([changed])
    monkeypatch.setattr(definitions,'NUMERIC_RULE',changed)
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,CODE,changed)
    assert 'jrc' in invalid_numeric_fields({'jrc':'BAD'},'window_joint_fields')
    assert 'jrc' not in invalid_numeric_fields({'jrc':'BAD'},'excel_joint_fields')
    assert 'jrc' in numeric_updates({'jrc':'BAD'},'window_joint_coercion_fields')
    assert next(r for r in catalog_data()['rules'] if r['id']==CODE)['parameters']==p


def test_legacy_group_differences_and_excel_resolved_length():
    assert 'control_estructural' in numeric_fields('window_header_fields')
    assert 'control_estructural' not in numeric_fields('excel_header_fields')
    assert 'gsi_visual' in numeric_fields('excel_header_fields')
    assert 'gsi_visual' not in numeric_fields('window_header_fields')
    out=[]
    evaluate_excel_extensions({'Dist.Celda':'BAD','TIPO':'JN'},None,
                              lambda col,val,code,**kw:out.append((col,code)))
    assert ('Dist.Celda',CODE) not in out  # Resolved length replaces raw value before this boundary.
    out=[]
    evaluate_excel_extensions({'TIPO':'-1','JRC':'BAD'},None,
                              lambda col,val,code,**kw:out.append((col,code)))
    assert ('JRC',CODE) in out  # Numeric check precedes sin-registro extension omission.


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_shared_window_operations(operation):
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_numeric_preview.json').read_text(encoding='utf-8'))
    result=evaluate_window(f['draft'],operation=operation)
    assert any(i['rule_id']==CODE for i in result['issues'])


def test_severity_and_disable_policy_reach_window(monkeypatch):
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_numeric_preview.json').read_text(encoding='utf-8'))
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,CODE,replace(MIGRATED_RULES_BY_CODE[CODE],severity='ADVERTENCIA'))
    result=evaluate_window(f['draft']);issue=next(i for i in result['issues'] if i['rule_id']==CODE)
    assert issue['severity']=='ADVERTENCIA' and not issue['blocking']
    monkeypatch.setattr(RULES_REGISTRY[CODE],'enabled',False)
    assert not any(i['rule_id']==CODE for i in evaluate_window(f['draft'])['issues'])


def test_excel_uses_configured_severity(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    source=tmp_path/'numeric.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame([{'CELDA':'TEST-NUMERIC','TIPO':'JN','JRC':'BAD'}]).to_excel(source,index=False)
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,CODE,replace(MIGRATED_RULES_BY_CODE[CODE],severity='ADVERTENCIA'))
    validate_bulk_excel(str(source),str(output))
    assert next(i for i in json.loads(output.read_text(encoding='utf-8'))['incidencias'] if i['rule_code']==CODE)['tipo_incidencia']=='ADVERTENCIA'


def test_preview_fixture_matches_current_service():
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_numeric_preview.json').read_text(encoding='utf-8'))
    for draft,result in [('draft','invalid'),('validDraft','valid')]:assert evaluate_window(f[draft])['issues']==f[result]['issues']
