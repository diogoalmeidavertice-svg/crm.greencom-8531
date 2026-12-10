/// <reference types="bun" />

import app from '../src/api/index.js';

const rewrittenPath = '__greencom_api_path';

export default function handleCrmRequest(request: Request) {
  // Vercel's Bun adapter can supply a path instead of an absolute URL.
  const url = new URL(request.url, process.env.WEBSITE_URL || 'http://localhost');

  // Vercel may pass the original URL or the internal rewrite target.
  // In the latter case restore the pathname before dispatching to Hono.
  if (url.pathname === '/api/crm-entry') {
    const [path, duplicate] = url.searchParams.getAll(rewrittenPath);
    if (!path || duplicate !== undefined) return new Response('Not Found', { status: 404 });
    url.pathname = `/api/${path}`;
  }

  if (url.searchParams.has(rewrittenPath)) url.searchParams.delete(rewrittenPath);
  return app.fetch(url.href === request.url ? request : new Request(url, request));
}

Bun.serve({ fetch: handleCrmRequest });