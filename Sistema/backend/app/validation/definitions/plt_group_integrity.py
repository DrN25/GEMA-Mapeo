"""PLT grouped coordinate/formula integrity, with consumer field aliases declared together."""
from ..contracts import ConsumerRule

COORDINATE_PRECISION = {'east_decimals':4,'north_decimals':4,'elevation_decimals':2}
PLT_COORDINATE_UI = {'ERR_PLT_COORD_DUPLICADAS_EN_CELDA': {
    'id':'PLT_COORD_DUPLICADAS',
    'message':'PLT Fila {row} ({cell}): Coordenadas (E={east}, N={north}, Elev={elevation}) id\u00e9nticas a la fila {first}. Deben ser distintas para cada muestra.',
}}
FORMULA_MARKERS = ['#VALUE!','#REF!','#DIV/0!','#NAME?','#N/A','#NUM!','#NULL!','#ERR']
# Canonical standard field -> already prepared compact row key; does not create new columns.
FORMULA_FIELDS = {'is50_mpa':'is50','ucs_mpa':'ucs','fuerza_p':'p','ancho_w':'w'}


def integrity_rule(*,code,category,columns,kind,template,category_template,
                   parameters,severity='CRITICA',emission_template=None,enabled=False):
    ui = code in PLT_COORDINATE_UI
    return ConsumerRule(code,'group',template,kind,dict(parameters),severity=severity,scope=('backend','frontend') if ui else ('backend',),
                      operations=('excel_review','plt_preview','plt_save') if ui else ('excel_review',),enabled=enabled,category_code=category,
                      columns=tuple(columns),observation_template=template if emission_template is None else emission_template,
                      description=category_template)


PLT_GROUP_INTEGRITY_RULES = [
    integrity_rule(code='ERR_PLT_COORD_DUPLICADAS_EN_CELDA',category='CAT_PLT_COORD_DUPLICADAS_MUESTRAS',
                   columns=('Este (m)', 'Norte (m)', 'Elevación (msnm)'),kind='plt_group_coordinate_duplicate',
                   template="Celda '{celda}': Muestras ({muestras}) registran coordenadas idénticas ({coords}). Cada muestra debe tener coordenadas distintas.",
                   category_template='Muestras de la misma celda registran coordenadas idénticas (Este, Norte y Elevación).',
                   parameters=COORDINATE_PRECISION,enabled=True),
    integrity_rule(code='ERR_PLT_CELDA_ANOMALA',category='CAT_PLT_FORMULA_ERROR',
                   columns=('Celda de mapeo',),kind='plt_group_formula_error',
                   template="La celda '{celda}' contiene error de fórmula en Excel (#VALUE!, #REF!, #DIV/0!).",
                   category_template='La celda contiene error de fórmula (#VALUE!, #REF!, #DIV/0!).',
                   parameters={'markers':FORMULA_MARKERS,'fields':FORMULA_FIELDS},emission_template="Celda '{celda}': Contiene errores críticos de fórmula (#VALUE!, #REF!, etc.).",enabled=True),
]
PLT_GROUP_INTEGRITY_RULES_BY_CODE = {rule.code:rule for rule in PLT_GROUP_INTEGRITY_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_GROUP_INTEGRITY_RULES)
