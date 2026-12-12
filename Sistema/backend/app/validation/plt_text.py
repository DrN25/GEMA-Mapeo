"""Existing PLT scalar text normalization, shared by parsing and lithology context."""
from typing import Any
import re
import unicodedata
import pandas as pd

def _strip_accents(text: str) -> str:
    """Remueve acentos y caracteres diacríticos."""
    if not text:
        return ""
    text = unicodedata.normalize('NFD', str(text))
    return "".join(c for c in text if unicodedata.category(c) != 'Mn')


def _norm_str(val: Any) -> str:
    """Normaliza texto eliminando acentos, saltos de línea y espacios redundantes."""
    if val is None or pd.isna(val):
        return ""
    s = _strip_accents(str(val)).strip().replace("\r", " ").replace("\n", " ")
    s = re.sub(r"\s+", " ", s).upper()
    return s


