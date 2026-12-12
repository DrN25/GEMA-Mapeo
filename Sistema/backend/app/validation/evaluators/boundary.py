"""Boundary checks and consumer adapters. No new mandatory fields or corrections."""
from ..contracts import EvaluationContext
from ..normalization import blank
from ..legacy_values import sanitize_value, _clean_k


def parent_missing(rule, context):
    return not context.row['parent']


def required_missing(rule, context):
    data = context.row
    if data['consumer'] == 'window':
        return blank(data['value'])
    if data['consumer'] == 'excel':
        return sanitize_value(data['value'], str, allow_negative=data['allow_negative']) is None
    raise ValueError('Unsupported required-field consumer')


def window_required_fields():
    from ..definitions.boundary import BOUNDARY_RULES_BY_CODE
    return BOUNDARY_RULES_BY_CODE['ERR_CAMPO_OBLIGATORIO_VACIO'].parameters['window_fields']


def window_missing_fields(row, group):
    from ..definitions.boundary import BOUNDARY_RULES_BY_CODE
    from ..engine import evaluate
    rule = BOUNDARY_RULES_BY_CODE['ERR_CAMPO_OBLIGATORIO_VACIO']
    if not rule.enabled:
        return []
    return [key for key in rule.parameters['window_fields'][group]
            if evaluate(rule, EvaluationContext({'consumer':'window','value':row.get(key)}, {}))]


def window_required_message(label):
    from ..definitions.boundary import BOUNDARY_RULES_BY_CODE
    return BOUNDARY_RULES_BY_CODE['ERR_CAMPO_OBLIGATORIO_VACIO'].consumer_messages['window'].format(label=label)


def window_joint_vacant(row):
    from ..definitions.boundary import BOUNDARY_RULES_BY_CODE
    p = BOUNDARY_RULES_BY_CODE['ERR_CAMPO_OBLIGATORIO_VACIO'].parameters
    keys = [key for key in p['window_fields']['discontinuities'] if key not in p['window_vacant_exclusions']]
    return all(blank(row.get(key)) for key in keys + p['window_vacant_extra_fields'])


def excel_required_plan(headers):
    from ..definitions.boundary import BOUNDARY_RULES_BY_CODE
    p = BOUNDARY_RULES_BY_CODE['ERR_CAMPO_OBLIGATORIO_VACIO'].parameters
    structural = {_clean_k(col) for col in p['excel_structural_columns']}
    return [(col, _clean_k(col) in structural, _clean_k(col) in p['excel_negative_columns'])
            for col in headers if col not in p['excel_optional_columns'] and not str(col).startswith('Unnamed:')]


def validate_excel_required(row, plan, is_parent, sin_registro, register):
    from ..definitions.boundary import BOUNDARY_RULES_BY_CODE
    from ..engine import evaluate
    rule = BOUNDARY_RULES_BY_CODE['ERR_CAMPO_OBLIGATORIO_VACIO']
    if not rule.enabled:
        return
    for column, structural, allow_negative in plan:
        if (sin_registro and structural) or (not is_parent and not structural):
            continue
        context = EvaluationContext({'consumer':'excel','value':row.get(column),'allow_negative':allow_negative}, {})
        if evaluate(rule, context):
            register(column, None, rule.code, col_key=column)


def excel_parent_missing(parent):
    from ..definitions.boundary import BOUNDARY_RULES_BY_CODE
    from ..engine import evaluate
    return evaluate(BOUNDARY_RULES_BY_CODE['ERR_CELDA_PADRE_MISSING'], EvaluationContext({'parent':parent}, {}))


def excel_parent_issue(row_number):
    from ..definitions.boundary import BOUNDARY_RULES_BY_CODE
    from ..registry import RULES_REGISTRY, get_rule_severity
    rule = BOUNDARY_RULES_BY_CODE['ERR_CELDA_PADRE_MISSING']
    spec = RULES_REGISTRY[rule.code]
    if not rule.enabled or not spec.enabled or 'backend' not in spec.scope or 'excel_review' not in spec.operations:
        return None
    return {'fila_excel':row_number,'celda_padre':'N/A','celda_hija':'N/A','columna':'CELDA_PADRE',
            'valor_actual':None,'rule_code':rule.code,'tipo_incidencia':get_rule_severity(spec),
            'mensaje':rule.consumer_messages['excel'],'tipo_mapeo':rule.tipo_mapeo}
