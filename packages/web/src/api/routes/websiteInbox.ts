import { ORPCError } from '@orpc/server';
import { and, desc, eq, isNull, lt, or } from 'drizzle-orm';
import { z } from 'zod';
import { websiteRequestStatuses } from '../../shared/crm';
import { db } from '../database';
import { customers, incomingWebsiteRequests as table } from '../database/schema';
import { privateObjectStorage } from '../lib/private-pdfs';
import { assignWebsiteRequest, removeWebsiteRequest, websiteDeletionConflict, websiteRequestNotFound } from '../lib/website-management';
import { admin } from '../middleware/auth';

const workflow = { id: table.id, status: table.status, customerId: table.customerId, deletionStartedAt: table.deletionStartedAt };
const summary = { ...workflow, name: table.name, service: table.service, receivedAt: table.receivedAt };
const get = async (id: string) => {
  const [item] = await db.select({ ...summary, customerType: table.customerType, email: table.email, phone: table.phone,
    message: table.message, consentAt: table.consentAt, attachments: table.attachments, ownerId: customers.ownerId }).from(table)
    .leftJoin(customers, eq(customers.id, table.customerId)).where(and(eq(table.id, id), isNull(table.deletedAt)));
  if (!item) throw websiteRequestNotFound();
  return item;
};
const pageSize = 25;
const cursor = z.object({ id: z.uuid(), receivedAt: z.iso.datetime() });
const request = z.object({ id: z.uuid() });

export const websiteInbox = {
  list: admin.input(z.object({ before: cursor.optional() })).handler(async ({ input: { before } }) => {
    const rows = await db.select(summary).from(table).where(and(isNull(table.deletedAt), before ?
      or(lt(table.receivedAt, before.receivedAt), and(eq(table.receivedAt, before.receivedAt), lt(table.id, before.id))) : undefined))
      .orderBy(desc(table.receivedAt), desc(table.id)).limit(pageSize + 1);
    const items = rows.slice(0, pageSize);
    const last = items.at(-1);
    return { items, next: rows.length > pageSize && last ? { id: last.id, receivedAt: last.receivedAt } : null };
  }),
  detail: admin.input(request).handler(async ({ input }) => {
    const item = await get(input.id);
    return { ...item, attachments: item.deletionStartedAt ? [] : item.attachments.map(({ id, name, size, type }) => ({ id, name, size, type })) };
  }),
  forCustomer: admin.input(z.object({ customerId: z.string().min(1).max(128) })).handler(async ({ input }) => {
    const [item] = await db.select({ ...workflow, ownerId: customers.ownerId }).from(table)
      .innerJoin(customers, eq(customers.id, table.customerId)).where(and(eq(table.customerId, input.customerId), isNull(table.deletedAt)));
    return item ?? null;
  }),
  setStatus: admin.input(request.extend({ status: z.enum(websiteRequestStatuses) })).handler(async ({ input }) => {
    const [updated] = await db.update(table).set({ status: input.status })
      .where(and(eq(table.id, input.id), isNull(table.deletedAt), isNull(table.deletionStartedAt))).returning({ status: table.status });
    if (!updated) {
      await get(input.id);
      throw websiteDeletionConflict();
    }
    return updated;
  }),
  assign: admin.input(request.extend({ ownerId: z.string().min(1).max(128) })).handler(({ context, input }) =>
    assignWebsiteRequest(input.id, input.ownerId, context.actor.id)),
  remove: admin.input(request).handler(({ input }) => removeWebsiteRequest(input.id)),
  download: admin.input(request.extend({ attachmentId: z.uuid() })).handler(async ({ input }) => {
    const item = await get(input.id);
    if (item.deletionStartedAt) throw websiteDeletionConflict();
    const file = item.attachments.find(({ id }) => id === input.attachmentId);
    if (!file) throw new ORPCError('NOT_FOUND', { message: 'Anexo não encontrado.' });
    try { return { url: await privateObjectStorage().downloadUrl(file.key, file.name) }; }
    catch { throw new ORPCError('SERVICE_UNAVAILABLE', { message: 'Não foi possível preparar a descarga.' }); }
  }),
};
