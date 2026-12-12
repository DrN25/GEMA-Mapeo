"""Existing PLT load warnings and conditional observation; consumer differences are explicit."""
from ..contracts import ConsumerRule

LOAD_LIMITS = {'warning_min': 55.0, 'verification_min': 60.0}

PLT_LOAD_UI = {
    'WRN_PLT_CARGA_P_ALTA': {
        'id':'PLT_CARGA_P_PRECAUCION',
        'message':'PLT Fila {row}: Fuerza P = {value} kN supera el l\u00edmite recomendado de {warning_min:g} kN (precauci\u00f3n {warning_min:g}\u2013{verification_min:g} kN).',
    },
    'ERR_PLT_CARGA_P_VERIFICACION': {
        'id':'PLT_CARGA_P_VERIFICACION',
        'message':'PLT Fila {row}: Alerta de verificaci\u00f3n de registro \u2014 Fuerza P = {value} kN (> {verification_min:g} kN). Verifique la carga y consigne motivo en Observaciones.',
    },
    'ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P': {
        'id':'CAMPO_OBLIGATORIO_VACIO', 'coverage_id':'ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P',
        'field':'observaciones',
        'message':"PLT Irregulares (Fila {row}): Fuerza P = {value} kN (> {verification_min:g} kN). Es obligatorio registrar un comentario en 'Observaciones'.",
    },
}
# Existing UI behavior: high load is warning here, critical in the Excel report.
PLT_LOAD_CONSUMER_SEVERITIES = {
    'ERR_PLT_CARGA_P_VERIFICACION': {'plt_preview':'ADVERTENCIA','plt_save':'ADVERTENCIA'},
}


def _text(template, limits):
    return template.replace('{warning_min:g}', format(limits['warning_min'], 'g')).replace(
        '{verification_min:g}', format(limits['verification_min'], 'g'))


def load_rule(code, mode, severity, field, category, columns, template, *, limits=None, enabled=False):
    limits = LOAD_LIMITS if limits is None else limits
    message = _text(template, limits)
    ui = code in PLT_LOAD_UI
    return ConsumerRule(code, field, message, 'plt_load', {**limits, 'mode': mode},
                      severity=severity, scope=('backend','frontend') if ui else ('backend',),
                      operations=('excel_review','plt_preview','plt_save') if ui else ('excel_review',), enabled=enabled,
                      consumer_severities=dict(PLT_LOAD_CONSUMER_SEVERITIES.get(code,{})),
                      category_code=category, columns=columns, observation_template=message)


LOAD_DECLARATIONS = [
    ('WRN_PLT_CARGA_P_ALTA', 'precaution', 'ADVERTENCIA', 'fuerza_p', 'CAT_PLT_CARGA_P_PRECAUCION', ('Fuerza P (kN)',), 'Carga aplicada P = {value} kN supera el límite recomendado de {warning_min:g} kN (rango de precaución {warning_min:g}–{verification_min:g} kN).', 'Carga aplicada P supera {warning_min:g} kN (rango de precaución {warning_min:g}–{verification_min:g} kN).'),
    ('ERR_PLT_CARGA_P_VERIFICACION', 'verification', 'CRITICA', 'fuerza_p', 'CAT_PLT_CARGA_P_VERIFICACION', ('Fuerza P (kN)',), 'Carga aplicada P = {value} kN supera {verification_min:g} kN: alerta de verificación del registro (requiere comentario obligatorio en Observaciones).', 'Carga aplicada P supera {verification_min:g} kN (alerta de verificación del registro).'),
    ('ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P', 'observation', 'VACIO', 'observaciones', 'CAT_PLT_OBSERVACION_OBLIGATORIA_P', ('Observaciones',), 'Carga aplicada P = {p} kN (> {verification_min:g} kN): es obligatorio registrar un comentario en Observaciones.', 'Observación obligatoria vacía para ensayo con Fuerza P > {verification_min:g} kN.'),
]

PLT_LOAD_RULES = [load_rule(*row[:7], enabled=True) for row in LOAD_DECLARATIONS]
PLT_LOAD_RULES_BY_CODE = {rule.code: rule for rule in PLT_LOAD_RULES}
PLT_LOAD_CATEGORY_NAMES = {row[4]: _text(row[7], LOAD_LIMITS) for row in LOAD_DECLARATIONS}

from ..engine import validate_definitions
validate_definitions(PLT_LOAD_RULES)
