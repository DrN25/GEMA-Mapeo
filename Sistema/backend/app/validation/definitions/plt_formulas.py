"""Existing PLT formula checks; numerical implementations are explicit backend functions."""
from ..contracts import ReportRule

FORMULA_DECIMALS = 4
DIAMETER_TOLERANCE = 0.005
FACTOR_REFERENCE_CM = 5.0
FACTOR_EXPONENT = 0.45
DE_DISPLAY_DECIMALS = 1


def formula_rule(*, code, field, category, columns, calculation, template, category_template,
                 parameters=None, enabled=False):
    p = {'calculation':calculation, 'decimals':FORMULA_DECIMALS, **(parameters or {})}
    def text(value):
        for name in ('tolerance','exponent'):
            if name in p:value = value.replace('{'+name+':g}', format(p[name],'g'))
        if 'reference_cm' in p:value = value.replace('{reference_mm:g}',format(p['reference_cm']*10,'g'))
        return value
    message = text(template)
    return ReportRule(code, field, message, 'plt_formula', p, severity='CRITICA',
                      scope=('backend',), operations=('excel_review',), enabled=enabled,
                      category_code=category, columns=tuple(columns), observation_template=message,
                      description=text(category_template))


PLT_FORMULA_RULES = [
    formula_rule(code='ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE', field='diametro_equiv',
                 category='CAT_PLT_DIAMETRO_EQUIV_INCONGRUENTE', columns=('Diámetro equivalente (cm)',), calculation='diameter',
                 template='El diámetro De ({actual} cm) no coincide con la fórmula √(4*W*D/π) = {expected} cm (tolerancia máx. ±{tolerance:g} cm).',
                 category_template='Diámetro equivalente De (cm) no coincide con la fórmula sqrt(4*D*W/pi) dentro de ±{tolerance:g} cm.',
                 parameters={'tolerance':DIAMETER_TOLERANCE}, enabled=True),
    formula_rule(code='ERR_PLT_FACTOR_F_INCONGRUENTE', field='f',
                 category='CAT_PLT_FACTOR_F_INCONGRUENTE', columns=('Factor F',), calculation='factor',
                 template='El factor F ({actual}) no coincide con el cálculo ((De*10)/{reference_mm:g})^{exponent:g} = {expected}.',
                 category_template='Factor de corrección F no coincide con la fórmula ((De*10)/{reference_mm:g})^{exponent:g}.',
                 parameters={'exponent':FACTOR_EXPONENT,'reference_cm':FACTOR_REFERENCE_CM,'de_display_decimals':DE_DISPLAY_DECIMALS}, enabled=True),
    formula_rule(code='ERR_PLT_IS_INCONGRUENTE', field='is_mpa',
                 category='CAT_PLT_IS_INCONGRUENTE', columns=('Is (MPa)',), calculation='is',
                 template='El índice Is ({actual} MPa) no coincide con la fórmula P*1000/(De*10)² = {expected} MPa.',
                 category_template='Índice Is (MPa) no coincide con la fórmula P*1000/(De*10)^2.',
                 parameters={}, enabled=True),
    formula_rule(code='ERR_PLT_IS50_INCONGRUENTE', field='is50_mpa',
                 category='CAT_PLT_IS50_INCONGRUENTE', columns=('Is(50) (MPa)',), calculation='is50',
                 template='El índice Is(50) ({actual} MPa) no coincide con F * Is = {expected} MPa.',
                 category_template='Índice Is(50) (MPa) no coincide con la fórmula Is * F.',
                 parameters={}, enabled=True),
]
PLT_FORMULA_RULES_BY_CODE = {rule.code:rule for rule in PLT_FORMULA_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_FORMULA_RULES)
