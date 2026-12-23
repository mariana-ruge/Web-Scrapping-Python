"""
Nexus Web Scraping Support — BeautifulSoup4
Extracts metadata, headings, internal/external links, images, and keyword counts
from a target URL and exports structured JSON & CSV files for data analysis.

Usage:
    python python/bs4_scraper.py https://example.com
"""

import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup

OUTPUT_DIR = Path(__file__).resolve().parent / "output"
STOP_WORDS = {
    "the", "and", "for", "that", "this", "with", "from", "your", "have", "are",
    "para", "como", "pero", "esta", "este", "sobre", "entre", "desde", "todo",
}


def scrape_with_bs4(url: str) -> dict:
    if not url.startswith(("http://", "https://")):
        url = f"https://{url}"

    headers = {
        "User-Agent": "NexusPythonBS4Scraper/1.0 (+https://github.com/mariana-ruge/Web-Scrapping-Python)"
    }
    response = requests.get(url, headers=headers, timeout=10)
    response.raise_for_status()

    soup = BeautifulSoup(response.text, "html.parser")
    base_host = urlparse(url).netloc

    title = soup.title.get_text(strip=True) if soup.title else base_host
    meta_desc_tag = soup.find("meta", attrs={"name": "description"}) or soup.find(
        "meta", attrs={"property": "og:description"}
    )
    description = meta_desc_tag.get("content", "").strip() if meta_desc_tag else ""

    headings = [
        {"level": tag.name.upper(), "text": tag.get_text(" ", strip=True)}
        for tag in soup.find_all(["h1", "h2", "h3"])
        if tag.get_text(strip=True)
    ]

    links = []
    seen_links = set()
    for a in soup.find_all("a", href=True):
        href = urljoin(url, a["href"].strip())
        if href in seen_links or href.startswith(("javascript:", "mailto:")):
            continue
        seen_links.add(href)
        links.append(
            {
                "text": a.get_text(" ", strip=True) or href,
                "href": href,
                "is_external": urlparse(href).netloc != base_host,
            }
        )

    images = [
        {
            "src": urljoin(url, img["src"]),
            "alt": img.get("alt", "").strip() or "Sin alt",
        }
        for img in soup.find_all("img", src=True)
    ]

    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    plain_text = soup.get_text(" ", strip=True)
    words = [
        w
        for w in re.findall(r"[a-zA-ZáéíóúñüÁÉÍÓÚÑÜ]{4,}", plain_text.lower())
        if w not in STOP_WORDS
    ]
    top_keywords = [{"word": w, "count": c} for w, c in Counter(words).most_common(12)]

    return {
        "source": "beautifulsoup4",
        "url": url,
        "status_code": response.status_code,
        "title": title,
        "description": description,
        "word_count": len(plain_text.split()),
        "headings": headings,
        "links": links,
        "images": images,
        "keywords": top_keywords,
    }


def save_outputs(data: dict) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    json_path = OUTPUT_DIR / "bs4_data.json"
    csv_path = OUTPUT_DIR / "bs4_links.csv"

    json_path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")

    with csv_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["text", "href", "is_external"])
        writer.writeheader()
        writer.writerows(data["links"])

    print(f"[BS4] Scraping completado: {data['url']}")
    print(f"      -> JSON: {json_path}")
    print(f"      -> CSV:  {csv_path}")


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else "https://example.com"
    result = scrape_with_bs4(target)
    save_outputs(result)