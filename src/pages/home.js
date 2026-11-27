import { bindSearchBarEvents, renderSearchBar } from '../components/searchbar.js';
import { SUGGESTED_PROMPTS } from '../data/demoData.js';
import { escapeHtml } from '../utils/helpers.js';

export function renderHomePage(state) {
  return `
    <div class="kf-container">
      <div class="kf-home-wrap">
        <header class="kf-home-hero">
          <div class="kf-home-kicker">KNOWFLOW AI · Rapid Knowledge Internalization</div>
          <h1 class="kf-home-title">Turn Information Into Understanding.</h1>
          <p class="kf-home-subtitle">
            Upload a document (max 100 pages) to auto-summarize, highlight main topics, and explore the 3D topic roadmap.
          </p>
          <div class="kf-workflow-line" aria-label="KNOWFLOW workflow">
            <span>Upload (≤100p)</span>
            <span data-sep aria-hidden="true">→</span>
            <span>Summary &amp; Skim</span>
            <span data-sep aria-hidden="true">→</span>
            <span>3D Knowledge Graph</span>
            <span data-sep aria-hidden="true">→</span>
            <span>Ask &amp; Verify</span>
          </div>
        </header>

        ${renderSearchBar({
          promptText: state.draftPrompt || '',
          attachments: state.draftAttachments || [],
          learningDepth: state.learningDepth,
          selectedToolId: state.selectedToolId,
        })}

        <section class="kf-suggestions-wrap" aria-label="Suggested prompts">
          <div class="kf-suggestions-label">Try a knowledge workflow</div>
          <div class="kf-suggestions-grid">
            ${SUGGESTED_PROMPTS.map(
              (item, index) => `
                <button
                  type="button"
                  class="kf-suggestion-card"
                  data-suggestion-idx="${index}"
                >
                  <span class="kf-suggestion-title">${escapeHtml(item.text)}</span>
                  <span class="kf-suggestion-hint">${escapeHtml(item.hint)}</span>
                </button>
              `
            ).join('')}
          </div>
        </section>
      </div>
    </div>
  `;
}

export function bindHomePageEvents(root, state, actions, abortSignal) {
  bindSearchBarEvents(root, {
    abortSignal,
    getAttachmentCount: () => (state.draftAttachments || []).length,
    onPromptInput: (val) => actions.setDraftPrompt(val),
    onFilesAdded: (files) => actions.addDraftAttachments(files),
    onRemoveAttachment: (id) => actions.removeDraftAttachment(id),
    onDepthChange: (depth) => actions.setLearningDepth(depth),
    onSubmit: () => actions.submitPrompt(),
  });

  root.querySelectorAll('[data-suggestion-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-suggestion-idx'));
      const item = SUGGESTED_PROMPTS[idx];
      if (!item) return;
      actions.applySuggestion(item);
      const textarea = root.querySelector('#kf-prompt-input');
      if (textarea) {
        textarea.focus();
      }
    });
  });
}
