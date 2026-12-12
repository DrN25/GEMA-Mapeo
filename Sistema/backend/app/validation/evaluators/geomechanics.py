"""Domain checks. Catalogs are read lazily; observations are never modified."""
from ..normalization import number

_GSI_CATALOG_CACHE = None


def _gsi_catalog_maps():
    global _GSI_CATALOG_CACHE
    if _GSI_CATALOG_CACHE is None:
        from app.core.catalogs import GSI_SUPERFICIE_DISPLAY_CATALOG, GSI_ESTRUCTURA_DISPLAY_CATALOG
        est_map = {str(x['codigo']).upper(): x for x in GSI_ESTRUCTURA_DISPLAY_CATALOG}
        sup_map = {str(x['codigo']).upper(): x for x in GSI_SUPERFICIE_DISPLAY_CATALOG}
        _GSI_CATALOG_CACHE = (est_map, sup_map)
    return _GSI_CATALOG_CACHE



def jrc_profile(rule, context):
    value = number(context.row.get(rule.field))
    rug = number(context.row.get('rugosidad'))
    p = rule.parameters
    upper_bound = p['bands'][-1][0]
    if value is None or rug is None or not p['min'] <= value <= upper_bound:
        return False
    expected = next(profile for upper, profile in p['bands'] if value < upper or upper == upper_bound)
    return expected != rug

def gsi_range(rule, context):
    est_map, sup_map = _gsi_catalog_maps()
    est = est_map.get(str(context.header.get('gsi_estructura', '')).upper())
    sup = sup_map.get(str(context.header.get('gsi_superficie', '')).upper())
    value = context.effective_gsi
    return (value is not None and est is not None and sup is not None
            and not est['min'] + sup['min'] <= value <= min(rule.parameters['max'], est['max'] + sup['max']))
