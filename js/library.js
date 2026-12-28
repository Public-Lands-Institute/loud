// Your own PDFs. The files live in this device's database and are never sent anywhere. No screen code here.
const open = () => new Promise((yes, no) => {
  const r = indexedDB.open('loud-library', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error);
});
let db = null;
async function run(mode, work) {
  db ||= open().catch((e) => { db = null; throw e; });
  const t = (await db).transaction('files', mode), req = work(t.objectStore('files'));
  return new Promise((yes, no) => { t.oncomplete = () => yes(req.result); t.onerror = t.onabort = () => no(t.error || new Error('Storage failed')); });
}
export const getFile = (id) => run('readonly', (s) => s.get(id));
export const putFile = (id, bytes) => run('readwrite', (s) => s.put(bytes, id));
export const removeFile = (id) => run('readwrite', (s) => s.delete(id));
export const storedIds = async () => new Set(await run('readonly', (s) => s.getAllKeys()));

// The id comes from the contents, so importing the same PDF again reconnects it to its notes and progress.
export async function idFor(bytes) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...h.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// "Artist - Title - Pro.pdf" is how many tab sites name files.
export function guessName(fileName) {
  const parts = fileName.replace(/\.pdf$/i, '').replace(/[+_]/g, ' ').split(/\s+[-\u2013\u2014]\s+/).map((s) => s.replace(/[\u2013\u2014]/g, '-').trim()).filter((s) => s && !/^(pro|official|score|tab)$/i.test(s));
  if (parts.length < 2) return { title: parts[0] || 'Untitled', artist: '' };
  return { artist: parts[0].replace(/^misc traditional$/i, 'Traditional'), title: parts.slice(1).join(' - ') };
}

let lib = null;
// Looks for tab the app can play. Gives null when this PDF does not hold any.
export async function playableTab(doc) {
  const [{ readTab, tabSong }, m] = await Promise.all([import('./tabreader.js'), lib]);
  const tab = await readTab(doc, m.OPS);
  return tab.playable ? { tab, ...tabSong(tab) } : null;
}
export async function openPdf(bytes) {
  lib ||= import('../vendor/pdfjs/pdf.min.js').then((m) => { m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.js', import.meta.url).href; return m; }).catch((e) => { lib = null; throw e; });
  const at = (p) => new URL('../vendor/pdfjs/' + p, import.meta.url).href;
  const task = (await lib).getDocument({ data: bytes.slice(0), standardFontDataUrl: at('fonts/'), wasmUrl: at('wasm/'), isEvalSupported: false });
  return task.promise;
}
// Fits a page inside a box and draws it sharp.
export async function drawPage(doc, n, canvas, maxW, maxH) {
  const page = await doc.getPage(n), base = page.getViewport({ scale: 1 });
  const fit = Math.min(maxW / base.width, maxH / base.height), px = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
  const view = page.getViewport({ scale: fit * px });
  canvas.width = Math.round(view.width); canvas.height = Math.round(view.height);
  canvas.style.width = canvas.width / px + 'px'; canvas.style.height = canvas.height / px + 'px';
  await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport: view }).promise;
}
