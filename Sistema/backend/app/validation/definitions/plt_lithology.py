"""PLT catalog and combination rules consume prepared project context."""
from ..contracts import ReportRule


def lithology_rule(*,code,field,category,columns,kind,template,category_template,parameters=None,enabled=False):
    return ReportRule(code,field,template,kind,{} if parameters is None else dict(parameters),
                      severity='CRITICA',scope=('backend',),operations=('excel_review',),enabled=enabled,
                      category_code=category,columns=tuple(columns),observation_template=template,description=category_template)


PLT_LITHOLOGY_RULES = [
    lithology_rule(code='ERR_PLT_LITO1_NO_RECONOCIDO',field='litologia_1',
                   category='CAT_PLT_LITO1_INVALIDA',columns=('Litología 1',),kind='plt_lithology_member',
                   template="Litología '{value}' no existe en el catálogo geológico oficial.",
                   category_template='Litología no existe en el catálogo de litologías oficiales.',parameters={'allow_intrusive':True},enabled=True),
    lithology_rule(code='ERR_PLT_LITO2_NO_RECONOCIDO',field='litologia_2',
                   category='CAT_PLT_LITO1_INVALIDA',columns=('Litología 2',),kind='plt_lithology_member',
                   template="Litología '{value}' no existe en el catálogo geológico oficial.",
                   category_template='Litología no existe en el catálogo de litologías oficiales.',parameters={'allow_intrusive':False},enabled=True),
    lithology_rule(code='ERR_PLT_LITO3_NO_RECONOCIDO',field='litologia_3',
                   category='CAT_PLT_LITO1_INVALIDA',columns=('Litología 3',),kind='plt_lithology_member',
                   template="Litología '{value}' no existe en el catálogo geológico oficial.",
                   category_template='Litología no existe en el catálogo de litologías oficiales.',parameters={'allow_intrusive':False},enabled=True),
    lithology_rule(code='ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA',field='litologia_1',
                   category='CAT_PLT_LITOLOGIA_COMBINACION_INVALIDA',columns=('Litología 1', 'Litología 2', 'Litología 3'),kind='plt_lithology_combination',
                   template='Combinación ({lito1}, {lito2}, {lito3}) no pertenece al catálogo geológico.',
                   category_template='Combinación litológica (Lito 1-2-3) no pertenece al catálogo geológico.',parameters={},enabled=True),
    lithology_rule(code='ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE',field='tipo_litologico',
                   category='CAT_PLT_TIPO_LITOLOGICO_INCONGRUENTE',columns=('Tipo litológico',),kind='plt_lithology_type',
                   template="El tipo litológico '{actual}' no coincide con la combinación litológica (debe ser: '{expected}').",
                   category_template='El tipo litológico no coincide con la combinación Lito 1-2-3.',parameters={},enabled=True),
]
PLT_LITHOLOGY_RULES_BY_CODE = {rule.code:rule for rule in PLT_LITHOLOGY_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_LITHOLOGY_RULES)
