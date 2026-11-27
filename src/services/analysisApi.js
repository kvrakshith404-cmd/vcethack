import { apiRequest } from './api.js';

export async function askQuestion({
  question,
  documentIds = [],
  sessionId = null,
  learningDepth = 'beginner',
  selectedTool = 'brief-description',
}) {
  return apiRequest('/search/ask', {
    method: 'POST',
    body: {
      question,
      document_ids: documentIds,
      session_id: sessionId,
      learning_depth: learningDepth,
      selected_tool: selectedTool,
    },
  });
}

export async function runDocumentBundle({ documentIds, sessionId = null, learningDepth = 'beginner' }) {
  return apiRequest('/analysis/bundle', {
    method: 'POST',
    body: {
      document_ids: documentIds,
      session_id: sessionId,
      learning_depth: learningDepth,
    },
  });
}

export async function runTopicSkimming({ documentIds, sessionId = null, learningDepth = 'beginner' }) {
  return apiRequest('/analysis/topic-skimming', {
    method: 'POST',
    body: {
      document_ids: documentIds,
      session_id: sessionId,
      learning_depth: learningDepth,
    },
  });
}

export async function generateKnowledgeGraph({ documentIds, sessionId }) {
  return apiRequest('/analysis/knowledge-graph', {
    method: 'POST',
    body: {
      document_ids: documentIds,
      session_id: sessionId,
    },
  });
}

export async function getKnowledgeGraph(sessionId) {
  return apiRequest(`/analysis/knowledge-graph/${encodeURIComponent(sessionId)}`);
}

export async function generateLearningJourney({ documentIds, sessionId = null, learningDepth = 'beginner' }) {
  return apiRequest('/analysis/learning-journey', {
    method: 'POST',
    body: {
      document_ids: documentIds,
      session_id: sessionId,
      learning_depth: learningDepth,
    },
  });
}

export async function runResearchAnalysis(mode, { documentIds, focusQuery = null }) {
  const endpointMap = {
    comparison: '/analysis/research-comparison',
    gaps: '/analysis/research-gaps',
    contradictions: '/analysis/contradictions',
    evidence: '/analysis/evidence',
  };
  const endpoint = endpointMap[mode] || endpointMap.comparison;
  return apiRequest(endpoint, {
    method: 'POST',
    body: {
      document_ids: documentIds,
      focus_query: focusQuery,
    },
  });
}

export async function generateDecisionReport({ documentIds, decisionQuestion }) {
  return apiRequest('/analysis/decision-report', {
    method: 'POST',
    body: {
      document_ids: documentIds,
      decision_question: decisionQuestion,
    },
  });
}

export async function quickAnalyze({
  files = [],
  extractedDocs = null,
  question = '',
  mode = 'overview',
  researchMode = 'comparison',
  learningDepth = 'beginner',
  selectedTool = 'brief-description',
}) {
  if (files && files.length > 0) {
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    formData.append('question', question);
    formData.append('mode', mode);
    formData.append('research_mode', researchMode);
    formData.append('learning_depth', learningDepth);
    formData.append('selected_tool', selectedTool);
    return apiRequest('/quick-analyze', {
      method: 'POST',
      skipAuth: true,
      body: formData,
    });
  }

  return apiRequest('/quick-analyze', {
    method: 'POST',
    skipAuth: true,
    body: {
      extracted_docs: extractedDocs || [],
      question,
      mode,
      research_mode: researchMode,
      learning_depth: learningDepth,
      selected_tool: selectedTool,
    },
  });
}

