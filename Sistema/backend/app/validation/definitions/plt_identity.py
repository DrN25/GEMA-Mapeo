"""Existing PLT identity checks, separate from workbook grouping and mandatory policy."""
from ..contracts import ConsumerRule

VALID_SAMPLE_LETTERS = ['A','B','C','D']
CODE_COMPARISONS = {'excel_review':'compatible','plt_preview':'strict','plt_save':'strict'}
PLT_IDENTITY_UI = {
    'ERR_PLT_MUESTRA_LETRA_INVALIDA': {
        'id':'PLT_MUESTRA_INVALIDA','field':'muestra',
        'message':"PLT Fila {row}: Muestra '{value}' inv\u00e1lida. Solo se permiten las {count} opciones {allowed}.",
    },
    'ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE': {
        'id':'PLT_CODIGO_MUESTRA_SIN_GUION','field':'codigo_muestra',
        'messages':{
            'strict':"PLT Fila {row}: C\u00f3digo de muestra '{value}' debe concatenar celda + muestra sin separadores ('{expected}').",
            'compatible':"PLT Fila {row}: C\u00f3digo de muestra '{value}' no corresponde a celda + muestra ('{expected}').",
        },
    },
}
IDENTITY_CONSUMER_SEVERITIES = {
    'ERR_PLT_MUESTRA_LETRA_INVALIDA': dict.fromkeys(('plt_preview','plt_save'),'CRITICA'),
}
# Legacy extraction accepts E/F too; validation intentionally remains a separate decision.
EXTRACTABLE_SAMPLE_LETTERS = 'ABCDEF'


def identity_rule(*,code,field,category,columns,kind,template,category_template,
                  parameters=None,severity='CRITICA',enabled=False):
    ui = code in PLT_IDENTITY_UI
    operations = ('excel_review','plt_preview','plt_save') if ui else ('excel_review',)
    p = {} if parameters is None else dict(parameters)
    if kind == 'plt_sample_code':
        p.setdefault('comparison_by_operation',{op:CODE_COMPARISONS[op] for op in operations})
    def text(value):
        if 'allowed' in p:
            letters = p['allowed']
            label = ', '.join(letters[:-1]) + ' o ' + letters[-1] if len(letters)>1 else ''.join(letters)
            value = value.replace('{allowed_text}',label)
        return value
    message = text(template)
    return ConsumerRule(code,field,message,kind,p,severity=severity,scope=('backend','frontend') if ui else ('backend',),
                      operations=operations,consumer_severities=dict(IDENTITY_CONSUMER_SEVERITIES.get(code,{})),
                      enabled=enabled,category_code=category,
                      columns=tuple(columns),observation_template=message,description=text(category_template))


PLT_IDENTITY_RULES = [
    identity_rule(code='ERR_PLT_MUESTRA_LETRA_INVALIDA',field='muestra',
                  category='CAT_PLT_MUESTRA_INVALIDA',columns=('Muestra',),kind='plt_sample_letter',
                  template="Letra de muestra '{value}' inválida. Debe ser {allowed_text}.",
                  category_template='Letra de muestra inválida (debe ser {allowed_text}).',parameters={'allowed':VALID_SAMPLE_LETTERS},
                  severity='ADVERTENCIA',enabled=True),
    identity_rule(code='ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE',field='codigo_muestra',
                  category='CAT_PLT_CODIGO_MUESTRA_INCONGRUENTE',columns=('Código de muestra',),kind='plt_sample_code',
                  template="Código de muestra '{actual}' no coincide con celda '{celda}' y muestra '{muestra}'.",
                  category_template='Código de muestra no coincide con la celda y muestra correspondiente.',parameters={},
                  severity='CRITICA',enabled=True),
]
PLT_IDENTITY_RULES_BY_CODE = {rule.code:rule for rule in PLT_IDENTITY_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_IDENTITY_RULES)
