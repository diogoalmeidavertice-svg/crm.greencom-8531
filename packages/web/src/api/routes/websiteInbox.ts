import { ORPCError } from '@orpc/server';
import { and, desc, eq, lt, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../database';
import { incomingWebsiteRequests as table } from '../database/schema';
import { privateObjectStorage } from '../lib/private-pdfs';
import { admin } from '../middleware/auth';

const summary = { id: table.id, name: table.name, service: table.service, receivedAt: table.receivedAt };
const get = async (id: string) => {
  const [item] = await db.select({ ...summary, customerType: table.customerType, email: table.email, phone: table.phone,
    message: table.message, consentAt: table.consentAt, attachments: table.attachments }).from(table).where(eq(table.id, id));
  if (!item) throw new ORPCError('NOT_FOUND', { message: 'Pedido não encontrado.' });
  return item;
};
const pageSize = 25;
const cursor = z.object({ id: z.uuid(), receivedAt: z.iso.datetime() });

export const websiteInbox = {
  list: admin.input(z.object({ before: cursor.optional() })).handler(async ({ input: { before } }) => {
    const rows = await db.select(summary).from(table).where(before ? or(lt(table.receivedAt, before.receivedAt), and(eq(table.receivedAt, before.receivedAt), lt(table.id, before.id))) : undefined)
      .orderBy(desc(table.receivedAt), desc(table.id)).limit(pageSize + 1);
    const items = rows.slice(0, pageSize);
    const last = items.at(-1);
    return { items, next: rows.length > pageSize && last ? { id: last.id, receivedAt: last.receivedAt } : null };
  }),
  detail: admin.input(z.object({ id: z.uuid() })).handler(async ({ input }) => {
    const item = await get(input.id);
    return { ...item, attachments: item.attachments.map(({ id, name, size, type }) => ({ id, name, size, type })) };
  }),
  download: admin.input(z.object({ id: z.uuid(), attachmentId: z.uuid() })).handler(async ({ input }) => {
    const item = await get(input.id);
    const file = item.attachments.find(({ id }) => id === input.attachmentId);
    if (!file) throw new ORPCError('NOT_FOUND', { message: 'Anexo não encontrado.' });
    try { return { url: await privateObjectStorage().downloadUrl(file.key, file.name) }; }
    catch { throw new ORPCError('SERVICE_UNAVAILABLE', { message: 'Não foi possível preparar a descarga.' }); }
  }),
};
