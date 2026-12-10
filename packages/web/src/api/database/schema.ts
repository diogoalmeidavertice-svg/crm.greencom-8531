import { index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import type { ProposalIntake, ProposalStatus } from '../../shared/crm';
import { user } from './auth-schema';
export * from './auth-schema';

export const setup = sqliteTable('crm_setup', { id: text('id').primaryKey() });
export const customers = sqliteTable('crm_customers', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull(), nif: text('nif').notNull(), phone: text('phone').notNull(), email: text('email').notNull(),
  address: text('address').notNull(), services: text('services', { mode: 'json' }).$type<string[]>().notNull(),
  consumption: text('consumption').notNull(), power: text('power').notNull(), supplier: text('supplier').notNull(), notes: text('notes').notNull(),
  status: text('status').notNull(), ownerId: text('owner_id').references(() => user.id, { onDelete: 'set null' }),
  authorId: text('author_id').references(() => user.id, { onDelete: 'set null' }),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
}, t => [index('crm_customer_owner').on(t.ownerId), index('crm_customer_author').on(t.authorId)]);
export const events = sqliteTable('crm_events', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text('title').notNull(), date: text('date').notNull(), time: text('time').notNull(), notes: text('notes').notNull(),
  ownerId: text('owner_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  customerId: text('customer_id').references(() => customers.id, { onDelete: 'set null' }),
}, t => [index('crm_event_date').on(t.date), index('crm_event_owner').on(t.ownerId)]);
export const reports = sqliteTable('crm_reports', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  customerId: text('customer_id').notNull().references(() => customers.id, { onDelete: 'cascade' }),
  authorId: text('author_id').notNull(), authorName: text('author_name').notNull(),
  note: text('note').notNull(), status: text('status').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
}, t => [index('crm_report_customer').on(t.customerId), index('crm_report_author').on(t.authorId)]);

export const incomingProposals = sqliteTable('crm_incoming_proposals', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  idempotencyKey: text('idempotency_key').notNull(),
  sourceId: text('source_id').notNull(),
  name: text('name').notNull(),
  details: text('details', { mode: 'json' }).$type<Omit<ProposalIntake, 'sourceId' | 'name'> & { attachments?: StoredProposalPdf[] }>().notNull(),
  status: text('status').$type<ProposalStatus>().notNull().default('Pendente'),
  customerId: text('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  deletionStartedAt: text('deletion_started_at'),
  deletedAt: text('deleted_at'),
  receivedAt: text('received_at').notNull().$defaultFn(() => new Date().toISOString()),
}, t => [uniqueIndex('crm_incoming_proposals_key').on(t.idempotencyKey), index('crm_incoming_proposals_received').on(t.receivedAt)]);

export type StoredProposalPdf = { id: string; key: string; name: string; size: number; sha256: string };
