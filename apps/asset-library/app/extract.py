"""Reads the text out of files and makes image thumbnails. No AI here, so it costs nothing."""
from pathlib import Path

from . import config

_md = None


def _markitdown():
    global _md
    if _md is None:
        from markitdown import MarkItDown
        _md = MarkItDown(enable_plugins=False)
    return _md


def extract_text(path: Path, kind: str) -> str:
    """Return the readable text of a file, or '' when there is none."""
    suffix = path.suffix.lower()
    if kind == "image":
        return ""
    if suffix in (".doc", ".ppt"):
        # Old binary Office formats are not readable without extra software.
        # They are still listed and searchable by name.
        return ""
    if kind == "text":
        return path.read_text(encoding="utf-8", errors="ignore")
    try:
        result = _markitdown().convert(str(path))
        return clean_text(result.text_content or "")
    except Exception:
        if suffix == ".pptx":
            return clean_text(_pptx_fallback(path))
        if suffix == ".pdf":
            return clean_text(_pdf_fallback(path))
        raise


def clean_text(text: str) -> str:
    """Remove invisible control characters that can make the AI refuse a request."""
    import re
    text = text.encode("utf-8", "ignore").decode("utf-8", "ignore")
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffe\uffff]", " ", text).strip()


def _pdf_fallback(path: Path, max_pages: int = 40) -> str:
    """Backup PDF reader for files the normal reader refuses (for example very large PDFs)."""
    import pypdfium2 as pdfium

    pdf = pdfium.PdfDocument(str(path))
    try:
        parts = []
        for i in range(min(len(pdf), max_pages)):
            page = pdf[i]
            parts.append(page.get_textpage().get_text_range())
        return "\n\n".join(parts)
    finally:
        pdf.close()


SF_DATALESS = 0x40000000  # macOS flag for files stored online only (OneDrive, iCloud)


def is_online_only(st) -> bool:
    return bool(getattr(st, "st_flags", 0) & SF_DATALESS)


def allow_cloud_downloads():
    """Let this program download 'online only' OneDrive/iCloud files when it reads them.
    macOS blocks that for background programs unless they ask for it."""
    import ctypes
    import platform

    if platform.system() != "Darwin":
        return False
    try:
        libc = ctypes.CDLL("/usr/lib/libSystem.B.dylib")
        # IOPOL_TYPE_VFS_MATERIALIZE_DATALESS_FILES=3, IOPOL_SCOPE_PROCESS=0, IOPOL_MATERIALIZE_DATALESS_FILES_ON=2
        return libc.setiopolicy_np(3, 0, 2) == 0
    except Exception:
        return False


def _pptx_fallback(path: Path) -> str:
    """Backup PowerPoint reader: reads slide by slide and skips any shape it cannot handle."""
    from pptx import Presentation

    def shape_texts(shapes):
        for shape in shapes:
            try:
                if shape.shape_type == 6 and hasattr(shape, "shapes"):  # group shape
                    yield from shape_texts(shape.shapes)
                    continue
                if getattr(shape, "has_text_frame", False) and shape.text_frame.text.strip():
                    yield shape.text_frame.text.strip()
                if getattr(shape, "has_table", False):
                    for row in shape.table.rows:
                        yield " | ".join(c.text.strip() for c in row.cells)
            except Exception:
                continue

    parts = []
    for i, slide in enumerate(Presentation(str(path)).slides, 1):
        texts = list(shape_texts(slide.shapes))
        try:
            if slide.has_notes_slide and slide.notes_slide.notes_text_frame.text.strip():
                texts.append("Notes: " + slide.notes_slide.notes_text_frame.text.strip())
        except Exception:
            pass
        if texts:
            parts.append(f"## Slide {i}\n" + "\n".join(texts))
    return "\n\n".join(parts)


def make_thumbnail(path: Path, file_id: int) -> bool:
    """Create a small JPEG preview for images. Returns True when it worked."""
    from PIL import Image, ImageOps

    config.THUMB_DIR.mkdir(parents=True, exist_ok=True)
    target = config.THUMB_DIR / f"{file_id}.jpg"
    with Image.open(path) as img:
        img = ImageOps.exif_transpose(img)
        img.thumbnail((480, 480))
        if img.mode not in ("RGB", "L"):
            img = img.convert("RGB")
        img.save(target, "JPEG", quality=80)
    return True


def image_for_ai(path: Path) -> bytes:
    """A reduced copy of an image for the AI to look at (faster than the full file)."""
    import io
    from PIL import Image, ImageOps

    with Image.open(path) as img:
        img = ImageOps.exif_transpose(img)
        img.thumbnail((1024, 1024))
        if img.mode not in ("RGB", "L"):
            img = img.convert("RGB")
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=85)
        return buf.getvalue()


# ---------- Previews for PowerPoint, Word and PDF ----------

PREVIEW_KINDS = {"powerpoint", "word", "pdf"}


def soffice_path():
    """Find LibreOffice, which turns Office files into a PDF we can make a picture of."""
    import shutil

    candidates = [config.SOFFICE_PATH, "/Applications/LibreOffice.app/Contents/MacOS/soffice",
                  shutil.which("soffice"), shutil.which("libreoffice")]
    for c in candidates:
        if c and Path(c).exists():
            return c
    return None


def _render_pdf_page(pdf_path: Path, target: Path):
    import pypdfium2 as pdfium

    pdf = pdfium.PdfDocument(str(pdf_path))
    try:
        page = pdf[0]
        width = page.get_width()
        img = page.render(scale=640 / max(width, 1)).to_pil()
    finally:
        pdf.close()
    if img.mode != "RGB":
        img = img.convert("RGB")
    img.thumbnail((640, 640))
    img.save(target, "JPEG", quality=80)


def make_preview(path: Path, kind: str, file_id: int) -> bool:
    """Picture of the first page or slide. Returns True when it worked."""
    import shutil
    import subprocess
    import tempfile

    config.THUMB_DIR.mkdir(parents=True, exist_ok=True)
    target = config.THUMB_DIR / f"{file_id}.jpg"

    if kind == "pdf":
        _render_pdf_page(path, target)
        return True

    soffice = soffice_path()
    if not soffice or path.suffix.lower() in (".doc", ".ppt"):
        return False
    work = Path(tempfile.mkdtemp(dir=config.DATA_DIR))
    try:
        # A separate LibreOffice profile, so this also works while you have LibreOffice open yourself.
        profile = (config.DATA_DIR / "lo-profile").as_uri()
        subprocess.run(
            [soffice, f"-env:UserInstallation={profile}", "--headless", "--norestore",
             "--convert-to", "pdf", "--outdir", str(work), str(path)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=180, check=False,
        )
        pdfs = list(work.glob("*.pdf"))
        if not pdfs:
            return False
        _render_pdf_page(pdfs[0], target)
        return True
    finally:
        shutil.rmtree(work, ignore_errors=True)


# ---------- Dates ----------

def _parse_iso(value: str):
    from datetime import datetime
    try:
        ts = datetime.fromisoformat(value.strip().replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None
    return ts if ts > 631152000 else None  # ignore dates before 1990 (template leftovers)


def office_created(path: Path):
    """Creation date written inside Word, PowerPoint and Excel files (survives copies and downloads)."""
    import re
    import zipfile

    if path.suffix.lower() not in (".docx", ".pptx", ".xlsx"):
        return None
    try:
        with zipfile.ZipFile(path) as z:
            xml = z.read("docProps/core.xml").decode("utf-8", "ignore")
    except Exception:
        return None
    m = re.search(r"<dcterms:created[^>]*>([^<]+)</dcterms:created>", xml)
    return _parse_iso(m.group(1)) if m else None


def created_date(path: Path, st):
    return office_created(path) or getattr(st, "st_birthtime", None) or st.st_mtime


def finder_date_added(path: Path):
    """The 'Date Added' that Finder shows (macOS only). None when unknown."""
    import platform
    import subprocess
    from datetime import datetime

    if platform.system() != "Darwin":
        return None
    try:
        out = subprocess.run(["mdls", "-raw", "-name", "kMDItemDateAdded", str(path)],
                             capture_output=True, text=True, timeout=10).stdout.strip()
        return datetime.strptime(out, "%Y-%m-%d %H:%M:%S %z").timestamp()
    except Exception:
        return None
