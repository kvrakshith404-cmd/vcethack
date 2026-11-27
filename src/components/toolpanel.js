import { TOOL_CATEGORIES } from '../data/demoData.js';
import { escapeHtml, icon } from '../utils/helpers.js';

export function renderToolsPanel(state) {
  return `
    <aside
      class="kf-tools-panel ${state.toolsPanelCollapsed ? 'collapsed' : ''}"
      aria-label="Intelligence processing tools"
    >
      <div class="kf-tools-header">
        <span class="kf-tools-title">Intelligence Tools</span>
        <button
          type="button"
          class="kf-icon-btn"
          id="kf-close-tools-panel"
          aria-label="Collapse intelligence tools panel"
          title="Collapse tools panel"
        >
          ${icon('panel-right-close', 17)}
        </button>
      </div>

      <div class="kf-tools-scroll">
        ${TOOL_CATEGORIES.map(
          (cat) => `
            <section>
              <div class="kf-tool-category-header">${escapeHtml(cat.title)}</div>
              <div class="kf-tool-list">
                ${cat.tools
                  .map((tool) => {
                    const isSelected = state.selectedToolId === tool.id;
                    return `
                      <button
                        type="button"
                        class="kf-tool-item ${isSelected ? 'selected' : ''}"
                        data-select-tool="${escapeHtml(tool.id)}"
                        aria-pressed="${isSelected ? 'true' : 'false'}"
                      >
                        <span class="kf-tool-icon">${icon(tool.icon, 16)}</span>
                        <span>
                          <div class="kf-tool-name">${escapeHtml(tool.name)}</div>
                          <div class="kf-tool-desc">${escapeHtml(tool.description)}</div>
                        </span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </section>
          `
        ).join('')}
      </div>
    </aside>
  `;
}
