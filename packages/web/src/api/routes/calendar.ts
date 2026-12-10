import { ORPCError } from '@orpc/server';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../database';
import { customers, events } from '../database/schema';
import { authed } from '../middleware/auth';
import { idInput, requireCustomer, requireUser, visibleTo } from './customers';

export const calendar = {
  list: authed.input(z.object({ start: z.iso.date(), end: z.iso.date(), today: z.iso.date(), ownerId: idInput.shape.id.optional() })).handler(async ({ context: { actor }, input }) => {
    const scope = actor.role === 'sales' ? actor.id : input.ownerId;
    const owner = scope ? eq(events.ownerId, scope) : undefined;
    const select = () => db.select({ event: events, customer: customers.name, customerId: customers.id }).from(events).leftJoin(customers, and(eq(events.customerId, customers.id), visibleTo(actor)));
    const [monthly, upcoming] = await Promise.all([
      select().where(and(owner, gte(events.date, input.start), lte(events.date, input.end))).orderBy(asc(events.date), asc(events.time)),
      select().where(and(owner, gte(events.date, input.today))).orderBy(asc(events.date), asc(events.time)).limit(8),
    ]);
    const map = ({ event, customer, customerId }: typeof monthly[number]) => ({ ...event, customerId, customerName: customer, editable: actor.role === 'admin' || (actor.role === 'sales' && actor.id === event.ownerId) });
    return { monthly: monthly.map(map), upcoming: upcoming.map(map) };
  }),
  save: authed.input(z.object({ id: idInput.shape.id.optional(), title: z.string().trim().min(1).max(140), date: z.iso.date(), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^$/).default(''), notes: z.string().trim().max(5000).default(''), customerId: idInput.shape.id.nullable(), ownerId: idInput.shape.id })).handler(async ({ input, context: { actor } }) => {
    const { id, ...fields } = input;
    if (actor.role === 'sales' && fields.ownerId !== actor.id) throw new ORPCError('FORBIDDEN');
    if (actor.role === 'call' && id) throw new ORPCError('FORBIDDEN');
    await requireUser(fields.ownerId);
    if (fields.customerId) await requireCustomer(actor, fields.customerId);
    if (id) {
      const [changed] = await db.update(events).set(fields).where(and(eq(events.id, id), actor.role === 'admin' ? undefined : eq(events.ownerId, actor.id))).returning({ id: events.id });
      if (!changed) throw new ORPCError('NOT_FOUND');
      return changed;
    }
    const [created] = await db.insert(events).values(fields).returning({ id: events.id });
    return created;
  }),
  remove: authed.input(idInput).handler(async ({ input, context: { actor } }) => {
    if (actor.role === 'call') throw new ORPCError('FORBIDDEN');
    const [removed] = await db.delete(events).where(and(eq(events.id, input.id), actor.role === 'admin' ? undefined : eq(events.ownerId, actor.id))).returning({ id: events.id });
    if (!removed) throw new ORPCError('NOT_FOUND');
    return { ok: true };
  }),
};
