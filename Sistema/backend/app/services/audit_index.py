"""
Índice ligero de historial (history_index.json) y tabla SQLite indexada por auditoría
para paginación/búsqueda/filtros instantáneos (<5 ms) sin re-cargar JSONs completos en RAM.
"""
from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import threading
from typing import Any, Callable, Dict, Iterable, List, Optional, Sequence, Tuple

from app.core.audit_helpers import json_dump_default, safe_replace

_INDEX_LOCKS_GUARD = threading.Lock()
_INDEX_LOCKS: Dict[str, threading.Lock] = {}


def _get_lock(key: str) -> threading.Lock:
    with _INDEX_LOCKS_GUARD:
        lk = _INDEX_LOCKS.get(key)
        if lk is None:
            lk = threading.Lock()
            _INDEX_LOCKS[key] = lk
        return lk


def campaigns_cache_hash(camps: Sequence[str]) -> str:
    canonical = ",".join(sorted({c.strip().upper() for c in camps if c and c.strip()}))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:10]


def list_history_indexed(
    history_dir: str,
    extract_meta: Callable[[str, Dict[str, Any]], Dict[str, Any]],
    sort_key: Callable[[Dict[str, Any]], Any],
    *,
    suffix: str = "_compact.json",
    reverse: bool = True,
) -> List[Dict[str, Any]]:
    """
    Lee history_index.json y solo parsea archivos *_compact.json nuevos o modificados.
    """
    if not os.path.isdir(history_dir):
        return []

    index_path = os.path.join(history_dir, "history_index.json")
    with _get_lock(f"hist:{index_path}"):
        cached: Dict[str, Dict[str, Any]] = {}
        if os.path.exists(index_path):
            try:
                with open(index_path, "r", encoding="utf-8") as f:
                    raw = json.load(f)
                if isinstance(raw, dict):
                    cached = raw
            except Exception:
                cached = {}

        current_files = {}
        for fname in os.listdir(history_dir):
            if not fname.endswith(suffix):
                continue
            fpath = os.path.join(history_dir, fname)
            try:
                st = os.stat(fpath)
                current_files[fname] = (st.st_mtime_ns, st.st_size, fpath)
            except OSError:
                continue

        dirty = False
        for old_fname in list(cached.keys()):
            if old_fname not in current_files:
                cached.pop(old_fname, None)
                dirty = True

        results: List[Dict[str, Any]] = []
        for fname, (mtime_ns, size, fpath) in current_files.items():
            entry = cached.get(fname)
            if (
                isinstance(entry, dict)
                and entry.get("mtime_ns") == mtime_ns
                and entry.get("size") == size
                and isinstance(entry.get("meta"), dict)
            ):
                results.append(entry["meta"])
                continue
            try:
                with open(fpath, "r", encoding="utf-8") as f:
                    data = json.load(f)
                meta = extract_meta(fname, data)
                cached[fname] = {"mtime_ns": mtime_ns, "size": size, "meta": meta}
                results.append(meta)
                dirty = True
            except Exception:
                continue

        if dirty:
            tmp_path = f"{index_path}.{os.getpid()}.{threading.get_ident()}.tmp"
            try:
                with open(tmp_path, "w", encoding="utf-8") as f:
                    json.dump(cached, f, ensure_ascii=False, default=json_dump_default)
                safe_replace(tmp_path, index_path)
            except Exception:
                try:
                    if os.path.exists(tmp_path):
                        os.remove(tmp_path)
                except OSError:
                    pass

    return sorted(results, key=sort_key, reverse=reverse)


def _iter_json_array(diag_path: str, json_key: str) -> Iterable[Dict[str, Any]]:
    try:
        import ijson
        with open(diag_path, "rb") as f:
            for item in ijson.items(f, f"{json_key}.item", use_float=True):
                if isinstance(item, dict):
                    yield item
        return
    except ImportError:
        pass
    with open(diag_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    for item in (data.get(json_key) or []):
        if isinstance(item, dict):
            yield item


def _index_db_path(diag_path: str) -> str:
    return diag_path + ".idx.sqlite"


def ensure_incident_index(
    diag_path: str,
    json_key: str,
    *,
    row_mapper: Callable[[Dict[str, Any]], Tuple[str, str, str, str, str, str, str, str, str, str, str]],
    schema_version: int = 1,
) -> str:
    """
    Construye (si no existe o cambió mtime/size/version) un SQLite indexado junto al diagnóstico JSON.
    row_mapper devuelve:
      (tipo, campania, celda_padre, celda_hija, columna, geotecnico, sector, litologia, rule_code, obs_blob, search_blob)
    """
    db_path = _index_db_path(diag_path)
    st = os.stat(diag_path)
    sig = f"{st.st_mtime_ns}:{st.st_size}:{json_key}:{schema_version}"

    with _get_lock(f"idx:{db_path}"):
        if os.path.exists(db_path):
            try:
                conn = sqlite3.connect(db_path, timeout=30)
                try:
                    cur = conn.execute("SELECT value FROM meta WHERE key='sig'")
                    row = cur.fetchone()
                    if row and row[0] == sig:
                        return db_path
                finally:
                    conn.close()
            except Exception:
                pass

        tmp_db = f"{db_path}.{threading.get_ident()}.tmp"
        if os.path.exists(tmp_db):
            try:
                os.remove(tmp_db)
            except OSError:
                pass

        conn = sqlite3.connect(tmp_db, timeout=30)
        try:
            conn.execute("PRAGMA journal_mode=OFF")
            conn.execute("PRAGMA synchronous=OFF")
            conn.execute("PRAGMA temp_store=MEMORY")
            conn.execute("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)")
            conn.execute(
                """
                CREATE TABLE incidents (
                    row_id INTEGER PRIMARY KEY,
                    tipo TEXT,
                    campania TEXT,
                    celda_padre TEXT,
                    celda_hija TEXT,
                    columna TEXT,
                    geotecnico TEXT,
                    sector TEXT,
                    litologia TEXT,
                    rule_code TEXT,
                    obs_blob TEXT,
                    search_blob TEXT,
                    payload TEXT
                )
                """
            )
            batch = []
            for idx, item in enumerate(_iter_json_array(diag_path, json_key)):
                cols = row_mapper(item)
                batch.append((idx, *cols, json.dumps(item, ensure_ascii=False, separators=(",", ":"), default=json_dump_default)))
                if len(batch) >= 2000:
                    conn.executemany(
                        "INSERT INTO incidents VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                        batch,
                    )
                    batch.clear()
            if batch:
                conn.executemany(
                    "INSERT INTO incidents VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    batch,
                )
            conn.execute("CREATE INDEX idx_tipo ON incidents(tipo)")
            conn.execute("CREATE INDEX idx_campania ON incidents(campania)")
            conn.execute("CREATE INDEX idx_celda ON incidents(celda_padre)")
            conn.execute("CREATE INDEX idx_geo ON incidents(geotecnico)")
            conn.execute("CREATE INDEX idx_rule ON incidents(rule_code)")
            conn.execute("INSERT INTO meta VALUES ('sig', ?)", (sig,))
            conn.commit()
        finally:
            conn.close()

        safe_replace(tmp_db, db_path)
        return db_path


def query_incident_page(
    db_path: str,
    where_clauses: Sequence[str],
    params: Sequence[Any],
    page: int,
    limit: int,
) -> Tuple[List[Dict[str, Any]], int, int, int]:
    """Ejecuta COUNT + SELECT paginado sobre el índice SQLite en milisegundos."""
    where_sql = (" WHERE " + " AND ".join(where_clauses)) if where_clauses else ""
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=30)
    try:
        total = conn.execute(f"SELECT COUNT(*) FROM incidents{where_sql}", params).fetchone()[0]
        total_pages = max(1, (total + limit - 1) // limit)
        safe_page = max(1, min(page, total_pages)) if total > 0 else 1
        offset = (safe_page - 1) * limit
        rows = conn.execute(
            f"SELECT payload FROM incidents{where_sql} ORDER BY row_id LIMIT ? OFFSET ?",
            [*params, limit, offset],
        ).fetchall()
        items = [json.loads(r[0]) for r in rows]
        return items, total, safe_page, total_pages
    finally:
        conn.close()


def remove_sidecar_index(diag_path: str) -> None:
    db_path = _index_db_path(diag_path)
    if os.path.exists(db_path):
        try:
            os.remove(db_path)
        except OSError:
            pass
