"""Mapping geology rules; heavy catalog resolution lives outside the rule definitions."""
from ..contracts import ReportRule

STRENGTH_DECIMALS = 2
K_TOLERANCE_MPA = 1.0

GEOLOGY_RULES = [
    ReportRule(code='ERR_LITOLOGIA_COMBINACION_INVALIDA', field='Lito 1', message="Combinación litológica (Lito 1: '{l1}', Lito 2: '{l2}', Lito 3: '{l3}') no válida según el catálogo.",
        kind='geology_combination', parameters={}, severity='CRITICA',
        enabled=True, category_code='CAT_LITOLOGIA_COMBINACION_INVALIDA', columns=('Lito 1', 'Lito 2', 'Lito 3'),
        observation_template="Combinación litológica (Lito 1: '{l1}', Lito 2: '{l2}', Lito 3: '{l3}') no válida según el catálogo.", recommendation_template=''),
    ReportRule(code='ERR_UNIDAD_LITOLOGICA_INCONGRUENTE', field='Unidad Litologica', message="La unidad litológica '{value}' no coincide con la litología registrada. Se esperaba '{expected_group}'.",
        kind='geology_unit', parameters={}, severity='CRITICA',
        enabled=True, category_code='CAT_UNIDAD_LITOLOGICA_INCONGRUENTE', columns=('Unidad Litologica',),
        observation_template="La unidad litológica '{value}' no coincide con la litología registrada.", recommendation_template="Se esperaba '{expected_group}'."),
    ReportRule(code='ERR_UCS_DIVERGENTE_IS50', field='( UCS )  (Mpa)', message='Los valores de UCS ({ucs_val} MPa) e Is50 ({is50_val} MPa) no guardan relación física válida.',
        kind='geology_strength_order', parameters={'decimals': STRENGTH_DECIMALS}, severity='CRITICA',
        enabled=True, category_code='CAT_UCS_DIVERGENTE_IS50', columns=('( UCS )  (Mpa)', 'is50 (Mpa)'),
        observation_template='Los valores de UCS ({ucs_val} MPa) e Is50 ({is50_val} MPa) no guardan relación física válida.', recommendation_template=''),
    ReportRule(code='WRN_UCS_VS_IS50_K_DIVERGENTE', field='( UCS )  (Mpa)', message='El valor de UCS ({ucs_val} MPa) difiere del producto Is50 * K ({is50_val} * {factor_k} = {expected_ucs:.2f} MPa).',
        kind='geology_strength_k', parameters={'decimals': STRENGTH_DECIMALS, 'tolerance': K_TOLERANCE_MPA}, severity='ADVERTENCIA',
        enabled=True, category_code='CAT_UCS_VS_IS50_K_DIVERGENTE', columns=('( UCS )  (Mpa)', 'is50 (Mpa)'),
        observation_template='El valor de UCS ({ucs_val} MPa) difiere del producto Is50 * K ({is50_val} * {factor_k} = {expected_ucs:.2f} MPa).', recommendation_template=''),
 ]
GEOLOGY_RULES_BY_CODE = {rule.code: rule for rule in GEOLOGY_RULES}

from ..engine import validate_definitions
validate_definitions(GEOLOGY_RULES)
