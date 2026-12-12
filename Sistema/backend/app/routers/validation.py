"""Read-only validation endpoints; existing authentication may read SQL.

The validation engine itself neither opens SQL connections nor writes files.
"""
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, Query
from app.auth.dependencies import get_current_user
from app.validation.service import evaluate_window, catalog_data, ruleset_version

router = APIRouter()


Scalar = str | int | float | None


class Draft(BaseModel):
    header: dict[str, Scalar]
    joints: list[dict[str, Scalar]] = Field(default_factory=list, max_length=10000)


class PreviewRequest(BaseModel):
    request_id: str = Field(default='', max_length=100)
    draft_revision: int = 0
    project: str = Field(default='ferrobamba', pattern='^(ferrobamba|chalco)$')
    windows: list[Draft] = Field(min_length=1, max_length=20)


def campaign_year(value):
    # Read-only mapping of the existing application campaign catalog. Never use
    # the client-provided year to select a different validation policy.
    from app.validation.context import campaign_year as resolve
    return resolve(value)


@router.get('/validation/rules')
def get_rules(view: str | None = None, active_only: bool = Query(True), user=Depends(get_current_user)):
    data=catalog_data()
    data['rules']=[r for r in data['rules'] if (not active_only or r['enabled']) and (not view or view in r['views'])]
    # Existing descriptors may contain recommendations. This endpoint exposes
    # public observations only, independently of the caller's role.
    from app.validation.registry import RULES_REGISTRY
    for rule in data['rules']:
        rule['message_template']=RULES_REGISTRY[rule['id']].observation_template
    return data


@router.post('/validation/windows/preview')
def preview(data: PreviewRequest, user=Depends(get_current_user)):
    return {'request_id':data.request_id,'draft_revision':data.draft_revision,
        'ruleset_version':ruleset_version(),'status':'complete',
        'windows':[evaluate_window(w.model_dump(),project=data.project,campaign_year=campaign_year(w.header.get('campania'))) for w in data.windows]}


class PltCatalogRow(BaseModel):
    direccion_rotura: str = Field(default='',strict=True,max_length=256)
    tipo_fractura: str = Field(default='',strict=True,max_length=256)


class PltCatalogRequest(BaseModel):
    request_id: str = Field(default='',max_length=100)
    draft_revision: int = 0
    operation: str = Field(default='plt_preview',pattern='^(plt_preview|plt_save)$')
    rows: list[PltCatalogRow] = Field(default_factory=list,max_length=10000)


@router.get('/validation/plt/catalogs')
def get_plt_catalogs(user=Depends(get_current_user)):
    from app.validation.plt_preview import plt_catalog_data
    return plt_catalog_data()


@router.post('/validation/plt/catalogs/preview')
def preview_plt_catalogs(data: PltCatalogRequest,user=Depends(get_current_user)):
    from app.validation.plt_preview import evaluate_plt_catalogs
    return {'request_id':data.request_id,'draft_revision':data.draft_revision,
            **evaluate_plt_catalogs([row.model_dump() for row in data.rows],operation=data.operation)}


class PltPreparedNumber(BaseModel):
    value: float | None = Field(default=None,strict=True,allow_inf_nan=False)
    display: str = Field(default='',strict=True,max_length=256)


class PltPositiveRow(BaseModel):
    espesor_d: PltPreparedNumber = Field(default_factory=PltPreparedNumber)
    longitud_l: PltPreparedNumber = Field(default_factory=PltPreparedNumber)
    ancho_w1: PltPreparedNumber = Field(default_factory=PltPreparedNumber)
    ancho_w2: PltPreparedNumber = Field(default_factory=PltPreparedNumber)
    fuerza_p: PltPreparedNumber = Field(default_factory=PltPreparedNumber)


class PltPositiveRequest(BaseModel):
    request_id: str = Field(default='',max_length=100)
    draft_revision: int = 0
    operation: str = Field(default='plt_preview',pattern='^(plt_preview|plt_save)$')
    rows: list[PltPositiveRow] = Field(default_factory=list,max_length=10000)


@router.post('/validation/plt/positive/preview')
def preview_plt_positive(data: PltPositiveRequest,user=Depends(get_current_user)):
    from app.validation.plt_positive_preview import evaluate_plt_positive
    return {'request_id':data.request_id,'draft_revision':data.draft_revision,
            **evaluate_plt_positive([row.model_dump() for row in data.rows],operation=data.operation)}


class PltLoadRow(BaseModel):
    observation_blank: bool = Field(strict=True)
    fuerza_p: PltPreparedNumber = Field(default_factory=PltPreparedNumber)


class PltLoadRequest(PltPositiveRequest):
    rows: list[PltLoadRow] = Field(default_factory=list,max_length=10000)


@router.post('/validation/plt/load/preview')
def preview_plt_load(data: PltLoadRequest,user=Depends(get_current_user)):
    from app.validation.plt_load_preview import evaluate_plt_load
    return {'request_id':data.request_id,'draft_revision':data.draft_revision,
            **evaluate_plt_load([row.model_dump() for row in data.rows],operation=data.operation)}


class PltCoordinateContext(BaseModel):
    este: PltPreparedNumber
    norte: PltPreparedNumber
    elevacion: PltPreparedNumber


class PltCoordinateText(BaseModel):
    este: str = Field(strict=True,max_length=256)
    norte: str = Field(strict=True,max_length=256)
    elevacion: str = Field(strict=True,max_length=256)


class PltToken(BaseModel):
    text: str = Field(strict=True,max_length=1024)
    falsy: bool = Field(strict=True)


class PltMaterial(BaseModel):
    litologia_1: PltToken
    litologia_2: PltToken
    litologia_3: PltToken
    model2022: PltToken
    factor_conversion_k: PltPreparedNumber


class PltSpecimen(BaseModel):
    espesor_d: PltPreparedNumber
    longitud_l: PltPreparedNumber
    ancho_w1: PltPreparedNumber
    ancho_w2: PltPreparedNumber
    raw_de: PltPreparedNumber


class PltMappingHeader(BaseModel):
    lito_1: str = Field(default='',strict=True,max_length=1024)
    lito_2: str = Field(default='',strict=True,max_length=1024)
    lito_3: str = Field(default='',strict=True,max_length=1024)
    cell_key: str = Field(strict=True,max_length=512)
    este_from: PltPreparedNumber
    este_to: PltPreparedNumber
    norte_from: PltPreparedNumber
    norte_to: PltPreparedNumber
    cota_from: PltPreparedNumber
    cota_to: PltPreparedNumber


class PltIdentityRow(BaseModel):
    specimen: PltSpecimen
    material: PltMaterial
    coordinate_text: PltCoordinateText
    coordinates: PltCoordinateContext
    group_key: str = Field(strict=True,max_length=512)
    display_cell: str = Field(strict=True,max_length=256)
    cell: str = Field(default='',strict=True,max_length=256)
    sample: str = Field(default='',strict=True,max_length=256)
    code: str = Field(default='',strict=True,max_length=512)


class PltIdentityRequest(PltPositiveRequest):
    catalog_ready: bool = Field(strict=True)
    mapping_header: PltMappingHeader | None = Field(...)
    rows: list[PltIdentityRow] = Field(default_factory=list,max_length=10000)


@router.post('/validation/plt/identity/preview')
def preview_plt_identity(data: PltIdentityRequest,user=Depends(get_current_user)):
    from app.validation.plt_sample_preview import evaluate_plt_samples
    return {'request_id':data.request_id,'draft_revision':data.draft_revision,
            **evaluate_plt_samples([row.model_dump() for row in data.rows],operation=data.operation,mapping_header=data.mapping_header.model_dump() if data.mapping_header is not None else None,catalog_ready=data.catalog_ready)}


@router.get('/validation/dormant')
def get_dormant_rules(user=Depends(get_current_user)):
    """Explicit metadata-only state; this endpoint cannot activate a descriptor."""
    from app.validation.definitions.dormant_rules import DORMANT_RULES
    return {'ruleset_version':ruleset_version(),'status':'metadata_only','rules':[
        {'id':rule.code,'catalog':rule.catalog,'enabled':False,'executable':False,'evaluation_status':'not_implemented',
         'message_template':rule.observation_template or rule.message_template,
         'reason':rule.reason,'decision_required':rule.missing,'related_id':rule.related_code}
        for rule in DORMANT_RULES]}
