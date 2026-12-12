"""Resistance rules and legacy campaign/UCS preparation; never mutate input data."""
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value
from app.utils.interpolation import rating_continuo_r1


def invalid_code(rule, context):
    code = context.row['hardness']
    return code is not None and code.upper() not in rule.parameters['ratings']


def outside_range(rule, context):
    value = context.row['rating']
    return value is not None and not rule.parameters['min'] <= value <= rule.parameters['max']


def _in_range(rule, context):
    value = context.row['rating']
    return value is not None and rule.parameters['min'] <= value <= rule.parameters['max']


def intermediate(rule, context):
    if not _in_range(rule, context) or (context.row['hardness'] or '').upper() in rule.parameters['ratings']:
        return False
    return not any(abs(context.row['rating'] - v) <= rule.parameters['tolerance']
                   for v in rule.parameters['ratings'].values())


def prepare_expected(rule, context):
    values = dict(context.row)
    expected = label = None
    code = values['hardness']
    if _in_range(rule, context) and code is not None:
        if rule.parameters['edition'] == '89' and context.year in rule.parameters['continuous_campaigns'] and values['ucs'] is not None:
            expected = rating_continuo_r1(values['ucs'])
            label = f"{expected:.2f} (\u00c1baco UCS={values['ucs']} MPa)"
        elif code.upper() in rule.parameters['ratings']:
            expected = rule.parameters['ratings'][code.upper()]
            label = expected if rule.parameters['edition'] == '76' else f'{expected} (Discreto)'
    values.update(expected=expected, expected_label=label)
    return EvaluationContext(values, {}, year=context.year)


def mismatch(rule, context):
    expected = context.row.get('expected')
    return expected is not None and abs(context.row['rating'] - expected) > rule.parameters['tolerance']


def prepare_resistance(row, rule, campaign):
    edition = rule.parameters['edition']
    code_column = "DUREZA  '76" if edition == '76' else "DUREZA '89"
    rating_column = "RESISTENCIA ESTIMADA VALOR  '76" if edition == '76' else "RESISTENCIA ESTIMADA VALOR '89"
    hardness = sanitize_value(get_row_val(row, code_column), str)
    rating = sanitize_value(get_row_val(row, rating_column), float)
    return EvaluationContext({'hardness': hardness,
        'rating': round(rating, rule.parameters['rating_decimals']) if rating is not None else None,
        'ucs': sanitize_value(get_row_val(row, '( UCS )  (Mpa)'), float)}, {}, year=campaign)


def validate_resistance_properties(row, register, campaign=None):
    from ..definitions.resistance import RESISTANCE_RULES_BY_CODE
    from ..engine import evaluate
    for edition in ('76', '89'):
        code_rule = RESISTANCE_RULES_BY_CODE[f'ERR_DUREZA_{edition}_INVALIDA']
        range_rule = RESISTANCE_RULES_BY_CODE[f'ERR_RESISTENCIA_{edition}_LIMITE_EXCEDIDO']
        match_rule = RESISTANCE_RULES_BY_CODE[f'ERR_RESISTENCIA_{edition}_INCONGRUENTE']
        def emit(rule, context, **details):
            if rule.enabled and evaluate(rule, context):
                value = context.row['hardness'] if rule.kind == 'resistance_code' else context.row['rating']
                register(rule.field, value, rule.code, value=value, **details)
        emit(code_rule, prepare_resistance(row, code_rule, campaign))
        emit(range_rule, prepare_resistance(row, range_rule, campaign))
        context = prepare_expected(match_rule, prepare_resistance(row, match_rule, campaign))
        emit(match_rule, context, dureza_val=context.row['hardness'], expected=context.row['expected_label'])
        if edition == '76':
            warning = RESISTANCE_RULES_BY_CODE['WRN_RESISTENCIA_76_VALOR_ALEJADO']
            emit(warning, prepare_resistance(row, warning, campaign))
        elif (campaign not in code_rule.parameters['continuous_campaigns']
              and _in_range(range_rule, prepare_resistance(row, range_rule, campaign))):
            # Preserve the second legacy emission for invalid 89 hardness outside UCS campaigns.
            emit(code_rule, prepare_resistance(row, code_rule, campaign))
