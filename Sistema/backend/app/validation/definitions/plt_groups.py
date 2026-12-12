"""PLT group sequence policy, shared with the migrated per-row allowed letters."""
from ..contracts import ConsumerRule
from .plt_identity import VALID_SAMPLE_LETTERS

CANONICAL_SAMPLE_SEQUENCE = tuple(VALID_SAMPLE_LETTERS)
PLT_GROUP_UI = {
    'ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA': {'id':'PLT_MUESTRA_DUPLICADA',
        'message':"PLT Fila {row} ({cell}): La muestra '{sample}' est\u00e1 duplicada (ya existe en la fila {first})."},
    'PLT_MUESTRAS_CANTIDAD_ABCD': {'id':'PLT_MUESTRAS_CANTIDAD_ABCD',
        'messages':{
            'short':'Celda {cell}: Debe registrar obligatoriamente las {count} muestras {letters_and} (actual: {actual}; faltan: {missing}).',
            'long':'Celda {cell}: Posee {actual} registros; solo se permiten exactamente {count} muestras obligatorias ({letters_and}).',
            'members':'Celda {cell}: Las {count} muestras de la celda deben ser obligatoriamente {letters_and} (faltan: {missing}).',
        }},
    'WRN_PLT_SECUENCIA_DESORDEN': {'id':'PLT_MUESTRAS_ORDEN_ABCD',
        'message':'Celda {cell}: Se recomienda ordenar las {count} muestras en secuencia {letters_comma} (actual: {actual}).'},
}


def group_rule(*,code,category,columns,kind,template,category_template,
               parameters=None,severity='ADVERTENCIA',enabled=False):
    ui = code in PLT_GROUP_UI
    interface_only = kind == 'plt_group_membership'
    p = {} if parameters is None else dict(parameters)
    def text(value):
        if 'sequence' in p:
            value = value.replace('{canonical_text}','-'.join(p['sequence']))
            value = value.replace('{required_count}',str(len(p['sequence'])))
        return value
    message = text(template)
    return ConsumerRule(code,'group',message,kind,p,severity=severity,
                      scope=('frontend',) if interface_only else ('backend','frontend') if ui else ('backend',),
                      operations=('plt_preview','plt_save') if interface_only else ('excel_review','plt_preview','plt_save') if ui else ('excel_review',),
                      enabled=enabled,category_code=category,
                      columns=tuple(columns),observation_template=message,description=text(category_template))


PLT_GROUP_RULES = [
    group_rule(code='WRN_PLT_SECUENCIA_DESORDEN',category='CAT_PLT_SECUENCIA_DESORDEN',
               columns=('Muestra', 'Código de muestra'),kind='plt_group_order',
               template="Celda '{celda}': Secuencia de muestras en desorden ({secuencia}). Esperado {canonical_text}.",
               category_template='Las muestras de la celda de mapeo no se encuentran en orden canónico ({canonical_text}).',parameters={'sequence':CANONICAL_SAMPLE_SEQUENCE},
               severity='ADVERTENCIA',enabled=True),
    group_rule(code='WRN_PLT_CELDA_INCOMPLETA',category='CAT_PLT_CELDA_INCOMPLETA',
               columns=('Celda de mapeo', 'Código de muestra'),kind='plt_group_short',
               template="Celda '{celda}': Registro incompleto con {count}/{required_count} muestras ({secuencia}).",
               category_template='La celda de mapeo se encuentra incompleta (posee menos de {required_count} muestras).',parameters={'sequence':CANONICAL_SAMPLE_SEQUENCE},
               severity='ADVERTENCIA',enabled=True),
    group_rule(code='WRN_PLT_CELDA_EXCEDENTE',category='CAT_PLT_CELDA_EXCEDENTE',
               columns=('Celda de mapeo', 'Código de muestra'),kind='plt_group_long',
               template="Celda '{celda}': Registro excedente con {count}/{required_count} muestras ({secuencia}).",
               category_template='La celda de mapeo posee más de {required_count} muestras registradas.',parameters={'sequence':CANONICAL_SAMPLE_SEQUENCE},
               severity='ADVERTENCIA',enabled=True),
    group_rule(code='ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA',category='CAT_PLT_MUESTRA_DUPLICADA',
               columns=('Muestra',),kind='plt_group_duplicate',
               template="Muestra '{muestra}' duplicada en celda '{celda}'.",
               category_template='Muestra duplicada dentro de la misma celda de mapeo en la misma fecha.',parameters={},
               severity='CRITICA',enabled=True),
]
PLT_GROUP_RULES_BY_CODE = {rule.code:rule for rule in PLT_GROUP_RULES}


def validate_group_policy(rules):
    from ..engine import validate_definitions
    validate_definitions(rules)
    sequences = {tuple(rule.parameters['sequence']) for rule in rules if 'sequence' in rule.parameters}
    if len(sequences)>1:
        raise ValueError('PLT group rules require one shared canonical sequence')
    return rules


# Existing UI quantity requires canonical membership too; Excel short/long are not equivalent.
PLT_UI_GROUP_RULES = [group_rule(code='PLT_MUESTRAS_CANTIDAD_ABCD',category='',columns=('Muestra',),
    kind='plt_group_membership',template='Grupo debe contener la secuencia {canonical_text}.',
    category_template='Grupo requiere {required_count} muestras canonicas.',parameters={'sequence':CANONICAL_SAMPLE_SEQUENCE},
    severity='CRITICA',enabled=True)]
PLT_UI_GROUP_RULES_BY_CODE = {rule.code:rule for rule in [*PLT_GROUP_RULES,*PLT_UI_GROUP_RULES]}
validate_group_policy([*PLT_GROUP_RULES,*PLT_UI_GROUP_RULES])
