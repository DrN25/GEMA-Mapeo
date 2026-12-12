"""Golden characterization of structural relations and downstream geometry."""
from copy import deepcopy
import json
from pathlib import Path

import pytest

from app.validation.predicates import validate_structural_row
from app.validation.registry import RULES_REGISTRY

BASELINE = json.loads((Path(__file__).parent / 'fixtures/structure_relations_before_ssot.json').read_text(encoding='utf-8'))


@pytest.mark.parametrize('scenario', BASELINE['scenarios'])
def test_legacy_structural_callbacks_and_role_text(scenario):
    row = deepcopy(scenario['row'])
    calls = []
    validate_structural_row(row, scenario['length'],
                            lambda col, val, code, **kwargs: calls.append([col, val, code, kwargs]),
                            parent_coords=scenario['coords'])
    assert calls == scenario['expected']
    formatted = []
    for _, _, code, kwargs in calls:
        rule = RULES_REGISTRY[code]
        formatted.append([code, rule.format_message(True, **kwargs), rule.format_message(False, **kwargs),
                          rule.recommendation_template.format(**kwargs) if rule.recommendation_template else ''])
    assert formatted == scenario['formatted']
    assert row == scenario['row']


def test_legacy_registry_order():
    assert list(RULES_REGISTRY) == BASELINE['registry_order']



from dataclasses import replace
from app.validation.contracts import EvaluationContext
from app.validation.definitions.structure_relations import STRUCTURE_RELATION_RULES, STRUCTURE_RELATION_RULES_BY_CODE
from app.validation.registry import MIGRATED_RULES_BY_CODE, CATEGORIES_REGISTRY, GEOMECHANICAL_THRESHOLDS
from app.validation.engine import evaluate, validate_definitions
from app.validation.service import evaluate_window, catalog_data


@pytest.mark.parametrize('rule',STRUCTURE_RELATION_RULES,ids=lambda r:r.code)
def test_every_rule_preserves_metadata_and_has_characterized_failure(rule):
    assert any(call[2]==rule.code for case in BASELINE['scenarios'] for call in case['expected'])
    actual=RULES_REGISTRY[rule.code]
    observed={attr:getattr(actual,attr) for attr in BASELINE['metadata'][rule.code]}
    assert json.loads(json.dumps(observed))==BASELINE['metadata'][rule.code]
    assert MIGRATED_RULES_BY_CODE[rule.code] is rule
    cat=next(r for r in catalog_data()['rules'] if r['id']==rule.code)
    assert cat['parameters']==rule.parameters
    assert cat['severity']==rule.severity
    assert CATEGORIES_REGISTRY[rule.category_code].name==BASELINE['categories'][rule.category_code]


@pytest.mark.parametrize('operation',['window_preview','window_save','import_save'])
def test_real_service_matches_frozen_ui_relations_fixture(operation):
    fixture_path=Path(__file__).parents[2]/'tests/fixtures/ssot_structure_relations_preview.json'
    fixture=json.loads(fixture_path.read_text(encoding='utf-8'))
    data=deepcopy(fixture['draft']);before=deepcopy(data)
    bad=evaluate_window(data,operation=operation)
    assert bad['issues']==fixture['invalid']['issues']
    assert set(fixture['target_rule_ids']) <= {i['rule_id'] for i in bad['issues']}
    assert not bad['can_save']
    clean=evaluate_window(fixture['validDraft'],operation=operation)
    assert clean['issues']==fixture['valid']['issues']==[] and clean['can_save']
    assert data==before


def test_tolerance_and_aperture_units_are_parameters():
    rule=STRUCTURE_RELATION_RULES_BY_CODE['ERR_DISTANCIA_ESTRUCTURA_EXCEDE_CELDA']
    ctx=EvaluationContext({rule.field:10.521},{},length=10.49)
    assert evaluate(rule,ctx)
    changed=replace(rule,parameters={**rule.parameters,'tolerance':.04})
    validate_definitions([changed]);assert not evaluate(changed,ctx)
    assert GEOMECHANICAL_THRESHOLDS['ESTRUCTURA_DISTANCIA_TOLERANCIA']==rule.parameters['tolerance']
    assert str(rule.parameters['tolerance']) in rule.technical_formula
    aperture=STRUCTURE_RELATION_RULES_BY_CODE['ERR_ABERTURA_EXCEDE_CELDA']
    ctx=EvaluationContext({'ABERTURA mm.':1001,'structure_type':'F'},{},length=1)
    assert evaluate(aperture,ctx)
    changed=replace(aperture,parameters={**aperture.parameters,'scale':2000})
    validate_definitions([changed]);assert not evaluate(changed,ctx)


@pytest.mark.parametrize('kind,parameters',[
    ('structure_negative',{'ignore':None}),('structure_negative',{'ignore':[float('nan')]}),
    ('structure_thickness',{'except_types':[1]}),('structure_thickness',{'except_types':None}),('structure_aperture',{'except_types':['F'],'scale':0}),('structure_aperture',{'except_types':None,'scale':1}),
    ('structure_aperture',{'except_types':['F'],'scale':float('inf')}),
    ('structure_dip',{'min':90,'max':0}),('structure_dip',{'min':0,'max':float('nan')}),
    ('structure_integer',{'extra':1}),('structure_distance',{'ignore':[-1],'tolerance':-.1}),
    ('structure_distance',{'ignore':[-1],'tolerance':True}),
])
def test_invalid_relation_configuration_is_rejected(kind,parameters):
    rule=next(r for r in STRUCTURE_RELATION_RULES if r.kind==kind)
    with pytest.raises(ValueError):validate_definitions([replace(rule,parameters=parameters)])


def test_real_excel_preserves_relation_diagnostics_and_policy(tmp_path,monkeypatch):
    import pandas as pd
    from app.validation.excel import validate_bulk_excel
    row={'CELDA':'TEST-RELATIONS','TIPO':'JN','Dist.Celda':10.49,'ESPESOR mm.':-2,'ABERTURA mm.':-3,
         'CONTINUIDAD m.':-2,'ESPACIAMIENTO m.':-2,'DIP_ESTRUC':91,'NUMERO DE ESTRUCTURAS':1.5,'Dist. de estr.':11}
    source=tmp_path/'relations.xlsx';output=tmp_path/'diag.json';pd.DataFrame([row]).to_excel(source,index=False)
    validate_bulk_excel(str(source),str(output));diag=json.loads(output.read_text(encoding='utf-8'))
    code='ERR_DISTANCIA_ESTRUCTURA_EXCEDE_CELDA';by_code={i['rule_code']:i for i in diag['incidencias']}
    assert by_code[code]['tipo_incidencia']=='ALERTA'
    assert by_code['ERR_ESPESOR_SUPERIOR_ABERTURA']['tipo_incidencia']=='ALERTA'
    assert by_code['ERR_NUMERO_ESTRUCTURAS_DECIMAL']['tipo_incidencia']=='ALERTA'
    monkeypatch.setitem(MIGRATED_RULES_BY_CODE,code,replace(MIGRATED_RULES_BY_CODE[code],severity='ADVERTENCIA'))
    validate_bulk_excel(str(source),str(output));diag=json.loads(output.read_text(encoding='utf-8'))
    assert next(i for i in diag['incidencias'] if i['rule_code']==code)['tipo_incidencia']=='ADVERTENCIA'


def test_geometry_tail_still_emits_its_unmigrated_diagnostics():
    codes={call[2] for case in BASELINE['scenarios'] for call in case['expected']}
    assert {'ERR_COORD_ESTRUCTURA_FUERA_DE_CELDA','ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO'}<=codes
