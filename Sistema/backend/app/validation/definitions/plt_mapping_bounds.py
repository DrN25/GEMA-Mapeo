"""Existing interface checks against the selected mapping header; no Excel activation."""
from ..contracts import ConsumerRule

ELEVATION_POLICY = {'warning_min': 1.0, 'critical_min': 1.5, 'distance_decimals': 4, 'display_decimals': 2}


def mapping_rule(*, code, field, kind, parameters, message, severity='CRITICA', enabled=False):
    return ConsumerRule(code, field, message, kind, dict(parameters), severity=severity,
        scope=('frontend',), operations=('plt_preview', 'plt_save'), enabled=enabled)


PLT_MAPPING_RULES = [
    mapping_rule(code='PLT_COORD_FUERA_FROM_TO', field='plan', kind='plt_mapping_plan',
        parameters={'tolerance': .01}, enabled=True,
        message='PLT Fila {row}: Coordenada {label} ({value}) fuera del rango FROM–TO de mapeo [{minimum}, {maximum}].'),
    mapping_rule(code='PLT_ELEVACION_FUERA_MAPEO', field='elevacion', kind='plt_mapping_elevation_critical',
        parameters=ELEVATION_POLICY, enabled=True,
        message='PLT Fila {row}: Elevación ({value} msnm) excede ±{critical_min:g} m respecto al mapeo [{minimum}, {maximum}] (desviación: {distance} m).'),
    mapping_rule(code='PLT_ELEVACION_VARIACION_MAPEO', field='elevacion', kind='plt_mapping_elevation_warning',
        parameters=ELEVATION_POLICY, severity='ADVERTENCIA', enabled=True,
        message='PLT Fila {row}: Elevación ({value} msnm) varía {distance} m respecto al mapeo [{minimum}, {maximum}] (rango {warning_min_text}–{critical_min_text} m).'),
]
PLT_MAPPING_RULES_BY_CODE = {rule.code: rule for rule in PLT_MAPPING_RULES}


def validate_mapping_policy(rules):
    from ..engine import validate_definitions
    validate_definitions(rules)
    policies = [rule.parameters for rule in rules if rule.kind.startswith('plt_mapping_elevation_')]
    if policies and any(policy != policies[0] for policy in policies):
        raise ValueError('PLT mapping elevation rules require one shared band policy')


validate_mapping_policy(PLT_MAPPING_RULES)
