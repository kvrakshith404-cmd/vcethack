import { TOOL_CATEGORIES } from '../data/demoData.js';
import { escapeHtml, icon } from '../utils/helpers.js';
import { bindDepthSelectorEvents, renderDepthSelector } from './modeSelector.js';
import {
  createHiddenFileInputs,
  processSelectedFiles,
  renderAttachmentChips,
} from './upload.js';

function getToolName(toolId) {
  for (const cat of TOOL_CATEGORIES) {
    const found = cat.tools.find((t) => t.id === toolId);
    if (found) return found.name;
  }
  return 'Summary & Skimming';
}

export function renderSearchBar({
  promptText,
  attachments,
  learningDepth,
  selectedToolId,
}) {
  const canSubmit = Boolean(promptText.trim()) || (attachments && attachments.length > 0);
  const activeToolName = getToolName(selectedToolId);

  return `
    <div class="kf-search-shell">
      <div class="kf-search-box" id="kf-search-box">
        <div class="kf-drop-banner" aria-hidden="true">
          ${icon('upload-cloud', 16)}
          <span>Drop PDF, DOCX, TXT, PNG, JPG, or JPEG files here (Max 100 pages)</span>
        </div>

        <div id="kf-attachments-container">
          ${renderAttachmentChips(attachments)}
        </div>

        <div class="kf-search-input-row">
          <div class="kf-plus-wrap">
            <button
              type="button"
              class="kf-plus-btn"
              id="kf-plus-btn"
              aria-haspopup="menu"
              aria-expanded="false"
              aria-label="Attach documents, images, or files"
              title="Attach documents, images, or files"
            >
              ${icon('plus', 18)}
            </button>
            <div class="kf-upload-menu" id="kf-upload-menu" role="menu">
              <button type="button" class="kf-upload-menu-item" role="menuitem" data-upload-kind="documents">
                <span class="kf-upload-menu-left">${icon('file-text', 15)} Documents</span>
                <span class="kf-upload-menu-ext">PDF, DOCX, TXT</span>
              </button>
              <button type="button" class="kf-upload-menu-item" role="menuitem" data-upload-kind="images">
                <span class="kf-upload-menu-left">${icon('file-image', 15)} Images</span>
                <span class="kf-upload-menu-ext">PNG, JPG</span>
              </button>
              <button type="button" class="kf-upload-menu-item" role="menuitem" data-upload-kind="all">
                <span class="kf-upload-menu-left">${icon('paperclip', 15)} Files</span>
                <span class="kf-upload-menu-ext">All Supported</span>
              </button>
            </div>
          </div>

          <label for="kf-prompt-input" class="sr-only">Ask KNOWFLOW AI to explore, structure, or compare knowledge</label>
          <textarea
            id="kf-prompt-input"
            class="kf-search-textarea"
            rows="1"
            placeholder="Drop or attach a document (max 100 pages) to auto-summarize & map in 3D, or ask a question..."
          >${escapeHtml(promptText)}</textarea>
        </div>

        <div class="kf-search-footer">
          <div class="kf-search-controls-left">
            ${renderDepthSelector(learningDepth, 'search')}
            <span class="kf-active-tool-note">Tool: ${escapeHtml(activeToolName)}</span>
          </div>

          <button
            type="button"
            class="kf-submit-arrow"
            id="kf-submit-prompt"
            ${canSubmit ? '' : 'disabled'}
            aria-label="Submit prompt to research workspace"
            title="Submit (Enter)"
          >
            ${icon('arrow-up', 18)}
          </button>
        </div>
      </div>

      <div class="kf-search-caption">
        <span>Max 100 pages · PDF, DOCX, TXT, PNG, JPG, JPEG · Instant AI analysis on upload</span>
        <span>Enter to submit · Shift + Enter for new line</span>
      </div>
    </div>
  `;
}

export function bindSearchBarEvents(root, callbacks) {
  const box = root.querySelector('#kf-search-box');
  const textarea = root.querySelector('#kf-prompt-input');
  const submitBtn = root.querySelector('#kf-submit-prompt');
  const plusBtn = root.querySelector('#kf-plus-btn');
  const menu = root.querySelector('#kf-upload-menu');

  if (!box || !textarea || !submitBtn) return;

  // Mount hidden file inputs inside search shell
  const fileInputs = createHiddenFileInputs((newFiles) => {
    callbacks.onFilesAdded(newFiles);
  });
  box.appendChild(fileInputs);

  const autoResize = () => {
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
  };
  autoResize();

  const updateSubmitState = () => {
    const hasText = Boolean(textarea.value.trim());
    const hasFiles = callbacks.getAttachmentCount() > 0;
    submitBtn.disabled = !(hasText || hasFiles);
  };

  textarea.addEventListener('input', () => {
    autoResize();
    callbacks.onPromptInput(textarea.value);
    updateSubmitState();
  });

  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!submitBtn.disabled) callbacks.onSubmit();
    }
  });

  submitBtn.addEventListener('click', () => {
    if (!submitBtn.disabled) callbacks.onSubmit();
  });

  // Plus menu toggle
  const closeMenu = () => {
    menu.classList.remove('open');
    plusBtn.setAttribute('aria-expanded', 'false');
  };

  plusBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = menu.classList.toggle('open');
    plusBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  document.addEventListener(
    'click',
    (e) => {
      if (!menu.contains(e.target) && e.target !== plusBtn) {
        closeMenu();
      }
    },
    { signal: callbacks.abortSignal }
  );

  menu.querySelectorAll('[data-upload-kind]').forEach((item) => {
    item.addEventListener('click', () => {
      const kind = item.getAttribute('data-upload-kind');
      closeMenu();
      const input = fileInputs.querySelector(`#kf-input-${kind}`);
      if (input) input.click();
    });
  });

  // Drag & drop support
  ['dragenter', 'dragover'].forEach((evtName) => {
    box.addEventListener(evtName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      box.classList.add('drag-over');
    });
  });

  ['dragleave', 'drop'].forEach((evtName) => {
    box.addEventListener(evtName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (evtName === 'dragleave' && box.contains(e.relatedTarget)) return;
      box.classList.remove('drag-over');
    });
  });

  box.addEventListener('drop', async (e) => {
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      const parsed = await processSelectedFiles(files);
      if (parsed.length > 0) callbacks.onFilesAdded(parsed);
    }
  });

  // Remove attachment chip
  root.querySelectorAll('[data-remove-attachment]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-remove-attachment');
      callbacks.onRemoveAttachment(id);
    });
  });

  bindDepthSelectorEvents(box, callbacks.onDepthChange);
}
