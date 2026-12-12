"""Cross-field comparisons; no mutation or IO."""
from ..normalization import number

def length(rule, context):
    value = number(context.row.get(rule.field))
    p = rule.parameters
    return (value is not None and context.length is not None
            and value / p.get('scale', 1) > context.length
            and str(context.row.get('tipo_estructura', '')).upper() not in p.get('except_types', []))

def zero_aperture(rule, context):
    return number(context.row.get(rule.field)) == 0 and (number(context.row.get('espesor')) or 0) > 0

def clean_filling(rule, context):
    value = number(context.row.get(rule.field))
    return (value is not None and value != 0
            and str(context.row.get('relleno1', '')).strip().lower() in rule.parameters['codes'])

def campaign_date(rule, context):
    date = str(context.header.get('fecha') or '')
    return bool(context.year and len(date) >= 4 and date[:4].isdigit() and int(date[:4]) != context.year)
