"""PLT catalog membership, combinations and group type across project/format contexts."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_strength_rules import write_strength as write_lithology,read_strength as read_lithology

CODES=['ERR_PLT_LITO1_NO_RECONOCIDO','ERR_PLT_LITO2_NO_RECONOCIDO','ERR_PLT_LITO3_NO_RECONOCIDO',
       'ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA','ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE']


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_lithology_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_lithology import PLT_LITHOLOGY_RULES,PLT_LITHOLOGY_RULES_BY_CODE,lithology_rule
from app.validation.plt_lithology_context import prepare_lithology_context
from app.validation.engine import validate_definitions
from app.utils.plt_validator import resolve_expected_lithology,normalize_lithology_group,_norm_str


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'lithology.xlsx';write_lithology(path,case)
    assert read_lithology(path,case)==case['expected'] and case==before


@pytest.mark.parametrize('probe',BASELINE['resolver_probes'])
def test_previous_catalog_resolution(probe):
    assert resolve_expected_lithology(*probe['args'],project=probe['project'])==tuple(probe['expected'])


@pytest.mark.parametrize('probe',BASELINE['group_probes'])
def test_previous_group_normalization(probe):
    assert normalize_lithology_group(probe['value'])==probe['expected']


@pytest.mark.parametrize('probe',BASELINE['text_probes'])
def test_previous_scalar_text_normalization(probe):
    assert _norm_str(probe['value'])==probe['expected']


@pytest.mark.parametrize('rule',PLT_LITHOLOGY_RULES,ids=lambda r:r.code)
def test_metadata_and_consumers(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    assert rule.enabled and rule.scope==('backend',) and rule.operations==('excel_review',)
    formats={c['format'] for c in BASELINE['cases'] for i in c['expected']['incidencias'] if i['rule_code']==rule.code}
    assert formats==({'standard'} if rule.code==CODES[4] else {'standard','compact'})


@pytest.mark.parametrize('allow',[None,0,'true'])
def test_invalid_intrusive_policy(allow):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_LITHOLOGY_RULES[0],parameters={'allow_intrusive':allow})])


def base_case(fmt='standard',project='ferrobamba'):
    case=deepcopy(next(c for c in BASELINE['cases'] if c['format']==fmt and c['project']==project))
    case.pop('expected');return case


def failing_case(rule,fmt):
    case=base_case(fmt)
    if rule.code in CODES[:3]:case['values'][rule.field]='BAD'
    elif rule.code==CODES[3]:case['values'].update(litologia_1='BAD',litologia_2='BAD',litologia_3='BAD')
    else:case['values']['tipo_litologico']='BAD'
    return case


CONSUMERS=[(r,fmt) for r in PLT_LITHOLOGY_RULES for fmt in (['standard'] if r.code==CODES[4] else ['standard','compact'])]


@pytest.mark.parametrize('rule,fmt',CONSUMERS,ids=[r.code+'-'+fmt for r,fmt in CONSUMERS])
def test_activation_keeps_context_and_other_issues(rule,fmt,tmp_path,monkeypatch):
    case=failing_case(rule,fmt);path=tmp_path/'lithology.xlsx';write_lithology(path,case)
    expected=read_lithology(path,case);assert any(i['rule_code']==rule.code for i in expected['incidencias'])
    expected['incidencias']=[i for i in expected['incidencias'] if i['rule_code']!=rule.code]
    for summary in expected['resumen_por_celda'].values():summary['alertas']-=1
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    assert read_lithology(path,case)==expected


@pytest.mark.parametrize('rule,fmt',CONSUMERS,ids=[r.code+'-'+fmt for r,fmt in CONSUMERS])
def test_severity_in_diagnostic(rule,fmt,tmp_path,monkeypatch):
    case=failing_case(rule,fmt);path=tmp_path/'lithology.xlsx';write_lithology(path,case)
    expected=read_lithology(path,case)
    for issue in expected['incidencias']:
        if issue['rule_code']==rule.code:issue['tipo_incidencia']='ADVERTENCIA'
    for summary in expected['resumen_por_celda'].values():summary['alertas']-=1;summary['advertencias']+=1
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity='ADVERTENCIA'))
    assert read_lithology(path,case)==expected


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('project',['ferrobamba','chalco'])
def test_intrusive_parameter_reaches_membership(fmt,project,tmp_path,monkeypatch):
    context=prepare_lithology_context(project);value=sorted(context.intrusive_codes-context.valid_codes)[0]
    r=PLT_LITHOLOGY_RULES[1];case=base_case(fmt,project);case['values']['litologia_2']=value
    path=tmp_path/'lithology.xlsx';write_lithology(path,case)
    assert any(i['rule_code']==r.code for i in read_lithology(path,case)['incidencias'])
    monkeypatch.setitem(PLT_LITHOLOGY_RULES_BY_CODE,r.code,replace(r,parameters={'allow_intrusive':True}))
    assert not any(i['rule_code']==r.code for i in read_lithology(path,case)['incidencias'])


@pytest.mark.parametrize('project',['ferrobamba','chalco'])
def test_context_sets_are_immutable_and_not_column_specific(project):
    context=prepare_lithology_context(project)
    assert isinstance(context.valid_codes,frozenset) and isinstance(context.intrusive_codes,frozenset)
    from app.core.catalogs import PROJECT_GEOLOGY_CONFIG
    entry=PROJECT_GEOLOGY_CONFIG[project]['catalog'][0]
    assert all(_norm_str(entry['lito'+str(n)]) in context.valid_codes for n in [1,2,3])


def test_shared_lithology_category_requires_consistent_severity(monkeypatch):
    first=PLT_LITHOLOGY_RULES[0];cat=registry.CATEGORIES_REGISTRY_PLT[first.category_code]
    assert all(r.category_code==first.category_code for r in PLT_LITHOLOGY_RULES[:3])
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,first.code,replace(first,severity='ADVERTENCIA'))
    with pytest.raises(ValueError,match='explicit report policy'):registry.get_plt_category_severity(cat)
    for r in PLT_LITHOLOGY_RULES[:3]:monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,r.code,replace(r,severity='ADVERTENCIA'))
    assert registry.get_plt_category_severity(cat)=='ADVERTENCIA'


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_exported_shared_category_uses_consistent_policy(fmt,tmp_path,monkeypatch):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    for r in PLT_LITHOLOGY_RULES[:3]:monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,r.code,replace(r,severity='ADVERTENCIA'))
    r=PLT_LITHOLOGY_RULES[1];case=failing_case(r,fmt);path=tmp_path/'lithology.xlsx';write_lithology(path,case)
    diag=read_lithology(path,case);report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        cat=registry.CATEGORIES_REGISTRY_PLT[r.category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if cat.name in r)
        assert 'ADVERTENCIA' in row
    finally:wb.close()


def test_unused_type_catalog_descriptor_remains_pending():
    code='ERR_PLT_TIPO_LITOLOGICO_CATALOGO'
    assert vars(registry.RULES_REGISTRY_PLT[code])==BASELINE['untouched']
    assert code not in registry.MIGRATED_RULES_PLT_BY_CODE
    assert not any(i['rule_code']==code for c in BASELINE['cases'] for i in c['expected']['incidencias'])


def test_factory_inactive_by_default():
    r=lithology_rule(code='NEW',field='lito',category='CAT_NEW',columns=('Lito',),kind='plt_lithology_member',template='Invalid',category_template='Invalid',parameters={'allow_intrusive':False})
    validate_definitions([r]);assert not r.enabled
