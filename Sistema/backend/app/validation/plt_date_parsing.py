"""Legacy PLT date parsing, shared with group-key preparation; no new date policy."""
from datetime import datetime
from typing import Any,Optional,Tuple
import re
import pandas as pd

MONTH_MAP = {
    "ENE": 1, "JAN": 1, "ENERO": 1, "JANUARY": 1,
    "FEB": 2, "FEBRERO": 2, "FEBRUARY": 2,
    "MAR": 3, "MARZO": 3, "MARCH": 3,
    "ABR": 4, "APR": 4, "ABRIL": 4, "APRIL": 4,
    "MAY": 5, "MAYO": 5,
    "JUN": 6, "JUNIO": 6, "JUNE": 6,
    "JUL": 7, "JULIO": 7, "JULY": 7,
    "AGO": 8, "AUG": 8, "AGOSTO": 8, "AUGUST": 8,
    "SEP": 9, "SET": 9, "SEPT": 9, "SEPTIEMBRE": 9, "SEPTEMBER": 9,
    "OCT": 10, "OCTUBRE": 10, "OCTOBER": 10,
    "NOV": 11, "NOVIEMBRE": 11, "NOVEMBER": 11,
    "DIC": 12, "DEC": 12, "DICIEMBRE": 12, "DECEMBER": 12,
}


def sanitize_date(val: Any) -> Tuple[Optional[datetime], Optional[str]]:
    """Parsea una fecha desde datetime, pandas Timestamp, string o serial numérico de Excel."""
    if val is None or pd.isna(val):
        return None, None

    if isinstance(val, (datetime, pd.Timestamp)):
        dt_val = val.to_pydatetime() if hasattr(val, "to_pydatetime") else val
        return dt_val, dt_val.strftime("%Y-%m-%d")

    if isinstance(val, (int, float)):
        try:
            dt_val = pd.to_datetime(val, unit='D', origin='1899-12-30').to_pydatetime()
            return dt_val, dt_val.strftime("%Y-%m-%d")
        except Exception:
            return None, None

    s = str(val).strip()
    if not s or s.upper() in ("NONE", "NAN", "NULL", "N/A", "-"):
        return None, None

    # 1. Patrón con nombre de mes: ej. 4-Sep-25, 04-Sep-2025, 4/set/25, 4-Sept-2025
    m_name = re.match(r"^(\d{1,2})[-/\s\.]+([a-zA-ZáéíóúÁÉÍÓÚ]+)[-/\s\.]+(\d{2,4})$", s)
    if m_name:
        day = int(m_name.group(1))
        mon_str = m_name.group(2).upper().strip()
        year = int(m_name.group(3))
        if year < 100:
            year += 2000 if year <= 69 else 1900

        mon_num = MONTH_MAP.get(mon_str) or MONTH_MAP.get(mon_str[:4]) or MONTH_MAP.get(mon_str[:3])
        if mon_num and 1 <= day <= 31:
            try:
                dt_val = datetime(year, mon_num, day)
                return dt_val, dt_val.strftime("%Y-%m-%d")
            except ValueError:
                pass

    # 2. Formatos numéricos directos estándar (incluyendo años a 2 dígitos %y)
    formats = [
        "%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%d/%m/%Y %H:%M:%S", "%d/%m/%Y",
        "%d-%m-%Y", "%Y/%m/%d", "%d.%m.%Y", "%m/%d/%Y",
        "%d/%m/%y", "%d-%m-%y", "%d.%m.%y", "%y-%m-%d"
    ]
    for fmt in formats:
        try:
            dt_val = datetime.strptime(s, fmt)
            return dt_val, dt_val.strftime("%Y-%m-%d")
        except ValueError:
            pass

    # 3. Fallback inteligente con pd.to_datetime
    try:
        dt_val = pd.to_datetime(s, dayfirst=True).to_pydatetime()
        return dt_val, dt_val.strftime("%Y-%m-%d")
    except Exception:
        pass

    return None, s

