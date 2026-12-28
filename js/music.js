// Music theory helpers with no screen or sound code: note names, chord shapes, scales, timing.
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LETTERS = 'CDEFGAB';
let openMidi = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
export const setOpenMidi = (m) => { openMidi = m; };
export const midiOf = (string, fret) => openMidi[string] + fret;
const mod = (n, m) => ((n % m) + m) % m;

export function pcOf(name) {
  let p = PC[name[0]];
  for (const c of name.slice(1)) p += c === '#' ? 1 : c === 'b' ? -1 : 0;
  return mod(p, 12);
}
// Data spelling to printed spelling: Bb to B♭, F# to F♯, b3 to ♭3.
export const pretty = (s) => String(s).replace(/([A-G])b/g, '$1♭').replace(/(^|\()b(?=\d)/g, '$1♭').replace(/#/g, '♯');
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function parseChord(name) {
  const m = /^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(name);
  return m && { root: m[1], quality: m[2], bass: m[3] || null };
}
// Letter name of the note a given number of semitones above the root.
const DEGREE = [1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7];
export function spell(root, semis, quality = '') {
  semis = mod(semis, 12);
  let deg = DEGREE[semis];
  if (semis === 6 && quality.includes('#11')) deg = 4;
  const letter = LETTERS[(LETTERS.indexOf(root[0]) + deg - 1) % 7];
  const diff = mod(pcOf(root) + semis - PC[letter] + 6, 12) - 6;
  return letter + (diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff));
}
// Notes under a chord box, low string to high string. null = muted.
export function chordNotes(name, frets) {
  const { root, quality } = parseChord(name);
  return frets.map((f, i) => {
    if (f === null) return null;
    const semis = mod(midiOf(6 - i, f) - pcOf(root), 12);
    return { name: spell(root, semis, quality), root: semis === 0 };
  });
}

const sameFrets = (a, b) => a.every((f, i) => f === b[i]);
const minFret = (frets) => Math.min(...frets.filter((f) => f !== null));
function moveShape(shape, name, up) {
  if (minFret(shape.frets) + up < 1) up += 12;
  if (minFret(shape.frets) + up - 12 >= 1) up -= 12;
  return { name, frets: shape.frets.map((f) => (f === null ? null : f + up)), fingers: shape.fingers, note: shape.note, page: shape.page, moved: { from: shape.name, up } };
}
const DIM_FINGERS = [['4', '3', '1'], ['2', '1', '3'], ['1', '3', '1']];

// Every shape for a chord: the ones printed in the book, then the movable shapes slid to this root.
export function shapesFor(name, chords) {
  const book = [];
  for (const c of chords) if (c.name === name && !book.some((b) => sameFrets(b.frets, c.frets))) book.push(c);
  const moved = [];
  const p = parseChord(name);
  if (p && !p.bass) {
    let sources = chords.filter((c) => c.page === 6 && parseChord(c.name).quality === p.quality);
    if (p.quality === 'dim') {
      // A diminished triad is a minor triad with the fifth lowered one fret.
      sources = chords.filter((c) => c.page === 6 && c.name === 'Cm').map((c, k) => ({
        ...c, note: 'minor triad with the 5th lowered',
        frets: c.frets.map((f, i) => (f !== null && mod(midiOf(6 - i, f), 12) === 7 ? f - 1 : f)),
        fingers: ['x', 'x', 'x', ...DIM_FINGERS[k]],
      }));
    }
    for (const c of sources) {
      const s = moveShape(c, name, mod(pcOf(p.root) - pcOf(parseChord(c.name).root), 12));
      if (Math.max(...s.frets.filter((f) => f !== null)) <= 16 && ![...book, ...moved].some((b) => sameFrets(b.frets, s.frets))) moved.push(s);
    }
  }
  return { book, moved };
}
// The shape an exercise really uses: the one that agrees best with the notes in its tab.
export function shapeForExercise(name, ex, chords) {
  const { book, moved } = shapesFor(name, chords);
  // Exercises strummed only on the top three strings want the small triad shapes, not the full chord.
  const triads = ex.bars.every((b) => b.notes.every((slot) => !slot.length || (slot.length === 3 && slot.every((n) => n.string <= 3))));
  let best = null, bestMiss = Infinity;
  for (const s of [...book, ...moved]) {
    let miss = triads && s.frets[0] !== null ? 1 : 0;
    for (const b of ex.bars) {
      b.notes.forEach((slot, i) => {
        const now = b.secondChord && i >= b.slots / 2 ? b.secondChord : b.chord;
        if (now === name) for (const n of slot) if (s.frets[6 - n.string] !== n.fret) miss++;
      });
    }
    if (s.moved && miss) continue; // a slid shape is only right when it fits every note
    if (miss < bestMiss) { best = s; bestMiss = miss; }
  }
  return best;
}
export const fretKey = (frets) => frets.map((f) => (f === null ? 'x' : f)).join('.');

// Timing. Position of a slot in beats from the start of the bar.
export function slotBeat(i, bar) {
  const perBeat = bar.slots / bar.beats;
  const b = i / perBeat;
  if (!bar.swing || perBeat % 2) return b;
  const whole = Math.floor(b + 1e-9), f = b - whole;
  return whole + (f <= 0.5 ? (f * 4) / 3 : 2 / 3 + ((f - 0.5) * 2) / 3);
}

// A song is what the player plays: bars of steps, each step a set of notes that start together.
export function exerciseSong(ex, strength = null) {
  const fingers = ex.tool === 'fingers';
  return {
    compound: ex.timeSignature === '6/8', drums: ex.drums,
    bars: ex.bars.map((b, bar) => ({
      beats: b.beats, slots: b.slots, swing: b.swing,
      steps: b.notes.map((notes, i) => {
        if (!notes.length) return null;
        const label = b.labels && b.labels[i];
        const many = notes.length >= 3, mute = !!(b.pm && b.pm.includes(i));
        // Dead notes, marked x: a scratch with no pitch.
        if (notes.every((n) => n.fret === 'x')) return { slap: true, notes: [], vel: 0.55 };
        return {
          up: ex.labelKind === 'pickStrokes' && label === 'u',
          spread: many ? (fingers ? (label ? 0.005 : 0.02) : 0.013) : fingers ? 0 : 0.007,
          vel: (many ? 0.55 : notes.length === 2 ? 0.7 : 0.85) * (i === 0 ? 1.12 : 1),
          notes: notes.map((n) => {
            const t = (b.techniques || []).find((q) => q.toSlot === i && b.notes[q.fromSlot].some((m) => m.string === n.string));
            const from = t && b.notes[t.fromSlot].find((m) => m.string === n.string);
            const gain = strength ? strength({ b: bar, i, n, label: label || '', many, slurred: !!t }) : 1;
            return { string: n.string, fret: n.fret, midi: midiOf(n.string, n.fret), gain, mute, soft: !!t, slideFrom: t && t.type === 'slide' ? midiOf(n.string, from.fret) : null };
          }),
        };
      }),
    })),
  };
}

// The second bass note, as in exercise 31: string 4 for most chords. When the root is already on string 4, as in D, it is open string 5.
function secondBass(all) {
  const root = all[0], open5 = midiOf(5, 0);
  if (root.string === 4 && mod(open5 - root.midi, 12) === 7) return { string: 5, fret: 0, midi: open5, soft: false, slideFrom: null };
  return all.find((n) => n.string === 4 && n !== root) || all[1];
}
// Chords played with a strumming pattern, one chord per bar.
export function strumSong(chordNames, pattern, chords) {
  const slots = pattern.strokes.length;
  const compound = slots === 6 && !pattern.beats;
  return {
    compound, drums: pattern.drums,
    bars: chordNames.map((name) => {
      const { book, moved } = shapesFor(name, chords);
      const frets = (book[0] || moved[0]).frets;
      const all = frets.map((f, i) => (f === null ? null : { string: 6 - i, fret: f, midi: midiOf(6 - i, f), soft: false, slideFrom: null })).filter(Boolean);
      const picked = { p: all[0], i: all.find((n) => n.string === 3), m: all.find((n) => n.string === 2), a: all.find((n) => n.string === 1) };
      const alt = secondBass(all), bassy = pattern.strokes.includes('B');
      let bassCount = 0;
      return {
        beats: compound && !pattern.beats ? 2 : pattern.beats || 4, slots, swing: !!pattern.swing,
        steps: pattern.strokes.map((s, i) => {
          const loud = pattern.accents.includes(i) ? 1.35 : 1;
          if (s === '-') return null;
          if (s === 'M') return { up: false, spread: 0.008, vel: 0.62 * loud, notes: all.map((n) => ({ ...n, mute: true })) };
          if (s === 'X') return { slap: true, notes: [], vel: 0.8 };
          if (picked[s]) return { up: false, spread: 0, vel: s === 'p' ? 0.9 : 0.7, notes: [picked[s]], label: s };
          if (s === 'B') return { up: false, spread: 0, vel: 0.9, notes: [bassCount++ % 2 ? alt : all[0]] };
          return { up: s === 'U', spread: 0.012, vel: (s === 'U' ? 0.4 : 0.48) * loud, notes: bassy ? all.slice(-3) : s === 'U' ? all.slice(-4) : all };
        }),
      };
    }),
  };
}

// The same steps as tab, one bar for each different chord, so the page always shows what is played.
export function strumTab(chordNames, pattern, chords) {
  const names = [...new Set(chordNames)];
  return { barsPerLine: 4, labelKind: /[pima]/.test(pattern.strokes.join('')) ? 'pickingHand' : undefined, bars: strumSong(names, pattern, chords).bars.map((b, i) => ({
    chord: names[i], beats: b.beats, slots: b.slots, swing: b.swing, about: `Play from the first ${pretty(names[i])}`, techniques: [],
    notes: b.steps.map((x) => (x ? x.notes : [])), labels: b.steps.map((x) => (x ? x.label || (x.up ? 'u' : 'd') : null)) })) };
}

const NUMERALS = ['I', 'bII', 'II', 'bIII', 'III', 'IV', 'bV', 'V', 'VI', 'VI', 'VII', 'VII'];
export function numeral(chord, key) {
  const p = parseChord(chord);
  const n = NUMERALS[mod(pcOf(p.root) - pcOf(key), 12)];
  return /^m(?!aj)/.test(p.quality) ? n.toLowerCase() : n;
}
