import { ORPCError } from '@orpc/server';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { roles } from '../../shared/crm';
import { db } from '../database';
import { customers, incomingProposals as table, user } from '../database/schema';
import { privatePdfStorage } from './private-pdfs';
import { proposalKeyDigest } from './proposal-key';

export const proposalNotFound = () => new ORPCError('NOT_FOUND', { message: 'Pedido não encontrado.' });
const normalNif = (value: string) => value.replace(/[\s.-]/g, '').replace(/^PT/i, '');

export function assignProposal(id: string, ownerId: string, actorId: string) {
  return db.transaction(async tx => {
    const [row] = await tx.select().from(table).where(and(eq(table.id, id), isNull(table.deletedAt)));
    if (!row) throw proposalNotFound();
    if (row.deletionStartedAt || row.status === 'Atribuído') throw new ORPCError('CONFLICT', { message: row.deletionStartedAt ? 'Este pedido está a ser eliminado.' : 'Este pedido já foi atribuído. Altere o responsável em Clientes.' });
    const [owner] = await tx.select({ role: user.role }).from(user).where(eq(user.id, ownerId));
    if (!owner || !roles.some(role => role === owner.role)) throw new ORPCError('BAD_REQUEST', { message: 'Selecione um responsável válido.' });
    const { nif: receivedNif, phone, email, address, services, consumption, power, supplier } = row.details;
    const nif = normalNif(receivedNif);
    if (receivedNif && !/^\d{9}$/.test(nif)) throw new ORPCError('BAD_REQUEST', { message: 'O NIF recebido não é válido. Peça a correção da ficha no CRM de origem.' });
    // As fichas criadas na Greencom guardam apenas os 9 dígitos; o NIF vazio nunca identifica uma ficha.
    const matches = nif ? await tx.select({ id: customers.id }).from(customers).where(eq(customers.nif, nif)).limit(2) : [];
    if (matches.length > 1) throw new ORPCError('CONFLICT', { message: 'Há mais de uma ficha com este NIF em Clientes. Resolva o duplicado antes de atribuir.' });
    const reused = Boolean(matches.length);
    let customerId: string;
    if (matches[0]) {
      customerId = matches[0].id;
      await tx.update(customers).set({ ownerId }).where(eq(customers.id, customerId));
    } else {
      const [created] = await tx.insert(customers).values({ name: row.name, nif, phone, email, address, services, consumption, power, supplier,
        notes: '', status: 'Em espera', ownerId, authorId: actorId }).returning({ id: customers.id });
      if (!created) throw new ORPCError('INTERNAL_SERVER_ERROR');
      customerId = created.id;
    }
    await tx.update(table).set({ customerId, status: 'Atribuído' }).where(eq(table.id, id));
    return { customerId, reused };
  });
}

export async function removeProposal(id: string) {
  const now = new Date().toISOString();
  // Bloquear edição, reenvio e novas descargas antes de tocar no armazenamento.
  const [row] = await db.update(table).set({ deletionStartedAt: sql`coalesce(${table.deletionStartedAt}, ${now})` })
    .where(and(eq(table.id, id), isNull(table.deletedAt)))
    .returning({ key: table.idempotencyKey, details: table.details });
  if (!row) {
    const [existing] = await db.select({ deletedAt: table.deletedAt }).from(table).where(eq(table.id, id));
    if (existing?.deletedAt) return { ok: true };
    throw proposalNotFound();
  }
  const attachments = row.details.attachments ?? [];
  try {
    if (attachments.length) {
      const storage = privatePdfStorage();
      const results = await Promise.allSettled(attachments.map(file => storage.remove(file.key)));
      if (results.some(result => result.status === 'rejected')) throw new Error('Attachment removal failed');
    }
  } catch {
    throw new ORPCError('SERVICE_UNAVAILABLE', { message: 'Não foi possível eliminar todos os PDFs. Volte a tentar eliminar o pedido.' });
  }
  // Conservar só a marca técnica de idempotência, para que o pedido não volte num reenvio.
  await db.update(table).set({ deletedAt: now, sourceId: '', name: '', customerId: null, status: 'Pendente',
    idempotencyKey: row.key.startsWith('#') ? row.key : proposalKeyDigest(row.key),
    details: { nif: '', phone: '', email: '', address: '', services: [], consumption: '', power: '', supplier: '' } })
    .where(and(eq(table.id, id), isNull(table.deletedAt)));
  return { ok: true };
}
