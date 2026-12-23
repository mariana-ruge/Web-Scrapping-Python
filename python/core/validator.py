"""URL validation, text sanitization, and scraped payload schema validation."""

import re
from urllib.parse import urlparse


def normalize_url(raw_url: str) -> str:
    url = (raw_url or "").strip()
    if not url:
        raise ValueError("La URL no puede estar vacía.")
    if not url.startswith(("http://", "https://")):
        url = f"https://{url}"

    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError(f"URL inválida: {raw_url}")
    return url


def clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "")).strip()


def validate_scraped_record(record: dict) -> tuple[bool, list[str]]:
    errors: list[str] = []
    required_keys = ("url", "status_code", "title", "headings", "links", "images")
    for key in required_keys:
        if key not in record:
            errors.append(f"Falta el campo obligatorio '{key}'.")

    if not isinstance(record.get("headings", []), list):
        errors.append("'headings' debe ser una lista.")
    if not isinstance(record.get("links", []), list):
        errors.append("'links' debe ser una lista.")
    if not isinstance(record.get("status_code", 0), int):
        errors.append("'status_code' debe ser un entero.")

    return (len(errors) == 0, errors)