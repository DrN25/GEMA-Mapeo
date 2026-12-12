"""PLT absolute coordinate ranges; legacy category wording is retained explicitly."""
from ..contracts import ReportRule


def coordinate_rule(*, code, field, category, column, label, minimum, maximum,
                    category_description, show_range=False, enabled=False):
    suffix = f" ({minimum:g} a {maximum:g} msnm)" if show_range else ''
    message = f"{label} ({{value}}) fuera de rango v\u00e1lido{suffix}."
    return ReportRule(code, field, message, 'plt_coordinate_range', {'min':minimum,'max':maximum},
                      severity='CRITICA', scope=('backend',), operations=('excel_review',), enabled=enabled,
                      category_code=category, columns=(column,), observation_template=message,
                      description=category_description)


PLT_COORDINATE_RULES = [
    coordinate_rule(code='ERR_PLT_ESTE_RANGO', field='este',
                    category='CAT_PLT_COORD_ESTE_RANGO', column='Este (m)',
                    label='Coordenada Este', minimum=100000, maximum=9999999,
                    category_description='Coordenada Este no puede ser menor o igual a cero.', show_range=False, enabled=True),
    coordinate_rule(code='ERR_PLT_NORTE_RANGO', field='norte',
                    category='CAT_PLT_COORD_NORTE_RANGO', column='Norte (m)',
                    label='Coordenada Norte', minimum=1000000, maximum=99999999,
                    category_description='Coordenada Norte no puede ser menor o igual a cero.', show_range=False, enabled=True),
    coordinate_rule(code='ERR_PLT_ELEVACION_RANGO', field='elevacion',
                    category='CAT_PLT_ELEVACION_RANGO', column='Elevación (msnm)',
                    label='Elevación', minimum=0, maximum=6000,
                    category_description='Elevación (msnm) no puede ser menor o igual a cero.', show_range=True, enabled=True),
]
PLT_COORDINATE_RULES_BY_CODE = {rule.code:rule for rule in PLT_COORDINATE_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_COORDINATE_RULES)
