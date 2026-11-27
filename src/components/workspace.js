import {
  DECISION_REPORT_DATA,
  LEARNING_DEPTHS,
  LEARNING_JOURNEY_DATA,
  RESEARCH_INSIGHTS_DATA,
  SAMPLE_CORPUS,
  TOOL_CATEGORIES,
  TOPIC_SKIMMING_DATA,
} from '../data/demoData.js';
import { escapeHtml, icon } from '../utils/helpers.js';
import { bindKnowledgeGraphEvents, renderKnowledgeGraphTab } from './knowledgeGraph.js';

function getToolById(toolId) {
  for (const cat of TOOL_CATEGORIES) {
    const found = cat.tools.find((t) => t.id === toolId);
    if (found) return { ...found, category: cat.title };
  }
  return {
    id: 'brief-description',
    name: 'Brief Description',
    category: 'Summarization',
    description: 'Concise orientation to core scope and purpose.',
  };
}

function isLiveAnalysisSession(state) {
  return Boolean(
    state.authUser ||
      (state.quickExtractedDocs && state.quickExtractedDocs.length > 0) ||
      state.liveOverview ||
      state.liveSkimming ||
      state.liveJourney ||
      state.liveInsights ||
      state.liveDecision ||
      state.liveGraphData ||
      state.loadingFlags?.overview ||
      state.loadingFlags?.skimming ||
      state.loadingFlags?.graph ||
      state.loadingFlags?.journey ||
      state.loadingFlags?.insights ||
      state.loadingFlags?.decision
  );
}

function renderOverviewTab(state, session) {
  const depth = state.learningDepth || 'beginner';
  const depthInfo = LEARNING_DEPTHS.find((d) => d.id === depth) || LEARNING_DEPTHS[0];
  const tool = getToolById(state.selectedToolId);

  if (isLiveAnalysisSession(state)) {
    const live = state.liveOverview;
    const isLoading = Boolean(state.loadingFlags?.overview);
    const err = state.backendErrors?.overview;
    const quickCount = (state.quickExtractedDocs || []).length;
    const completedDocs = (state.documents || []).filter((d) => d.isBackend && d.processingStatus === 'completed');
    const sourceDocCount = state.authUser ? completedDocs.length : quickCount;

    return `
      <div class="kf-demo-banner">
        <div class="kf-demo-banner-left">
          ${icon('sparkles', 15)}
          <span>Live Synthesis · Grounded in ${sourceDocCount} source document${sourceDocCount === 1 ? '' : 's'} at ${escapeHtml(depthInfo.label)} depth.</span>
        </div>
        <button type="button" class="kf-btn kf-btn-primary kf-btn-sm" id="kf-run-live-overview" ${isLoading ? 'disabled' : ''}>
          ${icon('rotate-ccw', 13)}
          <span>${isLoading ? 'Synthesizing...' : live ? 'Refresh Synthesis' : 'Run RAG Synthesis'}</span>
        </button>
      </div>

      ${
        err
          ? `<div class="kf-surface" style="border-color: var(--status-danger); color: var(--status-danger); margin-bottom: 16px; font-size: 14px;">${escapeHtml(err)}</div>`
          : ''
      }

      ${
        !live && !isLoading
          ? `
            <div class="kf-surface">
              <h2 style="font-size: 16.5px; font-weight: 600; margin-bottom: 6px;">Ready for Grounded Analysis</h2>
              <p style="font-size: 13.5px; color: var(--text-secondary);">
                Click <strong>Run RAG Synthesis</strong> above to query your uploaded documents for this session.
              </p>
            </div>
          `
          : !live && isLoading
          ? `
            <div class="kf-surface">
              <h2 style="font-size: 16.5px; font-weight: 600; margin-bottom: 6px;">Analyzing your document...</h2>
              <p style="font-size: 13.5px; color: var(--text-secondary);">
                Extracting content and synthesizing your answer at ${escapeHtml(depthInfo.label)} depth.
              </p>
            </div>
          `
          : live
          ? `
            <div class="kf-surface" style="margin-bottom: 16px;">
              <div class="kf-meta-line" style="margin-bottom: 6px;">
                <span>${escapeHtml(tool.name)}</span>
                <span>·</span>
                <span>${escapeHtml(live.evidence_coverage || 'Source coverage')}</span>
              </div>
              <p style="font-size: 15px; color: var(--text-primary); line-height: 1.65; white-space: pre-wrap;">${escapeHtml(live.answer)}</p>
            </div>

            <div class="kf-grid-2" style="margin-bottom: 16px;">
              <div class="kf-surface">
                <h3 style="font-size: 15px; font-weight: 600; margin-bottom: 10px; color: var(--status-success);">Direct Source Evidence</h3>
                ${
                  (live.direct_evidence || []).length === 0
                    ? `<p style="font-size: 13.5px; color: var(--text-muted);">No direct facts listed.</p>`
                    : `<ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 8px; font-size: 13.5px; color: var(--text-secondary);">
                        ${live.direct_evidence.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
                      </ul>`
                }
              </div>

              <div class="kf-surface">
                <h3 style="font-size: 15px; font-weight: 600; margin-bottom: 10px; color: var(--accent-indigo);">AI Interpretations</h3>
                ${
                  (live.ai_interpretations || []).length === 0
                    ? `<p style="font-size: 13.5px; color: var(--text-muted);">No interpretive notes generated.</p>`
                    : `<ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 8px; font-size: 13.5px; color: var(--text-secondary);">
                        ${live.ai_interpretations.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
                      </ul>`
                }
              </div>
            </div>

            <div class="kf-surface">
              <h3 style="font-size: 15px; font-weight: 600; margin-bottom: 10px;">Retrieved Citations (${(live.sources || []).length})</h3>
              ${
                (live.sources || []).length === 0
                  ? `<p style="font-size: 13.5px; color: var(--text-muted);">No matching excerpts retrieved.</p>`
                  : `<div class="kf-stack" style="gap: 10px;">
                      ${live.sources
                        .map((src) => {
                          const docName = src.filename || src.document_name || 'Document';
                          const pageText = src.page_number
                            ? `Page ${src.page_number}`
                            : src.page_start
                              ? `pp. ${src.page_start}–${src.page_end}`
                              : 'Document';
                          return `
                            <div class="kf-surface-compact">
                              <div class="kf-meta-line" style="margin-bottom: 4px;">
                                <span style="font-weight: 600; color: var(--text-primary);">${escapeHtml(docName)}</span>
                                <span>·</span>
                                <span class="font-mono">${escapeHtml(pageText)}</span>
                              </div>
                              <p style="font-size: 13px; color: var(--text-secondary); line-height: 1.5;">${escapeHtml(src.excerpt || '')}</p>
                            </div>
                          `;
                        })
                        .join('')}
                    </div>`
              }
            </div>
          `
          : ''
      }
    `;
  }

  const content = SAMPLE_CORPUS.byDepth[depth] || SAMPLE_CORPUS.byDepth.beginner;
  const attachedNames = session?.attachments || [];
  const docCount = attachedNames.length > 0 ? attachedNames.length : SAMPLE_CORPUS.documentCount;

  return `
    <div class="kf-demo-banner">
      <div class="kf-demo-banner-left">
        ${icon('info', 15)}
        <span>Simulated Demo Workspace · Output adapts dynamically to your selected Learning Depth (${escapeHtml(depthInfo.label)}) and Tool (${escapeHtml(tool.name)}).</span>
      </div>
      ${
        attachedNames.length > 0
          ? `<span style="font-size: 12px; color: var(--text-muted);">Local files attached (${attachedNames.length}) — preview only, simulated corpus shown</span>`
          : ''
      }
    </div>

    <div class="kf-grid-4" style="margin-bottom: 18px;">
      <div class="kf-surface-compact">
        <div class="kf-kpi-label">Documents Referenced</div>
        <div class="kf-kpi-value tabular-nums">${docCount}</div>
      </div>
      <div class="kf-surface-compact">
        <div class="kf-kpi-label">Simulated Scope</div>
        <div class="kf-kpi-value tabular-nums">${SAMPLE_CORPUS.totalPages} pp</div>
      </div>
      <div class="kf-surface-compact">
        <div class="kf-kpi-label">Learning Depth</div>
        <div class="kf-kpi-value" style="font-size: 18px;">${escapeHtml(depthInfo.label)}</div>
      </div>
      <div class="kf-surface-compact">
        <div class="kf-kpi-label">Active Tool</div>
        <div class="kf-kpi-value" style="font-size: 16px; line-height: 1.35;">${escapeHtml(tool.name)}</div>
      </div>
    </div>

    <div class="kf-surface" style="margin-bottom: 16px;">
      <div class="kf-meta-line" style="margin-bottom: 6px;">
        <span>Simulated Corpus Overview</span>
        <span>·</span>
        <span>${escapeHtml(tool.category)}</span>
      </div>
      <h2 style="font-size: 18px; font-weight: 700; margin-bottom: 8px;">
        ${escapeHtml(SAMPLE_CORPUS.title)}
      </h2>
      <p style="font-size: 13.5px; color: var(--text-muted); margin-bottom: 12px;">
        Main Topic: <strong style="color: var(--text-primary); font-weight: 600;">${escapeHtml(SAMPLE_CORPUS.mainTopic)}</strong>
      </p>
      <p style="font-size: 15px; color: var(--text-secondary); line-height: 1.65;">
        ${escapeHtml(content.overviewSummary)}
      </p>
    </div>

    <div style="margin-bottom: 18px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
        <h3 style="font-size: 16px; font-weight: 600;">Key Concepts (${escapeHtml(depthInfo.label)} View)</h3>
        <button type="button" class="kf-btn kf-btn-ghost kf-btn-sm" data-switch-tab="graph">
          <span>Explore in Knowledge Graph</span>
          ${icon('arrow-right', 14)}
        </button>
      </div>
      <div class="kf-grid-2">
        ${content.keyConcepts
          .map(
            (concept) => `
              <div class="kf-surface-compact" style="display: flex; flex-direction: column; gap: 8px;">
                <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 10px;">
                  <h4 style="font-size: 14.5px; font-weight: 600;">${escapeHtml(concept.name)}</h4>
                  <button
                    type="button"
                    class="kf-history-action-btn"
                    title="Save concept"
                    aria-label="Save ${escapeHtml(concept.name)}"
                    data-save-concept="${escapeHtml(concept.name)}"
                    data-save-body="${escapeHtml(concept.definition)}"
                  >
                    ${icon('bookmark', 14)}
                  </button>
                </div>
                <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.5;">
                  ${escapeHtml(concept.definition)}
                </p>
                <p style="font-size: 12.5px; color: var(--text-muted);">
                  Example: ${escapeHtml(concept.example)}
                </p>
              </div>
            `
          )
          .join('')}
      </div>
    </div>

    <div class="kf-grid-2">
      <div class="kf-surface">
        <h3 style="font-size: 15.5px; font-weight: 600; margin-bottom: 12px;">Important Findings (Simulated)</h3>
        <ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 9px; color: var(--text-secondary); font-size: 14px;">
          ${content.importantFindings.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
        </ul>
      </div>

      <div class="kf-surface">
        <h3 style="font-size: 15.5px; font-weight: 600; margin-bottom: 12px;">Quick Actionable Insights</h3>
        <ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 9px; color: var(--text-secondary); font-size: 14px;">
          ${content.quickInsights.map((q) => `<li>${escapeHtml(q)}</li>`).join('')}
        </ul>
      </div>
    </div>
  `;
}

function renderTopicSkimmingTab(state) {
  const isLive = isLiveAnalysisSession(state);
  const filter = state.skimmingPriorityFilter || 'All';
  const expandedSet = new Set(state.expandedTopics || ['topic-1', 'topic-2', 'live-topic-0']);

  if (isLive) {
    const live = state.liveSkimming;
    const isLoading = Boolean(state.loadingFlags?.skimming);
    const err = state.backendErrors?.skimming;

    if (!live && isLoading) {
      return `
        <div class="kf-surface" style="display: flex; flex-direction: column; gap: 10px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            ${icon('sparkles', 16)}
            <h2 style="font-size: 16.5px; font-weight: 600;">Analyzing Document &amp; Highlighting Main Topics...</h2>
          </div>
          <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.55;">
            Summarizing pages, extracting high-priority topics, and building your 3D Knowledge Graph roadmap.
          </p>
        </div>
      `;
    }

    if (!live) {
      return `
        <div class="kf-surface" style="display: flex; flex-direction: column; gap: 14px;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
            <div>
              <h2 style="font-size: 16.5px; font-weight: 600;">Document Summary &amp; Topic Skimming</h2>
              <p style="font-size: 13.5px; color: var(--text-secondary); margin-top: 4px;">
                Analyze up to 100 pages to summarize key content and highlight main topics in reading order.
              </p>
            </div>
            <button type="button" class="kf-btn kf-btn-primary kf-btn-sm" id="kf-run-live-skimming" ${isLoading ? 'disabled' : ''}>
              ${icon('layers', 14)}
              <span>Analyze &amp; Highlight Topics</span>
            </button>
          </div>
          ${err ? `<div style="padding: 12px; border-radius: 8px; border: 1px solid var(--status-danger); color: var(--status-danger); font-size: 13.5px;">${escapeHtml(err)}</div>` : ''}
        </div>
      `;
    }

    const mappedTopics = (live.topics || []).map((t, idx) => {
      const rawPriority = String(t.priority || t.reading_priority || 'Medium');
      const normalizedPriority = ['High', 'Medium', 'Low'].includes(rawPriority)
        ? rawPriority
        : 'Medium';
      const pageRange =
        t.page_range || (t.page_start ? `${t.page_start}-${t.page_end}` : `${idx + 1}`);
      return {
        id: `live-topic-${idx}`,
        number: t.number || `Topic ${idx + 1}`,
        title: t.title || t.topic_name || `Topic ${idx + 1}`,
        description: t.description || '',
        pages: pageRange,
        priority: normalizedPriority,
        estimatedMinutes: Number(t.estimated_minutes ?? t.estimated_reading_time_minutes ?? 3),
        highlights: Array.isArray(t.highlights) ? t.highlights : [],
        subtopics: Array.isArray(t.subtopics)
          ? t.subtopics.map((s) => (typeof s === 'string' ? { title: s } : s))
          : [],
      };
    });
    const filtered = mappedTopics.filter((t) => (filter === 'All' ? true : t.priority === filter));
    const highlightsList = Array.isArray(live.main_topic_highlights) ? live.main_topic_highlights : [];

    return `
      <div class="kf-demo-banner">
        <div class="kf-demo-banner-left">
          ${icon('layers', 15)}
          <span>${escapeHtml(live.coverage_note || 'Document analyzed')} · ${mappedTopics.length} Main Topics</span>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <button type="button" class="kf-btn kf-btn-primary kf-btn-sm" data-switch-tab="graph">
            ${icon('orbit', 14)}
            <span>View 3D Knowledge Graph</span>
          </button>
          <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-run-live-skimming" ${isLoading ? 'disabled' : ''}>
            <span>${isLoading ? 'Refreshing...' : 'Re-analyze'}</span>
          </button>
        </div>
      </div>
      ${err ? `<div class="kf-surface-compact" style="margin-bottom: 12px; border-color: var(--status-danger); color: var(--status-danger); font-size: 13px;">${escapeHtml(err)}</div>` : ''}

      ${
        live.executive_summary || highlightsList.length
          ? `
            <div class="kf-surface" style="margin-bottom: 16px; display: flex; flex-direction: column; gap: 14px;">
              <div>
                <div class="kf-meta-line" style="margin-bottom: 6px;">
                  <span style="color: var(--accent-indigo); font-weight: 600;">Document Summary</span>
                  ${live.total_pages ? `<span>·</span><span class="font-mono">${live.total_pages} pages</span>` : ''}
                </div>
                ${
                  live.document_title
                    ? `<h2 style="font-size: 17.5px; font-weight: 700; margin-bottom: 8px;">${escapeHtml(live.document_title)}</h2>`
                    : ''
                }
                ${
                  live.executive_summary
                    ? `<p style="font-size: 14.5px; color: var(--text-primary); line-height: 1.65;">${escapeHtml(live.executive_summary)}</p>`
                    : ''
                }
              </div>

              ${
                highlightsList.length
                  ? `
                    <div>
                      <div style="font-size: 12.5px; font-weight: 600; color: var(--text-muted); margin-bottom: 8px;">
                        Highlighted Main Topics &amp; Key Takeaways
                      </div>
                      <div class="kf-grid-2" style="gap: 10px;">
                        ${highlightsList
                          .map(
                            (item, idx) => `
                              <div class="kf-surface-compact" style="display: flex; align-items: flex-start; gap: 9px; border-color: var(--accent-border);">
                                <span style="font-size: 12px; font-weight: 700; color: var(--accent-indigo); flex-shrink: 0; margin-top: 2px;">${idx + 1}.</span>
                                <span style="font-size: 13.5px; color: var(--text-primary); line-height: 1.5;">${escapeHtml(item)}</span>
                              </div>
                            `
                          )
                          .join('')}
                      </div>
                    </div>
                  `
                  : ''
              }
            </div>
          `
          : ''
      }

      <div class="kf-skim-toolbar">
        <div class="kf-segmented" role="group" aria-label="Filter topics by reading priority">
          ${['All', 'High', 'Medium', 'Low']
            .map(
              (p) => `
                <button type="button" class="kf-seg-btn ${filter === p ? 'active' : ''}" data-skim-filter="${p}">
                  ${p === 'All' ? 'All Priorities' : `${p} Priority`}
                </button>
              `
            )
            .join('')}
        </div>
      </div>

      <div class="kf-stack">
        ${filtered
          .map((topic) => {
            const isExpanded = expandedSet.has(topic.id);
            const priorityClass = `kf-priority-${topic.priority.toLowerCase()}`;
            return `
              <article class="kf-topic-item ${isExpanded ? 'expanded' : ''}">
                <button type="button" class="kf-topic-header" data-toggle-topic="${escapeHtml(topic.id)}" aria-expanded="${isExpanded ? 'true' : 'false'}">
                  <div style="display: flex; flex-direction: column; gap: 5px;">
                    <div class="kf-meta-line">
                      <span class="font-mono">${escapeHtml(topic.number)}</span>
                      <span>·</span>
                      <span class="font-mono">Pages ${escapeHtml(topic.pages)}</span>
                      <span>·</span>
                      <span class="${priorityClass}">${escapeHtml(topic.priority)} Priority</span>
                      <span>·</span>
                      <span class="tabular-nums">~${topic.estimatedMinutes} min</span>
                    </div>
                    <div class="kf-topic-title">${escapeHtml(topic.title)}</div>
                  </div>
                  <span style="color: var(--text-muted); margin-top: 4px; flex-shrink: 0;">${icon(isExpanded ? 'chevron-up' : 'chevron-down', 18)}</span>
                </button>
                <div class="kf-topic-body">
                  <p style="font-size: 14px; color: var(--text-secondary); padding-top: 12px; line-height: 1.6;">${escapeHtml(topic.description)}</p>
                  ${
                    topic.highlights.length
                      ? `
                        <div>
                          <div style="font-size: 12px; font-weight: 600; color: var(--accent-indigo); margin-bottom: 6px;">Topic Highlights</div>
                          <ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 5px; font-size: 13.5px; color: var(--text-primary);">
                            ${topic.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
                          </ul>
                        </div>
                      `
                      : ''
                  }
                  ${
                    topic.subtopics.length
                      ? `
                        <div>
                          <div style="font-size: 12px; font-weight: 600; color: var(--text-muted); margin-bottom: 6px;">Sections Covered</div>
                          <div class="kf-subtopic-list">${topic.subtopics.map((s) => `<div class="kf-subtopic-row"><span>${escapeHtml(s.title)}</span></div>`).join('')}</div>
                        </div>
                      `
                      : ''
                  }
                  <div style="display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px;">
                    <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" data-save-concept="${escapeHtml(topic.title)}" data-save-body="${escapeHtml(topic.description)}">
                      ${icon('bookmark', 14)}<span>Save Topic</span>
                    </button>
                  </div>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  const filteredTopics = TOPIC_SKIMMING_DATA.filter((t) =>
    filter === 'All' ? true : t.priority === filter
  );

  return `
    <div class="kf-demo-banner">
      <div class="kf-demo-banner-left">
        ${icon('layers', 15)}
        <span>Simulated Demo Data · Demonstrates organizing documents (up to 100 pages) into prioritized, skimmable topics.</span>
      </div>
      <span class="font-mono" style="font-size: 12px; color: var(--text-muted);">
        5 Major Topics · Demo Preview
      </span>
    </div>

    <div class="kf-skim-toolbar">
      <div class="kf-segmented" role="group" aria-label="Filter topics by reading priority">
        ${['All', 'High', 'Medium', 'Low']
          .map(
            (p) => `
              <button type="button" class="kf-seg-btn ${filter === p ? 'active' : ''}" data-skim-filter="${p}">
                ${p === 'All' ? 'All Priorities' : `${p} Priority`}
              </button>
            `
          )
          .join('')}
      </div>

      <div style="display: flex; align-items: center; gap: 8px;">
        <button type="button" class="kf-btn kf-btn-ghost kf-btn-sm" id="kf-expand-all-topics">Expand All</button>
        <button type="button" class="kf-btn kf-btn-ghost kf-btn-sm" id="kf-collapse-all-topics">Collapse All</button>
      </div>
    </div>

    <div class="kf-stack">
      ${filteredTopics
        .map((topic) => {
          const isExpanded = expandedSet.has(topic.id);
          const priorityClass = `kf-priority-${topic.priority.toLowerCase()}`;
          return `
            <article class="kf-topic-item ${isExpanded ? 'expanded' : ''}">
              <button
                type="button"
                class="kf-topic-header"
                data-toggle-topic="${escapeHtml(topic.id)}"
                aria-expanded="${isExpanded ? 'true' : 'false'}"
              >
                <div style="display: flex; flex-direction: column; gap: 5px;">
                  <div class="kf-meta-line">
                    <span class="font-mono">${escapeHtml(topic.number)}</span>
                    <span>·</span>
                    <span class="font-mono">Pages ${escapeHtml(topic.pages)}</span>
                    <span>·</span>
                    <span class="${priorityClass}">${escapeHtml(topic.priority)} Priority</span>
                    <span>·</span>
                    <span class="tabular-nums">~${topic.estimatedMinutes} min (demo)</span>
                  </div>
                  <div class="kf-topic-title">${escapeHtml(topic.title)}</div>
                </div>
                <span style="color: var(--text-muted); margin-top: 4px; flex-shrink: 0;">
                  ${icon(isExpanded ? 'chevron-up' : 'chevron-down', 18)}
                </span>
              </button>

              <div class="kf-topic-body">
                <p style="font-size: 14px; color: var(--text-secondary); padding-top: 12px; line-height: 1.6;">
                  ${escapeHtml(topic.description)}
                </p>

                <div class="kf-meta-line">
                  <span>Importance Index (Demo): <strong class="tabular-nums" style="color: var(--text-primary);">${topic.importanceScore}/100</strong></span>
                  <span>·</span>
                  <span>Key Terms: ${topic.keyTerms.map((k) => escapeHtml(k)).join(', ')}</span>
                </div>

                <div>
                  <div style="font-size: 12px; font-weight: 600; color: var(--text-muted); margin-bottom: 6px;">
                    Subtopics Breakdown
                  </div>
                  <div class="kf-subtopic-list">
                    ${topic.subtopics
                      .map(
                        (sub) => `
                          <div class="kf-subtopic-row">
                            <span>${escapeHtml(sub.title)}</span>
                            <span class="font-mono" style="font-size: 12px; color: var(--text-muted);">pp. ${escapeHtml(sub.pages)}</span>
                          </div>
                        `
                      )
                      .join('')}
                  </div>
                </div>

                <div style="display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px;">
                  <button
                    type="button"
                    class="kf-btn kf-btn-secondary kf-btn-sm"
                    data-save-topic="${escapeHtml(topic.id)}"
                  >
                    ${icon('bookmark', 14)}
                    <span>Save Topic</span>
                  </button>
                </div>
              </div>
            </article>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderLearningJourneyTab(state) {
  if (isLiveAnalysisSession(state)) {
    const live = state.liveJourney;
    const isLoading = Boolean(state.loadingFlags?.journey);
    const err = state.backendErrors?.journey;

    if (!live) {
      return `
        <div class="kf-surface" style="display: flex; flex-direction: column; gap: 14px;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
            <div>
              <h2 style="font-size: 16.5px; font-weight: 600;">Personalized Learning Journey</h2>
              <p style="font-size: 13.5px; color: var(--text-secondary); margin-top: 4px;">
                Build a progressive Beginner → Intermediate → Advanced roadmap with prerequisite tracking and exercises from your documents.
              </p>
            </div>
            <button type="button" class="kf-btn kf-btn-primary kf-btn-sm" id="kf-run-live-journey" ${isLoading ? 'disabled' : ''}>
              ${icon('compass', 14)}
              <span>${isLoading ? 'Building Roadmap...' : 'Generate Learning Journey'}</span>
            </button>
          </div>
          ${err ? `<div style="padding: 12px; border-radius: 8px; border: 1px solid var(--status-danger); color: var(--status-danger); font-size: 13.5px;">${escapeHtml(err)}</div>` : ''}
        </div>
      `;
    }

    return `
      <div class="kf-demo-banner">
        <div class="kf-demo-banner-left">
          ${icon('compass', 15)}
          <span>Live Learning Journey · ${escapeHtml((live.recommended_topic_order || []).join(' → '))}</span>
        </div>
        <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-run-live-journey" ${isLoading ? 'disabled' : ''}>
          <span>${isLoading ? 'Regenerating...' : 'Regenerate'}</span>
        </button>
      </div>
      ${err ? `<div class="kf-surface-compact" style="margin-bottom: 12px; border-color: var(--status-danger); color: var(--status-danger); font-size: 13px;">${escapeHtml(err)}</div>` : ''}

      <div class="kf-journey-list">
        ${(live.stages || [])
          .map(
            (stage, idx) => `
              <article class="kf-journey-step">
                <div style="display: flex; align-items: flex-start; gap: 14px;">
                  <div class="kf-step-index">${idx + 1}</div>
                  <div style="display: flex; flex-direction: column; gap: 6px;">
                    <div class="kf-meta-line">
                      <span>${escapeHtml(stage.level)}</span>
                      <span>·</span>
                      <span>Dependency: ${escapeHtml(stage.dependency_source === 'source_supported' ? 'Explicit in Source' : 'AI-Inferred Order')}</span>
                    </div>
                    <h3 style="font-size: 16px; font-weight: 600;">${escapeHtml(stage.stage_title)}</h3>
                    <div style="font-size: 13px; color: var(--text-muted);">
                      Prerequisites: ${escapeHtml((stage.prerequisite_concepts || []).join(', ') || 'None')}
                    </div>
                    <ul style="margin: 0; padding-left: 18px; font-size: 13.5px; color: var(--text-secondary);">
                      ${(stage.learning_objectives || []).map((obj) => `<li>${escapeHtml(obj)}</li>`).join('')}
                    </ul>
                    <p style="font-size: 13px; color: var(--text-muted);">
                      Exercise: <strong style="color: var(--text-primary); font-weight: 500;">${escapeHtml(stage.suggested_exercise)}</strong>
                    </p>
                  </div>
                </div>
                <div style="flex-shrink: 0;">
                  <button type="button" class="kf-btn kf-btn-ghost kf-btn-sm" data-save-concept="${escapeHtml(stage.stage_title)}" data-save-body="${escapeHtml((stage.learning_objectives || []).join(' '))}">
                    ${icon('bookmark', 14)}<span>Save</span>
                  </button>
                </div>
              </article>
            `
          )
          .join('')}
      </div>
    `;
  }

  const completed = new Set(state.completedJourneySteps || []);
  const doneCount = LEARNING_JOURNEY_DATA.filter((s) => completed.has(s.id)).length;

  return `
    <div class="kf-demo-banner">
      <div class="kf-demo-banner-left">
        ${icon('compass', 15)}
        <span>Guided Prerequisite Pathway · Follow stages in order to internalize concepts with lower cognitive friction.</span>
      </div>
      <span class="font-mono" style="font-size: 12px; color: var(--text-muted);">
        ${doneCount} / ${LEARNING_JOURNEY_DATA.length} Completed
      </span>
    </div>

    <div class="kf-journey-list">
      ${LEARNING_JOURNEY_DATA.map((step, idx) => {
        const isDone = completed.has(step.id);
        return `
          <article class="kf-journey-step ${isDone ? 'completed' : ''}">
            <div style="display: flex; align-items: flex-start; gap: 14px;">
              <div class="kf-step-index">
                ${isDone ? icon('check', 15) : idx + 1}
              </div>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                <div class="kf-meta-line">
                  <span>${escapeHtml(step.stage)}</span>
                  <span>·</span>
                  <span>Est. ${escapeHtml(step.duration)}</span>
                  <span>·</span>
                  <span>Prerequisites: ${escapeHtml(step.prerequisites.join(', '))}</span>
                </div>
                <h3 style="font-size: 16px; font-weight: 600;">${escapeHtml(step.title)}</h3>
                <p style="font-size: 14px; color: var(--text-secondary); line-height: 1.55;">
                  ${escapeHtml(step.description)}
                </p>
                <p style="font-size: 13px; color: var(--text-muted);">
                  Key Takeaway: <strong style="color: var(--text-primary); font-weight: 500;">${escapeHtml(step.keyTakeaway)}</strong>
                </p>
              </div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 8px; flex-shrink: 0;">
              <button
                type="button"
                class="kf-btn ${isDone ? 'kf-btn-secondary' : 'kf-btn-primary'} kf-btn-sm"
                data-toggle-journey="${escapeHtml(step.id)}"
              >
                ${icon(isDone ? 'check-circle' : 'check', 14)}
                <span>${isDone ? 'Mastered' : 'Mark Complete'}</span>
              </button>
              <button
                type="button"
                class="kf-btn kf-btn-ghost kf-btn-sm"
                data-save-journey="${escapeHtml(step.id)}"
              >
                ${icon('bookmark', 14)}
                <span>Save Note</span>
              </button>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function renderResearchInsightsTab(state) {
  if (isLiveAnalysisSession(state)) {
    const live = state.liveInsights;
    const activeMode = state.liveInsightsMode || 'comparison';
    const isLoading = Boolean(state.loadingFlags?.insights);
    const err = state.backendErrors?.insights;

    return `
      <div class="kf-demo-banner">
        <div class="kf-demo-banner-left">
          ${icon('git-compare', 15)}
          <span>Live Research Intelligence · Cross-document synthesis grounded strictly in uploaded sources.</span>
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          ${[
            { id: 'comparison', label: 'Comparison' },
            { id: 'gaps', label: 'Research Gaps' },
            { id: 'contradictions', label: 'Contradictions' },
            { id: 'evidence', label: 'Evidence Analysis' },
          ]
            .map(
              (m) => `
                <button type="button" class="kf-btn ${activeMode === m.id && live ? 'kf-btn-primary' : 'kf-btn-secondary'} kf-btn-sm" data-run-research-mode="${m.id}" ${isLoading ? 'disabled' : ''}>
                  ${escapeHtml(m.label)}
                </button>
              `
            )
            .join('')}
        </div>
      </div>

      ${err ? `<div class="kf-surface-compact" style="margin-bottom: 14px; border-color: var(--status-danger); color: var(--status-danger); font-size: 13.5px;">${escapeHtml(err)}</div>` : ''}

      ${
        isLoading
          ? `<div class="kf-surface"><p style="font-size: 14px; color: var(--text-secondary);">Running research analysis across your documents...</p></div>`
          : !live
          ? `<div class="kf-surface"><p style="font-size: 14px; color: var(--text-secondary);">Select an analysis mode above (<strong>Comparison</strong>, <strong>Research Gaps</strong>, <strong>Contradictions</strong>, or <strong>Evidence Analysis</strong>) to synthesize your uploaded documents.</p></div>`
          : `
            <div class="kf-surface" style="margin-bottom: 16px;">
              <h3 style="font-size: 15.5px; font-weight: 600; margin-bottom: 6px;">Synthesis Summary</h3>
              <p style="font-size: 14px; color: var(--text-secondary); line-height: 1.6;">${escapeHtml(live.summary)}</p>
            </div>
            <div class="kf-grid-2" style="margin-bottom: 16px;">
              ${(live.items || [])
                .map(
                  (item) => `
                    <article class="kf-surface" style="display: flex; flex-direction: column; gap: 10px;">
                      <div class="kf-meta-line">
                        <span style="color: var(--accent-indigo); font-weight: 600;">${escapeHtml(item.category)}</span>
                        <span>·</span>
                        <span>${escapeHtml(item.certainty_note)}</span>
                      </div>
                      <h3 style="font-size: 15.5px; font-weight: 600;">${escapeHtml(item.title)}</h3>
                      <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.6; flex: 1 1 auto;">${escapeHtml(item.summary)}</p>
                      <div style="font-size: 12px; color: var(--text-muted);">${escapeHtml((item.source_citations || []).join(' · '))}</div>
                      <div style="display: flex; justify-content: flex-end;">
                        <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" data-save-concept="${escapeHtml(item.title)}" data-save-body="${escapeHtml(item.summary)}">
                          ${icon('bookmark', 14)}<span>Save Insight</span>
                        </button>
                      </div>
                    </article>
                  `
                )
                .join('')}
            </div>
            ${
              (live.limitations_and_uncertainty || []).length
                ? `<div class="kf-surface">
                    <h3 style="font-size: 15px; font-weight: 600; margin-bottom: 8px;">Limitations &amp; Uncertainty</h3>
                    <ul style="margin: 0; padding-left: 18px; font-size: 13.5px; color: var(--text-secondary); display: flex; flex-direction: column; gap: 6px;">
                      ${live.limitations_and_uncertainty.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}
                    </ul>
                  </div>`
                : ''
            }
          `
      }
    `;
  }

  const filter = state.insightsCategoryFilter || 'All';
  const categories = ['All', 'Key Findings', 'Agreements', 'Contradictions', 'Methodologies', 'Research Gaps', 'Limitations'];
  const items = RESEARCH_INSIGHTS_DATA.filter((i) =>
    filter === 'All' ? true : i.category === filter
  );

  return `
    <div class="kf-demo-banner">
      <div class="kf-demo-banner-left">
        ${icon('git-compare', 15)}
        <span>Simulated Research Intelligence · Demonstrates cross-paper agreements, contradictions, methodologies, and research gaps.</span>
      </div>
    </div>

    <div class="kf-skim-toolbar">
      <div class="kf-segmented" style="flex-wrap: wrap;" role="group" aria-label="Filter research insights">
        ${categories
          .map(
            (c) => `
              <button type="button" class="kf-seg-btn ${filter === c ? 'active' : ''}" data-insight-filter="${escapeHtml(c)}">
                ${escapeHtml(c)}
              </button>
            `
          )
          .join('')}
      </div>
    </div>

    <div class="kf-grid-2">
      ${items
        .map(
          (item) => `
            <article class="kf-surface" style="display: flex; flex-direction: column; gap: 10px;">
              <div class="kf-meta-line">
                <span style="color: var(--accent-indigo); font-weight: 600;">${escapeHtml(item.category)}</span>
                <span>·</span>
                <span class="font-mono">${escapeHtml(item.reference)}</span>
                <span>·</span>
                <span>${escapeHtml(item.confidence)}</span>
              </div>
              <h3 style="font-size: 15.5px; font-weight: 600;">${escapeHtml(item.title)}</h3>
              <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.6; flex: 1 1 auto;">
                ${escapeHtml(item.content)}
              </p>
              <div style="display: flex; justify-content: flex-end;">
                <button
                  type="button"
                  class="kf-btn kf-btn-secondary kf-btn-sm"
                  data-save-insight="${escapeHtml(item.id)}"
                >
                  ${icon('bookmark', 14)}
                  <span>Save Insight</span>
                </button>
              </div>
            </article>
          `
        )
        .join('')}
    </div>
  `;
}

function renderDecisionReportTab(state) {
  if (isLiveAnalysisSession(state)) {
    const live = state.liveDecision;
    const isLoading = Boolean(state.loadingFlags?.decision);
    const err = state.backendErrors?.decision;

    if (!live) {
      return `
        <div class="kf-surface" style="display: flex; flex-direction: column; gap: 14px;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
            <div>
              <h2 style="font-size: 16.5px; font-weight: 600;">Evidence-Based Decision Report</h2>
              <p style="font-size: 13.5px; color: var(--text-secondary); margin-top: 4px;">
                Synthesize options, advantages, risks, citations, limitations, and concrete next steps for your active question.
              </p>
            </div>
            <button type="button" class="kf-btn kf-btn-primary kf-btn-sm" id="kf-run-live-decision" ${isLoading ? 'disabled' : ''}>
              ${icon('scale', 14)}
              <span>${isLoading ? 'Generating Report...' : 'Generate Decision Report'}</span>
            </button>
          </div>
          ${err ? `<div style="padding: 12px; border-radius: 8px; border: 1px solid var(--status-danger); color: var(--status-danger); font-size: 13.5px;">${escapeHtml(err)}</div>` : ''}
        </div>
      `;
    }

    return `
      <div class="kf-demo-banner">
        <div class="kf-demo-banner-left">
          ${icon('scale', 15)}
          <span>${escapeHtml(live.disclaimer)}</span>
        </div>
        <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-run-live-decision" ${isLoading ? 'disabled' : ''}>
          <span>${isLoading ? 'Regenerating...' : 'Refresh Report'}</span>
        </button>
      </div>
      ${err ? `<div class="kf-surface-compact" style="margin-bottom: 12px; border-color: var(--status-danger); color: var(--status-danger); font-size: 13px;">${escapeHtml(err)}</div>` : ''}

      <div class="kf-surface" style="margin-bottom: 16px;">
        <div class="kf-meta-line" style="margin-bottom: 6px;">
          <span>Problem Statement</span>
          <span>·</span>
          <span>${escapeHtml(live.evidence_coverage)}</span>
        </div>
        <p style="font-size: 15.5px; font-weight: 500; color: var(--text-primary); line-height: 1.55;">${escapeHtml(live.problem_statement)}</p>
      </div>

      <div class="kf-surface" style="margin-bottom: 16px;">
        <h3 style="font-size: 15px; font-weight: 600; margin-bottom: 8px; color: var(--status-success);">Relevant Source Evidence</h3>
        <ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 13.5px; color: var(--text-secondary);">
          ${(live.relevant_evidence || []).map((e) => `<li>${escapeHtml(e)}</li>`).join('')}
        </ul>
      </div>

      <h3 style="font-size: 16px; font-weight: 600; margin-bottom: 10px;">Evaluated Options &amp; Trade-offs</h3>
      <div class="kf-grid-3" style="margin-bottom: 16px;">
        ${(live.options || [])
          .map(
            (opt) => `
              <article class="kf-surface" style="display: flex; flex-direction: column; gap: 10px;">
                <h4 style="font-size: 14.5px; font-weight: 600;">${escapeHtml(opt.option_name)}</h4>
                <div>
                  <div style="font-size: 12px; font-weight: 600; color: var(--status-success); margin-bottom: 4px;">Advantages</div>
                  <ul style="margin: 0; padding-left: 16px; font-size: 13px; color: var(--text-secondary);">${(opt.advantages || []).map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
                </div>
                <div>
                  <div style="font-size: 12px; font-weight: 600; color: var(--status-warning); margin-bottom: 4px;">Disadvantages &amp; Risks</div>
                  <ul style="margin: 0; padding-left: 16px; font-size: 13px; color: var(--text-secondary);">${[...(opt.disadvantages || []), ...(opt.risks || [])].map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>
                </div>
                <div style="font-size: 11.5px; color: var(--text-muted);">${escapeHtml((opt.supporting_citations || []).join(' · '))}</div>
              </article>
            `
          )
          .join('')}
      </div>

      <div class="kf-grid-2">
        <div class="kf-surface">
          <h3 style="font-size: 15px; font-weight: 600; margin-bottom: 10px;">Limitations</h3>
          <ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 13.5px; color: var(--text-secondary);">
            ${(live.limitations || []).map((l) => `<li>${escapeHtml(l)}</li>`).join('')}
          </ul>
        </div>
        <div class="kf-surface">
          <h3 style="font-size: 15px; font-weight: 600; margin-bottom: 10px;">Recommended Next Steps</h3>
          <ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 13.5px; color: var(--text-secondary);">
            ${(live.recommended_next_steps || []).map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
          </ul>
        </div>
      </div>
    `;
  }

  const checkedSteps = new Set(state.checkedDecisionSteps || []);

  return `
    <div class="kf-demo-banner">
      <div class="kf-demo-banner-left">
        ${icon('scale', 15)}
        <span>Simulated Decision Support Brief · Explicitly separates source placeholders from heuristic recommendations.</span>
      </div>
      <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-save-decision-brief">
        ${icon('bookmark', 14)}
        <span>Save Decision Brief</span>
      </button>
    </div>

    <div class="kf-surface" style="margin-bottom: 16px;">
      <div class="kf-meta-line" style="margin-bottom: 6px;">
        <span>Problem Statement</span>
        <span>·</span>
        <span>${escapeHtml(DECISION_REPORT_DATA.confidenceLabel)}</span>
      </div>
      <p style="font-size: 15.5px; font-weight: 500; color: var(--text-primary); line-height: 1.55;">
        ${escapeHtml(DECISION_REPORT_DATA.problemStatement)}
      </p>
    </div>

    <div class="kf-grid-2" style="margin-bottom: 16px;">
      <div class="kf-surface">
        <div class="kf-meta-line" style="margin-bottom: 8px;">
          <span style="color: var(--status-success); font-weight: 600;">Source Evidence Placeholders</span>
        </div>
        <ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 8px; font-size: 13.5px; color: var(--text-secondary);">
          ${DECISION_REPORT_DATA.verifiedEvidence.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}
        </ul>
      </div>

      <div class="kf-surface">
        <div class="kf-meta-line" style="margin-bottom: 8px;">
          <span style="color: var(--accent-indigo); font-weight: 600;">Simulated Recommendations</span>
        </div>
        <ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 8px; font-size: 13.5px; color: var(--text-secondary);">
          ${DECISION_REPORT_DATA.simulatedRecommendations.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
        </ul>
      </div>
    </div>

    <h3 style="font-size: 16px; font-weight: 600; margin-bottom: 10px;">Evaluated Options &amp; Trade-offs</h3>
    <div class="kf-grid-3" style="margin-bottom: 16px;">
      ${DECISION_REPORT_DATA.options
        .map(
          (opt) => `
            <article class="kf-surface" style="display: flex; flex-direction: column; gap: 10px;">
              <div class="kf-meta-line">
                <span>${escapeHtml(opt.fit)}</span>
              </div>
              <h4 style="font-size: 14.5px; font-weight: 600;">${escapeHtml(opt.name)}</h4>
              <div>
                <div style="font-size: 12px; font-weight: 600; color: var(--status-success); margin-bottom: 4px;">Advantages</div>
                <ul style="margin: 0; padding-left: 16px; font-size: 13px; color: var(--text-secondary); display: flex; flex-direction: column; gap: 4px;">
                  ${opt.pros.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}
                </ul>
              </div>
              <div>
                <div style="font-size: 12px; font-weight: 600; color: var(--status-warning); margin-bottom: 4px;">Disadvantages</div>
                <ul style="margin: 0; padding-left: 16px; font-size: 13px; color: var(--text-secondary); display: flex; flex-direction: column; gap: 4px;">
                  ${opt.cons.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
                </ul>
              </div>
            </article>
          `
        )
        .join('')}
    </div>

    <div class="kf-grid-2">
      <div class="kf-surface">
        <h3 style="font-size: 15px; font-weight: 600; margin-bottom: 10px;">Limitations &amp; Uncertainty</h3>
        <ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 8px; font-size: 13.5px; color: var(--text-secondary);">
          ${DECISION_REPORT_DATA.limitations.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}
        </ul>
      </div>

      <div class="kf-surface">
        <h3 style="font-size: 15px; font-weight: 600; margin-bottom: 10px;">Suggested Next Steps</h3>
        <div class="kf-stack" style="gap: 8px;">
          ${DECISION_REPORT_DATA.nextSteps
            .map((step, i) => {
              const id = `next-${i}`;
              const checked = checkedSteps.has(id);
              return `
                <label style="display: flex; align-items: flex-start; gap: 10px; font-size: 13.5px; color: var(--text-secondary); cursor: pointer;">
                  <input type="checkbox" data-decision-step="${id}" ${checked ? 'checked' : ''} style="margin-top: 3px; accent-color: var(--accent-indigo);" />
                  <span style="${checked ? 'text-decoration: line-through; color: var(--text-muted);' : ''}">${escapeHtml(step)}</span>
                </label>
              `;
            })
            .join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderWorkspaceTabContent(state, session) {
  switch (state.activeWorkspaceTab) {
    case 'skimming':
      return renderTopicSkimmingTab(state);
    case 'graph':
      return renderKnowledgeGraphTab(state);
    case 'journey':
      return renderLearningJourneyTab(state);
    case 'insights':
      return renderResearchInsightsTab(state);
    case 'decision':
      return renderDecisionReportTab(state);
    case 'overview':
    default:
      return renderOverviewTab(state, session);
  }
}

export function bindWorkspaceTabEvents(root, state, actions) {
  const runOverviewBtn = root.querySelector('#kf-run-live-overview');
  if (runOverviewBtn) {
    runOverviewBtn.addEventListener('click', () => actions.runLiveOverviewRag());
  }
  const runSkimmingBtn = root.querySelector('#kf-run-live-skimming');
  if (runSkimmingBtn) {
    runSkimmingBtn.addEventListener('click', () => actions.runLiveTopicSkimming());
  }
  const runJourneyBtn = root.querySelector('#kf-run-live-journey');
  if (runJourneyBtn) {
    runJourneyBtn.addEventListener('click', () => actions.runLiveLearningJourney());
  }
  root.querySelectorAll('[data-run-research-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.runLiveResearchMode(btn.getAttribute('data-run-research-mode'));
    });
  });
  const runDecisionBtn = root.querySelector('#kf-run-live-decision');
  if (runDecisionBtn) {
    runDecisionBtn.addEventListener('click', () => actions.runLiveDecisionReport());
  }

  if (state.activeWorkspaceTab === 'graph') {
    bindKnowledgeGraphEvents(root, state, actions);
  }

  root.querySelectorAll('[data-switch-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setWorkspaceTab(btn.getAttribute('data-switch-tab'));
    });
  });

  root.querySelectorAll('[data-save-concept]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.saveCustomItem({
        category: 'Graph Concepts',
        title: btn.getAttribute('data-save-concept'),
        content: btn.getAttribute('data-save-body'),
        source: `Workspace · ${state.learningDepth}`,
      });
    });
  });

  // Topic skimming handlers
  root.querySelectorAll('[data-skim-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setSkimmingFilter(btn.getAttribute('data-skim-filter'));
    });
  });

  root.querySelectorAll('[data-toggle-topic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.toggleTopicExpanded(btn.getAttribute('data-toggle-topic'));
    });
  });

  const expAll = root.querySelector('#kf-expand-all-topics');
  if (expAll) {
    expAll.addEventListener('click', () => actions.expandAllTopics(true));
  }
  const colAll = root.querySelector('#kf-collapse-all-topics');
  if (colAll) {
    colAll.addEventListener('click', () => actions.expandAllTopics(false));
  }

  root.querySelectorAll('[data-save-topic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.saveTopic(btn.getAttribute('data-save-topic'));
    });
  });

  // Learning journey handlers
  root.querySelectorAll('[data-toggle-journey]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.toggleJourneyStep(btn.getAttribute('data-toggle-journey'));
    });
  });

  root.querySelectorAll('[data-save-journey]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.saveJourneyNote(btn.getAttribute('data-save-journey'));
    });
  });

  // Research insights handlers
  root.querySelectorAll('[data-insight-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setInsightsFilter(btn.getAttribute('data-insight-filter'));
    });
  });

  root.querySelectorAll('[data-save-insight]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.saveInsight(btn.getAttribute('data-save-insight'));
    });
  });

  // Decision report handlers
  const saveBriefBtn = root.querySelector('#kf-save-decision-brief');
  if (saveBriefBtn) {
    saveBriefBtn.addEventListener('click', () => actions.saveDecisionBrief());
  }

  root.querySelectorAll('[data-decision-step]').forEach((cb) => {
    cb.addEventListener('change', () => {
      actions.toggleDecisionStep(cb.getAttribute('data-decision-step'));
    });
  });
}
