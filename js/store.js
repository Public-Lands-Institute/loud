// Everything the app remembers. Kept apart from the app's own files, so an update never touches it.
import { cleanRiffs } from './myriffs.js';
const KEY = 'loud-progress', SAFE = KEY + '-before-load';
const blank = () => ({ version: 1, items: {}, songs: {}, riffs: {}, log: [], settings: { loop: true, beat: 'drums', guitar: true, big: false, badge: false, band: '', color: 'xerox', fuzz: {} } });

function clean(raw) {
  const b = blank();
  if (!raw || typeof raw !== 'object' || typeof raw.items !== 'object' || !raw.items || !Array.isArray(raw.log) || (raw.app && raw.app !== 'loud')) return null;
  const items = {};
  for (const [k, v] of Object.entries(raw.items)) if (/^(ch|so|li):/.test(k) && v && typeof v === 'object' && !Array.isArray(v)) items[k] = v;
  const settings = { ...b.settings, ...raw.settings };
  if (!settings.fuzz || typeof settings.fuzz !== 'object') settings.fuzz = {};
  settings.band = String(settings.band || '').slice(0, 24);
  const songs = {};
  for (const [k, v] of Object.entries(raw.songs || {})) {
    if (!/^[0-9a-f]{16}$/.test(k) || !v || typeof v.title !== 'string') continue;
    const whole = (n, or) => (Number.isInteger(n) && n > 0 ? n : or), pages = whole(v.pages, 1);
    songs[k] = { ...v, artist: String(v.artist || ''), folder: String(v.folder || ''), pages, page: Math.min(pages, whole(v.page, 1)), added: Number(v.added) || 0, marks: (Array.isArray(v.marks) ? v.marks : []).filter((m) => m && whole(m.page, 0)).map((m) => ({ page: m.page, name: String(m.name) })) };
  }
  return { ...raw, version: 1, songs, riffs: cleanRiffs(raw.riffs), items, log: raw.log.filter((e) => e && typeof e.id === 'string' && typeof e.day === 'string'), settings };
}
function read() {
  const text = localStorage.getItem(KEY);
  if (!text) return blank();
  try { const s = clean(JSON.parse(text)); if (s) return s; } catch { /* handled below */ }
  localStorage.setItem(KEY + '-unreadable', text); // never throw progress away, even if it looks broken
  return blank();
}
let state = read();
const listeners = new Set();
export const onChange = (f) => listeners.add(f);
export const store = {
  get items() { return state.items; }, get log() { return state.log; }, get settings() { return state.settings; },
  get songs() { return (state.songs ||= {}); },
  // null removes a song along with its progress and log lines.
  setSong(id, value, quiet) { if (value) this.songs[id] = value; else { delete this.songs[id]; delete state.items['so:' + id]; state.log = state.log.filter((e) => e.id !== 'so:' + id); } this.save(quiet); },
  get riffs() { return (state.riffs ||= {}); },
  // null deletes a riff. Its lines in the log go when the log is next drawn.
  setRiff(id, value, quiet) { if (value) this.riffs[id] = value; else delete this.riffs[id]; this.save(quiet); },
  item: (id) => state.items[id] || {},
  save(quiet = false) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error('Could not save progress', e); listeners.forEach((f) => f('failed')); return; }
    if (!quiet) listeners.forEach((f) => f('changed'));
  },
  setItem(id, value, quiet) { if (value && Object.keys(value).length) state.items[id] = value; else delete state.items[id]; this.save(quiet); },
  patchItem(id, patch, quiet) { this.setItem(id, { ...this.item(id), ...patch }, quiet); },
  set(patch, quiet) { Object.assign(state.settings, patch); this.save(quiet); },
  addLog(entry) {
    const same = state.log.find((e) => e.day === entry.day && e.id === entry.id);
    if (same) {
      same.seconds = (same.seconds || 0) + (entry.seconds || 0);
      if (entry.bpm) same.bpm = Math.max(same.bpm || 0, entry.bpm);
      if (entry.review) same.review = entry.review;
      same.time = entry.time;
    } else state.log.push(entry);
    this.save();
  },
  replaceLog(log) { state.log = log; this.save(); },
  exportText: () => JSON.stringify({ app: 'loud', saved: new Date().toISOString(), ...state }, null, 1),
  parse: (text) => { try { return clean(JSON.parse(text)); } catch { return null; } },
  load(next) { localStorage.setItem(SAFE, JSON.stringify(state)); state = next; this.save(); },
  undoLoad() { const s = this.parse(localStorage.getItem(SAFE)); if (s) { state = s; this.save(); } },
};
window.addEventListener('storage', (e) => { if (e.key === KEY) { state = read(); listeners.forEach((f) => f('changed')); } });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
