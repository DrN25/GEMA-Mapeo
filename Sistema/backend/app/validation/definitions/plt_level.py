"""Existing standard PLT level checks; the unmatched negative rule remains pending."""
from ..contracts import ReportRule

LEVEL_MAXIMUM = 4999
RANGE_MIN_DIGITS = 3
RANGE_MAX_DIGITS = 4


def level_rule(*,code,category,columns,kind,template,category_template,parameters=None,enabled=False):
    p = {} if parameters is None else dict(parameters)
    def text(value):
        return value.replace('{max:g}',format(p['max'],'g')) if 'max' in p else value
    message = text(template)
    return ReportRule(code,'nivel',message,kind,p,severity='CRITICA',scope=('backend',),
                      operations=('excel_review',),enabled=enabled,category_code=category,
                      columns=tuple(columns),observation_template=message,description=text(category_template))


PLT_LEVEL_RULES = [
    level_rule(code='ERR_PLT_NIVEL_NO_NUMERICO',category='CAT_PLT_NIVEL_NO_NUMERICO',
               columns=('Nivel',),kind='plt_level_non_numeric',
               template="Nivel '{value}' no es numérico ni tiene un formato de rango admitido.",
               category_template='Valor de nivel contiene caracteres no numéricos.',parameters={'range_min_digits':RANGE_MIN_DIGITS,'range_max_digits':RANGE_MAX_DIGITS},enabled=True),
    level_rule(code='ERR_PLT_NIVEL_LIMITE_EXCEDIDO',category='CAT_PLT_NIVEL_LIMITE_EXCEDIDO',
               columns=('Nivel',),kind='plt_level_max',
               template="Nivel con valor '{value}' supera el límite máximo permitido (> {max:g}).",
               category_template='Valor de nivel supera el límite máximo permitido (> {max:g}).',parameters={'max':LEVEL_MAXIMUM},enabled=True),
]
PLT_LEVEL_RULES_BY_CODE = {rule.code:rule for rule in PLT_LEVEL_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_LEVEL_RULES)
