"""Structural numeric relationships, independent from report rendering or SQL."""
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value


def negative(rule, context):
    value=context.row.get(rule.field)
    return value is not None and value<0 and value not in rule.parameters['ignore']


def thickness(rule, context):
    value=context.row.get(rule.field);aperture=context.row.get('ABERTURA mm.')
    return (value is not None and aperture is not None and value>aperture
            and context.row['structure_type'] not in rule.parameters['except_types'])


def aperture(rule, context):
    value=context.row.get(rule.field)
    return (value is not None and context.length is not None
            and context.row['structure_type'] in rule.parameters['except_types']
            and value/rule.parameters['scale']>context.length)


def dip(rule, context):
    value=context.row.get(rule.field)
    return value is not None and not rule.parameters['min']<=value<=rule.parameters['max']


def integer(rule, context):
    value=context.row.get(rule.field)
    return value is not None and value%1!=0


def distance(rule, context):
    value=context.row.get(rule.field)
    return (value is not None and value not in rule.parameters['ignore']
            and (value<0 or (context.length is not None and value>context.length+rule.parameters['tolerance'])))


def validate_structure_relations(row, structure_type, length, register):
    from ..definitions.structure_relations import STRUCTURE_RELATION_RULES
    from ..engine import evaluate
    prepared={'structure_type':structure_type}
    for field in ('ESPESOR mm.','ABERTURA mm.','CONTINUIDAD m.','ESPACIAMIENTO m.'):
        value=sanitize_value(get_row_val(row,field),float)
        prepared[field]=round(value,2) if value is not None else None
    raw_dip=get_row_val(row,'DIP_ESTRUC') or get_row_val(row,'DIP.1') or get_row_val(row,'DIP')
    value=sanitize_value(raw_dip,float,allow_negative=False)
    prepared['DIP_ESTRUC']=round(value,2) if value is not None else None
    prepared['NUMERO DE ESTRUCTURAS']=sanitize_value(
        get_row_val(row,'NUMERO DE ESTRUCTURAS') or get_row_val(row,'N_ESTRUCTURAS'),float)
    raw_distance=get_row_val(row,'Dist. de estr.') or get_row_val(row,'DISTANCIA') or get_row_val(row,'DISTANCIA DE ESTRUCTURA')
    dist_est=sanitize_value(raw_distance,float,allow_negative=True)
    prepared['Dist. de estr.']=dist_est
    context=EvaluationContext(prepared,{},length=length)
    for rule in STRUCTURE_RELATION_RULES:
        if not rule.enabled or not evaluate(rule,context):continue
        value=prepared[rule.field]
        if rule.kind=='structure_thickness':
            details={'struct_type':structure_type or 'N/A','thickness':value,'aperture':prepared['ABERTURA mm.']}
        elif rule.kind=='structure_aperture':
            details={'struct_type':structure_type,'aperture':value,'cell_len':length}
        elif rule.kind=='structure_distance':
            details={'dest':value,'largo':length or 0.0 if value<0 else round(length,2)}
        else:details={'value':value}
        register(rule.field,value,rule.code,**details)
    # The unchanged geometry tail needs the raw, unrounded distance.
    return dist_est
