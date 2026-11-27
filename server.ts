import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { and, desc, eq } from 'drizzle-orm';

import { db } from './src/db/index.ts';
import {
  documentChunks,
  documentPages,
  documents,
  learningProgress,
  messages,
  quizzes,
  savedKnowledge,
  sessions,
} from './src/db/schema.ts';
import { updateUserFullName } from './src/db/users.ts';
import { type AuthRequest, requireAuth } from './src/middleware/auth.ts';
import {
  AiServiceError,
  chunkText,
  embedText,
  extractDocumentPages,
  isGeminiConfigured,
} from './src/lib/gemini.ts';
import {
  answerQuestionWithRag,
  generateAndPersistBundle,
  generateAndPersistKnowledgeGraph,
  generateAndSaveQuiz,
  generateDecisionReport,
  generateLearningJourney,
  generateTopicSkimming,
  getPersistedKnowledgeGraph,
  rankChunksFast,
  runResearchAnalysis,
  sampleFullDocumentCoverage,
  synthesizeDecisionReportFromChunks,
  synthesizeDocumentBundleFromChunks,
  synthesizeKnowledgeGraphFromChunks,
  synthesizeLearningJourneyFromChunks,
  synthesizeOverviewFromChunks,
  synthesizeResearchAnalysisFromChunks,
  synthesizeTopicSkimmingFromChunks,
} from './src/lib/knowledgeService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_EXTENSIONS = new Set(['PDF', 'DOCX', 'TXT', 'PNG', 'JPG', 'JPEG']);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

function sendApiError(res: express.Response, status: number, code: string, message: string) {
  return res.status(status).json({ error: { code, message } });
}

function sendCaughtError(
  res: express.Response,
  err: unknown,
  fallbackStatus: number,
  code: string,
  fallbackMessage: string
) {
  if (err instanceof AiServiceError) {
    const aiCode =
      err.statusCode === 503
        ? 'AI_UNAVAILABLE'
        : err.statusCode === 429
          ? 'AI_RATE_LIMITED'
          : code;
    return sendApiError(res, err.statusCode, aiCode, err.message);
  }
  const msg = err instanceof Error && err.message ? err.message : fallbackMessage;
  return sendApiError(res, fallbackStatus, code, msg);
}

function getFileExtensionType(filename: string): string {
  const ext = path.extname(filename || '').replace('.', '').toUpperCase();
  return ext || 'TXT';
}

function sanitizeDownloadFilename(name: string): string {
  return (name || 'document')
    .replace(/["\r\n\\]/g, '_')
    .replace(/[^\x20-\x7E]/g, '_')
    .slice(0, 180);
}

async function embedChunksInParallelBackground(
  docId: string,
  userUid: string,
  insertedChunks: Array<{ id: number; content: string }>
) {
  const MAX_EMBED_CHUNKS = 40;
  const BATCH_SIZE = 6;
  const target = insertedChunks.slice(0, MAX_EMBED_CHUNKS);
  for (let i = 0; i < target.length; i += BATCH_SIZE) {
    const batch = target.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (chunk) => {
        try {
          const embedding = await embedText(chunk.content);
          if (embedding) {
            await db
              .update(documentChunks)
              .set({ embeddingJson: embedding })
              .where(and(eq(documentChunks.id, chunk.id), eq(documentChunks.userUid, userUid)));
          }
        } catch (err) {
          console.warn(`Background embedding failed for chunk ${chunk.id}:`, err);
        }
      })
    );
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      ai_configured: isGeminiConfigured(),
    });
  });

  const api = express.Router();

  // Users
  api.get('/users/me', requireAuth, (req: AuthRequest, res) => {
    if (!req.dbUser) {
      return sendApiError(res, 401, 'UNAUTHORIZED', 'Not authenticated.');
    }
    res.json({
      id: req.dbUser.uid,
      email: req.dbUser.email,
      full_name: req.dbUser.fullName,
      role: req.dbUser.role,
    });
  });

  api.patch('/users/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const fullName = String(req.body?.full_name || '').trim();
      if (!fullName) {
        return sendApiError(res, 400, 'VALIDATION_ERROR', 'Full name cannot be empty.');
      }
      const updated = await updateUserFullName(req.dbUser!.uid, fullName);
      if (!updated) {
        return sendApiError(res, 404, 'USER_NOT_FOUND', 'User profile not found.');
      }
      res.json({
        id: updated.uid,
        email: updated.email,
        full_name: updated.fullName,
        role: updated.role,
      });
    } catch (err) {
      console.error('Failed to update user profile:', err);
      return sendApiError(res, 500, 'PROFILE_UPDATE_FAILED', 'Unable to update profile.');
    }
  });

  // Documents
  api.post('/documents/upload', requireAuth, upload.single('file'), async (req: AuthRequest, res) => {
    try {
      const file = req.file;
      if (!file) {
        return sendApiError(res, 400, 'NO_FILE', 'Please attach a file to upload.');
      }
      const fileType = getFileExtensionType(file.originalname);
      if (!ALLOWED_EXTENSIONS.has(fileType)) {
        return sendApiError(
          res,
          400,
          'UNSUPPORTED_FILE',
          'Supported formats are PDF, DOCX, TXT, PNG, JPG, and JPEG.'
        );
      }

      const pages = await extractDocumentPages({
        buffer: file.buffer,
        fileType,
        mimeType: file.mimetype || 'application/octet-stream',
        filename: file.originalname,
      });

      const [inserted] = await db
        .insert(documents)
        .values({
          userUid: req.dbUser!.uid,
          originalFilename: file.originalname,
          fileType,
          mimeType: file.mimetype || 'application/octet-stream',
          fileSize: file.size,
          rawContentBase64: file.buffer.toString('base64'),
          processingStatus: 'completed',
          extractedTextStatus: 'completed',
          totalPages: pages.length,
        })
        .returning();

      if (pages.length > 0) {
        await db.insert(documentPages).values(
          pages.map((p) => ({
            documentId: inserted.id,
            userUid: req.dbUser!.uid,
            pageNumber: p.pageNumber,
            extractedText: p.text,
          }))
        );
      }

      let chunkIndex = 0;
      const chunkRows: Array<{
        documentId: string;
        userUid: string;
        pageNumber: number;
        chunkIndex: number;
        content: string;
        tokenCount: number;
        embeddingJson: number[] | null;
      }> = [];

      for (const page of pages) {
        const pieces = chunkText(page.text, 1100, 180);
        for (const piece of pieces) {
          chunkRows.push({
            documentId: inserted.id,
            userUid: req.dbUser!.uid,
            pageNumber: page.pageNumber,
            chunkIndex,
            content: piece,
            tokenCount: Math.ceil(piece.length / 4),
            embeddingJson: null,
          });
          chunkIndex += 1;
        }
      }

      if (chunkRows.length > 0) {
        const insertedChunks = await db
          .insert(documentChunks)
          .values(chunkRows)
          .returning({ id: documentChunks.id, content: documentChunks.content });
        void embedChunksInParallelBackground(inserted.id, req.dbUser!.uid, insertedChunks);
      }

      res.status(201).json({
        id: inserted.id,
        original_filename: inserted.originalFilename,
        file_type: inserted.fileType,
        file_size: inserted.fileSize,
        uploaded_at: inserted.uploadedAt.toISOString(),
        processing_status: inserted.processingStatus,
        processing_error: inserted.processingError,
        extracted_text_status: inserted.extractedTextStatus,
        total_pages: inserted.totalPages,
      });
    } catch (err) {
      console.error('Document upload error:', err);
      return sendCaughtError(
        res,
        err,
        500,
        'UPLOAD_FAILED',
        'Failed to upload and extract document.'
      );
    }
  });

  // Fast stateless file analysis (extracts attached files in memory and answers immediately)
  api.post('/quick-analyze', upload.array('files', 6), async (req, res) => {
    try {
      const uploadedFiles = (req.files as Express.Multer.File[] | undefined) || [];
      let extractedDocs: Array<{
        filename: string;
        totalPages: number;
        pages: Array<{ pageNumber: number; text: string }>;
      }> = [];

      if (uploadedFiles.length > 0) {
        extractedDocs = await Promise.all(
          uploadedFiles.map(async (file) => {
            const fileType = getFileExtensionType(file.originalname);
            if (!ALLOWED_EXTENSIONS.has(fileType)) {
              throw new Error(
                `Unsupported file format "${file.originalname}". Supported: PDF, DOCX, TXT, PNG, JPG, JPEG.`
              );
            }
            const pages = await extractDocumentPages({
              buffer: file.buffer,
              fileType,
              mimeType: file.mimetype || 'application/octet-stream',
              filename: file.originalname,
            });
            return {
              filename: file.originalname,
              totalPages: pages.length,
              pages,
            };
          })
        );
      } else if (req.body?.extracted_docs) {
        const rawDocs =
          typeof req.body.extracted_docs === 'string'
            ? JSON.parse(req.body.extracted_docs)
            : req.body.extracted_docs;
        if (Array.isArray(rawDocs)) {
          extractedDocs = rawDocs;
        }
      }

      if (!extractedDocs.length) {
        return sendApiError(res, 400, 'NO_FILES', 'Please attach at least one file to analyze.');
      }

      const mode = String(req.body?.mode || 'overview');
      const researchMode = String(req.body?.research_mode || 'comparison');
      const learningDepth = String(req.body?.learning_depth || 'beginner');
      const selectedTool = String(req.body?.selected_tool || 'brief-description');
      const question = String(
        req.body?.question ||
          req.body?.prompt ||
          `Analyze ${extractedDocs.map((d) => d.filename).join(', ')} and extract key content.`
      ).trim();

      const allChunks: Array<{
        id: number;
        documentId: string;
        filename: string;
        pageNumber: number;
        chunkIndex: number;
        content: string;
      }> = [];
      let chunkIdCounter = 1;
      extractedDocs.forEach((doc, docIdx) => {
        let idxInDoc = 0;
        for (const page of doc.pages || []) {
          const pieces = chunkText(page.text || '', 1100, 180);
          for (const piece of pieces) {
            allChunks.push({
              id: chunkIdCounter,
              documentId: `quick-${docIdx}`,
              filename: doc.filename,
              pageNumber: page.pageNumber || 1,
              chunkIndex: idxInDoc,
              content: piece,
            });
            chunkIdCounter += 1;
            idxInDoc += 1;
          }
        }
      });

      const docSummaries = extractedDocs.map((d) => ({
        originalFilename: d.filename,
        totalPages: d.totalPages || (d.pages ? d.pages.length : 1),
      }));
      const fullCoverage = sampleFullDocumentCoverage(allChunks, 24000);
      const ranked = rankChunksFast(allChunks, question, 14);

      let result: unknown;
      if (mode === 'bundle') {
        result = await synthesizeDocumentBundleFromChunks({
          docs: docSummaries,
          chunks: fullCoverage,
          learningDepth,
        });
      } else if (mode === 'skimming') {
        result = await synthesizeTopicSkimmingFromChunks({
          docs: docSummaries,
          chunks: fullCoverage,
          learningDepth,
        });
      } else if (mode === 'graph') {
        const { positionedNodes, validEdges } = await synthesizeKnowledgeGraphFromChunks({
          chunks: fullCoverage,
        });
        result = {
          session_id: 'quick-session',
          nodes: positionedNodes.map((n) => ({
            id: n.key,
            step_order: n.step_order,
            label: n.label,
            category: n.category,
            type_label: n.type_label,
            summary: n.summary,
            pages: n.pages,
            x: n.x,
            y: n.y,
            z: n.z,
          })),
          edges: validEdges.map((e) => ({
            source: e.source_key,
            target: e.target_key,
            relation: e.relation,
            label: e.label,
            is_roadmap: e.is_roadmap,
          })),
        };
      } else if (mode === 'journey') {
        result = await synthesizeLearningJourneyFromChunks({
          chunks: ranked,
          learningDepth,
        });
      } else if (mode === 'insights') {
        result = await synthesizeResearchAnalysisFromChunks({
          docs: docSummaries,
          chunks: ranked,
          mode: researchMode,
          focusQuery: question,
        });
      } else if (mode === 'decision') {
        result = await synthesizeDecisionReportFromChunks({
          retrieved: ranked,
          decisionQuestion: question,
        });
      } else {
        result = await synthesizeOverviewFromChunks({
          question,
          retrieved: ranked,
          learningDepth,
          selectedTool,
        });
      }

      res.json({
        mode,
        extracted_docs: uploadedFiles.length > 0 ? extractedDocs : undefined,
        result,
      });
    } catch (err: unknown) {
      console.error('Quick analyze error:', err);
      return sendCaughtError(
        res,
        err,
        400,
        'QUICK_ANALYZE_FAILED',
        'Unable to analyze uploaded file.'
      );
    }
  });

  api.get('/documents', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select({
          id: documents.id,
          originalFilename: documents.originalFilename,
          fileType: documents.fileType,
          fileSize: documents.fileSize,
          uploadedAt: documents.uploadedAt,
          processingStatus: documents.processingStatus,
          processingError: documents.processingError,
          extractedTextStatus: documents.extractedTextStatus,
          totalPages: documents.totalPages,
        })
        .from(documents)
        .where(eq(documents.userUid, req.dbUser!.uid))
        .orderBy(desc(documents.uploadedAt));

      res.json(
        rows.map((d) => ({
          id: d.id,
          original_filename: d.originalFilename,
          file_type: d.fileType,
          file_size: d.fileSize,
          uploaded_at: d.uploadedAt.toISOString(),
          processing_status: d.processingStatus,
          processing_error: d.processingError,
          extracted_text_status: d.extractedTextStatus,
          total_pages: d.totalPages,
        }))
      );
    } catch (err) {
      console.error('List documents error:', err);
      return sendApiError(res, 500, 'LIST_DOCS_FAILED', 'Unable to load documents.');
    }
  });

  api.get('/documents/:id/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const [doc] = await db
        .select({
          id: documents.id,
          processingStatus: documents.processingStatus,
          processingError: documents.processingError,
          extractedTextStatus: documents.extractedTextStatus,
          totalPages: documents.totalPages,
        })
        .from(documents)
        .where(and(eq(documents.id, req.params.id), eq(documents.userUid, req.dbUser!.uid)))
        .limit(1);

      if (!doc) {
        return sendApiError(res, 404, 'DOC_NOT_FOUND', 'Document not found.');
      }

      res.json({
        id: doc.id,
        processing_status: doc.processingStatus,
        processing_error: doc.processingError,
        extracted_text_status: doc.extractedTextStatus,
        total_pages: doc.totalPages,
      });
    } catch (err) {
      console.error('Get document status error:', err);
      return sendApiError(res, 500, 'STATUS_FAILED', 'Unable to check document status.');
    }
  });

  api.get('/documents/:id/content', requireAuth, async (req: AuthRequest, res) => {
    try {
      const [doc] = await db
        .select({
          id: documents.id,
          originalFilename: documents.originalFilename,
          totalPages: documents.totalPages,
        })
        .from(documents)
        .where(and(eq(documents.id, req.params.id), eq(documents.userUid, req.dbUser!.uid)))
        .limit(1);

      if (!doc) {
        return sendApiError(res, 404, 'DOC_NOT_FOUND', 'Document not found.');
      }

      const pages = await db
        .select({
          pageNumber: documentPages.pageNumber,
          extractedText: documentPages.extractedText,
        })
        .from(documentPages)
        .where(and(eq(documentPages.documentId, doc.id), eq(documentPages.userUid, req.dbUser!.uid)))
        .orderBy(documentPages.pageNumber);

      res.json({
        id: doc.id,
        original_filename: doc.originalFilename,
        total_pages: doc.totalPages,
        pages: pages.map((p) => ({
          page_number: p.pageNumber,
          extracted_text: p.extractedText,
        })),
      });
    } catch (err) {
      console.error('Get document content error:', err);
      return sendApiError(res, 500, 'CONTENT_FAILED', 'Unable to retrieve extracted content.');
    }
  });

  api.get('/documents/:id/download', requireAuth, async (req: AuthRequest, res) => {
    try {
      const [doc] = await db
        .select()
        .from(documents)
        .where(and(eq(documents.id, req.params.id), eq(documents.userUid, req.dbUser!.uid)))
        .limit(1);

      if (!doc || !doc.rawContentBase64) {
        return sendApiError(res, 404, 'DOC_NOT_FOUND', 'Original document file not found.');
      }

      const buffer = Buffer.from(doc.rawContentBase64, 'base64');
      const safeName = sanitizeDownloadFilename(doc.originalFilename);
      res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.send(buffer);
    } catch (err) {
      console.error('Download document error:', err);
      return sendApiError(res, 500, 'DOWNLOAD_FAILED', 'Unable to download file.');
    }
  });

  api.delete('/documents/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const deleted = await db
        .delete(documents)
        .where(and(eq(documents.id, req.params.id), eq(documents.userUid, req.dbUser!.uid)))
        .returning({ id: documents.id });

      if (!deleted.length) {
        return sendApiError(res, 404, 'DOC_NOT_FOUND', 'Document not found.');
      }
      res.status(204).send();
    } catch (err) {
      console.error('Delete document error:', err);
      return sendApiError(res, 500, 'DELETE_DOC_FAILED', 'Unable to delete document.');
    }
  });

  // Sessions
  api.post('/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const title = String(req.body?.title || 'Untitled Research Session').trim().slice(0, 200);
      const learningDepth = String(req.body?.learning_depth || 'beginner');
      const selectedTool = String(req.body?.selected_tool || 'brief-description');

      const [created] = await db
        .insert(sessions)
        .values({
          userUid: req.dbUser!.uid,
          title,
          learningDepth,
          selectedTool,
        })
        .returning();

      await db.insert(learningProgress).values({
        userUid: req.dbUser!.uid,
        sessionId: created.id,
        eventType: 'session',
        topic: created.title,
      });

      res.status(201).json({
        id: created.id,
        title: created.title,
        learning_depth: created.learningDepth,
        selected_tool: created.selectedTool,
        created_at: created.createdAt.toISOString(),
        updated_at: created.updatedAt.toISOString(),
      });
    } catch (err) {
      console.error('Create session error:', err);
      return sendApiError(res, 500, 'SESSION_CREATE_FAILED', 'Unable to create session.');
    }
  });

  api.get('/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(sessions)
        .where(eq(sessions.userUid, req.dbUser!.uid))
        .orderBy(desc(sessions.updatedAt));

      res.json(
        rows.map((s) => ({
          id: s.id,
          title: s.title,
          learning_depth: s.learningDepth,
          selected_tool: s.selectedTool,
          created_at: s.createdAt.toISOString(),
          updated_at: s.updatedAt.toISOString(),
        }))
      );
    } catch (err) {
      console.error('List sessions error:', err);
      return sendApiError(res, 500, 'SESSION_LIST_FAILED', 'Unable to load sessions.');
    }
  });

  api.patch('/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const title = req.body?.title ? String(req.body.title).trim().slice(0, 200) : undefined;
      const learningDepth = req.body?.learning_depth ? String(req.body.learning_depth) : undefined;
      const selectedTool = req.body?.selected_tool ? String(req.body.selected_tool) : undefined;

      const [updated] = await db
        .update(sessions)
        .set({
          ...(title ? { title } : {}),
          ...(learningDepth ? { learningDepth } : {}),
          ...(selectedTool ? { selectedTool } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(sessions.id, req.params.id), eq(sessions.userUid, req.dbUser!.uid)))
        .returning();

      if (!updated) {
        return sendApiError(res, 404, 'SESSION_NOT_FOUND', 'Session not found.');
      }

      res.json({
        id: updated.id,
        title: updated.title,
        learning_depth: updated.learningDepth,
        selected_tool: updated.selectedTool,
        created_at: updated.createdAt.toISOString(),
        updated_at: updated.updatedAt.toISOString(),
      });
    } catch (err) {
      console.error('Update session error:', err);
      return sendApiError(res, 500, 'SESSION_UPDATE_FAILED', 'Unable to update session.');
    }
  });

  api.delete('/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const deleted = await db
        .delete(sessions)
        .where(and(eq(sessions.id, req.params.id), eq(sessions.userUid, req.dbUser!.uid)))
        .returning({ id: sessions.id });

      if (!deleted.length) {
        return sendApiError(res, 404, 'SESSION_NOT_FOUND', 'Session not found.');
      }
      res.status(204).send();
    } catch (err) {
      console.error('Delete session error:', err);
      return sendApiError(res, 500, 'SESSION_DELETE_FAILED', 'Unable to delete session.');
    }
  });

  api.get('/sessions/:id/messages', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(messages)
        .where(and(eq(messages.sessionId, req.params.id), eq(messages.userUid, req.dbUser!.uid)))
        .orderBy(messages.createdAt);

      res.json(
        rows.map((m) => ({
          id: m.id,
          session_id: m.sessionId,
          role: m.role,
          content: m.content,
          sources: m.sourcesJson,
          created_at: m.createdAt.toISOString(),
        }))
      );
    } catch (err) {
      console.error('List session messages error:', err);
      return sendApiError(res, 500, 'MESSAGE_LIST_FAILED', 'Unable to load session history.');
    }
  });

  // Search / RAG
  api.post('/search/ask', requireAuth, async (req: AuthRequest, res) => {
    try {
      const question = String(req.body?.question || '').trim();
      if (!question) {
        return sendApiError(res, 400, 'VALIDATION_ERROR', 'Question is required.');
      }
      const result = await answerQuestionWithRag({
        userUid: req.dbUser!.uid,
        question,
        documentIds: Array.isArray(req.body?.document_ids) ? req.body.document_ids : [],
        sessionId: req.body?.session_id || null,
        learningDepth: String(req.body?.learning_depth || 'beginner'),
        selectedTool: String(req.body?.selected_tool || 'brief-description'),
      });
      res.json(result);
    } catch (err: unknown) {
      console.error('Search ask error:', err);
      return sendCaughtError(res, err, 400, 'RAG_FAILED', 'Unable to answer question.');
    }
  });

  // Analysis
  api.post('/analysis/bundle', requireAuth, async (req: AuthRequest, res) => {
    try {
      const result = await generateAndPersistBundle({
        userUid: req.dbUser!.uid,
        documentIds: Array.isArray(req.body?.document_ids) ? req.body.document_ids : [],
        sessionId: req.body?.session_id ? String(req.body.session_id) : null,
        learningDepth: String(req.body?.learning_depth || 'beginner'),
      });
      res.json(result);
    } catch (err: unknown) {
      console.error('Bundle analysis error:', err);
      return sendCaughtError(res, err, 400, 'BUNDLE_FAILED', 'Document analysis failed.');
    }
  });

  api.post('/analysis/topic-skimming', requireAuth, async (req: AuthRequest, res) => {
    try {
      const result = await generateTopicSkimming({
        userUid: req.dbUser!.uid,
        documentIds: Array.isArray(req.body?.document_ids) ? req.body.document_ids : [],
        learningDepth: String(req.body?.learning_depth || 'beginner'),
      });
      res.json(result);
    } catch (err: unknown) {
      console.error('Topic skimming error:', err);
      return sendCaughtError(res, err, 400, 'SKIMMING_FAILED', 'Topic skimming failed.');
    }
  });

  api.post('/analysis/knowledge-graph', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sessionId = String(req.body?.session_id || '').trim();
      if (!sessionId) {
        return sendApiError(res, 400, 'VALIDATION_ERROR', 'session_id is required.');
      }
      const result = await generateAndPersistKnowledgeGraph({
        userUid: req.dbUser!.uid,
        documentIds: Array.isArray(req.body?.document_ids) ? req.body.document_ids : [],
        sessionId,
      });
      res.json(result);
    } catch (err: unknown) {
      console.error('Knowledge graph generation error:', err);
      return sendCaughtError(
        res,
        err,
        400,
        'GRAPH_FAILED',
        'Knowledge graph generation failed.'
      );
    }
  });

  api.get('/analysis/knowledge-graph/:sessionId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const graph = await getPersistedKnowledgeGraph(req.dbUser!.uid, req.params.sessionId);
      res.json(graph);
    } catch (err) {
      console.error('Fetch knowledge graph error:', err);
      return sendApiError(res, 500, 'GRAPH_FETCH_FAILED', 'Unable to load knowledge graph.');
    }
  });

  api.post('/analysis/learning-journey', requireAuth, async (req: AuthRequest, res) => {
    try {
      const result = await generateLearningJourney({
        userUid: req.dbUser!.uid,
        documentIds: Array.isArray(req.body?.document_ids) ? req.body.document_ids : [],
        learningDepth: String(req.body?.learning_depth || 'beginner'),
      });
      res.json(result);
    } catch (err: unknown) {
      console.error('Learning journey error:', err);
      return sendCaughtError(
        res,
        err,
        400,
        'JOURNEY_FAILED',
        'Learning journey generation failed.'
      );
    }
  });

  for (const [route, mode] of [
    ['/analysis/research-comparison', 'comparison'],
    ['/analysis/research-gaps', 'gaps'],
    ['/analysis/contradictions', 'contradictions'],
    ['/analysis/evidence', 'evidence'],
  ] as const) {
    api.post(route, requireAuth, async (req: AuthRequest, res) => {
      try {
        const result = await runResearchAnalysis({
          userUid: req.dbUser!.uid,
          mode,
          documentIds: Array.isArray(req.body?.document_ids) ? req.body.document_ids : [],
          focusQuery: req.body?.focus_query || null,
        });
        res.json(result);
      } catch (err: unknown) {
        console.error(`Research analysis (${mode}) error:`, err);
        return sendCaughtError(res, err, 400, 'RESEARCH_FAILED', 'Research analysis failed.');
      }
    });
  }

  api.post('/analysis/decision-report', requireAuth, async (req: AuthRequest, res) => {
    try {
      const decisionQuestion = String(
        req.body?.decision_question || 'Evaluate key architectural and research trade-offs.'
      ).trim();
      const result = await generateDecisionReport({
        userUid: req.dbUser!.uid,
        documentIds: Array.isArray(req.body?.document_ids) ? req.body.document_ids : [],
        decisionQuestion,
      });
      res.json(result);
    } catch (err: unknown) {
      console.error('Decision report error:', err);
      return sendCaughtError(res, err, 400, 'DECISION_FAILED', 'Decision report failed.');
    }
  });

  // Learning & Saved Knowledge
  api.post('/learning/generate-quiz', requireAuth, async (req: AuthRequest, res) => {
    try {
      const quiz = await generateAndSaveQuiz({
        userUid: req.dbUser!.uid,
        documentIds: Array.isArray(req.body?.document_ids) ? req.body.document_ids : [],
        sessionId: req.body?.session_id || null,
        difficulty: String(req.body?.difficulty || 'beginner'),
        numQuestions: Number(req.body?.num_questions || 5),
      });
      res.json(quiz);
    } catch (err: unknown) {
      console.error('Generate quiz error:', err);
      return sendCaughtError(res, err, 400, 'QUIZ_GEN_FAILED', 'Quiz generation failed.');
    }
  });

  api.post('/learning/submit-quiz', requireAuth, async (req: AuthRequest, res) => {
    try {
      const quizId = String(req.body?.quiz_id || '').trim();
      const answers = (req.body?.answers || {}) as Record<string, number>;

      const [quiz] = await db
        .select()
        .from(quizzes)
        .where(and(eq(quizzes.id, quizId), eq(quizzes.userUid, req.dbUser!.uid)))
        .limit(1);

      if (!quiz) {
        return sendApiError(res, 404, 'QUIZ_NOT_FOUND', 'Quiz not found.');
      }

      const questions = quiz.questionsJson as Array<{
        id: string;
        question: string;
        options: string[];
        correct_index: number;
        explanation: string;
        topic: string;
      }>;

      let score = 0;
      const results = questions.map((q) => {
        const selected = answers[q.id];
        const isCorrect = Number(selected) === Number(q.correct_index);
        if (isCorrect) score += 1;
        return {
          question_id: q.id,
          question: q.question,
          selected_index: typeof selected === 'number' ? selected : null,
          correct_index: q.correct_index,
          is_correct: isCorrect,
          explanation: q.explanation,
          topic: q.topic,
        };
      });

      const percentage = questions.length
        ? Math.round((score / questions.length) * 100)
        : 0;

      const completedAt = new Date();
      await db
        .update(quizzes)
        .set({ score, completedAt })
        .where(and(eq(quizzes.id, quizId), eq(quizzes.userUid, req.dbUser!.uid)));

      await db.insert(learningProgress).values({
        userUid: req.dbUser!.uid,
        sessionId: quiz.sessionId,
        eventType: 'quiz',
        topic: questions[0]?.topic || 'Understanding Check',
        score: percentage,
      });

      res.json({
        quiz_id: quizId,
        score,
        total_questions: questions.length,
        percentage,
        completed_at: completedAt.toISOString(),
        results,
      });
    } catch (err) {
      console.error('Submit quiz error:', err);
      return sendApiError(res, 500, 'QUIZ_SUBMIT_FAILED', 'Unable to grade quiz.');
    }
  });

  api.get('/learning/progress', requireAuth, async (req: AuthRequest, res) => {
    try {
      const [userQuizzes, events] = await Promise.all([
        db
          .select()
          .from(quizzes)
          .where(eq(quizzes.userUid, req.dbUser!.uid))
          .orderBy(desc(quizzes.createdAt))
          .limit(20),
        db
          .select()
          .from(learningProgress)
          .where(eq(learningProgress.userUid, req.dbUser!.uid))
          .orderBy(desc(learningProgress.createdAt))
          .limit(30),
      ]);

      const completedQuizzes = userQuizzes.filter((q) => q.completedAt && q.score !== null);
      const averageScore = completedQuizzes.length
        ? Math.round(
            completedQuizzes.reduce(
              (sum, q) =>
                sum + (q.totalQuestions > 0 ? ((q.score || 0) / q.totalQuestions) * 100 : 0),
              0
            ) / completedQuizzes.length
          )
        : 0;

      const latestEffort = events.find((e) => e.selfReportedEffort !== null)?.selfReportedEffort ?? null;

      res.json({
        quizzes_completed: completedQuizzes.length,
        average_score: averageScore,
        latest_effort_rating: latestEffort,
        recent_attempts: completedQuizzes.slice(0, 10).map((q) => ({
          quiz_id: q.id,
          score: q.score || 0,
          total_questions: q.totalQuestions,
          percentage:
            q.totalQuestions > 0 ? Math.round(((q.score || 0) / q.totalQuestions) * 100) : 0,
          completed_at: q.completedAt!.toISOString(),
        })),
      });
    } catch (err) {
      console.error('Get learning progress error:', err);
      return sendApiError(res, 500, 'PROGRESS_FAILED', 'Unable to load learning progress.');
    }
  });

  api.post('/learning/save-knowledge', requireAuth, async (req: AuthRequest, res) => {
    try {
      const title = String(req.body?.title || '').trim();
      const content = String(req.body?.content || '').trim();
      const category = String(req.body?.category || 'Learning Notes').trim();
      const sourceReference = String(req.body?.source_reference || '').trim();

      if (!title || !content) {
        return sendApiError(res, 400, 'VALIDATION_ERROR', 'Title and content are required.');
      }

      const [saved] = await db
        .insert(savedKnowledge)
        .values({
          userUid: req.dbUser!.uid,
          title,
          content,
          category,
          sourceReference,
        })
        .returning();

      res.status(201).json({
        id: saved.id,
        title: saved.title,
        content: saved.content,
        category: saved.category,
        source_reference: saved.sourceReference,
        created_at: saved.createdAt.toISOString(),
      });
    } catch (err) {
      console.error('Save knowledge error:', err);
      return sendApiError(res, 500, 'SAVE_KNOWLEDGE_FAILED', 'Unable to save knowledge note.');
    }
  });

  api.get('/learning/saved-knowledge', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(savedKnowledge)
        .where(eq(savedKnowledge.userUid, req.dbUser!.uid))
        .orderBy(desc(savedKnowledge.createdAt));

      res.json(
        rows.map((item) => ({
          id: item.id,
          title: item.title,
          content: item.content,
          category: item.category,
          source_reference: item.sourceReference,
          created_at: item.createdAt.toISOString(),
        }))
      );
    } catch (err) {
      console.error('List saved knowledge error:', err);
      return sendApiError(res, 500, 'LIST_SAVED_FAILED', 'Unable to load saved knowledge.');
    }
  });

  api.delete('/learning/saved-knowledge/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const deleted = await db
        .delete(savedKnowledge)
        .where(
          and(eq(savedKnowledge.id, req.params.id), eq(savedKnowledge.userUid, req.dbUser!.uid))
        )
        .returning({ id: savedKnowledge.id });

      if (!deleted.length) {
        return sendApiError(res, 404, 'SAVED_NOT_FOUND', 'Saved item not found.');
      }
      res.status(204).send();
    } catch (err) {
      console.error('Delete saved knowledge error:', err);
      return sendApiError(res, 500, 'DELETE_SAVED_FAILED', 'Unable to remove saved item.');
    }
  });

  api.post('/learning/effort-feedback', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rating = Number(req.body?.self_reported_effort);
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        return sendApiError(res, 400, 'VALIDATION_ERROR', 'Effort rating must be between 1 and 5.');
      }
      const [created] = await db
        .insert(learningProgress)
        .values({
          userUid: req.dbUser!.uid,
          sessionId: req.body?.session_id || null,
          eventType: 'effort_feedback',
          topic: 'Cognitive Effort',
          selfReportedEffort: Math.round(rating),
          feedback: String(req.body?.feedback || ''),
        })
        .returning();

      res.status(201).json({
        id: created.id,
        self_reported_effort: created.selfReportedEffort,
        created_at: created.createdAt.toISOString(),
      });
    } catch (err) {
      console.error('Save effort feedback error:', err);
      return sendApiError(res, 500, 'EFFORT_SAVE_FAILED', 'Unable to record feedback.');
    }
  });

  app.use('/api/v1', api);

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');
  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`KNOWFLOW AI server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
