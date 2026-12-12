"""PLT standard campaign/date checks and legacy date parser regression."""
from copy import deepcopy
from dataclasses import replace
from datetime import datetime
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_catalog_rules import write_input,read_input,PLT_CANONICAL_COLUMNS

CODES=['ERR_PLT_CAMPANIA_RANGO','ERR_PLT_FORMATO_FECHA_INVALIDO']


def decode(value):
    if isinstance(value,dict) and value.get('type')=='datetime':return datetime.fromisoformat(value['iso'])
    return value


def write_admin(path,case):
    write_input(path,dict(format='standard',direction='Pa',fracture='M'))
    wb=openpyxl.load_workbook(path);ws=wb.active;keys=list(PLT_CANONICAL_COLUMNS)
    ws.cell(3,keys.index(case['field'])+1).value=decode(case['value'])
    wb.save(path);wb.close()


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_administrative_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_administrative import PLT_ADMINISTRATIVE_RULES,PLT_ADMINISTRATIVE_RULES_BY_CODE,administrative_rule
from app.validation.engine import evaluate,validate_definitions
from app.validation.contracts import EvaluationContext
from app.utils.plt_validator import sanitize_date,MONTH_MAP
from app.validation import plt_date_parsing


def corrected_campaign_text(text):
    # An explicit expected delta over the untouched old capture; only its final limit changes.
    before,after=text.rsplit('2035',1)
    return before+'2050'+after


def expected_diagnostic(case):
    expected=deepcopy(case['expected'])
    for issue in expected['incidencias']:
        if issue['rule_code']==CODES[0]:issue['mensaje']=corrected_campaign_text(issue['mensaje'])
    return expected


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_previous_diagnostic_except_documented_campaign_text(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'admin.xlsx';write_admin(path,case)
    assert read_input(path,'standard')==expected_diagnostic(case)
    assert case==before


@pytest.mark.parametrize('probe',BASELINE['date_probes'])
def test_legacy_parser_and_facade(probe):
    parsed,text=sanitize_date(decode(probe['value']))
    assert (parsed.isoformat() if parsed is not None else None)==probe['parsed']
    assert text==probe['text']
    assert sanitize_date(decode(probe['value']))==plt_date_parsing.sanitize_date(decode(probe['value']))


@pytest.mark.parametrize('case',BASELINE['previous_exceptions'])
def test_infinite_campaign_is_reported_instead_of_aborting(case,tmp_path):
    assert case['exception_type']=='OverflowError'
    path=tmp_path/'admin.xlsx';write_admin(path,case)
    diag=read_input(path,'standard')
    found=[i for i in diag['incidencias'] if i['rule_code']==CODES[0]]
    assert len(found)==1 and found[0]['tipo_incidencia']=='ALERTA'
    assert found[0]['valor_actual']==case['value']
    assert case['value'] in found[0]['mensaje'] and '2050' in found[0]['mensaje']


@pytest.mark.parametrize('rule',PLT_ADMINISTRATIVE_RULES,ids=lambda r:r.code)
def test_metadata_and_standard_consumer(rule):
    metadata=deepcopy(BASELINE['metadata'][rule.code]);category=deepcopy(BASELINE['categories'][rule.category_code])
    if rule.code==CODES[0]:
        metadata['message_template']=corrected_campaign_text(metadata['message_template'])
        category['name']=corrected_campaign_text(category['name'])
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==metadata
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==category
    assert rule.enabled and rule.operations==('excel_review',) and rule.scope==('backend',)
    assert any(i['rule_code']==rule.code for c in BASELINE['cases'] for i in c['expected']['incidencias'])


@pytest.mark.parametrize('parameters',[{'min':True,'max':2050},{'min':2050,'max':2000},
    {'min':2000,'max':float('inf')},{'min':2000,'max':2050.5},{'min':2000,'max':'2050'},{'min':2000}])
def test_invalid_limits(parameters):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_ADMINISTRATIVE_RULES[0],parameters=parameters)])


@pytest.mark.parametrize('rule',PLT_ADMINISTRATIVE_RULES,ids=lambda r:r.code)
def test_activation_preserves_grouping_and_other_issues(rule,tmp_path,monkeypatch):
    case=dict(field=rule.field,value='BAD');path=tmp_path/'admin.xlsx';write_admin(path,case)
    before=read_input(path,'standard');assert any(i['rule_code']==rule.code for i in before['incidencias'])
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    expected=deepcopy(before);expected['incidencias']=[i for i in expected['incidencias'] if i['rule_code']!=rule.code]
    for summary in expected['resumen_por_celda'].values():summary['alertas']-=1
    assert read_input(path,'standard')==expected


@pytest.mark.parametrize('rule',PLT_ADMINISTRATIVE_RULES,ids=lambda r:r.code)
@pytest.mark.parametrize('severity',['CRITICA','ADVERTENCIA','VACIO'])
def test_severity_policy(rule,severity,tmp_path,monkeypatch):
    case=dict(field=rule.field,value='BAD');path=tmp_path/'admin.xlsx';write_admin(path,case)
    expected=read_input(path,'standard');new='ALERTA' if severity=='CRITICA' else severity
    for issue in expected['incidencias']:
        if issue['rule_code']==rule.code:issue['tipo_incidencia']=new
    for summary in expected['resumen_por_celda'].values():
        summary['alertas']-=1;summary[{'ALERTA':'alertas','ADVERTENCIA':'advertencias','VACIO':'vacios'}[new]]+=1
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity=severity))
    assert read_input(path,'standard')==expected
    assert registry.get_plt_category_severity(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==new


def test_campaign_limit_change_reaches_evaluator(tmp_path,monkeypatch):
    case=dict(field='campania',value=2040);path=tmp_path/'admin.xlsx';write_admin(path,case)
    assert not any(i['rule_code']==CODES[0] for i in read_input(path,'standard')['incidencias'])
    r=PLT_ADMINISTRATIVE_RULES[0]
    monkeypatch.setitem(PLT_ADMINISTRATIVE_RULES_BY_CODE,r.code,replace(r,parameters={'min':2000,'max':2035}))
    assert any(i['rule_code']==CODES[0] for i in read_input(path,'standard')['incidencias'])


@pytest.mark.parametrize('value',[2000,2000.9,2050,2050.9,' 2026 '])
def test_campaign_preserves_truncation_and_closed_bounds(value):
    assert not evaluate(PLT_ADMINISTRATIVE_RULES[0],EvaluationContext({'value':value},{}))


@pytest.mark.parametrize('value',['Infinity','-Infinity','1e9999'])
def test_campaign_overflow_uses_existing_invalid_rule(value):
    assert evaluate(PLT_ADMINISTRATIVE_RULES[0],EvaluationContext({'value':value},{}))


def test_no_admin_emission_in_compact_format(tmp_path):
    path=tmp_path/'compact.xlsx';write_input(path,dict(format='compact',direction='Pa',fracture='M'))
    assert not any(i['rule_code'] in CODES for i in read_input(path,'compact')['incidencias'])


def test_unemitted_declarations_are_not_activated_or_claimed(tmp_path):
    for code,metadata in BASELINE['untouched'].items():
        assert vars(registry.RULES_REGISTRY_PLT[code])==metadata
        assert code not in registry.MIGRATED_RULES_PLT_BY_CODE
    path=tmp_path/'admin.xlsx';write_admin(path,dict(field='fecha_ensayo',value='2040-01-02'))
    assert not any(i['rule_code']=='ERR_PLT_FECHA_FUTURA' for i in read_input(path,'standard')['incidencias'])
    assert MONTH_MAP==BASELINE['month_map'] and MONTH_MAP is plt_date_parsing.MONTH_MAP


def test_exported_catalog_reflects_real_campaign_limits(tmp_path):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    case=dict(field='campania',value=2051);path=tmp_path/'admin.xlsx';write_admin(path,case)
    diag=read_input(path,'standard');report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        category=registry.CATEGORIES_REGISTRY_PLT[PLT_ADMINISTRATIVE_RULES[0].category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if category.name in r)
        assert any('2050' in str(v) for v in row) and not any('2035' in str(v) for v in row)
    finally:wb.close()


def test_factory_inactive_and_limits_projected():
    r=administrative_rule(code='NEW',field='year',category='CAT_NEW',columns=('Year',),kind='plt_campaign',
                          template='{min}-{max}',category_template='Year {max}',parameters={'min':2020,'max':2060})
    validate_definitions([r])
    assert not r.enabled and r.message=='2020-2060' and r.description=='Year 2060'
