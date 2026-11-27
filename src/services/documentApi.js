import { apiRequest } from './api.js';

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest('/documents/upload', {
    method: 'POST',
    body: formData,
  });
}

export async function listDocuments(page = 1, pageSize = 50) {
  return apiRequest(`/documents?page=${page}&page_size=${pageSize}`);
}

export async function getDocumentStatus(documentId) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}/status`);
}

export async function getDocumentContent(documentId) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}/content`);
}

export async function deleteDocument(documentId) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}`, {
    method: 'DELETE',
  });
}

export async function downloadDocumentBlob(documentId) {
  const res = await apiRequest(`/documents/${encodeURIComponent(documentId)}/download`, {
    method: 'GET',
    rawResponse: true,
  });
  return res.blob();
}
