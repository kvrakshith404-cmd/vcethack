import { LEARNING_DEPTHS } from '../data/demoData.js';
import { escapeHtml } from '../utils/helpers.js';

export function renderDepthSelector(activeDepth, instanceId = 'main') {
  return `
    <div class="kf-depth-group" role="radiogroup" aria-label="Learning depth" data-depth-group="${escapeHtml(instanceId)}">
      ${LEARNING_DEPTHS.map((depth) => {
        const isSelected = depth.id === activeDepth;
        return `
          <button
            type="button"
            class="kf-depth-btn ${isSelected ? 'active' : ''}"
            data-select-depth="${depth.id}"
            role="radio"
            aria-checked="${isSelected ? 'true' : 'false'}"
            title="${escapeHtml(depth.summary)}"
          >
            ${escapeHtml(depth.label)}
          </button>
        `;
      }).join('')}
    </div>
  `;
}

export function bindDepthSelectorEvents(container, onChange) {
  container.querySelectorAll('[data-select-depth]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const depth = btn.getAttribute('data-select-depth');
      if (depth) onChange(depth);
    });
  });
}
