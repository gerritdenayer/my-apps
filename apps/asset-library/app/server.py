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

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import ai, config, db, indexer, search

app = FastAPI(title="Asset Library", version=config.VERSION)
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
def api_search(q: str = "", kind: str | None = None, tag: str | None = None, limit: int = 60,
               sort: str = "", date_field: str = "modified", period: str = "", untagged: bool = False):
    return search.search(q, kind or None, tag or None, min(limit, 200), sort, date_field, period, untagged)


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


@app.post("/api/files/{file_id}/trash")
def api_trash(file_id: int):
    """Move a file to the Trash (never a permanent delete) and remove it from the index."""
    if not config.ALLOW_DELETE:
        raise HTTPException(403, "Deleting is switched off in the settings")
    from send2trash import send2trash

    row = _get_file(file_id)
    path = _safe_path(row)
    try:
        send2trash(str(path))
    except Exception as e:
        raise HTTPException(500, f"Could not move the file to the Trash: {e}")
    with db.session() as conn:
        conn.execute("DELETE FROM files WHERE id=?", (file_id,))
    (config.THUMB_DIR / f"{file_id}.jpg").unlink(missing_ok=True)
    return {"ok": True, "name": row["name"]}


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
        "version": config.VERSION,
        "total": total, "by_kind": by_kind, "by_status": by_status,
        "libraries": [str(p) for p in config.LIBRARY_PATHS],
        "ai": ai.check() if config.AI_ENABLED else "disabled",
        "indexing": _indexing.is_set(),
        "allow_delete": config.ALLOW_DELETE,
        "untagged": search.untagged_count(),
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


# ---------- Library settings (folders, exclusions, upload folder) ----------

def _is_local_mac():
    return platform.system() == "Darwin" and config.HOST in ("127.0.0.1", "localhost")


def _settings_view():
    up = config.upload_folder()
    return {
        "library_paths": [str(p) for p in config.LIBRARY_PATHS],
        "exclude_paths": [str(p) for p in config.EXCLUDE_PATHS],
        "upload_path": str(up) if up else None,
        "can_browse": _is_local_mac(),
        "allow_upload": config.ALLOW_UPLOAD,
        "supported": sorted(config.SUPPORTED),
        "indexing": _indexing.is_set(),
    }


def _check_folder(raw: str) -> Path:
    raw = (raw or "").strip().strip('"').strip("'")
    if not raw:
        raise HTTPException(400, "Enter a folder path")
    path = config._path(raw)
    if not path.is_dir():
        raise HTTPException(400, f"Folder not found: {path}")
    if path == config.APP_DIR or path.is_relative_to(config.APP_DIR) or path.is_relative_to(config.DATA_DIR):
        raise HTTPException(400, "That is the app's own folder; it cannot be part of the library")
    return path


class FolderChange(BaseModel):
    path: str


@app.get("/api/version")
def api_version():
    return {"version": config.VERSION}


@app.get("/api/changelog")
def api_changelog():
    from fastapi.responses import PlainTextResponse

    path = config.APP_DIR / "CHANGELOG.md"
    return PlainTextResponse(path.read_text(encoding="utf-8") if path.exists() else "No changelog.")


@app.get("/api/settings")
def api_settings():
    return _settings_view()


@app.post("/api/settings/library")
def api_add_library(body: FolderChange):
    path = _check_folder(body.path)
    for root in config.LIBRARY_PATHS:
        if path == root or path.is_relative_to(root):
            raise HTTPException(400, f"Already in the library (inside {root})")
    # A new folder that contains existing library folders replaces them.
    config.LIBRARY_PATHS = [r for r in config.LIBRARY_PATHS if not r.is_relative_to(path)] + [path]
    config.EXCLUDE_PATHS = [e for e in config.EXCLUDE_PATHS if e != path]
    config.save_settings()
    api_reindex()
    return _settings_view()


@app.post("/api/settings/library/remove")
def api_remove_library(body: FolderChange):
    path = config._path(body.path)
    if path not in config.LIBRARY_PATHS:
        raise HTTPException(404, "That folder is not in the library")
    if len(config.LIBRARY_PATHS) == 1:
        raise HTTPException(400, "Add another folder first; the library needs at least one")
    config.LIBRARY_PATHS = [r for r in config.LIBRARY_PATHS if r != path]
    if config.UPLOAD_PATH and config.UPLOAD_PATH.is_relative_to(path):
        config.UPLOAD_PATH = None
    config.save_settings()
    api_reindex()
    return _settings_view()


@app.post("/api/settings/exclude")
def api_add_exclude(body: FolderChange):
    path = _check_folder(body.path)
    if not any(path.is_relative_to(r) and path != r for r in config.LIBRARY_PATHS):
        raise HTTPException(400, "Only folders inside a library folder can be excluded")
    if path not in config.EXCLUDE_PATHS:
        config.EXCLUDE_PATHS.append(path)
    config.save_settings()
    api_reindex()
    return _settings_view()


@app.post("/api/settings/exclude/remove")
def api_remove_exclude(body: FolderChange):
    path = config._path(body.path)
    config.EXCLUDE_PATHS = [e for e in config.EXCLUDE_PATHS if e != path]
    config.save_settings()
    api_reindex()
    return _settings_view()


@app.post("/api/settings/upload-folder")
def api_set_upload_folder(body: FolderChange):
    path = _check_folder(body.path)
    if not any(path.is_relative_to(r) for r in config.LIBRARY_PATHS):
        raise HTTPException(400, "The upload folder must be inside one of the library folders, otherwise uploads are not indexed")
    config.UPLOAD_PATH = path
    config.save_settings()
    return _settings_view()


@app.post("/api/choose-folder")
def api_choose_folder():
    """Open the normal Mac folder picker on this Mac and return the chosen path."""
    if not _is_local_mac():
        raise HTTPException(400, "Browsing only works when the app runs on your own Mac. Paste the path instead.")
    try:
        r = subprocess.run(["osascript", "-e", "tell current application to activate",
                            "-e", 'POSIX path of (choose folder with prompt "Choose a folder for the Asset Library")'],
                           capture_output=True, text=True, timeout=300)
    except subprocess.TimeoutExpired:
        return {"cancelled": True}
    if r.returncode != 0:
        if "-128" in r.stderr:  # user pressed Cancel
            return {"cancelled": True}
        raise HTTPException(500, f"Could not open the folder picker: {r.stderr.strip()}")
    return {"path": r.stdout.strip().rstrip("/")}


def _unique_target(folder: Path, name: str) -> Path:
    name = Path(name).name.replace("/", "_").replace("\\", "_").strip() or "upload"
    target = folder / name
    n = 2
    while target.exists():
        target = folder / f"{Path(name).stem} ({n}){Path(name).suffix}"
        n += 1
    return target


@app.post("/api/upload")
async def api_upload(files: list[UploadFile] = File(...)):
    """Copy uploaded files into the upload folder and index them right away."""
    if not config.ALLOW_UPLOAD:
        raise HTTPException(403, "Uploading is switched off in the settings")
    folder = config.upload_folder()
    if not folder:
        raise HTTPException(400, "Add a library folder first")
    if not any(folder.is_relative_to(r) for r in config.LIBRARY_PATHS):
        raise HTTPException(400, "The upload folder is not inside the library. Choose another one in Settings.")
    folder.mkdir(parents=True, exist_ok=True)
    saved, skipped = [], []
    limit = config.MAX_UPLOAD_MB * 1024 * 1024
    for f in files:
        if Path(f.filename or "").suffix.lower() not in config.SUPPORTED:
            skipped.append(f"{f.filename} (file type not supported)")
            continue
        target = _unique_target(folder, f.filename)
        size = 0
        try:
            with open(target, "wb") as out:
                while chunk := await f.read(1024 * 1024):
                    size += len(chunk)
                    if size > limit:
                        raise ValueError(f"larger than {config.MAX_UPLOAD_MB} MB")
                    out.write(chunk)
        except Exception as e:
            target.unlink(missing_ok=True)
            skipped.append(f"{f.filename} ({e})")
            continue
        saved.append(target)
    if saved:
        threading.Thread(target=indexer.index_files, args=(saved,), daemon=True).start()
    return {"saved": [p.name for p in saved], "skipped": skipped, "folder": str(folder)}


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
    from . import extract
    if extract.allow_cloud_downloads():
        print("  Online-only OneDrive files can be downloaded when needed.")
    threading.Thread(target=_background_indexer, daemon=True).start()
    print(f"\n  Asset Library v{config.VERSION} is running: http://localhost:{config.PORT}\n  Press Ctrl+C to stop.\n")
    uvicorn.run(app, host=config.HOST, port=config.PORT, log_level="warning")


if __name__ == "__main__":
    main()
