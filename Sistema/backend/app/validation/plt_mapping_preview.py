"""Mapping-relative PLT checks; preserves previous UI gates without fetching SQL."""
from math import isfinite
from .contracts import EvaluationContext, severity_for
from .definitions.plt_mapping_bounds import PLT_MAPPING_RULES_BY_CODE, validate_mapping_policy
from .evaluators.plt_mapping_bounds import elevation_distance
from .plt_coordinate_preview import ui_fixed_key
from .engine import evaluate
from .service import ruleset_version


def _distance_text(value, decimals):
    if not isfinite(value):
        return 'Infinity'
    key = ui_fixed_key(value, decimals)
    return repr(value).replace('.0e', 'e') if isinstance(key, tuple) else key


def evaluate_plt_mapping(rows, header, *, operation='plt_preview'):
    if operation not in ('plt_preview', 'plt_save'):
        raise ValueError('Unsupported PLT operation')
    rules = PLT_MAPPING_RULES_BY_CODE
    validate_mapping_policy(list(rules.values()))
    issues = []

    def emit(rule, index, field, **message_values):
        if rule.enabled and 'frontend' in rule.scope and operation in rule.operations:
            issues.append({'fieldId': f'plt-{field}-{index}', 'type': severity_for(rule, operation),
                'ruleId': rule.code, 'section': 'ENSAYOS PLT IRREGULARES',
                'message': rule.message.format(row=index+1, **rule.parameters, **message_values)})

    if header is not None:
        plan = [header[field]['value'] for field in ('este_from', 'este_to', 'norte_from', 'norte_to')]
        cotas = [header[field]['value'] for field in ('cota_from', 'cota_to')]
        has_plan = all(value is not None for value in plan) and any(value != 0 for value in plan)
        has_cota = all(value is not None for value in cotas) and any(value != 0 for value in cotas)
        for index, row in enumerate(rows):
            if row['group_key'] and header['cell_key'] and row['group_key'] != header['cell_key']:
                continue
            if has_plan:
                rule = rules['PLT_COORD_FUERA_FROM_TO']
                for field, label in (('este', 'Este'), ('norte', 'Norte')):
                    first, last = header[field+'_from'], header[field+'_to']
                    low, high = sorted((first, last), key=lambda item: item['value'])
                    value = row['coordinates'][field]['value']
                    if value is not None and evaluate(rule, EvaluationContext({'value': value, 'minimum': low['value'], 'maximum': high['value']}, {})):
                        emit(rule, index, field, label=label, value=row['coordinate_text'][field], minimum=low['display'], maximum=high['display'])
            value = row['coordinates']['elevacion']['value']
            if has_cota and value is not None:
                low, high = sorted((header['cota_from'], header['cota_to']), key=lambda item: item['value'])
                critical = rules['PLT_ELEVACION_FUERA_MAPEO']
                distance = elevation_distance(value, low['value'], high['value'], critical.parameters['distance_decimals'])
                context = EvaluationContext({'distance': distance}, {})
                # Critical classification survives disabling its emission, as in the prior if/else.
                rule = critical if evaluate(critical, context) else rules['PLT_ELEVACION_VARIACION_MAPEO']
                if evaluate(rule, context):
                    emit(rule, index, 'elevacion', value=row['coordinate_text']['elevacion'], minimum=low['display'], maximum=high['display'],
                        distance=_distance_text(distance, rule.parameters['display_decimals']),
                        warning_min_text=str(float(rule.parameters['warning_min'])), critical_min_text=str(float(rule.parameters['critical_min'])))
    return {'status': 'complete', 'coverage': list(rules), 'row_count': len(rows),
        'issues': issues, 'ruleset_version': ruleset_version()}
