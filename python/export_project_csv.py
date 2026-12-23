"""
Nexus Project Results Collector & CSV Exporter
Collects execution results from the live Nexus GraphQL API (/graphql)
and/or local Python scraper outputs (BeautifulSoup4 & Scrapy),
and exports a consolidated CSV report ready for Excel / Pandas.

Usage:
    python python/export_project_csv.py
    python python/export_project_csv.py --urls https://example.com https://graphql.org
"""

import argparse
import csv
import json
from datetime import datetime, timezone
from pathlib import Path
from urllib import error, request

GRAPHQL_URL = "http://localhost:4000/graphql"
OUTPUT_DIR = Path(__file__).resolve().parent / "output"
CSV_PATH = OUTPUT_DIR / "project_results.csv"

CSV_FIELDS = [
    "timestamp",
    "source",
    "url",
    "goal",
    "strategy",
    "mode",
    "status_code",
    "title",
    "seo_score",
    "word_count",
    "headings_count",
    "links_count",
    "internal_links",
    "external_links",
    "images_count",
    "top_keyword",
    "duration_ms",
]


def graphql_call(query: str, variables: dict | None = None) -> dict | None:
    payload = json.dumps({"query": query, "variables": variables or {}}).encode("utf-8")
    req = request.Request(
        GRAPHQL_URL,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with request.urlopen(req, timeout=8) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            if body.get("errors"):
                return None
            return body.get("data")
    except (error.URLError, TimeoutError, ValueError):
        return None


def row_from_graphql_run(run: dict) -> dict:
    scraped = run.get("scraped") or {}
    goal_report = run.get("goalReport") or {}
    keywords = scraped.get("keywords") or []
    return {
        "timestamp": run.get("startedAt", datetime.now(timezone.utc).isoformat()),
        "source": "nexus-graphql-agent",
        "url": run.get("url", ""),
        "goal": run.get("goal", ""),
        "strategy": goal_report.get("strategy", "FULL_ANALYSIS"),
        "mode": run.get("mode", ""),
        "status_code": scraped.get("statusCode", 200),
        "title": scraped.get("title", ""),
        "seo_score": run.get("seoScore", ""),
        "word_count": scraped.get("wordCount", 0),
        "headings_count": len(scraped.get("headings") or []),
        "links_count": len(scraped.get("links") or []),
        "internal_links": run.get("internalLinks", 0),
        "external_links": run.get("externalLinks", 0),
        "images_count": len(scraped.get("images") or []),
        "top_keyword": keywords[0]["word"] if keywords else "",
        "duration_ms": run.get("totalDurationMs", ""),
    }


def row_from_local_json(file_path: Path) -> dict | None:
    if not file_path.exists():
        return None
    raw = json.loads(file_path.read_text(encoding="utf-8"))
    item = raw[0] if isinstance(raw, list) and raw else raw
    if not isinstance(item, dict):
        return None

    links = item.get("links") or []
    ext_links = sum(1 for l in links if l.get("is_external"))
    int_links = len(links) - ext_links
    keywords = item.get("keywords") or []

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "source": item.get("source", file_path.stem),
        "url": item.get("url", ""),
        "goal": "Python local scraping",
        "strategy": "PYTHON_PIPELINE",
        "mode": "live",
        "status_code": item.get("status_code", 200),
        "title": item.get("title", ""),
        "seo_score": "",
        "word_count": item.get("word_count", ""),
        "headings_count": len(item.get("headings") or []),
        "links_count": len(links),
        "internal_links": int_links,
        "external_links": ext_links,
        "images_count": len(item.get("images") or []),
        "top_keyword": keywords[0]["word"] if keywords else "",
        "duration_ms": "",
    }


def collect_and_export(urls: list[str], goal: str) -> Path:
    rows: list[dict] = []

    # 1. Trigger GraphQL runs if URLs were explicitly provided
    run_mutation = """
      mutation Run($url: String!, $goal: String) {
        runAgent(url: $url, goal: $goal) { id }
      }
    """
    for target_url in urls:
        res = graphql_call(run_mutation, {"url": target_url, "goal": goal})
        if res and res.get("runAgent"):
            rows.append(row_from_graphql_run(res["runAgent"]))

    # 2. Collect existing GraphQL runHistory from the running Nexus server
    if not rows:
        hist_data = graphql_call("query { runHistory { id } }")
        if hist_data and hist_data.get("runHistory"):
            for run in hist_data["runHistory"]:
                rows.append(row_from_graphql_run(run))
        elif hist_data is not None:
            # Server is online but no runs yet -> run default example
            res = graphql_call(run_mutation, {"url": "https://example.com", "goal": goal})
            if res and res.get("runAgent"):
                rows.append(row_from_graphql_run(res["runAgent"]))

    # 3. Also append local BeautifulSoup4 & Scrapy outputs if they exist
    for local_file in (OUTPUT_DIR / "bs4_data.json", OUTPUT_DIR / "scrapy_data.json"):
        local_row = row_from_local_json(local_file)
        if local_row:
            rows.append(local_row)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with CSV_PATH.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_FIELDS)
        writer.writeheader()
        writer.writerows(rows)

    print(f"[CSV Export] {len(rows)} registro(s) exportados en: {CSV_PATH}")
    return CSV_PATH


def main() -> None:
    parser = argparse.ArgumentParser(description="Recopila resultados del proyecto y genera un CSV.")
    parser.add_argument("--urls", nargs="*", default=[], help="URLs opcionales para ejecutar en el agente GraphQL.")
    parser.add_argument("--goal", default="Extraer estructura DOM, enlaces y métricas SEO", help="Objetivo del agente.")
    args = parser.parse_args()
    collect_and_export(args.urls, args.goal)


if __name__ == "__main__":
    main()