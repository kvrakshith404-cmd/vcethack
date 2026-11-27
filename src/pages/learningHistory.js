import { escapeHtml, formatRelativeTime, icon } from '../utils/helpers.js';

export function renderLearningHistoryPage(state) {
  const history = state.learningHistory || [];
  const sessions = state.sessions || [];

  return `
    <div class="kf-container">
      <div class="kf-page-header">
        <div>
          <h1 class="kf-page-title">Learning History</h1>
          <p class="kf-page-subtitle">
            Chronological log of explored research sessions, completed learning journey milestones, and understanding checks.
          </p>
        </div>

        <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-lh-goto-quiz">
          ${icon('check-circle', 15)}
          <span>Open Skill Analysis</span>
        </button>
      </div>

      <div class="kf-grid-2">
        <section class="kf-surface">
          <h2 style="font-size: 16px; font-weight: 600; margin-bottom: 14px;">Recent Activity Timeline</h2>
          ${
            history.length === 0
              ? `<p style="font-size: 13.5px; color: var(--text-muted);">No learning activity recorded yet.</p>`
              : `
                <div class="kf-stack" style="gap: 10px;">
                  ${history
                    .map(
                      (entry) => `
                        <div class="kf-surface-compact">
                          <div class="kf-meta-line" style="margin-bottom: 4px;">
                            <span style="text-transform: capitalize; color: var(--accent-indigo); font-weight: 600;">${escapeHtml(entry.type)}</span>
                            <span>·</span>
                            <span>${escapeHtml(formatRelativeTime(entry.timestamp))}</span>
                          </div>
                          <div style="font-size: 14px; font-weight: 600;">${escapeHtml(entry.title)}</div>
                          <div style="font-size: 13px; color: var(--text-secondary); margin-top: 2px;">${escapeHtml(entry.detail)}</div>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              `
          }
        </section>

        <section class="kf-surface">
          <h2 style="font-size: 16px; font-weight: 600; margin-bottom: 14px;">Saved Workspace Sessions</h2>
          ${
            sessions.length === 0
              ? `<p style="font-size: 13.5px; color: var(--text-muted);">No previous sessions stored.</p>`
              : `
                <div class="kf-stack" style="gap: 10px;">
                  ${sessions
                    .map(
                      (sess) => `
                        <div class="kf-surface-compact" style="display: flex; align-items: center; justify-content: space-between; gap: 12px;">
                          <div style="min-width: 0;">
                            <div style="font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                              ${escapeHtml(sess.title)}
                            </div>
                            <div class="kf-meta-line" style="margin-top: 2px;">
                              <span style="text-transform: capitalize;">${escapeHtml(sess.depth)} Depth</span>
                              <span>·</span>
                              <span>${escapeHtml(formatRelativeTime(sess.createdAt))}</span>
                            </div>
                          </div>
                          <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" data-resume-session="${escapeHtml(sess.id)}">
                            Resume
                          </button>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              `
          }
        </section>
      </div>
    </div>
  `;
}

export function bindLearningHistoryEvents(root, _state, actions) {
  const quizBtn = root.querySelector('#kf-lh-goto-quiz');
  if (quizBtn) {
    quizBtn.addEventListener('click', () => actions.navigate('skill-analysis'));
  }

  root.querySelectorAll('[data-resume-session]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.openSession(btn.getAttribute('data-resume-session'));
    });
  });
}
