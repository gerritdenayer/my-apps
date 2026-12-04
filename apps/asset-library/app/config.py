"""Settings, read from the .env file next to the app (or from environment variables).

Everything that differs between your Mac and a future team server lives here,
so moving the app later means changing .env, not the code.
"""
import os
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent


def _load_env_file():
    env_file = APP_DIR / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_env_file()


def _path(value):
    p = Path(os.path.expanduser(value.strip()))
    if not p.is_absolute():
        p = APP_DIR / p  # relative paths count from the app folder
    return p.resolve()


# Folder(s) to index. Several folders can be separated with a semicolon.
LIBRARY_PATHS = [_path(p) for p in os.environ.get("LIBRARY_PATHS", "~/Documents/AssetLibraryTest").split(";") if p.strip()]

# Where the index database and thumbnails are kept. Never inside the git repo's tracked files.
DATA_DIR = _path(os.environ.get("DATA_DIR", str(APP_DIR / "data")))

# Local AI (Ollama)
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434").rstrip("/")
LLM_MODEL = os.environ.get("LLM_MODEL", "gemma3:12b")
EMBED_MODEL = os.environ.get("EMBED_MODEL", "bge-m3")
AI_ENABLED = os.environ.get("AI_ENABLED", "true").lower() == "true"

# How much text from each file the AI reads (characters). More = better summary, slower.
AI_EXCERPT_CHARS = int(os.environ.get("AI_EXCERPT_CHARS", "6000"))

# Language for synopses and tags
SUMMARY_LANGUAGE = os.environ.get("SUMMARY_LANGUAGE", "English")

# Web server. 127.0.0.1 = only this computer can open it. Use 0.0.0.0 later on a team server.
HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8765"))

# LibreOffice, used for slide and page previews. Leave empty to find it automatically.
SOFFICE_PATH = os.environ.get("SOFFICE_PATH", "")
PREVIEWS_ENABLED = os.environ.get("PREVIEWS_ENABLED", "true").lower() == "true"

# How often the background indexer checks for new or changed files (minutes)
SCAN_INTERVAL_MINUTES = int(os.environ.get("SCAN_INTERVAL_MINUTES", "15"))

SUPPORTED = {
    ".docx": "word", ".doc": "word",
    ".pptx": "powerpoint", ".ppt": "powerpoint",
    ".xlsx": "excel", ".xls": "excel", ".csv": "excel",
    ".pdf": "pdf",
    ".txt": "text", ".md": "text",
    ".jpg": "image", ".jpeg": "image", ".png": "image", ".gif": "image",
    ".webp": "image", ".bmp": "image", ".tif": "image", ".tiff": "image",
}

DB_PATH = DATA_DIR / "library.db"
THUMB_DIR = DATA_DIR / "thumbs"
