"""
Nexus Data Analysis Support — Python & Pandas
Analyzes JSON outputs produced by BeautifulSoup4 (bs4_scraper.py) or Scrapy (scrapy_spider.py),
computes SEO & link distribution metrics, and exports a clean analytical report.

Usage:
    python python/data_analysis.py python/output/bs4_data.json
    python python/data_analysis.py python/output/scrapy_data.json
"""

import json
import sys
from collections import Counter
from pathlib import Path

try:
    import pandas as pd
except ImportError:
    pd = None

OUTPUT_DIR = Path(__file__).resolve().parent / "output"


def load_scraped_json(file_path: Path) -> dict:
    raw = json.loads(file_path.read_text(encoding="utf-8"))
    # Scrapy exports a list of items; BeautifulSoup exports a single dict
    if isinstance(raw, list):
        if not raw:
            raise ValueError("El archivo JSON de Scrapy está vacío.")
        return raw[0]
    return raw


def analyze_dataset(data: dict) -> dict:
    headings = data.get("headings", [])
    links = data.get("links", [])
    images = data.get("images", [])
    keywords = data.get("keywords", [])

    heading_counts = dict(Counter(h.get("level", "H?") for h in headings))
    external_links = sum(1 for l in links if l.get("is_external"))
    internal_links = len(links) - external_links
    images_without_alt = sum(
        1 for img in images if not img.get("alt") or img.get("alt") == "Sin alt"
    )

    seo_score = 40
    if len(data.get("title", "")) >= 10:
        seo_score += 15
    if data.get("description"):
        seo_score += 15
    if heading_counts.get("H1", 0) >= 1:
        seo_score += 15
    if len(links) > 0:
        seo_score += 15

    report = {
        "source": data.get("source", "unknown"),
        "url": data.get("url", ""),
        "title": data.get("title", ""),
        "seo_score": min(100, seo_score),
        "metrics": {
            "total_headings": len(headings),
            "headings_by_level": heading_counts,
            "total_links": len(links),
            "internal_links": internal_links,
            "external_links": external_links,
            "external_link_ratio_pct": round((external_links / len(links)) * 100, 1) if links else 0.0,
            "total_images": len(images),
            "images_missing_alt": images_without_alt,
        },
        "top_keywords": keywords[:10],
    }

    if pd is not None and links:
        df_links = pd.DataFrame(links)
        report["pandas_summary"] = {
            "unique_urls": int(df_links["href"].nunique()),
            "external_count": int(df_links["is_external"].sum()),
            "internal_count": int((~df_links["is_external"]).sum()),
        }

    return report


def main() -> None:
    default_file = OUTPUT_DIR / "bs4_data.json"
    input_path = Path(sys.argv[1]) if len(sys.argv) > 1 else default_file

    if not input_path.exists():
        print(f"No se encontró el archivo: {input_path}")
        print("Ejecuta primero bs4_scraper.py o scrapy_spider.py para generar datos.")
        sys.exit(1)

    data = load_scraped_json(input_path)
    report = analyze_dataset(data)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    report_path = OUTPUT_DIR / "analysis_report.json"
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\n=== Nexus Python Data Analysis Report ===")
    print(f"Fuente:     {report['source']}")
    print(f"URL:        {report['url']}")
    print(f"SEO Score:  {report['seo_score']}/100")
    print(f"Encabezados:{report['metrics']['headings_by_level']}")
    print(
        f"Enlaces:    {report['metrics']['total_links']} "
        f"(Internos: {report['metrics']['internal_links']}, "
        f"Externos: {report['metrics']['external_links']} - {report['metrics']['external_link_ratio_pct']}%)"
    )
    print(f"Imágenes:   {report['metrics']['total_images']} (Sin alt: {report['metrics']['images_missing_alt']})")
    print(f"Reporte guardado en: {report_path}\n")


if __name__ == "__main__":
    main()