import { openModal } from '../components/notifications.js';
import { escapeHtml, formatDateShort, icon } from '../utils/helpers.js';

const SAVED_CATEGORIES = ['All', 'Topics', 'Findings', 'Insights', 'Graph Concepts', 'Learning Notes', 'Decisions'];

export function renderSavedKnowledgePage(state) {
  const query = (state.savedSearchQuery || '').trim().toLowerCase();
  const category = state.savedCategoryFilter || 'All';

  const items = (state.savedKnowledge || []).filter((item) => {
    const matchesCat = category === 'All' || item.category === category;
    const matchesQ =
      !query ||
      item.title.toLowerCase().includes(query) ||
      item.content.toLowerCase().includes(query);
    return matchesCat && matchesQ;
  });

  return `
    <div class="kf-container">
      <div class="kf-page-header">
        <div>
          <h1 class="kf-page-title">Saved Knowledge</h1>
          <p class="kf-page-subtitle">
            ${
              state.authUser
                ? 'Personal repository of topics, research findings, graph concepts, and structured learning notes synced to your account.'
                : 'Personal repository of topics, research findings, graph concepts, and structured learning notes persisted in LocalStorage (Demo Mode).'
            }
          </p>
        </div>

        <button type="button" class="kf-btn kf-btn-primary" id="kf-add-note-btn">
          ${icon('plus', 16)}
          <span>Add Learning Note</span>
        </button>
      </div>

      <div class="kf-skim-toolbar">
        <div class="kf-search-field">
          <span class="kf-search-field-icon">${icon('search', 15)}</span>
          <input
            type="search"
            id="kf-saved-search"
            class="kf-input"
            value="${escapeHtml(state.savedSearchQuery || '')}"
            placeholder="Search saved knowledge..."
            aria-label="Search saved knowledge"
          />
        </div>

        <div class="kf-segmented" style="flex-wrap: wrap;" role="group" aria-label="Filter saved items by category">
          ${SAVED_CATEGORIES.map(
            (cat) => `
              <button type="button" class="kf-seg-btn ${category === cat ? 'active' : ''}" data-saved-cat="${escapeHtml(cat)}">
                ${escapeHtml(cat)}
              </button>
            `
          ).join('')}
        </div>
      </div>

      ${
        items.length === 0
          ? `
            <div class="kf-surface kf-empty-state">
              ${icon('bookmark', 28)}
              <div style="font-weight: 600; color: var(--text-primary);">No saved items match this view</div>
              <p style="font-size: 13.5px; max-width: 44ch;">
                Save topics, insights, or concepts from the Research Workspace, or create a learning note above.
              </p>
            </div>
          `
          : `
            <div class="kf-grid-2">
              ${items
                .map(
                  (item) => `
                    <article class="kf-surface" style="display: flex; flex-direction: column; gap: 10px;">
                      <div class="kf-meta-line">
                        <span style="color: var(--accent-indigo); font-weight: 600;">${escapeHtml(item.category)}</span>
                        <span>·</span>
                        <span>${escapeHtml(item.source || 'Saved Note')}</span>
                        <span>·</span>
                        <span>${escapeHtml(formatDateShort(item.savedAt))}</span>
                      </div>
                      <h3 style="font-size: 15.5px; font-weight: 600;">${escapeHtml(item.title)}</h3>
                      <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.55; flex: 1 1 auto;">
                        ${escapeHtml(item.content)}
                      </p>
                      <div style="display: flex; justify-content: flex-end; gap: 8px;">
                        <button type="button" class="kf-btn kf-btn-ghost kf-btn-sm" data-view-saved="${escapeHtml(item.id)}">
                          View
                        </button>
                        <button type="button" class="kf-btn kf-btn-ghost kf-btn-sm" style="color: var(--status-danger);" data-remove-saved="${escapeHtml(item.id)}">
                          Remove
                        </button>
                      </div>
                    </article>
                  `
                )
                .join('')}
            </div>
          `
      }
    </div>
  `;
}

export function bindSavedKnowledgePageEvents(root, state, actions) {
  const searchInput = root.querySelector('#kf-saved-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => actions.setSavedSearchQuery(e.target.value));
  }

  root.querySelectorAll('[data-saved-cat]').forEach((btn) => {
    btn.addEventListener('click', () => actions.setSavedCategoryFilter(btn.getAttribute('data-saved-cat')));
  });

  root.querySelectorAll('[data-remove-saved]').forEach((btn) => {
    btn.addEventListener('click', () => actions.removeSavedItem(btn.getAttribute('data-remove-saved')));
  });

  root.querySelectorAll('[data-view-saved]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = (state.savedKnowledge || []).find((i) => i.id === btn.getAttribute('data-view-saved'));
      if (!item) return;
      openModal({
        title: item.title,
        bodyHtml: `
          <div class="kf-meta-line">
            <span style="color: var(--accent-indigo); font-weight: 600;">${escapeHtml(item.category)}</span>
            <span>·</span>
            <span>${escapeHtml(item.source || 'Saved Note')}</span>
            <span>·</span>
            <span>${escapeHtml(formatDateShort(item.savedAt))}</span>
          </div>
          <p style="font-size: 14.5px; color: var(--text-secondary); line-height: 1.65;">
            ${escapeHtml(item.content)}
          </p>
        `,
      });
    });
  });

  const addBtn = root.querySelector('#kf-add-note-btn');
  if (addBtn) {
    addBtn.addEventListener('click', () => {
      openModal({
        title: 'Add Learning Note',
        bodyHtml: `
          <form id="kf-note-form" class="kf-stack">
            <label class="kf-stack" style="gap: 6px;">
              <span style="font-size: 13px; font-weight: 500;">Title</span>
              <input type="text" id="kf-note-title" class="kf-input" required placeholder="e.g. Sparse vs. Dense Retrieval Trade-off" />
            </label>
            <label class="kf-stack" style="gap: 6px;">
              <span style="font-size: 13px; font-weight: 500;">Category</span>
              <select id="kf-note-cat" class="kf-input">
                <option value="Learning Notes">Learning Notes</option>
                <option value="Topics">Topics</option>
                <option value="Insights">Insights</option>
                <option value="Findings">Findings</option>
              </select>
            </label>
            <label class="kf-stack" style="gap: 6px;">
              <span style="font-size: 13px; font-weight: 500;">Note Content</span>
              <textarea id="kf-note-body" class="kf-input" rows="4" required placeholder="Write your synthesized understanding..."></textarea>
            </label>
            <div style="display: flex; justify-content: flex-end; gap: 8px; padding-top: 6px;">
              <button type="submit" class="kf-btn kf-btn-primary">Save Note</button>
            </div>
          </form>
        `,
        onMount(bodyEl, close) {
          const form = bodyEl.querySelector('#kf-note-form');
          form.addEventListener('submit', (e) => {
            e.preventDefault();
            const title = bodyEl.querySelector('#kf-note-title').value.trim();
            const category = bodyEl.querySelector('#kf-note-cat').value;
            const content = bodyEl.querySelector('#kf-note-body').value.trim();
            if (!title || !content) return;
            actions.saveCustomItem({
              category,
              title,
              content,
              source: 'User Note',
            });
            close();
          });
        },
      });
    });
  }
}
