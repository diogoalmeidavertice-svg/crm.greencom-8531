import { ORPCError } from '@orpc/server';
import { z } from 'zod';
import { authed } from '../middleware/auth';
import { idInput, requireCustomer } from './customers';

function config() {
  const token = process.env.PROPOSAL_CRM_TOKEN;
  try {
    const url = new URL(process.env.PROPOSAL_CRM_ENDPOINT ?? '');
    if (url.protocol === 'https:' && !url.username && !url.password && token) return { url, token };
  } catch { /* Não configurado. */ }
  return null;
}
export const proposals = {
  status: authed.handler(({ context }) => ({ enabled: context.actor.role !== 'call' && Boolean(config()) })),
  request: authed.input(idInput).handler(async ({ input, context: { actor } }) => {
    if (actor.role === 'call') throw new ORPCError('FORBIDDEN');
    const row = await requireCustomer(actor, input.id, true);
    const settings = config();
    if (!settings) throw new ORPCError('PRECONDITION_FAILED', { message: 'A integração de propostas ainda não está configurada.' });
    const { id, name, nif, phone, email, address, services, consumption, power, supplier } = row;
    try {
      const response = await fetch(settings.url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.token}`, 'Idempotency-Key': `greencom-${id}` },
        body: JSON.stringify({ id, name, nif, phone, email, address, services, consumption, power, supplier }),
      });
      if (!response.ok) throw new Error('Destino recusou pedido');
      const result = z.object({ id: z.string().min(1), url: z.url() }).parse(await response.json());
      const target = new URL(result.url);
      if (target.origin !== settings.url.origin || target.username || target.password) throw new Error('Origem inválida');
      return { id: result.id, url: target.href };
    } catch {
      throw new ORPCError('BAD_GATEWAY', { message: 'O CRM de propostas não confirmou o pedido. Pode tentar novamente.' });
    }
  }),
};
