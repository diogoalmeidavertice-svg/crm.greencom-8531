/* The CRM requires a connection: never store pages, credentials or API data. */
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname === '/api' || url.pathname.startsWith('/api/')) return;

  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
<html lang="pt-PT">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#173927">
<title>Sem ligação · Greencom CRM</title>
<style>
body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:#173927;color:#f4f8f3;font:1rem/1.55 system-ui,sans-serif}
main{width:min(100%,27rem)}h1{line-height:1.2}button{padding:10px 16px;border:0;border-radius:8px;background:#c4f04b;color:#173927;font:inherit;font-weight:700;cursor:pointer}
</style>
<main><p>Greencom CRM</p><h1>Sem ligação à internet</h1><p>Volte a ligar-se à internet para aceder ao CRM.</p><button type="button" onclick="location.reload()">Tentar novamente</button></main>
</html>`, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })));
});
