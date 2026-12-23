"""
Nexus Robust Python Pipeline Runner
Executes concurrent web scraping over multiple URLs with:
- URL normalization & schema validation
- Disk TTL caching
- Resilient HTTP retries, backoff, rate limiting & robots.txt checks
- BeautifulSoup4 extraction + SEO analytics
- Consolidated JSON & CSV export

Usage:
    python python/pipeline_runner.py --urls https://example.com https://graphql.org
"""

import argparse
import csv
import json
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin, urlparse

from bs4 import BeautifulSoup

from core.cache import DiskTTLCache
from core.http_client import ResilientHttpClient
from core.logger import get_logger
from core.validator import clean_text, normalize_url, validate_scraped_record

OUTPUT_DIR = Path(__file__).resolve().parent / "output"
logger = get_logger("nexus_pipeline")

CSV_FIELDS = [
    "timestamp",
    "url",
    "status_code",
    "cached",
    "title",
    "seo_score",
    "word_count",
    "headings_count",
    "links_count",
    "internal_links",
    "external_links",
    "images_count",
    "top_keyword",
    "error",
]


def parse_html(url: str, status_code: int, html: str) -> dict:
    soup = BeautifulSoup(html, "html.parser")
    base_host = urlparse(url).netloc

    title = clean_text(soup.title.get_text()) if soup.title else base_host
    meta = soup.find("meta", attrs={"name": "description"}) or soup.find(
        "meta", attrs={"property": "og:description"}
    )
    description = clean_text(meta.get("content", "")) if meta else ""

    headings = [
        {"level": t.name.upper(), "text": clean_text(t.get_text())}
        for t in soup.find_all(["h1", "h2", "h3"])
        if clean_text(t.get_text())
    ]

    links = []
    seen = set()
    for a in soup.find_all("a", href=True):
        href = urljoin(url, a["href"].strip())
        if href in seen or href.startswith(("javascript:", "mailto:")):
            continue
        seen.add(href)
        links.append(
            {
                "text": clean_text(a.get_text()) or href,
                "href": href,
                "is_external": urlparse(href).netloc != base_host,
            }
        )

    images = [
        {"src": urljoin(url, img["src"]), "alt": clean_text(img.get("alt", "")) or "Sin alt"}
        for img in soup.find_all("img", src=True)
    ]

    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    plain_text = clean_text(soup.get_text(" "))
    words = re.findall(r"[a-zA-ZáéíóúñüÁÉÍÓÚÑÜ]{4,}", plain_text.lower())
    top_keywords = [{"word": w, "count": c} for w, c in Counter(words).most_common(10)]

    seo_score = 40
    if len(title) >= 10:
        seo_score += 15
    if description:
        seo_score += 15
    if any(h["level"] == "H1" for h in headings):
        seo_score += 15
    if links:
        seo_score += 15

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "url": url,
        "status_code": status_code,
        "title": title,
        "description": description,
        "seo_score": min(100, seo_score),
        "word_count": len(plain_text.split()),
        "headings": headings,
        "links": links,
        "images": images,
        "keywords": top_keywords,
    }


def process_url(raw_url: str, client: ResilientHttpClient, cache: DiskTTLCache) -> dict:
    url = normalize_url(raw_url)
    cached_data = cache.get(url)
    if cached_data:
        logger.info(f"[CACHE HIT] {url}")
        cached_data["cached"] = True
        return cached_data

    logger.info(f"[FETCH] {url}")
    resp = client.get(url)
    record = parse_html(url, resp.status_code, resp.text)
    ok, errs = validate_scraped_record(record)
    if not ok:
        raise ValueError(f"Validación fallida para {url}: {errs}")

    cache.set(url, record)
    record["cached"] = False
    return record


def run_batch(urls: list[str], workers: int = 3, ttl: int = 300) -> list[dict]:
    client = ResilientHttpClient()
    cache = DiskTTLCache(ttl_seconds=ttl)
    results: list[dict] = []

    with ThreadPoolExecutor(max_workers=workers) as executor:
        future_map = {executor.submit(process_url, u, client, cache): u for u in urls}
        for future in as_completed(future_map):
            raw_url = future_map[future]
            try:
                results.append(future.result())
            except Exception as err:
                logger.error(f"Error procesando {raw_url}: {err}")
                results.append(
                    {
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "url": raw_url,
                        "status_code": 0,
                        "cached": False,
                        "title": "",
                        "seo_score": 0,
                        "word_count": 0,
                        "headings": [],
                        "links": [],
                        "images": [],
                        "keywords": [],
                        "error": str(err),
                    }
                )

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    json_path = OUTPUT_DIR / "pipeline_results.json"
    csv_path = OUTPUT_DIR / "pipeline_results.csv"

    json_path.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")

    with csv_path.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_FIELDS)
        writer.writeheader()
        for r in results:
            links = r.get("links", [])
            ext = sum(1 for l in links if l.get("is_external"))
            kws = r.get("keywords", [])
            writer.writerow(
                {
                    "timestamp": r.get("timestamp", ""),
                    "url": r.get("url", ""),
                    "status_code": r.get("status_code", 0),
                    "cached": r.get("cached", False),
                    "title": r.get("title", ""),
                    "seo_score": r.get("seo_score", 0),
                    "word_count": r.get("word_count", 0),
                    "headings_count": len(r.get("headings", [])),
                    "links_count": len(links),
                    "internal_links": len(links) - ext,
                    "external_links": ext,
                    "images_count": len(r.get("images", [])),
                    "top_keyword": kws[0]["word"] if kws else "",
                    "error": r.get("error", ""),
                }
            )

    logger.info(f"Pipeline finalizado: {len(results)} URL(s) -> {csv_path}")
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Orquestador robusto de Web Scraping en Python.")
    parser.add_argument(
        "--urls",
        nargs="+",
        default=["https://example.com", "https://graphql.org"],
        help="Lista de URLs a procesar en paralelo.",
    )
    parser.add_argument("--workers", type=int, default=3, help="Número de hilos concurrentes.")
    parser.add_argument("--ttl", type=int, default=300, help="Tiempo de caché en segundos.")
    args = parser.parse_args()
    run_batch(args.urls, workers=args.workers, ttl=args.ttl)


if __name__ == "__main__":
    main()