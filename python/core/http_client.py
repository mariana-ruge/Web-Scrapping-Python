"""Resilient HTTP client with retries, exponential backoff, rate limiting, and robots.txt checks."""

import random
import threading
import time
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

import requests

from .logger import get_logger

logger = get_logger("nexus_http")

USER_AGENTS = [
    "NexusPythonAgent/2.0 (+https://github.com/mariana-ruge/Web-Scrapping-Python)",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
]


class ResilientHttpClient:
    def __init__(
        self,
        timeout: int = 10,
        max_retries: int = 3,
        backoff_factor: float = 0.8,
        min_delay_per_domain: float = 0.5,
        respect_robots: bool = True,
    ):
        self.timeout = timeout
        self.max_retries = max_retries
        self.backoff_factor = backoff_factor
        self.min_delay_per_domain = min_delay_per_domain
        self.respect_robots = respect_robots
        self._domain_last_hit: dict[str, float] = {}
        self._robots_cache: dict[str, RobotFileParser] = {}
        self._lock = threading.Lock()
        self._session = requests.Session()

    def _is_allowed_by_robots(self, url: str, user_agent: str) -> bool:
        if not self.respect_robots:
            return True
        parsed = urlparse(url)
        origin = f"{parsed.scheme}://{parsed.netloc}"
        with self._lock:
            rp = self._robots_cache.get(origin)
            if rp is None:
                rp = RobotFileParser()
                rp.set_url(f"{origin}/robots.txt")
                try:
                    rp.read()
                except Exception:
                    return True
                self._robots_cache[origin] = rp
        return rp.can_fetch(user_agent, url)

    def _wait_rate_limit(self, domain: str) -> None:
        with self._lock:
            last = self._domain_last_hit.get(domain, 0.0)
            elapsed = time.time() - last
            if elapsed < self.min_delay_per_domain:
                time.sleep(self.min_delay_per_domain - elapsed)
            self._domain_last_hit[domain] = time.time()

    def get(self, url: str) -> requests.Response:
        domain = urlparse(url).netloc
        user_agent = random.choice(USER_AGENTS)

        if not self._is_allowed_by_robots(url, user_agent):
            raise PermissionError(f"Bloqueado por robots.txt: {url}")

        last_err: Exception | None = None
        for attempt in range(1, self.max_retries + 1):
            self._wait_rate_limit(domain)
            try:
                resp = self._session.get(
                    url,
                    headers={"User-Agent": user_agent, "Accept": "text/html,application/xhtml+xml"},
                    timeout=self.timeout,
                )
                if resp.status_code in (429, 500, 502, 503, 504):
                    raise requests.HTTPError(f"HTTP {resp.status_code} transitorio", response=resp)
                resp.raise_for_status()
                return resp
            except Exception as err:
                last_err = err
                if attempt < self.max_retries:
                    sleep_s = self.backoff_factor * (2 ** (attempt - 1))
                    logger.warning(f"Intento {attempt}/{self.max_retries} fallido para {url}: {err}. Reintentando en {sleep_s:.1f}s...")
                    time.sleep(sleep_s)

        raise RuntimeError(f"Error tras {self.max_retries} intentos en {url}: {last_err}")