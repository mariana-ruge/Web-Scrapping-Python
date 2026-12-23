/**
 * Main Frontend Application Controller
 * Connects the UI form, preset chips, tabs, KPI cards, GraphQL client, and Flowchart.
 */

import { graphqlRequest, QUERIES } from './graphqlClient.js';
import { AgentFlowchart } from './flowchart.js';

const els = {
  form: document.getElementById('agentForm'),
  targetUrl: document.getElementById('targetUrl'),
  agentGoal: document.getElementById('agentGoal'),
  runBtn: document.getElementById('runBtn'),
  apiStatus: document.getElementById('apiStatus'),
  kpiSeo: document.getElementById('kpiSeo'),
  kpiHeadings: document.getElementById('kpiHeadings'),
  kpiLinks: document.getElementById('kpiLinks'),
  kpiLinksSub: document.getElementById('kpiLinksSub'),
  kpiWords: document.getElementById('kpiWords'),
  kpiReadTime: document.getElementById('kpiReadTime'),
  kpiLatency: document.getElementById('kpiLatency'),
  kpiMode: document.getElementById('kpiMode'),
  insightsContent: document.getElementById('insightsContent'),
  graphqlOutput: document.getElementById('graphqlOutput'),
  schemaOutput: document.getElementById('schemaOutput'),
  historyContent: document.getElementById('historyContent'),
  exportCsvBtn: document.getElementById('exportCsvBtn')
};

const flowchart = new AgentFlowchart({
  stageEl: document.getElementById('flowchartStage'),
  svgEl: document.getElementById('flowchartSvg'),
  inspectorTitleEl: document.getElementById('inspectorTitle'),
  inspectorDescEl: document.getElementById('inspectorDesc'),
  inspectorTimeEl: document.getElementById('inspectorTime'),
  badgeEl: document.getElementById('flowStateBadge')
});


let sessionRuns = [];

function exportSessionCsv() {
  if (!sessionRuns.length) return;
  const headers = [
    'timestamp', 'url', 'goal', 'strategy', 'mode',
    'seo_score', 'word_count', 'headings_count',
    'links_count', 'internal_links', 'external_links', 'duration_ms'
  ];
  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows = sessionRuns.map((r) => [
    r.startedAt,
    r.url,
    r.goal,
    r.goalReport?.strategy || 'FULL_ANALYSIS',
    r.mode,
    r.seoScore,
    r.scraped?.wordCount ?? 0,
    r.scraped?.headings?.length ?? 0,
    r.scraped?.links?.length ?? 0,
    r.internalLinks ?? 0,
    r.externalLinks ?? 0,
    r.totalDurationMs
  ].map(escapeCsv).join(','));

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'nexus_agent_results.csv';
  a.click();
  URL.revokeObjectURL(url);
}
function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderKPIs(run) {
  els.kpiSeo.textContent = `${run.seoScore}/100`;
  els.kpiHeadings.textContent = run.scraped.headings.length;
  els.kpiLinks.textContent = run.scraped.links.length;
  els.kpiLinksSub.textContent = `${run.internalLinks} internos · ${run.externalLinks} externos`;
  els.kpiWords.textContent = run.scraped.wordCount.toLocaleString();
  els.kpiReadTime.textContent = `~${run.scraped.readingTimeMin} min lectura`;
  els.kpiLatency.textContent = `${run.totalDurationMs}ms`;
  els.kpiMode.textContent = run.mode === 'live' ? 'Live Scraping' : 'Simulation Fallback';
}

function renderInsights(run) {
  const { scraped, goalReport } = run;

  const goalMatchesHtml = goalReport?.matches?.length
    ? goalReport.matches
        .map(
          (m) => `
          <li class="data-item">
            <div style="overflow:hidden; text-overflow:ellipsis;">
              <strong>${escapeHtml(m.label)}</strong>
              <div style="font-size:0.75rem; color:var(--text-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(m.detail)}</div>
            </div>
            <span class="tag-level">${escapeHtml(m.type)}</span>
          </li>`
        )
        .join('')
    : '<li class="data-item">No se encontraron coincidencias específicas para este objetivo.</li>';

  const headingsHtml = scraped.headings.length
    ? scraped.headings
        .map(
          (h) => `
          <li class="data-item">
            <span>${escapeHtml(h.text)}</span>
            <span class="tag-level">${escapeHtml(h.level)}</span>
          </li>`
        )
        .join('')
    : '<li class="data-item">No se encontraron encabezados H1-H3.</li>';

  const linksHtml = scraped.links.length
    ? scraped.links
        .slice(0, 15)
        .map(
          (l) => `
          <li class="data-item">
            <a href="${escapeHtml(l.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.text)}</a>
            <span class="tag-level">${l.isExternal ? 'EXT' : 'INT'}</span>
          </li>`
        )
        .join('')
    : '<li class="data-item">No se encontraron enlaces.</li>';

  const keywordsHtml = scraped.keywords.length
    ? scraped.keywords
        .map((k) => `<span class="keyword-pill">${escapeHtml(k.word)}<strong>${k.count}</strong></span>`)
        .join('')
    : '<span class="presets-label">Sin palabras clave relevantes.</span>';

  els.insightsContent.className = '';
  els.insightsContent.innerHTML = `
    <div class="sub-panel" style="margin-bottom: 16px; border-left: 3px solid var(--accent-coral);">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
        <h3 style="margin-bottom:0;">Resultado según tu Objetivo</h3>
        <span class="badge">Estrategia: ${escapeHtml(goalReport?.strategy || 'FULL_ANALYSIS')}</span>
      </div>
      <p style="font-weight:700; font-size:0.95rem; margin-bottom:10px;">${escapeHtml(goalReport?.headline || '')}</p>
      <ul class="data-list">${goalMatchesHtml}</ul>
    </div>

    <div class="sub-panel" style="margin-bottom: 16px;">
      <h3>Metadatos de la Página</h3>
      <p style="font-weight:700; font-size:1rem; margin-bottom:4px;">${escapeHtml(scraped.title)}</p>
      <p style="color:var(--text-secondary); font-size:0.86rem; margin-bottom:8px;">${escapeHtml(scraped.description)}</p>
      <span class="badge">HTTP ${scraped.statusCode}</span>
      <span class="badge">${escapeHtml(run.note)}</span>
    </div>

    <div class="insights-grid">
      <div class="sub-panel">
        <h3>Estructura de Encabezados (${scraped.headings.length})</h3>
        <ul class="data-list">${headingsHtml}</ul>
      </div>
      <div class="sub-panel">
        <h3>Enlaces Detectados (${scraped.links.length})</h3>
        <ul class="data-list">${linksHtml}</ul>
      </div>
    </div>

    <div class="sub-panel" style="margin-top: 16px;">
      <h3>Top Palabras Clave</h3>
      <div class="keywords-cloud">${keywordsHtml}</div>
    </div>
  `;
}

function renderHistory(history) {
  if (!history || history.length === 0) {
    els.historyContent.className = 'empty-state';
    els.historyContent.textContent = 'Aún no hay ejecuciones registradas en esta sesión.';
    return;
  }

  els.historyContent.className = '';
  els.historyContent.innerHTML = `
    <ul class="data-list">
      ${history
        .map(
          (item) => `
          <li class="data-item">
            <div>
              <strong>${escapeHtml(item.url)}</strong>
              <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(item.goal)}</div>
            </div>
            <div style="display:flex; gap:8px; align-items:center;">
              <span class="badge">SEO ${item.seoScore}</span>
              <span class="badge">${item.totalDurationMs}ms</span>
            </div>
          </li>`
        )
        .join('')}
    </ul>
  `;
}

function setupTabs() {
  const buttons = document.querySelectorAll('.tab-btn');
  const panels = document.querySelectorAll('.tab-panel');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      buttons.forEach((b) => b.classList.toggle('active', b === btn));
      panels.forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
    });
  });
}

function setupPresets() {
  document.querySelectorAll('.preset-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      els.targetUrl.value = chip.dataset.url;
      els.targetUrl.focus();
    });
  });
}

async function handleRunAgent(event) {
  event.preventDefault();
  const url = els.targetUrl.value.trim();
  const goal = els.agentGoal.value.trim();
  if (!url) return;

  els.runBtn.disabled = true;
  els.runBtn.innerHTML = 'Ejecutando Agente...';

  try {
    const data = await graphqlRequest(QUERIES.RUN_AGENT_MUTATION, { url, goal });
    const run = data.runAgent;

    sessionRuns.unshift(run);
    els.exportCsvBtn.disabled = false;
    await flowchart.animateExecution(run.steps);
    renderKPIs(run);
    renderInsights(run);

    els.graphqlOutput.textContent =
      `// GraphQL Mutation Sent:\n${QUERIES.RUN_AGENT_MUTATION.trim()}\n\n` +
      `// Variables:\n${JSON.stringify({ url, goal }, null, 2)}\n\n` +
      `// Typed GraphQL Response:\n${JSON.stringify({ data }, null, 2)}`;

    const historyData = await graphqlRequest('query { runHistory { id url goal startedAt totalDurationMs mode seoScore } }');
    renderHistory(historyData.runHistory);
  } catch (error) {
    els.graphqlOutput.textContent = `// GraphQL Error:\n${error.message}`;
  } finally {
    els.runBtn.disabled = false;
    els.runBtn.innerHTML = '<span>&#9654;</span> Ejecutar Agente';
  }
}

async function init() {
  setupTabs();
  setupPresets();
  els.form.addEventListener('submit', handleRunAgent);
  els.exportCsvBtn.addEventListener('click', exportSessionCsv);

  try {
    const data = await graphqlRequest(QUERIES.GET_INITIAL_STATE);
    flowchart.render(data.agentBlueprint);
    els.schemaOutput.textContent = data.schemaSDL;
    renderHistory(data.runHistory);
  } catch (error) {
    els.apiStatus.innerHTML = `<span style="color:#f05a42;">GraphQL Offline: ${escapeHtml(error.message)}</span>`;
  }
}

init();