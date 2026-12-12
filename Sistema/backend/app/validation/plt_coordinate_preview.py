"""UI coordinate groups, preserving the existing consumer's rounding and presentation."""
from decimal import Decimal, ROUND_HALF_UP, localcontext
from .contracts import EvaluationContext, severity_for
from .engine import evaluate
from .definitions.plt_group_integrity import PLT_COORDINATE_UI, PLT_GROUP_INTEGRITY_RULES_BY_CODE
from .service import ruleset_version


def ui_fixed_key(value, decimals):
    """ECMAScript toFixed equality key on finite prepared binary64 numbers.

    At 1e21 toFixed uses Number.toString: equal strings imply equal numbers.
    Below it, rounding ties select the larger magnitude; retain negative rounded
    zero, but normalize input -0 exactly as JS. Excel keeps Python round.
    """
    value = float(value)
    if abs(value) >= 1e21:
        return ('large', value)
    with localcontext() as context:
        context.prec = 64
        rounded = Decimal.from_float(abs(value)).quantize(Decimal(1).scaleb(-decimals), rounding=ROUND_HALF_UP)
    return ('-' if value < 0 else '') + format(rounded, f'.{decimals}f')


def evaluate_plt_coordinate_duplicates(rows, *, operation='plt_preview'):
    if operation not in ('plt_preview', 'plt_save'):
        raise ValueError('Unsupported PLT operation')
    code = 'ERR_PLT_COORD_DUPLICADAS_EN_CELDA'
    rule = PLT_GROUP_INTEGRITY_RULES_BY_CODE[code]
    binding = PLT_COORDINATE_UI[code]
    groups = {}
    for index, row in enumerate(rows):
        key = row['group_key']
        if not key:
            continue
        group = groups.setdefault(key, {'display': row['display_cell'], 'coordinates': {}})
        values = row['coordinates']
        if any(values[field]['value'] is None for field in ('este', 'norte', 'elevacion')):
            continue
        precision = rule.parameters
        coordinate = tuple(ui_fixed_key(values[field]['value'], precision[parameter]) for field, parameter in (
            ('este', 'east_decimals'), ('norte', 'north_decimals'), ('elevacion', 'elevation_decimals')))
        group['coordinates'].setdefault(coordinate, []).append(index)
    issues = []
    if rule.enabled and 'frontend' in rule.scope and operation in rule.operations:
        for group in groups.values():
            for positions in group['coordinates'].values():
                if not evaluate(rule, EvaluationContext({'occurrences': positions}, {})):
                    continue
                first = positions[0]
                reference = rows[first]['coordinates']
                for index in positions[1:]:
                    message = binding['message'].format(row=index+1, cell=group['display'], first=first+1,
                        east=reference['este']['display'], north=reference['norte']['display'], elevation=reference['elevacion']['display'])
                    issues.append({'fieldId': f'plt-este-{index}', 'type': severity_for(rule, operation),
                        'ruleId': binding['id'], 'section': 'ENSAYOS PLT IRREGULARES', 'message': message})
    return {'status': 'complete', 'coverage': [binding['id']], 'row_count': len(rows),
            'issues': issues, 'ruleset_version': ruleset_version()}
