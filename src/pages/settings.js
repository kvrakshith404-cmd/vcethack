import { LEARNING_DEPTHS } from '../data/demoData.js';
import { escapeHtml, icon } from '../utils/helpers.js';

export function renderSettingsPage(state) {
  const prefs = state.preferences || {};
  const health = state.backendHealth || {};

  return `
    <div class="kf-container-narrow">
      <div class="kf-page-header">
        <div>
          <h1 class="kf-page-title">Settings</h1>
          <p class="kf-page-subtitle">
            Manage your backend account session, appearance, sidebar behavior, default learning depth, and demo storage.
          </p>
        </div>
      </div>

      <div class="kf-surface" style="margin-bottom: 16px;">
        <h2 style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Account &amp; Workspace Sync</h2>

        <div class="kf-setting-row">
          <div>
            <div style="font-size: 14px; font-weight: 500;">${
              state.authUser ? escapeHtml(state.authUser.full_name) : 'Not Signed In (Demo Mode)'
            }</div>
            <div style="font-size: 12.5px; color: var(--text-muted);">
              ${
                state.authUser
                  ? `${escapeHtml(state.authUser.email)} · Cloud workspace sync active`
                  : 'Sign in with Google to save documents, knowledge graphs, and learning progress across sessions.'
              }
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            ${
              state.authUser
                ? `<button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-settings-signout">Sign Out</button>`
                : `<button type="button" class="kf-btn kf-btn-primary kf-btn-sm" id="kf-settings-signin">Sign In with Google</button>`
            }
          </div>
        </div>
      </div>

      <div class="kf-surface" style="margin-bottom: 16px;">
        <h2 style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Appearance &amp; Layout</h2>

        <div class="kf-setting-row">
          <div>
            <div style="font-size: 14px; font-weight: 500;">Color Theme</div>
            <div style="font-size: 12.5px; color: var(--text-muted);">Switch between deep charcoal dark mode and clean light mode.</div>
          </div>
          <div class="kf-segmented" role="group" aria-label="Color theme">
            <button type="button" class="kf-seg-btn ${state.theme === 'dark' ? 'active' : ''}" data-set-theme="dark">Dark</button>
            <button type="button" class="kf-seg-btn ${state.theme === 'light' ? 'active' : ''}" data-set-theme="light">Light</button>
          </div>
        </div>

        <div class="kf-setting-row">
          <div>
            <div style="font-size: 14px; font-weight: 500;">Compact Sidebar Rail</div>
            <div style="font-size: 12.5px; color: var(--text-muted);">Collapse left navigation sidebar on desktop to maximize workspace width.</div>
          </div>
          <button
            type="button"
            class="kf-toggle ${state.sidebarCollapsed ? 'on' : ''}"
            id="kf-setting-sidebar"
            role="switch"
            aria-checked="${state.sidebarCollapsed ? 'true' : 'false'}"
            aria-label="Toggle compact sidebar"
          >
            <span class="kf-toggle-knob"></span>
          </button>
        </div>

        <div class="kf-setting-row">
          <div>
            <div style="font-size: 14px; font-weight: 500;">Compact Interface Density</div>
            <div style="font-size: 12.5px; color: var(--text-muted);">Tighten header and workspace padding for high-density review.</div>
          </div>
          <button
            type="button"
            class="kf-toggle ${prefs.compactDensity ? 'on' : ''}"
            data-toggle-pref="compactDensity"
            role="switch"
            aria-checked="${prefs.compactDensity ? 'true' : 'false'}"
            aria-label="Toggle compact density"
          >
            <span class="kf-toggle-knob"></span>
          </button>
        </div>

        <div class="kf-setting-row">
          <div>
            <div style="font-size: 14px; font-weight: 500;">Reduced Motion</div>
            <div style="font-size: 12.5px; color: var(--text-muted);">Disable 3D auto-orbit and UI transitions for calmer visual focus.</div>
          </div>
          <button
            type="button"
            class="kf-toggle ${prefs.reducedMotion ? 'on' : ''}"
            data-toggle-pref="reducedMotion"
            role="switch"
            aria-checked="${prefs.reducedMotion ? 'true' : 'false'}"
            aria-label="Toggle reduced motion"
          >
            <span class="kf-toggle-knob"></span>
          </button>
        </div>
      </div>

      <div class="kf-surface" style="margin-bottom: 16px;">
        <h2 style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">Learning &amp; Knowledge Graph Defaults</h2>

        <div class="kf-setting-row">
          <div>
            <div style="font-size: 14px; font-weight: 500;">Default Learning Depth</div>
            <div style="font-size: 12.5px; color: var(--text-muted);">Choose how technical explanations are framed by default.</div>
          </div>
          <select id="kf-setting-default-depth" class="kf-input" aria-label="Default learning depth">
            ${LEARNING_DEPTHS.map(
              (d) => `<option value="${d.id}" ${state.learningDepth === d.id ? 'selected' : ''}>${escapeHtml(d.label)}</option>`
            ).join('')}
          </select>
        </div>

        <div class="kf-setting-row">
          <div>
            <div style="font-size: 14px; font-weight: 500;">Default Graph Mode</div>
            <div style="font-size: 12.5px; color: var(--text-muted);">Choose between 3D Spatial Constellation (Three.js) or 2D SVG Concept Map.</div>
          </div>
          <div class="kf-segmented" role="group" aria-label="Default graph mode">
            <button type="button" class="kf-seg-btn ${state.graphViewMode === '3d' ? 'active' : ''}" data-set-graph-default="3d">3D Spatial</button>
            <button type="button" class="kf-seg-btn ${state.graphViewMode === '2d' ? 'active' : ''}" data-set-graph-default="2d">2D Map</button>
          </div>
        </div>
      </div>

      <div class="kf-surface">
        <h2 style="font-size: 16px; font-weight: 600; margin-bottom: 6px;">Demo Data &amp; Storage</h2>
        <p style="font-size: 13.5px; color: var(--text-secondary); margin-bottom: 14px;">
          All sessions, uploaded local file metadata, saved knowledge items, and quiz attempts are stored in your browser's LocalStorage.
        </p>

        ${
          state.confirmingReset
            ? `
              <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                <span style="font-size: 13.5px; color: var(--status-danger); font-weight: 500;">
                  Reset all saved notes, sessions, and quiz progress back to initial demo defaults?
                </span>
                <button type="button" class="kf-btn kf-btn-danger kf-btn-sm" id="kf-confirm-clear-data">
                  Yes, Reset Demo Data
                </button>
                <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-cancel-clear-data">
                  Cancel
                </button>
              </div>
            `
            : `
              <button type="button" class="kf-btn kf-btn-danger" id="kf-request-clear-data">
                ${icon('trash', 15)}
                <span>Clear Demo Data</span>
              </button>
            `
        }
      </div>
    </div>
  `;
}

export function bindSettingsEvents(root, _state, actions) {
  const signInBtn = root.querySelector('#kf-settings-signin');
  if (signInBtn) {
    signInBtn.addEventListener('click', () => actions.openAuthModal());
  }

  const signOutBtn = root.querySelector('#kf-settings-signout');
  if (signOutBtn) {
    signOutBtn.addEventListener('click', () => actions.signOut());
  }

  const healthBtn = root.querySelector('#kf-settings-check-health');
  if (healthBtn) {
    healthBtn.addEventListener('click', () => actions.refreshBackendHealth(true));
  }

  root.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => actions.setTheme(btn.getAttribute('data-set-theme')));
  });

  const sidebarToggle = root.querySelector('#kf-setting-sidebar');
  if (sidebarToggle) {
    sidebarToggle.addEventListener('click', () => actions.toggleSidebarCollapse());
  }

  root.querySelectorAll('[data-toggle-pref]').forEach((btn) => {
    btn.addEventListener('click', () => actions.togglePreference(btn.getAttribute('data-toggle-pref')));
  });

  const depthSelect = root.querySelector('#kf-setting-default-depth');
  if (depthSelect) {
    depthSelect.addEventListener('change', (e) => {
      actions.setLearningDepth(e.target.value);
      actions.setPreference('defaultDepth', e.target.value);
    });
  }

  root.querySelectorAll('[data-set-graph-default]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-set-graph-default');
      actions.setGraphMode(mode);
      actions.setPreference('defaultGraph3D', mode === '3d');
    });
  });

  const reqClear = root.querySelector('#kf-request-clear-data');
  if (reqClear) {
    reqClear.addEventListener('click', () => actions.setConfirmingReset(true));
  }

  const cancelClear = root.querySelector('#kf-cancel-clear-data');
  if (cancelClear) {
    cancelClear.addEventListener('click', () => actions.setConfirmingReset(false));
  }

  const confirmClear = root.querySelector('#kf-confirm-clear-data');
  if (confirmClear) {
    confirmClear.addEventListener('click', () => actions.clearAllDemoData());
  }
}
