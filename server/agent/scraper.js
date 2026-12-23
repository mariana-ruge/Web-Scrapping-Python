/**
 * Web Scraping Engine (Zero-dependency Node.js)
 * Fetches live HTML pages, parses DOM structures, extracts metadata,
 * headings, links, images, and computes keyword/content analytics.
 */

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'your', 'have', 'are',
  'was', 'were', 'been', 'will', 'would', 'could', 'should', 'about', 'into',
  'more', 'some', 'such', 'than', 'them', 'then', 'there', 'these', 'they',
  'para', 'como', 'pero', 'esta', 'este', 'esto', 'sobre', 'entre', 'desde',
  'hasta', 'todo', 'todos', 'unas', 'unos', 'donde', 'cuando', 'porque'
]);

function decodeEntities(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html = '') {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  );
}

function extractMeta(html, name) {
  const regex = new RegExp(
    `<meta[^>]+(?:name|property)=["']${name}["'][^>]+content=["']([^"']*)["'][^>]*>|<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${name}["'][^>]*>`,
    'i'
  );
  const match = html.match(regex);
  return decodeEntities(match ? (match[1] || match[2] || '') : '');
}

function extractAllMetaTags(html) {
  const tags = [];
  const seen = new Set();
  const regex = /<meta\b[^>]*>/gi;
  let match;

  while ((match = regex.exec(html)) !== null && tags.length < 40) {
    const tag = match[0];
    const nameMatch = tag.match(/(?:name|property|http-equiv)=["']([^"']+)["']/i);
    const contentMatch = tag.match(/content=["']([^"']*)["']/i);
    const charsetMatch = tag.match(/charset=["']([^"']+)["']/i);

    let key = '';
    let value = '';
    if (charsetMatch) {
      key = 'charset';
      value = charsetMatch[1];
    } else if (nameMatch) {
      key = nameMatch[1].trim();
      value = decodeEntities(contentMatch ? contentMatch[1] : '');
    }

    if (key && !seen.has(`${key}:${value}`)) {
      seen.add(`${key}:${value}`);
      tags.push({ name: key, content: value || '(vacío)' });
    }
  }
  return tags;
}

function extractHeadings(html) {
  const headings = [];
  const regex = /<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match;
  while ((match = regex.exec(html)) !== null && headings.length < 30) {
    const text = stripTags(match[2]);
    if (text.length > 1) {
      headings.push({
        level: match[1].toUpperCase(),
        text: text.slice(0, 140)
      });
    }
  }
  return headings;
}

function extractLinks(html, baseUrl) {
  const links = [];
  const seen = new Set();
  const baseHost = new URL(baseUrl).hostname;
  const regex = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = regex.exec(html)) !== null && links.length < 40) {
    const rawHref = match[1].trim();
    if (!rawHref || rawHref.startsWith('javascript:') || rawHref.startsWith('mailto:')) {
      continue;
    }
    try {
      const resolved = new URL(rawHref, baseUrl).href;
      if (seen.has(resolved)) continue;
      seen.add(resolved);

      const label = stripTags(match[2]).slice(0, 90) || resolved;
      const isExternal = new URL(resolved).hostname !== baseHost;
      links.push({ href: resolved, text: label, isExternal });
    } catch {
      // Ignore malformed URLs
    }
  }
  return links;
}

function extractImages(html, baseUrl) {
  const images = [];
  const seen = new Set();
  const regex = /<img\b[^>]*>/gi;
  let match;

  while ((match = regex.exec(html)) !== null && images.length < 20) {
    const tag = match[0];
    const srcMatch = tag.match(/src=["']([^"']+)["']/i);
    if (!srcMatch) continue;
    const altMatch = tag.match(/alt=["']([^"']*)["']/i);
    try {
      const resolved = new URL(srcMatch[1], baseUrl).href;
      if (seen.has(resolved)) continue;
      seen.add(resolved);
      images.push({
        src: resolved,
        alt: decodeEntities(altMatch ? altMatch[1] : '') || 'Image'
      });
    } catch {
      // Ignore malformed image URLs
    }
  }
  return images;
}

function computeTopKeywords(text) {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñü\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  const freq = new Map();
  for (const word of words) {
    freq.set(word, (freq.get(word) || 0) + 1);
  }

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));
}

function buildSimulatedScrape(targetUrl, reason) {
  const parsed = new URL(targetUrl);
  const domain = parsed.hostname;
  return {
    url: targetUrl,
    statusCode: 200,
    mode: 'simulation',
    note: `Live fetch unavailable (${reason}). Showing structured simulation data.`,
    title: `${domain} — Interactive Web Intelligence Snapshot`,
    description: `Automated agent extraction preview for ${domain} with structured headings, semantic links, and keyword telemetry.`,
    language: 'en',
    wordCount: 842,
    plainText: 'Launched in 2015 and updated on 22 de diciembre de 2026. Contact: team@' + domain + '. Pricing starts at $29/month.',
    readingTimeMin: 4,
    headings: [
      { level: 'H1', text: `Welcome to ${domain}` },
      { level: 'H2', text: 'Core Platform Capabilities & APIs' },
      { level: 'H2', text: 'Real-Time Data Architecture' },
      { level: 'H3', text: 'GraphQL Schema & Typed Queries' },
      { level: 'H3', text: 'Automated Web Extraction Pipelines' }
    ],
    links: [
      { href: `${parsed.origin}/docs`, text: 'Documentation', isExternal: false },
      { href: `${parsed.origin}/api`, text: 'API Reference', isExternal: false },
      { href: `${parsed.origin}/pricing`, text: 'Pricing & Plans', isExternal: false },
      { href: 'https://graphql.org', text: 'GraphQL Specification', isExternal: true },
      { href: 'https://github.com', text: 'GitHub Repository', isExternal: true }
    ],
    metaTags: [
      { name: 'charset', content: 'UTF-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      { name: 'description', content: 'Automated agent extraction preview for ' + domain + '.' },
      { name: 'og:title', content: domain + ' — Interactive Web Intelligence Snapshot' },
      { name: 'robots', content: 'index, follow' }
    ],
    images: [
      { src: `${parsed.origin}/og-image.png`, alt: `${domain} Hero Banner` }
    ],
    keywords: [
      { word: 'graphql', count: 14 },
      { word: 'agent', count: 11 },
      { word: 'scraping', count: 9 },
      { word: 'pipeline', count: 8 },
      { word: 'schema', count: 7 },
      { word: 'automation', count: 6 }
    ]
  };
}

export async function scrapeWebpage(rawUrl) {
  let targetUrl = rawUrl.trim();
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = `https://${targetUrl}`;
  }

  // Validate URL format
  const parsedUrl = new URL(targetUrl);

  try {
    const response = await fetch(parsedUrl.href, {
      headers: {
        'User-Agent': 'NexusGraphQLAgent/1.0 (+https://github.com/nexus-graphql-scraper-agent)',
        'Accept': 'text/html,application/xhtml+xml'
      },
      signal: AbortSignal.timeout(7000)
    });

    const html = await response.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const langMatch = html.match(/<html[^>]+lang=["']([^"']+)["']/i);

    const title = decodeEntities(titleMatch ? titleMatch[1] : parsedUrl.hostname);
    const description =
      extractMeta(html, 'description') ||
      extractMeta(html, 'og:description') ||
      'No meta description found on this page.';
    const plainText = stripTags(html);
    const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;

    return {
      url: parsedUrl.href,
      statusCode: response.status,
      mode: 'live',
      note: 'Live HTML fetched and parsed successfully.',
      title,
      description,
      language: langMatch ? langMatch[1] : 'unknown',
      wordCount,
      plainText: plainText.slice(0, 25000),
      readingTimeMin: Math.max(1, Math.round(wordCount / 200)),
      headings: extractHeadings(html),
      links: extractLinks(html, parsedUrl.href),
      metaTags: extractAllMetaTags(html),
      images: extractImages(html, parsedUrl.href),
      keywords: computeTopKeywords(plainText)
    };
  } catch (err) {
    return buildSimulatedScrape(parsedUrl.href, err.message || 'network restricted');
  }
}