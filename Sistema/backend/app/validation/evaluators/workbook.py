"""Workbook duplicate and parent/child comparisons over explicit context."""
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value


def duplicate_code(rule, context):
    return context.row['first_row'] != context.row['row_number']


def duplicate_coordinates(rule, context):
    return context.row['previous_cell'] != context.row['cell']


def parent_dip(rule, context):
    actual, expected = context.row['actual'], context.row['expected']
    return actual is not None and expected is not None and abs(abs(actual) - abs(expected)) > rule.parameters['tolerance']


def validate_code_uniqueness(state, cell, row_number, register):
    from ..definitions.workbook import WORKBOOK_RULES_BY_CODE
    from ..engine import evaluate
    rule = WORKBOOK_RULES_BY_CODE['ERR_CODIGO_CELDA_DUPLICADO']
    context = state.code_reference(cell, row_number)
    if rule.enabled and evaluate(rule, context):
        register(rule.field, cell, rule.code, codigo=cell, fila_orig=context.row['first_row'])


def validate_coordinate_uniqueness(state, cell, row_number, coordinates, register):
    from ..definitions.workbook import WORKBOOK_RULES_BY_CODE
    from ..engine import evaluate
    rule = WORKBOOK_RULES_BY_CODE['ERR_COORDENADAS_CELDA_DUPLICADAS']
    context = state.coordinate_reference(cell, row_number, coordinates, rule.parameters['decimals'])
    if rule.enabled and evaluate(rule, context):
        register(rule.field, coordinates[0], rule.code, codigo=cell,
                 otro_codigo=context.row['previous_cell'], fila_orig=context.row['first_row'])


def validate_parent_dip(row, expected, register):
    from ..definitions.workbook import WORKBOOK_RULES_BY_CODE
    from ..engine import evaluate
    rule = WORKBOOK_RULES_BY_CODE['WRN_DIP_TALUD_DISCREPANCIA']
    actual = sanitize_value(get_row_val(row, 'DIP_TALUD'), float, allow_negative=True)
    if rule.enabled and evaluate(rule, EvaluationContext({'actual': actual, 'expected': expected}, {})):
        register(rule.field, actual, rule.code, actual=actual, expected=expected)
