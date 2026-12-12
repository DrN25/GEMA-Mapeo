"""Existing standard PLT campaign/date validation; unemitted declarations stay separate."""
from ..contracts import ReportRule

CAMPAIGN_MINIMUM = 2000
CAMPAIGN_MAXIMUM = 2050


def administrative_rule(*,code,field,category,columns,kind,template,category_template,
                        parameters=None,enabled=False):
    p = {} if parameters is None else dict(parameters)
    def text(value):
        for name in ('min','max'):
            if name in p:value = value.replace('{'+name+'}',str(p[name]))
        return value
    message = text(template)
    return ReportRule(code,field,message,kind,p,severity='CRITICA',scope=('backend',),
                      operations=('excel_review',),enabled=enabled,category_code=category,
                      columns=tuple(columns),observation_template=message,description=text(category_template))


PLT_ADMINISTRATIVE_RULES = [
    administrative_rule(code='ERR_PLT_CAMPANIA_RANGO',field='campania',
                        category='CAT_PLT_CAMPANA_INVALIDA',columns=('Campaña',),kind='plt_campaign',
                        template="Campaña con valor '{value}' fuera de rango. Debe ser un año entre {min} y {max}.",
                        category_template='Año de campaña no válido (debe ser un año entre {min} y {max}).',parameters={'min':CAMPAIGN_MINIMUM,'max':CAMPAIGN_MAXIMUM},enabled=True),
    administrative_rule(code='ERR_PLT_FORMATO_FECHA_INVALIDO',field='fecha_ensayo',
                        category='CAT_PLT_FECHA_INVALIDA',columns=('Fecha de ensayo',),kind='plt_date_format',
                        template="Fecha de ensayo '{value}' tiene un formato no válido o no parseable.",
                        category_template='Fecha de ensayo con formato no válido o no parseable.',parameters={},enabled=True),
]
PLT_ADMINISTRATIVE_RULES_BY_CODE = {rule.code:rule for rule in PLT_ADMINISTRATIVE_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_ADMINISTRATIVE_RULES)
