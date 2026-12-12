"""Structural relationship rules; numeric values are prepared at the legacy boundary."""
from ..contracts import ReportRule
from ..thresholds import STRUCTURE_DISTANCE_TOLERANCE

EXCEPT_TYPES = ['F', 'SZ', 'BED']
APERTURE_SCALE = 1000.0
DIP_MIN, DIP_MAX = 0, 90

STRUCTURE_RELATION_RULES = [
    ReportRule(
        code='ERR_ESPESOR_NEGATIVO', field='ESPESOR mm.', message='El espesor del relleno no puede ser negativo ({value} mm).',
        kind='structure_negative', parameters={'ignore': [-1.0]}, enabled=True,
        category_code='CAT_ESPESOR_NEGATIVO', columns=('ESPESOR mm.',),
        observation_template='', recommendation_template='',
        description='', technical_formula='',
        example_ok='', example_error='', tipo_mapeo='Mapeo de Celdas'),
    ReportRule(
        code='ERR_ABERTURA_NEGATIVO', field='ABERTURA mm.', message='La abertura total no puede ser negativa ({value} mm).',
        kind='structure_negative', parameters={'ignore': [-1.0]}, enabled=True,
        category_code='CAT_ABERTURA_NEGATIVO', columns=('ABERTURA mm.',),
        observation_template='', recommendation_template='',
        description='', technical_formula='',
        example_ok='', example_error='', tipo_mapeo='Mapeo de Celdas'),
    ReportRule(
        code='ERR_ESPESOR_SUPERIOR_ABERTURA', field='ESPESOR mm.', message="El espesor del relleno ({thickness} mm) es mayor a la abertura ({aperture} mm) para la estructura '{struct_type}'.",
        kind='structure_thickness', parameters={'except_types': EXCEPT_TYPES}, enabled=True,
        category_code='CAT_ESPESOR_SUPERIOR_ABERTURA', columns=('ESPESOR mm.', 'ABERTURA mm.'),
        observation_template='', recommendation_template='',
        description='', technical_formula='',
        example_ok='', example_error='', tipo_mapeo='Mapeo de Celdas'),
    ReportRule(
        code='ERR_ABERTURA_EXCEDE_CELDA', field='ABERTURA mm.', message="La abertura ({aperture} mm) supera la longitud de la celda ({cell_len} m) para la estructura '{struct_type}'.",
        kind='structure_aperture', parameters={'except_types': EXCEPT_TYPES, 'scale': APERTURE_SCALE}, enabled=True,
        category_code='CAT_ABERTURA_EXCEDE_CELDA', columns=('ABERTURA mm.',),
        observation_template='', recommendation_template='',
        description='', technical_formula='',
        example_ok='', example_error='', tipo_mapeo='Mapeo de Celdas'),
    ReportRule(
        code='ERR_CONTINUIDAD_NEGATIVA', field='CONTINUIDAD m.', message='La continuidad no puede ser negativa ({value} m).',
        kind='structure_negative', parameters={'ignore': [-1.0]}, enabled=True,
        category_code='CAT_CONTINUIDAD_NEGATIVA', columns=('CONTINUIDAD m.',),
        observation_template='', recommendation_template='',
        description='', technical_formula='',
        example_ok='', example_error='', tipo_mapeo='Mapeo de Celdas'),
    ReportRule(
        code='ERR_ESPACIAMIENTO_NEGATIVO', field='ESPACIAMIENTO m.', message='El espaciamiento no puede ser negativo ({value} m).',
        kind='structure_negative', parameters={'ignore': [-1.0]}, enabled=True,
        category_code='CAT_ESPACIAMIENTO_NEGATIVO', columns=('ESPACIAMIENTO m.',),
        observation_template='', recommendation_template='',
        description='', technical_formula='',
        example_ok='', example_error='', tipo_mapeo='Mapeo de Celdas'),
    ReportRule(
        code='ERR_DIP_ESTRUC_RANGO', field='DIP_ESTRUC', message='El valor de buzamiento (DIP: {value}°) está fuera del rango permitido {dip_bounds}.'.replace('{dip_bounds}', str([DIP_MIN, DIP_MAX])),
        kind='structure_dip', parameters={'min': DIP_MIN, 'max': DIP_MAX}, enabled=True,
        category_code='CAT_DIP_ESTRUC_RANGO', columns=('DIP',),
        observation_template='', recommendation_template='',
        description='', technical_formula='',
        example_ok='', example_error='', tipo_mapeo='Mapeo de Celdas'),
    ReportRule(
        code='ERR_NUMERO_ESTRUCTURAS_DECIMAL', field='NUMERO DE ESTRUCTURAS', message='El número de estructuras debe ser un número entero (se ingresó: {value}).',
        kind='structure_integer', parameters={}, enabled=True,
        category_code='CAT_NUMERO_ESTRUCTURAS_DECIMAL', columns=('NUMERO DE ESTRUCTURAS',),
        observation_template='', recommendation_template='',
        description='', technical_formula='',
        example_ok='', example_error='', tipo_mapeo='Mapeo de Celdas'),
    ReportRule(
        code='ERR_DISTANCIA_ESTRUCTURA_EXCEDE_CELDA', field='Dist. de estr.', message='La columna Dist. de estr. ({dest} m) supera la longitud de la celda ({largo} m).',
        kind='structure_distance', parameters={'ignore': [-1.0], 'tolerance': STRUCTURE_DISTANCE_TOLERANCE}, enabled=True,
        category_code='CAT_ESTRUCTURA_LIMITES', columns=('Dist. de estr.', 'Dist.Celda'),
        observation_template='', recommendation_template='',
        description='Revisa que la distancia de la estructura no sobrepase la longitud de la celda (Dist.Celda).', technical_formula='d_est ≠ -1 ∧ (d_est < 0 ∨ d_est > Dist.Celda + {tolerance} m)'.replace('{tolerance}', str(STRUCTURE_DISTANCE_TOLERANCE)),
        example_ok='Dist.Celda: 15.0 m, Dist. de estr.: 8.5 m (o -1 si no hay registro)', example_error='Dist.Celda: 15.0 m, Dist. de estr.: 22.0 m', tipo_mapeo='Mapeo de Estructuras'),
]

STRUCTURE_RELATION_RULES_BY_CODE = {rule.code: rule for rule in STRUCTURE_RELATION_RULES}


from ..engine import validate_definitions
validate_definitions(STRUCTURE_RELATION_RULES)

DIP_CATEGORY_NAME = 'Valor de inclinación (Dip) fuera de rango permitido {bounds} grados.'.format(bounds=[DIP_MIN, DIP_MAX])
