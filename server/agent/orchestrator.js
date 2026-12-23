/**
 * Multi-Step Autonomous Agent Orchestrator
 * Defines the visual flowchart blueprint (nodes & edges) and executes
 * a goal-aware scraping + GraphQL synthesis pipeline with per-step telemetry.
 */

import { scrapeWebpage } from './scraper.js';

export const AGENT_BLUEPRINT = {
  id: 'nexus-scraper-v1',
  name: 'Nexus GraphQL Web Scraping Agent',
  description: 'Autonomous 5-stage pipeline: URL validation, goal-aware planning, live DOM scraping, semantic analysis, and GraphQL synthesis.',
  nodes: [
    {
      id: 'input',
      label: 'Trigger & Goal',
      role: 'Entry Point',
      icon: 'target',
      x: 60,
      y: 130,
      description: 'Receives target URL and extraction objective via GraphQL Mutation.'
    },
    {
      id: 'planner',
      label: 'Planner Agent',
      role: 'Strategy',
      icon: 'cpu',
      x: 280,
      y: 130,
      description: 'Interprets the user goal, selects an extraction strategy, and builds the DOM plan.'
    },
    {
      id: 'scraper',
      label: 'Web Scraper',
      role: 'Data Fetcher',
      icon: 'globe',
      x: 500,
      y: 55,
      description: 'Fetches HTML over HTTP, parses headings, links, images, and metadata.'
    },
    {
      id: 'analyzer',
      label: 'Semantic Analyzer',
      role: 'Intelligence',
      icon: 'sparkles',
      x: 500,
      y: 215,
      description: 'Filters and evaluates scraped data according to the active goal strategy.'
    },
    {
      id: 'synthesizer',
      label: 'GraphQL Synthesizer',
      role: 'Output Engine',
      icon: 'database',
      x: 740,
      y: 130,
      description: 'Serializes goal findings, insights, and execution trace into typed GraphQL payloads.'
    }
  ],
  edges: [
    { id: 'e1', from: 'input', to: 'planner', label: 'Mutation' },
    { id: 'e2', from: 'planner', to: 'scraper', label: 'Fetch Plan' },
    { id: 'e3', from: 'scraper', to: 'analyzer', label: 'Raw DOM' },
    { id: 'e4', from: 'scraper', to: 'synthesizer', label: 'Entities' },
    { id: 'e5', from: 'analyzer', to: 'synthesizer', label: 'Goal Report' }
  ]
};

const GOAL_STOP_WORDS = new Set([
  'extraer', 'buscar', 'analizar', 'obtener', 'ver', 'mostrar', 'encontrar', 'dame',
  'quiero', 'sobre', 'para', 'como', 'todos', 'todas', 'los', 'las', 'del', 'con',
  'una', 'uno', 'que', 'pagina', 'web', 'sitio', 'datos', 'informacion', 'agente',
  'extract', 'find', 'search', 'analyze', 'get', 'show', 'from', 'with', 'page', 'site'
]);

const runHistory = [];

function computeSeoScore(scraped) {
  let score = 40;
  if (scraped.title && scraped.title.length >= 10) score += 15;
  if (scraped.description && !scraped.description.startsWith('No meta')) score += 15;
  if (scraped.headings.some((h) => h.level === 'H1')) score += 15;
  if (scraped.links.length > 0) score += 10;
  if (scraped.wordCount >= 150) score += 5;
  return Math.min(100, score);
}

function planFromGoal(goal) {
  const lower = goal.toLowerCase();
  const focusTerms = lower
    .replace(/[^a-z0-9áéíóúñü\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !GOAL_STOP_WORDS.has(w));

  if (/\b(fecha|fechas|año|años|date|dates|year|years|cronologia|cronología)\b/.test(lower)) {
    return {
      strategy: 'DATE_EXTRACTION',
      tasks: ['FULL_TEXT_SCAN', 'DATE_REGEX_ENTITY', 'YEAR_CONTEXT_EXTRACTION'],
      focusTerms
    };
  }
  if (/\b(correo|correos|email|emails|contacto|telefono|teléfono|precio|precios|price|prices)\b/.test(lower)) {
    return {
      strategy: 'ENTITY_EXTRACTION',
      tasks: ['EMAIL_DETECTION', 'PRICE_DETECTION', 'PHONE_DETECTION'],
      focusTerms
    };
  }
  if (/\b(metadato|metadatos|metadata|meta|og|opengraph|head)\b/.test(lower) && !/\bseo\b/.test(lower)) {
    return {
      strategy: 'METADATA_EXTRACTION',
      tasks: ['ALL_META_TAGS', 'OPEN_GRAPH', 'DOCUMENT_HEAD'],
      focusTerms
    };
  }
  if (/\b(imagen|imagenes|imágenes|foto|fotos|image|images|media|img)\b/.test(lower)) {
    return {
      strategy: 'MEDIA_EXTRACTION',
      tasks: ['DOM_IMAGES', 'ALT_TEXT_AUDIT', 'ASSET_URLS'],
      focusTerms
    };
  }
  if (/\b(enlace|enlaces|link|links|url|urls|externo|externos|interno|internos)\b/.test(lower)) {
    return {
      strategy: 'LINK_DISCOVERY',
      tasks: ['HYPERLINK_GRAPH', 'INTERNAL_VS_EXTERNAL', 'ANCHOR_TEXTS'],
      focusTerms
    };
  }
  if (/\b(seo|meta|metadatos|titulo|título|encabezado|encabezados|h1|h2|audit)\b/.test(lower)) {
    return {
      strategy: 'SEO_AUDIT',
      tasks: ['META_TAGS', 'HEADINGS_HIERARCHY', 'SEO_SCORING'],
      focusTerms
    };
  }
  if (focusTerms.length > 0) {
    return {
      strategy: 'KEYWORD_SEARCH',
      tasks: ['TARGET_TERM_SCAN', 'HEADING_MATCHING', 'LINK_MATCHING'],
      focusTerms
    };
  }
  return {
    strategy: 'FULL_ANALYSIS',
    tasks: ['DOM_METADATA', 'HEADINGS_TREE', 'HYPERLINK_GRAPH', 'KEYWORD_FREQUENCY'],
    focusTerms: []
  };
}

function buildGoalReport(plan, scraped, seoScore) {
  const { strategy, focusTerms } = plan;

  if (strategy === 'DATE_EXTRACTION') {
    const text = scraped.plainText || '';
    const matches = [];
    const seen = new Set();
    const patterns = [
      { type: 'FECHA', re: /\b\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?:\s+de\s+\d{4})?\b/gi },
      { type: 'DATE', re: /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b/gi },
      { type: 'ISO_DATE', re: /\b\d{4}-\d{2}-\d{2}\b/g },
      { type: 'AÑO', re: /\b(?:19\d{2}|20\d{2})\b/g }
    ];

    for (const { type, re } of patterns) {
      let m;
      while ((m = re.exec(text)) !== null && matches.length < 15) {
        const val = m[0].trim();
        if (seen.has(val.toLowerCase())) continue;
        seen.add(val.toLowerCase());
        const start = Math.max(0, m.index - 45);
        const end = Math.min(text.length, m.index + val.length + 55);
        const context = '...' + text.slice(start, end).trim() + '...';
        matches.push({ type, label: val, detail: context });
      }
    }

    if (matches.length < 12 && scraped.plainText) {
      const sentences = scraped.plainText.split(/(?<=[.!?])\s+/);
      for (const sentence of sentences) {
        if (matches.length >= 12) break;
        if (sentence.length > 20 && focusTerms.some((t) => sentence.toLowerCase().includes(t))) {
          matches.push({ type: 'TEXTO', label: sentence.slice(0, 120), detail: 'Coincidencia en contenido de la página' });
        }
      }
    }
    return {
      strategy,
      focusTerms,
      headline: matches.length
        ? `Se detectaron ${matches.length} fechas y años relevantes dentro del contenido de la web.`
        : 'No se encontraron fechas o años explícitos en el texto visible de esta página.',
      matches
    };
  }

  if (strategy === 'ENTITY_EXTRACTION') {
    const text = scraped.plainText || '';
    const matches = [];
    const seen = new Set();
    const patterns = [
      { type: 'EMAIL', re: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g },
      { type: 'PRECIO', re: /(?:[$€£]|USD|EUR)\s?\d+(?:[.,]\d{2})?(?:\s?\/\s?\w+)?/gi }
    ];
    for (const { type, re } of patterns) {
      let m;
      while ((m = re.exec(text)) !== null && matches.length < 15) {
        const val = m[0].trim();
        if (seen.has(val.toLowerCase())) continue;
        seen.add(val.toLowerCase());
        matches.push({ type, label: val, detail: 'Entidad detectada en el texto de la página' });
      }
    }
    if (matches.length < 12 && scraped.plainText) {
      const sentences = scraped.plainText.split(/(?<=[.!?])\s+/);
      for (const sentence of sentences) {
        if (matches.length >= 12) break;
        if (sentence.length > 20 && focusTerms.some((t) => sentence.toLowerCase().includes(t))) {
          matches.push({ type: 'TEXTO', label: sentence.slice(0, 120), detail: 'Coincidencia en contenido de la página' });
        }
      }
    }
    return {
      strategy,
      focusTerms,
      headline: matches.length
        ? `Se extrajeron ${matches.length} entidades (correos/precios) del contenido.`
        : 'No se encontraron correos o precios visibles en esta página.',
      matches
    };
  }

  if (strategy === 'METADATA_EXTRACTION') {
    const metaTags = scraped.metaTags || [];
    const matches = [
      { type: 'TITLE', label: 'title', detail: scraped.title },
      { type: 'LANG', label: 'html[lang]', detail: scraped.language || 'unknown' },
      ...metaTags.map((m) => ({
        type: 'META',
        label: m.name,
        detail: m.content
      }))
    ];
    return {
      strategy,
      focusTerms,
      headline: `Se extrajeron ${metaTags.length} etiquetas <meta> (+ título e idioma) de la web.`,
      matches
    };
  }

  if (strategy === 'MEDIA_EXTRACTION') {
    const matches = scraped.images.slice(0, 12).map((img) => ({
      type: 'IMAGE',
      label: img.alt || 'Sin atributo alt',
      detail: img.src
    }));
    return {
      strategy,
      focusTerms,
      headline: `Se detectaron ${scraped.images.length} imágenes en la página objetivo.`,
      matches
    };
  }

  if (strategy === 'LINK_DISCOVERY') {
    const wantExternal = focusTerms.some((t) => t.startsWith('extern'));
    const wantInternal = focusTerms.some((t) => t.startsWith('intern'));
    const filtered = scraped.links.filter((l) => {
      if (wantExternal && !wantInternal) return l.isExternal;
      if (wantInternal && !wantExternal) return !l.isExternal;
      return true;
    });
    const matches = filtered.slice(0, 12).map((l) => ({
      type: l.isExternal ? 'EXTERNAL_LINK' : 'INTERNAL_LINK',
      label: l.text,
      detail: l.href
    }));
    const scopeLabel = wantExternal && !wantInternal ? 'externos' : wantInternal && !wantExternal ? 'internos' : 'totales';
    return {
      strategy,
      focusTerms,
      headline: `Se encontraron ${filtered.length} enlaces ${scopeLabel} relevantes para tu objetivo.`,
      matches
    };
  }

  if (strategy === 'SEO_AUDIT') {
    const checks = [
      {
        type: scraped.title.length >= 10 ? 'SEO_OK' : 'SEO_WARN',
        label: `Título (${scraped.title.length} caracteres)`,
        detail: scraped.title
      },
      {
        type: !scraped.description.startsWith('No meta') ? 'SEO_OK' : 'SEO_WARN',
        label: 'Meta Description',
        detail: scraped.description
      },
      {
        type: scraped.headings.some((h) => h.level === 'H1') ? 'SEO_OK' : 'SEO_WARN',
        label: 'Encabezado H1',
        detail: scraped.headings.find((h) => h.level === 'H1')?.text || 'No se encontró ningún H1.'
      }
    ];
    return {
      strategy,
      focusTerms,
      headline: `Auditoría SEO completada: puntuación ${seoScore}/100 con ${scraped.headings.length} encabezados.`,
      matches: checks
    };
  }

  if (strategy === 'KEYWORD_SEARCH') {
    const matches = [];
    for (const h of scraped.headings) {
      if (focusTerms.some((t) => h.text.toLowerCase().includes(t))) {
        matches.push({ type: h.level, label: h.text, detail: 'Coincidencia en encabezado' });
      }
    }
    for (const l of scraped.links) {
      if (focusTerms.some((t) => l.text.toLowerCase().includes(t) || l.href.toLowerCase().includes(t))) {
        matches.push({ type: 'LINK', label: l.text, detail: l.href });
      }
    }
    for (const k of scraped.keywords) {
      if (focusTerms.some((t) => k.word.includes(t) || t.includes(k.word))) {
        matches.push({ type: 'KEYWORD', label: k.word, detail: `${k.count} apariciones en el texto` });
      }
    }
    if (matches.length < 12 && scraped.plainText) {
      const sentences = scraped.plainText.split(/(?<=[.!?])\s+/);
      for (const sentence of sentences) {
        if (matches.length >= 12) break;
        if (sentence.length > 20 && focusTerms.some((t) => sentence.toLowerCase().includes(t))) {
          matches.push({ type: 'TEXTO', label: sentence.slice(0, 120), detail: 'Coincidencia en contenido de la página' });
        }
      }
    }
    return {
      strategy,
      focusTerms,
      headline: matches.length
        ? `Se encontraron ${matches.length} coincidencias para [${focusTerms.join(', ')}].`
        : `No hubo coincidencias exactas para [${focusTerms.join(', ')}] en esta página; se muestran métricas generales.`,
      matches: matches.slice(0, 12)
    };
  }

  return {
    strategy: 'FULL_ANALYSIS',
    focusTerms: [],
    headline: `Análisis completo de "${scraped.title}": ${scraped.wordCount} palabras, ${scraped.headings.length} encabezados y ${scraped.links.length} enlaces.`,
    matches: scraped.headings.slice(0, 6).map((h) => ({
      type: h.level,
      label: h.text,
      detail: 'Encabezado principal'
    }))
  };
}

export async function runScrapingAgent({ url, goal = 'Extraer estructura DOM, enlaces y métricas SEO' }) {
  const runId = `run_${Date.now().toString(36)}`;
  const startedAt = new Date().toISOString();
  const totalStart = performance.now();
  const steps = [];

  // Step 1: Input & Goal
  const s1Start = performance.now();
  const cleanGoal = (goal || '').trim() || 'Extraer estructura DOM, enlaces y métricas SEO';
  steps.push({
    nodeId: 'input',
    name: 'Trigger & Goal',
    status: 'completed',
    durationMs: Math.max(1, Math.round(performance.now() - s1Start)),
    summary: `Objetivo recibido: "${cleanGoal}" para ${url}.`
  });

  // Step 2: Planner Agent (Goal-aware)
  const s2Start = performance.now();
  let normalizedUrl = url.trim();
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = `https://${normalizedUrl}`;
  }
  const parsed = new URL(normalizedUrl);
  const plan = planFromGoal(cleanGoal);
  steps.push({
    nodeId: 'planner',
    name: 'Planner Agent',
    status: 'completed',
    durationMs: Math.max(2, Math.round(performance.now() - s2Start)),
    summary: `Estrategia: ${plan.strategy} en "${parsed.hostname}". Tareas: ${plan.tasks.join(', ')}.`
  });

  // Step 3: Web Scraper
  const s3Start = performance.now();
  const scraped = await scrapeWebpage(normalizedUrl);
  steps.push({
    nodeId: 'scraper',
    name: 'Web Scraper',
    status: 'completed',
    durationMs: Math.max(5, Math.round(performance.now() - s3Start)),
    summary: `Fetch (${scraped.mode.toUpperCase()}) HTTP ${scraped.statusCode}: ${scraped.headings.length} encabezados, ${scraped.links.length} enlaces, ${scraped.images.length} imágenes.`
  });

  // Step 4: Semantic Analyzer (Executes Goal Report)
  const s4Start = performance.now();
  const seoScore = computeSeoScore(scraped);
  const internalLinks = scraped.links.filter((l) => !l.isExternal).length;
  const externalLinks = scraped.links.filter((l) => l.isExternal).length;
  const goalReport = buildGoalReport(plan, scraped, seoScore);
  steps.push({
    nodeId: 'analyzer',
    name: 'Semantic Analyzer',
    status: 'completed',
    durationMs: Math.max(2, Math.round(performance.now() - s4Start)),
    summary: `${goalReport.headline}`
  });

  // Step 5: GraphQL Synthesizer
  const s5Start = performance.now();
  const totalDurationMs = Math.max(10, Math.round(performance.now() - totalStart));
  steps.push({
    nodeId: 'synthesizer',
    name: 'GraphQL Synthesizer',
    status: 'completed',
    durationMs: Math.max(1, Math.round(performance.now() - s5Start)),
    summary: `Respuesta GraphQL (${plan.strategy}) empaquetada en ${totalDurationMs}ms.`
  });

  const result = {
    id: runId,
    url: scraped.url,
    goal: cleanGoal,
    startedAt,
    totalDurationMs,
    mode: scraped.mode,
    note: scraped.note,
    seoScore,
    internalLinks,
    externalLinks,
    goalReport,
    scraped,
    steps
  };

  runHistory.unshift(result);
  if (runHistory.length > 15) runHistory.pop();

  return result;
}

export function getRunHistory() {
  return runHistory;
}