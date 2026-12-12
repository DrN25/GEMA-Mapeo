"""Shared fallback policy for mapping geology resolution; project data remains in core.catalogs."""
RESOLUTION_POLICY = {
    'fallback_endo_k': 9.87,
    'endo_rocks': ['EPG', 'EGT'],
    'endo_groups': ['INTRUSIVO', 'INTRUSIVOS', 'ENDO', 'ENDOSKARN'],
    'fallback_intrusive_codes': ['MZB', 'MBF1', 'MBF2', 'MZM', 'MZH', 'MZD', 'MZQ', 'AN'],
}
