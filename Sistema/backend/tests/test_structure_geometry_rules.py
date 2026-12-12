"""Golden characterization of the complete structural validation callback stream."""
from copy import deepcopy
import json
from pathlib import Path
import pytest
from app.validation.predicates import validate_structural_row
from app.validation.registry import RULES_REGISTRY, CATEGORIES_REGISTRY

BASELINE = json.loads((Path(__file__).parent / 'fixtures/structure_geometry_before_ssot.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('scenario', BASELINE['scenarios'])
def test_complete_structural_callbacks_and_text(scenario):
    row = deepcopy(scenario['row'])
    calls = []
    validate_structural_row(row, scenario['length'], lambda col, val, code, **kw: calls.append([col, val, code, kw]), parent_coords=scenario['coords'])
    assert calls == scenario['expected']
    formatted = []
    for _, _, code, kw in calls:
        rule = RULES_REGISTRY[code]
        formatted.append([code, rule.format_message(True, **kw), rule.format_message(False, **kw), rule.recommendation_template.format(**kw) if rule.recommendation_template else ''])
    assert formatted == scenario['formatted']
    assert row == scenario['row']

def test_geometry_metadata_and_registry_order():
    assert list(RULES_REGISTRY) == BASELINE['registry_order']
    for code, metadata in BASELINE['metadata'].items():
        assert json.loads(json.dumps(vars(RULES_REGISTRY[code]))) == metadata
    for code, metadata in BASELINE['categories'].items():
        assert vars(CATEGORIES_REGISTRY[code]) == metadata


from dataclasses import replace
from app.validation.contracts import EvaluationContext
from app.validation.definitions.structure_geometry import STRUCTURE_GEOMETRY_RULES
from app.validation.engine import evaluate, validate_definitions
from app.validation.evaluators.structure_geometry import prepare_geometry
from app.validation.registry import MIGRATED_RULES_BY_CODE, GEOMECHANICAL_THRESHOLDS
from app.validation.service import evaluate_window, catalog_data


@pytest.mark.parametrize('rule',STRUCTURE_GEOMETRY_RULES,ids=lambda r:r.code)
def test_each_geometry_id_preserves_scope_metadata_and_failure_coverage(rule):
    assert MIGRATED_RULES_BY_CODE[rule.code] is rule
    assert any(call[2]==rule.code for case in BASELINE['scenarios'] for call in case['expected'])
    assert rule.scope==('backend',) and rule.operations==('excel_review',)
    catalog=next(r for r in catalog_data()['rules'] if r['id']==rule.code)
    assert catalog['parameters']==rule.parameters
    assert catalog['severity']==rule.severity
    assert catalog['views']==['carga_revision']
    assert GEOMECHANICAL_THRESHOLDS['ESTRUCTURA_COORD_TOLERANCIA']==rule.parameters['tolerance']


@pytest.mark.parametrize('rule',STRUCTURE_GEOMETRY_RULES,ids=lambda r:r.code)
def test_strict_configured_tolerance(rule):
    at=EvaluationContext({'orthogonal_distance':.3,'analytic_distance':.3},{})
    over=EvaluationContext({'orthogonal_distance':.3000001,'analytic_distance':.3000001},{})
    assert not evaluate(rule,at)
    assert evaluate(rule,over)
    changed=replace(rule,parameters={'tolerance':.31})
    validate_definitions([changed]);assert not evaluate(changed,over)


@pytest.mark.parametrize('tolerance',[-.1,True,None,'0.3',float('nan'),float('inf')])
def test_invalid_geometry_configuration_is_rejected(tolerance):
    with pytest.raises(ValueError):validate_definitions([replace(STRUCTURE_GEOMETRY_RULES[0],parameters={'tolerance':tolerance})])


def test_parent_context_and_unclamped_line_are_explicit():
    row={'X':20,'Y':1,'Z':1};before=deepcopy(row)
    values=prepare_geometry(row,20,(0,1,1,10,1,1))
    assert values['orthogonal_distance']==0
    assert values['analytic_distance']==0
    assert values['calculated']==(20,1,1)
    assert row==before
    assert prepare_geometry(row,20,None)['orthogonal_distance'] is None
    assert prepare_geometry(row,20,(1,1,1,1,1,1))['orthogonal_distance'] is None
    # Normalized lookup preserves a lower-case zero unless an exact uppercase alias shadows it.
    assert prepare_geometry({'x':5,'y':0,'z':1},5,(0,1,1,10,1,1))['orthogonal_distance']==1
    assert prepare_geometry({'x':5,'y':0,'Y':None,'z':1},5,(0,1,1,10,1,1))['orthogonal_distance'] is None
    assert prepare_geometry({'X':5,'Y':0,'Z':1},5,(0,1,1,10,1,1))['orthogonal_distance']==1


def test_heavy_geometry_is_prepared_once_for_both_rules(monkeypatch):
    from app.validation.evaluators import structure_geometry as geometry
    original=geometry.prepare_geometry;calls=[]
    def counted(*args):
        calls.append(args);return original(*args)
    monkeypatch.setattr(geometry,'prepare_geometry',counted)
    result=[]
    validate_structural_row({'TIPO':'JN','Dist. de estr.':5,'X':5,'Y':2,'Z':1},10,
                            lambda col,val,code,**kw:result.append(code),parent_coords=(0,1,1,10,1,1))
    assert len(calls)==1
    assert {r.code for r in STRUCTURE_GEOMETRY_RULES} <= set(result)


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_window_operations_do_not_activate_excel_only_geometry(operation):
    path=Path(__file__).parents[2]/'tests/fixtures/ssot_structure_preview.json'
    draft=deepcopy(json.loads(path.read_text(encoding='utf-8'))['validDraft'])
    draft['joints'][0].update(x=791005,y=8420001,z=4000)
    result=evaluate_window(draft,operation=operation)
    assert not {r.code for r in STRUCTURE_GEOMETRY_RULES}.intersection(i['rule_id'] for i in result['issues'])


def test_actual_excel_supplies_parent_coordinates_and_uses_definition_policy(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    row={'CELDA':'TEST-GEOMETRY','TIPO':'JN','Dist.Celda':10,'Dist. de estr.':5,
         'ESTE_FROM':791000,'NORTE_FROM':8420000,'COTA_FROM':4000,
         'ESTE_TO':791010,'NORTE_TO':8420000,'COTA_TO':4000,
         'x':791005,'y':8420001,'z':4000}
    source=tmp_path/'geometry.xlsx';output=tmp_path/'diag.json'
    pd.DataFrame([row]).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output));diag=json.loads(output.read_text(encoding='utf-8'))
    by_code={i['rule_code']:i for i in diag['incidencias']}
    line='ERR_COORD_ESTRUCTURA_FUERA_DE_CELDA';point='ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO'
    assert by_code[line]['tipo_incidencia']=='ALERTA'
    assert by_code[point]['tipo_incidencia']=='ADVERTENCIA'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,point,replace(MIGRATED_RULES_BY_CODE[point],severity='CRITICA'))
    validate_bulk_excel(str(source),str(output));diag=json.loads(output.read_text(encoding='utf-8'))
    assert next(i for i in diag['incidencias'] if i['rule_code']==point)['tipo_incidencia']=='ALERTA'


def test_tolerance_text_preserves_original_labels_without_truncation():
    from app.validation.thresholds import tolerance_text
    assert tolerance_text(.3)=='0.30'
    assert tolerance_text(.305)=='0.305'


def test_ui_catalog_fixture_projects_the_public_geometry_contract():
    fixture=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_geometry_catalog.json').read_text(encoding='utf-8'))
    catalog={r['id']:r for r in catalog_data()['rules']}
    for entry in fixture['rules']:
        current=deepcopy(catalog[entry['id']])
        current['message_template']=RULES_REGISTRY[entry['id']].observation_template
        assert current==entry
