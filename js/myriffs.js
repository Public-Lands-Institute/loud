// Riffs she writes: what one looks like, how it is checked, and how it turns into something the player can play. No screen code here.
// A bar has eight slots. Each slot is a list of [string, fret] pairs. m lists the palm-muted slots.
export const SLOTS = 8, MAX_BARS = 8, MAX_FRET = 15;
export const BEATS = [['rock', 'Rock'], ['punk', 'Punk'], ['hardcore', 'Hardcore'], ['sludge', 'Sludge'], ['easy', 'Easy']];
export const emptyBar = () => ({ n: Array.from({ length: SLOTS }, () => []), m: [] });
export const COUNTS = ['1', '+', '2', '+', '3', '+', '4', '+'];

// Anything loaded from storage or a backup goes through here, so a damaged riff can never break the app.
export function cleanRiff(r) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.bars)) return null;
  const okFret = (f) => f === 'x' || (Number.isInteger(f) && f >= 0 && f <= MAX_FRET);
  const bars = r.bars.slice(0, MAX_BARS).map((b) => ({
    n: Array.from({ length: SLOTS }, (_, i) => { const used = new Set(); return (Array.isArray(b?.n?.[i]) ? b.n[i] : []).filter((p) => Array.isArray(p) && Number.isInteger(p[0]) && p[0] >= 1 && p[0] <= 6 && okFret(p[1]) && !used.has(p[0]) && used.add(p[0])).map(([s, f]) => [s, f]); }),
    m: [...new Set(Array.isArray(b?.m) ? b.m : [])].filter((i) => Number.isInteger(i) && i >= 0 && i < SLOTS),
  }));
  return { name: String(r.name || '').slice(0, 40), bpm: Math.max(30, Math.min(200, Math.round(Number(r.bpm)) || 100)), beat: BEATS.some(([k]) => k === r.beat) ? r.beat : 'punk', made: Number(r.made) || 0, changed: Number(r.changed) || 0, bars: bars.length ? bars : [emptyBar()] };
}
export function cleanRiffs(all) {
  const out = {};
  for (const [k, v] of Object.entries(all && typeof all === 'object' ? all : {})) { const r = /^[a-z0-9]{4,20}$/.test(k) && cleanRiff(v); if (r) out[k] = r; }
  return out;
}

// The shape the tab drawing and the player already know from the built-in riffs.
export const asPiece = (r) => ({ tool: 'pick', labelKind: 'pickStrokes', timeSignature: '4/4', barsPerLine: 2, drums: r.beat, bars: r.bars.map((b) => ({
  chord: null, secondChord: null, beats: 4, slots: SLOTS, swing: false, techniques: [], pm: b.m.filter((i) => b.n[i].length).sort((x, y) => x - y),
  notes: b.n.map((s) => s.map(([string, fret]) => ({ string, fret }))), labels: b.n.map((s, i) => (s.length ? (i % 2 ? 'u' : 'd') : null)) })) });

// The claw: a power chord from one tap. The next string sits two frets up, or three between strings 3 and 2.
export const claw = (string, fret) => { const up = fret + (string === 3 ? 3 : 2); return string === 1 || up > MAX_FRET ? [[string, fret]] : [[string, fret], [string - 1, up]]; };

// A starting point for a blank page: a rhythm, then notes from the E minor or A minor shapes that always sound good together.
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export function surprise() {
  const low = pick([[6, 0], [5, 0]]), home = low[0], roots = home === 6 ? [[6, 3], [5, 0], [5, 2], [6, 5], [5, 3]] : [[5, 3], [5, 5], [6, 3], [6, 5], [5, 2]];
  const rhythm = pick([[0, 1, 2, 4, 5, 6], [0, 1, 3, 4, 6], [0, 1, 2, 3, 4, 6], [0, 2, 3, 4, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7]]), hits = pick([[2, 6], [3, 6], [4, 6], [4, 6, 7]]).filter((i) => rhythm.includes(i));
  const make = () => { const b = emptyBar(); for (const i of rhythm) { if (hits.includes(i)) b.n[i] = claw(...pick(roots)); else { b.n[i] = [[...low]]; b.m.push(i); } } return b; };
  const a = make(), end = structuredClone(a); end.n[hits[hits.length - 1] ?? 6] = claw(...pick(roots));
  return { bars: [a, structuredClone(a), structuredClone(a), end], beat: pick(['punk', 'rock', 'hardcore']), bpm: pick([90, 100, 110, 120]) };
}
