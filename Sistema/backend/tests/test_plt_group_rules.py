"""PLT group order/count/duplicate regression through both Excel formats."""
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import json
import openpyxl
import pytest
from test_plt_catalog_rules import write_input,read_input,PLT_CANONICAL_COLUMNS

CODES=['WRN_PLT_SECUENCIA_DESORDEN','WRN_PLT_CELDA_INCOMPLETA','WRN_PLT_CELDA_EXCEDENTE','ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA']


def write_groups(path,case):
    write_input(path,dict(format=case['format'],direction='Pa',fracture='M'))
    wb=openpyxl.load_workbook(path);ws=wb.active
    start=3 if case['format']=='standard' else 6
    template=[c.value for c in ws[start]]
    for index,row in enumerate(case['rows']):
        if index:ws.append(template)
        sample=row.get('sample');cell=row.get('cell','CELL')
        code=row.get('code',str(cell or 'CELL')+str(sample or ''))
        if case['format']=='standard':
            values=dict(celda_mapeo=cell,muestra=sample,codigo_muestra=code,fecha_ensayo=row.get('date','2026-01-02'))
            keys=list(PLT_CANONICAL_COLUMNS)
            for key,value in {**values,**row.get('values',{})}.items():ws.cell(start+index,keys.index(key)+1).value=value
            for field,value in [('este',791000+index),('norte',8420000+index),('elevacion',4000+index)]:
                ws.cell(start+index,keys.index(field)+1).value=value
        else:
            ws.cell(start+index,1).value=cell;ws.cell(start+index,2).value=code
            for col,value in [(6,791000+index),(7,8420000+index),(8,4000+index)]:ws.cell(start+index,col).value=value
            for key,value in row.get('values',{}).items():
                col={'fuerza_p':16,'is50_mpa':22,'ucs_mpa':23,'ancho_w':13}[key]
                ws.cell(start+index,col).value=value
    wb.save(path);wb.close()


BASELINE=json.loads((Path(__file__).parent/'fixtures/plt_groups_before_ssot.json').read_text(encoding='utf-8'))
from app.core import rules_plt as registry
from app.validation.definitions.plt_groups import PLT_GROUP_RULES,PLT_GROUP_RULES_BY_CODE,group_rule,validate_group_policy,CANONICAL_SAMPLE_SEQUENCE
from app.validation.definitions.plt_identity import VALID_SAMPLE_LETTERS
from app.validation.engine import evaluate,validate_definitions
from app.validation.contracts import EvaluationContext


@pytest.mark.parametrize('case',BASELINE['cases'])
def test_complete_previous_diagnostic(case,tmp_path):
    before=deepcopy(case);path=tmp_path/'groups.xlsx';write_groups(path,case)
    assert read_input(path,case['format'])==case['expected']
    assert case==before


@pytest.mark.parametrize('rule',PLT_GROUP_RULES,ids=lambda r:r.code)
def test_metadata_and_consumers(rule):
    assert vars(registry.RULES_REGISTRY_PLT[rule.code])==BASELINE['metadata'][rule.code]
    assert vars(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==BASELINE['categories'][rule.category_code]
    assert rule.enabled and rule.scope==(('backend','frontend') if rule.code in ('WRN_PLT_SECUENCIA_DESORDEN','ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA') else ('backend',))
    assert rule.operations==(('excel_review','plt_preview','plt_save') if rule.code in ('WRN_PLT_SECUENCIA_DESORDEN','ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA') else ('excel_review',))
    assert {c['format'] for c in BASELINE['cases'] for i in c['expected']['incidencias'] if i['rule_code']==rule.code}=={'standard','compact'}


@pytest.mark.parametrize('sequence',[[],None,['A','A'],['a'],['AB'],[True]])
def test_invalid_sequence(sequence):
    with pytest.raises(ValueError):validate_definitions([replace(PLT_GROUP_RULES[0],parameters={'sequence':sequence})])


def test_family_requires_shared_sequence():
    rules=list(PLT_GROUP_RULES);rules[0]=replace(rules[0],parameters={'sequence':['A','B']})
    with pytest.raises(ValueError,match='shared canonical sequence'):validate_group_policy(rules)
    assert CANONICAL_SAMPLE_SEQUENCE==tuple(VALID_SAMPLE_LETTERS)


def failing_case(code,fmt):
    seq={CODES[0]:'BACD',CODES[1]:'ABC',CODES[2]:'ABCDE',CODES[3]:'AACD'}[code]
    return dict(format=fmt,rows=[dict(sample=s) for s in seq])


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_GROUP_RULES,ids=lambda r:r.code)
def test_activation_preserves_group_status_and_other_issues(fmt,rule,tmp_path,monkeypatch):
    case=failing_case(rule.code,fmt);path=tmp_path/'groups.xlsx';write_groups(path,case)
    before=read_input(path,fmt);target=[i for i in before['incidencias'] if i['rule_code']==rule.code];assert target
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,enabled=False))
    after=read_input(path,fmt);expected=deepcopy(before)
    expected['incidencias']=[i for i in expected['incidencias'] if i['rule_code']!=rule.code]
    key='alertas' if rule.severity=='CRITICA' else 'advertencias'
    for summary in expected['resumen_por_celda'].values():summary[key]-=len(target)
    assert after==expected


@pytest.mark.parametrize('fmt',['standard','compact'])
@pytest.mark.parametrize('rule',PLT_GROUP_RULES,ids=lambda r:r.code)
@pytest.mark.parametrize('severity',['CRITICA','ADVERTENCIA','VACIO'])
def test_severity_reaches_incidents_and_all_group_counters(fmt,rule,severity,tmp_path,monkeypatch):
    case=failing_case(rule.code,fmt);path=tmp_path/'groups.xlsx';write_groups(path,case)
    before=read_input(path,fmt);expected=deepcopy(before)
    names={'ALERTA':'alertas','ADVERTENCIA':'advertencias','VACIO':'vacios'}
    old='ALERTA' if rule.severity=='CRITICA' else rule.severity
    new='ALERTA' if severity=='CRITICA' else severity
    count=0
    for issue in expected['incidencias']:
        if issue['rule_code']==rule.code:issue['tipo_incidencia']=new;count+=1
    assert count
    for summary in expected['resumen_por_celda'].values():
        summary[names[old]]-=count;summary[names[new]]+=count
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,rule.code,replace(rule,severity=severity))
    assert read_input(path,fmt)==expected
    assert registry.get_plt_category_severity(registry.CATEGORIES_REGISTRY_PLT[rule.category_code])==new


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_shared_sequence_parameter_reaches_count_and_order(fmt,tmp_path,monkeypatch):
    changed=[replace(r,parameters={'sequence':list('ABCDE')}) if 'sequence' in r.parameters else r for r in PLT_GROUP_RULES]
    validate_group_policy(changed)
    for r in changed:monkeypatch.setitem(PLT_GROUP_RULES_BY_CODE,r.code,r)
    case=dict(format=fmt,rows=[dict(sample=s) for s in 'ABCDE']);path=tmp_path/'groups.xlsx';write_groups(path,case)
    diag=read_input(path,fmt)
    assert not any(i['rule_code'] in CODES for i in diag['incidencias'])
    assert all(s['estado_secuencia']=='CORRECTO (A-B-C-D-E)' for s in diag['resumen_por_celda'].values())
    case['rows']=case['rows'][:4];write_groups(path,case)
    diag=read_input(path,fmt)
    assert any(i['rule_code']==CODES[1] for i in diag['incidencias'])
    assert all('4/5' in s['estado_secuencia'] for s in diag['resumen_por_celda'].values())


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_formula_error_keeps_priority_over_sequence_rules(fmt,tmp_path):
    case=dict(format=fmt,rows=[dict(sample=s) for s in 'AACD']);case['rows'][0]['values']={'fuerza_p':'#DIV/0!'}
    path=tmp_path/'groups.xlsx';write_groups(path,case);diag=read_input(path,fmt)
    codes=[i['rule_code'] for i in diag['incidencias']]
    assert not set(CODES[:3])&set(codes)
    assert CODES[3] in codes and 'ERR_PLT_CELDA_ANOMALA' in codes
    assert all('AN' in s['estado_secuencia'] and '#ERR' in s['estado_secuencia'] for s in diag['resumen_por_celda'].values())


def test_duplicate_predicate_is_read_only_and_ignores_empty_sample():
    r=PLT_GROUP_RULES_BY_CODE[CODES[3]];seen={'A','E'};before=set(seen)
    for sample,expected in [('A',True),('E',True),('B',False),('',False)]:
        assert evaluate(r,EvaluationContext({'sample':sample,'seen':seen},{}))==expected
    assert seen==before


@pytest.mark.parametrize('fmt',['standard','compact'])
def test_severity_in_exported_group_catalog(fmt,tmp_path,monkeypatch):
    from app.core.audit_plt_helpers import aggregate_plt_audit_metrics
    from app.services.plt_excel_exporter import export_plt_audit_to_excel
    r=PLT_GROUP_RULES_BY_CODE[CODES[1]];case=failing_case(r.code,fmt);path=tmp_path/'groups.xlsx';write_groups(path,case)
    monkeypatch.setitem(registry.MIGRATED_RULES_PLT_BY_CODE,r.code,replace(r,severity='CRITICA'))
    diag=read_input(path,fmt);report=export_plt_audit_to_excel(diag,aggregate_plt_audit_metrics(diag),diag['incidencias'])
    output=tmp_path/'report.xlsx';report.save(output)
    wb=openpyxl.load_workbook(output,read_only=True,data_only=True)
    try:
        cat=registry.CATEGORIES_REGISTRY_PLT[r.category_code]
        sheet=next(ws for ws in wb.worksheets if 'Cat' in ws.title)
        row=next(r for r in sheet.iter_rows(values_only=True) if cat.name in r)
        assert 'ALERTA' in row
    finally:wb.close()


def test_factory_inactive_and_text_from_sequence():
    r=group_rule(code='NEW',category='CAT_NEW',columns=('Cell',),kind='plt_group_short',
                 template='Required {required_count}: {canonical_text}',category_template='{required_count}',parameters={'sequence':list('ABCDE')})
    validate_definitions([r])
    assert not r.enabled and r.message=='Required 5: A-B-C-D-E' and r.description=='5'
