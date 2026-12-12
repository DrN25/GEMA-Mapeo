"""Preview adapter for the original UI specimen geometry controls."""
from decimal import Decimal, ROUND_HALF_UP, localcontext
from math import isfinite
from .contracts import EvaluationContext, severity_for
from .engine import evaluate
from .definitions.plt_specimen import PLT_SPECIMEN_RULES
from .evaluators.plt_specimen import failures, mean_width, calculated_diameter
from .service import ruleset_version


def _fixed(value, digits):
    # JS toFixed rounds the exact binary64 value; large values use Number.toString.
    if not isfinite(value):
        return 'Infinity' if value > 0 else '-Infinity'
    if abs(value) >= 1e21:
        return str(value).replace('e+0', 'e+').replace('e-0', 'e-')
    with localcontext() as ctx:
        ctx.prec = 1100
        result = Decimal.from_float(float(value)).quantize(Decimal(1).scaleb(-digits), rounding=ROUND_HALF_UP)
    return format(result, f'.{digits}f')


def evaluate_plt_specimen(rows, *, operation='plt_preview'):
    if operation not in ('plt_preview', 'plt_save'):
        raise ValueError('Unsupported PLT operation')
    issues = []
    for i, cells in enumerate(rows):
        names = ('espesor_d', 'longitud_l', 'ancho_w1', 'ancho_w2', '_raw_de')
        row = {name: (cells.get(name) or {}).get('value') for name in names}
        display = {name: (cells.get(name) or {}).get('display', '') for name in names}
        for rule in PLT_SPECIMEN_RULES:
            if not rule.enabled or operation not in rule.operations or 'frontend' not in rule.scope:
                continue
            if not evaluate(rule, EvaluationContext(row, {})):
                continue
            if rule.kind == 'plt_ui_geometry':
                length_bad, width_bad = failures(rule, row)
                reasons = []
                if length_bad:
                    reasons.append(f"L={display['longitud_l']} cm < D={display['espesor_d']} cm (distancia mín. 0.5D)")
                if width_bad:
                    w = mean_width(row)
                    reasons.append(f"D={display['espesor_d']} cm fuera de {rule.parameters['width_fraction']:g}W < D < W ({_fixed(rule.parameters['width_fraction'] * w, 2)}–{_fixed(w, 2)} cm)")
                message = f"PLT Fila {i+1}: Geometría fuera de norma ASTM/ISRM ({'; '.join(reasons)})."
            else:
                message = f"PLT Fila {i+1}: Diámetro equivalente importado ({display['_raw_de']} cm) difiere en más de ±{rule.parameters['tolerance']:g} cm del calculado ({_fixed(calculated_diameter(row), 4)} cm)."
            issues.append({'fieldId': f'plt-{rule.field}-{i}', 'type': severity_for(rule, operation),
                'ruleId': rule.code, 'section': 'ENSAYOS PLT IRREGULARES', 'message': message})
    return {'status': 'complete', 'coverage': [rule.code for rule in PLT_SPECIMEN_RULES],
            'row_count': len(rows), 'issues': issues, 'ruleset_version': ruleset_version()}
