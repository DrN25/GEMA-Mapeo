"""PLT numerical formulas with legacy comparison/report precision preserved."""
from dataclasses import dataclass
import math
from ..contracts import EvaluationContext


@dataclass(frozen=True)
class FormulaValue:
    comparison: float
    display: float


def _rule(code):
    from ..definitions.plt_formulas import PLT_FORMULA_RULES_BY_CODE
    return PLT_FORMULA_RULES_BY_CODE[code]


def _diameter(rule, values):
    return math.sqrt((4.0 * values['w'] * values['d']) / math.pi)


def _factor(rule, values):
    p = rule.parameters
    return math.pow(values['de'] / p['reference_cm'], p['exponent'])


def _strength(rule, values):
    return (values['p'] * 1000.0) / math.pow(values['de'] * 10.0, 2)


def _normalized_strength(rule, values):
    return values['is_value'] * values['f']


CALCULATORS = {'diameter':_diameter,'factor':_factor,'is':_strength,'is50':_normalized_strength}


def calculate_formula(code, **values):
    rule = _rule(code)
    raw = CALCULATORS[rule.parameters['calculation']](rule, values)
    display = round(raw, rule.parameters['decimals'])
    comparison = raw if rule.parameters['calculation'] == 'diameter' else display
    return FormulaValue(comparison, display)


def diameter_mm_for_message(de):
    p = _rule('ERR_PLT_FACTOR_F_INCONGRUENTE').parameters
    return round(de * 10.0, p['de_display_decimals'])


def formula_invalid(rule, context):
    row = context.row
    tolerance = rule.parameters['tolerance'] if rule.parameters['calculation']=='diameter' else row['tolerance']
    return abs(row['actual'] - row['expected']) > tolerance


def plt_formula_invalid(code, **values):
    from ..engine import evaluate
    return evaluate(_rule(code), EvaluationContext(values, {}))
