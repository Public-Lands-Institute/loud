// Music people write: what a song looks like, how it is checked, and how it turns into sound, tab and a link. No screen code here.
// A bar holds four layers. Guitar and bass notes are [when, string, fret, muted]. Drum hits are [when, drum].
// "When" counts from 0 to 191, so a beat is 48 and half a beat is 24.
import { pattern } from './drums.js';
import { midiOf } from './music.js';

export const TICKS = 192, HALF = 24, LAST = 189, MAX_FRET = 15;
export const LAYERS = ['play', 'lead', 'bass', 'drums'], NAMES = { play: 'Background', lead: 'Lead', bass: 'Bass', drums: 'Drums' };
export const ROWS = { play: ['E', 'B', 'G', 'D', 'A', 'E'], lead: ['E', 'B', 'G', 'D', 'A', 'E'], bass: ['G', 'D', 'A', 'E'], drums: ['Crash', 'Hi-hat', 'Tom', 'Snare', 'Kick'] };
export const DRUMS = ['crash', 'hat', 'tom', 'snare', 'kick'];
export const BEATS = [['rock', 'Rock'], ['punk', 'Punk'], ['hardcore', 'Fast'], ['sludge', 'Heavy'], ['easy', 'Simple']];
export const COUNTS = ['1', '+', '2', '+', '3', '+', '4', '+'];
const BASS = { 4: 28, 3: 33, 2: 38, 1: 43 };
export const midiFor = (layer, string, fret) => (layer === 'bass' ? BASS[string] + fret : midiOf(string, fret));
const byTime = (a, b) => a[0] - b[0] || a[1] - b[1];
export const beatHits = (name) => pattern(name).map(([beat, drum]) => [Math.round(beat * 48), DRUMS.indexOf(drum) + 1]).sort(byTime);
export const emptyBar = (drums = []) => ({ play: [], lead: [], bass: [], drums: structuredClone(drums) });

// Anything loaded from storage, a backup or a link goes through here, so a damaged song can never break the app.
const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
function cleanLayer(k, list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((n) => Array.isArray(n) && whole(n[0], 0, TICKS - 1) && whole(n[1], 1, ROWS[k].length) && (k === 'drums' || n[2] === 'x' || whole(n[2], 0, MAX_FRET)) && !seen.has(n[0] + '.' + n[1]) && seen.add(n[0] + '.' + n[1]))
    .map((n) => (k === 'drums' ? [n[0], n[1]] : [n[0], n[1], n[2], n[3] ? 1 : 0])).sort(byTime);
}
// Riffs from before there were layers had eight places in a bar and a named beat. They become the background layer and a drum layer.
const fromOld = (b, beat) => ({ play: b.n.slice(0, 8).flatMap((s, i) => (Array.isArray(s) ? s : []).filter(Array.isArray).map(([string, fret]) => [i * HALF, string, fret, Array.isArray(b.m) && b.m.includes(i) ? 1 : 0])), drums: beatHits(beat) });
export function cleanRiff(r) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.bars)) return null;
  const old = r.v !== 2, beat = BEATS.some(([k]) => k === r.beat) ? r.beat : 'punk', on = (o, k, or) => (o && typeof o[k] === 'boolean' ? o[k] : or);
  const bars = r.bars.map((b) => { const x = old ? (Array.isArray(b?.n) ? fromOld(b, beat) : { drums: beatHits(beat) }) : b; return Object.fromEntries(LAYERS.map((k) => [k, cleanLayer(k, x?.[k])])); });
  const per = (f) => Object.fromEntries(LAYERS.map((k) => [k, f(k)]));
  return { v: 2, name: String(r.name || '').slice(0, 40), bpm: Math.max(30, Math.min(200, Math.round(Number(r.bpm)) || 100)), made: Number(r.made) || 0, changed: Number(r.changed) || 0,
    vol: per((k) => (whole(r.vol?.[k], 0, 100) ? r.vol[k] : k === 'play' ? 70 : 80)), off: per((k) => on(r.off, k, false)), fuzz: per((k) => k !== 'drums' && on(r.fuzz, k, k !== 'bass')), bars: bars.length ? bars : [emptyBar()] };
}
export function cleanRiffs(all) {
  const out = {};
  for (const [k, v] of Object.entries(all && typeof all === 'object' ? all : {})) { const r = /^[a-z0-9]{4,20}$/.test(k) && cleanRiff(v); if (r) out[k] = r; }
  return out;
}
export const volumes = (r) => Object.fromEntries(LAYERS.map((k) => [k, r.off[k] ? 0 : r.vol[k] / 80]));

// Notes that start together, in order.
export function stacks(list) { const m = new Map(); for (const n of list) { if (!m.has(n[0])) m.set(n[0], []); m.get(n[0]).push(n); } return [...m].sort((a, b) => a[0] - b[0]); }

// What the player plays: every sound with the beat it falls on, anywhere in the bar.
export function songBar(b) {
  const events = b.drums.map(([at, d]) => ({ beat: at / 48, drum: DRUMS[d - 1], vel: { crash: at ? 0.14 : 0.24, hat: at % 48 ? 0.27 : 0.43, tom: 0.8, snare: 0.8, kick: 0.92 }[DRUMS[d - 1]] }));
  for (const layer of ['play', 'lead', 'bass']) for (const [at, notes] of stacks(b[layer])) {
    const real = notes.filter((n) => n[2] !== 'x');
    events.push({ beat: at / 48, layer, step: real.length ? { up: at % 48 === HALF, spread: real.length > 2 ? 0.013 : 0.007, vel: (layer === 'bass' ? 0.9 : real.length > 2 ? 0.55 : real.length === 2 ? 0.7 : 0.85) * (at ? 1 : 1.1), notes: real.map(([, string, fret, m]) => ({ string, fret, midi: midiFor(layer, string, fret), mute: !!m, soft: false, slideFrom: null })) } : { slap: true, notes: [], vel: 0.55 } });
  }
  return { beats: 4, slots: 32, swing: false, steps: Array(32).fill(null), events };
}
export const layeredSong = (r) => ({ layered: true, bars: r.bars.map(songBar) });

// One layer as tab. A bar where every note sits on a half beat is drawn like the lessons. Any other bar keeps its real spacing.
export function tabPiece(r, layer) {
  return { strings: ROWS[layer].length, barsPerLine: 2, bars: r.bars.map((b) => {
    const all = stacks(b[layer]), grid = all.every(([at]) => at % HALF === 0), slots = grid ? 8 : all.length, out = { chord: null, secondChord: null, beats: 4, slots, swing: false, techniques: [], pm: [], notes: Array.from({ length: slots }, () => []), labels: Array(slots).fill(null), hits: [] };
    all.forEach(([at, notes], k) => { const i = grid ? at / HALF : k; out.notes[i] = notes.map(([, string, fret]) => ({ string, fret })); out.hits.push([at, i]); if (notes.every((n) => n[3])) out.pm.push(i); if (grid && layer !== 'bass') out.labels[i] = i % 2 ? 'u' : 'd'; });
    if (!grid) out.at = all.map(([at]) => at);
    return out;
  }) };
}

// A power chord from one tap. The next string sits two frets up, or three between strings 3 and 2.
export const claw = (string, fret) => { const up = fret === 'x' ? 'x' : fret + (string === 3 ? 3 : 2); return string === 1 || up > MAX_FRET ? [[string, fret]] : [[string, fret], [string - 1, up]]; };

// A starting point for a blank page: a rhythm, a few chords that sound good together, and a bass line under them.
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export function surprise() {
  const low = pick([[6, 0], [5, 0]]), roots = low[0] === 6 ? [[6, 3], [5, 0], [5, 2], [6, 5], [5, 3]] : [[5, 3], [5, 5], [6, 3], [6, 5], [5, 2]], beat = pick(['punk', 'rock', 'hardcore']);
  const rhythm = pick([[0, 1, 2, 4, 5, 6], [0, 1, 3, 4, 6], [0, 1, 2, 3, 4, 6], [0, 2, 3, 4, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7]]), hits = pick([[2, 6], [3, 6], [4, 6], [4, 6, 7]]).filter((i) => rhythm.includes(i));
  const make = (chords) => { const b = emptyBar(beatHits(beat)); for (const i of rhythm) { const c = chords[i] || low; b.bass.push([i * HALF, c[0] - 2, c[1], 0]); if (chords[i]) claw(...c).forEach(([s, f]) => b.play.push([i * HALF, s, f, 0])); else b.play.push([i * HALF, ...low, 1]); } return b; };
  const one = Object.fromEntries(hits.map((i) => [i, pick(roots)])), end = hits.length ? { ...one, [hits[hits.length - 1]]: pick(roots) } : one;
  return { bars: [make(one), make(one), make(one), make(end)], bpm: pick([90, 100, 110, 120]) };
}

// Sharing. The whole song is packed into the link itself, after the #, so it is never uploaded anywhere.
const TOO_BIG = 4e6;
const toText = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const toBytes = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export async function packSong(r) {
  const flags = (o) => LAYERS.map((k) => (o[k] ? 1 : 0)), text = JSON.stringify([2, r.name, r.bpm, LAYERS.map((k) => r.vol[k]), flags(r.off), flags(r.fuzz), r.bars.map((b) => LAYERS.map((k) => b[k].flat()))]), raw = new TextEncoder().encode(text);
  if (typeof CompressionStream === 'undefined') return 'j' + toText(raw);
  return 'z' + toText(new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()));
}
// Gives null for anything that is not a whole, sensible song.
export async function unpackSong(data) {
  try {
    let bytes = toBytes(data.slice(1));
    if (data[0] === 'z') {
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let size = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > TOO_BIG) { reader.cancel(); return null; } parts.push(value); }
      bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
    } else if (data[0] !== 'j') return null;
    const [v, name, bpm, vol, off, fuzz, bars] = JSON.parse(new TextDecoder().decode(bytes)); if (v !== 2 || !Array.isArray(bars) || !bars.length) return null;
    const flag = (list) => Object.fromEntries(LAYERS.map((k, i) => [k, !!list?.[i]])), deal = (list, n) => { const out = []; for (let i = 0; Array.isArray(list) && i + n <= list.length; i += n) out.push(list.slice(i, i + n)); return out; };
    return cleanRiff({ v: 2, name, bpm, vol: Object.fromEntries(LAYERS.map((k, i) => [k, vol?.[i]])), off: flag(off), fuzz: flag(fuzz), bars: bars.map((b) => Object.fromEntries(LAYERS.map((k, i) => [k, deal(b?.[i], k === 'drums' ? 2 : 4)]))) });
  } catch { return null; }
}
export const linkFor = async (r) => location.href.split('#')[0] + '#/get/' + await packSong(r);
export const dataIn = (text) => (/#\/get\/([A-Za-z0-9_-]+)/.exec(text) || [])[1] || null;
