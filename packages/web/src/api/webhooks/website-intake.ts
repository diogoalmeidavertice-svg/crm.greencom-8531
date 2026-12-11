import { createHash, timingSafeEqual } from 'node:crypto';
import { count, eq } from 'drizzle-orm';
import type { Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { db } from '../database';
import { incomingWebsiteRequests as table, type StoredWebsiteFile } from '../database/schema';
import { privateObjectStorage } from '../lib/private-pdfs';

const maxBytes = 3 * 1024 * 1024;
export const websiteIntakeLimit = bodyLimit({ maxSize: maxBytes + 64 * 1024, onError: c => c.json({ ok: false }, 413) });
const digest = (value: string | Uint8Array) => createHash('sha256').update(value).digest();
const fields = z.strictObject({
  nome: z.string().trim().min(1).max(200),
  tipo: z.enum(['Particular', 'Empresa']),
  email: z.string().trim().max(254).email(),
  telefone: z.string().trim().max(50),
  procura: z.enum(['Eletricidade & Gás Natural', 'Fotovoltaico, BESS, Armazenamento & Mobilidade', 'Telecomunicações Avançadas', 'Segurança Privada & Proteção de Ativos', 'Outro']),
  mensagem: z.string().trim().min(1).max(5000),
  consentimento: z.literal('sim'),
  referencia: z.literal(''),
});
const allowed = new Set([...Object.keys(fields.shape), 'anexo']);

export async function authorizeWebsiteIntake(c: Context, next: () => Promise<void>) {
  c.header('Cache-Control', 'no-store');
  const secret = process.env.WEBSITE_INBOX_TOKEN;
  if (!secret) return c.json({ ok: false }, 503);
  const supplied = c.req.header('Authorization')?.match(/^Bearer ([^\s,]+)$/i)?.[1];
  if (!supplied || !timingSafeEqual(digest(supplied), digest(secret))) return c.json({ ok: false }, 401);
  await next();
}

function attachmentType(name: string, data: Uint8Array) {
  const tid = Buffer.from(data.buffer, data.byteOffset, Math.min(data.byteLength, 64));
  const at = (start: number, end: number) => tid.toString('ascii', start, end);
  if (/\.pdf$/i.test(name) && at(0, 5) === '%PDF-') return 'application/pdf';
  if (/\.jpe?g$/i.test(name) && tid.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (/\.png$/i.test(name) && tid.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (/\.gif$/i.test(name) && ['GIF87a', 'GIF89a'].includes(at(0, 6))) return 'image/gif';
  if (/\.webp$/i.test(name) && at(0, 4) === 'RIFF' && at(8, 12) === 'WEBP') return 'image/webp';
  if (/\.hei[cf]$/i.test(name) && at(4, 8) === 'ftyp' && ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(at(8, 12))) return /\.heic$/i.test(name) ? 'image/heic' : 'image/heif';
  return null;
}

export async function receiveWebsiteRequest(c: Context) {
  const idempotencyKey = c.req.header('Idempotency-Key');
  const bucket = c.req.header('X-Website-Rate-Bucket');
  if (!idempotencyKey || !z.uuid().safeParse(idempotencyKey).success || (bucket && !/^[a-f0-9]{64}$/.test(bucket))) return c.json({ ok: false }, 400);
  if (c.req.header('Content-Type')?.split(';')[0]?.trim().toLowerCase() !== 'multipart/form-data') return c.json({ ok: false }, 415);
  const form = await c.req.formData().catch(() => null);
  if (!form || [...form.keys()].some(k => !allowed.has(k))) return c.json({ ok: false }, 400);
  const entries = Object.keys(fields.shape).map(key => [key, form.getAll(key).length === 1 ? form.get(key) : undefined]);
  const parsed = fields.safeParse(Object.fromEntries(entries));
  if (!parsed.success) return c.json({ ok: false }, 400);

  const parts = form.getAll('anexo');
  if (parts.length > 6) return c.json({ ok: false }, 413);
  const files: { data: Uint8Array; name: string; size: number; type: string; hash: string }[] = [];
  let total = 0;
  for (const file of parts) {
    if (typeof file === 'string' || !file.size || !file.name.trim() || file.name.length > 160 || /[\p{Cc}\p{Cf}\uFFFD/\\]/u.test(file.name)) return c.json({ ok: false }, 400);
    total += file.size;
    if (total > maxBytes) return c.json({ ok: false }, 413);
    const data = new Uint8Array(await file.arrayBuffer());
    const type = attachmentType(file.name, data);
    if (!type) return c.json({ ok: false }, 400);
    files.push({ data, name: file.name, size: file.size, type, hash: digest(data).toString('hex') });
  }

  const { nome: name, tipo: customerType, email, telefone: phone, procura: service, mensagem: message } = parsed.data;
  const values = { name, customerType, email, phone, service, message };
  const fingerprint = digest(JSON.stringify([values, files.map(({ name, hash }) => [name, hash])])).toString('hex');
  const findExisting = async () => (await db.select({ fingerprint: table.fingerprint, deletionStartedAt: table.deletionStartedAt }).from(table).where(eq(table.idempotencyKey, idempotencyKey)))[0];
  const reply = (other: Awaited<ReturnType<typeof findExisting>>) => other && !other.deletionStartedAt && other.fingerprint === fingerprint ? c.json({ ok: true }, 200) : c.json({ ok: false }, 409);

  try {
    const duplicate = await findExisting();
    if (duplicate) return reply(duplicate);
    if (bucket) {
      const [recent] = await db.select({ total: count() }).from(table).where(eq(table.rateBucket, bucket));
      // Soft limit: the public service sends a rotating hourly HMAC instead of an IP.
      if (recent && recent.total >= 12) return c.json({ ok: false }, 429);
    }
  } catch { return c.json({ ok: false }, 503); }

  const id = crypto.randomUUID();
  const receivedAt = new Date().toISOString();
  const attachments: StoredWebsiteFile[] = [];
  let store: ReturnType<typeof privateObjectStorage> | undefined;
  const cleanup = async () => {
    if (!store) return;
    const storage = store;
    const result = await Promise.allSettled(attachments.map(file => storage.remove(file.key)));
    if (result.some(item => item.status === 'rejected')) console.warn('[website-intake] Attachment cleanup failed');
  };
  if (files.length) {
    try {
      store = privateObjectStorage();
      const uploads = files.map(({ data, name, size, type }) => {
        const fileId = crypto.randomUUID();
        const key = `greencom-website-files/${id}/${fileId}`;
        attachments.push({ id: fileId, key, name, size, type });
        return store!.save(key, data, type);
      });
      if ((await Promise.allSettled(uploads)).some(item => item.status === 'rejected')) throw new Error('Storage unavailable');
    } catch {
      await cleanup();
      return c.json({ ok: false }, 503);
    }
  }
  try {
    const [created] = await db.insert(table).values({ ...values, id, idempotencyKey, fingerprint, receivedAt, consentAt: receivedAt, rateBucket: bucket, attachments })
      .onConflictDoNothing({ target: table.idempotencyKey }).returning({ id: table.id });
    if (created) return c.json({ ok: true }, 201);
    await cleanup(); // This contender did not insert; its object keys are not referenced.
    return reply(await findExisting());
  } catch {
    // A lost response from the database may have committed the row. Keep its objects.
    return c.json({ ok: false }, 503);
  }
}
