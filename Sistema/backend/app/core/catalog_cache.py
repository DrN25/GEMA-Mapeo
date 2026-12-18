"""Lightweight per-engine TTL cache and dirty-check helpers for GEMA-Mapeo."""
from __future__ import annotations

import datetime
import decimal
import math
import threading
import time
from typing import Any, Callable, Dict, Tuple, TypeVar

from sqlalchemy.orm import Session

T = TypeVar("T")

_DEFAULT_TTL_SECONDS = 60.0
_CACHE_LOCK = threading.Lock()
_CATALOG_STORE: Dict[Tuple[int, str], Tuple[float, Any]] = {}


def _bind_token(db: Session) -> int:
    try:
        bind = db.get_bind()
    except Exception:
        return 0
    if bind is None:
        return 0
    info = getattr(bind, "info", None)
    if isinstance(info, dict):
        token = info.get("_gema_catalog_token")
        if token is None:
            token = object()
            info["_gema_catalog_token"] = token
        return id(token)
    return id(bind)


def get_cached_catalog(
    db: Session,
    key: str,
    loader: Callable[[], T],
    *,
    ttl_seconds: float = _DEFAULT_TTL_SECONDS,
) -> T:
    """Return a cached copy of a read-mostly catalog table scoped to the DB engine."""
    cache_id = (_bind_token(db), key)
    now = time.monotonic()
    with _CACHE_LOCK:
        entry = _CATALOG_STORE.get(cache_id)
        if entry is not None:
            expires_at, value = entry
            if now < expires_at:
                return value

    loaded = loader()
    with _CACHE_LOCK:
        _CATALOG_STORE[cache_id] = (time.monotonic() + ttl_seconds, loaded)
    return loaded


def invalidate_catalog(db: Session, *keys: str) -> None:
    """Invalidate specific catalog keys (or all keys for the DB engine when omitted)."""
    token = _bind_token(db)
    with _CACHE_LOCK:
        if not keys:
            for k in [k for k in _CATALOG_STORE if k[0] == token]:
                _CATALOG_STORE.pop(k, None)
        else:
            for key in keys:
                _CATALOG_STORE.pop((token, key), None)


def values_equal(cur: Any, new: Any, *, numeric: bool = False) -> bool:
    """Compare ORM attribute values safely across Decimal/float and date/datetime."""
    if cur is None and new is None:
        return True
    if cur is None or new is None:
        return False
    if numeric:
        try:
            f_cur = float(cur)
            f_new = float(new)
            if math.isclose(f_cur, f_new, rel_tol=0.0, abs_tol=1e-9):
                return True
            # Match SQL Server NUMERIC(p, s) stored precision when comparing unrounded Python floats.
            if isinstance(cur, decimal.Decimal) and isinstance(new, float):
                exp = cur.as_tuple().exponent
                if isinstance(exp, int) and exp < 0:
                    return math.isclose(f_cur, round(f_new, -exp), rel_tol=0.0, abs_tol=1e-9)
            return False
        except (TypeError, ValueError):
            return False
    if isinstance(cur, datetime.datetime) and isinstance(new, datetime.date) and not isinstance(new, datetime.datetime):
        return cur.date() == new
    if isinstance(new, datetime.datetime) and isinstance(cur, datetime.date) and not isinstance(cur, datetime.datetime):
        return cur == new.date()
    return cur == new


def set_if_changed(obj: Any, attr: str, new_val: Any, *, numeric: bool = False) -> bool:
    """Assign `attr` on ORM instance only when the persisted value actually changes."""
    cur_val = getattr(obj, attr)
    if values_equal(cur_val, new_val, numeric=numeric):
        return False
    setattr(obj, attr, new_val)
    return True
