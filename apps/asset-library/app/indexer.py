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


def _excluded(path: Path) -> bool:
    for ex in config.EXCLUDE_PATHS + [config.APP_DIR, config.DATA_DIR]:
        if path == ex or path.is_relative_to(ex):
            return True
    return False


def available_roots():
    """Library folders that can be read right now."""
    roots = []
    for root in config.LIBRARY_PATHS:
        try:
            if root.is_dir() and any(True for _ in os.scandir(root)):
                roots.append(root)
                continue
        except OSError:
            pass
        _log(f"Folder not available right now, skipped (its files stay in the index): {root}")
    return roots


def _is_saved_page_assets(dirname: str, filenames) -> bool:
    """'Page_files' next to 'Page.html' holds the images of a saved web page: skip it."""
    if not dirname.endswith("_files"):
        return False
    stem = dirname[: -len("_files")]
    return f"{stem}.html" in filenames or f"{stem}.htm" in filenames


def find_files(roots):
    """All supported files in the library folders, skipping hidden, temporary and excluded files."""
    for root in roots:
        for dirpath, dirnames, filenames in os.walk(root):
            here = Path(dirpath)
            dirnames[:] = [d for d in dirnames
                           if not d.startswith(".") and d not in config.SKIP_DIR_NAMES
                           and not d.endswith((".app", ".photoslibrary"))
                           and not _is_saved_page_assets(d, filenames)
                           and not _excluded(here / d)]
            for name in filenames:
                if name.startswith((".", "~$")):
                    continue
                path = here / name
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
        """INSERT INTO files (path, name, folder, kind, size, mtime, sha256, status, created_at, added_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
           ON CONFLICT(path) DO UPDATE SET size=excluded.size, mtime=excluded.mtime,
             sha256=excluded.sha256, kind=excluded.kind, created_at=excluded.created_at,
             added_at=COALESCE(files.added_at, excluded.added_at)""",
        (str(path), path.name, folder_label, kind, stat.st_size, stat.st_mtime, sha,
         extract.created_date(path, stat), extract.finder_date_added(path) or time.time()),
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


def backfill_dates(conn):
    """Created and Added dates for files indexed before these dates existed."""
    rows = conn.execute("SELECT id, path, indexed_at FROM files WHERE created_at IS NULL OR added_at IS NULL").fetchall()
    if rows:
        _log(f"Adding dates for {len(rows)} file(s)...")
    for r in rows:
        path = Path(r["path"])
        try:
            st = path.stat()
        except OSError:
            continue
        added = extract.finder_date_added(path)
        if not added and r["indexed_at"]:
            added = datetime.fromisoformat(r["indexed_at"]).timestamp()
        conn.execute("UPDATE files SET created_at=COALESCE(created_at, ?), added_at=COALESCE(added_at, ?) WHERE id=?",
                     (extract.created_date(path, st), added or time.time(), r["id"]))
    conn.commit()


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


def _explain(e: Exception, path: Path) -> str:
    """A plain explanation of why a file could not be read."""
    try:
        st = path.stat()
        if extract.is_online_only(st):
            return ("Stored online only in OneDrive and could not be downloaded. "
                    "Right-click the folder in Finder and choose 'Always Keep on This Device', then click Index now.")
    except OSError:
        pass
    msg = str(e) or e.__class__.__name__
    if isinstance(e, PermissionError) or "not permitted" in msg.lower():
        return f"No permission to read this file: {msg}"
    return f"Could not read file: {msg}"


def _record_problem(conn, root, path, kind, st, message):
    """Keep files that could not be read visible in the page (Untagged files), with the reason."""
    folder = str(path.parent.relative_to(root)) if path.parent != root else ""
    folder_label = f"{root.name}/{folder}".rstrip("/")
    try:
        conn.execute(
            """INSERT INTO files (path, name, folder, kind, size, mtime, status, error, title, created_at, added_at)
               VALUES (?, ?, ?, ?, ?, ?, 'error', ?, ?, ?, ?)
               ON CONFLICT(path) DO UPDATE SET status=CASE WHEN files.status='done' THEN files.status ELSE 'error' END,
                 error=CASE WHEN files.status='done' THEN files.error ELSE excluded.error END""",
            (str(path), path.name, folder_label, kind, st.st_size, st.st_mtime, message, path.stem,
             getattr(st, "st_birthtime", None) or st.st_mtime, time.time()),
        )
        conn.commit()
    except Exception:
        pass


def _lock_is_active(lock: Path) -> bool:
    """True only when the lock belongs to an indexing run that is still alive.
    A lock left behind by a stopped or restarted app is ignored."""
    if not lock.exists():
        return False
    try:
        pid = int(lock.read_text().strip() or 0)
    except (OSError, ValueError):
        return False
    if pid <= 0 or pid == os.getpid():
        return False
    try:
        os.kill(pid, 0)  # checks if the process exists, does not stop it
    except ProcessLookupError:
        return False
    except PermissionError:
        pass
    return time.time() - lock.stat().st_mtime < 2 * 3600


def run_once(limit=None):
    extract.allow_cloud_downloads()
    config.load_settings()  # pick up folders changed in the web page
    db.init()
    lock = config.DATA_DIR / "indexer.lock"
    if _lock_is_active(lock):
        _log("Another indexing run is busy. Skipping this one.")
        return
    lock.write_text(str(os.getpid()))
    counts = {"new_or_changed": 0, "unchanged": 0, "removed": 0, "errors": 0}
    try:
        with db.session() as conn:
            known = {r["path"]: r for r in conn.execute("SELECT path, size, mtime, sha256, status FROM files")}
            seen = set()
            todo = []
            roots = available_roots()
            for root, path, kind in find_files(roots):
                seen.add(str(path))
                st = path.stat()
                old = known.get(str(path))
                if old and old["status"] == "done" and old["size"] == st.st_size and old["mtime"] == st.st_mtime:
                    counts["unchanged"] += 1
                    continue
                todo.append((root, path, kind, st))

            backfill_dates(conn)  # quick, so files already indexed show their dates right away

            if limit:
                todo = todo[:limit]
            _log(f"{len(todo)} file(s) to process, {counts['unchanged']} unchanged.")

            for i, (root, path, kind, st) in enumerate(todo, 1):
                started = time.time()
                try:
                    sha = _sha256(path)
                    old = known.get(str(path))
                    if old and old["status"] == "done" and old["sha256"] == sha:
                        conn.execute("UPDATE files SET size=?, mtime=?, error=NULL WHERE path=?", (st.st_size, st.st_mtime, str(path)))
                        status = "unchanged"
                    else:
                        status = process_file(conn, root, path, kind, st, sha)
                    conn.commit()
                except Exception as e:
                    status = "error"
                    _record_problem(conn, root, path, kind, st, _explain(e, path))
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
                # Only for folders that were readable this run; an offline folder keeps its entries.
                # Double check on disk: cloud folders sometimes list fewer files for a moment.
                gone = [p for p in known if p not in seen and
                        (any(Path(p).is_relative_to(r) for r in roots) or
                         not any(Path(p).is_relative_to(r) for r in config.LIBRARY_PATHS))
                        and not (Path(p).exists() and any(Path(p).is_relative_to(r) for r in config.LIBRARY_PATHS)
                                 and not _excluded(Path(p)))]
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


def library_root_for(path: Path):
    for root in config.LIBRARY_PATHS:
        if path.is_relative_to(root):
            return root
    return None


def index_files(paths):
    """Index a few specific files right away (used for uploads), without waiting for the next run."""
    db.init()
    with db.session() as conn:
        for path in paths:
            path = Path(path)
            root = library_root_for(path)
            kind = config.SUPPORTED.get(path.suffix.lower())
            if not root or not kind or not path.exists() or _excluded(path):
                continue
            started = time.time()
            try:
                status = process_file(conn, root, path, kind, path.stat(), _sha256(path))
                conn.commit()
            except Exception as e:
                status = f"error: {e}"
            _log(f"(upload) {path.name}: {status} [{time.time() - started:.1f}s]")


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
