// Saves every file so the app works with no network, and replaces the whole set when any file changes on the site.
// If you add a file to the app, add it to this list too.
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'css/loud.css',
  'fonts/ArchivoBlack-Regular.ttf', 'fonts/BookAccidentals.ttf', 'fonts/RobotoCondensed.ttf',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'js/app.js', 'js/art.js', 'js/audio.js', 'js/backup.js', 'js/data.js', 'js/draw.js', 'js/drums.js', 'js/genres.js', 'js/levels.js', 'js/library.js', 'js/music.js', 'js/myriffs.js', 'js/pitch.js', 'js/player.js', 'js/pluck.js', 'js/review.js', 'js/riffs.js', 'js/songlist.js', 'js/store.js', 'js/tabreader.js', 'js/ui.js', 'js/screens/home.js', 'js/screens/more.js', 'js/screens/myriffs.js', 'js/screens/riffs.js', 'js/screens/songs.js', 'js/screens/tools.js',
  'vendor/pdfjs/fonts/FoxitDingbats.pfb',
  'vendor/pdfjs/fonts/FoxitFixed.pfb',
  'vendor/pdfjs/fonts/FoxitFixedBold.pfb',
  'vendor/pdfjs/fonts/FoxitFixedBoldItalic.pfb',
  'vendor/pdfjs/fonts/FoxitFixedItalic.pfb',
  'vendor/pdfjs/fonts/FoxitSerif.pfb',
  'vendor/pdfjs/fonts/FoxitSerifBold.pfb',
  'vendor/pdfjs/fonts/FoxitSerifBoldItalic.pfb',
  'vendor/pdfjs/fonts/FoxitSerifItalic.pfb',
  'vendor/pdfjs/fonts/FoxitSymbol.pfb',
  'vendor/pdfjs/fonts/LiberationSans-Bold.ttf',
  'vendor/pdfjs/fonts/LiberationSans-BoldItalic.ttf',
  'vendor/pdfjs/fonts/LiberationSans-Italic.ttf',
  'vendor/pdfjs/fonts/LiberationSans-Regular.ttf',
  'vendor/pdfjs/pdf.min.js',
  'vendor/pdfjs/pdf.worker.min.js',
  'vendor/pdfjs/wasm/jbig2.wasm',
  'vendor/pdfjs/wasm/jbig2_nowasm_fallback.js',
  'vendor/pdfjs/wasm/openjpeg.wasm',
  'vendor/pdfjs/wasm/openjpeg_nowasm_fallback.js',
  'vendor/pdfjs/wasm/qcms_bg.wasm',
];
const PREFIX = 'loud-files-', DONE = 'saved-completely';
const at = (f) => new URL(f, self.registration.scope).href;

// The newest complete copy. A half finished download is never used.
async function current() {
  const names = (await caches.keys()).filter((n) => n.startsWith(PREFIX)).sort().reverse();
  for (const n of names) { const c = await caches.open(n); if (await c.match(at(DONE))) return { name: n, cache: c }; }
  return null;
}
async function download() {
  return Promise.all(FILES.map(async (f) => {
    const r = await fetch(at(f), { cache: 'no-cache' });
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return [at(f), new Uint8Array(await r.arrayBuffer()), r.headers.get('content-type') || 'application/octet-stream'];
  }));
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
let busy = null;
function refresh() { busy ||= doRefresh().finally(() => { busy = null; }); return busy; }
async function doRefresh() {
  const files = await download(), old = await current();
  if (old) {
    let changed = false;
    for (const [url, bytes] of files) { const r = await old.cache.match(url); if (!r || !same(new Uint8Array(await r.arrayBuffer()), bytes)) { changed = true; break; } }
    if (!changed) return false;
  }
  const name = PREFIX + String(Date.now()).padStart(15, '0'), cache = await caches.open(name);
  for (const [url, bytes, type] of files) await cache.put(url, new Response(bytes, { headers: { 'content-type': type } }));
  await cache.put(at(DONE), new Response('yes'));
  for (const n of await caches.keys()) if (n.startsWith(PREFIX) && n !== name) await caches.delete(n);
  return !!old;
}
const tell = async (m) => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); };

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(refresh().then((u) => u && tell('updated'))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim().then(() => tell('ready'))));
self.addEventListener('message', (e) => {
  if (e.data === 'status') e.waitUntil(current().then((c) => c && tell('ready')));
  if (e.data === 'check') e.waitUntil(refresh().then((u) => u && tell('updated')).catch(() => {}));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await current();
    const key = e.request.mode === 'navigate' ? at('index.html') : url.origin + url.pathname;
    return (c && await c.cache.match(key)) || fetch(e.request);
  })());
});
