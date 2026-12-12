"""Existing approved window definitions; activation preserved during migration."""
from ..contracts import RuleSpec
from ..engine import validate_definitions

WINDOW_RULES = []


def add(code, field, message, kind, severity='CRITICA', *,
        scope=('frontend','backend'), operations=None, enabled=False, **parameters):
    options={'scope':tuple(scope),'enabled':enabled}
    if operations is not None:options['operations']=tuple(operations)
    WINDOW_RULES.append(RuleSpec(code, field, message, kind, parameters, severity, **options))


for field, prefix, label in [('largo', 'LARGO', 'La distancia de celda'), ('altura', 'ALTURA', 'La altura')]:
    add(prefix + '_CERO', field, label + ' no puede ser cero.', 'zero', enabled=True)
    add(prefix + '_NEGATIVO' if field == 'largo' else 'ALTURA_NEGATIVA', field, label + ' no puede ser negativa.', 'negative', enabled=True)
    add(prefix + '_MAXIMO' if field == 'largo' else 'ALTURA_MAXIMA', field, label + ' supera 30 m; verifique el dato.', 'max', 'ADVERTENCIA', max=30, enabled=True)
for code, field, lower, upper, label in [
    ('DIP_HW_RANGO', 'dip_hw', -90, 90, 'Dip HW'),
    ('DIPDIR_TALUD_RANGO', 'dipdir_talud', 0, 359.99, 'DipDir talud'),
    ('AZ_HW_RANGO', 'az_hw', 0, 359.99, 'Azimut HW'),
    ('DIP_DIR_RANGO', 'dip_dir', 0, 359, 'DipDir de estructura'),
]:
    add(code, field, f'{label} debe estar entre {lower} y {upper} grados.', 'range', min=lower, max=upper, enabled=True)
for prefix, field, label in [('FASE', 'fase', 'Fase'), ('NIVEL', 'nivel', 'Nivel'), ('N_ESTRUCTURAS', 'n_estructuras', 'Número de estructuras')]:
    add(prefix + '_CERO', field, label + ' no puede ser cero.', 'zero', enabled=True)
    add(prefix + ('_NEGATIVA' if prefix == 'FASE' else '_NEGATIVO'), field, label + ' no puede ser negativo.', 'negative', enabled=True)
for code, field, label in [('DIP_ESTRUCTURA_ENTERO', 'dip', 'Dip'), ('DIP_DIR_ENTERO', 'dip_dir', 'DipDir'), ('JRC_ENTERO', 'jrc', 'JRC'), ('RUGOSIDAD_ENTERO', 'rugosidad', 'Rugosidad'), ('GSI_VISUAL_ENTERO', 'gsi_visual', 'GSI visual')]:
    add(code, field, label + ' debe ser un número entero.', 'integer', enabled=True)
add('DISTANCIA_CERO', 'distancia', 'La distancia de estructura no puede ser cero.', 'zero', enabled=True)
add('ABERTURA_CERO_CON_ESPESOR', 'abertura', 'La abertura es cero pero el espesor de relleno es positivo.', 'zero_aperture', enabled=True)
add('ESPESOR_SUPERA_LARGO', 'espesor', 'El espesor de relleno supera el largo de celda.', 'length', scale=1000, except_types=['F', 'SZ', 'BED'], enabled=True)
add('ESPESOR_NO_CERO_RELLENO_LIMPIO', 'espesor', 'El relleno limpio debe tener espesor cero.', 'clean_filling', codes=['c', 'cwf'], enabled=True)
add('ESPACIAMIENTO_EXCEDE_LARGO', 'espaciamiento', 'El espaciamiento supera el largo de celda.', 'length', enabled=True)
add('FECHA_CAMPANA_ANIO', 'fecha', 'La fecha de mapeo no pertenece al año de la campaña.', 'campaign_date', 'ADVERTENCIA', enabled=True)
add('JRC_RUGOSIDAD_CATALOGO', 'jrc', 'La combinación de JRC y perfil de rugosidad no corresponde al catálogo.', 'jrc_profile', 'ADVERTENCIA', min=0, bands=[(2,9),(4,8),(6,7),(10,6),(12,5),(14,4),(16,3),(18,2),(20,1)], enabled=True)
add('GSI_VISUAL_NEGATIVO', 'gsi_visual', 'El GSI visual no puede ser negativo.', 'negative', enabled=True)
add('GSI_VISUAL_RANGO', 'gsi_visual', 'El GSI visual efectivo no corresponde al rango de estructura y superficie seleccionadas.', 'gsi_range', max=85, enabled=True)

JOINT_FIELDS = frozenset(('dip', 'dip_dir', 'n_estructuras', 'distancia', 'abertura', 'espesor', 'espaciamiento', 'jrc', 'rugosidad'))

validate_definitions(WINDOW_RULES)
