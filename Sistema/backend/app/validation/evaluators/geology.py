"""Independent mapping findings over one prepared project-geology context."""
from ..contracts import EvaluationContext
from ..geology_resolution import prepare_geology
from ..legacy_values import sanitize_value, get_row_val
from app.core.catalogs import GROUP_COMPATIBILITY


def invalid_combination(rule, context):
    return not context.row['skip'] and not context.row['valid']


def incompatible_unit(rule, context):
    data = context.row
    if data['skip'] or not data['valid'] or not data['unit'] or not data['matched']:
        return False
    expected = data['matched']['grupo']
    return expected not in GROUP_COMPATIBILITY.get(data['group'], {data['group']}) and data['group'] != expected


def invalid_strength_order(rule, context):
    data = context.row
    return (not data['skip'] and data['ucs'] is not None and data['is50'] is not None
            and data['ucs'] <= data['is50'])


def inconsistent_k(rule, context):
    data = context.row
    return (not data['skip'] and data['ucs'] is not None and data['is50'] is not None
            and data['ucs'] > data['is50'] and data['valid'] and data['matched'] is not None
            and data['matched'].get('k') is not None
            and abs(data['ucs'] - data['is50'] * data['matched']['k']) > rule.parameters['tolerance'])


def prepare_strength(rule, data, row):
    values = dict(data)
    for key, column in [('ucs', '( UCS )  (Mpa)'), ('is50', 'is50 (Mpa)')]:
        value = sanitize_value(get_row_val(row, column), float)
        values[key] = round(value, rule.parameters['decimals']) if value is not None else None
    return values


def validate_geology_properties(row, register, project='ferrobamba'):
    from ..definitions.geology import GEOLOGY_RULES
    from ..engine import evaluate
    prepared = prepare_geology(row, project)
    if prepared['skip']:
        return
    for rule in GEOLOGY_RULES:
        if not rule.enabled:
            continue
        values = prepare_strength(rule, prepared, row) if rule.kind.startswith('geology_strength_') else prepared
        if not evaluate(rule, EvaluationContext(values, {})):
            continue
        if rule.kind == 'geology_combination':
            value = values['l1']
            details = {key: values[key] for key in ('l1', 'l2', 'l3')}
        elif rule.kind == 'geology_unit':
            value = values['unit']
            details = {'value': value, 'expected_group': values['matched']['grupo']}
        else:
            value = values['ucs']
            details = {'ucs_val': value, 'is50_val': values['is50']}
            if rule.kind == 'geology_strength_k':
                factor = values['matched']['k']
                details.update(factor_k=factor, expected_ucs=values['is50'] * factor)
        register(rule.field, value, rule.code, **details)
