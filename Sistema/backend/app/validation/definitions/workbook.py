"""Workbook-only mapping rules; state and evaluation are separate."""
from ..contracts import ReportRule

COORDINATE_KEY_DECIMALS = 2
PARENT_DIP_TOLERANCE = 2.0


def _rule(code, category, columns, message, **metadata):
    if code == 'ERR_CODIGO_CELDA_DUPLICADO':
        kind, parameters = 'workbook_code', {}
    elif code == 'ERR_COORDENADAS_CELDA_DUPLICADAS':
        kind, parameters = 'workbook_coordinates', {'decimals': COORDINATE_KEY_DECIMALS}
        # Preserve legacy catalog wording; actual comparison is rounded-key equality, not distance.
    else:
        kind, parameters = 'workbook_parent_dip', {'tolerance': PARENT_DIP_TOLERANCE}
        message = f"La inclinaci\u00f3n del talud (DIP_TALUD: {{actual}}\u00b0) difiere del valor esperado ({{expected}}\u00b0). Supera la tolerancia de {parameters['tolerance']:g}\u00b0."
    return ReportRule(code=code, field=columns[0], message=message, kind=kind, parameters=parameters,
        enabled=True, severity='ADVERTENCIA' if kind == 'workbook_parent_dip' else 'CRITICA',
        scope=('backend',), operations=('excel_review',), category_code=category,
        columns=tuple(columns), observation_template=message, **metadata)


WORKBOOK_RULES = [
    _rule('ERR_CODIGO_CELDA_DUPLICADO', 'CAT_DUPLICADOS_CELDA', ['CELDA'], "El código de celda '{codigo}' está repetido en el archivo (aparece primero en la fila {fila_orig}).",
        description='Revisa que el código de la celda no se repita en filas separadas del archivo.',
        technical_formula='Código de celda único en el archivo',
        example_ok="Celda 'FW-101' registrada en un solo bloque continuo de filas",
        example_error="Celda 'FW-101' reaparece en la fila 450 después de haber cerrado en la fila 35",
        tipo_mapeo='Mapeo de Celdas',
    ),
    _rule('ERR_COORDENADAS_CELDA_DUPLICADAS', 'CAT_DUPLICADOS_GEOMETRIA', ['ESTE_FROM', 'NORTE_FROM', 'COTA_FROM', 'ESTE_TO', 'NORTE_TO', 'COTA_TO'], "La celda '{codigo}' tiene las mismas coordenadas FROM-TO que la celda '{otro_codigo}' (registrada en la fila {fila_orig}).",
        description='Revisa que dos celdas con distinto nombre no tengan las mismas coordenadas de inicio y fin.',
        technical_formula='‖FROM_A - FROM_B‖ ≤ 0.05 m ∧ ‖TO_A - TO_B‖ ≤ 0.05 m',
        example_ok='Celda A en [FROM1 -> TO1] y Celda B en [FROM2 -> TO2]',
        example_error='Celda A y Celda B tienen exactamente las mismas coordenadas UTM de inicio y fin',
        tipo_mapeo='Mapeo de Celdas',
    ),
    _rule('WRN_DIP_TALUD_DISCREPANCIA', 'CAT_DIP_TALUD_DISCREPANCIA', ['DIP_TALUD'], '',
        description='',
        technical_formula='',
        example_ok='',
        example_error='',
        tipo_mapeo='Mapeo de Celdas',
    ),
 ]
WORKBOOK_RULES_BY_CODE = {rule.code: rule for rule in WORKBOOK_RULES}

from ..engine import validate_definitions
validate_definitions(WORKBOOK_RULES)
