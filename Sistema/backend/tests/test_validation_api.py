"""Run in isolation: substitutes DB/auth modules BEFORE importing real routers.

The strict fake session raises on any access. No engine, dotenv, SQL connection
or application startup is imported by this fixture.
"""
import importlib
import sys
import types
from pathlib import Path
import pytest
from fastapi import FastAPI, Header, HTTPException
from pydantic import ValidationError
from sqlalchemy.orm import declarative_base


def identity_request(validation, **payload):
    # Old boundary tests keep isolating their original field after the contract expands.
    blank={'value':None,'display':''}
    specimen={field:dict(blank) for field in ('espesor_d','longitud_l','ancho_w1','ancho_w2','raw_de')}
    material={field:{'text':'','falsy':True} for field in ('litologia_1','litologia_2','litologia_3','model2022')}
    material['factor_conversion_k']=dict(blank)
    payload['rows']=[{'specimen':specimen,'material':material,**row} for row in payload.get('rows',[])]
    return validation.PltIdentityRequest(catalog_ready=False,**payload)


@pytest.fixture
def client(monkeypatch):
    class NoDatabase:
        def __getattr__(self,name):
            raise AssertionError(f'Validation reached the database: {name}')
    def get_db():yield NoDatabase()
    def no_session(*args,**kwargs):raise AssertionError('SessionLocal called')
    fake=types.ModuleType('app.database')
    fake.Base=declarative_base();fake.get_db=get_db;fake.SessionLocal=no_session
    monkeypatch.setitem(sys.modules,'app.database',fake)
    auth=types.ModuleType('app.auth.dependencies')
    def get_user(authorization: str | None=Header(None)):
        if authorization != 'Bearer test':raise HTTPException(401,'Authentication required')
        return types.SimpleNamespace(usuario='test')
    auth.get_current_user=get_user;auth.require_role=lambda roles:get_user
    monkeypatch.setitem(sys.modules,'app.auth.dependencies',auth)
    # routers/__init__.py eagerly imports unrelated report/PLT routers.
    package=types.ModuleType('app.routers')
    package.__path__=[str(Path(__file__).parents[1]/'app/routers')]
    monkeypatch.setitem(sys.modules,'app.routers',package)
    # Fresh modules are needed when fixtures run more than once.
    for name in ('app.models','app.routers.ventanas','app.routers.importador','app.routers.validation'):
        monkeypatch.delitem(sys.modules,name,raising=False)
    app=FastAPI()
    for name in ('validation','ventanas','importador'):
        mod=importlib.import_module('app.routers.'+name)
        app.include_router(mod.router,prefix='/api')
    validation=importlib.import_module('app.routers.validation')
    windows=importlib.import_module('app.routers.ventanas')
    importer=importlib.import_module('app.routers.importador')
    # Call the real handlers and Pydantic contracts directly. Windows sandbox
    # denies the loopback socketpair needed even by an in-process TestClient.
    yield types.SimpleNamespace(app=app, validation=validation, windows=windows,
        importer=importer, db=NoDatabase(), user=get_user('Bearer test'))


AUTH={'Authorization':'Bearer test'}


def test_preview_needs_auth_and_returns_correlated_results(client):
    payload={'request_id':'7','draft_revision':7,'windows':[{'header':{},'joints':[]}]}
    route=next(r for r in client.validation.router.routes if getattr(r,'path','')=='/validation/windows/preview')
    assert route.dependant.dependencies  # Authentication dependency is registered.
    data=client.validation.preview(client.validation.PreviewRequest(**payload),user=client.user)
    assert data['draft_revision']==7
    assert data['request_id']=='7'
    assert data['windows'][0]['can_save'] is False


def test_invalid_save_rejected_before_any_database_access(client):
    with pytest.raises(HTTPException) as error:
        client.windows.save_ventana(client.windows.schemas.VentanaSaveSchema(codigo='INVALID'),db=client.db,current_user=client.user)
    assert error.value.status_code==422
    assert error.value.detail['code']=='VALIDATION_FAILED'


def test_invalid_import_rejected_before_any_database_access(client):
    payload=client.importer.ImportExecuteSchema(celdas=[{
        'codigo_original':'X','codigo_final':'X','excel_data':{},'estructuras':[]}])
    with pytest.raises(HTTPException) as error:
        client.importer.execute_import_excel(payload,db=client.db,current_user=client.user)
    assert error.value.status_code==422
    assert error.value.detail['code']=='VALIDATION_FAILED'


def test_catalog_scope_version_and_active_state(client):
    data=client.validation.get_rules(view='mapeo_ventana',active_only=True,user=client.user)
    assert data['ruleset_version'].startswith('mapeo-v1.')
    assert all(r['enabled'] and 'mapeo_ventana' in r['views'] for r in data['rules'])
    assert data['required_fields']['header']


def test_preview_limits_and_scalar_types(client):
    for windows in ([],[{'header':{}}]*21,[{'header':{'altura':{'bad':'object'}}}]):
        with pytest.raises(ValidationError):
            client.validation.PreviewRequest(windows=windows)


def test_geometry_catalog_preserves_excel_only_scope_and_public_payload(client):
    ids={'ERR_COORD_ESTRUCTURA_FUERA_DE_CELDA','ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO'}
    preview=client.validation.get_rules(view='mapeo_ventana',active_only=True,user=client.user)
    assert not ids.intersection(r['id'] for r in preview['rules'])
    report=client.validation.get_rules(view='carga_revision',active_only=True,user=client.user)
    rules={r['id']:r for r in report['rules'] if r['id'] in ids}
    assert set(rules)==ids
    for rule in rules.values():
        assert rule['scope']==['backend']
        assert rule['operations']==['excel_review']
        assert rule['views']==['carga_revision']
        assert rule['fields']==['x','y','z']
        assert rule['enabled']
        assert rule['message_template']
    assert rules['ERR_COORD_ESTRUCTURA_FUERA_DE_CELDA']['severity']=='CRITICA'
    assert rules['ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO']['severity']=='ADVERTENCIA'



def test_plt_catalog_preview_is_authenticated_partial_and_correlated(client):
    route=next(r for r in client.validation.router.routes if getattr(r,'path','')=='/validation/plt/catalogs/preview')
    assert route.dependant.dependencies
    payload=client.validation.PltCatalogRequest(request_id='plt-3',draft_revision=3,rows=[{'tipo_fractura':'BAD','direccion_rotura':'BAD'}])
    result=client.validation.preview_plt_catalogs(payload,user=client.user)
    assert result['request_id']=='plt-3' and result['draft_revision']==3 and result['row_count']==1
    assert len(result['issues'])==2 and 'can_save' not in result
    catalog=client.validation.get_plt_catalogs(user=client.user)
    assert {r['id'] for r in catalog['rules']}==set(result['coverage'])


@pytest.mark.parametrize('payload',[{'operation':'excel_review'},{'rows':[{}]*10001},
    {'rows':[{'tipo_fractura':{'bad':'object'}}]},{'rows':[{'direccion_rotura':5}]},
    {'rows':[{'direccion_rotura':'X'*257}]}])
def test_plt_catalog_preview_input_limits(client,payload):
    with pytest.raises(ValidationError):client.validation.PltCatalogRequest(**payload)



def test_plt_positive_preview_auth_correlation_and_partial_coverage(client):
    route=next(r for r in client.validation.router.routes if getattr(r,'path','')=='/validation/plt/positive/preview')
    assert route.dependant.dependencies
    request=client.validation.PltPositiveRequest(request_id='p4',draft_revision=4,rows=[{'espesor_d':{'value':0,'display':'0'}}])
    result=client.validation.preview_plt_positive(request,user=client.user)
    assert result['request_id']=='p4' and result['draft_revision']==4 and result['row_count']==1
    assert result['issues'][0]['ruleId']=='PLT_DIMENSION_NO_POSITIVA' and 'can_save' not in result


@pytest.mark.parametrize('value',[True,'0',float('inf'),float('nan'),{'bad':'object'}])
def test_plt_positive_requires_finite_prepared_numbers(client,value):
    with pytest.raises(ValidationError):client.validation.PltPositiveRequest(rows=[{'espesor_d':{'value':value}}])



def test_plt_load_preview_auth_correlation_and_warning_policy(client):
    route=next(r for r in client.validation.router.routes if getattr(r,'path','')=='/validation/plt/load/preview')
    assert route.dependant.dependencies
    request=client.validation.PltLoadRequest(request_id='load5',draft_revision=5,operation='plt_save',rows=[{'fuerza_p':{'value':65,'display':'65'},'observation_blank':False}])
    result=client.validation.preview_plt_load(request,user=client.user)
    assert result['request_id']=='load5' and result['draft_revision']==5 and result['row_count']==1
    assert result['issues'][0]['ruleId']=='PLT_CARGA_P_VERIFICACION' and result['issues'][0]['type']=='ADVERTENCIA'
    assert 'can_save' not in result


@pytest.mark.parametrize('row',[{}, {'observation_blank':None},{'observation_blank':'true'},{'observation_blank':1}])
def test_plt_load_requires_explicit_observation_preparation(client,row):
    with pytest.raises(ValidationError):client.validation.PltLoadRequest(rows=[row])


def test_plt_observation_contract_preserves_legacy_vacio_identity(client):
    request=client.validation.PltLoadRequest(rows=[{'fuerza_p':{'value':65,'display':'65'},'observation_blank':True}])
    result=client.validation.preview_plt_load(request,user=client.user)
    issue=next(i for i in result['issues'] if i['fieldId']=='plt-observaciones-0')
    assert issue['ruleId']=='CAMPO_OBLIGATORIO_VACIO' and issue['type']=='VACIO'
    assert 'ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P' in result['coverage']



def test_identity_preview_is_authenticated_partial_and_correlated(client):
    route=next(r for r in client.validation.router.routes if getattr(r,'path','')=='/validation/plt/identity/preview')
    assert route.dependant.dependencies
    request=identity_request(client.validation,mapping_header=None,request_id='i6',draft_revision=6,rows=[{'cell':'CELL','sample':'E','code':'BAD','group_key':'CELL','display_cell':'CELL','coordinate_text':{'este':'','norte':'','elevacion':''},'coordinates':{'este':{'value':None,'display':''},'norte':{'value':None,'display':''},'elevacion':{'value':None,'display':''}}}])
    result=client.validation.preview_plt_identity(request,user=client.user)
    assert result['request_id']=='i6' and result['draft_revision']==6 and len([i for i in result['issues'] if i['ruleId'] in ('PLT_MUESTRA_INVALIDA','PLT_CODIGO_MUESTRA_SIN_GUION')])==2
    assert all(i['type']=='CRITICA' for i in result['issues']) and 'can_save' not in result


@pytest.mark.parametrize('row',[{'cell':{}},{'sample':None},{'code':5},{'code':'X'*513}])
def test_identity_preview_rejects_unprepared_or_oversize_strings(client,row):
    with pytest.raises(ValidationError):identity_request(client.validation,mapping_header=None,rows=[{'group_key':'CELL','display_cell':'CELL','coordinate_text':{'este':'','norte':'','elevacion':''},'coordinates':{'este':{'value':None,'display':''},'norte':{'value':None,'display':''},'elevacion':{'value':None,'display':''}},**row}])


@pytest.mark.parametrize('row',[{'cell':'CELL'},{'group_key':None,'display_cell':'CELL'},{'group_key':'CELL','display_cell':False}])
def test_sample_batch_requires_explicit_group_context(client,row):
    coordinates={field:{'value':None,'display':''} for field in ('este','norte','elevacion')}
    with pytest.raises(ValidationError):identity_request(client.validation,mapping_header=None,rows=[{'coordinate_text':{'este':'','norte':'','elevacion':''},'coordinates':coordinates,**row}])


def test_sample_batch_coverage_includes_existing_ui_groups(client):
    request=identity_request(client.validation,mapping_header=None,rows=[{'cell':'CELL','sample':'A','code':'CELLA','group_key':'CELL','display_cell':'CELL','coordinate_text':{'este':'','norte':'','elevacion':''},'coordinates':{'este':{'value':None,'display':''},'norte':{'value':None,'display':''},'elevacion':{'value':None,'display':''}}}])
    result=client.validation.preview_plt_identity(request,user=client.user)
    assert 'PLT_MUESTRAS_CANTIDAD_ABCD' in result['coverage']
    assert next(i for i in result['issues'] if i['ruleId']=='PLT_MUESTRAS_CANTIDAD_ABCD')['type']=='CRITICA'
    assert 'can_save' not in result


@pytest.mark.parametrize('coordinates',[None,{}, {'este':{},'norte':{}},
    {'este':{'value':'1'},'norte':{},'elevacion':{}},
    {'este':{'value':True},'norte':{},'elevacion':{}},
    {'este':{'value':float('inf')},'norte':{},'elevacion':{}},
    {'este':{'display':5},'norte':{},'elevacion':{}}])
def test_sample_batch_requires_explicit_finite_coordinate_context(client,coordinates):
    with pytest.raises(ValidationError):
        identity_request(client.validation,mapping_header=None,rows=[{'group_key':'CELL','display_cell':'CELL','coordinate_text':{'este':'','norte':'','elevacion':''},'coordinates':coordinates}])


def test_sample_batch_cannot_omit_coordinate_context(client):
    with pytest.raises(ValidationError):
        identity_request(client.validation,mapping_header=None,rows=[{'group_key':'CELL','display_cell':'CELL','coordinate_text':{'este':'','norte':'','elevacion':''}}])


@pytest.mark.parametrize('header',[{}, {'cell_key':'CELL'}, {'cell_key':False}])
def test_sample_mapping_header_is_explicit_and_prepared(client,header):
    with pytest.raises(ValidationError):identity_request(client.validation,mapping_header=header,rows=[])


def test_sample_request_requires_explicit_header_absence(client):
    constructor=client.validation.PltIdentityRequest
    with pytest.raises(ValidationError):constructor(catalog_ready=False,rows=[])



def test_sample_batch_mapping_context_is_evaluated_at_endpoint(client):
    import json
    from pathlib import Path
    f=json.loads((Path(__file__).parents[2]/'tests/fixtures/ssot_plt_catalog_preview.json').read_text(encoding='utf-8'))
    request=identity_request(client.validation,mapping_header=f['mapping_header'],rows=f['mapping_plan_rows'],operation='plt_save')
    result=client.validation.preview_plt_identity(request,user=client.user)
    assert any(issue['ruleId']=='PLT_COORD_FUERA_FROM_TO' and issue['fieldId']=='plt-este-0' for issue in result['issues'])
    assert 'can_save' not in result


@pytest.mark.parametrize('field',['material','specimen'])
def test_final_sample_context_cannot_be_omitted(client,field):
    blank={'value':None,'display':''}
    row={'group_key':'CELL','display_cell':'CELL','coordinate_text':{'este':'','norte':'','elevacion':''},
        'coordinates':{key:blank for key in ('este','norte','elevacion')},
        'specimen':{key:blank for key in ('espesor_d','longitud_l','ancho_w1','ancho_w2','raw_de')},
        'material':{**{key:{'text':'','falsy':True} for key in ('litologia_1','litologia_2','litologia_3','model2022')},'factor_conversion_k':blank}}
    row.pop(field)
    with pytest.raises(ValidationError):client.validation.PltIdentityRequest(mapping_header=None,catalog_ready=False,rows=[row])


def test_sample_catalog_readiness_is_required_boolean(client):
    with pytest.raises(ValidationError):client.validation.PltIdentityRequest(mapping_header=None,rows=[])
    with pytest.raises(ValidationError):client.validation.PltIdentityRequest(mapping_header=None,catalog_ready='yes',rows=[])



def test_dormant_endpoint_exposes_metadata_without_activation(client):
    from app.validation.definitions.dormant_rules import DORMANT_RULES
    route=next(route for route in client.validation.router.routes if getattr(route,'path','')=='/validation/dormant')
    assert route.dependant.dependencies
    result=client.validation.get_dormant_rules(user=client.user)
    assert result['status']=='metadata_only'
    assert {item['id'] for item in result['rules']}=={rule.code for rule in DORMANT_RULES}
    assert all(not item['enabled'] and not item['executable'] and item['decision_required'] for item in result['rules'])
