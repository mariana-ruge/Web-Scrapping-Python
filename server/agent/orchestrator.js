/**
 * Multi-Step Autonomous Agent Orchestrator
 * Defines the visual flowchart blueprint (nodes & edges) and executes
 * the end-to-end scraping + GraphQL synthesis pipeline with per-step telemetry.
 */

import { scrapeWebpage } from './scraper.js';

export const AGENT_BLUEPRINT = {
  id: 'nexus-scraper-v1',
  name: 'Nexus GraphQL Web Scraping Agent',
  description: 'Autonomous 5-stage pipeline: URL validation, live DOM scraping, semantic analysis, and GraphQL synthesis.',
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
      description: 'Normalizes URL, validates protocol, and builds the DOM extraction plan.'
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
      description: 'Computes SEO score, reading time, link ratios, and top keyword density.'
    },
    {
      id: 'synthesizer',
      label: 'GraphQL Synthesizer',
      role: 'Output Engine',
      icon: 'database',
      x: 740,
      y: 130,
      description: 'Serializes insights and execution trace into strongly typed GraphQL payloads.'
    }
  ],
  edges: [
    { id: 'e1', from: 'input', to: 'planner', label: 'Mutation' },
    { id: 'e2', from: 'planner', to: 'scraper', label: 'Fetch Plan' },
    { id: 'e3', from: 'scraper', to: 'analyzer', label: 'Raw DOM' },
    { id: 'e4', from: 'scraper', to: 'synthesizer', label: 'Entities' },
    { id: 'e5', from: 'analyzer', to: 'synthesizer', label: 'Metrics' }
  ]
};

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

export async function runScrapingAgent({ url, goal = 'Extract structured insights and SEO telemetry' }) {
  const runId = `run_${Date.now().toString(36)}`;
  const startedAt = new Date().toISOString();
  const totalStart = performance.now();
  const steps = [];

  // Step 1: Input & Goal
  const s1Start = performance.now();
  const cleanGoal = goal.trim() || 'Extract structured insights and SEO telemetry';
  steps.push({
    nodeId: 'input',
    name: 'Trigger & Goal',
    status: 'completed',
    durationMs: Math.max(1, Math.round(performance.now() - s1Start)),
    summary: `Accepted target "${url}" with goal: "${cleanGoal}".`
  });

  // Step 2: Planner Agent
  const s2Start = performance.now();
  let normalizedUrl = url.trim();
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = `https://${normalizedUrl}`;
  }
  const parsed = new URL(normalizedUrl);
  const planTasks = ['DOM_METADATA', 'HEADINGS_TREE', 'HYPERLINK_GRAPH', 'KEYWORD_FREQUENCY'];
  steps.push({
    nodeId: 'planner',
    name: 'Planner Agent',
    status: 'completed',
    durationMs: Math.max(2, Math.round(performance.now() - s2Start)),
    summary: `Validated host "${parsed.hostname}". Scheduled ${planTasks.length} extraction tasks.`
  });

  // Step 3: Web Scraper
  const s3Start = performance.now();
  const scraped = await scrapeWebpage(normalizedUrl);
  steps.push({
    nodeId: 'scraper',
    name: 'Web Scraper',
    status: 'completed',
    durationMs: Math.max(5, Math.round(performance.now() - s3Start)),
    summary: `Fetched (${scraped.mode.toUpperCase()}) HTTP ${scraped.statusCode}: ${scraped.headings.length} headings, ${scraped.links.length} links, ${scraped.images.length} images.`
  });

  // Step 4: Semantic Analyzer
  const s4Start = performance.now();
  const seoScore = computeSeoScore(scraped);
  const internalLinks = scraped.links.filter((l) => !l.isExternal).length;
  const externalLinks = scraped.links.filter((l) => l.isExternal).length;
  const topKeyword = scraped.keywords[0]?.word || 'none';
  steps.push({
    nodeId: 'analyzer',
    name: 'Semantic Analyzer',
    status: 'completed',
    durationMs: Math.max(2, Math.round(performance.now() - s4Start)),
    summary: `SEO Score: ${seoScore}/100 · ${scraped.wordCount} words (~${scraped.readingTimeMin} min read) · Top keyword: "${topKeyword}".`
  });

  // Step 5: GraphQL Synthesizer
  const s5Start = performance.now();
  const totalDurationMs = Math.max(10, Math.round(performance.now() - totalStart));
  steps.push({
    nodeId: 'synthesizer',
    name: 'GraphQL Synthesizer',
    status: 'completed',
    durationMs: Math.max(1, Math.round(performance.now() - s5Start)),
    summary: `Packaged typed AgentRun payload in ${totalDurationMs}ms.`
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