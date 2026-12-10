import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { bearer, username } from 'better-auth/plugins';
import { db } from './database';

const secret = process.env.BETTER_AUTH_SECRET;
if (!secret) throw new Error('BETTER_AUTH_SECRET em falta');
const website = process.env.WEBSITE_URL;
const devPort = process.env.CRM_DEV_PORT;
const devOrigins = process.env.NODE_ENV !== 'production' && devPort ? [`http://localhost:${devPort}`, `http://127.0.0.1:${devPort}`] : [];
const origins = new Set([...(website ? [new URL(website).origin] : []), ...devOrigins]);
export function isTrustedOrigin(headers: Headers) {
  const origin = headers.get('origin');
  return !origin || origins.has(origin);
}

export const auth = betterAuth({
  basePath: '/api/auth',
  baseURL: website,
  secret,
  database: drizzleAdapter(db, { provider: 'sqlite' }),
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 10 },
  user: { additionalFields: { role: { type: 'string', required: true, defaultValue: 'sales', input: false } } },
  trustedOrigins: devOrigins,
  session: { expiresIn: 60 * 60 * 24 * 7 },
  rateLimit: { enabled: true, window: 60, max: 60, customRules: { "/sign-in/username": { window: 60, max: 12 } } },
  plugins: [username(), bearer()],
});
