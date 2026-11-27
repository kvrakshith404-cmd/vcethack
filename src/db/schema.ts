import { relations } from 'drizzle-orm';
import {
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default('Researcher'),
  role: text('role').notNull().default('researcher'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const documents = pgTable('documents', {
  id: uuid('id').defaultRandom().primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  originalFilename: text('original_filename').notNull(),
  fileType: text('file_type').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSize: integer('file_size').notNull(),
  rawContentBase64: text('raw_content_base64'),
  processingStatus: text('processing_status').notNull().default('queued'),
  processingError: text('processing_error'),
  extractedTextStatus: text('extracted_text_status').notNull().default('pending'),
  totalPages: integer('total_pages').notNull().default(0),
  uploadedAt: timestamp('uploaded_at', { withTimezone: true }).defaultNow().notNull(),
});

export const documentPages = pgTable('document_pages', {
  id: serial('id').primaryKey(),
  documentId: uuid('document_id')
    .notNull()
    .references(() => documents.id, { onDelete: 'cascade' }),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  pageNumber: integer('page_number').notNull(),
  extractedText: text('extracted_text').notNull(),
});

export const documentChunks = pgTable('document_chunks', {
  id: serial('id').primaryKey(),
  documentId: uuid('document_id')
    .notNull()
    .references(() => documents.id, { onDelete: 'cascade' }),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  pageNumber: integer('page_number').notNull().default(1),
  chunkIndex: integer('chunk_index').notNull(),
  content: text('content').notNull(),
  tokenCount: integer('token_count').notNull().default(0),
  embeddingJson: jsonb('embedding_json').$type<number[]>(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  learningDepth: text('learning_depth').notNull().default('beginner'),
  selectedTool: text('selected_tool').notNull().default('brief-description'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const messages = pgTable('messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id')
    .notNull()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  role: text('role').notNull(),
  content: text('content').notNull(),
  sourcesJson: jsonb('sources_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const knowledgeGraphNodes = pgTable('knowledge_graph_nodes', {
  id: serial('id').primaryKey(),
  sessionId: uuid('session_id')
    .notNull()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  nodeKey: text('node_key').notNull(),
  label: text('label').notNull(),
  category: text('category').notNull().default('concept'),
  typeLabel: text('type_label').notNull().default('Core Concept'),
  summary: text('summary').notNull().default(''),
  pages: text('pages').notNull().default(''),
  x: doublePrecision('x').notNull().default(0),
  y: doublePrecision('y').notNull().default(0),
  z: doublePrecision('z').notNull().default(0),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
});

export const knowledgeGraphEdges = pgTable('knowledge_graph_edges', {
  id: serial('id').primaryKey(),
  sessionId: uuid('session_id')
    .notNull()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  sourceKey: text('source_key').notNull(),
  targetKey: text('target_key').notNull(),
  relation: text('relation').notNull().default('connects_to'),
  label: text('label').notNull().default('relates to'),
});

export const savedKnowledge = pgTable('saved_knowledge', {
  id: uuid('id').defaultRandom().primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  content: text('content').notNull(),
  category: text('category').notNull().default('Learning Notes'),
  sourceReference: text('source_reference').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const quizzes = pgTable('quizzes', {
  id: uuid('id').defaultRandom().primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  sessionId: uuid('session_id').references(() => sessions.id, { onDelete: 'set null' }),
  difficulty: text('difficulty').notNull().default('beginner'),
  questionsJson: jsonb('questions_json').$type<Array<Record<string, unknown>>>().notNull(),
  score: integer('score'),
  totalQuestions: integer('total_questions').notNull().default(0),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const learningProgress = pgTable('learning_progress', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  sessionId: uuid('session_id').references(() => sessions.id, { onDelete: 'set null' }),
  eventType: text('event_type').notNull(),
  topic: text('topic').notNull().default('General'),
  score: doublePrecision('score'),
  selfReportedEffort: integer('self_reported_effort'),
  feedback: text('feedback').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  documents: many(documents),
  sessions: many(sessions),
  savedKnowledge: many(savedKnowledge),
  quizzes: many(quizzes),
  learningProgress: many(learningProgress),
}));

export const documentsRelations = relations(documents, ({ one, many }) => ({
  owner: one(users, {
    fields: [documents.userUid],
    references: [users.uid],
  }),
  pages: many(documentPages),
  chunks: many(documentChunks),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  owner: one(users, {
    fields: [sessions.userUid],
    references: [users.uid],
  }),
  messages: many(messages),
  graphNodes: many(knowledgeGraphNodes),
  graphEdges: many(knowledgeGraphEdges),
}));
