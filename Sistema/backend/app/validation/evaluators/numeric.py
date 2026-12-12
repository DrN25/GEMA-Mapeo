"""Generic finite-number evaluation; parsing remains centralized in normalization."""
from ..contracts import EvaluationContext
from ..normalization import blank, number


def invalid_finite_number(rule, context):
    value = context.row['value']
    return not blank(value) and number(value) is None


def numeric_fields(group):
    from ..definitions.numeric import NUMERIC_RULE
    return NUMERIC_RULE.parameters[group]


def invalid_numeric_fields(row, group):
    from ..definitions.numeric import NUMERIC_RULE
    from ..engine import evaluate
    if not NUMERIC_RULE.enabled:
        return []
    return [key for key in NUMERIC_RULE.parameters[group]
            if evaluate(NUMERIC_RULE, EvaluationContext({'value':row.get(key)}, {}))]


def numeric_updates(row, group):
    # Keep legacy coercion independent of activation: no invalid value reaches downstream arithmetic.
    return {key:number(row.get(key), sentinel=False) for key in numeric_fields(group) if not blank(row.get(key))}


def numeric_window_message(label):
    from ..definitions.numeric import NUMERIC_RULE
    return NUMERIC_RULE.consumer_messages['window'].format(label=label)


def register_excel_numeric(header, joint, register, is_parent):
    from ..adapters import HEADER_COLUMNS, JOINT_COLUMNS
    from ..definitions.numeric import NUMERIC_RULE
    if is_parent:
        for key in invalid_numeric_fields(header, 'excel_header_fields'):
            register(HEADER_COLUMNS.get(key,key), header.get(key), NUMERIC_RULE.code)
    for key in invalid_numeric_fields(joint, 'excel_joint_fields'):
        register(JOINT_COLUMNS.get(key,key), joint.get(key), NUMERIC_RULE.code)
