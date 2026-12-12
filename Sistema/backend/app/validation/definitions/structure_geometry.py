"""Structural geometry report definitions for Excel review."""
from ..contracts import ReportRule
from ..thresholds import STRUCTURE_COORD_TOLERANCE, tolerance_text

STRUCTURE_GEOMETRY_RULES = [
    ReportRule(
        code='ERR_COORD_ESTRUCTURA_FUERA_DE_CELDA', field="x, y, z",
        kind='structure_geometry_line', parameters={"tolerance": STRUCTURE_COORD_TOLERANCE},
        severity='CRITICA', scope=("backend",), operations=("excel_review",), enabled=True,
        message='Las coordenadas de la estructura (x={x}, y={y}, z={z}) se desvían {desv} m de la línea entre FROM y TO (tolerancia: {tolerance} m).'.replace('{tolerance}', tolerance_text(STRUCTURE_COORD_TOLERANCE)),
        category_code='CAT_ESTRUCTURA_GEOMETRIA',
        columns=('x', 'y', 'z'),
        observation_template='Las coordenadas de la estructura (x={x}, y={y}, z={z}) se desvían {desv} m de la línea entre FROM y TO (tolerancia: {tolerance} m).'.replace('{tolerance}', tolerance_text(STRUCTURE_COORD_TOLERANCE)),
        recommendation_template='',
        description='Revisa que las coordenadas (x, y, z) de la estructura estén sobre la línea recta entre FROM y TO.',
        technical_formula='d_perp = ‖w - t*v‖ > {tolerance} m'.replace('{tolerance}', tolerance_text(STRUCTURE_COORD_TOLERANCE)),
        example_ok='Estructura sobre la línea entre FROM y TO con desviación < 0.03 m',
        example_error='Estructura desviada a 1.2 m de la línea entre FROM y TO',
        tipo_mapeo='Mapeo de Estructuras',
    ),
    ReportRule(
        code='ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO', field="x, y, z",
        kind='structure_geometry_point', parameters={"tolerance": STRUCTURE_COORD_TOLERANCE},
        severity='ADVERTENCIA', scope=("backend",), operations=("excel_review",), enabled=True,
        message='Las coordenadas declaradas ({decl_x}, {decl_y}, {decl_z}) difieren en {diff} m del cálculo analítico ({calc_x}, {calc_y}, {calc_z}). Fórmula: P = FROM + (Dist.estr / L_celda) * (TO - FROM). Reemplazo: FROM=({ef}, {nf}, {cf}), TO=({et}, {nt}, {ct}), Dist.estr={dest} m, L_celda={l_scan} m (tolerancia: {tolerance} m).'.replace('{tolerance}', tolerance_text(STRUCTURE_COORD_TOLERANCE)),
        category_code='CAT_ESTRUCTURA_CALCULO',
        columns=('x', 'y', 'z'),
        observation_template='Las coordenadas declaradas ({decl_x}, {decl_y}, {decl_z}) difieren en {diff} m del cálculo analítico ({calc_x}, {calc_y}, {calc_z}). Fórmula: P = FROM + (Dist.estr / L_celda) * (TO - FROM). Reemplazo: FROM=({ef}, {nf}, {cf}), TO=({et}, {nt}, {ct}), Dist.estr={dest} m, L_celda={l_scan} m (tolerancia: {tolerance} m).'.replace('{tolerance}', tolerance_text(STRUCTURE_COORD_TOLERANCE)),
        recommendation_template='',
        description='Calcula la posición analítica (x, y, z) a lo largo de la celda a partir de Dist. de estr. y la compara con los valores ingresados.',
        technical_formula='P_calc = FROM + (Dist.estr / L_scan) * (TO - FROM); diff = ‖P_decl - P_calc‖ > {tolerance} m'.replace('{tolerance}', tolerance_text(STRUCTURE_COORD_TOLERANCE)),
        example_ok='Coordenadas declaradas coinciden con el cálculo (diferencia ≤ {tolerance} m)'.replace('{tolerance}', tolerance_text(STRUCTURE_COORD_TOLERANCE)),
        example_error='Las coordenadas declaradas (792533.96, 8441076.22, 4260.01) difieren en 4.04 m del cálculo analítico (792535.34, 8441080.02, 4260.01)',
        tipo_mapeo='Mapeo de Estructuras',
    ),
]

STRUCTURE_GEOMETRY_RULES_BY_CODE = {rule.code: rule for rule in STRUCTURE_GEOMETRY_RULES}

from ..engine import validate_definitions
validate_definitions(STRUCTURE_GEOMETRY_RULES)
