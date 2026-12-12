from dataclasses import dataclass, field
from types import MappingProxyType


@dataclass(frozen=True)
class DormantRuleDescriptor:
    """Inventory metadata only; this is deliberately not an executable RuleSpec."""

    code: str
    catalog: str
    category_code: str
    columns: tuple[str, ...]
    message_template: str
    reason: str
    missing: str
    related_code: str | None = None
    observation_template: str = ''
    recommendation_template: str = ''
    enabled: bool = field(default=False, init=False)
    # An unknown evaluator makes accidental passage to the engine fail closed.
    kind: None = field(default=None, init=False, repr=False)


DORMANT_RULES = (
    DormantRuleDescriptor('WRN_RESISTENCIA_89_VALOR_ALEJADO', 'main', 'CAT_RESISTENCIA_VALOR_ALEJADO', ("RESISTENCIA ESTIMADA VALOR '89",), "El puntaje de resistencia '89 ({value}) está fuera de los límites del catálogo. Rangos válidos: R0 (0.0), R1 (1.5) o R2-R6 (1.5 a 15.0).", 'No se encontró emisor para este ID.', 'Confirmar política y condiciones de emisión para la edición 89.', 'WRN_RESISTENCIA_76_VALOR_ALEJADO', "El puntaje de resistencia '89 ({value}) está fuera de los límites del catálogo.", 'Rangos válidos: R0 (0.0), R1 (1.5) o R2-R6 (1.5 a 15.0).'),
    DormantRuleDescriptor('WRN_DIP_DISCREPANCIA_COORD', 'main', 'CAT_DIP_DISCREPANCIA_COORD', ('DIP',), 'El valor de DIP ({actual}°) difiere del calculado por coordenadas ({expected}°). Supera la tolerancia de 2°.', 'No se encontró emisor para este ID.', 'Confirmar geometría, datos de entrada y política de activación.'),
    DormantRuleDescriptor('WRN_AZ_HOLE_DISCREPANCIA', 'main', 'CAT_AZ_HOLE_DISCREPANCIA', ('AZ_HOLE',), 'El valor de AZ_HOLE ({actual}°) difiere del calculado por coordenadas ({expected}°). Supera la tolerancia de 2°.', 'No se encontró emisor para este ID.', 'Confirmar geometría, datos de entrada y política de activación.'),
    DormantRuleDescriptor('WRN_DIP_DIR_TALUD_DISCREPANCIA', 'main', 'CAT_AZ_HOLE_DISCREPANCIA', ('DIP_DIR_TALUD',), 'El valor de DIP_DIR_TALUD ({actual}°) difiere del esperado ({expected}° según AZ_HOLE + 90°). Supera la tolerancia de 2°.', 'No se encontró emisor para este ID.', 'Confirmar convención angular y política de activación.'),
    DormantRuleDescriptor('ERR_PLT_FECHA_FUTURA', 'plt', 'CAT_PLT_FECHA_FUTURA', ('Fecha de ensayo',), "Fecha de ensayo '{value}' es posterior a la fecha actual del sistema.", 'No se encontró emisor; el formato compacto no contiene el campo.', 'Confirmar alcance, fecha de referencia y comportamiento visible.'),
    DormantRuleDescriptor('ERR_PLT_TIPO_ENSAYO_CATALOGO', 'plt', 'CAT_PLT_TIPO_ENSAYO_INVALIDO', ('Tipo de ensayo',), "Tipo de ensayo '{value}' no admitido. Debe ser 'i' (irregular).", 'No se encontró emisor; el formato compacto no contiene el campo.', 'Confirmar alcance y catálogo aplicable.'),
    DormantRuleDescriptor('ERR_PLT_NIVEL_RANGO', 'plt', 'CAT_PLT_NIVEL_NEGATIVO', ('Nivel',), "Nivel con valor '{value}' no puede ser negativo.", 'La rama legacy emite ERR_PLT_NIVEL_NEGATIVO, ID no registrado que se descarta.', 'Decidir ID canónico y comportamiento de negativos.', 'ERR_PLT_NIVEL_NEGATIVO'),
    DormantRuleDescriptor('WRN_PLT_MUESTRA_LETRA_INVALIDA', 'plt', 'CAT_PLT_MUESTRA_INVALIDA', ('Muestra',), "Letra de muestra '{value}' inválida. Debe ser A, B, C o D.", 'No se encontró emisor de este ID.', 'Confirmar si corresponde conservar advertencia separada del error existente.', 'ERR_PLT_MUESTRA_LETRA_INVALIDA'),
    DormantRuleDescriptor('ERR_PLT_TIPO_LITOLOGICO_CATALOGO', 'plt', 'CAT_PLT_TIPO_LITOLOGICO_INVALIDO', ('Tipo litológico',), "Tipo litológico '{value}' no pertenece a los 5 grupos admitidos.", 'No se encontró emisor de este ID.', 'Confirmar catálogo, alcance y relación con la comprobación de congruencia.', 'ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE'),
)
if len({rule.code for rule in DORMANT_RULES}) != len(DORMANT_RULES):
    raise ValueError('Duplicate dormant rule ID')
DORMANT_RULES_BY_CODE = MappingProxyType({rule.code: rule for rule in DORMANT_RULES})
