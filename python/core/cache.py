"""Disk-backed TTL cache to avoid redundant HTTP requests."""

import hashlib
import json
import time
from pathlib import Path
from typing import Any

CACHE_DIR = Path(__file__).resolve().parent.parent / "output" / "cache"


class DiskTTLCache:
    def __init__(self, ttl_seconds: int = 300, cache_dir: Path = CACHE_DIR):
        self.ttl_seconds = ttl_seconds
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(parents=True, exist_ok=True)

    def _key_path(self, key: str) -> Path:
        digest = hashlib.sha256(key.encode("utf-8")).hexdigest()
        return self.cache_dir / f"{digest}.json"

    def get(self, key: str) -> Any | None:
        path = self._key_path(key)
        if not path.exists():
            return None
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
            if time.time() - payload.get("stored_at", 0) > self.ttl_seconds:
                path.unlink(missing_ok=True)
                return None
            return payload.get("value")
        except (ValueError, OSError):
            return None

    def set(self, key: str, value: Any) -> None:
        path = self._key_path(key)
        payload = {"stored_at": time.time(), "key": key, "value": value}
        path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")