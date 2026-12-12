"""Predicates for the UI material checks."""
def lithology_mismatch(rule, context):
    return context.row['actual'] != context.row['expected']

def k_range(rule, context):
    return context.row['actual'] < rule.parameters['min'] or context.row['actual'] > rule.parameters['max']

def k_match(rule, context):
    return context.row['expected'] is not None and abs(context.row['actual']-context.row['expected']) > rule.parameters['tolerance']
