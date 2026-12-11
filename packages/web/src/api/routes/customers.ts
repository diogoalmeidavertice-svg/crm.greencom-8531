import { ORPCError } from '@orpc/server';
import { and, desc, eq, inArray, or, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { statuses, services, type Person } from '../../shared/crm';
import { db } from '../database';
import { customers as customerTable, incomingProposals, incomingWebsiteRequests, user } from '../database/schema';
import { admin, authed } from '../middleware/auth';

const blank = z.string().trim().max(250).default('');
export const idInput = z.object({ id: z.string().min(1).max(128) });
const form = z.object({
  name: z.string().trim().min(2).max(160), nif: z.string().trim().regex(/^([0-9]{9})?$/, 'Indique um NIF de 9 dígitos ou deixe em branco.').default(''),
  phone: blank, email: z.union([z.literal(''), z.email()]).default(''), address: blank,
  services: z.array(z.enum(services)).max(3).default([]), consumption: blank, power: blank, supplier: blank,
  notes: z.string().trim().max(6000).default(''), status: z.enum(statuses).default('Em espera'), ownerId: z.string().max(128).nullable().default(null),
});
export function visibleTo(actor: Person): SQL | undefined {
  if (actor.role === 'admin') return undefined;
  return actor.role === 'call' ? or(eq(customerTable.ownerId, actor.id), eq(customerTable.authorId, actor.id)) : eq(customerTable.ownerId, actor.id);
}
export const canEditCustomer = (actor: Person, row: { ownerId: string | null }) => actor.role === 'admin' || row.ownerId === actor.id;
export async function requireCustomer(actor: Person, id: string, edit = false) {
  const [row] = await db.select().from(customerTable).where(and(eq(customerTable.id, id), visibleTo(actor)));
  if (!row) throw new ORPCError('NOT_FOUND', { message: 'Ficha não encontrada.' });
  if (edit && !canEditCustomer(actor, row)) throw new ORPCError('FORBIDDEN', { message: 'Esta ficha está disponível apenas para leitura.' });
  return row;
}
export async function requireUser(id: string) {
  const [row] = await db.select({ id: user.id, role: user.role }).from(user).where(eq(user.id, id));
  if (!row) throw new ORPCError('BAD_REQUEST', { message: 'Responsável inválido.' });
  return row;
}
export const customers = {
  list: authed.handler(async ({ context: { actor } }) => (await db.select().from(customerTable).where(visibleTo(actor)).orderBy(desc(customerTable.createdAt))).map(row => ({ ...row, editable: canEditCustomer(actor, row) }))),
  save: authed.input(form.extend({ id: idInput.shape.id.optional() })).handler(async ({ context: { actor }, input }) => {
    const { id, ownerId, ...fields } = input;
    if (id) {
      const row = await requireCustomer(actor, id, true);
      if (actor.role !== 'admin' && ownerId !== row.ownerId) throw new ORPCError('FORBIDDEN', { message: 'Só um administrador pode reatribuir fichas.' });
      if (ownerId && actor.role === 'admin') await requireUser(ownerId);
      const [updated] = await db.update(customerTable).set({ ...fields, ...(actor.role === 'admin' ? { ownerId } : {}) }).where(and(eq(customerTable.id, id), actor.role === 'admin' ? undefined : eq(customerTable.ownerId, actor.id))).returning({ id: customerTable.id });
      if (!updated) throw new ORPCError('FORBIDDEN', { message: 'A ficha deixou de estar na sua carteira.' });
      return updated;
    }
    let assigned = ownerId;
    if (actor.role === 'sales') {
      if (ownerId && ownerId !== actor.id) throw new ORPCError('FORBIDDEN');
      assigned = actor.id;
    }
    if (actor.role === 'call') {
      assigned = ownerId ?? actor.id;
      const target = await requireUser(assigned);
      if (target.id !== actor.id && target.role === 'call') throw new ORPCError('FORBIDDEN');
    } else if (assigned) await requireUser(assigned);
    const [created] = await db.insert(customerTable).values({ ...fields, ownerId: assigned, authorId: actor.id }).returning({ id: customerTable.id });
    return created;
  }),
  remove: admin.input(idInput).handler(async ({ input }) => {
    await db.transaction(async tx => {
      await tx.update(incomingProposals).set({ customerId: null }).where(eq(incomingProposals.customerId, input.id));
      await tx.update(incomingWebsiteRequests).set({ customerId: null }).where(eq(incomingWebsiteRequests.customerId, input.id));
      await tx.delete(customerTable).where(eq(customerTable.id, input.id));
    });
    return { ok: true };
  }),
  assign: admin.input(z.object({ ids: z.array(idInput.shape.id).min(1).max(200), ownerId: idInput.shape.id.nullable() })).handler(async ({ input }) => {
    if (input.ownerId) await requireUser(input.ownerId);
    const rows = await db.update(customerTable).set({ ownerId: input.ownerId }).where(inArray(customerTable.id, input.ids)).returning({ id: customerTable.id });
    return { count: rows.length };
  }),
};
