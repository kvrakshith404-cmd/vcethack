import { apiRequest } from './api.js';

export async function generateQuiz({ documentIds, sessionId = null, difficulty = 'beginner', numQuestions = 5 }) {
  return apiRequest('/learning/generate-quiz', {
    method: 'POST',
    body: {
      document_ids: documentIds,
      session_id: sessionId,
      difficulty,
      num_questions: numQuestions,
    },
  });
}

export async function submitQuiz({ quizId, answers }) {
  return apiRequest('/learning/submit-quiz', {
    method: 'POST',
    body: {
      quiz_id: quizId,
      answers,
    },
  });
}

export async function getLearningProgress() {
  return apiRequest('/learning/progress');
}

export async function saveKnowledge({ title, content, category = 'Learning Notes', sourceReference = '' }) {
  return apiRequest('/learning/save-knowledge', {
    method: 'POST',
    body: {
      title,
      content,
      category,
      source_reference: sourceReference,
    },
  });
}

export async function listSavedKnowledge() {
  return apiRequest('/learning/saved-knowledge');
}

export async function deleteSavedKnowledge(itemId) {
  return apiRequest(`/learning/saved-knowledge/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });
}

export async function submitEffortFeedback({ sessionId = null, selfReportedEffort, feedback = '' }) {
  return apiRequest('/learning/effort-feedback', {
    method: 'POST',
    body: {
      session_id: sessionId,
      self_reported_effort: selfReportedEffort,
      feedback,
    },
  });
}
