// A small drum kit made from maths, and the beats it plays. No screen code here.
function noise() { let s = 12345; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1; }; }

export function drumKit(ctx) {
  const sr = ctx.sampleRate, rnd = noise();
  const make = (secs, f) => { const len = Math.floor(sr * secs), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = f(i / sr) * Math.min(1, (len - i) / (sr * 0.01)); return b; };
  let turn = 0, low = 0, last = 0, hp = 0;
  return {
    // A sine that drops fast in pitch, with a click at the front.
    kick: make(0.32, (t) => { turn += (2 * Math.PI * (48 + 120 * Math.exp(-t * 38))) / sr; return Math.tanh(1.8 * Math.sin(turn) * Math.exp(-t * 11)) + 0.25 * rnd() * Math.exp(-t * 350); }),
    snare: make(0.24, (t) => { low += 0.55 * (rnd() - low); return 0.95 * low * Math.exp(-t * 19) + 0.5 * Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 28); }),
    hat: make(0.07, (t) => { const x = rnd(); hp = 0.35 * (hp + x - last); last = x; return hp * Math.exp(-t * 75); }),
    tom: make(0.4, (t) => { turn += (2 * Math.PI * (95 + 70 * Math.exp(-t * 22))) / sr; return Math.sin(turn) * Math.exp(-t * 9); }),
    crash: make(1.3, (t) => { const x = rnd(); hp = 0.5 * (hp + x - last); last = x; return hp * Math.exp(-t * 3.6); }),
  };
}

// Each hit is the beat it falls on, the drum, and how hard.
const every = (step, beats, what, vel) => Array.from({ length: Math.round(beats / step) }, (_, i) => [i * step, what, i % Math.round(1 / step) ? vel * 0.6 : vel]);
const hits = (what, vel, at) => at.map((b) => [b, what, vel]);
const BEATS = {
  rock: [...every(0.5, 4, 'hat', 0.4), ...hits('kick', 0.9, [0, 2, 2.5]), ...hits('snare', 0.8, [1, 3])],
  punk: [...every(0.5, 4, 'hat', 0.45), ...hits('kick', 0.9, [0, 1, 1.5, 2, 3, 3.5]), ...hits('snare', 0.8, [1, 3])],
  hardcore: [...every(0.5, 4, 'hat', 0.45), ...hits('kick', 0.9, [0, 1, 2, 3]), ...hits('snare', 0.75, [0.5, 1.5, 2.5, 3.5])],
  sludge: [...every(1, 4, 'crash', 0.13), ...hits('kick', 1, [0, 0.5, 2.5]), ...hits('snare', 0.9, [1, 3])],
  easy: [...every(1, 4, 'hat', 0.4), ...hits('kick', 0.8, [0, 2]), ...hits('snare', 0.6, [1, 3])],
};
export const pattern = (name) => BEATS[name] || [];
const made = new Map();
export function beatFor(song, bar) {
  if (bar.beats === 4 && !song.compound && !bar.swing) return BEATS[song.drums] || BEATS.rock;
  // Any other time signature, such as a waltz in one of your own songs.
  const key = `${bar.beats} ${song.compound} ${bar.swing}`;
  if (!made.has(key)) {
    const out = [], step = song.compound ? 1 / 3 : bar.swing ? 2 / 3 : 0.5;
    for (let b = 0; b < bar.beats; b++) {
      out.push([b, 'hat', 0.4], [b + step, 'hat', 0.24]); if (song.compound) out.push([b + 2 / 3, 'hat', 0.24]);
      if (bar.beats === 3 ? b === 0 : b % 2 === 0) out.push([b, 'kick', 0.9]); else out.push([b, 'snare', bar.beats === 3 ? 0.45 : 0.75]);
    }
    made.set(key, out);
  }
  return made.get(key);
}
