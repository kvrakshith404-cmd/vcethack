import { escapeHtml, icon } from '../utils/helpers.js';

const NAV_ITEMS = [
  { id: 'home', label: 'Explore', icon: 'compass' },
  { id: 'documents', label: 'My Documents', icon: 'folder-open' },
  { id: 'saved', label: 'Saved Knowledge', icon: 'bookmark' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

export function renderSidebar(state, historyQuery = '', editingSessionId = null) {
  const activeNav = state.currentPage === 'workspace' ? 'home' : state.currentPage;
  const q = historyQuery.trim().toLowerCase();
  const filteredSessions = (state.sessions || []).filter((s) =>
    !q ? true : s.title.toLowerCase().includes(q) || s.prompt.toLowerCase().includes(q)
  );

  return `
    <aside
      class="kf-sidebar ${state.sidebarCollapsed ? 'collapsed' : ''} ${state.mobileSidebarOpen ? '' : 'mobile-closed'}"
      aria-label="Primary navigation"
    >
      <div class="kf-sidebar-header">
        <button type="button" class="kf-brand" data-nav="home" title="KNOWFLOW AI Home">
          <span class="kf-brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="12 2 22 8.5 12 15 2 8.5 12 2"></polygon>
              <polyline points="2 15.5 12 22 22 15.5"></polyline>
            </svg>
          </span>
          <span class="kf-brand-name">KNOWFLOW AI</span>
        </button>

        <button
          type="button"
          class="kf-icon-btn kf-desktop-collapse-btn"
          id="kf-toggle-sidebar"
          aria-label="${state.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}"
          title="${state.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}"
        >
          ${icon(state.sidebarCollapsed ? 'panel-left-open' : 'panel-left-close', 18)}
        </button>

        <button
          type="button"
          class="kf-icon-btn kf-mobile-only"
          id="kf-close-mobile-sidebar"
          aria-label="Close navigation menu"
        >
          ${icon('x', 18)}
        </button>
      </div>

      <div class="kf-sidebar-action">
        <button type="button" class="kf-new-chat-btn" id="kf-new-chat-btn" title="New Chat">
          ${icon('message-square-plus', 17)}
          <span class="kf-new-chat-label">New Chat</span>
        </button>
      </div>

      <div class="kf-sidebar-scroll">
        <nav class="kf-nav-list" aria-label="Workspace sections">
          ${NAV_ITEMS.map((item) => {
            const isActive = activeNav === item.id;
            return `
              <button
                type="button"
                class="kf-nav-item ${isActive ? 'active' : ''}"
                data-nav="${item.id}"
                title="${escapeHtml(item.label)}"
                aria-current="${isActive ? 'page' : 'false'}"
              >
                ${icon(item.icon, 17)}
                <span class="kf-nav-label">${escapeHtml(item.label)}</span>
              </button>
            `;
          }).join('')}
        </nav>

        <div class="kf-history-block">
          <div class="kf-sidebar-section-title">Chat History</div>
          <div class="kf-history-search">
            <span class="kf-history-search-icon">${icon('search', 13)}</span>
            <input
              type="search"
              id="kf-history-search-input"
              value="${escapeHtml(historyQuery)}"
              placeholder="Filter sessions..."
              aria-label="Search chat history"
            />
          </div>

          <div class="kf-history-list">
            ${
              filteredSessions.length === 0
                ? `<div style="padding: 8px 10px; font-size: 12px; color: var(--text-muted);">No matching sessions</div>`
                : filteredSessions
                    .map((sess) => {
                      const isCurrent =
                        state.currentPage === 'workspace' && state.activeSessionId === sess.id;
                      if (editingSessionId === sess.id) {
                        return `
                          <div class="kf-history-item active">
                            <input
                              type="text"
                              class="kf-history-rename-input"
                              data-rename-input="${escapeHtml(sess.id)}"
                              value="${escapeHtml(sess.title)}"
                              aria-label="Rename session"
                            />
                          </div>
                        `;
                      }
                      return `
                        <div class="kf-history-item ${isCurrent ? 'active' : ''}">
                          <button
                            type="button"
                            class="kf-history-open"
                            data-open-session="${escapeHtml(sess.id)}"
                            title="${escapeHtml(sess.title)}"
                          >
                            ${escapeHtml(sess.title)}
                          </button>
                          <div class="kf-history-actions">
                            <button
                              type="button"
                              class="kf-history-action-btn"
                              data-rename-session="${escapeHtml(sess.id)}"
                              aria-label="Rename ${escapeHtml(sess.title)}"
                              title="Rename"
                            >
                              ${icon('edit', 13)}
                            </button>
                            <button
                              type="button"
                              class="kf-history-action-btn"
                              data-delete-session="${escapeHtml(sess.id)}"
                              aria-label="Delete ${escapeHtml(sess.title)}"
                              title="Delete"
                            >
                              ${icon('trash', 13)}
                            </button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')
            }
          </div>
        </div>
      </div>

      <div class="kf-sidebar-footer">
        <div class="kf-theme-row">
          <span class="kf-nav-label" style="font-size: 12.5px; color: var(--text-secondary);">
            ${state.theme === 'dark' ? 'Dark Theme' : 'Light Theme'}
          </span>
          <button
            type="button"
            class="kf-icon-btn"
            id="kf-sidebar-theme-toggle"
            aria-label="Switch to ${state.theme === 'dark' ? 'light' : 'dark'} theme"
            title="Toggle Dark / Light theme"
          >
            ${icon(state.theme === 'dark' ? 'sun' : 'moon', 17)}
          </button>
        </div>

        <button type="button" class="kf-profile-btn" id="kf-sidebar-profile-btn" title="Account &amp; settings">
          <span class="kf-avatar" aria-hidden="true">${escapeHtml(
            state.authUser
              ? state.authUser.full_name
                  .split(/\s+/)
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase() || 'KF'
              : 'AM'
          )}</span>
          <span class="kf-profile-text">
            <div class="kf-profile-name">${escapeHtml(state.authUser ? state.authUser.full_name : 'Aarav Mehta')}</div>
            <div class="kf-profile-sub">${escapeHtml(state.authUser ? 'Live Backend Sync' : 'Demo Mode · Sign In')}</div>
          </span>
        </button>
      </div>
    </aside>
  `;
}
