/// <reference types="bun" />

import app from '../src/api/index.js';

const rewrittenPath = '__greencom_api_path';

export default function handleCrmRequest(request: Request) {
  const url = new URL(request.url);

  // Vercel may pass the original URL or the internal rewrite target.
  // In the latter case restore the pathname before dispatching to Hono.
  if (url.pathname === '/api/crm-entry') {
    const [path, duplicate] = url.searchParams.getAll(rewrittenPath);
    if (!path || duplicate !== undefined) return new Response('Not Found', { status: 404 });
    url.pathname = `/api/${path}`;
    url.searchParams.delete(rewrittenPath);
    return app.fetch(new Request(url, request));
  }

  return app.fetch(request);
}

Bun.serve({ fetch: handleCrmRequest });