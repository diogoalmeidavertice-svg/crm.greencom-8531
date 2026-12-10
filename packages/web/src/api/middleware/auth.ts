import { ORPCError } from '@orpc/server';
import { eq } from 'drizzle-orm';
import { base } from '../__core/app';
import { auth, isTrustedOrigin } from '../auth';
import { db } from '../database';
import { user } from '../database/schema';
import { roles, type Person, type Role } from '../../shared/crm';

export const personColumns = { id: user.id, name: user.name, role: user.role, username: user.username };
export function asPerson(row: { id: string; name: string; role: string; username: string | null }): Person {
  return { ...row, role: row.role as Role };
}
export const authed = base.use(async ({ context, next }) => {
  if (!isTrustedOrigin(context.headers)) throw new ORPCError('FORBIDDEN');
  const session = await auth.api.getSession({ headers: context.headers });
  if (!session) throw new ORPCError('UNAUTHORIZED', { message: 'Inicie sessão para continuar.' });
  const [row] = await db.select(personColumns).from(user).where(eq(user.id, session.user.id));
  if (!row || !roles.some(role => role === row.role)) throw new ORPCError('UNAUTHORIZED');
  return next({ context: { actor: asPerson(row) } });
});
export const admin = authed.use(({ context, next }) => {
  if (context.actor.role !== 'admin') throw new ORPCError('FORBIDDEN', { message: 'Ação reservada a administradores.' });
  return next();
});
