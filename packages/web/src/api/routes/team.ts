import { ORPCError } from '@orpc/server';
import { and, count, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { roles } from '../../shared/crm';
import { auth } from '../auth';
import { db } from '../database';
import { account, customers, session, user } from '../database/schema';
import { admin, asPerson, authed, personColumns } from '../middleware/auth';
import { createPerson, passwordText, personInput } from './access';
import { idInput, requireUser, visibleTo } from './customers';

export const team = {
  directory: authed.handler(async ({ context: { actor } }) => {
    const ownAndAssigned = db.select({ id: customers.ownerId }).from(customers).where(visibleTo(actor));
    const rows = await db.select({ id: user.id, name: user.name, role: user.role }).from(user).where(actor.role === 'sales' ? inArray(user.id, ownAndAssigned) : undefined).orderBy(user.name);
    return rows.map(row => asPerson({ ...row, username: null }));
  }),
  list: admin.handler(async () => {
    const [users, totals] = await Promise.all([db.select(personColumns).from(user).orderBy(user.name), db.select({ id: customers.ownerId, total: count() }).from(customers).groupBy(customers.ownerId)]);
    return users.map(row => ({ ...asPerson(row), customerCount: totals.find(item => item.id === row.id)?.total ?? 0 }));
  }),
  create: admin.input(personInput.extend({ role: z.enum(roles) })).handler(({ input }) => createPerson(input, input.role)),
  reset: admin.input(idInput.extend({ password: passwordText })).handler(async ({ input }) => {
    await requireUser(input.id);
    const password = await (await auth.$context).password.hash(input.password);
    await db.batch([db.update(account).set({ password }).where(and(eq(account.userId, input.id), eq(account.providerId, 'credential'))), db.delete(session).where(eq(session.userId, input.id))]);
    return { ok: true };
  }),
  transfer: admin.input(z.object({ from: idInput.shape.id, to: idInput.shape.id })).handler(async ({ input }) => {
    if (input.from === input.to) throw new ORPCError('BAD_REQUEST', { message: 'Escolha outro utilizador.' });
    await requireUser(input.from);
    await requireUser(input.to);
    const changed = await db.update(customers).set({ ownerId: input.to }).where(eq(customers.ownerId, input.from)).returning({ id: customers.id });
    return { count: changed.length };
  }),
  remove: admin.input(idInput).handler(async ({ context: { actor }, input }) => {
    if (actor.id === input.id) throw new ORPCError('FORBIDDEN', { message: 'Não pode apagar a sua própria conta.' });
    await db.delete(user).where(eq(user.id, input.id));
    return { ok: true };
  }),
};
