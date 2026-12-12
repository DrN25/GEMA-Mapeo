"""PLT standard level parsing/max checks; negative-ID mismatch stays explicit."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_catalog_rules import write_input,read_input,PLT_CANONICAL_COLUMNS

CODES=['ERR_PLT_NIVEL_NO_NUMERICO','ERR_PLT_NIVEL_LIMITE_EXCEDIDO']


def write_level(path,case):
    write_input(path,dict(format='standard',direction='Pa',fracture='M'))
    wb=openpyxl.load_workbook(path);ws=wb.active
    ws.cell(3,list(PLT_CANONICAL_COLUMNS).index('nivel')+1).value=case['value']
    wb.save(path);wb.close()


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_level_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_level import PLT_LEVEL_RULES,PLT_LEVEL_RULES_BY_CODE,level_rule
from app.validation.engine import evaluate,validate_definitions
from app.validation.contracts import EvaluationContext

OLD_SUFFIX=' contiene caracteres no numéricos o no es un entero válido.'
NEW_SUFFIX=' no es numérico ni tiene un formato de rango admitido.'


def corrected_text(text):
    assert text.endswith(OLD_SUFFIX)
    return text[:-len(OLD_SUFFIX)]+NEW_SUFFIX


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_previous_diagnostic_except_documented_text(case,tmp_path):
    before=deepcopy(case);expected=deepcopy(case['expected'])
    for issue in expected['incidencias']:
        if issue['rule_code']==CODES[0]:issue['mensaje']=corrected_text(issue['mensaje'])
    path=tmp_path/'level.xlsx';write_level(path,case)
    assert read_input(path,'standard')==expected and case==before


@pytest.mark.parametrize('rule',PLT_LEVEL_RULES,ids=lambda r:r.code)
def test_metadata_and_standard_consumer(rule):
    expected=deepcopy(BASELINE['metadata'][rule.code])
    if rule.code==CODES[0]:expected['message_template']=corrected_text(expected['message_template'])
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==expected
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    assert rule.enabled and rule.scope==('backend',) and rule.operations==('excel_review',)
    assert any(i['rule_code']==rule.code for c in BASELINE['cases'] for i in c['expected']['incidencias'])


@pytest.mark.parametrize('parameters',[{'range_min_digits':0,'range_max_digits':4},
    {'range_min_digits':5,'range_max_digits':4},{'range_min_digits':True,'range_max_digits':4},
    {'range_min_digits':3,'range_max_digits':4.5},{'range_min_digits':3,'range_max_digits':13}])
def test_invalid_range_notation_policy(parameters):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_LEVEL_RULES[0],parameters=parameters)])


@pytest.mark.parametrize('maximum',[-1,True,float('inf'),'4999'])
def test_invalid_maximum(maximum):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_LEVEL_RULES[1],parameters={'max':maximum})])


@pytest.mark.parametrize('rule',PLT_LEVEL_RULES,ids=lambda r:r.code)
def test_activation_preserves_other_issues(rule,tmp_path,monkeypatch):
    case=dict(value='BAD' if rule.code==CODES[0] else 5000);path=tmp_path/'level.xlsx';write_level(path,case)
    expected=read_input(path,'standard');assert any(i['rule_code']==rule.code for i in expected['incidencias'])
    expected['incidencias']=[i for i in expected['incidencias'] if i['rule_code']!=rule.code]
    for summary in expected['resumen_por_celda'].values():summary['alertas']-=1
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    assert read_input(path,'standard')==expected


@pytest.mark.parametrize('rule',PLT_LEVEL_RULES,ids=lambda r:r.code)
@pytest.mark.parametrize('severity',['CRITICA','ADVERTENCIA','VACIO'])
def test_severity_and_counters(rule,severity,tmp_path,monkeypatch):
    case=dict(value='BAD' if rule.code==CODES[0] else 5000);path=tmp_path/'level.xlsx';write_level(path,case)
    expected=read_input(path,'standard');new='ALERTA' if severity=='CRITICA' else severity
    for issue in expected['incidencias']:
        if issue['rule_code']==rule.code:issue['tipo_incidencia']=new
    for summary in expected['resumen_por_celda'].values():
        summary['alertas']-=1;summary[{'ALERTA':'alertas','ADVERTENCIA':'advertencias','VACIO':'vacios'}[new]]+=1
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity=severity))
    assert read_input(path,'standard')==expected
    assert registry.get_plt_category_severity(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==new


def test_digit_policy_reaches_range_notation(tmp_path,monkeypatch):
    case=dict(value='99-999');path=tmp_path/'level.xlsx';write_level(path,case)
    assert any(i['rule_code']==CODES[0] for i in read_input(path,'standard')['incidencias'])
    r=PLT_LEVEL_RULES[0]
    monkeypatch.setitem(PLT_LEVEL_RULES_BY_CODE,r.code,replace(r,parameters={'range_min_digits':2,'range_max_digits':4}))
    assert not any(i['rule_code']==CODES[0] for i in read_input(path,'standard')['incidencias'])


def test_maximum_reaches_consumer(tmp_path,monkeypatch):
    case=dict(value=5000);path=tmp_path/'level.xlsx';write_level(path,case)
    assert any(i['rule_code']==CODES[1] for i in read_input(path,'standard')['incidencias'])
    r=PLT_LEVEL_RULES[1]
    monkeypatch.setitem(PLT_LEVEL_RULES_BY_CODE,r.code,replace(r,parameters={'max':5000}))
    assert not any(i['rule_code']==CODES[1] for i in read_input(path,'standard')['incidencias'])


@pytest.mark.parametrize('value',[4998.5,'5000/6000','１２３-４５６'])
def test_fractional_and_range_exemptions_are_preserved(value,tmp_path):
    path=tmp_path/'level.xlsx';write_level(path,dict(value=value))
    assert not any(i['rule_code'] in CODES for i in read_input(path,'standard')['incidencias'])


@pytest.mark.parametrize('value',[-1,-.1,'-Infinity'])
def test_negative_id_mismatch_remains_pending_without_new_alert(value,tmp_path):
    assert not BASELINE['negative_emitted_id_registered']
    assert 'ERR_PLT_NIVEL_NEGATIVO' not in registry.RULES_REGISTRY_PLT
    assert 'ERR_PLT_NIVEL_RANGO' not in registry.MIGRATED_RULES_PLT_BY_CODE
    assert vars(registry.RULES_REGISTRY_PLT['ERR_PLT_NIVEL_RANGO'])==BASELINE['negative_descriptor']
    path=tmp_path/'level.xlsx';write_level(path,dict(value=value))
    assert not any(i['rule_code'] in [*CODES,'ERR_PLT_NIVEL_RANGO','ERR_PLT_NIVEL_NEGATIVO'] for i in read_input(path,'standard')['incidencias'])


def test_compact_has_no_level_rule_emitter(tmp_path):
    path=tmp_path/'compact.xlsx';write_input(path,dict(format='compact',direction='Pa',fracture='M'))
    assert not any(i['rule_code'] in CODES for i in read_input(path,'compact')['incidencias'])


def test_exported_catalog_uses_declared_maximum(tmp_path):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    case=dict(value=5000);path=tmp_path/'level.xlsx';write_level(path,case)
    diag=read_input(path,'standard');report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        category=registry.CATEGORIES_REGISTRY_PLT[PLT_LEVEL_RULES[1].category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if category.name in r)
        assert any('4999' in str(v) for v in row)
    finally:wb.close()


def test_factory_inactive_and_maximum_text_projected():
    r=level_rule(code='NEW',category='CAT_NEW',columns=('Level',),kind='plt_level_max',
                 template='Max {max:g}',category_template='{max:g}',parameters={'max':5000.5})
    validate_definitions([r]);assert not r.enabled and r.message=='Max 5000.5' and r.description=='5000.5'
