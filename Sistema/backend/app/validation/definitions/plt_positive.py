"""Existing positive-value checks; preparation and contextual gates remain in adapters."""
from ..contracts import ReportRule

POSITIVE_MINIMUM = 0.0

# Existing interface identities/labels; membership is explicit (W reported is Excel only).
PLT_POSITIVE_UI = {
    'ERR_PLT_ESPESOR_D_RANGO': {'id':'PLT_DIMENSION_NO_POSITIVA','label':'Espesor D'},
    'ERR_PLT_LONGITUD_L_RANGO': {'id':'PLT_DIMENSION_NO_POSITIVA','label':'Longitud L'},
    'ERR_PLT_ANCHO_W1_RANGO': {'id':'PLT_DIMENSION_NO_POSITIVA','label':'Ancho W1'},
    'ERR_PLT_ANCHO_W2_RANGO': {'id':'PLT_DIMENSION_NO_POSITIVA','label':'Ancho W2'},
    'ERR_PLT_FUERZA_P_RANGO': {'id':'PLT_FUERZA_P_NO_POSITIVA','label':'Fuerza P','unit':' kN'},
}


def _threshold_text(template, minimum):
    label = 'cero' if minimum == 0 else format(minimum, 'g')
    return template.replace('{minimum_text}', label).replace('{minimum:g}', format(minimum, 'g'))


def positive_rule(*, code, field, category, column, template, category_template,
                  minimum=POSITIVE_MINIMUM, enabled=False):
    message = _threshold_text(template, minimum)
    ui = code in PLT_POSITIVE_UI
    return ReportRule(code, field, message, 'plt_positive', {'min':minimum},
                      severity='CRITICA', scope=('backend','frontend') if ui else ('backend',),
                      operations=('excel_review','plt_preview','plt_save') if ui else ('excel_review',), enabled=enabled,
                      category_code=category, columns=(column,), observation_template=message,
                      description=_threshold_text(category_template, minimum))


PLT_POSITIVE_RULES = [
    positive_rule(code='ERR_PLT_ESPESOR_D_RANGO', field='espesor_d',
                  category='CAT_PLT_ESPESOR_D_RANGO', column='Espesor D (cm)',
                  template='Espesor D ({value}) debe ser un valor positivo mayor a {minimum_text} (D > {minimum:g}).',
                  category_template='Espesor D (cm) debe ser un valor positivo mayor a {minimum_text}.', enabled=True),
    positive_rule(code='ERR_PLT_LONGITUD_L_RANGO', field='longitud_l',
                  category='CAT_PLT_LONGITUD_L_RANGO', column='Longitud L (cm)',
                  template='Longitud L ({value}) debe ser un valor positivo mayor a {minimum_text} (L > {minimum:g}).',
                  category_template='Longitud L (cm) debe ser un valor positivo mayor a {minimum_text}.', enabled=True),
    positive_rule(code='ERR_PLT_ANCHO_W1_RANGO', field='ancho_w1',
                  category='CAT_PLT_ANCHO_W1_RANGO', column='Ancho W1 (cm)',
                  template='Ancho W1 ({value}) debe ser un valor positivo mayor a {minimum_text} (W1 > {minimum:g}).',
                  category_template='Ancho W1 (cm) debe ser un valor positivo mayor a {minimum_text}.', enabled=True),
    positive_rule(code='ERR_PLT_ANCHO_W2_RANGO', field='ancho_w2',
                  category='CAT_PLT_ANCHO_W2_RANGO', column='Ancho W2 (cm)',
                  template='Ancho W2 ({value}) debe ser un valor positivo mayor a {minimum_text} (W2 > {minimum:g}).',
                  category_template='Ancho W2 (cm) debe ser un valor positivo mayor a {minimum_text}.', enabled=True),
    positive_rule(code='ERR_PLT_ANCHO_W_RANGO', field='ancho_w',
                  category='CAT_PLT_ANCHO_W1_RANGO', column='Ancho W (cm)',
                  template='Ancho W ({value}) debe ser un valor positivo mayor a {minimum_text} (W > {minimum:g}).',
                  category_template='Ancho W1 (cm) debe ser un valor positivo mayor a {minimum_text}.', enabled=True),
    positive_rule(code='ERR_PLT_FUERZA_P_RANGO', field='fuerza_p',
                  category='CAT_PLT_FUERZA_P_RANGO', column='Fuerza P (kN)',
                  template='Fuerza P ({value}) debe ser un valor positivo mayor a {minimum_text} (P > {minimum:g}).',
                  category_template='Fuerza P (kN) debe ser un valor positivo mayor a {minimum_text}.', enabled=True),
]
PLT_POSITIVE_RULES_BY_CODE = {rule.code:rule for rule in PLT_POSITIVE_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_POSITIVE_RULES)
