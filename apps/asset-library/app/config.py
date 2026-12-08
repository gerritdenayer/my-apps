"""Settings, read from the .env file next to the app (or from environment variables).

Everything that differs between your Mac and a future team server lives here,
so moving the app later means changing .env, not the code.
"""
import os
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent

try:
    VERSION = (APP_DIR / "VERSION").read_text(encoding="utf-8").strip()
except OSError:
    VERSION = "unknown"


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

# Folders to leave out (with everything inside them). Separate with a semicolon.
EXCLUDE_PATHS = [_path(p) for p in os.environ.get("EXCLUDE_PATHS", "").split(";") if p.strip()]

# Folder names that are always skipped, wherever they are (program and tool folders).
SKIP_DIR_NAMES = {"node_modules", "__pycache__", "venv", "site-packages", "$RECYCLE.BIN"}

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

# Allow moving files to the Trash from the web page. On a team server, only turn this on with a login in front.
ALLOW_DELETE = os.environ.get("ALLOW_DELETE", "true").lower() == "true"

# Allow adding files through the web page (upload or drag and drop).
ALLOW_UPLOAD = os.environ.get("ALLOW_UPLOAD", "true").lower() == "true"
MAX_UPLOAD_MB = int(os.environ.get("MAX_UPLOAD_MB", "500"))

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
    ".html": "web", ".htm": "web",
    ".jpg": "image", ".jpeg": "image", ".png": "image", ".gif": "image",
    ".webp": "image", ".bmp": "image", ".tif": "image", ".tiff": "image",
}

DB_PATH = DATA_DIR / "library.db"
THUMB_DIR = DATA_DIR / "thumbs"
SETTINGS_FILE = DATA_DIR / "settings.json"

# Folder where uploaded files are saved. Must sit inside one of the library folders.
UPLOAD_PATH = _path(os.environ["UPLOAD_PATH"]) if os.environ.get("UPLOAD_PATH") else None


# ---------- Library folders chosen in the web page ----------
# Once you change folders in the page, they are saved in data/settings.json
# and take priority over LIBRARY_PATHS / EXCLUDE_PATHS / UPLOAD_PATH in .env.

def load_settings():
    """Read settings.json (if there is one) into LIBRARY_PATHS, EXCLUDE_PATHS and UPLOAD_PATH."""
    global LIBRARY_PATHS, EXCLUDE_PATHS, UPLOAD_PATH
    import json

    if not SETTINGS_FILE.exists():
        return
    try:
        data = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return
    if isinstance(data.get("library_paths"), list):
        LIBRARY_PATHS = [_path(p) for p in data["library_paths"] if str(p).strip()]
    if isinstance(data.get("exclude_paths"), list):
        EXCLUDE_PATHS = [_path(p) for p in data["exclude_paths"] if str(p).strip()]
    if data.get("upload_path"):
        UPLOAD_PATH = _path(data["upload_path"])


def save_settings():
    import json

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    data = {
        "library_paths": [str(p) for p in LIBRARY_PATHS],
        "exclude_paths": [str(p) for p in EXCLUDE_PATHS],
        "upload_path": str(UPLOAD_PATH) if UPLOAD_PATH else None,
    }
    tmp = SETTINGS_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
    tmp.replace(SETTINGS_FILE)


def upload_folder():
    """Where uploads go: the chosen folder, or 'Asset Library Uploads' in the first library folder."""
    if UPLOAD_PATH:
        return UPLOAD_PATH
    return LIBRARY_PATHS[0] / "Asset Library Uploads" if LIBRARY_PATHS else None


load_settings()
