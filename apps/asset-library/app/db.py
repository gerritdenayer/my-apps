"""The index database (SQLite). One file, no server needed.

For a team server later, this can move to PostgreSQL; only this file would change.
"""
import json
import sqlite3
import struct
from contextlib import contextmanager

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY,
    path TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    folder TEXT NOT NULL,
    kind TEXT NOT NULL,
    size INTEGER,
    mtime REAL,
    sha256 TEXT,
    title TEXT,
    synopsis TEXT,
    tags TEXT DEFAULT '[]',
    manual_tags TEXT DEFAULT '[]',
    language TEXT,
    doc_type TEXT,
    text_excerpt TEXT,
    embedding BLOB,
    has_thumb INTEGER DEFAULT 0,
    status TEXT DEFAULT 'pending',
    error TEXT,
    indexed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_files_kind ON files(kind);
"""

FTS_SCHEMA = """
CREATE VIRTUAL TABLE IF NOT EXISTS files_fts USING fts5(
    name, title, synopsis, tags, text_excerpt,
    content='files', content_rowid='id', tokenize='unicode61 remove_diacritics 2'
);
CREATE TRIGGER IF NOT EXISTS files_ai AFTER INSERT ON files BEGIN
  INSERT INTO files_fts(rowid, name, title, synopsis, tags, text_excerpt)
  VALUES (new.id, new.name, new.title, new.synopsis, new.tags || ' ' || new.manual_tags, new.text_excerpt);
END;
CREATE TRIGGER IF NOT EXISTS files_ad AFTER DELETE ON files BEGIN
  INSERT INTO files_fts(files_fts, rowid, name, title, synopsis, tags, text_excerpt)
  VALUES ('delete', old.id, old.name, old.title, old.synopsis, old.tags || ' ' || old.manual_tags, old.text_excerpt);
END;
CREATE TRIGGER IF NOT EXISTS files_au AFTER UPDATE ON files BEGIN
  INSERT INTO files_fts(files_fts, rowid, name, title, synopsis, tags, text_excerpt)
  VALUES ('delete', old.id, old.name, old.title, old.synopsis, old.tags || ' ' || old.manual_tags, old.text_excerpt);
  INSERT INTO files_fts(rowid, name, title, synopsis, tags, text_excerpt)
  VALUES (new.id, new.name, new.title, new.synopsis, new.tags || ' ' || new.manual_tags, new.text_excerpt);
END;
"""

_fts_available = None


def connect():
    config.DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(config.DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


@contextmanager
def session():
    """Open the database, save changes at the end, and always close it."""
    conn = connect()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init():
    global _fts_available
    with session() as conn:
        conn.executescript(SCHEMA)
        cols = {r[1] for r in conn.execute("PRAGMA table_info(files)")}
        for col, typ in (("created_at", "REAL"), ("added_at", "REAL")):
            if col not in cols:
                conn.execute(f"ALTER TABLE files ADD COLUMN {col} {typ}")
        try:
            conn.executescript(FTS_SCHEMA)
            _fts_available = True
        except sqlite3.OperationalError:
            _fts_available = False


def fts_available():
    if _fts_available is None:
        init()
    return _fts_available


def pack_vector(vec):
    return struct.pack(f"{len(vec)}f", *vec) if vec else None


def unpack_vector(blob):
    if not blob:
        return None
    return struct.unpack(f"{len(blob) // 4}f", blob)


def row_to_dict(row, include_text=False):
    d = dict(row)
    d.pop("embedding", None)
    if not include_text:
        d.pop("text_excerpt", None)
    d["tags"] = json.loads(d.get("tags") or "[]")
    d["manual_tags"] = json.loads(d.get("manual_tags") or "[]")
    return d
