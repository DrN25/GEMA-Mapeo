"""PLT interface specimen controls; new instances are disabled by default."""
from ..contracts import ConsumerRule
from .plt_geometry import WIDTH_FRACTION
from .plt_formulas import DIAMETER_TOLERANCE


def specimen_rule(code, field, message, kind, parameters, *, enabled=False):
    return ConsumerRule(code, field, message, kind, parameters, severity='ADVERTENCIA',
        scope=('frontend',), operations=('plt_preview', 'plt_save'), enabled=enabled)


PLT_SPECIMEN_RULES = [
    specimen_rule('PLT_GEOMETRIA_FUERA_NORMA', 'espesor_d',
        'Geometría fuera de norma ASTM/ISRM', 'plt_ui_geometry',
        {'width_fraction': WIDTH_FRACTION}, enabled=True),
    specimen_rule('PLT_DIAMETRO_EQUIV_TOLERANCIA', 'diametro_equivalente',
        'Diámetro equivalente importado fuera de tolerancia', 'plt_ui_diameter',
        {'tolerance': DIAMETER_TOLERANCE}, enabled=True),
]
PLT_SPECIMEN_RULES_BY_CODE = {rule.code: rule for rule in PLT_SPECIMEN_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_SPECIMEN_RULES)
