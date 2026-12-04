"""Finds new, changed and removed files and updates the index.

Run once:        python -m app.indexer
Keep watching:   python -m app.indexer --watch
"""
import argparse
import hashlib
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from . import ai, config, db, extract


def _log(msg):
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}", flush=True)


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def find_files():
    """All supported files in the library folders, skipping hidden and temporary files."""
    for root in config.LIBRARY_PATHS:
        if not root.exists():
            _log(f"Folder not found, skipped: {root}")
            continue
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = [d for d in dirnames if not d.startswith(".")]
            for name in filenames:
                if name.startswith((".", "~$")):
                    continue
                path = Path(dirpath) / name
                kind = config.SUPPORTED.get(path.suffix.lower())
                if kind:
                    yield root, path, kind


def _embedding_text(name, title, synopsis, tags, text):
    return f"{title}\n{name}\n{synopsis}\nTags: {', '.join(tags)}\n{text[:2000]}"


def process_file(conn, root: Path, path: Path, kind: str, stat, sha: str):
    folder = str(path.parent.relative_to(root)) if path.parent != root else ""
    folder_label = f"{root.name}/{folder}".rstrip("/")
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")

    conn.execute(
        """INSERT INTO files (path, name, folder, kind, size, mtime, sha256, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
           ON CONFLICT(path) DO UPDATE SET size=excluded.size, mtime=excluded.mtime,
             sha256=excluded.sha256, kind=excluded.kind""",
        (str(path), path.name, folder_label, kind, stat.st_size, stat.st_mtime, sha),
    )
    file_id = conn.execute("SELECT id FROM files WHERE path=?", (str(path),)).fetchone()["id"]

    # Same content already indexed somewhere else (a copy or a moved file): reuse it, no AI needed.
    twin = conn.execute(
        "SELECT * FROM files WHERE sha256=? AND status='done' AND id<>? LIMIT 1", (sha, file_id)
    ).fetchone()
    if twin:
        conn.execute(
            """UPDATE files SET title=?, synopsis=?, tags=?, language=?, doc_type=?, text_excerpt=?,
                 embedding=?, status='done', error=NULL, indexed_at=? WHERE id=?""",
            (twin["title"], twin["synopsis"], twin["tags"], twin["language"], twin["doc_type"],
             twin["text_excerpt"], twin["embedding"], now, file_id),
        )
        _safe_thumb(conn, path, kind, file_id)
        return "copied"

    text, error = "", None
    try:
        text = extract.extract_text(path, kind)
    except Exception as e:  # a broken or locked file should not stop the run
        error = f"Could not read file: {e}"

    _safe_thumb(conn, path, kind, file_id)

    result = {}
    vector = None
    status = "done"
    if config.AI_ENABLED and not error:
        try:
            if kind == "image":
                result = ai.describe_image(path.name, folder_label, extract.image_for_ai(path))
            elif text.strip():
                result = ai.describe_document(path.name, folder_label, text)
            vector = ai.embed(_embedding_text(
                path.name, result.get("title", ""), result.get("synopsis", ""), result.get("tags", []), text))
        except ai.AIError as e:
            error, status = str(e), "no_ai"
    elif error:
        status = "error"

    conn.execute(
        """UPDATE files SET title=?, synopsis=?, tags=?, language=?, doc_type=?, text_excerpt=?,
             embedding=?, status=?, error=?, indexed_at=? WHERE id=?""",
        (result.get("title") or path.stem, result.get("synopsis", ""), json.dumps(result.get("tags", [])),
         result.get("language"), result.get("doc_type"), text[:20000], db.pack_vector(vector),
         status, error, now, file_id),
    )
    return status


def _safe_thumb(conn, path, kind, file_id):
    """Make the card picture. has_thumb: 1 = done, -1 = tried and failed (not retried), 0 = not yet."""
    if kind not in ("image",) and not (config.PREVIEWS_ENABLED and kind in extract.PREVIEW_KINDS):
        return
    if kind != "image" and kind != "pdf" and not extract.soffice_path():
        return  # LibreOffice not installed yet: leave at 0 so it is done once it is installed
    try:
        ok = extract.make_thumbnail(path, file_id) if kind == "image" else extract.make_preview(path, kind, file_id)
    except Exception:
        ok = False
    conn.execute("UPDATE files SET has_thumb=? WHERE id=?", (1 if ok else -1, file_id))


def backfill_previews(conn):
    """Previews for files indexed before previews existed (or before LibreOffice was installed)."""
    if not config.PREVIEWS_ENABLED:
        return
    kinds = ["pdf"] + (["powerpoint", "word"] if extract.soffice_path() else [])
    marks = ",".join("?" * len(kinds))
    rows = conn.execute(f"SELECT id, path, kind FROM files WHERE has_thumb=0 AND kind IN ({marks})", kinds).fetchall()
    if rows:
        _log(f"Making previews for {len(rows)} file(s)...")
    for i, r in enumerate(rows, 1):
        path = Path(r["path"])
        if path.exists():
            _safe_thumb(conn, path, r["kind"], r["id"])
            conn.commit()
        if i % 10 == 0 or i == len(rows):
            _log(f"  previews: {i}/{len(rows)}")


def run_once(limit=None):
    db.init()
    lock = config.DATA_DIR / "indexer.lock"
    if lock.exists() and time.time() - lock.stat().st_mtime < 6 * 3600:
        _log("Another indexing run is busy. Skipping this one.")
        return
    lock.write_text(str(os.getpid()))
    counts = {"new_or_changed": 0, "unchanged": 0, "removed": 0, "errors": 0}
    try:
        with db.session() as conn:
            known = {r["path"]: r for r in conn.execute("SELECT path, size, mtime, sha256, status FROM files")}
            seen = set()
            todo = []
            for root, path, kind in find_files():
                seen.add(str(path))
                st = path.stat()
                old = known.get(str(path))
                if old and old["status"] == "done" and old["size"] == st.st_size and old["mtime"] == st.st_mtime:
                    counts["unchanged"] += 1
                    continue
                todo.append((root, path, kind, st))

            if limit:
                todo = todo[:limit]
            _log(f"{len(todo)} file(s) to process, {counts['unchanged']} unchanged.")

            for i, (root, path, kind, st) in enumerate(todo, 1):
                started = time.time()
                try:
                    sha = _sha256(path)
                    old = known.get(str(path))
                    if old and old["status"] == "done" and old["sha256"] == sha:
                        conn.execute("UPDATE files SET size=?, mtime=? WHERE path=?", (st.st_size, st.st_mtime, str(path)))
                        status = "unchanged"
                    else:
                        status = process_file(conn, root, path, kind, st, sha)
                    conn.commit()
                except Exception as e:
                    status = f"error: {e}"
                    counts["errors"] += 1
                if status == "unchanged":
                    counts["unchanged"] += 1
                elif status in ("done", "copied"):
                    counts["new_or_changed"] += 1
                elif status in ("no_ai", "error"):
                    counts["errors"] += 1
                _log(f"({i}/{len(todo)}) {path.name}: {status} [{time.time() - started:.1f}s]")
                lock.touch()

            backfill_previews(conn)

            # Files that were deleted or moved out of the library are removed from the index
            # (only the index entry, never the file itself).
            if not limit:
                gone = [p for p in known if p not in seen]
                for p in gone:
                    row = conn.execute("SELECT id FROM files WHERE path=?", (p,)).fetchone()
                    conn.execute("DELETE FROM files WHERE path=?", (p,))
                    thumb = config.THUMB_DIR / f"{row['id']}.jpg"
                    if thumb.exists():
                        thumb.unlink()
                counts["removed"] = len(gone)
                conn.commit()
    finally:
        lock.unlink(missing_ok=True)
    _log(f"Finished. Indexed: {counts['new_or_changed']}, unchanged: {counts['unchanged']}, "
         f"removed from index: {counts['removed']}, problems: {counts['errors']}.")


def main():
    parser = argparse.ArgumentParser(description="Index the asset library.")
    parser.add_argument("--watch", action="store_true", help="keep running and check for changes regularly")
    parser.add_argument("--limit", type=int, help="only process this many files (for a quick test)")
    args = parser.parse_args()

    status = ai.check() if config.AI_ENABLED else None
    if status and not (status["ollama"] and status["llm"] and status["embed"]):
        _log(f"Warning: AI not ready {status}. Files will be indexed without summaries and retried next run.")

    if not args.watch:
        run_once(args.limit)
        return
    _log(f"Watching. Checking every {config.SCAN_INTERVAL_MINUTES} minutes. Press Ctrl+C to stop.")
    while True:
        run_once()
        time.sleep(config.SCAN_INTERVAL_MINUTES * 60)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(0)
