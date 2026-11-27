import { bindDepthSelectorEvents, renderDepthSelector } from '../components/modeSelector.js';
import { bindWorkspaceTabEvents, renderWorkspaceTabContent } from '../components/workspace.js';
import { WORKFLOW_STAGES } from '../data/demoData.js';
import { escapeHtml, icon } from '../utils/helpers.js';

const WORKSPACE_TABS = [
  { id: 'skimming', label: 'Summary & Skimming', icon: 'layers' },
  { id: 'graph', label: '3D Knowledge Graph', icon: 'orbit' },
  { id: 'overview', label: 'Ask Document', icon: 'file-text' },
];

export function renderResearchWorkspacePage(state) {
  const session =
    (state.sessions || []).find((s) => s.id === state.activeSessionId) ||
    state.sessions?.[0] || {
      title: 'Knowledge Exploration Session',
      prompt: 'Understand and structure complex research documents.',
      attachments: [],
    };

  return `
    <div class="kf-container">
      <section class="kf-ws-context" aria-label="Active research session">
        <div class="kf-ws-prompt-row">
          <div style="min-width: 0; flex: 1 1 320px;">
            <div class="kf-meta-line" style="margin-bottom: 4px;">
              <span>Active Prompt</span>
              ${
                session.attachments && session.attachments.length > 0
                  ? `<span>·</span><span>Attached: ${escapeHtml(session.attachments.join(', '))}</span>`
                  : ''
              }
            </div>
            <div class="kf-ws-prompt-text">${escapeHtml(session.prompt)}</div>
          </div>

          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-save-session-finding">
              ${icon('bookmark', 14)}
              <span>Save Summary</span>
            </button>
            <button type="button" class="kf-btn kf-btn-ghost kf-btn-sm" id="kf-ws-new-prompt">
              ${icon('message-square-plus', 14)}
              <span>New Prompt</span>
            </button>
          </div>
        </div>

        <div class="kf-ws-controls-bar">
          <div class="kf-stage-stepper" aria-label="Workflow stages">
            ${WORKFLOW_STAGES.map((stage, i) => {
              const isActive = stage.tab === state.activeWorkspaceTab;
              return `
                ${i > 0 ? '<span style="color: var(--border-strong); font-size: 11px;" aria-hidden="true">→</span>' : ''}
                <button
                  type="button"
                  class="kf-stage-btn ${isActive ? 'active' : ''}"
                  data-stage-nav="${stage.tab || 'upload'}"
                >
                  ${escapeHtml(stage.label)}
                </button>
              `;
            }).join('')}
          </div>

          ${renderDepthSelector(state.learningDepth, 'workspace')}
        </div>

        <form id="kf-ws-followup-form" style="display: flex; gap: 8px; margin-top: 10px; align-items: center;">
          <input
            type="text"
            id="kf-ws-followup-input"
            class="kf-input"
            style="flex: 1 1 auto;"
            placeholder="Ask a follow-up or request specific content from your uploaded file..."
            aria-label="Ask follow-up question on active files"
          />
          <button type="submit" class="kf-btn kf-btn-primary kf-btn-sm" id="kf-ws-followup-btn">
            ${icon('arrow-up', 14)}
            <span>Ask</span>
          </button>
        </form>
      </section>

      <nav class="kf-tabs-bar" role="tablist" aria-label="Research workspace views">
        ${WORKSPACE_TABS.map((tab) => {
          const isActive = state.activeWorkspaceTab === tab.id;
          return `
            <button
              type="button"
              role="tab"
              aria-selected="${isActive ? 'true' : 'false'}"
              class="kf-tab-btn ${isActive ? 'active' : ''}"
              data-ws-tab="${tab.id}"
            >
              ${icon(tab.icon, 15)}
              <span>${escapeHtml(tab.label)}</span>
            </button>
          `;
        }).join('')}
      </nav>

      <section id="kf-workspace-tabpanel" role="tabpanel">
        ${renderWorkspaceTabContent(state, session)}
      </section>
    </div>
  `;
}

export function bindResearchWorkspaceEvents(root, state, actions) {
  const session = (state.sessions || []).find((s) => s.id === state.activeSessionId);

  root.querySelectorAll('[data-ws-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setWorkspaceTab(btn.getAttribute('data-ws-tab'));
    });
  });

  root.querySelectorAll('[data-stage-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-stage-nav');
      if (target === 'upload') {
        actions.navigate('documents');
      } else {
        actions.setWorkspaceTab(target);
      }
    });
  });

  const newPromptBtn = root.querySelector('#kf-ws-new-prompt');
  if (newPromptBtn) {
    newPromptBtn.addEventListener('click', () => actions.startNewChat());
  }

  const saveSummaryBtn = root.querySelector('#kf-save-session-finding');
  if (saveSummaryBtn) {
    saveSummaryBtn.addEventListener('click', () => {
      actions.saveCustomItem({
        category: 'Findings',
        title: session ? session.title : 'Research Session Summary',
        content: `Captured at ${state.learningDepth} depth for prompt: "${session?.prompt || ''}" (Simulated Demo Output).`,
        source: 'Research Workspace',
      });
    });
  }

  const followUpForm = root.querySelector('#kf-ws-followup-form');
  const followUpInput = root.querySelector('#kf-ws-followup-input');
  if (followUpForm && followUpInput) {
    followUpForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = followUpInput.value.trim();
      if (!q) return;
      followUpInput.value = '';
      actions.askFollowUp(q);
    });
  }

  bindDepthSelectorEvents(root, actions.setLearningDepth);
  bindWorkspaceTabEvents(root, state, actions);
}
