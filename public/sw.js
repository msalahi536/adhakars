/* Husn offline service worker.
   - Pages (navigations): network first; the last good copy of each page is kept so the app still opens
     with no connection (falls back to the last /app page).
   - The app's own static files (scripts, styles, fonts, images, sounds): cache first, saved as they are
     used. Hashed file names change with every release, so old ones are trimmed.
   - Nothing from other sites is stored here (Qur'an text keeps its own device cache in the app), and no
     server calls are cached. */
const VERSION = "husn-v1";
const PAGES = `${VERSION}-pages`;
const STATIC = `${VERSION}-static`;
const STATIC_LIMIT = 450;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (!key.startsWith(VERSION)) await caches.delete(key);
    await self.clients.claim();
  })());
});

const isStatic = (url) =>
  url.pathname.startsWith("/assets/") || url.pathname.startsWith("/__l5e/") ||
  /\.(?:js|mjs|css|woff2?|ttf|otf|png|jpe?g|webp|avif|svg|ico|mp3|m4a|json)$/i.test(url.pathname);
const skip = (url) =>
  url.origin !== self.location.origin || url.pathname.startsWith("/_server") || url.pathname.startsWith("/api/") ||
  url.pathname.startsWith("/hifz-ai/") || url.pathname === "/sw.js" || url.search.includes("_serverFn");

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - STATIC_LIMIT; i++) await cache.delete(keys[i]);
}

async function page(request) {
  const cache = await caches.open(PAGES);
  const key = new URL(request.url); key.search = ""; key.hash = "";
  try {
    const res = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), 5000)),
    ]);
    if (res && res.ok && res.type === "basic") cache.put(key.href, res.clone());
    return res;
  } catch {
    return (await cache.match(key.href)) || (await cache.match(new URL("/app", self.location.origin).href)) ||
      new Response("<!doctype html><meta name=viewport content='width=device-width'><body style='background:#0d171f;color:#f4f8fb;font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0'><p>You're offline. Open Husn once with a connection and it will work offline after that.</p>", { headers: { "Content-Type": "text/html" } });
  }
}

async function asset(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res && res.ok && res.type === "basic") { cache.put(request, res.clone()); trim(cache); }
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (skip(url)) return;
  if (request.mode === "navigate") { event.respondWith(page(request)); return; }
  if (isStatic(url)) event.respondWith(asset(request));
});
