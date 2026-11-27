import { escapeHtml, icon } from '../utils/helpers.js';

let toastContainer = null;

function ensureToastRegion() {
  if (!toastContainer || !document.body.contains(toastContainer)) {
    toastContainer = document.createElement('div');
    toastContainer.className = 'kf-toast-region';
    toastContainer.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

export function showToast(message, variant = 'info', duration = 3200) {
  const region = ensureToastRegion();
  const toast = document.createElement('div');
  toast.className = `kf-toast kf-toast-${variant}`;
  toast.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button type="button" class="kf-history-action-btn" aria-label="Dismiss notification">
      ${icon('x', 14)}
    </button>
  `;

  const closeBtn = toast.querySelector('button');
  const remove = () => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  };
  closeBtn.addEventListener('click', remove);
  region.appendChild(toast);
  window.setTimeout(remove, duration);
}

export function openModal({ title, bodyHtml, onMount }) {
  const existing = document.getElementById('kf-active-modal');
  if (existing) existing.remove();

  const backdrop = document.createElement('div');
  backdrop.id = 'kf-active-modal';
  backdrop.className = 'kf-modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.innerHTML = `
    <div class="kf-modal">
      <div class="kf-modal-header">
        <h3 style="font-size: 16px; font-weight: 600;">${escapeHtml(title)}</h3>
        <button type="button" class="kf-icon-btn" id="kf-modal-close" aria-label="Close modal">
          ${icon('x', 18)}
        </button>
      </div>
      <div class="kf-modal-body" id="kf-modal-body">
        ${bodyHtml}
      </div>
    </div>
  `;

  const close = () => {
    document.removeEventListener('keydown', onEsc);
    backdrop.remove();
  };

  const onEsc = (e) => {
    if (e.key === 'Escape') close();
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  backdrop.querySelector('#kf-modal-close').addEventListener('click', close);
  document.addEventListener('keydown', onEsc);
  document.body.appendChild(backdrop);

  if (typeof onMount === 'function') {
    onMount(backdrop.querySelector('#kf-modal-body'), close);
  }
}
