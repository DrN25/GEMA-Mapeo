"""PLT direction/fracture migration through standard and compact XLSX consumers."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from app.core import rules_plt as registry
from app.validation.definitions.plt_catalogs import PLT_CATALOG_RULES,PLT_CATALOG_RULES_BY_CODE,_rule,options_text
from app.validation.evaluators.plt_catalogs import plt_catalog_invalid
from app.validation.engine import evaluate,validate_definitions
from app.validation.contracts import EvaluationContext
from app.utils.plt_validator import validate_plt_standard_34,validate_plt_compact_field,PLT_CANONICAL_COLUMNS,_norm_str
BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_catalogs_before_ssot.json').read_text(encoding='utf-8'))


def write_input(path,case):
    wb=openpyxl.Workbook();ws=wb.active
    direction,fracture=case['direction'],case['fracture']
    if case['format']=='standard':
        keys=list(PLT_CANONICAL_COLUMNS)
        ws.append(['PLT synthetic']);ws.append([PLT_CANONICAL_COLUMNS[k][0] for k in keys])
        row={'campania':2026,'fecha_ensayo':'2026-01-02','tipo_ensayo':'i','ejecutado_por':'TEST','zona_muestreo':'TEST','nivel':4000,
             'celda_mapeo':'CELL','muestra':'A','codigo_muestra':'CELLA','litologia_1':'INTRUSIVO','litologia_2':'MZB','litologia_3':'MZB_EQ',
             'tipo_litologico':'INTRUSIVOS','este':791000,'norte':8420000,'elevacion':4000,
             'espesor_d':3,'longitud_l':4,'ancho_w1':5,'ancho_w2':5,'ancho_w':5,'muestra_valida_long':'SI','muestra_valida_ancho':'SI',
             'fuerza_p':10,'direccion_rotura':direction,'tipo_fractura':fracture}
        ws.append([row.get(k) for k in keys])
    else:
        for _ in range(5):ws.append([None]*29)
        ws.append(['CELL','CELLA','INTRUSIVO','MZB','MZB_EQ',791000,8420000,4000,3,4,5,5,5,'SI','SI',10,direction,fracture]+[None]*11)
    wb.save(path);wb.close()


def read_input(path,format):
    return (validate_plt_standard_34 if format=='standard' else validate_plt_compact_field)(str(path))


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_diagnostic_matches_previous_format(case,tmp_path):
    before=deepcopy(case);source=tmp_path/'input.xlsx';write_input(source,case)
    assert read_input(source,case['format'])==case['expected']
    assert case==before


@pytest.mark.parametrize('rule',PLT_CATALOG_RULES,ids=lambda r:r.code)
def test_metadata_policy_and_failure_coverage(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert rule.scope==('backend','frontend') and rule.operations==('excel_review','plt_preview','plt_save') and rule.enabled
    assert registry.get_plt_rule_severity(registry.RULES_REGISTRY_PLT[rule.code])=='ALERTA'
    for format in ['standard','compact']:
        assert any(i['rule_code']==rule.code for c in BASELINE['cases'] if c['format']==format for i in c['expected']['incidencias'])


def test_category_and_registry_order_preserved():
    assert list(registry.RULES_REGISTRY_PLT)==BASELINE['registry_order']
    for code,prior in BASELINE['categories'].items():assert vars(registry.CATEGORIES_REGISTRY_PLT[code])==prior


@pytest.mark.parametrize('allowed',[[],None,'M',[True],['M','m'],['']])
def test_invalid_catalog_configuration_rejected(allowed):
    r=PLT_CATALOG_RULES[0]
    with pytest.raises(ValueError):validate_definitions([replace(r,parameters={'allowed':allowed})])


def test_new_plt_rule_is_disabled_by_default():
    from app.validation.contracts import ReportRule
    assert not ReportRule('NEW_PLT','x','Review','plt_catalog',{'allowed':['X']}).enabled
    assert not _rule('NEW_PLT','x','CAT_NEW','X','X','admitido',['X']).enabled


def test_normalization_and_catalog_configuration():
    code='ERR_PLT_DIRECCION_ROTURA_CATALOGO'
    assert not plt_catalog_invalid(code,_norm_str(' P\u00e1 '))
    assert not plt_catalog_invalid('ERR_PLT_TIPO_FRACTURA_CATALOGO',_norm_str('\u00c9'))
    assert not plt_catalog_invalid(code,'')  # Missing-field handling remains outside the catalog predicate.
    assert plt_catalog_invalid(code,_norm_str('BAD'))
    r=PLT_CATALOG_RULES_BY_CODE[code]
    changed=replace(r,parameters={'allowed':['Pa','Pe']});validate_definitions([changed])
    assert evaluate(changed,EvaluationContext({'normalized_value':'NA'},{}))
    assert not evaluate(r,EvaluationContext({'normalized_value':'NA'},{}))
    generated=_rule(r.code,r.field,r.category_code,r.columns[0],'Direction','admitida',['Pa','Pe'])
    assert options_text(generated.parameters['allowed']) in generated.message
    assert 'N/A' not in generated.message


@pytest.mark.parametrize('format',['standard','compact'])
def test_activation_does_not_reclassify_invalid_fracture_counts(format,tmp_path,monkeypatch):
    case={'format':format,'direction':'Pa','fracture':'BAD'}
    source=tmp_path/'input.xlsx';write_input(source,case)
    before=read_input(source,format);code='ERR_PLT_TIPO_FRACTURA_CATALOGO'
    assert any(i['rule_code']==code for i in before['incidencias'])
    rule=registry.MIGRATED_RULES_PLT_BY_CODE[code]
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,code,replace(rule,enabled=False))
    after=read_input(source,format)
    assert not any(i['rule_code']==code for i in after['incidencias'])
    assert before['resumen_fractura']==after['resumen_fractura']
    assert 'BAD' not in after['resumen_fractura'] and after['resumen_fractura']['otros']==1


@pytest.mark.parametrize('format',['standard','compact'])
def test_definition_severity_reaches_diagnostic_and_report_catalog(format,tmp_path,monkeypatch):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    case={'format':format,'direction':'BAD','fracture':'M'}
    source=tmp_path/'input.xlsx';write_input(source,case)
    code='ERR_PLT_DIRECCION_ROTURA_CATALOGO';rule=registry.MIGRATED_RULES_PLT_BY_CODE[code]
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,code,replace(rule,severity='ADVERTENCIA'))
    diag=read_input(source,format)
    assert next(i for i in diag['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ADVERTENCIA'
    category=registry.CATEGORIES_REGISTRY_PLT[rule.category_code]
    assert registry.get_plt_category_severity(category)=='ADVERTENCIA'
    compact=aggregate_plt_audit_metrics(diag)
    report=export_plt_audit_to_excel(diag,compact,diag['incidencias']);output=tmp_path/'report.xlsx'
    report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if category.name in r)
        assert 'ADVERTENCIA' in row
    finally:wb.close()


def test_main_mapping_catalog_is_not_polluted_and_combined_ids_validate():
    from app.validation.registry import MIGRATED_RULES,RULES_REGISTRY
    assert not set(registry.MIGRATED_RULES_PLT_BY_CODE)&set(RULES_REGISTRY)
    validate_definitions([*MIGRATED_RULES,*registry.MIGRATED_RULES_PLT])
