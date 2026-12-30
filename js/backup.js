// One backup file with everything in it: progress.json and your PDFs, as an ordinary zip you can also open in Files.
import { store } from './store.js';
import { getFile, putFile, removeFile, storedIds, idFor } from './library.js';
import { dayKey } from './review.js';

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (bytes) => { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
// Zip headers are runs of 2 and 4 byte numbers.
function pack(...fields) {
  const v = new DataView(new ArrayBuffer(fields.reduce((n, [size]) => n + size, 0))); let at = 0;
  for (const [size, n] of fields) { if (size === 2) v.setUint16(at, n, true); else v.setUint32(at, n, true); at += size; }
  return v.buffer;
}
const DAY = 0x21; // 1 January 1980, the zip format's "no date"
function zip() {
  const parts = [], index = []; let at = 0, count = 0;
  return {
    add(name, bytes) {
      const label = new TextEncoder().encode(name);
      const info = [[2, 20], [2, 0x0800], [2, 0], [2, 0], [2, DAY], [4, crc(bytes)], [4, bytes.length], [4, bytes.length], [2, label.length], [2, 0]];
      parts.push(pack([4, 0x04034b50], ...info), label, new Blob([bytes]));
      index.push(pack([4, 0x02014b50], [2, 20], ...info, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]), label);
      at += 30 + label.length + bytes.length; count++;
    },
    parts() { const size = index.reduce((n, p) => n + p.byteLength, 0); return [...parts, ...index, pack([4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, size], [4, at], [2, 0])]; },
  };
}
// Lists what is in a zip without loading it all into memory.
async function unzip(file) {
  const tailAt = Math.max(0, file.size - 65557), tail = new DataView(await file.slice(tailAt).arrayBuffer());
  let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Not a complete zip');
  const v = new DataView(await file.slice(tail.getUint32(e + 16, true), tail.getUint32(e + 16, true) + tail.getUint32(e + 12, true)).arrayBuffer()), out = [];
  for (let p = 0, n = tail.getUint16(e + 10, true); n > 0; n--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Damaged zip');
    const method = v.getUint16(p + 10, true), sum = v.getUint32(p + 16, true), size = v.getUint32(p + 20, true), len = v.getUint16(p + 28, true), start = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(v.buffer, p + 46, len));
    out.push({ name, async read() {
      const head = new DataView(await file.slice(start, start + 30).arrayBuffer()), from = start + 30 + head.getUint16(26, true) + head.getUint16(28, true);
      let body = file.slice(from, from + size); if (method === 8) body = await new Response(body.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
      const bytes = new Uint8Array(await body.arrayBuffer()); if (crc(bytes) !== sum) throw new Error('Damaged: ' + name); return bytes;
    } });
    p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}

export async function makeBackup(step = () => {}) {
  const z = zip(), songs = Object.entries(store.songs), used = new Set(); let missing = 0, saved = 0;
  z.add('progress.json', new TextEncoder().encode(store.exportText()));
  for (const [i, [id, s]] of songs.entries()) {
    step(i + 1, songs.length);
    const bytes = await getFile(id).catch(() => null); if (!bytes) { missing++; continue; }
    const base = [s.artist, s.title].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').trim().slice(0, 100) || 'Untitled';
    const name = used.has(base.toLowerCase()) ? `${base} (${id.slice(0, 6)})` : base; used.add(name.toLowerCase());
    z.add(`PDFs/${name}.pdf`, new Uint8Array(bytes)); saved++;
  }
  return { file: new File(z.parts(), `fourtrack-backup-${dayKey()}.zip`, { type: 'application/zip' }), saved, missing };
}

// Reads a backup, or an older progress file with no PDFs. PDFs go in first, so progress never points at songs that did not fit.
// Gives null when the file is something else. Songs added since the backup stay.
export async function loadBackup(file, step = () => {}) {
  const isZip = new Uint8Array(await file.slice(0, 2).arrayBuffer()).join() === '80,75';
  const entries = isZip ? await unzip(file) : [], progress = entries.find((e) => /(^|\/)progress\.json$/.test(e.name) && !e.name.startsWith('__MACOSX'));
  if (isZip && !progress) return null;
  const next = store.parse(isZip ? new TextDecoder().decode(await progress.read()) : await file.text()); if (!next) return null;
  const pdfs = entries.filter((e) => /\.pdf$/i.test(e.name) && !e.name.startsWith('__MACOSX')), fresh = []; let restored = 0, damaged = 0;
  const drop = () => Promise.all(fresh.map((id) => removeFile(id).catch(() => {})));
  try {
    const have = pdfs.length ? await storedIds() : new Set();
    for (const [i, e] of pdfs.entries()) {
      step(i + 1, pdfs.length);
      const bytes = await e.read().catch(() => null); if (!bytes) { damaged++; continue; }
      const id = await idFor(bytes); if (!next.songs[id]) continue;
      if (!have.has(id)) { await putFile(id, bytes.buffer); fresh.push(id); } restored++;
    }
  } catch (err) { await drop(); throw err; }
  for (const [id, s] of Object.entries(store.songs)) if (!next.songs[id]) {
    next.songs[id] = s; const k = 'so:' + id; if (store.items[k]) next.items[k] = store.items[k];
    next.log = [...next.log.filter((l) => l.id !== k), ...store.log.filter((l) => l.id === k)];
  }
  // Riffs written since the backup stay, and a riff changed since then keeps the newer version.
  for (const [id, r] of Object.entries(store.riffs)) if (!next.riffs[id] || next.riffs[id].changed < r.changed) next.riffs[id] = r;
  if (store.settings.backedUp) next.settings.backedUp = store.settings.backedUp;
  store.load(next);
  return { restored, damaged, items: Object.keys(next.items).length, async undo() { store.undoLoad(); const keep = store.songs; await Promise.all(fresh.filter((id) => !keep[id]).map((id) => removeFile(id).catch(() => {}))); } };
}
