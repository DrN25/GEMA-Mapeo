"""Existing PLT mandatory policy: fields and conditions declared, preparation implemented behind it."""
from ..contracts import ReportRule

REQUIRED_FIELDS = {
    'campania': {'column': 'Campaña', 'required': {'standard': True}, 'missing': 'blank', 'when': 'always'},
    'fecha_ensayo': {'column': 'Fecha de ensayo', 'required': {'standard': True}, 'missing': 'blank', 'when': 'always'},
    'tipo_ensayo': {'column': 'Tipo de ensayo', 'required': {'standard': True}, 'missing': 'blank', 'when': 'always'},
    'ejecutado_por': {'column': 'Ejecutado por', 'required': {'standard': True}, 'missing': 'blank', 'when': 'always'},
    'zona_muestreo': {'column': 'Zona de mapeo', 'required': {'standard': True}, 'missing': 'blank', 'when': 'always'},
    'nivel': {'column': 'Nivel', 'required': {'standard': True}, 'missing': 'blank', 'when': 'always'},
    'celda_mapeo': {'column': 'Celda de mapeo', 'required': {'standard': True, 'compact': True}, 'missing': 'cell', 'when': 'always'},
    'muestra': {'column': 'Muestra', 'required': {'standard': True}, 'missing': 'normalized_blank', 'when': 'always'},
    'codigo_muestra': {'column': 'Código de muestra', 'required': {'standard': True, 'compact': True}, 'missing': 'code', 'when': 'always'},
    'litologia_1': {'column': 'Litología 1', 'required': {'standard': True, 'compact': True}, 'missing': 'normalized', 'when': 'always'},
    'litologia_2': {'column': 'Litología 2', 'required': {'standard': True, 'compact': True}, 'missing': 'normalized', 'when': 'always'},
    'litologia_3': {'column': 'Litología 3', 'required': {'standard': True, 'compact': True}, 'missing': 'normalized', 'when': 'always'},
    'tipo_litologico': {'column': 'Tipo litológico', 'required': {'standard': True}, 'missing': 'normalized', 'when': 'resolved_lithology'},
    'este': {'column': 'Este (m)', 'required': {'standard': True, 'compact': True}, 'missing': 'blank', 'when': 'always'},
    'norte': {'column': 'Norte (m)', 'required': {'standard': True, 'compact': True}, 'missing': 'blank', 'when': 'always'},
    'elevacion': {'column': 'Elevación (msnm)', 'required': {'standard': True, 'compact': True}, 'missing': 'blank', 'when': 'always'},
    'espesor_d': {'column': 'Espesor D (cm)', 'required': {'standard': True, 'compact': True}, 'missing': 'blank', 'when': 'always'},
    'longitud_l': {'column': 'Longitud L (cm)', 'required': {'standard': True, 'compact': True}, 'missing': 'blank', 'when': 'always'},
    'ancho_w1': {'column': 'Ancho W1 (cm)', 'required': {'standard': True, 'compact': True}, 'missing': 'blank', 'when': 'always'},
    'ancho_w2': {'column': 'Ancho W2 (cm)', 'required': {'standard': True, 'compact': True}, 'missing': 'blank', 'when': 'always'},
    'ancho_w': {'column': 'Ancho W (cm)', 'required': {'standard': True, 'compact': True}, 'missing': 'blank', 'when': 'width_ready'},
    'muestra_valida_long': {'column': 'Muestra válida - Longitud', 'required': {'standard': True, 'compact': True}, 'missing': 'normalized', 'when': 'length_ready'},
    'muestra_valida_ancho': {'column': 'Muestra válida - Ancho', 'required': {'standard': True, 'compact': True}, 'missing': 'normalized', 'when': 'width_flag_ready'},
    'fuerza_p': {'column': 'Fuerza P (kN)', 'required': {'standard': True, 'compact': True}, 'missing': 'blank', 'when': 'always'},
    'direccion_rotura': {'column': 'Dirección de rotura', 'required': {'standard': True, 'compact': True}, 'missing': 'normalized', 'when': 'always'},
    'tipo_fractura': {'column': 'Tipo de fractura', 'required': {'standard': True, 'compact': True}, 'missing': 'normalized', 'when': 'always'},
    'diametro_equiv': {'column': 'Diámetro equivalente (cm)', 'required': {'standard': True, 'compact': True}, 'missing': 'number', 'when': 'diameter_ready'},
    'f': {'column': 'Factor F', 'required': {'standard': True, 'compact': True}, 'missing': 'number', 'when': 'factor_ready'},
    'is_mpa': {'column': 'Is (MPa)', 'required': {'standard': True, 'compact': True}, 'missing': 'number', 'when': 'is_ready'},
    'is50_mpa': {'column': 'Is(50) (MPa)', 'required': {'standard': True, 'compact': True}, 'missing': 'number', 'when': 'is50_ready'},
    'factor_k': {'column': 'Factor de conversión K', 'required': {'standard': True}, 'missing': 'number', 'when': 'always'},
    'ucs_mpa': {'column': 'RCS/UCS (MPa)', 'required': {'standard': True, 'compact': True}, 'missing': 'number', 'when': 'ucs_ready'},
    'resistencia_isrm': {'column': 'Resistencia ISRM', 'required': {'standard': True, 'compact': True}, 'missing': 'normalized', 'when': 'isrm_ready'},
}


def required_rule(*,fields=None,enabled=False):
    fields=REQUIRED_FIELDS if fields is None else fields
    message="Campo obligatorio se encuentra vac\u00edo: '{col_name}'."
    return ReportRule('ERR_PLT_CAMPO_OBLIGATORIO_VACIO','required',message,'plt_required',{'fields':fields},
                      severity='VACIO',scope=('backend',),operations=('excel_review',),enabled=enabled,
                      category_code='CAT_CAMPO_OBLIGATORIO_VACIO',columns=tuple(p['column'] for p in fields.values()),
                      observation_template=message,description='Campo obligatorio se encuentra vac\u00edo.')


PLT_REQUIRED_RULES = [required_rule(enabled=True)]
PLT_REQUIRED_RULES_BY_CODE = {r.code:r for r in PLT_REQUIRED_RULES}

from ..engine import validate_definitions
validate_definitions(PLT_REQUIRED_RULES)
