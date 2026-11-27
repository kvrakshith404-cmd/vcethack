/**
 * File validation, formatting, and local preview utilities.
 * No external extraction or AI parsing is claimed on local files.
 */

export const SUPPORTED_EXTENSIONS = ['PDF', 'DOCX', 'TXT', 'PNG', 'JPG', 'JPEG'];

export const ACCEPT_GROUPS = {
  documents: '.pdf,.docx,.txt',
  images: '.png,.jpg,.jpeg',
  all: '.pdf,.docx,.txt,.png,.jpg,.jpeg',
};

export function getFileExtension(filename = '') {
  const parts = String(filename).split('.');
  if (parts.length < 2) return '';
  return parts.pop().toUpperCase();
}

export function isSupportedFile(file) {
  const ext = getFileExtension(file?.name || '');
  return SUPPORTED_EXTENSIONS.includes(ext);
}

export function isImageExtension(ext = '') {
  return ['PNG', 'JPG', 'JPEG'].includes(String(ext).toUpperCase());
}

export function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes <= 0) {
    return '—';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

export async function readLocalPreview(file) {
  const ext = getFileExtension(file.name);
  if (ext === 'TXT') {
    try {
      const text = await file.text();
      return {
        previewText: text.slice(0, 1200),
        previewUrl: null,
      };
    } catch {
      return { previewText: '', previewUrl: null };
    }
  }
  if (isImageExtension(ext)) {
    try {
      const previewUrl = URL.createObjectURL(file);
      return { previewText: '', previewUrl };
    } catch {
      return { previewText: '', previewUrl: null };
    }
  }
  return { previewText: '', previewUrl: null };
}
