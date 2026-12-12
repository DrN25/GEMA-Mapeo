"""Scalar comparisons. Parsing retains existing mapping sentinel semantics."""
from ..normalization import number

def numeric_range(rule, context):
    value = number(context.row.get(rule.field))
    return value is not None and not rule.parameters['min'] <= value <= rule.parameters['max']

def zero(rule, context):
    return number(context.row.get(rule.field)) == 0

def negative(rule, context):
    value = number(context.row.get(rule.field))
    return value is not None and value < 0

def maximum(rule, context):
    value = number(context.row.get(rule.field))
    return value is not None and value > rule.parameters['max']

def integer(rule, context):
    value = number(context.row.get(rule.field))
    return value is not None and not value.is_integer()
