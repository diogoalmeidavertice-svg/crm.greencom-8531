import { timingSafeEqual, createHash } from 'node:crypto';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { ORPCError } from '@orpc/server';
import { auth } from '../auth';
import { base } from '../__core/app';
import { db } from '../database';
import { account, setup, user } from '../database/schema';
import { authed } from '../middleware/auth';
import type { Role } from '../../shared/crm';

export const usernameText = z.string().trim().toLowerCase().regex(/^[a-z0-9_.]{3,32}$/, 'Use de 3 a 32 caracteres: letras, números, ponto ou sublinhado.');
export const passwordText = z.string().min(10, 'A palavra-passe deve ter pelo menos 10 caracteres.').max(128);
export const personInput = z.object({ username: usernameText, password: passwordText, name: z.string().trim().min(2).max(120) });
export async function createPerson(input: z.infer<typeof personInput>, role: Role, first = false) {
  const { username, name } = input;
  if ((await db.select({ id: user.id }).from(user).where(eq(user.username, username))).length) throw new ORPCError('CONFLICT', { message: 'Este nome de utilizador já existe.' });
  const context = await auth.$context;
  const password = await context.password.hash(input.password);
  const id = crypto.randomUUID();
  const newUser = db.insert(user).values({ id, name, username, displayUsername: username, role, email: `${id}@greencom.invalid` });
  const credential = db.insert(account).values({ id: crypto.randomUUID(), userId: id, providerId: 'credential', accountId: id, password, updatedAt: new Date() });
  try {
    if (first) await db.batch([db.insert(setup).values({ id: 'installed' }), newUser, credential]);
    else await db.batch([newUser, credential]);
  } catch (error) {
    if (/unique|constraint/i.test(String(error))) throw new ORPCError('CONFLICT', { message: 'A conta ou a configuração inicial já existe.' });
    throw error;
  }
  return { id, name, username, role };
}
const digest = (text: string) => createHash('sha256').update(text).digest();
export const access = {
  status: base.handler(async () => {
    const [configured] = await db.select({ id: setup.id }).from(setup).limit(1);
    return { needsSetup: !configured && Boolean(process.env.CRM_SETUP_CODE) };
  }),
  bootstrap: base.input(personInput.extend({ code: z.string().min(1).max(150) })).handler(async ({ input }) => {
    const code = process.env.CRM_SETUP_CODE;
    if (!code || !timingSafeEqual(digest(code), digest(input.code))) throw new ORPCError('FORBIDDEN', { message: 'Código de configuração inválido.' });
    const [existing] = await db.select({ id: setup.id }).from(setup).limit(1);
    if (existing) throw new ORPCError('CONFLICT', { message: 'A configuração inicial já foi concluída.' });
    await createPerson(input, 'admin', true);
    return { ok: true };
  }),
  me: authed.handler(({ context }) => context.actor),
};
