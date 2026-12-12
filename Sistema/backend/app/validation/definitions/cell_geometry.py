"""Cell geometry descriptors; coordinate preparation remains consumer-specific."""
from ..contracts import ReportRule
from .cell_geometry_policy import CELL_THRESHOLDS as T
from ..thresholds import tolerance_text

KINDS = {
    'GEOM_ERR_COORD_FUERA_DE_PROYECTO': 'cell_coordinate_range',
    'GEOM_ERR_SEGMENTO_DEGENERADO': 'cell_segment',
    'GEOM_WRN_COTA_VS_NIVEL': 'cell_level',
    'ERR_DISTANCIA_CELDA_DISCREPANCIA_COORD': 'cell_length',
}


def _rule(code, category, columns, message, **metadata):
    kind = KINDS[code]
    if kind == 'cell_coordinate_range':
        p = {'ranges': {col: [T[f'COORD_{axis}_MIN'], T[f'COORD_{axis}_MAX']]
             for col,axis in zip(columns, ('ESTE','NORTE','COTA','ESTE','NORTE','COTA'))}}
        message = (f"La coordenada {{columna}} con valor '{{valor}}' est\u00e1 fuera del rango del proyecto [Este: {T['COORD_ESTE_MIN']:,.15g} - {T['COORD_ESTE_MAX']:,.15g}, Norte: {T['COORD_NORTE_MIN']:,.15g} - {T['COORD_NORTE_MAX']:,.15g}, Cota: {T['COORD_COTA_MIN']:.15g}-{T['COORD_COTA_MAX']:.15g}].").replace(',', ' ')
        metadata['technical_formula'] = f"Este \u2208 [{T['COORD_ESTE_MIN']:.15g}, {T['COORD_ESTE_MAX']:.15g}] \u2227 Norte \u2208 [{T['COORD_NORTE_MIN']:.15g}, {T['COORD_NORTE_MAX']:.15g}] \u2227 Cota \u2208 [{T['COORD_COTA_MIN']:.15g}, {T['COORD_COTA_MAX']:.15g}]"
    elif kind == 'cell_segment':
        p = {'min': T['MIN_SEGMENT_LENGTH']}
        metadata['technical_formula'] = f"\u221a(\u0394X\u00b2 + \u0394Y\u00b2 + \u0394Z\u00b2) < {p['min']:g} m"
    elif kind == 'cell_level':
        p = {'tolerance': T['COTA_VS_NIVEL_MAX_DIFF'], 'display_decimals': 2}
        message = f"La cota promedio ({{cota_prom}} m) no coincide con el Nivel ({{nivel}}). Diferencia de {{diff}} m (tolerancia: {p['tolerance']:g} m)."
        metadata['description'] = f"Revisa que la cota promedio entre FROM y TO no se aleje m\u00e1s de {p['tolerance']:g} m del valor en la columna Nivel."
        metadata['technical_formula'] = f"|((Cota_FROM + Cota_TO)/2) - Nivel| > {p['tolerance']} m"
    else:
        p = {'tolerance': T['DISTANCIA_CELDA_MAX_DIFF'], 'display_decimals': 2}
        message = f"La distancia declarada en Dist.Celda ({{decl}} m) difiere de la calculada por coordenadas ({{calc}} m) en {{diff}} m (tolerancia: {tolerance_text(p['tolerance'])} m)."
        metadata['technical_formula'] = f"|D_3D - Dist.Celda| > {tolerance_text(p['tolerance'])} m, donde D_3D = \u221a(\u0394X\u00b2 + \u0394Y\u00b2 + \u0394Z\u00b2)"
    shared = kind == 'cell_segment'
    return ReportRule(code=code, field=columns[0], message=message, kind=kind, parameters=p,
        severity='ADVERTENCIA' if kind == 'cell_level' else 'CRITICA', enabled=True,
        scope=('frontend','backend') if shared else ('backend',),
        operations=('window_preview','window_save','import_save','excel_review') if shared else ('excel_review',),
        category_code=category, columns=tuple(columns), observation_template=message, **metadata)


CELL_GEOMETRY_RULES = [
    _rule('GEOM_ERR_COORD_FUERA_DE_PROYECTO', 'CAT_GEOM_COORDENADAS', ['ESTE_FROM', 'NORTE_FROM', 'COTA_FROM', 'ESTE_TO', 'NORTE_TO', 'COTA_TO'], '',
        description='Revisa que las coordenadas Este, Norte y Cota estén dentro de los límites del proyecto minero.',
        example_ok='ESTE_FROM: 792533.9 m, NORTE_FROM: 8441076.2 m, COTA: 4260.0 msnm',
        example_error='ESTE_FROM: 79253.9 m (falta un dígito) o ESTE_FROM: 0.0',
        tipo_mapeo='Mapeo de Celdas',
    ),
    _rule('GEOM_ERR_SEGMENTO_DEGENERADO', 'CAT_GEOM_LONGITUD', ['ESTE_FROM', 'NORTE_FROM', 'COTA_FROM', 'ESTE_TO', 'NORTE_TO', 'COTA_TO'], 'Las coordenadas FROM y TO son iguales. La celda tiene distancia cero.',
        description='Revisa que la celda tenga longitud física real y no tenga las mismas coordenadas de inicio y fin.',
        example_ok='FROM=(792533.9, 8441076.2, 4260.0), TO=(792539.1, 8441090.3, 4260.0)',
        example_error='FROM=(792533.9, 8441076.2, 4260.0), TO=(792533.9, 8441076.2, 4260.0)',
        tipo_mapeo='Mapeo de Celdas',
    ),
    _rule('GEOM_WRN_COTA_VS_NIVEL', 'CAT_GEOM_NIVEL', ['Nivel', 'COTA_FROM', 'COTA_TO'], '',
        example_ok='Nivel: 4260, Cota_FROM: 4260.0 m, Cota_TO: 4260.5 m (Diferencia: 0.25 m)',
        example_error='Nivel: 3960, Cota_FROM: 4260.0 m, Cota_TO: 4260.0 m (Diferencia: 300 m)',
        tipo_mapeo='Mapeo de Celdas',
    ),
    _rule('ERR_DISTANCIA_CELDA_DISCREPANCIA_COORD', 'CAT_DISTANCIA_CELDA', ['Dist.Celda', 'ESTE_FROM', 'NORTE_FROM', 'COTA_FROM', 'ESTE_TO', 'NORTE_TO', 'COTA_TO'], '',
        description='Compara la columna Dist.Celda contra la distancia real calculada entre FROM y TO.',
        example_ok='Dist.Celda: 15.0 m, Coordenadas calculan: 15.02 m (Diferencia: 0.02 m)',
        example_error='Dist.Celda: 15.0 m, Coordenadas calculan: 15.40 m (Diferencia: 0.40 m)',
        tipo_mapeo='Mapeo de Celdas',
    ),
 ]
CELL_GEOMETRY_RULES_BY_CODE = {rule.code: rule for rule in CELL_GEOMETRY_RULES}

from ..engine import validate_definitions
validate_definitions(CELL_GEOMETRY_RULES)
