import { ORPCError } from '@orpc/server';
import { and, desc, eq, isNull, ne } from 'drizzle-orm';
import { z } from 'zod';
import { proposalStatuses } from '../../shared/crm';
import { db } from '../database';
import { incomingProposals as table } from '../database/schema';
import { assignProposal, proposalNotFound, removeProposal } from '../lib/proposal-management';
import { privatePdfStorage } from '../lib/private-pdfs';
import { admin } from '../middleware/auth';

const id = z.uuid();
const summary = { deletionStartedAt: table.deletionStartedAt, id: table.id, sourceId: table.sourceId, name: table.name, status: table.status, receivedAt: table.receivedAt };
const visible = (value: string) => and(eq(table.id, value), isNull(table.deletedAt));

export const proposalInbox = {
  list: admin.handler(() => db.select(summary).from(table).where(isNull(table.deletedAt)).orderBy(desc(table.receivedAt))),
  detail: admin.input(z.object({ id })).handler(async ({ input }) => {
    const [row] = await db.select({ ...summary, details: table.details, customerId: table.customerId }).from(table).where(visible(input.id));
    if (!row) throw proposalNotFound();
    const { attachments, ...fields } = row.details;
    return { ...row, details: fields, attachments: (attachments ?? []).map(({ id, name, size }) => ({ id, name, size })) };
  }),
  downloadPdf: admin.input(z.object({ id, attachmentId: z.uuid() })).handler(async ({ input }) => {
    const [row] = await db.select({ details: table.details }).from(table).where(and(visible(input.id), isNull(table.deletionStartedAt)));
    const file = row?.details.attachments?.find(value => value.id === input.attachmentId);
    if (!file) throw proposalNotFound();
    try { return { url: await privatePdfStorage().downloadUrl(file.key, file.name) }; }
    catch { throw new ORPCError('SERVICE_UNAVAILABLE', { message: 'Não foi possível descarregar o PDF.' }); }
  }),
  assign: admin.input(z.object({ id, ownerId: z.string().min(1).max(128) })).handler(({ input, context }) => assignProposal(input.id, input.ownerId, context.actor.id)),
  remove: admin.input(z.object({ id })).handler(({ input }) => removeProposal(input.id)),
  setStatus: admin.input(z.object({ id, status: z.enum(proposalStatuses) })).handler(async ({ input }) => {
    const [row] = await db.update(table).set({ status: input.status }).where(and(visible(input.id), isNull(table.deletionStartedAt), ne(table.status, 'Atribuído'))).returning(summary);
    if (!row) {
      const [current] = await db.select({ id: table.id }).from(table).where(visible(input.id));
      if (!current) throw proposalNotFound();
      throw new ORPCError('CONFLICT', { message: 'O estado deste pedido já não pode ser alterado.' });
    }
    return row;
  }),
};
