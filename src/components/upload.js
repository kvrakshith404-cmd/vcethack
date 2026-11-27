import {
  ACCEPT_GROUPS,
  formatFileSize,
  getFileExtension,
  isImageExtension,
  isSupportedFile,
  readLocalPreview,
} from '../utils/fileUtils.js';
import { escapeHtml, icon, uid } from '../utils/helpers.js';
import { showToast } from './notifications.js';

export async function processSelectedFiles(fileList) {
  const files = Array.from(fileList || []);
  const accepted = [];
  const rejected = [];

  for (const file of files) {
    if (!isSupportedFile(file)) {
      rejected.push(file.name);
      continue;
    }
    const ext = getFileExtension(file.name);
    const preview = await readLocalPreview(file);
    accepted.push({
      id: uid('att'),
      name: file.name,
      type: ext,
      size: file.size,
      uploadedAt: new Date().toISOString(),
      status: 'Local Preview Only — Not Extracted',
      isDemo: false,
      rawFile: file,
      previewText: preview.previewText,
      previewUrl: preview.previewUrl,
      summaryNote: 'Selected on frontend for preview or backend upload.',
    });
  }

  if (rejected.length > 0) {
    showToast(
      `Unsupported file format skipped: ${rejected.slice(0, 2).join(', ')}. Supported: PDF, DOCX, TXT, PNG, JPG, JPEG.`,
      'warning',
      4200
    );
  }

  return accepted;
}

export function renderAttachmentChips(attachments) {
  if (!attachments || attachments.length === 0) return '';
  return `
    <div class="kf-attachments-row" aria-label="Selected attachments">
      ${attachments
        .map((att) => {
          const iconName = isImageExtension(att.type) ? 'file-image' : 'file-text';
          return `
            <div class="kf-attachment-chip">
              ${icon(iconName, 14)}
              <span class="kf-attachment-name" title="${escapeHtml(att.name)}">${escapeHtml(att.name)}</span>
              <span class="kf-attachment-meta">${escapeHtml(att.type)} · ${escapeHtml(formatFileSize(att.size))}</span>
              <button
                type="button"
                class="kf-attachment-remove"
                data-remove-attachment="${escapeHtml(att.id)}"
                aria-label="Remove ${escapeHtml(att.name)}"
              >
                ${icon('x', 13)}
              </button>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

export function createHiddenFileInputs(onFilesAdded) {
  const wrapper = document.createElement('div');
  wrapper.className = 'sr-only';
  wrapper.innerHTML = `
    <input type="file" id="kf-input-documents" accept="${ACCEPT_GROUPS.documents}" multiple />
    <input type="file" id="kf-input-images" accept="${ACCEPT_GROUPS.images}" multiple />
    <input type="file" id="kf-input-all" accept="${ACCEPT_GROUPS.all}" multiple />
  `;

  wrapper.querySelectorAll('input[type="file"]').forEach((input) => {
    input.addEventListener('change', async (e) => {
      const parsed = await processSelectedFiles(e.target.files);
      if (parsed.length > 0) onFilesAdded(parsed);
      e.target.value = '';
    });
  });

  return wrapper;
}
