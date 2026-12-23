/**
 * Interactive Agent Flowchart Renderer (Flat 2D Technical Vector Style)
 * Renders nodes and crisp orthogonal SVG connectors from the GraphQL blueprint,
 * animates live step-by-step execution, and powers the Node Inspector.
 */

const NODE_WIDTH = 172;
const NODE_HEIGHT = 76;

export class AgentFlowchart {
  constructor({ stageEl, svgEl, inspectorTitleEl, inspectorDescEl, inspectorTimeEl, badgeEl }) {
    this.stageEl = stageEl;
    this.svgEl = svgEl;
    this.inspectorTitleEl = inspectorTitleEl;
    this.inspectorDescEl = inspectorDescEl;
    this.inspectorTimeEl = inspectorTimeEl;
    this.badgeEl = badgeEl;

    this.blueprint = null;
    this.nodeElements = new Map();
    this.activeEdgeElements = new Map();
    this.stepTelemetry = new Map();
    this.selectedNodeId = null;
  }

  render(blueprint) {
    this.blueprint = blueprint;
    this.nodeElements.clear();
    this.activeEdgeElements.clear();

    // Clear existing nodes (keep <svg>)
    this.stageEl.querySelectorAll('.flow-node').forEach((el) => el.remove());

    // Keep <defs> in SVG, remove previous paths/labels
    const defs = this.svgEl.querySelector('defs');
    this.svgEl.innerHTML = '';
    if (defs) this.svgEl.appendChild(defs);

    const nodeMap = new Map(blueprint.nodes.map((n) => [n.id, n]));

    // Draw crisp 2D orthogonal SVG edges with geometric port squares
    for (const edge of blueprint.edges) {
      const from = nodeMap.get(edge.from);
      const to = nodeMap.get(edge.to);
      if (!from || !to) continue;

      const x1 = from.x + NODE_WIDTH;
      const y1 = from.y + NODE_HEIGHT / 2;
      const x2 = to.x;
      const y2 = to.y + NODE_HEIGHT / 2;
      const midX = Math.round((x1 + x2) / 2);

      // Orthogonal 90-degree path
      const pathD = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;

      const basePath = this.#createSvgEl('path', {
        d: pathD,
        class: 'flow-edge-base'
      });

      const activePath = this.#createSvgEl('path', {
        d: pathD,
        class: 'flow-edge-active'
      });

      const startPort = this.#createSvgEl('rect', {
        x: x1 - 3,
        y: y1 - 3,
        width: 6,
        height: 6,
        class: 'flow-port'
      });

      const endPort = this.#createSvgEl('rect', {
        x: x2 - 3,
        y: y2 - 3,
        width: 6,
        height: 6,
        class: 'flow-port'
      });

      const labelText = this.#createSvgEl('text', {
        x: midX,
        y: Math.min(y1, y2) - 8,
        'text-anchor': 'middle',
        class: 'flow-edge-label'
      });
      labelText.textContent = edge.label;

      this.svgEl.appendChild(basePath);
      this.svgEl.appendChild(activePath);
      this.svgEl.appendChild(startPort);
      this.svgEl.appendChild(endPort);
      this.svgEl.appendChild(labelText);
      this.activeEdgeElements.set(edge.id, activePath);
    }

    // Draw HTML nodes
    for (const node of blueprint.nodes) {
      const el = document.createElement('div');
      el.className = 'flow-node';
      el.style.left = `${node.x}px`;
      el.style.top = `${node.y}px`;
      el.dataset.nodeId = node.id;
      el.innerHTML = `
        <div class="flow-node-top">
          <span class="flow-node-role">${node.role}</span>
          <span class="flow-node-status"></span>
        </div>
        <div class="flow-node-title">${node.label}</div>
        <div class="flow-node-meta" data-meta>Idle</div>
      `;

      el.addEventListener('click', () => this.selectNode(node.id));
      this.stageEl.appendChild(el);
      this.nodeElements.set(node.id, el);
    }

    if (blueprint.nodes.length > 0) {
      this.selectNode(blueprint.nodes[0].id);
    }
  }

  resetStates() {
    this.stepTelemetry.clear();
    this.badgeEl.textContent = 'RUNNING';
    for (const el of this.nodeElements.values()) {
      el.classList.remove('running', 'completed');
      el.querySelector('[data-meta]').textContent = 'Pending...';
    }
    for (const edgeEl of this.activeEdgeElements.values()) {
      edgeEl.classList.remove('visible');
    }
  }

  async animateExecution(steps) {
    this.resetStates();

    for (const step of steps) {
      const nodeEl = this.nodeElements.get(step.nodeId);
      if (!nodeEl) continue;

      for (const edge of this.blueprint.edges) {
        if (edge.to === step.nodeId) {
          this.activeEdgeElements.get(edge.id)?.classList.add('visible');
        }
      }

      nodeEl.classList.add('running');
      nodeEl.querySelector('[data-meta]').textContent = 'Processing...';
      this.selectNode(step.nodeId, step);

      await this.#delay(300);

      nodeEl.classList.remove('running');
      nodeEl.classList.add('completed');
      nodeEl.querySelector('[data-meta]').textContent = `Done · ${step.durationMs}ms`;
      this.stepTelemetry.set(step.nodeId, step);
      this.selectNode(step.nodeId, step);
    }

    this.badgeEl.textContent = 'COMPLETED';
  }

  selectNode(nodeId, overrideStep = null) {
    this.selectedNodeId = nodeId;
    for (const [id, el] of this.nodeElements.entries()) {
      el.classList.toggle('selected', id === nodeId);
    }

    const node = this.blueprint?.nodes.find((n) => n.id === nodeId);
    if (!node) return;

    const telemetry = overrideStep || this.stepTelemetry.get(nodeId);
    this.inspectorTitleEl.textContent = `${node.label} (${node.role})`;
    this.inspectorDescEl.textContent = telemetry ? telemetry.summary : node.description;
    this.inspectorTimeEl.textContent = telemetry
      ? `${telemetry.status.toUpperCase()} · ${telemetry.durationMs}ms`
      : 'Listo para ejecutar';
  }

  #createSvgEl(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  #delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}