// Works out which note a sound is, for the tuner. Pure maths, so it can be tested without a microphone.
export const TUNINGS = [
  { id: 'standard', name: 'Standard', why: 'Every riff in this app uses this one.', notes: ['E', 'A', 'D', 'G', 'B', 'E'], midi: [40, 45, 50, 55, 59, 64] },
  { id: 'half', name: 'Half step down', why: 'Lots of punk bands tune a little lower. Use it when a song asks for E♭ tuning.', notes: ['E♭', 'A♭', 'D♭', 'G♭', 'B♭', 'E♭'], midi: [39, 44, 49, 54, 58, 63] },
  { id: 'dropd', name: 'Drop D', why: 'Only the thickest string changes. One finger can hold a power chord.', notes: ['D', 'A', 'D', 'G', 'B', 'E'], midi: [38, 45, 50, 55, 59, 64] },
];
export const midiFromHz = (hz) => 69 + 12 * Math.log2(hz / 440);

// The YIN method: slide the sound against itself and find the shortest shift where it lines up.
export function pitchOf(buf, rate) {
  let power = 0; for (const x of buf) power += x * x;
  if (Math.sqrt(power / buf.length) < 0.004) return null; // too quiet to be a string
  const min = Math.floor(rate / 420), max = Math.min(Math.floor(rate / 62), Math.floor(buf.length / 2)), n = buf.length - max;
  const d = new Float32Array(max + 1); let sum = 0;
  for (let lag = 1; lag <= max; lag++) {
    let s = 0; for (let i = 0; i < n; i++) { const x = buf[i] - buf[i + lag]; s += x * x; }
    sum += s; d[lag] = sum ? (s * lag) / sum : 1;
  }
  let at = -1;
  for (let lag = min; lag < max; lag++) if (d[lag] < 0.15) { while (lag + 1 < max && d[lag + 1] < d[lag]) lag++; at = lag; break; }
  if (at < 1) return null;
  const a = d[at - 1], b = d[at], c = d[at + 1], bend = a + c - 2 * b;
  return rate / (at + (bend ? (a - c) / (2 * bend) : 0));
}
// The string this is closest to, and how far off it is in cents. Below zero is too low.
export function nearest(hz, tuning) {
  const m = midiFromHz(hz); let best = 0;
  tuning.midi.forEach((t, i) => { if (Math.abs(m - t) < Math.abs(m - tuning.midi[best])) best = i; });
  return { index: best, cents: (m - tuning.midi[best]) * 100 };
}
