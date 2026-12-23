"""
Nexus Web Scraping Support — Scrapy Spider
High-performance Scrapy spider for extracting structured page metadata,
headings, links, and images.

Usage:
    scrapy runspider python/scrapy_spider.py -a url=https://example.com -O python/output/scrapy_data.json
"""

from urllib.parse import urlparse
import scrapy


class NexusScrapySpider(scrapy.Spider):
    name = "nexus_scrapy_spider"
    custom_settings = {
        "ROBOTSTXT_OBEY": True,
        "DOWNLOAD_DELAY": 0.5,
        "LOG_LEVEL": "INFO",
        "USER_AGENT": "NexusScrapySpider/1.0 (+https://github.com/mariana-ruge/Web-Scrapping-Python)",
    }

    def __init__(self, url: str = "https://example.com", *args, **kwargs):
        super().__init__(*args, **kwargs)
        if not url.startswith(("http://", "https://")):
            url = f"https://{url}"
        self.start_urls = [url]

    def parse(self, response):
        base_host = urlparse(response.url).netloc

        headings = []
        for level in ("h1", "h2", "h3"):
            for text in response.css(f"{level}::text").getall():
                cleaned = text.strip()
                if cleaned:
                    headings.append({"level": level.upper(), "text": cleaned})

        links = []
        seen = set()
        for a in response.css("a[href]"):
            href = response.urljoin(a.attrib["href"].strip())
            if href in seen or href.startswith(("javascript:", "mailto:")):
                continue
            seen.add(href)
            label = " ".join(a.css("::text").getall()).strip() or href
            links.append(
                {
                    "text": label,
                    "href": href,
                    "is_external": urlparse(href).netloc != base_host,
                }
            )

        images = [
            {
                "src": response.urljoin(img.attrib.get("src", "")),
                "alt": img.attrib.get("alt", "").strip() or "Sin alt",
            }
            for img in response.css("img[src]")
        ]

        yield {
            "source": "scrapy",
            "url": response.url,
            "status_code": response.status,
            "title": (response.css("title::text").get() or base_host).strip(),
            "description": (
                response.css('meta[name="description"]::attr(content)').get()
                or response.css('meta[property="og:description"]::attr(content)').get()
                or ""
            ).strip(),
            "headings": headings,
            "links": links,
            "images": images,
        }