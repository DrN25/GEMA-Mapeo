"""Sample identity algorithms shared by existing PLT adapters and compatibility facades."""
import re
from ..contracts import EvaluationContext


def invalid_letter(rule, context):
    return context.row['value'] not in rule.parameters['allowed']


def canonical_sample_code(celda, muestra):
    return f"{celda.strip().upper()}{muestra.strip().upper()}"


def compatible_sample_code(actual, celda, muestra):
    if not actual:return False
    actual_normalized = re.sub(r"[\s\-_]", '', str(actual).strip().upper())
    expected_normalized = re.sub(r"[\s\-_]", '', f"{celda}{muestra}".strip().upper())
    return actual_normalized == expected_normalized


def strict_sample_code(actual,cell,sample):
    # Inputs are already trimmed at the UI boundary; do not apply Python strip.
    return actual.upper() == f'{cell}{sample}'.upper()


def invalid_code(rule, context):
    row = context.row
    operation = row.get('operation','excel_review')
    comparison = rule.parameters['comparison_by_operation'].get(operation)
    if comparison is None:raise ValueError('Unmapped sample code operation: '+str(operation))
    comparator = {'compatible':compatible_sample_code,'strict':strict_sample_code}[comparison]
    return not comparator(row['actual'],row['cell'],row['sample'])


def extract_identity(codigo_muestra_raw, celda_raw):
    from ..definitions.plt_identity import EXTRACTABLE_SAMPLE_LETTERS
    cod_str = str(codigo_muestra_raw or '').strip().upper()
    celda_str = str(celda_raw or '').strip().upper()
    if not cod_str and not celda_str:return '', ''
    letters = re.escape(EXTRACTABLE_SAMPLE_LETTERS)
    match = re.match(rf"^([A-Z0-9_-]+?)[\s\-_]*([{letters}])$", cod_str)
    if match:
        cell = match.group(1).replace('-','').replace('_','').strip()
        return celda_str if celda_str else cell, match.group(2)
    return celda_str, ''


def plt_identity_invalid(code, **values):
    from ..definitions.plt_identity import PLT_IDENTITY_RULES_BY_CODE
    from ..engine import evaluate
    return evaluate(PLT_IDENTITY_RULES_BY_CODE[code], EvaluationContext(values, {}))
