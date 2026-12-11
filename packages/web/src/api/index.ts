import type { RouterClient } from '@orpc/server';
import { createApp } from './__core/app';
import { auth, isTrustedOrigin } from './auth';
import { access } from './routes/access';
import { customers } from './routes/customers';
import { calendar } from './routes/calendar';
import { reports } from './routes/reports';
import { proposals } from './routes/proposals';
import { team } from './routes/team';

import { websiteInbox } from './routes/websiteInbox';
import { authorizeWebsiteIntake, websiteIntakeLimit, receiveWebsiteRequest } from './webhooks/website-intake';
import { proposalInbox } from './routes/proposalInbox';
import { authorizeProposalIntake, limitProposalIntake, receiveProposal } from './webhooks/proposal-intake';

export const router = { access, customers, calendar, reports, proposals, proposalInbox, websiteInbox, team };
export type AppRouter = typeof router;
export type AppRouterClient = RouterClient<AppRouter>;
const app = createApp(router);
app.use('/api/auth/*', async (c, next) => {
  if (!isTrustedOrigin(c.req.raw.headers)) return c.json({ message: 'Origem não autorizada.' }, 403);
  await next();
});
app.post('/api/auth/sign-in/username', c => auth.handler(c.req.raw));
app.get('/api/auth/get-session', c => auth.handler(c.req.raw));
app.post('/api/webhooks/proposal-requests', authorizeProposalIntake, limitProposalIntake, receiveProposal);
app.post('/api/webhooks/website-requests', authorizeWebsiteIntake, websiteIntakeLimit, receiveWebsiteRequest);
app.post('/api/auth/sign-out', c => auth.handler(c.req.raw));
export default app;
