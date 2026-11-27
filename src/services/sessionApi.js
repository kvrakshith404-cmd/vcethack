import { apiRequest } from './api.js';

export async function createSession({ title, learningDepth = 'beginner', selectedTool = 'brief-description' }) {
  return apiRequest('/sessions', {
    method: 'POST',
    body: {
      title,
      learning_depth: learningDepth,
      selected_tool: selectedTool,
    },
  });
}

export async function listSessions(page = 1, pageSize = 50) {
  return apiRequest(`/sessions?page=${page}&page_size=${pageSize}`);
}

export async function updateSession(sessionId, payload) {
  return apiRequest(`/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function deleteSession(sessionId) {
  return apiRequest(`/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
}

export async function listSessionMessages(sessionId) {
  return apiRequest(`/sessions/${encodeURIComponent(sessionId)}/messages`);
}
