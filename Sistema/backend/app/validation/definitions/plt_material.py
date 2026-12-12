"""Existing UI material policy, independent of Excel resolver and tolerance."""
from ..contracts import ConsumerRule
from .plt_strength import K_MINIMUM, K_MAXIMUM

def material_rule(code,field,kind,message,parameters=None,severity='ADVERTENCIA',enabled=False):
    return ConsumerRule(code,field,message,kind,parameters or {},severity=severity,scope=('frontend',),operations=('plt_preview','plt_save'),enabled=enabled)

PLT_MATERIAL_RULES = [
    material_rule('PLT_LITOLOGIA_DISTINTA_MAPEO','litologia_1','plt_ui_lithology_mismatch','No es la litología que registró en mapeo. PLT Fila {row}: registró {actual} y en mapeo figura {expected}. Verifique que el Factor K corresponda a la litología del muestreo.',enabled=True),
    material_rule('PLT_FACTOR_K_RANGO','factor_conversion_k','plt_ui_k_range','PLT Fila {row}: Factor K = {actual} fuera del rango permitido [{min:g}, {max:g}].',{'min':K_MINIMUM,'max':K_MAXIMUM},severity='CRITICA',enabled=True),
    material_rule('PLT_FACTOR_K_INCONGRUENTE','factor_conversion_k','plt_ui_k_match','PLT Fila {row}: Factor K ({actual}) no corresponde a la litología declarada (esperado: {expected}).',{'tolerance':0.1},enabled=True),
]
PLT_MATERIAL_RULES_BY_CODE={r.code:r for r in PLT_MATERIAL_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_MATERIAL_RULES)
