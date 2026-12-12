"""Numeric catalog checks on explicitly parsed legacy values; no mutation or IO."""
from ..contracts import EvaluationContext
from ..legacy_values import get_row_val, sanitize_value


def _applicable(rule, context):
    value = context.row.get(rule.field)
    return value is not None and value not in rule.parameters['ignore']


def _within(rule, value):
    return rule.parameters['min'] <= value <= rule.parameters['max']


def invalid_value(rule, context):
    return _applicable(rule, context) and context.row[rule.field] not in rule.parameters['allowed']


def outside_scale(rule, context):
    return _applicable(rule, context) and not _within(rule, context.row[rule.field])


def intermediate_value(rule, context):
    value = context.row.get(rule.field)
    return (_applicable(rule, context) and _within(rule, value)
            and value not in rule.parameters['allowed'])


def validate_control_blast_properties(row, register):
    from ..definitions.control_blast import CONTROL_BLAST_RULES
    from ..engine import evaluate
    # Preserve original order: control76, control89, blast76, blast89.
    fields = {rule.field:idx for idx,rule in enumerate(CONTROL_BLAST_RULES)
              if rule.kind != 'catalog_intermediate'}
    context = EvaluationContext({field:sanitize_value(get_row_val(row, field), int)
                                 for field in fields}, {})
    rules = sorted(CONTROL_BLAST_RULES,
                   key=lambda r: (fields[r.field], r.kind == 'catalog_intermediate'))
    for rule in rules:
        if rule.enabled and evaluate(rule, context):
            value = context.row[rule.field]
            details = {'value':value}
            if rule.kind == 'catalog_intermediate':
                details['allowed_values'] = rule.parameters['allowed']
            register(rule.field, value, rule.code, **details)
