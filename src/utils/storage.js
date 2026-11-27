/**
 * LocalStorage persistence layer for KNOWFLOW AI frontend demo state.
 * Designed so a future backend API adapter can replace these methods cleanly.
 */

const STORAGE_KEY = 'knowflow_ai_state_v1';

export function loadPersistedState(defaults) {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaults);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaults),
      ...parsed,
      preferences: {
        ...defaults.preferences,
        ...(parsed.preferences || {}),
      },
      quizState: {
        ...defaults.quizState,
        ...(parsed.quizState || {}),
      },
    };
  } catch (err) {
    console.warn('Unable to read persisted demo state:', err);
    return structuredClone(defaults);
  }
}

export function savePersistedState(state) {
  try {
    // Strip transient non-serializable fields (like File objects or blob URLs)
    const cleanDocs = (state.documents || []).map((doc) => ({
      id: doc.id,
      name: doc.name,
      type: doc.type,
      size: doc.size,
      uploadedAt: doc.uploadedAt,
      status: doc.status,
      isDemo: Boolean(doc.isDemo),
      previewText: doc.previewText || '',
      summaryNote: doc.summaryNote || '',
      pages: doc.pages || null,
    }));

    const payload = {
      theme: state.theme,
      sidebarCollapsed: state.sidebarCollapsed,
      toolsPanelCollapsed: state.toolsPanelCollapsed,
      learningDepth: state.learningDepth,
      selectedToolId: state.selectedToolId,
      sessions: state.sessions,
      activeSessionId: state.activeSessionId,
      documents: cleanDocs,
      savedKnowledge: state.savedKnowledge,
      completedJourneySteps: state.completedJourneySteps,
      cognitiveEffortRating: state.cognitiveEffortRating,
      quizState: state.quizState,
      learningHistory: state.learningHistory,
      preferences: state.preferences,
    };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('Unable to save demo state to LocalStorage:', err);
  }
}

export function clearPersistedState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.warn('Unable to clear LocalStorage:', err);
  }
}
