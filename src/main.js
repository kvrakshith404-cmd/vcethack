import './styles/main.css';
import './styles/components.css';
import './styles/workspace.css';
import './styles/responsive.css';

import { destroyKnowledgeGraph3D, resolveGraphDataset } from './components/knowledgeGraph.js';
import { openModal, showToast } from './components/notifications.js';
import { renderSidebar } from './components/sidebar.js';
import { renderToolsPanel } from './components/toolpanel.js';
import {
  DECISION_REPORT_DATA,
  INITIAL_STATE,
  KNOWLEDGE_GRAPH_DATA,
  LEARNING_JOURNEY_DATA,
  QUIZ_QUESTIONS,
  RESEARCH_INSIGHTS_DATA,
  TOOL_CATEGORIES,
  TOPIC_SKIMMING_DATA,
} from './data/demoData.js';
import { bindDocumentsPageEvents, renderDocumentsPage } from './pages/documents.js';
import { bindHomePageEvents, renderHomePage } from './pages/home.js';
import { bindLearningHistoryEvents, renderLearningHistoryPage } from './pages/learningHistory.js';
import { bindResearchWorkspaceEvents, renderResearchWorkspacePage } from './pages/researchWorkspace.js';
import { bindSavedKnowledgePageEvents, renderSavedKnowledgePage } from './pages/savedKnowledge.js';
import { bindSettingsEvents, renderSettingsPage } from './pages/settings.js';
import { bindSkillAnalysisEvents, renderSkillAnalysisPage } from './pages/skillAnalysis.js';
import * as analysisApi from './services/analysisApi.js';
import { checkBackendHealth, clearAccessToken, setOnUnauthorizedHandler } from './services/api.js';
import * as authApi from './services/authApi.js';
import * as documentApi from './services/documentApi.js';
import * as learningApi from './services/learningApi.js';
import * as sessionApi from './services/sessionApi.js';
import { formatFileSize } from './utils/fileUtils.js';
import { escapeHtml, formatDateShort, icon, uid } from './utils/helpers.js';
import { clearPersistedState, loadPersistedState, savePersistedState } from './utils/storage.js';

const persisted = loadPersistedState(INITIAL_STATE);

const ALLOWED_TABS = new Set(['skimming', 'graph', 'overview']);
const ALLOWED_TOOLS = new Set(['topic-skimming', 'brief-description', 'knowledge-graph']);

const state = {
  ...persisted,
  currentPage: 'home',
  selectedToolId: ALLOWED_TOOLS.has(persisted.selectedToolId)
    ? persisted.selectedToolId
    : 'topic-skimming',
  activeWorkspaceTab: ALLOWED_TABS.has(persisted.activeWorkspaceTab)
    ? persisted.activeWorkspaceTab
    : 'skimming',
  draftPrompt: '',
  draftAttachments: [],
  historySearchQuery: '',
  editingSessionId: null,
  mobileSidebarOpen: false,
  toolsPanelCollapsed:
    window.innerWidth <= 1200 ? true : Boolean(persisted.toolsPanelCollapsed),
  selectedGraphNodeId: KNOWLEDGE_GRAPH_DATA.nodes[0].id,
  graphTypeFilter: 'all',
  graphViewMode: persisted.preferences?.defaultGraph3D === false ? '2d' : '3d',
  skimmingPriorityFilter: 'All',
  expandedTopics: ['topic-1', 'topic-2', 'live-topic-0', 'live-topic-1'],
  insightsCategoryFilter: 'All',
  checkedDecisionSteps: [],
  docSearchQuery: '',
  docTypeFilter: 'ALL',
  savedSearchQuery: '',
  savedCategoryFilter: 'All',
  confirmingReset: false,
  authUser: null,
  backendHealth: {
    reachable: false,
    healthy: false,
    ai_configured: false,
  },
  liveOverview: null,
  liveSkimming: null,
  liveGraphData: null,
  liveJourney: null,
  liveInsights: null,
  liveInsightsMode: 'comparison',
  liveDecision: null,
  liveQuiz: null,
  liveQuizAnswers: {},
  liveQuizResult: null,
  liveProgress: null,
  quickExtractedDocs: [],
  quickDocsBySession: {},
  loadingFlags: {},
  backendErrors: {},
};

let renderAbortController = null;

function mapBackendDoc(doc) {
  const statusMap = {
    queued: 'Queued for Extraction...',
    processing: 'Extracting & Indexing...',
    completed: `Indexed (${doc.total_pages || '?'} pp)`,
    failed: doc.processing_error || 'Processing Failed',
  };
  return {
    id: doc.id,
    name: doc.original_filename,
    type: doc.file_type,
    size: doc.file_size,
    uploadedAt: doc.uploaded_at,
    status: statusMap[doc.processing_status] || doc.processing_status,
    processingStatus: doc.processing_status,
    extractedTextStatus: doc.extracted_text_status,
    totalPages: doc.total_pages,
    isDemo: false,
    isBackend: true,
  };
}

function getCompletedBackendDocIds() {
  const completed = (state.documents || []).filter(
    (d) => d.isBackend && d.processingStatus === 'completed'
  );
  const completedSet = new Set(completed.map((d) => d.id));
  const activeSess = (state.sessions || []).find((s) => s.id === state.activeSessionId);
  if (activeSess?.attachedDocIds?.length) {
    const scoped = activeSess.attachedDocIds.filter((id) => completedSet.has(id));
    if (scoped.length > 0) return scoped;
  }
  return completed.map((d) => d.id);
}

function getActiveSessionPrompt() {
  const sess = (state.sessions || []).find((s) => s.id === state.activeSessionId);
  return sess?.prompt || sess?.title || 'Synthesize key concepts and evidence from my uploaded documents.';
}

function clearLiveWorkspaceOutputs(clearQuickDocs = true) {
  state.liveOverview = null;
  state.liveSkimming = null;
  state.liveGraphData = null;
  state.liveJourney = null;
  state.liveInsights = null;
  state.liveDecision = null;
  if (clearQuickDocs) {
    state.quickExtractedDocs = [];
  }
  state.backendErrors = {};
}

function applyDocumentTheme() {
  const root = document.documentElement;
  root.classList.toggle('dark', state.theme === 'dark');
  root.classList.toggle('reduced-motion', Boolean(state.preferences?.reducedMotion));
}

function persist() {
  savePersistedState(state);
}

function findTool(toolId) {
  for (const cat of TOOL_CATEGORIES) {
    const tool = cat.tools.find((t) => t.id === toolId);
    if (tool) return tool;
  }
  return null;
}

function getBreadcrumbLabel() {
  switch (state.currentPage) {
    case 'workspace': {
      const sess = (state.sessions || []).find((s) => s.id === state.activeSessionId);
      return sess ? `Research Workspace · ${sess.title}` : 'Research Workspace';
    }
    case 'documents':
      return 'My Documents';
    case 'saved':
      return 'Saved Knowledge';
    case 'settings':
      return 'Settings';
    case 'home':
    default:
      return 'Explore · New Knowledge Session';
  }
}

function hasAnalyzableDocs() {
  return Boolean(
    (state.authUser && getCompletedBackendDocIds().length > 0) ||
      (state.quickExtractedDocs && state.quickExtractedDocs.length > 0)
  );
}

const actions = {
  navigate(page) {
    state.currentPage = page;
    state.mobileSidebarOpen = false;
    state.confirmingReset = false;
    renderApp();
  },

  toggleSidebarCollapse() {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    persist();
    renderApp();
  },

  toggleMobileSidebar(open) {
    state.mobileSidebarOpen = Boolean(open);
    if (open && window.innerWidth <= 1200) {
      state.toolsPanelCollapsed = true;
    }
    renderApp();
  },

  toggleToolsPanel() {
    state.toolsPanelCollapsed = !state.toolsPanelCollapsed;
    if (!state.toolsPanelCollapsed && window.innerWidth <= 1024) {
      state.mobileSidebarOpen = false;
    }
    persist();
    renderApp();
  },

  setTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    applyDocumentTheme();
    persist();
    renderApp();
  },

  toggleTheme() {
    actions.setTheme(state.theme === 'dark' ? 'light' : 'dark');
  },

  setLearningDepth(depth) {
    state.learningDepth = depth;
    persist();
    if (state.currentPage === 'workspace' && hasAnalyzableDocs()) {
      void actions.runLiveBundle({
        question: getActiveSessionPrompt(),
        targetTab: state.activeWorkspaceTab || 'skimming',
      });
      return;
    }
    renderApp();
  },

  selectTool(toolId) {
    state.selectedToolId = toolId;
    const tool = findTool(toolId);
    if (tool) {
      if (tool.targetTab) {
        if (state.currentPage === 'workspace') {
          actions.setWorkspaceTab(tool.targetTab);
        } else if (hasAnalyzableDocs()) {
          state.currentPage = 'workspace';
          actions.setWorkspaceTab(tool.targetTab);
        } else {
          state.activeWorkspaceTab = tool.targetTab;
        }
      }
      showToast(`Selected tool: ${tool.name}`);
    }
    if (window.innerWidth <= 1200) {
      state.toolsPanelCollapsed = true;
    }
    persist();
    renderApp();
  },

  startNewChat() {
    state.currentPage = 'home';
    state.activeSessionId = null;
    state.draftPrompt = '';
    state.draftAttachments = [];
    state.mobileSidebarOpen = false;
    renderApp();
  },

  setDraftPrompt(val) {
    state.draftPrompt = val;
  },

  async addDraftAttachments(files) {
    if (!files || files.length === 0) return;

    const tool = findTool(state.selectedToolId);
    const targetTab = tool?.targetTab === 'graph' ? 'graph' : 'skimming';
    const fileLabel = files.map((f) => f.name).join(', ');
    const autoPrompt =
      state.draftPrompt.trim() ||
      `Summarize, highlight main topics, and map the 3D knowledge roadmap for ${fileLabel}.`;

    if (state.authUser) {
      const uploadedDocs = await actions.addDocuments(files, { autoAnalyze: false });
      const readyDocIds = (uploadedDocs || [])
        .filter((d) => d.processingStatus === 'completed')
        .map((d) => d.id);

      if (!readyDocIds.length) {
        // Still attach or let error toast inform the user (e.g. >100 pages)
        renderApp();
        return;
      }

      clearLiveWorkspaceOutputs();
      try {
        const created = await sessionApi.createSession({
          title: files.length === 1 ? files[0].name : `${files[0].name} (+${files.length - 1})`,
          learningDepth: state.learningDepth,
          selectedTool: state.selectedToolId || 'topic-skimming',
        });
        const newSession = {
          id: created.id,
          title: created.title,
          prompt: autoPrompt,
          depth: created.learning_depth,
          toolId: created.selected_tool,
          activeTab: targetTab,
          attachments: uploadedDocs.map((a) => a.name),
          attachedDocIds: readyDocIds,
          createdAt: created.created_at,
          isBackend: true,
        };
        state.sessions = [newSession, ...(state.sessions || [])];
        state.activeSessionId = newSession.id;
        state.activeWorkspaceTab = targetTab;
        state.currentPage = 'workspace';
        state.draftPrompt = '';
        state.draftAttachments = [];
        renderApp();

        await actions.runLiveBundle({
          docIds: readyDocIds,
          sessionId: newSession.id,
          question: autoPrompt,
          targetTab,
        });
      } catch (err) {
        showToast(err.message || 'Unable to analyze uploaded file.', 'danger', 4500);
      }
      return;
    }

    // Guest instant auto-analysis
    const readyAttachments = files.map((f) => ({
      ...f,
      status: 'Analyzing...',
    }));
    const existingNames = new Set((state.documents || []).map((d) => d.name));
    const freshDocs = readyAttachments.filter((f) => !existingNames.has(f.name));
    if (freshDocs.length > 0) {
      state.documents = [...freshDocs, ...(state.documents || [])];
    }

    const rawFiles = readyAttachments.map((a) => a.rawFile).filter(Boolean);
    const newSession = {
      id: uid('sess'),
      title: files.length === 1 ? files[0].name : `${files[0].name} (+${files.length - 1})`,
      prompt: autoPrompt,
      depth: state.learningDepth,
      toolId: state.selectedToolId || 'topic-skimming',
      activeTab: targetTab,
      attachments: readyAttachments.map((a) => a.name),
      createdAt: new Date().toISOString(),
    };

    state.sessions = [newSession, ...(state.sessions || [])];
    state.activeSessionId = newSession.id;
    state.activeWorkspaceTab = targetTab;
    state.currentPage = 'workspace';
    state.draftPrompt = '';
    state.draftAttachments = [];
    clearLiveWorkspaceOutputs(true);
    persist();

    await actions.runLiveBundle({
      rawFiles,
      sessionId: newSession.id,
      question: autoPrompt,
      targetTab,
    });
  },

  removeDraftAttachment(id) {
    state.draftAttachments = (state.draftAttachments || []).filter((f) => f.id !== id);
    renderApp();
  },

  applySuggestion(item) {
    state.draftPrompt = item.text;
    if (item.recommendedTool) {
      state.selectedToolId = item.recommendedTool;
    }
    if (item.recommendedTab) {
      state.activeWorkspaceTab = item.recommendedTab;
    }
    renderApp();
  },

  async submitPrompt() {
    const attached = [...(state.draftAttachments || [])];
    const explicitPrompt = state.draftPrompt.trim();
    const promptText =
      explicitPrompt ||
      `Summarize, highlight main topics, and map the 3D knowledge graph${attached.length ? ` for ${attached.map((a) => a.name).join(', ')}` : ''}.`;

    const tool = findTool(state.selectedToolId);
    let targetTab = tool?.targetTab || 'skimming';

    const lower = promptText.toLowerCase();
    if (lower.includes('graph') || lower.includes('roadmap') || lower.includes('connect') || lower.includes('3d')) {
      targetTab = 'graph';
    } else if (lower.includes('topic') || lower.includes('skim') || lower.includes('summar') || lower.includes('highlight')) {
      targetTab = 'skimming';
    } else if (explicitPrompt) {
      targetTab = 'overview';
    }

    if (state.authUser) {
      clearLiveWorkspaceOutputs();
      try {
        const attachedDocIds = attached.filter((a) => a.isBackend && a.id).map((a) => a.id);
        const created = await sessionApi.createSession({
          title: promptText.length > 48 ? `${promptText.slice(0, 48)}…` : promptText,
          learningDepth: state.learningDepth,
          selectedTool: state.selectedToolId,
        });
        const newSession = {
          id: created.id,
          title: created.title,
          prompt: promptText,
          depth: created.learning_depth,
          toolId: created.selected_tool,
          activeTab: targetTab,
          attachments: attached.map((a) => a.name),
          attachedDocIds,
          createdAt: created.created_at,
          isBackend: true,
        };
        state.sessions = [newSession, ...(state.sessions || [])];
        state.activeSessionId = newSession.id;
        state.activeWorkspaceTab = targetTab;
        state.currentPage = 'workspace';
        state.draftPrompt = '';
        state.draftAttachments = [];
        renderApp();

        if (targetTab === 'overview') {
          await Promise.all([
            actions.runLiveOverviewRag(promptText),
            actions.runLiveBundle({ docIds: attachedDocIds, sessionId: newSession.id, question: promptText, targetTab }),
          ]);
        } else {
          await actions.runLiveBundle({
            docIds: attachedDocIds,
            sessionId: newSession.id,
            question: promptText,
            targetTab,
          });
        }
      } catch (err) {
        showToast(err.message || 'Unable to start research session.', 'danger', 4500);
      }
      return;
    }

    const rawFiles = attached.map((a) => a.rawFile).filter(Boolean);
    const newSession = {
      id: uid('sess'),
      title: promptText.length > 48 ? `${promptText.slice(0, 48)}…` : promptText,
      prompt: promptText,
      depth: state.learningDepth,
      toolId: state.selectedToolId,
      activeTab: targetTab,
      attachments: attached.map((a) => a.name),
      createdAt: new Date().toISOString(),
    };

    state.sessions = [newSession, ...(state.sessions || [])];
    state.activeSessionId = newSession.id;
    state.activeWorkspaceTab = targetTab;
    state.currentPage = 'workspace';
    state.draftPrompt = '';
    state.draftAttachments = [];

    if (rawFiles.length > 0) {
      clearLiveWorkspaceOutputs(true);
      persist();
      await actions.runLiveBundle({
        rawFiles,
        sessionId: newSession.id,
        question: promptText,
        targetTab,
      });
      if (targetTab === 'overview') {
        await actions.runLiveOverviewRag(promptText);
      }
      return;
    }

    clearLiveWorkspaceOutputs(true);
    persist();
    renderApp();
  },

  async openSession(sessionId) {
    const sess = (state.sessions || []).find((s) => s.id === sessionId);
    if (!sess) return;
    state.activeSessionId = sess.id;
    state.activeWorkspaceTab = ALLOWED_TABS.has(sess.activeTab) ? sess.activeTab : 'skimming';
    if (sess.toolId && ALLOWED_TOOLS.has(sess.toolId)) state.selectedToolId = sess.toolId;
    if (sess.depth) state.learningDepth = sess.depth;
    state.currentPage = 'workspace';
    state.mobileSidebarOpen = false;

    if (state.authUser && sess.isBackend) {
      clearLiveWorkspaceOutputs();
      renderApp();
      try {
        const [msgs, graph] = await Promise.all([
          sessionApi.listSessionMessages(sess.id),
          analysisApi.getKnowledgeGraph(sess.id).catch(() => null),
        ]);
        const lastUser = [...msgs].reverse().find((m) => m.role === 'user');
        const lastAssistant = [...msgs].reverse().find((m) => m.role === 'assistant');
        if (lastUser) sess.prompt = lastUser.content;
        if (lastAssistant) {
          state.liveOverview = {
            answer: lastAssistant.content,
            direct_evidence: [],
            ai_interpretations: [],
            sources: lastAssistant.sources || [],
            evidence_coverage: `${(lastAssistant.sources || []).length} persisted source citations`,
          };
        }
        if (graph && graph.nodes?.length) {
          state.liveGraphData = graph;
          state.selectedGraphNodeId = graph.nodes[0].id;
        }
      } catch (err) {
        state.backendErrors.overview = err.message;
      }
      renderApp();
      return;
    }

    if (!state.authUser) {
      clearLiveWorkspaceOutputs(true);
      state.quickExtractedDocs = state.quickDocsBySession?.[sess.id] || [];
      persist();
      renderApp();
      if (state.quickExtractedDocs.length > 0) {
        void actions.runLiveBundle({
          sessionId: sess.id,
          question: sess.prompt,
          targetTab: state.activeWorkspaceTab,
        });
      }
      return;
    }

    persist();
    renderApp();
  },

  startRenameSession(sessionId) {
    state.editingSessionId = sessionId;
    renderApp();
    const input = document.querySelector(`[data-rename-input="${sessionId}"]`);
    if (input) {
      input.focus();
      input.select();
    }
  },

  async commitRenameSession(sessionId, newTitle) {
    const trimmed = (newTitle || '').trim();
    if (trimmed) {
      if (state.authUser) {
        try {
          await sessionApi.updateSession(sessionId, { title: trimmed });
        } catch (err) {
          showToast(err.message || 'Failed to rename session on server.', 'danger');
        }
      }
      state.sessions = (state.sessions || []).map((s) =>
        s.id === sessionId ? { ...s, title: trimmed } : s
      );
      if (!state.authUser) persist();
    }
    state.editingSessionId = null;
    renderApp();
  },

  async deleteSession(sessionId) {
    if (state.authUser) {
      try {
        await sessionApi.deleteSession(sessionId);
      } catch (err) {
        showToast(err.message || 'Unable to delete session.', 'danger');
        return;
      }
    }
    state.sessions = (state.sessions || []).filter((s) => s.id !== sessionId);
    if (state.activeSessionId === sessionId) {
      state.activeSessionId = null;
      if (state.currentPage === 'workspace') {
        state.currentPage = 'home';
      }
    }
    if (!state.authUser) persist();
    renderApp();
    showToast('Session removed from history.');
  },

  setWorkspaceTab(tab) {
    const safeTab = ALLOWED_TABS.has(tab) ? tab : 'skimming';
    state.activeWorkspaceTab = safeTab;
    if (state.activeSessionId) {
      state.sessions = (state.sessions || []).map((s) =>
        s.id === state.activeSessionId ? { ...s, activeTab: safeTab } : s
      );
      persist();
    }
    renderApp();

    if (!hasAnalyzableDocs()) return;

    if (safeTab === 'overview' && !state.liveOverview && !state.loadingFlags?.overview) {
      void actions.runLiveOverviewRag();
    } else if (safeTab === 'skimming' && !state.liveSkimming && !state.loadingFlags?.skimming) {
      void actions.runLiveTopicSkimming();
    } else if (safeTab === 'graph' && !state.liveGraphData && !state.loadingFlags?.graph) {
      void actions.runLiveKnowledgeGraph();
    }
  },

  setSkimmingFilter(filter) {
    state.skimmingPriorityFilter = filter;
    renderApp();
  },

  toggleTopicExpanded(topicId) {
    const set = new Set(state.expandedTopics || []);
    if (set.has(topicId)) set.delete(topicId);
    else set.add(topicId);
    state.expandedTopics = Array.from(set);
    renderApp();
  },

  expandAllTopics(expand) {
    if (!expand) {
      state.expandedTopics = [];
      renderApp();
      return;
    }
    const liveTopics = (state.liveSkimming?.topics || []).map((_, idx) => `live-topic-${idx}`);
    state.expandedTopics = liveTopics.length > 0 ? liveTopics : TOPIC_SKIMMING_DATA.map((t) => t.id);
    renderApp();
  },

  setGraphFilter(filter) {
    state.graphTypeFilter = filter;
    renderApp();
  },

  setGraphMode(mode) {
    state.graphViewMode = mode;
    renderApp();
  },

  selectGraphNode(nodeId, reRender = true) {
    state.selectedGraphNodeId = nodeId;
    if (reRender) renderApp();
  },

  toggleJourneyStep(stepId) {
    const set = new Set(state.completedJourneySteps || []);
    const nowDone = !set.has(stepId);
    if (nowDone) set.add(stepId);
    else set.delete(stepId);
    state.completedJourneySteps = Array.from(set);

    if (nowDone) {
      const step = LEARNING_JOURNEY_DATA.find((s) => s.id === stepId);
      if (step) {
        state.learningHistory = [
          {
            id: uid('lh'),
            type: 'journey',
            title: `Completed ${step.stage}: ${step.title}`,
            detail: `Learning Journey · ${step.duration}`,
            timestamp: new Date().toISOString(),
          },
          ...(state.learningHistory || []),
        ].slice(0, 25);
      }
    }

    persist();
    renderApp();
  },

  setInsightsFilter(cat) {
    state.insightsCategoryFilter = cat;
    renderApp();
  },

  toggleDecisionStep(id) {
    const set = new Set(state.checkedDecisionSteps || []);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    state.checkedDecisionSteps = Array.from(set);
    renderApp();
  },

  async saveCustomItem({ category, title, content, source }) {
    if (state.authUser) {
      try {
        const saved = await learningApi.saveKnowledge({
          title,
          content,
          category,
          sourceReference: source || '',
        });
        state.savedKnowledge = [
          {
            id: saved.id,
            category: saved.category,
            title: saved.title,
            content: saved.content,
            source: saved.source_reference,
            savedAt: saved.created_at,
            isBackend: true,
          },
          ...(state.savedKnowledge || []),
        ];
        showToast(`Saved "${title}" to Saved Knowledge.`);
        if (state.currentPage === 'saved') renderApp();
      } catch (err) {
        showToast(err.message || 'Failed to save knowledge item.', 'danger');
      }
      return;
    }

    const exists = (state.savedKnowledge || []).some(
      (i) => i.title === title && i.category === category
    );
    if (exists) {
      showToast('Already saved in Saved Knowledge.');
      return;
    }
    state.savedKnowledge = [
      {
        id: uid('saved'),
        category,
        title,
        content,
        source,
        savedAt: new Date().toISOString(),
      },
      ...(state.savedKnowledge || []),
    ];
    persist();
    showToast(`Saved "${title}" to Saved Knowledge.`);
  },

  saveTopic(topicId) {
    if (String(topicId).startsWith('live-topic-')) {
      const idx = Number(String(topicId).replace('live-topic-', ''));
      const liveTopic = state.liveSkimming?.topics?.[idx];
      if (!liveTopic) return;
      actions.saveCustomItem({
        category: 'Topics',
        title: `${liveTopic.title || `Topic ${idx + 1}`} (${liveTopic.page_range || 'pp.'})`,
        content: liveTopic.summary || (liveTopic.highlights || []).join(' '),
        source: `Summary & Skimming · ${liveTopic.priority || 'Medium'} Priority`,
      });
      return;
    }
    const topic = TOPIC_SKIMMING_DATA.find((t) => t.id === topicId);
    if (!topic) return;
    actions.saveCustomItem({
      category: 'Topics',
      title: `${topic.number}: ${topic.title} (pp. ${topic.pages})`,
      content: topic.description,
      source: `Topic Skimming · ${topic.priority} Priority`,
    });
  },

  saveGraphNode(nodeId) {
    const { nodes } = resolveGraphDataset(state);
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;
    actions.saveCustomItem({
      category: 'Graph Concepts',
      title: `${node.label} (${node.typeLabel})`,
      content: node.summary,
      source: `Knowledge Graph · ${node.pages}`,
    });
  },

  saveJourneyNote(stepId) {
    const step = LEARNING_JOURNEY_DATA.find((s) => s.id === stepId);
    if (!step) return;
    actions.saveCustomItem({
      category: 'Learning Notes',
      title: `${step.stage}: ${step.title}`,
      content: `${step.description} Key Takeaway: ${step.keyTakeaway}`,
      source: 'Learning Journey',
    });
  },

  saveInsight(insightId) {
    const item = RESEARCH_INSIGHTS_DATA.find((i) => i.id === insightId);
    if (!item) return;
    actions.saveCustomItem({
      category: 'Insights',
      title: item.title,
      content: item.content,
      source: item.reference,
    });
  },

  saveDecisionBrief() {
    actions.saveCustomItem({
      category: 'Decisions',
      title: 'Architecture Recommendation: Hybrid RAG + Knowledge Graph',
      content: DECISION_REPORT_DATA.simulatedRecommendations.join(' '),
      source: `Decision Report · ${DECISION_REPORT_DATA.confidenceLabel}`,
    });
  },

  async addDocuments(docs, { autoAnalyze = true } = {}) {
    if (!state.authUser) {
      const nextDocs = docs.map((d) => ({
        ...d,
        status: autoAnalyze ? 'Auto-Analyzing...' : d.status,
      }));
      state.documents = [...nextDocs, ...(state.documents || [])];
      persist();
      if (autoAnalyze) {
        const rawFiles = docs.map((d) => d.rawFile).filter(Boolean);
        if (rawFiles.length > 0) {
          const newSession = {
            id: uid('sess'),
            title: docs.length === 1 ? docs[0].name : `${docs[0].name} (+${docs.length - 1})`,
            prompt: `Summarize, highlight main topics, and map the 3D knowledge roadmap for ${docs.map((d) => d.name).join(', ')}.`,
            depth: state.learningDepth,
            toolId: 'topic-skimming',
            activeTab: 'skimming',
            attachments: docs.map((d) => d.name),
            createdAt: new Date().toISOString(),
          };
          state.sessions = [newSession, ...(state.sessions || [])];
          state.activeSessionId = newSession.id;
          state.activeWorkspaceTab = 'skimming';
          state.currentPage = 'workspace';
          clearLiveWorkspaceOutputs(true);
          persist();
          await actions.runLiveBundle({
            rawFiles,
            sessionId: newSession.id,
            question: newSession.prompt,
            targetTab: 'skimming',
          });
          return nextDocs;
        }
      }
      renderApp();
      showToast(`Added ${docs.length} document${docs.length > 1 ? 's' : ''}.`);
      return nextDocs;
    }

    state.backendErrors.documents = null;
    const uploadedResults = [];
    await Promise.all(
      docs
        .filter((item) => item.rawFile)
        .map(async (item) => {
          try {
            const uploaded = await documentApi.uploadDocument(item.rawFile);
            const mapped = mapBackendDoc(uploaded);
            uploadedResults.push(mapped);
            state.documents = [mapped, ...(state.documents || []).filter((d) => d.id !== mapped.id)];
            renderApp();
            if (mapped.processingStatus === 'completed') {
              showToast(`Analyzed & ready: "${mapped.name}" (${mapped.totalPages || 1} pp).`);
            } else {
              showToast(`Uploaded "${mapped.name}". Extracting...`);
              actions.pollDocumentStatus(mapped.id);
            }
          } catch (err) {
            state.backendErrors.documents = err.message;
            showToast(err.message || `Upload failed for ${item.name}`, 'danger', 4500);
            renderApp();
          }
        })
    );

    if (autoAnalyze && uploadedResults.some((d) => d.processingStatus === 'completed')) {
      const readyIds = uploadedResults.filter((d) => d.processingStatus === 'completed').map((d) => d.id);
      try {
        const created = await sessionApi.createSession({
          title: uploadedResults.length === 1 ? uploadedResults[0].name : `${uploadedResults[0].name} (+${uploadedResults.length - 1})`,
          learningDepth: state.learningDepth,
          selectedTool: 'topic-skimming',
        });
        const newSession = {
          id: created.id,
          title: created.title,
          prompt: `Summarize, highlight main topics, and map the 3D knowledge graph for ${uploadedResults.map((d) => d.name).join(', ')}.`,
          depth: created.learning_depth,
          toolId: created.selected_tool,
          activeTab: 'skimming',
          attachments: uploadedResults.map((d) => d.name),
          attachedDocIds: readyIds,
          createdAt: created.created_at,
          isBackend: true,
        };
        state.sessions = [newSession, ...(state.sessions || [])];
        state.activeSessionId = newSession.id;
        state.activeWorkspaceTab = 'skimming';
        state.currentPage = 'workspace';
        clearLiveWorkspaceOutputs();
        renderApp();
        await actions.runLiveBundle({
          docIds: readyIds,
          sessionId: newSession.id,
          question: newSession.prompt,
          targetTab: 'skimming',
        });
      } catch (err) {
        showToast(err.message || 'Unable to run post-upload analysis.', 'danger', 4500);
      }
    }

    return uploadedResults;
  },

  async pollDocumentStatus(documentId) {
    for (let attempt = 0; attempt < 25; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
      if (!state.authUser) return;
      try {
        const statusRes = await documentApi.getDocumentStatus(documentId);
        state.documents = (state.documents || []).map((d) =>
          d.id === documentId
            ? mapBackendDoc({
                id: d.id,
                original_filename: d.name,
                file_type: d.type,
                file_size: d.size,
                uploaded_at: d.uploadedAt,
                processing_status: statusRes.processing_status,
                processing_error: statusRes.processing_error,
                extracted_text_status: statusRes.extracted_text_status,
                total_pages: statusRes.total_pages,
              })
            : d
        );
        renderApp();
        if (statusRes.processing_status === 'completed') {
          showToast('Document extracted and indexed.', 'info');
          return;
        }
        if (statusRes.processing_status === 'failed') {
          showToast(statusRes.processing_error || 'Document processing failed.', 'danger', 4500);
          return;
        }
      } catch {
        return;
      }
    }
  },

  async openBackendDocumentModal(doc) {
    try {
      const content = await documentApi.getDocumentContent(doc.id);
      const previewPages = (content.pages || [])
        .slice(0, 6)
        .map(
          (p) =>
            `<div style="margin-bottom: 10px;"><div class="font-mono" style="font-size: 11.5px; color: var(--text-muted); margin-bottom: 4px;">Page ${p.page_number}</div><pre style="white-space: pre-wrap; font-family: var(--font-mono); font-size: 12px; padding: 10px; background: var(--bg-surface-subtle); border-radius: 8px; margin: 0;">${escapeHtml(p.extracted_text.slice(0, 1200))}</pre></div>`
        )
        .join('');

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
          <div style="display: flex; justify-content: flex-end; margin-bottom: 8px;">
            <button type="button" class="kf-btn kf-btn-secondary kf-btn-sm" id="kf-download-backend-doc">Download Original</button>
          </div>
          <div style="max-height: 300px; overflow-y: auto;">
            ${previewPages || '<p style="font-size: 13px; color: var(--text-muted);">No extracted text pages available yet.</p>'}
          </div>
        `,
        onMount(bodyEl) {
          const dlBtn = bodyEl.querySelector('#kf-download-backend-doc');
          if (dlBtn) {
            dlBtn.addEventListener('click', async () => {
              try {
                const blob = await documentApi.downloadDocumentBlob(doc.id);
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = doc.name;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
              } catch (err) {
                showToast(err.message || 'Download failed.', 'danger');
              }
            });
          }
        },
      });
    } catch (err) {
      showToast(err.message || 'Unable to load document content.', 'danger');
    }
  },

  async removeDocument(docId) {
    const doc = (state.documents || []).find((d) => d.id === docId);
    if (state.authUser && doc?.isBackend) {
      try {
        await documentApi.deleteDocument(docId);
      } catch (err) {
        showToast(err.message || 'Failed to delete document.', 'danger');
        return;
      }
    }
    state.documents = (state.documents || []).filter((d) => d.id !== docId);
    if (!state.authUser) persist();
    renderApp();
    showToast('Document removed.');
  },

  setDocSearchQuery(q) {
    state.docSearchQuery = q;
    renderApp();
  },

  setDocTypeFilter(filter) {
    state.docTypeFilter = filter;
    renderApp();
  },

  setSavedSearchQuery(q) {
    state.savedSearchQuery = q;
    renderApp();
  },

  setSavedCategoryFilter(cat) {
    state.savedCategoryFilter = cat;
    renderApp();
  },

  async removeSavedItem(id) {
    const item = (state.savedKnowledge || []).find((i) => i.id === id);
    if (state.authUser && item?.isBackend) {
      try {
        await learningApi.deleteSavedKnowledge(id);
      } catch (err) {
        showToast(err.message || 'Failed to delete saved item.', 'danger');
        return;
      }
    }
    state.savedKnowledge = (state.savedKnowledge || []).filter((i) => i.id !== id);
    if (!state.authUser) persist();
    renderApp();
    showToast('Removed saved item.');
  },

  async setCognitiveEffort(val) {
    state.cognitiveEffortRating = val;
    if (state.authUser) {
      try {
        await learningApi.submitEffortFeedback({
          sessionId: state.activeSessionId || null,
          selfReportedEffort: val,
        });
        await actions.syncBackendProgress();
        showToast(`Recorded user-reported effort (${val}/5).`);
      } catch (err) {
        showToast(err.message || 'Failed to record effort feedback.', 'danger');
      }
    } else {
      persist();
    }
    renderApp();
  },

  selectQuizAnswer(qId, optIdx) {
    if (state.authUser) {
      if (state.liveQuizResult) return;
      state.liveQuizAnswers = {
        ...(state.liveQuizAnswers || {}),
        [qId]: optIdx,
      };
      renderApp();
      return;
    }

    if (state.quizState.submitted) return;
    state.quizState = {
      ...state.quizState,
      answers: {
        ...(state.quizState.answers || {}),
        [qId]: optIdx,
      },
    };
    persist();
    renderApp();
  },

  async generateLiveQuiz() {
    const docIds = getCompletedBackendDocIds();
    if (!docIds.length) {
      state.backendErrors.quiz = 'Upload and complete processing for at least one document before generating a quiz.';
      renderApp();
      return;
    }
    state.loadingFlags.quiz = true;
    state.backendErrors.quiz = null;
    renderApp();
    try {
      const quiz = await learningApi.generateQuiz({
        documentIds: docIds,
        sessionId: state.activeSessionId || null,
        difficulty: state.learningDepth,
        numQuestions: 5,
      });
      state.liveQuiz = quiz;
      state.liveQuizAnswers = {};
      state.liveQuizResult = null;
    } catch (err) {
      state.backendErrors.quiz = err.message;
      showToast(err.message || 'Quiz generation failed.', 'danger', 4500);
    } finally {
      state.loadingFlags.quiz = false;
      renderApp();
    }
  },

  async submitQuiz() {
    if (state.authUser && state.liveQuiz) {
      state.backendErrors.quiz = null;
      try {
        const result = await learningApi.submitQuiz({
          quizId: state.liveQuiz.id,
          answers: state.liveQuizAnswers || {},
        });
        state.liveQuizResult = result;
        await actions.syncBackendProgress();
        showToast(`Quiz graded: ${result.score}/${result.total_questions} (${result.percentage}%)`);
      } catch (err) {
        state.backendErrors.quiz = err.message;
        showToast(err.message || 'Quiz submission failed.', 'danger', 4500);
      }
      renderApp();
      return;
    }

    let correct = 0;
    QUIZ_QUESTIONS.forEach((q) => {
      if (state.quizState.answers[q.id] === q.correctIndex) correct += 1;
    });
    state.quizState = {
      ...state.quizState,
      submitted: true,
      score: correct,
      attempts: [
        { score: correct, total: QUIZ_QUESTIONS.length, timestamp: new Date().toISOString() },
        ...(state.quizState.attempts || []),
      ],
    };
    state.learningHistory = [
      {
        id: uid('lh'),
        type: 'quiz',
        title: `Completed Understanding Check (${correct}/${QUIZ_QUESTIONS.length})`,
        detail: 'Skill Analysis · Simulated Assessment',
        timestamp: new Date().toISOString(),
      },
      ...(state.learningHistory || []),
    ].slice(0, 25);
    persist();
    renderApp();
  },

  resetQuiz() {
    state.quizState = {
      ...state.quizState,
      answers: {},
      submitted: false,
      score: null,
    };
    persist();
    renderApp();
  },

  async askFollowUp(question) {
    const trimmed = (question || '').trim();
    if (!trimmed) return;
    if (state.activeSessionId) {
      state.sessions = (state.sessions || []).map((s) =>
        s.id === state.activeSessionId ? { ...s, prompt: trimmed } : s
      );
    }
    state.activeWorkspaceTab = 'overview';
    await actions.runLiveOverviewRag(trimmed);
  },

  async runLiveBundle({ rawFiles = null, docIds = null, sessionId = null, question = '', targetTab = 'skimming' } = {}) {
    const useQuick = !state.authUser;
    const resolvedDocIds = docIds || getCompletedBackendDocIds();
    const hasQuickInputs = Boolean((rawFiles && rawFiles.length > 0) || state.quickExtractedDocs?.length);
    if (useQuick && !hasQuickInputs) return;
    if (!useQuick && !resolvedDocIds.length) return;

    state.loadingFlags.skimming = true;
    state.loadingFlags.graph = true;
    state.backendErrors.skimming = null;
    state.backendErrors.graph = null;
    renderApp();

    try {
      if (useQuick) {
        const res = await analysisApi.quickAnalyze({
          files: rawFiles && rawFiles.length ? rawFiles : undefined,
          extractedDocs: rawFiles && rawFiles.length ? undefined : state.quickExtractedDocs,
          question: question || getActiveSessionPrompt(),
          mode: 'bundle',
          learningDepth: state.learningDepth,
          selectedTool: state.selectedToolId || 'topic-skimming',
        });
        state.quickExtractedDocs = res.extracted_docs || state.quickExtractedDocs || [];
        if (sessionId || state.activeSessionId) {
          const sid = sessionId || state.activeSessionId;
          state.quickDocsBySession = {
            ...(state.quickDocsBySession || {}),
            [sid]: state.quickExtractedDocs,
          };
        }
        // Update document status in local list
        const extractedNames = new Map((state.quickExtractedDocs || []).map((d) => [d.filename, d.total_pages]));
        state.documents = (state.documents || []).map((doc) =>
          extractedNames.has(doc.name)
            ? { ...doc, status: `Analyzed (${extractedNames.get(doc.name)} pp)` }
            : doc
        );
        state.liveSkimming = res.result?.skimming || null;
        state.liveGraphData = res.result?.graph || null;
      } else {
        const res = await analysisApi.runDocumentBundle({
          documentIds: resolvedDocIds,
          sessionId: sessionId || state.activeSessionId || null,
          learningDepth: state.learningDepth,
        });
        state.liveSkimming = res.skimming || null;
        state.liveGraphData = res.graph || null;
      }

      const topicCount = state.liveSkimming?.topics?.length || 0;
      state.expandedTopics = Array.from({ length: Math.min(topicCount, 3) }, (_, i) => `live-topic-${i}`);
      if (state.liveGraphData?.nodes?.length) {
        state.selectedGraphNodeId = state.liveGraphData.nodes[0].id;
      }
      if (targetTab && ALLOWED_TABS.has(targetTab)) {
        state.activeWorkspaceTab = targetTab;
      }
      persist();
    } catch (err) {
      const msg = err.message || 'Document analysis failed.';
      state.backendErrors.skimming = msg;
      state.backendErrors.graph = msg;
      // Remove invalid quick docs if >100 pages rejected
      if (msg.toLowerCase().includes('100 pages')) {
        state.quickExtractedDocs = [];
      }
      showToast(msg, 'danger', 5500);
    } finally {
      state.loadingFlags.skimming = false;
      state.loadingFlags.graph = false;
      renderApp();
    }
  },

  async runLiveOverviewRag(explicitQuestion = null) {
    const question = explicitQuestion || getActiveSessionPrompt();
    state.loadingFlags.overview = true;
    state.backendErrors.overview = null;
    renderApp();
    try {
      if (!state.authUser && state.quickExtractedDocs?.length) {
        const res = await analysisApi.quickAnalyze({
          extractedDocs: state.quickExtractedDocs,
          question,
          mode: 'overview',
          learningDepth: state.learningDepth,
          selectedTool: state.selectedToolId,
        });
        state.liveOverview = res.result;
      } else {
        const docIds = getCompletedBackendDocIds();
        const res = await analysisApi.askQuestion({
          question,
          documentIds: docIds,
          sessionId: state.activeSessionId || null,
          learningDepth: state.learningDepth,
          selectedTool: state.selectedToolId,
        });
        state.liveOverview = res;
      }
    } catch (err) {
      state.backendErrors.overview = err.message;
      showToast(err.message || 'Analysis failed.', 'danger', 4500);
    } finally {
      state.loadingFlags.overview = false;
      renderApp();
    }
  },

  async runLiveTopicSkimming() {
    const useQuick = !state.authUser && state.quickExtractedDocs?.length;
    const docIds = getCompletedBackendDocIds();
    if (!useQuick && !docIds.length) {
      state.backendErrors.skimming = 'Upload at least one document first (max 100 pages).';
      renderApp();
      return;
    }
    state.loadingFlags.skimming = true;
    state.backendErrors.skimming = null;
    renderApp();
    try {
      if (useQuick) {
        const res = await analysisApi.quickAnalyze({
          extractedDocs: state.quickExtractedDocs,
          question: getActiveSessionPrompt(),
          mode: 'skimming',
          learningDepth: state.learningDepth,
          selectedTool: state.selectedToolId,
        });
        state.liveSkimming = res.result;
      } else {
        state.liveSkimming = await analysisApi.runTopicSkimming({
          documentIds: docIds,
          sessionId: state.activeSessionId || null,
          learningDepth: state.learningDepth,
        });
      }
      const topicCount = state.liveSkimming?.topics?.length || 0;
      state.expandedTopics = Array.from({ length: Math.min(topicCount, 3) }, (_, i) => `live-topic-${i}`);
    } catch (err) {
      state.backendErrors.skimming = err.message;
      showToast(err.message || 'Topic skimming failed.', 'danger', 4500);
    } finally {
      state.loadingFlags.skimming = false;
      renderApp();
    }
  },

  async runLiveKnowledgeGraph() {
    const useQuick = !state.authUser && state.quickExtractedDocs?.length;
    const docIds = getCompletedBackendDocIds();
    if (!useQuick && !docIds.length) {
      state.backendErrors.graph = 'Upload at least one document first (max 100 pages).';
      renderApp();
      return;
    }
    if (!useQuick && !state.activeSessionId) {
      state.backendErrors.graph = 'Start or select a research session before generating a knowledge graph.';
      renderApp();
      return;
    }
    state.loadingFlags.graph = true;
    state.backendErrors.graph = null;
    renderApp();
    try {
      const graph = useQuick
        ? (
            await analysisApi.quickAnalyze({
              extractedDocs: state.quickExtractedDocs,
              question: getActiveSessionPrompt(),
              mode: 'graph',
              learningDepth: state.learningDepth,
            })
          ).result
        : await analysisApi.generateKnowledgeGraph({
            documentIds: docIds,
            sessionId: state.activeSessionId,
          });
      state.liveGraphData = graph;
      if (graph.nodes?.length) {
        state.selectedGraphNodeId = graph.nodes[0].id;
      }
    } catch (err) {
      state.backendErrors.graph = err.message;
      showToast(err.message || 'Knowledge graph generation failed.', 'danger', 4500);
    } finally {
      state.loadingFlags.graph = false;
      renderApp();
    }
  },

  async runLiveLearningJourney() {
    const useQuick = !state.authUser && state.quickExtractedDocs?.length;
    const docIds = getCompletedBackendDocIds();
    if (!useQuick && !docIds.length) {
      state.backendErrors.journey = 'Upload at least one document first.';
      renderApp();
      return;
    }
    state.loadingFlags.journey = true;
    state.backendErrors.journey = null;
    renderApp();
    try {
      if (useQuick) {
        const res = await analysisApi.quickAnalyze({
          extractedDocs: state.quickExtractedDocs,
          question: getActiveSessionPrompt(),
          mode: 'journey',
          learningDepth: state.learningDepth,
        });
        state.liveJourney = res.result;
      } else {
        state.liveJourney = await analysisApi.generateLearningJourney({
          documentIds: docIds,
          sessionId: state.activeSessionId || null,
          learningDepth: state.learningDepth,
        });
      }
    } catch (err) {
      state.backendErrors.journey = err.message;
      showToast(err.message || 'Learning journey generation failed.', 'danger', 4500);
    } finally {
      state.loadingFlags.journey = false;
      renderApp();
    }
  },

  async runLiveResearchMode(mode) {
    const useQuick = !state.authUser && state.quickExtractedDocs?.length;
    const docIds = getCompletedBackendDocIds();
    if (!useQuick && !docIds.length) {
      state.backendErrors.insights = 'Upload at least one document first.';
      renderApp();
      return;
    }
    state.liveInsightsMode = mode;
    state.loadingFlags.insights = true;
    state.backendErrors.insights = null;
    renderApp();
    try {
      if (useQuick) {
        const res = await analysisApi.quickAnalyze({
          extractedDocs: state.quickExtractedDocs,
          question: getActiveSessionPrompt(),
          mode: 'insights',
          researchMode: mode,
          learningDepth: state.learningDepth,
        });
        state.liveInsights = res.result;
      } else {
        state.liveInsights = await analysisApi.runResearchAnalysis(mode, {
          documentIds: docIds,
          focusQuery: getActiveSessionPrompt(),
        });
      }
    } catch (err) {
      state.backendErrors.insights = err.message;
      showToast(err.message || 'Research analysis failed.', 'danger', 4500);
    } finally {
      state.loadingFlags.insights = false;
      renderApp();
    }
  },

  async runLiveDecisionReport() {
    const useQuick = !state.authUser && state.quickExtractedDocs?.length;
    const docIds = getCompletedBackendDocIds();
    if (!useQuick && !docIds.length) {
      state.backendErrors.decision = 'Upload at least one document first.';
      renderApp();
      return;
    }
    state.loadingFlags.decision = true;
    state.backendErrors.decision = null;
    renderApp();
    try {
      if (useQuick) {
        const res = await analysisApi.quickAnalyze({
          extractedDocs: state.quickExtractedDocs,
          question: getActiveSessionPrompt(),
          mode: 'decision',
          learningDepth: state.learningDepth,
        });
        state.liveDecision = res.result;
      } else {
        state.liveDecision = await analysisApi.generateDecisionReport({
          documentIds: docIds,
          decisionQuestion: getActiveSessionPrompt(),
        });
      }
    } catch (err) {
      state.backendErrors.decision = err.message;
      showToast(err.message || 'Decision report generation failed.', 'danger', 4500);
    } finally {
      state.loadingFlags.decision = false;
      renderApp();
    }
  },

  async syncBackendDocuments() {
    if (!state.authUser) return;
    try {
      const docs = await documentApi.listDocuments();
      state.documents = docs.map(mapBackendDoc);
      state.backendErrors.documents = null;
    } catch (err) {
      state.backendErrors.documents = err.message;
    }
    renderApp();
  },

  async syncBackendSessions() {
    if (!state.authUser) return;
    try {
      const sessions = await sessionApi.listSessions();
      state.sessions = sessions.map((s) => ({
        id: s.id,
        title: s.title,
        prompt: s.title,
        depth: s.learning_depth,
        toolId: s.selected_tool,
        activeTab: 'overview',
        attachments: [],
        createdAt: s.created_at,
        isBackend: true,
      }));
    } catch {
      // Keep UI responsive
    }
    renderApp();
  },

  async syncBackendSavedKnowledge() {
    if (!state.authUser) return;
    try {
      const items = await learningApi.listSavedKnowledge();
      state.savedKnowledge = items.map((i) => ({
        id: i.id,
        category: i.category,
        title: i.title,
        content: i.content,
        source: i.source_reference,
        savedAt: i.created_at,
        isBackend: true,
      }));
    } catch {
      // Ignore quietly
    }
    renderApp();
  },

  async syncBackendProgress() {
    if (!state.authUser) return;
    try {
      const progress = await learningApi.getLearningProgress();
      state.liveProgress = progress;
      const attemptsHistory = (progress.recent_attempts || []).map((a) => ({
        id: a.quiz_id,
        type: 'quiz',
        title: `Completed Quiz (${a.score}/${a.total_questions})`,
        detail: `Accuracy: ${a.percentage}%`,
        timestamp: a.completed_at,
      }));
      if (attemptsHistory.length) {
        state.learningHistory = attemptsHistory;
      }
    } catch {
      // Ignore quietly
    }
    renderApp();
  },

  async syncAllBackendData() {
    await Promise.all([
      actions.syncBackendDocuments(),
      actions.syncBackendSessions(),
      actions.syncBackendSavedKnowledge(),
      actions.syncBackendProgress(),
    ]);
  },

  async refreshBackendHealth(notify = false) {
    state.backendHealth = await checkBackendHealth();
    if (notify) {
      showToast(
        state.backendHealth.reachable ? 'Workspace service is online.' : 'Workspace service unreachable.',
        state.backendHealth.reachable ? 'info' : 'warning'
      );
    }
    renderApp();
  },

  openAuthModal() {
    openModal({
      title: 'Sign In to KNOWFLOW AI',
      bodyHtml: `
        <div style="display: flex; flex-direction: column; gap: 14px;">
          <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.55;">
            Sign in with your Google account to upload documents, run live AI synthesis, generate Knowledge Graphs, and keep your research synced across sessions.
          </p>
          <div id="kf-auth-error" style="display: none; padding: 10px; border-radius: 8px; border: 1px solid var(--status-danger); color: var(--status-danger); font-size: 13px;"></div>
          <div style="display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px;">
            <button type="button" class="kf-btn kf-btn-primary" id="kf-google-signin-btn">Continue with Google</button>
          </div>
        </div>
      `,
      onMount(bodyEl, close) {
        const googleBtn = bodyEl.querySelector('#kf-google-signin-btn');
        const errBox = bodyEl.querySelector('#kf-auth-error');

        googleBtn.addEventListener('click', async () => {
          errBox.style.display = 'none';
          googleBtn.disabled = true;
          googleBtn.textContent = 'Signing in...';

          try {
            const res = await authApi.signInWithGoogle();
            state.authUser = res.user;
            clearLiveWorkspaceOutputs();
            close();
            showToast(`Signed in as ${res.user.full_name}`);
            await actions.refreshBackendHealth(false);
            await actions.syncAllBackendData();
          } catch (err) {
            errBox.textContent = err?.message || 'Google Sign-In failed.';
            errBox.style.display = 'block';
          } finally {
            googleBtn.disabled = false;
            googleBtn.textContent = 'Continue with Google';
          }
        });
      },
    });
  },

  async signOut() {
    await authApi.logout();
    clearAccessToken();
    state.authUser = null;
    clearLiveWorkspaceOutputs();
    state.liveQuiz = null;
    state.liveQuizAnswers = {};
    state.liveQuizResult = null;
    state.liveProgress = null;
    const restoredDemo = loadPersistedState(INITIAL_STATE);
    state.documents = restoredDemo.documents;
    state.sessions = restoredDemo.sessions;
    state.savedKnowledge = restoredDemo.savedKnowledge;
    state.learningHistory = restoredDemo.learningHistory;
    renderApp();
    showToast('Signed out. Returned to local Demo Mode.');
  },

  togglePreference(key) {
    state.preferences = {
      ...(state.preferences || {}),
      [key]: !state.preferences?.[key],
    };
    applyDocumentTheme();
    persist();
    renderApp();
  },

  setPreference(key, val) {
    state.preferences = {
      ...(state.preferences || {}),
      [key]: val,
    };
    persist();
    renderApp();
  },

  setConfirmingReset(flag) {
    state.confirmingReset = flag;
    renderApp();
  },

  clearAllDemoData() {
    clearPersistedState();
    const fresh = structuredClone(INITIAL_STATE);
    Object.assign(state, fresh, {
      currentPage: 'settings',
      confirmingReset: false,
      draftPrompt: '',
      draftAttachments: [],
      historySearchQuery: '',
      editingSessionId: null,
      mobileSidebarOpen: false,
      toolsPanelCollapsed: window.innerWidth <= 1200,
    });
    applyDocumentTheme();
    persist();
    renderApp();
    showToast('Demo data reset to initial defaults.');
  },
};

function renderCurrentPage() {
  switch (state.currentPage) {
    case 'workspace':
      return renderResearchWorkspacePage(state);
    case 'documents':
      return renderDocumentsPage(state);
    case 'saved':
      return renderSavedKnowledgePage(state);
    case 'skill-analysis':
      return renderSkillAnalysisPage(state);
    case 'learning-history':
      return renderLearningHistoryPage(state);
    case 'settings':
      return renderSettingsPage(state);
    case 'home':
    default:
      return renderHomePage(state);
  }
}

function bindCurrentPageEvents(mainEl, signal) {
  switch (state.currentPage) {
    case 'workspace':
      bindResearchWorkspaceEvents(mainEl, state, actions);
      break;
    case 'documents':
      bindDocumentsPageEvents(mainEl, state, actions);
      break;
    case 'saved':
      bindSavedKnowledgePageEvents(mainEl, state, actions);
      break;
    case 'skill-analysis':
      bindSkillAnalysisEvents(mainEl, state, actions);
      break;
    case 'learning-history':
      bindLearningHistoryEvents(mainEl, state, actions);
      break;
    case 'settings':
      bindSettingsEvents(mainEl, state, actions);
      break;
    case 'home':
    default:
      bindHomePageEvents(mainEl, state, actions, signal);
      break;
  }
}

function renderApp() {
  // Capture focused input ID & caret position so live search typing never loses focus
  const activeEl = document.activeElement;
  const activeId = activeEl && activeEl.id ? activeEl.id : null;
  const selectionStart =
    activeEl && typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null;

  // Clean up previous Three.js canvas and document event listeners
  destroyKnowledgeGraph3D();
  if (renderAbortController) renderAbortController.abort();
  renderAbortController = new AbortController();

  const appRoot = document.getElementById('app');
  if (!appRoot) return;

  const hasDrawerOpen =
    state.mobileSidebarOpen || (!state.toolsPanelCollapsed && window.innerWidth <= 1200);

  appRoot.innerHTML = `
    <div class="kf-shell ${state.preferences?.compactDensity ? 'compact-density' : ''}">
      <div class="kf-drawer-backdrop ${hasDrawerOpen ? 'open' : ''}" id="kf-drawer-backdrop"></div>

      ${renderSidebar(state, state.historySearchQuery, state.editingSessionId)}

      <div class="kf-main-column">
        <header class="kf-topbar">
          <div class="kf-topbar-left">
            <button
              type="button"
              class="kf-icon-btn kf-mobile-only"
              id="kf-open-mobile-sidebar"
              aria-label="Open navigation sidebar"
            >
              ${icon('menu', 19)}
            </button>
            <div class="kf-topbar-breadcrumb">${escapeHtml(getBreadcrumbLabel())}</div>
          </div>

          <div class="kf-topbar-right">
            <button
              type="button"
              class="kf-btn kf-btn-ghost kf-btn-sm"
              id="kf-topbar-auth-btn"
              title="${state.authUser ? 'Account settings' : 'Sign in to live backend'}"
            >
              ${icon('user', 15)}
              <span>${state.authUser ? escapeHtml(state.authUser.full_name.split(/\s+/)[0]) : 'Sign In'}</span>
            </button>

            <button
              type="button"
              class="kf-btn kf-btn-ghost kf-btn-sm"
              id="kf-topbar-theme-btn"
              aria-label="Toggle color theme"
              title="Toggle Dark / Light mode"
            >
              ${icon(state.theme === 'dark' ? 'sun' : 'moon', 15)}
              <span>${state.theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              class="kf-btn kf-btn-secondary kf-btn-sm"
              id="kf-topbar-tools-btn"
              aria-expanded="${!state.toolsPanelCollapsed ? 'true' : 'false'}"
            >
              ${icon(state.toolsPanelCollapsed ? 'panel-right-open' : 'panel-right-close', 15)}
              <span>Tools</span>
            </button>
          </div>
        </header>

        <main class="kf-main-scroll" id="kf-main-viewport">
          ${renderCurrentPage()}
        </main>
      </div>

      ${renderToolsPanel(state)}
    </div>
  `;

  // Bind shell, sidebar, topbar, and tools panel events
  const backdrop = appRoot.querySelector('#kf-drawer-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', () => {
      state.mobileSidebarOpen = false;
      if (window.innerWidth <= 1200) state.toolsPanelCollapsed = true;
      renderApp();
    });
  }

  const openMobileNav = appRoot.querySelector('#kf-open-mobile-sidebar');
  if (openMobileNav) {
    openMobileNav.addEventListener('click', () => actions.toggleMobileSidebar(true));
  }

  const closeMobileNav = appRoot.querySelector('#kf-close-mobile-sidebar');
  if (closeMobileNav) {
    closeMobileNav.addEventListener('click', () => actions.toggleMobileSidebar(false));
  }

  const toggleSidebarBtn = appRoot.querySelector('#kf-toggle-sidebar');
  if (toggleSidebarBtn) {
    toggleSidebarBtn.addEventListener('click', () => actions.toggleSidebarCollapse());
  }

  const newChatBtn = appRoot.querySelector('#kf-new-chat-btn');
  if (newChatBtn) {
    newChatBtn.addEventListener('click', () => actions.startNewChat());
  }

  appRoot.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => actions.navigate(btn.getAttribute('data-nav')));
  });

  const historySearchInput = appRoot.querySelector('#kf-history-search-input');
  if (historySearchInput) {
    historySearchInput.addEventListener('input', (e) => {
      state.historySearchQuery = e.target.value;
      renderApp();
    });
  }

  appRoot.querySelectorAll('[data-open-session]').forEach((btn) => {
    btn.addEventListener('click', () => actions.openSession(btn.getAttribute('data-open-session')));
  });

  appRoot.querySelectorAll('[data-rename-session]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      actions.startRenameSession(btn.getAttribute('data-rename-session'));
    });
  });

  appRoot.querySelectorAll('[data-rename-input]').forEach((input) => {
    const id = input.getAttribute('data-rename-input');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        actions.commitRenameSession(id, input.value);
      } else if (e.key === 'Escape') {
        state.editingSessionId = null;
        renderApp();
      }
    });
    input.addEventListener('blur', () => {
      actions.commitRenameSession(id, input.value);
    });
  });

  appRoot.querySelectorAll('[data-delete-session]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      actions.deleteSession(btn.getAttribute('data-delete-session'));
    });
  });

  const sidebarThemeBtn = appRoot.querySelector('#kf-sidebar-theme-toggle');
  if (sidebarThemeBtn) {
    sidebarThemeBtn.addEventListener('click', () => actions.toggleTheme());
  }

  const sidebarProfileBtn = appRoot.querySelector('#kf-sidebar-profile-btn');
  if (sidebarProfileBtn) {
    sidebarProfileBtn.addEventListener('click', () => {
      if (state.authUser) actions.navigate('settings');
      else actions.openAuthModal();
    });
  }

  const topbarAuthBtn = appRoot.querySelector('#kf-topbar-auth-btn');
  if (topbarAuthBtn) {
    topbarAuthBtn.addEventListener('click', () => {
      if (state.authUser) actions.navigate('settings');
      else actions.openAuthModal();
    });
  }

  const topbarThemeBtn = appRoot.querySelector('#kf-topbar-theme-btn');
  if (topbarThemeBtn) {
    topbarThemeBtn.addEventListener('click', () => actions.toggleTheme());
  }

  const topbarToolsBtn = appRoot.querySelector('#kf-topbar-tools-btn');
  if (topbarToolsBtn) {
    topbarToolsBtn.addEventListener('click', () => actions.toggleToolsPanel());
  }

  const closeToolsBtn = appRoot.querySelector('#kf-close-tools-panel');
  if (closeToolsBtn) {
    closeToolsBtn.addEventListener('click', () => actions.toggleToolsPanel());
  }

  appRoot.querySelectorAll('[data-select-tool]').forEach((btn) => {
    btn.addEventListener('click', () => actions.selectTool(btn.getAttribute('data-select-tool')));
  });

  const mainViewport = appRoot.querySelector('#kf-main-viewport');
  if (mainViewport) {
    bindCurrentPageEvents(mainViewport, renderAbortController.signal);
  }

  // Restore active search input focus if re-rendered during live typing
  if (activeId) {
    const restored = document.getElementById(activeId);
    if (restored && restored !== document.activeElement) {
      restored.focus();
      if (selectionStart !== null && typeof restored.setSelectionRange === 'function') {
        try {
          restored.setSelectionRange(selectionStart, selectionStart);
        } catch {
          // Input type like search/textarea fallback safely ignored
        }
      }
    }
  }
}

setOnUnauthorizedHandler(() => {
  state.authUser = null;
  renderApp();
});

async function bootstrapBackend() {
  state.backendHealth = await checkBackendHealth();
  if (state.backendHealth.reachable) {
    try {
      const data = await authApi.restoreSession();
      if (data?.user) {
        state.authUser = data.user;
        await actions.syncAllBackendData();
        return;
      }
    } catch {
      // User has no active refresh cookie; remain in Demo Mode quietly
    }
  }
  renderApp();
}

applyDocumentTheme();
renderApp();
bootstrapBackend();
