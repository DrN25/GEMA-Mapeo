"""Approved discontinuity catalogs. Parsing policy is explicit at the boundary."""
from app.core.catalogs import (TIPO_ESTRUCTURA_CATALOG, TIPO_RELLENO_CATALOG,
                               RUGOSIDAD_CATALOG, FORMA_ESTRUCTURA_CATALOG, ALTERACION_CATALOG)
from ..contracts import ReportRule
from ..engine import validate_definitions

TYPE_ALIAS = {'value':'J','replacement':'JN'}
TYPE_PARAMETERS = {'allowed':list(TIPO_ESTRUCTURA_CATALOG), 'case':'upper', 'ignore':[TYPE_ALIAS['value']]}
TYPE_ALIAS_PARAMETERS = {'allowed':list(TIPO_ESTRUCTURA_CATALOG), 'case':'upper', 'ignore':[], 'alias':TYPE_ALIAS['value'], 'replacement':TYPE_ALIAS['replacement']}
FILL_PARAMETERS = {'allowed':list(TIPO_RELLENO_CATALOG), 'case':'lower', 'ignore':['-1','-1.0']}
JRC_PARAMETERS = {'min':0,'max':20,'ignore':[]}
ROUGHNESS_PARAMETERS = {'allowed':list(RUGOSIDAD_CATALOG), 'ignore':[]}
FORM_PARAMETERS = {'allowed':list(FORMA_ESTRUCTURA_CATALOG), 'case':'upper', 'ignore':[]}
ALTERATION_PARAMETERS = {'allowed':list(ALTERACION_CATALOG), 'case':'lower', 'ignore':[]}
STRUCTURE_INPUTS = {
    'TIPO': ('type', False),
    'TIPO DE  RELLENO 1': ('text', True), 'TIPO DE  RELLENO 2': ('text', True),
    'JRC': ('integer', False), 'RUGOSIDAD DE ESTRUCTURAS': ('integer', False),
    'FORMA DE ESTRUCTURA': ('text', False), 'ALTERACION': ('text', False),
}
STRUCTURE_CATALOG_RULES = []

RECOMMENDATIONS = {'ERR_ALTERACION_INVALIDA': ("Código de alteración inválido: '{value}'.",
                             'Debe ser uno de {allowed_alteration_types}.'),
 'ERR_FORMA_ESTRUCTURA_INVALIDA': ("Forma de estructura inválida: '{value}'.",
                                   'Debe ser {form_codes}.'),
 'ERR_RELLENO_1_INVALIDO': ("El tipo de relleno 1 ('{value}') no pertenece al catálogo.",
                            'Catálogo: {allowed_fill_types}.'),
 'ERR_RELLENO_2_INVALIDO': ("El tipo de relleno 2 ('{value}') no pertenece al catálogo.",
                            'Catálogo: {allowed_fill_types}.'),
 'ERR_TIPO_ESTRUCTURA_INVALIDO': ("Tipo de estructura geológica no permitida: '{value}'.",
                                  'Debe ser uno de {allowed_types}.')}

def catalog_choices(values):
    return ', '.join(values[:-1]) + ' o ' + values[-1] if len(values)>1 else values[0]


def _existing(code, category, columns, message, kind, parameters):
    observation, recommendation = RECOMMENDATIONS.get(code, ('',''))
    choices = catalog_choices(FORM_PARAMETERS['allowed'])
    message = message.replace('{form_codes}',choices)
    recommendation = recommendation.replace('{form_codes}',choices)
    message = message.replace('{alias}',TYPE_ALIAS['value']).replace('{replacement}',TYPE_ALIAS['replacement'])
    message = message.replace('{jrc_bounds}', str([parameters.get('min'),parameters.get('max')]))
    if code == 'ERR_RUGOSIDAD_RANGO':
        message = message.replace('{roughness_bounds}', str([min(parameters['allowed']),max(parameters['allowed'])]))
    STRUCTURE_CATALOG_RULES.append(ReportRule(
        code=code,field=columns[0],message=message,kind=kind,parameters=dict(parameters),
        severity='ADVERTENCIA' if kind=='catalog_alias' else 'CRITICA',
        enabled=True,category_code=category,columns=tuple(columns),
        observation_template=observation,recommendation_template=recommendation))

_existing('WRN_TIPO_ESTRUCTURA_J', 'CAT_TIPO_ESTRUCTURA_J', ['TIPO'], "El código de estructura '{alias}' debe registrarse como '{replacement}' según el catálogo.", 'catalog_alias', TYPE_ALIAS_PARAMETERS)
_existing('ERR_TIPO_ESTRUCTURA_INVALIDO', 'CAT_TIPO_ESTRUCTURA_INVALIDO', ['TIPO'], "Tipo de estructura geológica no permitida: '{value}'. Debe ser uno de {allowed_types}.", 'catalog_string', TYPE_PARAMETERS)
_existing('ERR_RELLENO_1_INVALIDO', 'CAT_RELLENO_INVALIDO', ['TIPO DE  RELLENO 1'], "El tipo de relleno 1 ('{value}') no pertenece al catálogo: {allowed_fill_types}.", 'catalog_string', FILL_PARAMETERS)
_existing('ERR_RELLENO_2_INVALIDO', 'CAT_RELLENO_INVALIDO', ['TIPO DE  RELLENO 2'], "El tipo de relleno 2 ('{value}') no pertenece al catálogo: {allowed_fill_types}.", 'catalog_string', FILL_PARAMETERS)
_existing('ERR_JRC_RANGO', 'CAT_JRC_RANGO', ['JRC'], 'El valor JRC ({value}) está fuera del rango permitido {jrc_bounds}.', 'prepared_range', JRC_PARAMETERS)
_existing('ERR_RUGOSIDAD_RANGO', 'CAT_RUGOSIDAD_RANGO', ['RUGOSIDAD DE ESTRUCTURAS'], 'La rugosidad de junta ({value}) está fuera del rango {roughness_bounds}.', 'catalog_value', ROUGHNESS_PARAMETERS)
_existing('ERR_FORMA_ESTRUCTURA_INVALIDA', 'CAT_FORMA_ESTRUCTURA_INVALIDA', ['FORMA DE ESTRUCTURA'], "Forma de estructura inválida: '{value}'. Debe ser {form_codes}.", 'catalog_string', FORM_PARAMETERS)
_existing('ERR_ALTERACION_INVALIDA', 'CAT_ALTERACION_INVALIDA', ['ALTERACION'], "Código de alteración inválido: '{value}'. Debe ser uno de {allowed_alteration_types}.", 'catalog_string', ALTERATION_PARAMETERS)

validate_definitions(STRUCTURE_CATALOG_RULES)
STRUCTURE_CATALOG_RULES_BY_CODE = {rule.code:rule for rule in STRUCTURE_CATALOG_RULES}


def category_names(jrc=None,roughness=None,form=None,alias=None):
    jrc = JRC_PARAMETERS if jrc is None else jrc
    roughness = ROUGHNESS_PARAMETERS if roughness is None else roughness
    form = FORM_PARAMETERS if form is None else form
    alias = TYPE_ALIAS if alias is None else alias
    return {
        'CAT_FORMA_ESTRUCTURA_INVALIDA':'Forma de estructura inválida. Debe ser {choices}.'.format(choices=catalog_choices(form['allowed'])),
        'CAT_TIPO_ESTRUCTURA_J':"Tipo de estructura geológica '{alias}' debe normalizarse a '{replacement}'.".format(alias=alias['value'],replacement=alias['replacement']),
        'CAT_JRC_RANGO':'Valor JRC fuera de rango permitido {bounds}.'.format(bounds=[jrc['min'],jrc['max']]),
        'CAT_RUGOSIDAD_RANGO':'Clase de rugosidad de junta fuera de límites {bounds}.'.format(bounds=[min(roughness['allowed']),max(roughness['allowed'])]),
    }

STRUCTURE_CATEGORY_NAMES = category_names()
