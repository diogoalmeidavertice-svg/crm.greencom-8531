import { createHash, timingSafeEqual } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import type { Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { proposalInboxPath } from '../../shared/crm';
import { db } from '../database';
import { incomingProposals as table, type StoredProposalPdf } from '../database/schema';
import { isPdf, MAX_PDF_BYTES, MAX_PDFS, PDF_TYPE, privatePdfStorage, validPdfName } from '../lib/private-pdfs';

import { proposalKeyDigest } from '../lib/proposal-key';

const digest = (value: string) => createHash('sha256').update(value).digest();
const field = (max: number) => z.string().trim().max(max).default('');
const intake = z.strictObject({
  id: z.string().trim().min(1).max(160), name: z.string().trim().min(1).max(250),
  nif: field(50), phone: field(80), email: field(320), address: field(1000),
  services: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  consumption: field(250), power: field(250), supplier: field(250),
});
function configuredOrigin() {
  try {
    const url = new URL(process.env.WEBSITE_URL ?? '');
    if (url.protocol === 'https:' && !url.username && !url.password) return url.origin;
  } catch { /* Sem origem HTTPS configurada. */ }
  return null;
}

export async function authorizeProposalIntake(c: Context, next: () => Promise<void>) {
  c.header('Cache-Control', 'no-store');
  const secret = process.env.PROPOSAL_INBOX_TOKEN;
  if (!secret || !configuredOrigin()) return c.json({ error: 'Intake unavailable' }, 503);
  const supplied = c.req.header('Authorization')?.match(/^Bearer ([^\s,]+)$/i)?.[1];
  if (!supplied || !timingSafeEqual(digest(supplied), digest(secret))) {
    c.header('WWW-Authenticate', 'Bearer');
    return c.json({ error: 'Unauthorized' }, 401);
  }
  await next();
}

const metadataLimit = 16 * 1024;
const contentType = (c: Context) => c.req.header('Content-Type')?.split(';')[0]?.trim().toLowerCase();
const jsonLimit = bodyLimit({ maxSize: metadataLimit, onError: c => c.json({ error: 'Payload too large' }, 413) });
const multipartLimit = bodyLimit({ maxSize: MAX_PDFS * MAX_PDF_BYTES + 2 * metadataLimit, onError: c => c.json({ error: 'Payload too large' }, 413) });
export const limitProposalIntake = (c: Context, next: () => Promise<void>) =>
  (contentType(c) === 'multipart/form-data' ? multipartLimit : jsonLimit)(c, next);

export async function receiveProposal(c: Context) {
  const origin = configuredOrigin();
  if (!origin) return c.json({ error: 'Intake unavailable' }, 503);
  const key = c.req.header('Idempotency-Key');
  if (!key || !/^[A-Za-z0-9._:-]{1,200}$/.test(key)) return c.json({ error: 'Invalid Idempotency-Key' }, 400);
  const type = contentType(c);
  let payload: unknown;
  const pdfs: { name: string; size: number; sha256: string; data: Uint8Array }[] = [];
  if (type === 'application/json') {
    payload = await c.req.json().catch(() => null);
  } else if (type === 'multipart/form-data') {
    const form = await c.req.formData().catch(() => null);
    const parts = form?.getAll('pdf') ?? [];
    const json = form?.get('proposal');
    if (!form || [...form.keys()].some(k => k !== 'proposal' && k !== 'pdf') || form.getAll('proposal').length !== 1 ||
        typeof json !== 'string' || new TextEncoder().encode(json).length > metadataLimit ||
        !parts.length || parts.length > MAX_PDFS) return c.json({ error: 'Invalid multipart payload' }, 400);
    try { payload = JSON.parse(json); } catch { return c.json({ error: 'Invalid proposal payload' }, 400); }
    for (const file of parts) {
      if (typeof file === 'string' || file.type !== PDF_TYPE || file.size > MAX_PDF_BYTES || !validPdfName(file.name))
        return c.json({ error: 'Invalid PDF attachment' }, 400);
      const data = new Uint8Array(await file.arrayBuffer());
      if (!isPdf(data)) return c.json({ error: 'Invalid PDF attachment' }, 400);
      pdfs.push({ name: file.name, size: file.size, sha256: createHash('sha256').update(data).digest('hex'), data });
    }
  } else {
    return c.json({ error: 'Unsupported media type' }, 415);
  }
  const result = intake.safeParse(payload);
  if (!result.success) return c.json({ error: 'Invalid proposal payload' }, 400);
  const { id: sourceId, name, nif, phone, email, address, services, consumption, power, supplier } = result.data;
  const storedKey = proposalKeyDigest(key);
  const findExisting = async () => (await db.select({ id: table.id, sourceId: table.sourceId, details: table.details, deletionStartedAt: table.deletionStartedAt })
    .from(table).where(inArray(table.idempotencyKey, [storedKey, key])))[0];
  const respond = (id: string, status: 200 | 201) => c.json({ id, url: `${origin}${proposalInboxPath}/${id}`, attachmentCount: pdfs.length }, status);
  const retry = (existing: NonNullable<Awaited<ReturnType<typeof findExisting>>>) => {
    if (existing.deletionStartedAt) return c.json({ error: 'Proposal was deleted or is being deleted' }, 409);
    const original = existing.details.attachments ?? [];
    if (existing.sourceId !== sourceId || original.length !== pdfs.length || original.some((file, i) => file.name !== pdfs[i].name || file.sha256 !== pdfs[i].sha256))
      return c.json({ error: 'Idempotency key conflict' }, 409);
    return respond(existing.id, 200);
  };
  const existing = await findExisting();
  if (existing) return retry(existing);

  const requestId = crypto.randomUUID();
  const attachments: StoredProposalPdf[] = [];
  let store: ReturnType<typeof privatePdfStorage> | undefined;
  const cleanup = async () => {
    if (!store) return;
    const storage = store;
    const results = await Promise.allSettled(attachments.map(file => storage.remove(file.key)));
    if (results.some(item => item.status === 'rejected')) console.warn('[proposal-intake] Private object cleanup failed');
  };
  if (pdfs.length) {
    try {
      store = privatePdfStorage();
      for (const { data, ...file } of pdfs) {
        const id = crypto.randomUUID();
        const objectKey = `greencom-proposal-pdfs/${requestId}/${id}`;
        attachments.push({ ...file, id, key: objectKey });
        await store.save(objectKey, data);
      }
    } catch {
      await cleanup();
      return c.json({ error: 'Attachment storage unavailable' }, 503);
    }
  }
  // An ambiguous DB failure may have committed; do not remove referenced objects.
  const [created] = await db.insert(table).values({ id: requestId, idempotencyKey: storedKey, sourceId, name,
    details: { nif, phone, email, address, services, consumption, power, supplier, ...(attachments.length ? { attachments } : {}) } })
    .onConflictDoNothing({ target: table.idempotencyKey }).returning({ id: table.id });
  if (created) return respond(created.id, 201);
  await cleanup();
  const winner = await findExisting();
  return winner ? retry(winner) : c.json({ error: 'Idempotency key conflict' }, 409);
}
