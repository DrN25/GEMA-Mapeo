"""PLT catalogs shared by Excel and interface; normalization remains an explicit boundary."""
from ..contracts import ReportRule

DIRECTION_OPTIONS = ['Pa', 'Pe', 'NA', 'N/A']
FRACTURE_OPTIONS = ['M', 'E', 'C']


def options_text(options):
    return ', '.join(options[:-1]) + ' o ' + options[-1] if len(options) > 1 else ''.join(options)


def _rule(code, field, category, column, noun, agreement, options, *, enabled=False):
    parameters = {'allowed': list(options)}
    message = f"{noun} '{{value}}' no {agreement} (debe ser {options_text(options)})."
    return ReportRule(code=code, field=field, category_code=category, columns=(column,),
        message=message, observation_template=message, kind='plt_catalog', parameters=parameters,
        severity='CRITICA', scope=('backend','frontend'), operations=('excel_review','plt_preview','plt_save'), enabled=enabled)


PLT_CATALOG_RULES = [
    _rule('ERR_PLT_DIRECCION_ROTURA_CATALOGO', 'direccion_rotura', 'CAT_PLT_DIRECCION_ROTURA_INVALIDA',
          'Direcci\u00f3n de rotura', 'Direcci\u00f3n de rotura', 'admitida', DIRECTION_OPTIONS, enabled=True),
    _rule('ERR_PLT_TIPO_FRACTURA_CATALOGO', 'tipo_fractura', 'CAT_PLT_TIPO_FRACTURA_INVALIDO',
          'Tipo de fractura', 'Tipo de fractura', 'admitido', FRACTURE_OPTIONS, enabled=True),
]
PLT_CATALOG_RULES_BY_CODE = {rule.code: rule for rule in PLT_CATALOG_RULES}
PLT_CATALOG_CATEGORY_NAMES = {
    rule.category_code: (('Direcci\u00f3n de rotura no admitida' if rule.field == 'direccion_rotura'
                          else 'Tipo de fractura no admitido')
                         + f" (debe ser {options_text(rule.parameters['allowed'])}).")
    for rule in PLT_CATALOG_RULES
}

from ..engine import validate_definitions
validate_definitions(PLT_CATALOG_RULES)


# Public interface identities and wording; options/severity/activation belong to the rule above.
PLT_CATALOG_UI = {
    'ERR_PLT_TIPO_FRACTURA_CATALOGO': {
        'id':'PLT_TIPO_FRACTURA_INVALIDO',
        'noun':'Tipo de fractura',
        'message':"PLT Fila {row}: Tipo de fractura '{value}' inv\u00e1lido. Valores admitidos: {options}.",
        'labels':{'M':'matriz','E':'estructura','C':'combinada'},
    },
    'ERR_PLT_DIRECCION_ROTURA_CATALOGO': {
        'id':'PLT_DIRECCION_ROTURA_INVALIDA',
        'noun':'Direcci\u00f3n de rotura',
        'message':"PLT Fila {row}: Direcci\u00f3n de rotura '{value}' inv\u00e1lida. Valores admitidos: {options}.",
        'labels':{},
    },
}
