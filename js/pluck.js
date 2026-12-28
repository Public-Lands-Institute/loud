// Karplus-Strong plucked string. Returns the samples of one note. Pure maths, so it can be tested without a browser.
export const freqOf = (midi) => 440 * 2 ** ((midi - 69) / 12);

function noise(seed) { // repeatable random numbers, so a note always sounds the same
  let s = seed * 7919 + 17;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1; };
}
// One pole low pass that brings 3 kHz down by `ratio` compared with the bottom end.
function damping(ratio, sr) {
  const c = Math.cos((2 * Math.PI * 3000) / sr);
  let lo = 0, hi = 0.98;
  for (let i = 0; i < 40; i++) {
    const a = (lo + hi) / 2;
    if ((1 - a) / Math.sqrt(1 - 2 * a * c + a * a) > ratio) lo = a; else hi = a;
  }
  return lo;
}

export function pluck(midi, sr, soft = false) {
  const f = freqOf(midi);
  const high = Math.min(1, Math.max(0, (midi - 40) / 40));
  const ring = 7 - 4 * high;            // seconds for the note to fade right away
  const bright = 0.95 - 0.35 * high;    // seconds for the sparkle to fade
  const out = new Float32Array(Math.floor(sr * (4.5 - 2 * high)));
  const period = sr / f;
  const loss = 10 ** (-3 / (f * ring));
  const a = damping(10 ** (-3 / (f * bright)) / loss, sr);
  // The filter itself delays the loop a little, so take that off the string length to stay in tune.
  const w = (2 * Math.PI) / period;
  const lag = Math.atan2(a * Math.sin(w), 1 - a * Math.cos(w)) / w;
  let whole = Math.floor(period - lag);
  let frac = period - lag - whole;
  if (frac < 0.2) { frac += 1; whole -= 1; }
  const ap = Math.sin(((1 - frac) * w) / 2) / Math.sin(((1 + frac) * w) / 2);

  // The pluck: a burst of filtered noise, notched where the pick meets the string.
  const rnd = noise(midi + (soft ? 500 : 0));
  const cut = 1 - Math.exp((-2 * Math.PI * (soft ? 1100 : 3000)) / sr);
  const burst = new Float32Array(whole);
  let lp = 0, lp2 = 0, mean = 0;
  for (let i = 0; i < whole; i++) { lp += cut * (rnd() - lp); lp2 += cut * (lp - lp2); burst[i] = soft ? lp2 : 0.6 * lp + 0.4 * lp2; }
  const pick = Math.max(1, Math.round(whole * 0.17));
  const line = new Float32Array(whole);
  for (let i = 0; i < whole; i++) { line[i] = burst[i] - 0.85 * burst[(i - pick + whole) % whole]; mean += line[i] / whole; }
  for (let i = 0; i < whole; i++) line[i] -= mean;

  let p = 0, y1 = 0, apX = 0, apY = 0, peak = 0;
  for (let n = 0; n < out.length; n++) {
    const x = line[p];
    out[n] = x;
    y1 = (1 - a) * x + a * y1;
    const v = y1 * loss;
    apY = ap * v + apX - ap * apY;
    apX = v;
    line[p] = apY;
    if (++p === whole) p = 0;
    if (Math.abs(x) > peak) peak = Math.abs(x);
  }
  const attack = Math.floor(sr * (soft ? 0.012 : 0.0012)), fade = Math.floor(sr * 0.25);
  for (let n = 0; n < out.length; n++) {
    let g = 0.8 / peak;
    if (n < attack) g *= n / attack;
    if (n > out.length - fade) g *= (out.length - n) / fade;
    out[n] *= g;
  }
  return out;
}
