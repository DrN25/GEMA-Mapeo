"""PLT dimensional relationships; no changes to legacy preparation or activation."""
from ..contracts import ReportRule

PLT_REVIEW_TOLERANCE = 0.1
WIDTH_FRACTION = 0.3
MEAN_DECIMALS = 3
LIMIT_DECIMALS = 2


def geometry_rule(*, code, field, category, columns, kind, template, category_template,
                  severity='CRITICA', parameters=None, enabled=False):
    parameters = {} if parameters is None else dict(parameters)
    def text(value):
        return value.replace('{fraction:g}', format(parameters.get('width_fraction', WIDTH_FRACTION), 'g'))
    message = text(template)
    return ReportRule(code, field, message, kind, parameters, severity=severity,
                      scope=('backend',), operations=('excel_review',), enabled=enabled,
                      category_code=category, columns=tuple(columns), observation_template=message,
                      description=text(category_template))


PLT_GEOMETRY_RULES = [
    geometry_rule(code='ERR_PLT_ANCHO_W_INCONGRUENTE', field='ancho_w',
                  category='CAT_PLT_ANCHO_W_INCONGRUENTE', columns=('Ancho W (cm)',), kind='plt_width_mean',
                  template='El ancho W ({actual} cm) no coincide con el promedio (W1+W2)/2 = ({w1}+{w2})/2 = {expected} cm.',
                  category_template='Ancho W (cm) no coincide con el promedio de W1 y W2.', severity='CRITICA',
                  parameters={'mean_decimals':MEAN_DECIMALS}, enabled=True),
    geometry_rule(code='ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE', field='muestra_valida_long',
                  category='CAT_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE', columns=('Muestra válida - Longitud',), kind='plt_length_flag',
                  template="Criterio Longitud (L >= D): con L={l} cm y D={d} cm se esperaba '{expected}', pero se registró '{actual}'.",
                  category_template='La validación de longitud (L >= D) no coincide con las medidas registradas.', severity='CRITICA',
                  parameters={}, enabled=True),
    geometry_rule(code='ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE', field='muestra_valida_ancho',
                  category='CAT_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE', columns=('Muestra válida - Ancho',), kind='plt_width_flag',
                  template="Criterio Ancho ({fraction:g}*W < D < W): con {fraction:g}*W={lim_inf} cm, D={d} cm y W={w} cm se esperaba '{expected}', pero se registró '{actual}'.",
                  category_template='La validación de ancho ({fraction:g}W < D < W) no coincide con las medidas registradas.', severity='CRITICA',
                  parameters={'width_fraction':WIDTH_FRACTION, 'limit_decimals':LIMIT_DECIMALS}, enabled=True),
    geometry_rule(code='WRN_PLT_GEOMETRIA_FUERA_NORMA', field='muestra_valida_ancho',
                  category='CAT_PLT_GEOMETRIA_INVALIDA', columns=('Muestra válida - Longitud', 'Muestra válida - Ancho'), kind='plt_geometry_warning',
                  template='Probeta fuera de criterio geométrico ASTM/ISRM ({motivo}).',
                  category_template='Geometría de probeta fuera de norma ASTM/ISRM ({fraction:g}W < D < W o L >= D).', severity='ADVERTENCIA',
                  parameters={'width_fraction':WIDTH_FRACTION, 'limit_decimals':LIMIT_DECIMALS}, enabled=True),
]
PLT_GEOMETRY_RULES_BY_CODE = {rule.code:rule for rule in PLT_GEOMETRY_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_GEOMETRY_RULES)
