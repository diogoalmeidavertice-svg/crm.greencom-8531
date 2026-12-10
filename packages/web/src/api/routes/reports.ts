import { ORPCError } from '@orpc/server';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { statuses } from '../../shared/crm';
import { db } from '../database';
import { customers, reports as reportTable } from '../database/schema';
import { authed } from '../middleware/auth';
import { idInput, requireCustomer } from './customers';

export const reports = {
  list: authed.input(z.object({ customerId: idInput.shape.id.optional() })).handler(async ({ input, context: { actor } }) => {
    if (input.customerId) await requireCustomer(actor, input.customerId, true);
    return db.select({ report: reportTable, customerName: customers.name }).from(reportTable).innerJoin(customers, eq(customers.id, reportTable.customerId)).where(and(
      input.customerId ? eq(reportTable.customerId, input.customerId) : undefined,
      actor.role === 'sales' && !input.customerId ? eq(reportTable.authorId, actor.id) : undefined,
      actor.role !== 'admin' && (actor.role === 'call' || input.customerId) ? eq(customers.ownerId, actor.id) : undefined,
    )).orderBy(desc(reportTable.createdAt)).limit(200).then(rows => rows.map(({ report, customerName }) => ({ ...report, customerName })));
  }),
  create: authed.input(z.object({ customerId: idInput.shape.id, status: z.enum(statuses), note: z.string().trim().min(2).max(6000) })).handler(async ({ input, context: { actor } }) => {
    await requireCustomer(actor, input.customerId, true);
    const condition = and(eq(customers.id, input.customerId), actor.role === 'admin' ? undefined : eq(customers.ownerId, actor.id));
    const reportId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const [created] = await db.batch([
      db.insert(reportTable).select(db.select({ id: sql<string>`${reportId}`.as('id'), customerId: customers.id, authorId: sql<string>`${actor.id}`.as('author_id'), authorName: sql<string>`${actor.name}`.as('author_name'), note: sql<string>`${input.note}`.as('note'), status: sql<string>`${input.status}`.as('status'), createdAt: sql<string>`${createdAt}`.as('created_at') }).from(customers).where(condition)).returning({ id: reportTable.id }),
      db.update(customers).set({ status: input.status }).where(condition),
    ]);
    if (!created[0]) throw new ORPCError('FORBIDDEN', { message: 'A ficha deixou de estar na sua carteira.' });
    return created[0];
  }),
};
