"""Search: combines keyword search with meaning search.

Keyword search finds exact words (names, codes, customers).
Meaning search finds files about a topic even when the words differ
("customer churn" also finds "clients leaving").
"""
import json
import re
import time

import numpy as np

from . import ai, db

_cache = {"key": None, "ids": [], "matrix": None}


def _vectors(conn):
    key = tuple(conn.execute("SELECT COUNT(*), MAX(indexed_at) FROM files WHERE embedding IS NOT NULL").fetchone())
    if _cache["key"] != key:
        rows = conn.execute("SELECT id, embedding FROM files WHERE embedding IS NOT NULL").fetchall()
        ids, vecs = [], []
        for r in rows:
            v = db.unpack_vector(r["embedding"])
            if v:
                ids.append(r["id"])
                vecs.append(v)
        if vecs:
            m = np.array(vecs, dtype=np.float32)
            m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9
        else:
            m = None
        _cache.update(key=key, ids=ids, matrix=m)
    return _cache["ids"], _cache["matrix"]


def _keyword_ids(conn, q, limit=200):
    words = re.findall(r"\w+", q, flags=re.UNICODE)
    if not words:
        return []
    if db.fts_available():
        match = " ".join(f'"{w}"*' for w in words)
        try:
            rows = conn.execute(
                "SELECT rowid FROM files_fts WHERE files_fts MATCH ? ORDER BY bm25(files_fts, 10, 6, 3, 4, 1) LIMIT ?",
                (match, limit),
            ).fetchall()
            return [r["rowid"] for r in rows]
        except Exception:
            pass
    like = f"%{q}%"
    rows = conn.execute(
        "SELECT id FROM files WHERE name LIKE ? OR title LIKE ? OR synopsis LIKE ? OR tags LIKE ? LIMIT ?",
        (like, like, like, like, limit),
    ).fetchall()
    return [r["id"] for r in rows]


def _meaning_ids(conn, q, limit=200, min_score=0.35):
    ids, matrix = _vectors(conn)
    if matrix is None:
        return []
    try:
        qv = ai.embed(q)
    except ai.AIError:
        return []
    if not qv:
        return []
    qv = np.array(qv, dtype=np.float32)
    qv /= np.linalg.norm(qv) + 1e-9
    scores = matrix @ qv
    order = np.argsort(-scores)[:limit]
    return [ids[i] for i in order if scores[i] >= min_score]


DATE_FIELDS = {"modified": "mtime", "created": "created_at", "added": "added_at"}
PERIODS = {"7d": 7, "30d": 30, "12m": 365}


def is_untagged(d):
    return d["status"] != "done" or (not d["tags"] and not d["manual_tags"])


def search(q="", kind=None, tag=None, limit=60, sort="", date_field="modified", period="", untagged=False):
    field = DATE_FIELDS.get(date_field, "mtime")
    with db.session() as conn:
        q = (q or "").strip()
        if q:
            # Reciprocal rank fusion: files that rank high in either list come first,
            # files found by both rank highest.
            scores = {}
            for weight, ids in ((1.0, _keyword_ids(conn, q)), (1.0, _meaning_ids(conn, q))):
                for rank, fid in enumerate(ids):
                    scores[fid] = scores.get(fid, 0) + weight / (60 + rank)
            ranked = sorted(scores, key=scores.get, reverse=True)
            if not ranked:
                return []
            placeholders = ",".join("?" * len(ranked))
            rows = {r["id"]: r for r in conn.execute(f"SELECT * FROM files WHERE id IN ({placeholders})", ranked)}
            results = [rows[i] for i in ranked if i in rows]
        else:
            order = DATE_FIELDS.get(sort, "mtime")
            results = conn.execute(f"SELECT * FROM files ORDER BY {order} DESC LIMIT 5000").fetchall()

        if sort in DATE_FIELDS and q:
            col = DATE_FIELDS[sort]
            results = sorted(results, key=lambda r: r[col] or 0, reverse=True)

        cutoff_after = cutoff_before = None
        if period in PERIODS:
            cutoff_after = time.time() - PERIODS[period] * 86400
        elif period == "older":
            cutoff_before = time.time() - 365 * 86400

        out = []
        for r in results:
            d = db.row_to_dict(r)
            if kind and d["kind"] != kind:
                continue
            if tag and tag not in d["tags"] and tag not in d["manual_tags"]:
                continue
            if untagged and not is_untagged(d):
                continue
            when = d.get(field) or 0
            if cutoff_after and when < cutoff_after:
                continue
            if cutoff_before and (not when or when >= cutoff_before):
                continue
            out.append(d)
            if len(out) >= limit:
                break
        return out


def tag_counts(top=60):
    counts = {}
    with db.session() as conn:
        for r in conn.execute("SELECT tags, manual_tags FROM files"):
            for t in json.loads(r["tags"] or "[]") + json.loads(r["manual_tags"] or "[]"):
                counts[t] = counts.get(t, 0) + 1
    return sorted(counts.items(), key=lambda x: (-x[1], x[0]))[:top]


def untagged_count():
    with db.session() as conn:
        return conn.execute(
            "SELECT COUNT(*) FROM files WHERE status <> 'done' OR (tags = '[]' AND manual_tags = '[]')"
        ).fetchone()[0]
