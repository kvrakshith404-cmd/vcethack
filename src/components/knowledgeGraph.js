import { KNOWLEDGE_GRAPH_DATA } from '../data/demoData.js';
import { escapeHtml, icon } from '../utils/helpers.js';
import { mountKnowledgeGraph3D } from './knowledgeGraph3D.js';

let active3DController = null;

export function destroyKnowledgeGraph3D() {
  if (active3DController) {
    active3DController.dispose();
    active3DController = null;
  }
}

const NODE_TYPE_META = {
  core: { label: 'Core Pillar', color: '#6366f1' },
  method: { label: 'Methodology', color: '#0ea5e9' },
  evidence: { label: 'Empirical Evidence', color: '#10b981' },
  gap: { label: 'Research Gap', color: '#f59e0b' },
  application: { label: 'Decision Output', color: '#8b5cf6' },
};

function mapBackendNodeType(rawType = '') {
  const lower = String(rawType).toLowerCase();
  if (lower.includes('method') || lower.includes('algorithm') || lower.includes('system')) return 'method';
  if (lower.includes('evidence') || lower.includes('metric') || lower.includes('finding') || lower.includes('data')) return 'evidence';
  if (lower.includes('gap') || lower.includes('risk') || lower.includes('limit')) return 'gap';
  if (lower.includes('app') || lower.includes('decision') || lower.includes('output') || lower.includes('conclusion') || lower.includes('final')) return 'application';
  return 'core';
}

export function resolveGraphDataset(state) {
  const live = state?.liveGraphData;
  if (live && Array.isArray(live.nodes) && live.nodes.length > 0) {
    const sorted = [...live.nodes].sort(
      (a, b) => (Number(a.step_order) || 0) - (Number(b.step_order) || 0)
    );
    const total = sorted.length;

    const mappedNodes = sorted.map((n, idx) => {
      const stepOrder = Number(n.step_order) || idx + 1;
      const t = total <= 1 ? 0.5 : idx / (total - 1);
      const rawX = typeof n.x === 'number' ? n.x : typeof n.position?.x === 'number' ? n.position.x : -4.6 + t * 9.2;
      const rawY = typeof n.y === 'number' ? n.y : typeof n.position?.y === 'number' ? n.position.y : -1.0 + t * 2.3;
      const rawZ = typeof n.z === 'number' ? n.z : typeof n.position?.z === 'number' ? n.position.z : Math.sin(t * Math.PI * 1.8) * 2.2;

      // Normalize legacy 0..100 positions if ever returned from older rows
      const isLegacyScale = Math.abs(rawX) > 15 || Math.abs(rawY) > 15;
      const x3 = isLegacyScale ? (rawX - 50) * 0.14 : rawX;
      const y3 = isLegacyScale ? (rawY - 50) * 0.08 : rawY;
      const z3 = isLegacyScale ? rawZ * 0.14 : rawZ;

      const type = mapBackendNodeType(n.category || n.node_type || n.type_label);
      const x2d = Math.round(90 + t * 640);
      const y2d = Math.round(350 - t * 180 + Math.sin(t * Math.PI * 2) * 58);

      return {
        id: n.id,
        stepOrder,
        label: n.label,
        type,
        typeLabel: n.type_label || n.node_type || NODE_TYPE_META[type].label,
        summary: n.summary || n.description || 'Extracted topic node.',
        pages: n.pages || n.source_reference || 'Document',
        position2d: { x: x2d, y: y2d },
        position3d: { x: x3, y: y3, z: z3 },
      };
    });

    const mappedEdges = (live.edges || []).map((e, idx) => ({
      id: e.id || `edge-${idx}`,
      source: e.source || e.source_node_id,
      target: e.target || e.target_node_id,
      label: e.label || e.relationship_type || 'leads to',
      isRoadmap: Boolean(e.is_roadmap || e.relation === 'roadmap'),
    }));

    return {
      isLive: true,
      nodes: mappedNodes,
      edges: mappedEdges,
    };
  }

  return {
    isLive: false,
    nodes: KNOWLEDGE_GRAPH_DATA.nodes.map((n, idx) => ({
      ...n,
      stepOrder: idx + 1,
    })),
    edges: KNOWLEDGE_GRAPH_DATA.edges.map((e, idx) => ({
      ...e,
      isRoadmap: idx < KNOWLEDGE_GRAPH_DATA.nodes.length - 1,
    })),
  };
}

function renderInspectorInner(selectedNode, nodes, edges) {
  const connectedEdges = edges.filter(
    (e) => e.source === selectedNode.id || e.target === selectedNode.id
  );

  return `
    <div class="kf-meta-line">
      <span>${escapeHtml(selectedNode.typeLabel)}</span>
      <span>·</span>
      <span class="font-mono">${escapeHtml(selectedNode.pages)}</span>
    </div>

    <h3 style="font-size: 17px; font-weight: 700;">${escapeHtml(selectedNode.label)}</h3>

    <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.55;">
      ${escapeHtml(selectedNode.summary)}
    </p>

    <hr class="kf-divider" style="margin: 4px 0;" />

    <div>
      <div style="font-size: 12px; font-weight: 600; color: var(--text-muted); margin-bottom: 8px;">
        Connected Concepts (${connectedEdges.length})
      </div>
      <div class="kf-stack" style="gap: 6px;">
        ${connectedEdges
          .map((edge) => {
            const otherId = edge.source === selectedNode.id ? edge.target : edge.source;
            const other = nodes.find((n) => n.id === otherId);
            if (!other) return '';
            const direction = edge.source === selectedNode.id ? '→' : '←';
            return `
              <button
                type="button"
                class="kf-surface-compact"
                style="text-align: left; padding: 8px 10px; display: flex; flex-direction: column; gap: 2px;"
                data-jump-node="${escapeHtml(other.id)}"
              >
                <span style="font-size: 11.5px; color: var(--text-muted);">${direction} ${escapeHtml(edge.label)}</span>
                <span style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${escapeHtml(other.label)}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    </div>

    <button
      type="button"
      class="kf-btn kf-btn-secondary kf-btn-sm"
      style="margin-top: auto;"
      data-save-knowledge="graph-node"
      data-node-id="${escapeHtml(selectedNode.id)}"
    >
      ${icon('bookmark', 14)}
      <span>Save Concept to Knowledge</span>
    </button>
  `;
}

function renderSvg2DGraph(nodes, edges, selectedId, activeFilter) {
  const filteredNodes = nodes.filter(
    (n) => activeFilter === 'all' || n.type === activeFilter
  );
  const visibleIds = new Set(filteredNodes.map((n) => n.id));
  const nodeById = new Map(filteredNodes.map((n) => [n.id, n]));

  const edgesSvg = edges
    .filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target))
    .map((e) => {
      const a = nodeById.get(e.source);
      const b = nodeById.get(e.target);
      const isLinked = e.source === selectedId || e.target === selectedId;
      const mx = (a.position2d.x + b.position2d.x) / 2;
      const my = (a.position2d.y + b.position2d.y) / 2 - 8;
      return `
        <g>
          <line
            x1="${a.position2d.x}"
            y1="${a.position2d.y}"
            x2="${b.position2d.x}"
            y2="${b.position2d.y}"
            stroke="${isLinked ? '#818cf8' : e.isRoadmap ? '#38bdf8' : 'var(--border-strong)'}"
            stroke-width="${isLinked || e.isRoadmap ? '2.4' : '1.4'}"
            stroke-opacity="${isLinked ? '0.95' : e.isRoadmap ? '0.85' : '0.55'}"
            marker-end="url(#kf-arrow)"
          />
          <text x="${mx}" y="${my}" text-anchor="middle" class="kf-svg-edge-label">
            ${escapeHtml(e.label)}
          </text>
        </g>
      `;
    })
    .join('');

  const nodesSvg = filteredNodes
    .map((node) => {
      const meta = NODE_TYPE_META[node.type] || NODE_TYPE_META.core;
      const isSelected = node.id === selectedId;
      const { x, y } = node.position2d;

      let shapeMarkup = '';
      if (node.type === 'gap') {
        shapeMarkup = `<polygon points="${x},${y - 22} ${x + 22},${y} ${x},${y + 22} ${x - 22},${y}" fill="${meta.color}" fill-opacity="0.22" stroke="${meta.color}" stroke-width="${isSelected ? 3 : 1.8}" />`;
      } else if (node.type === 'method') {
        shapeMarkup = `<rect x="${x - 20}" y="${y - 20}" width="40" height="40" rx="9" fill="${meta.color}" fill-opacity="0.2" stroke="${meta.color}" stroke-width="${isSelected ? 3 : 1.8}" />`;
      } else if (node.type === 'evidence') {
        const pts = Array.from({ length: 6 }, (_, i) => {
          const ang = (i / 6) * Math.PI * 2;
          return `${(x + Math.cos(ang) * 21).toFixed(1)},${(y + Math.sin(ang) * 21).toFixed(1)}`;
        }).join(' ');
        shapeMarkup = `<polygon points="${pts}" fill="${meta.color}" fill-opacity="0.2" stroke="${meta.color}" stroke-width="${isSelected ? 3 : 1.8}" />`;
      } else {
        shapeMarkup = `<circle cx="${x}" cy="${y}" r="21" fill="${meta.color}" fill-opacity="0.22" stroke="${meta.color}" stroke-width="${isSelected ? 3 : 1.8}" />`;
      }

      return `
        <g class="kf-svg-node" data-svg-node="${escapeHtml(node.id)}" tabindex="0" role="button" aria-label="${escapeHtml(node.label)}">
          ${isSelected ? `<circle cx="${x}" cy="${y}" r="29" fill="none" stroke="${meta.color}" stroke-width="1.5" stroke-dasharray="4 3" />` : ''}
          ${shapeMarkup}
          <text x="${x}" y="${y + 4}" text-anchor="middle" style="font-size: 10.5px; font-weight: 700;">#${node.stepOrder || ''}</text>
          <text x="${x}" y="${y + 37}" text-anchor="middle">${escapeHtml(node.label)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg class="kf-svg-graph" viewBox="0 0 820 520" role="img" aria-label="2D Interactive Knowledge Graph">
      <defs>
        <marker id="kf-arrow" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
        </marker>
      </defs>
      ${edgesSvg}
      ${nodesSvg}
    </svg>
  `;
}

export function renderKnowledgeGraphTab(state) {
  const isLiveUser = Boolean(
    state.authUser ||
      (state.quickExtractedDocs && state.quickExtractedDocs.length > 0) ||
      state.liveGraphData ||
      state.loadingFlags?.graph
  );
  const { isLive, nodes, edges } = resolveGraphDataset(state);
  const graphError = state.backendErrors?.graph;
  const isLoading = Boolean(state.loadingFlags?.graph);

  if (isLiveUser && !isLive) {
    return `
      <div class="kf-surface" style="display: flex; flex-direction: column; gap: 14px;">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
          <div>
            <h2 style="font-size: 16.5px; font-weight: 600;">Knowledge Graph Generator</h2>
            <p style="font-size: 13.5px; color: var(--text-secondary); margin-top: 4px;">
              Extract entities, concepts, and directed relationships from your uploaded documents.
            </p>
          </div>
          <button type="button" class="kf-btn kf-btn-primary kf-btn-sm" id="kf-run-live-graph" ${isLoading ? 'disabled' : ''}>
            ${icon('orbit', 14)}
            <span>${isLoading ? 'Building Graph...' : 'Generate Knowledge Graph'}</span>
          </button>
        </div>
        ${
          graphError
            ? `<div style="padding: 12px; border-radius: 8px; border: 1px solid var(--status-danger); color: var(--status-danger); font-size: 13.5px;">${escapeHtml(graphError)}</div>`
            : ''
        }
      </div>
    `;
  }

  const selectedId = nodes.some((n) => n.id === state.selectedGraphNodeId)
    ? state.selectedGraphNodeId
    : nodes[0].id;
  const selectedNode = nodes.find((n) => n.id === selectedId) || nodes[0];
  const activeFilter = state.graphTypeFilter || 'all';
  const mode = state.graphViewMode || '3d';

  return `
    <div class="kf-demo-banner">
      <div class="kf-demo-banner-left">
        ${icon('orbit', 15)}
        <span>${
          isLive
            ? '3D Topic Roadmap · Click any step below or any 3D node to inspect how the first topic connects through to the last.'
            : 'Interactive 3D Roadmap Preview · Upload a document (max 100 pages) to build a live 3D topic map.'
        }</span>
      </div>
      <div style="display: flex; align-items: center; gap: 10px;">
        ${
          isLiveUser
            ? `<button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-run-live-graph" ${isLoading ? 'disabled' : ''}>${isLoading ? 'Rebuilding...' : 'Rebuild Roadmap'}</button>`
            : ''
        }
        <span class="font-mono" style="font-size: 12px; color: var(--text-muted);">
          ${nodes.length} Topics · ${edges.length} Links
        </span>
      </div>
    </div>
    ${
      graphError
        ? `<div class="kf-surface-compact" style="margin-bottom: 12px; border-color: var(--status-danger); color: var(--status-danger); font-size: 13px;">${escapeHtml(graphError)}</div>`
        : ''
    }

    <div class="kf-surface-compact" style="margin-bottom: 14px; display: flex; align-items: center; gap: 6px; overflow-x: auto; flex-wrap: nowrap;">
      <span style="font-size: 11.5px; font-weight: 600; color: var(--text-muted); white-space: nowrap; margin-right: 4px;">Roadmap Path:</span>
      ${nodes
        .map((n, idx) => {
          const isActive = n.id === selectedNode.id;
          return `
            ${idx > 0 ? '<span style="color: #38bdf8; font-size: 12px; flex-shrink: 0;">→</span>' : ''}
            <button
              type="button"
              class="kf-btn ${isActive ? 'kf-btn-primary' : 'kf-btn-secondary'} kf-btn-sm"
              style="white-space: nowrap; flex-shrink: 0;"
              data-roadmap-step="${escapeHtml(n.id)}"
            >
              #${n.stepOrder || idx + 1} ${escapeHtml(n.label)}
            </button>
          `;
        })
        .join('')}
    </div>

    <div class="kf-graph-toolbar">
      <div class="kf-segmented" role="group" aria-label="Filter concepts by type">
        ${[
          { id: 'all', label: 'All Concepts' },
          { id: 'core', label: 'Core Pillars' },
          { id: 'method', label: 'Methods' },
          { id: 'evidence', label: 'Evidence' },
          { id: 'gap', label: 'Gaps' },
        ]
          .map(
            (f) => `
              <button type="button" class="kf-seg-btn ${activeFilter === f.id ? 'active' : ''}" data-graph-filter="${f.id}">
                ${escapeHtml(f.label)}
              </button>
            `
          )
          .join('')}
      </div>

      <div class="kf-segmented" role="group" aria-label="Graph rendering mode">
        <button type="button" class="kf-seg-btn ${mode === '3d' ? 'active' : ''}" data-graph-mode="3d">
          3D Spatial
        </button>
        <button type="button" class="kf-seg-btn ${mode === '2d' ? 'active' : ''}" data-graph-mode="2d">
          2D Concept Map
        </button>
      </div>
    </div>

    <div class="kf-graph-layout">
      <div>
        <div class="kf-graph-viewport ${mode === '2d' ? 'mode-2d' : ''}" id="kf-graph-viewport">
          ${
            mode === '3d'
              ? `
                <div class="kf-graph-3d-host" id="kf-graph-3d-host"></div>
                <div class="kf-graph-hud-top">
                  <div class="kf-graph-hud-badge">
                    Drag to orbit · Scroll to zoom · Click a 3D node to focus
                  </div>
                </div>

                <div class="kf-3d-dock-wrap">
                  <button type="button" class="kf-3d-dock-toggle" id="kf-toggle-3d-dock">
                    ${icon('chevron-down', 13)}
                    <span>Controls</span>
                  </button>
                  <div class="kf-3d-dock" id="kf-3d-dock">
                    <label class="kf-3d-dock-control">
                      <span>Layer Spread</span>
                      <input type="range" id="kf-3d-explode" min="0" max="1" step="0.05" value="0" />
                    </label>
                    <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                      <button type="button" class="kf-dock-btn" data-cam-preset="reset">Reset View</button>
                      <button type="button" class="kf-dock-btn" data-cam-preset="top">Top Atlas</button>
                      <button type="button" class="kf-dock-btn" data-cam-preset="focus">Focus Selected</button>
                      <button type="button" class="kf-dock-btn active" id="kf-3d-autorotate" aria-pressed="true">Auto-Orbit</button>
                    </div>
                  </div>
                </div>
              `
              : renderSvg2DGraph(nodes, edges, selectedNode.id, activeFilter)
          }
        </div>

        <div class="kf-legend-row">
          ${Object.entries(NODE_TYPE_META)
            .map(
              ([, meta]) => `
                <span class="kf-legend-item">
                  <span class="kf-swatch" style="background-color: ${meta.color};"></span>
                  <span>${escapeHtml(meta.label)}</span>
                </span>
              `
            )
            .join('')}
        </div>
      </div>

      <aside class="kf-graph-inspector" id="kf-graph-inspector" aria-label="Selected concept details">
        ${renderInspectorInner(selectedNode, nodes, edges)}
      </aside>
    </div>
  `;
}

function bindInspectorEvents(inspectorEl, state, actions) {
  inspectorEl.querySelectorAll('[data-jump-node]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-jump-node');
      actions.selectGraphNode(id, !active3DController);
      if (active3DController) {
        active3DController.selectNode(id);
        const { nodes, edges } = resolveGraphDataset(state);
        const selectedNode = nodes.find((n) => n.id === id) || nodes[0];
        inspectorEl.innerHTML = renderInspectorInner(selectedNode, nodes, edges);
        bindInspectorEvents(inspectorEl, state, actions);
      }
    });
  });

  inspectorEl.querySelectorAll('[data-save-knowledge]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nodeId = btn.getAttribute('data-node-id');
      actions.saveGraphNode(nodeId);
    });
  });
}

export function updateGraphInspectorDom(root, nodeId, state, actions) {
  const inspector = root.querySelector('#kf-graph-inspector');
  if (!inspector) return;
  const { nodes, edges } = resolveGraphDataset(state);
  const selectedNode = nodes.find((n) => n.id === nodeId) || nodes[0];
  inspector.innerHTML = renderInspectorInner(selectedNode, nodes, edges);
  bindInspectorEvents(inspector, state, actions);
}

export function bindKnowledgeGraphEvents(root, state, actions) {
  destroyKnowledgeGraph3D();

  const runGraphBtn = root.querySelector('#kf-run-live-graph');
  if (runGraphBtn) {
    runGraphBtn.addEventListener('click', () => actions.runLiveKnowledgeGraph());
  }

  root.querySelectorAll('[data-graph-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setGraphFilter(btn.getAttribute('data-graph-filter'));
    });
  });

  root.querySelectorAll('[data-graph-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setGraphMode(btn.getAttribute('data-graph-mode'));
    });
  });

  const inspector = root.querySelector('#kf-graph-inspector');
  if (inspector) bindInspectorEvents(inspector, state, actions);

  root.querySelectorAll('[data-roadmap-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-roadmap-step');
      if (!id) return;
      root.querySelectorAll('[data-roadmap-step]').forEach((b) => {
        const match = b.getAttribute('data-roadmap-step') === id;
        b.classList.toggle('kf-btn-primary', match);
        b.classList.toggle('kf-btn-secondary', !match);
      });
      if (active3DController) {
        actions.selectGraphNode(id, false);
        active3DController.selectNode(id);
        updateGraphInspectorDom(root, id, state, actions);
      } else {
        actions.selectGraphNode(id, true);
      }
    });
  });

  const { nodes, edges } = resolveGraphDataset(state);
  if (!nodes || nodes.length === 0) return;

  if (state.graphViewMode === '2d') {
    root.querySelectorAll('[data-svg-node]').forEach((el) => {
      const select = () => actions.selectGraphNode(el.getAttribute('data-svg-node'), true);
      el.addEventListener('click', select);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select();
        }
      });
    });
    return;
  }

  const host = root.querySelector('#kf-graph-3d-host');
  if (host) {
    active3DController = mountKnowledgeGraph3D({
      hostEl: host,
      nodes,
      edges,
      selectedNodeId: nodes.some((n) => n.id === state.selectedGraphNodeId)
        ? state.selectedGraphNodeId
        : nodes[0].id,
      activeFilter: state.graphTypeFilter || 'all',
      theme: state.theme,
      reducedMotion: state.preferences?.reducedMotion,
      onSelectNode: (nodeId) => {
        actions.selectGraphNode(nodeId, false);
        updateGraphInspectorDom(root, nodeId, state, actions);
      },
      onFallbackTo2D: () => {
        actions.setGraphMode('2d');
      },
    });

    const dockToggle = root.querySelector('#kf-toggle-3d-dock');
    const dock = root.querySelector('#kf-3d-dock');
    if (dockToggle && dock) {
      dockToggle.addEventListener('click', () => {
        const hidden = dock.classList.toggle('hidden');
        dockToggle.innerHTML = `${icon(hidden ? 'chevron-up' : 'chevron-down', 13)}<span>${hidden ? 'Show Controls' : 'Controls'}</span>`;
      });
    }

    const explodeSlider = root.querySelector('#kf-3d-explode');
    if (explodeSlider && active3DController) {
      explodeSlider.addEventListener('input', (e) => {
        active3DController.setExplode(e.target.value);
      });
    }

    root.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (active3DController) {
          active3DController.setCameraPreset(btn.getAttribute('data-cam-preset'));
        }
      });
    });

    const autoRotateBtn = root.querySelector('#kf-3d-autorotate');
    if (autoRotateBtn && active3DController) {
      if (active3DController.isSoftwareGl || state.preferences?.reducedMotion) {
        autoRotateBtn.classList.remove('active');
        autoRotateBtn.setAttribute('aria-pressed', 'false');
      }
      autoRotateBtn.addEventListener('click', () => {
        const next = !autoRotateBtn.classList.contains('active');
        autoRotateBtn.classList.toggle('active', next);
        autoRotateBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
        active3DController.setAutoRotate(next);
      });
    }
  }
}
