"""Talks to the local AI (Ollama). Nothing leaves this computer."""
import base64
import json

import requests

from . import config

RESULT_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "synopsis": {"type": "string"},
        "tags": {"type": "array", "items": {"type": "string"}},
        "doc_type": {"type": "string"},
        "language": {"type": "string"},
    },
    "required": ["title", "synopsis", "tags", "doc_type", "language"],
}

INSTRUCTIONS = """You catalog files for a company asset library so people can find them later.
Return JSON with:
- title: a short, clear title for the file (max 10 words)
- synopsis: 2 or 3 plain sentences saying what the file is about and what it is for
- tags: 4 to 8 short lowercase tags (topics, customers, products, purpose). No generic tags like "document" or "file".
- doc_type: one of: presentation, report, proposal, spreadsheet, contract, template, brochure, photo, logo, diagram, screenshot, other
- language: the main language of the content (for example English, Dutch, French)
Write the title, synopsis and tags in {language}. Only use facts from the content."""


class AIError(Exception):
    pass


def _chat(messages):
    try:
        r = requests.post(
            f"{config.OLLAMA_URL}/api/chat",
            json={
                "model": config.LLM_MODEL,
                "messages": messages,
                "format": RESULT_SCHEMA,
                "stream": False,
                "options": {"temperature": 0.2},
            },
            timeout=600,
        )
        r.raise_for_status()
        content = r.json()["message"]["content"]
        data = json.loads(content)
    except requests.RequestException as e:
        raise AIError(f"Could not reach Ollama at {config.OLLAMA_URL}: {e}") from e
    except (KeyError, ValueError) as e:
        raise AIError(f"Unexpected answer from the AI: {e}") from e
    tags = [str(t).strip().lower() for t in data.get("tags", []) if str(t).strip()]
    data["tags"] = list(dict.fromkeys(tags))[:10]
    return data


def describe_document(file_name: str, folder: str, text: str) -> dict:
    excerpt = text[: config.AI_EXCERPT_CHARS]
    prompt = f"File name: {file_name}\nFolder: {folder}\n\nContent:\n{excerpt}"
    return _chat([
        {"role": "system", "content": INSTRUCTIONS.format(language=config.SUMMARY_LANGUAGE)},
        {"role": "user", "content": prompt},
    ])


def describe_image(file_name: str, folder: str, image_bytes: bytes) -> dict:
    prompt = (f"File name: {file_name}\nFolder: {folder}\n\n"
              "Describe this image for the catalog. Mention any visible text, logos or brands.")
    return _chat([
        {"role": "system", "content": INSTRUCTIONS.format(language=config.SUMMARY_LANGUAGE)},
        {"role": "user", "content": prompt, "images": [base64.b64encode(image_bytes).decode()]},
    ])


def embed(text: str):
    """Turn text into a list of numbers so we can search by meaning."""
    if not text.strip():
        return None
    try:
        r = requests.post(
            f"{config.OLLAMA_URL}/api/embed",
            json={"model": config.EMBED_MODEL, "input": text[:4000]},
            timeout=120,
        )
        r.raise_for_status()
        return r.json()["embeddings"][0]
    except (requests.RequestException, KeyError, IndexError) as e:
        raise AIError(f"Embedding failed: {e}") from e


def check():
    """Return a short status of Ollama and the models, for the setup check."""
    try:
        r = requests.get(f"{config.OLLAMA_URL}/api/tags", timeout=5)
        r.raise_for_status()
        names = [m["name"] for m in r.json().get("models", [])]
    except requests.RequestException:
        return {"ollama": False, "llm": False, "embed": False}

    def has(model):
        return any(n == model or n.split(":")[0] == model or n == f"{model}:latest" for n in names)

    return {"ollama": True, "llm": has(config.LLM_MODEL), "embed": has(config.EMBED_MODEL)}
