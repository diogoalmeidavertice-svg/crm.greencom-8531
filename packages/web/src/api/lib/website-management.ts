import { ORPCError } from '@orpc/server';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { roles } from '../../shared/crm';
import { db } from '../database';
import { customers, incomingWebsiteRequests as table, user } from '../database/schema';
import { privateObjectStorage } from './private-pdfs';

export const websiteRequestNotFound = () => new ORPCError('NOT_FOUND', { message: 'Pedido não encontrado.' });
export const websiteDeletionConflict = () => new ORPCError('CONFLICT', { message: 'Este pedido está a ser eliminado.' });
const customerServices: Record<string, string[]> = {
  'Eletricidade & Gás Natural': ['Eletricidade', 'Gás'],
  'Fotovoltaico, BESS, Armazenamento & Mobilidade': ['Solar'],
};

export function assignWebsiteRequest(id: string, ownerId: string, actorId: string) {
  // libSQL opens a write transaction: creation and linking must commit together, including on retries.
  return db.transaction(async tx => {
    const [row] = await tx.select().from(table).where(and(eq(table.id, id), isNull(table.deletedAt)));
    if (!row) throw websiteRequestNotFound();
    if (row.deletionStartedAt) throw websiteDeletionConflict();
    const [owner] = await tx.select({ role: user.role }).from(user).where(eq(user.id, ownerId));
    if (!owner || !roles.some(role => role === owner.role)) throw new ORPCError('BAD_REQUEST', { message: 'Selecione um responsável válido.' });
    if (row.customerId) {
      const [linked] = await tx.update(customers).set({ ownerId }).where(eq(customers.id, row.customerId)).returning({ id: customers.id });
      if (linked) return { customerId: linked.id, created: false };
    }
    // Do not infer identity or copy the private message or attachments into the commercial portfolio.
    const [created] = await tx.insert(customers).values({ name: row.name.slice(0, 160).trimEnd(), email: row.email, phone: row.phone,
      nif: '', address: '', services: customerServices[row.service] ?? [], consumption: '', power: '', supplier: '', notes: '',
      status: 'Em espera', ownerId, authorId: actorId }).returning({ id: customers.id });
    if (!created) throw new ORPCError('INTERNAL_SERVER_ERROR');
    await tx.update(table).set({ customerId: created.id }).where(eq(table.id, id));
    return { customerId: created.id, created: true };
  });
}

export async function removeWebsiteRequest(id: string) {
  const now = new Date().toISOString();
  const [row] = await db.update(table).set({ deletionStartedAt: sql`coalesce(${table.deletionStartedAt}, ${now})` })
    .where(and(eq(table.id, id), isNull(table.deletedAt))).returning({ attachments: table.attachments });
  if (!row) {
    const [existing] = await db.select({ deletedAt: table.deletedAt }).from(table).where(eq(table.id, id));
    if (existing?.deletedAt) return { ok: true };
    throw websiteRequestNotFound();
  }
  try {
    if (row.attachments.length) {
      const storage = privateObjectStorage();
      const results = await Promise.allSettled(row.attachments.map(file => {
        if (file.key !== `greencom-website-files/${id}/${file.id}`) return Promise.reject(new Error('Unexpected object key'));
        return storage.remove(file.key);
      }));
      if (results.some(result => result.status === 'rejected')) throw new Error('Attachment removal failed');
    }
  } catch {
    throw new ORPCError('SERVICE_UNAVAILABLE', { message: 'Não foi possível eliminar todos os anexos. Volte a tentar eliminar o pedido.' });
  }
  // Retain the random idempotency key as a tombstone; leave the customer and its history untouched.
  await db.update(table).set({ deletedAt: now, fingerprint: '', name: '', customerType: '', email: '', phone: '', service: '', message: '',
    consentAt: '', attachments: [], customerId: null, status: 'Pendente' }).where(and(eq(table.id, id), isNull(table.deletedAt)));
  return { ok: true };
}
