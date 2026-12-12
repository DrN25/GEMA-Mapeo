"""Pure cell comparisons and explicit Excel/window geometry preparation."""
import math
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value


def coordinate_range(rule, context):
    value = context.row['value']
    lower, upper = rule.parameters['ranges'][context.row['column']]
    return value is not None and not lower <= value <= upper


def segment(rule, context):
    length = context.row['length']
    return length is not None and length < rule.parameters['min']


def level(rule, context):
    difference = context.row['level_difference']
    return difference is not None and difference > rule.parameters['tolerance']


def length(rule, context):
    difference = context.row['length_difference']
    return context.row['coords_valid'] and difference is not None and difference > rule.parameters['tolerance']


def prepare_excel_cell(row, declared):
    ef = sanitize_value(get_row_val(row, 'ESTE_FROM'), float)
    nf = sanitize_value(get_row_val(row, 'NORTE_FROM'), float)
    cf = sanitize_value(get_row_val(row, 'COTA_FROM') or get_row_val(row, 'COTA'), float)
    et = sanitize_value(get_row_val(row, 'ESTE_TO'), float)
    nt = sanitize_value(get_row_val(row, 'NORTE_TO'), float)
    ct = sanitize_value(get_row_val(row, 'COTA_TO') or get_row_val(row, 'COTA.1'), float)
    coords = (ef,nf,cf,et,nt,ct)
    valid = all(v is not None for v in coords) and not (ef == 0 and nf == 0 and cf == 0)
    physical = None
    if valid:
        dx,dy,dz = et-ef,nt-nf,ct-cf
        physical = math.sqrt(dx*dx + dy*dy + dz*dz)
    raw_level = get_row_val(row, 'Nivel') or get_row_val(row, 'NIVEL')
    numeric_level = sanitize_value(raw_level, float)
    mean = (cf+ct)/2.0 if cf is not None and ct is not None else None
    return {'coords': coords, 'coords_valid': valid, 'length': physical, 'declared': declared,
            'length_difference': abs(physical-declared) if physical is not None and declared is not None else None,
            'raw_level': raw_level, 'mean_level': mean,
            'level_difference': abs(mean-numeric_level) if mean is not None and numeric_level is not None else None}


def validate_excel_cell(code, data, register):
    from ..definitions.cell_geometry import CELL_GEOMETRY_RULES_BY_CODE
    from ..engine import evaluate
    rule = CELL_GEOMETRY_RULES_BY_CODE[code]
    if not rule.enabled:
        return
    if rule.kind == 'cell_coordinate_range':
        for column,value in zip(rule.columns,data['coords']):
            if evaluate(rule,EvaluationContext({'column':column,'value':value},{})):
                register(column,value,code,columna=column,valor=value)
        return
    if not evaluate(rule,EvaluationContext(data,{})):
        return
    if rule.kind == 'cell_segment':
        register('ESTE_FROM',data['coords'][0],code)
    elif rule.kind == 'cell_length':
        decimals = rule.parameters['display_decimals']
        register('Dist.Celda',data['declared'],code,decl=round(data['declared'],decimals),
                 calc=round(data['length'],decimals),diff=round(data['length_difference'],decimals))
    else:
        decimals = rule.parameters['display_decimals']
        register('Nivel',data['raw_level'],code,cota_prom=round(data['mean_level'],decimals),
                 diff=round(data['level_difference'],decimals),nivel=data['raw_level'])


def window_segment_check(coords):
    from ..definitions.cell_geometry import CELL_GEOMETRY_RULES_BY_CODE
    from ..engine import evaluate
    rule = CELL_GEOMETRY_RULES_BY_CODE['GEOM_ERR_SEGMENTO_DEGENERADO']
    if not rule.enabled or any(v is None for v in coords):
        return False
    # Window used math.dist and accepted an origin start; preserve both differences from Excel.
    return evaluate(rule,EvaluationContext({'length':math.dist(coords[:3],coords[3:])},{}))


def window_segment_message():
    from ..definitions.cell_geometry import CELL_GEOMETRY_RULES_BY_CODE
    rule = CELL_GEOMETRY_RULES_BY_CODE['GEOM_ERR_SEGMENTO_DEGENERADO']
    return f"La longitud f\u00edsica de la celda debe ser al menos {rule.parameters['min']} m."
