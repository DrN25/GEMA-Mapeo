"""Legacy PLT scalar vacancy/number preparation; no replacement of imported values."""
from typing import Any,Optional
import pandas as pd

def sanitize_number(val: Any) -> Optional[float]:
    """Convierte cualquier valor a float seguro, o None si es nulo/inválido/error de fórmula."""
    if val is None or pd.isna(val):
        return None
    s = str(val).strip().replace(",", "")
    if s == "" or s.upper() in ("NONE", "NAN", "NULL", "N/A", "-", "#VALUE!", "#REF!", "#DIV/0!", "#NAME?", "#N/A"):
        return None
    try:
        return float(s)
    except (ValueError, TypeError):
        return None


def is_blank(val: Any) -> bool:
    """Verifica si un valor está realmente vacío o nulo en el Excel."""
    if val is None or pd.isna(val):
        return True
    s = str(val).strip()
    return s == "" or s.upper() in ("NONE", "NAN", "NULL", "N/A", "-")


