import { openModal } from '../components/notifications.js';
import { processSelectedFiles } from '../components/upload.js';
import { ACCEPT_GROUPS, formatFileSize, isImageExtension } from '../utils/fileUtils.js';
import { escapeHtml, formatDateShort, icon } from '../utils/helpers.js';

export function renderDocumentsPage(state) {
  const query = (state.docSearchQuery || '').trim().toLowerCase();
  const filter = state.docTypeFilter || 'ALL';

  const docs = (state.documents || []).filter((doc) => {
    const matchesSearch = !query || doc.name.toLowerCase().includes(query);
    if (!matchesSearch) return false;
    if (filter === 'ALL') return true;
    if (filter === 'IMAGES') return isImageExtension(doc.type);
    return doc.type === filter;
  });

  const isLive = Boolean(state.authUser);

  return `
    <div class="kf-container">
      <div class="kf-page-header">
        <div>
          <h1 class="kf-page-title">My Documents</h1>
          <p class="kf-page-subtitle">
            ${
              isLive
                ? 'Max 100 pages per file · PDF, DOCX, TXT, PNG, JPG, JPEG. Uploaded documents are automatically summarized and mapped to a 3D Knowledge Graph.'
                : 'Max 100 pages per file · Upload PDF, DOCX, TXT, or images to auto-summarize, highlight main topics, and build your 3D Knowledge Graph.'
            }
          </p>
        </div>

        <div style="display: flex; align-items: center; gap: 8px;">
          ${
            isLive
              ? `<button type="button" class="kf-btn kf-btn-secondary" id="kf-docs-refresh-btn">${icon('rotate-ccw', 15)}<span>Refresh</span></button>`
              : ''
          }
          <input type="file" id="kf-docs-upload-input" accept="${ACCEPT_GROUPS.all}" multiple class="sr-only" />
          <button type="button" class="kf-btn kf-btn-primary" id="kf-docs-upload-btn">
            ${icon('upload-cloud', 16)}
            <span>${isLive ? 'Upload Document' : 'Add Files'}</span>
          </button>
        </div>
      </div>

      ${
        state.backendErrors?.documents
          ? `<div class="kf-surface-compact" style="margin-bottom: 14px; border-color: var(--status-danger); color: var(--status-danger); font-size: 13.5px;">${escapeHtml(state.backendErrors.documents)}</div>`
          : ''
      }

      <div class="kf-skim-toolbar">
        <div class="kf-search-field">
          <span class="kf-search-field-icon">${icon('search', 15)}</span>
          <input
            type="search"
            id="kf-docs-search"
            class="kf-input"
            value="${escapeHtml(state.docSearchQuery || '')}"
            placeholder="Search documents by filename..."
            aria-label="Search documents"
          />
        </div>

        <div class="kf-segmented" role="group" aria-label="Filter documents by file type">
          ${[
            { id: 'ALL', label: 'All' },
            { id: 'PDF', label: 'PDF' },
            { id: 'DOCX', label: 'DOCX' },
            { id: 'TXT', label: 'TXT' },
            { id: 'IMAGES', label: 'Images' },
          ]
            .map(
              (f) => `
                <button type="button" class="kf-seg-btn ${filter === f.id ? 'active' : ''}" data-doc-filter="${f.id}">
                  ${escapeHtml(f.label)}
                </button>
              `
            )
            .join('')}
        </div>
      </div>

      <div class="kf-table-wrap">
        ${
          docs.length === 0
            ? `
              <div class="kf-empty-state">
                ${icon('folder-open', 28)}
                <div style="font-weight: 600; color: var(--text-primary);">No matching documents</div>
                <p style="font-size: 13.5px; max-width: 42ch;">
                  Upload PDF, DOCX, TXT, PNG, JPG, or JPEG files, or clear your active filter.
                </p>
              </div>
            `
            : `
              <table class="kf-table">
                <thead>
                  <tr>
                    <th>Document Name</th>
                    <th>Type</th>
                    <th>Upload Date</th>
                    <th class="num">Size</th>
                    <th>Status</th>
                    <th class="num">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${docs
                    .map((doc) => {
                      const iconName = isImageExtension(doc.type) ? 'file-image' : 'file-text';
                      const statusColor =
                        doc.processingStatus === 'completed' || doc.isDemo
                          ? 'var(--status-success)'
                          : doc.processingStatus === 'failed'
                          ? 'var(--status-danger)'
                          : 'var(--text-secondary)';
                      return `
                        <tr>
                          <td>
                            <div style="display: flex; align-items: center; gap: 9px; min-width: 180px;">
                              <span style="color: var(--text-muted); display: flex;">${icon(iconName, 16)}</span>
                              <span style="font-weight: 500;">${escapeHtml(doc.name)}</span>
                            </div>
                          </td>
                          <td class="font-mono" style="font-size: 12px;">${escapeHtml(doc.type)}</td>
                          <td class="tabular-nums" style="color: var(--text-secondary); white-space: nowrap;">${escapeHtml(formatDateShort(doc.uploadedAt))}</td>
                          <td class="num font-mono" style="font-size: 12.5px; color: var(--text-secondary); white-space: nowrap;">${escapeHtml(formatFileSize(doc.size))}</td>
                          <td>
                            <span style="font-size: 12.5px; color: ${statusColor};">
                              ${escapeHtml(doc.status)}
                            </span>
                          </td>
                          <td class="num" style="white-space: nowrap;">
                            <button type="button" class="kf-btn kf-btn-ghost kf-btn-sm" data-view-doc="${escapeHtml(doc.id)}">
                              Details
                            </button>
                            <button type="button" class="kf-btn kf-btn-ghost kf-btn-sm" style="color: var(--status-danger);" data-remove-doc="${escapeHtml(doc.id)}">
                              Remove
                            </button>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            `
        }
      </div>
    </div>
  `;
}

export function bindDocumentsPageEvents(root, state, actions) {
  const uploadBtn = root.querySelector('#kf-docs-upload-btn');
  const uploadInput = root.querySelector('#kf-docs-upload-input');
  if (uploadBtn && uploadInput) {
    uploadBtn.addEventListener('click', () => uploadInput.click());
    uploadInput.addEventListener('change', async (e) => {
      const parsed = await processSelectedFiles(e.target.files);
      if (parsed.length > 0) actions.addDocuments(parsed);
      e.target.value = '';
    });
  }

  const refreshBtn = root.querySelector('#kf-docs-refresh-btn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => actions.syncBackendDocuments());
  }

  const searchInput = root.querySelector('#kf-docs-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      actions.setDocSearchQuery(e.target.value);
    });
  }

  root.querySelectorAll('[data-doc-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setDocTypeFilter(btn.getAttribute('data-doc-filter'));
    });
  });

  root.querySelectorAll('[data-remove-doc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.removeDocument(btn.getAttribute('data-remove-doc'));
    });
  });

  root.querySelectorAll('[data-view-doc]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-view-doc');
      const doc = (state.documents || []).find((d) => d.id === id);
      if (!doc) return;

      if (state.authUser && doc.isBackend) {
        await actions.openBackendDocumentModal(doc);
        return;
      }

      const previewBlock = doc.previewUrl
        ? `<img src="${escapeHtml(doc.previewUrl)}" alt="${escapeHtml(doc.name)}" style="max-width: 100%; max-height: 260px; object-fit: contain; border-radius: 8px; border: 1px solid var(--border-subtle);" />`
        : doc.previewText
        ? `<pre style="white-space: pre-wrap; font-family: var(--font-mono); font-size: 12px; padding: 12px; background: var(--bg-surface-subtle); border-radius: 8px; max-height: 240px; overflow-y: auto; margin: 0;">${escapeHtml(doc.previewText)}</pre>`
        : `<p style="font-size: 13px; color: var(--text-muted);">Binary preview not rendered in frontend-only mode. File metadata is preserved locally.</p>`;

      openModal({
        title: doc.name,
        bodyHtml: `
          <div class="kf-meta-line">
            <span class="font-mono">${escapeHtml(doc.type)}</span>
            <span>·</span>
            <span class="font-mono">${escapeHtml(formatFileSize(doc.size))}</span>
            <span>·</span>
            <span>${escapeHtml(formatDateShort(doc.uploadedAt))}</span>
          </div>
          <p style="font-size: 13.5px; color: var(--text-secondary);">
            Status: <strong style="color: var(--text-primary);">${escapeHtml(doc.status)}</strong>
          </p>
          <p style="font-size: 13.5px; color: var(--text-secondary);">
            ${escapeHtml(doc.summaryNote || 'No automatic extraction performed in frontend-only demo.')}
          </p>
          ${previewBlock}
        `,
      });
    });
  });
}
