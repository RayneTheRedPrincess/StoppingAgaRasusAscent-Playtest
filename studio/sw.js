const AGA_OFFLINE = {"app":"studio","version":"9a521502bfc5c1cbf1cef8b2fdf67cf899e275045dd2079ba5511b704f2df12b","files":[{"path":"index.html","bytes":872,"sha256":"71a56e9bffba6e7399605d2cfb51589f0fadcc388a30c8db48ae603e442558f0"},{"path":"main.js","bytes":109,"sha256":"45ed5fae57928e5d794563d9e49bb21ede490551db89a5e0e3005e1f4632d116"},{"path":"../shared/shell.css","bytes":746,"sha256":"9e4b522f8404d1d1d3d90fed274e2a7e240a463a11aa2091dd9ab34f64f6b296"},{"path":"../shared/shell.js","bytes":2779,"sha256":"d2f71bc623a1bc6f79705e7c9121a430eb68cd54ff279c440dacbf3c2b02185d"}]};
/* Generated worker includes a fixed, content-addressed manifest before this body. */
'use strict';
const scope = new URL(self.registration.scope);
const prefix = 'aga-shell:' + scope.href + ':';
const cacheName = prefix + AGA_OFFLINE.version;
const files = new Map(AGA_OFFLINE.files.map(f => [new URL(f.path, scope).href, f]));
const index = new URL('index.html', scope).href;
const app = AGA_OFFLINE.app;
if (!scope.pathname.endsWith('/' + app + '/') || scope.search || scope.hash || !files.has(index)) throw Error('Wrong offline scope');
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
async function verified(response, entry) {
  if (!response || response.status !== 200 || response.redirected || response.type === 'opaque') return false;
  const bytes = await response.clone().arrayBuffer();
  return bytes.byteLength === entry.bytes && hex(await crypto.subtle.digest('SHA-256', bytes)) === entry.sha256;
}
async function download(url, entry) {
  const response = await fetch(url, {cache:'no-store', credentials:'omit', redirect:'error'});
  if (!await verified(response, entry)) throw Error('Offline artifact mismatch');
  return response;
}
self.addEventListener('install', event => event.waitUntil((async () => {
  // Never modify an existing version that could still serve a controlled page.
  if ((await caches.keys()).includes(cacheName)) {
    const existing = await caches.open(cacheName);
    for (const [url, entry] of files) if (!await verified(await existing.match(url), entry)) throw Error('Existing offline cache incomplete');
    return;
  }
  const cache = await caches.open(cacheName);
  try {
    for (const [url, entry] of files) await cache.put(url, await download(url, entry));
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
})()));
// Normal activation only: no skipWaiting, no clients.claim, no control of the diagnostic root.
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name !== cacheName && name.startsWith(prefix) && /^[a-f0-9]{64}$/.test(name.slice(prefix.length))) await caches.delete(name);
  }
})()));
function fallback(navigation) {
  if (navigation) return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline interface unavailable</title><main><h1>Offline interface unavailable</h1><p>Reconnect and reload this interface. No game saves or drafts were changed.</p></main></html>', {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
  return new Response('Offline resource unavailable. Reconnect and reload.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
}
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('Range')) return;
  const navigation = req.mode === 'navigate';
  const url = req.url === scope.href && navigation ? index : req.url;
  const entry = files.get(url);
  if (!entry || (navigation && url !== index)) return;
  event.respondWith((async () => {
    try {
      const cache = await caches.open(cacheName);
      const response = await cache.match(url);
      if (await verified(response, entry)) return response;
      // Repair only with exact reviewed bytes, never cache unrelated data or a newer mixed build.
      const fresh = await download(url, entry);
      await cache.put(url, fresh.clone());
      return fresh;
    } catch { return fallback(navigation); }
  })());
});
