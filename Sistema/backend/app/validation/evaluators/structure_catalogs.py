"""String catalogs and prepared numeric ranges for discontinuities."""
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value


def _value(rule, context):
    value = context.row.get(rule.field)
    if value is None:
        return None
    return value.upper() if rule.parameters['case']=='upper' else value.lower()


def invalid_string(rule, context):
    value = _value(rule, context)
    return value is not None and value not in rule.parameters['ignore'] and value not in rule.parameters['allowed']


def legacy_alias(rule, context):
    value = _value(rule, context)
    return (value is not None and value not in rule.parameters['allowed']
            and value == rule.parameters['alias'])


def outside_prepared_range(rule, context):
    # Already parsed by the legacy boundary. Re-parsing -1 would erase -1.5 -> int(-1).
    value = context.row.get(rule.field)
    return (value is not None and value not in rule.parameters['ignore']
            and not rule.parameters['min'] <= value <= rule.parameters['max'])


def validate_structure_catalogs(row, structure_type, register):
    from ..definitions.structure_catalogs import STRUCTURE_CATALOG_RULES, STRUCTURE_INPUTS
    from ..engine import evaluate
    prepared = {}
    parsers = {'text':str, 'integer':int}
    for field, (parser, allow_negative) in STRUCTURE_INPUTS.items():
        prepared[field] = structure_type if parser=='type' else sanitize_value(
            get_row_val(row, field),parsers[parser],allow_negative=allow_negative)
    context = EvaluationContext(prepared,{})
    for rule in STRUCTURE_CATALOG_RULES:
        if not rule.enabled or not evaluate(rule,context):
            continue
        value = context.row[rule.field]
        details = {} if rule.kind=='catalog_alias' else {'value':value}
        if rule.code=='ERR_TIPO_ESTRUCTURA_INVALIDO':
            details['allowed_types'] = rule.parameters['allowed']
        elif rule.code.startswith('ERR_RELLENO_'):
            details['allowed_fill_types'] = rule.parameters['allowed']
        elif rule.code=='ERR_ALTERACION_INVALIDA':
            details['allowed_alteration_types'] = rule.parameters['allowed']
        register(rule.field,value,rule.code,**details)
