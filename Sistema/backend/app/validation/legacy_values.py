"""Legacy column and value semantics, retained during staged migration."""
import pandas as pd
from functools import lru_cache

_MISSING = object()


@lru_cache(maxsize=4096)
def _clean_k(s):
    return "".join(str(s).split()).replace(".", "").replace("(", "").replace(")", "").replace("_", "").replace("-", "").upper()


def get_row_val(row_dict, key):
    val = row_dict.get(key, _MISSING)
    if val is not _MISSING:
        return val

    norm_map = getattr(row_dict, "_norm_lookup", None)
    if norm_map is not None:
        resolved = norm_map.get(_clean_k(key))
        return row_dict.get(resolved) if resolved is not None else None

    target_norm = _clean_k(key)
    for k, v in row_dict.items():
        if _clean_k(k) == target_norm:
            return v
    return None

def sanitize_value(val, target_type, allow_negative=False):
    if val is None or pd.isna(val):
        return None
    
    val_str = str(val).strip()
    val_upper = val_str.upper()
    
    empty_markers = ['N/A', 'NONE', 'NAN', 'NULL']
    if not allow_negative:
        empty_markers.extend(['-1', '-1.0'])
        
    if val_str == '' or val_upper in empty_markers:
        return None
        
    if target_type == str:
        if val_str.endswith('.0'):
            val_str = val_str[:-2]
        return val_str.strip()
        
    try:
        if target_type == int:
            return int(float(val))
        return target_type(val)
    except (ValueError, TypeError, OverflowError):
        return None

