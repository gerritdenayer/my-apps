"""The web app: search page plus a small API.

Start with:  python -m app.server
Then open:   http://localhost:8765
"""
import json
import platform
import subprocess
import threading
import time
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import ai, config, db, indexer, search

app = FastAPI(title="Asset Library")
STATIC = config.APP_DIR / "static"


def _get_file(file_id: int):
    with db.session() as conn:
        row = conn.execute("SELECT * FROM files WHERE id=?", (file_id,)).fetchone()
    if not row:
        raise HTTPException(404, "File not found in index")
    return row


def _safe_path(row) -> Path:
    """Only hand out files that really sit inside one of the library folders."""
    path = Path(row["path"]).resolve()
    if not any(path.is_relative_to(root) for root in config.LIBRARY_PATHS):
        raise HTTPException(403, "File is outside the library")
    if not path.exists():
        raise HTTPException(404, "File no longer exists")
    return path


@app.get("/api/search")
def api_search(q: str = "", kind: str | None = None, tag: str | None = None, limit: int = 60):
    return search.search(q, kind or None, tag or None, min(limit, 200))


@app.get("/api/files/{file_id}")
def api_file(file_id: int):
    return db.row_to_dict(_get_file(file_id), include_text=True)


@app.get("/api/files/{file_id}/thumb")
def api_thumb(file_id: int):
    thumb = config.THUMB_DIR / f"{file_id}.jpg"
    if not thumb.exists():
        raise HTTPException(404)
    return FileResponse(thumb, media_type="image/jpeg")


@app.get("/api/files/{file_id}/download")
def api_download(file_id: int):
    row = _get_file(file_id)
    return FileResponse(_safe_path(row), filename=row["name"])


@app.post("/api/files/{file_id}/reveal")
def api_reveal(file_id: int):
    """Show the file in Finder. Only works when the app runs on your own Mac."""
    if platform.system() != "Darwin" or config.HOST not in ("127.0.0.1", "localhost"):
        raise HTTPException(400, "Only available when running locally on a Mac")
    subprocess.run(["open", "-R", str(_safe_path(_get_file(file_id)))], check=False)
    return {"ok": True}


class TagUpdate(BaseModel):
    manual_tags: list[str]


@app.put("/api/files/{file_id}/tags")
def api_set_tags(file_id: int, body: TagUpdate):
    _get_file(file_id)
    tags = list(dict.fromkeys(t.strip().lower() for t in body.manual_tags if t.strip()))
    with db.session() as conn:
        conn.execute("UPDATE files SET manual_tags=? WHERE id=?", (json.dumps(tags), file_id))
    return {"manual_tags": tags}


@app.get("/api/tags")
def api_tags():
    return [{"tag": t, "count": c} for t, c in search.tag_counts()]


@app.get("/api/stats")
def api_stats():
    with db.session() as conn:
        total = conn.execute("SELECT COUNT(*) FROM files").fetchone()[0]
        by_kind = {r[0]: r[1] for r in conn.execute("SELECT kind, COUNT(*) FROM files GROUP BY kind")}
        by_status = {r[0]: r[1] for r in conn.execute("SELECT status, COUNT(*) FROM files GROUP BY status")}
    return {
        "total": total, "by_kind": by_kind, "by_status": by_status,
        "libraries": [str(p) for p in config.LIBRARY_PATHS],
        "ai": ai.check() if config.AI_ENABLED else "disabled",
        "indexing": _indexing.is_set(),
    }


_indexing = threading.Event()


def _index_now():
    if _indexing.is_set():
        return
    _indexing.set()
    try:
        indexer.run_once()
    finally:
        _indexing.clear()


@app.post("/api/reindex")
def api_reindex():
    threading.Thread(target=_index_now, daemon=True).start()
    return {"started": True}


def _background_indexer():
    while True:
        _index_now()
        time.sleep(config.SCAN_INTERVAL_MINUTES * 60)


app.mount("/", StaticFiles(directory=STATIC, html=True), name="static")


def main():
    import uvicorn

    db.init()
    threading.Thread(target=_background_indexer, daemon=True).start()
    print(f"\n  Asset Library is running: http://localhost:{config.PORT}\n  Press Ctrl+C to stop.\n")
    uvicorn.run(app, host=config.HOST, port=config.PORT, log_level="warning")


if __name__ == "__main__":
    main()
