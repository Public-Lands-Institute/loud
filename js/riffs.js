// Everything there is to learn, written for this app: six levels, each with two finger drills, two riffs and a jam.
// Notes are string.fret, joined by + when played together. A dash lets the last notes ring. A star is a palm mute.
// Labels sit under the notes. In slurs, h is a hammer-on and p a pull-off, with the slot each one starts from.
const TYPES = { h: 'hammer-on', p: 'pull-off', s: 'slide' };
const list = (t) => t.trim().split(/\s+/).map((x) => (x === '-' ? null : x));
function bar([chord, notes, labels, slurs = '']) {
  const raw = list(notes), marks = list(labels);
  if (raw.length !== marks.length) throw new Error('Labels do not match the notes: ' + notes);
  return { chord, secondChord: null, beats: 4, slots: raw.length, swing: false, labels: marks,
    pm: raw.flatMap((x, i) => (x && x[0] === '*' ? [i] : [])),
    notes: raw.map((x) => (x ? x.replace('*', '').split('+').map((n) => { const [s, f] = n.split('.'); return { string: +s, fret: f === 'x' ? 'x' : +f }; }) : [])),
    techniques: slurs ? slurs.split(' ').map((s) => ({ fromSlot: +s.slice(1), toSlot: +s.slice(1) + 1, type: TYPES[s[0]] })) : [] };
}
const piece = (kind, level, id, title, tip, tempoMin, tempoMax, labelKind, bars, more = {}) => ({ kind, level, id, title, tip, tempoMin, tempoMax, labelKind, tool: 'pick', timeSignature: '4/4', barsPerLine: 2, fuzz: kind === 'riff', drums: 'rock', ...more, bars: bars.map(bar) });
const drill = (...a) => piece('drill', ...a), riff = (...a) => piece('riff', ...a);
const F = 'leftHandFingers', P = 'pickStrokes';

export const LEVELS = [
  { n: 1, title: 'Soundcheck', sub: 'One string at a time. You can make real noise today', pin: 'bolt', pinName: 'Lightning' },
  { n: 2, title: 'First Riffs', sub: 'Two strings, and a riff that creeps', pin: 'star', pinName: 'Star' },
  { n: 3, title: 'Power Chords', sub: 'One shape that plays half of all punk songs', pin: 'skull', pinName: 'Skull' },
  { n: 4, title: 'The Chug', sub: 'Palm mutes: tight and quiet, then a big hit', pin: 'flame', pinName: 'Flame' },
  { n: 5, title: 'Quiet, Loud', sub: 'A soft verse, then a huge chorus. Very grunge', pin: 'heart', pinName: 'Broken heart' },
  { n: 6, title: 'Fast and Loud', sub: 'Speed, a first solo, and everything at once', pin: 'crown', pinName: 'Crown' },
];
const E5 = '6.0+5.2', G5 = '6.3+5.5', A5 = '5.0+4.2', B5 = '5.2+4.4', C5 = '5.3+4.5', D5 = '5.5+4.7';
const down = (c, n = 8) => Array(n).fill(c).join(' '), d8 = down('d');
export const PIECES = [
  drill(1, 'spider', 'Spider Walk', 'One finger for each fret, and leave each finger down until the string is done. Press right behind the metal fret, not on top of it. It feels weird for everyone at first.', 50, 110, F, [
    [null, '6.5 6.6 6.7 6.8', '1 2 3 4'], [null, '5.5 5.6 5.7 5.8', '1 2 3 4'], [null, '4.5 4.6 4.7 4.8', '1 2 3 4'], [null, '3.5 3.6 3.7 3.8', '1 2 3 4']], { drums: 'easy', barsPerLine: 4 }),
  drill(1, 'down-up', 'Down, Up', 'No left hand at all. Pick down on the number and up on the "and". Small moves, loose wrist, like shaking water off your hand.', 50, 110, P, [
    [null, down('6.0'), 'd u d u d u d u'], [null, down('5.0'), 'd u d u d u d u'], [null, down('4.0'), 'd u d u d u d u'], [null, down('3.0'), 'd u d u d u d u']], { drums: 'easy' }),
  riff(1, 'one-string-stomp', 'One-String Stomp', 'All on the thickest string. Fret 3 is your middle or ring finger, fret 5 is your pinky or a quick jump. Hit it hard.', 60, 120, P, [
    [null, '6.0 6.0 6.3 6.0', 'd d d d'], [null, '6.5 - 6.3 -', 'd - d -'], [null, '6.0 6.0 6.3 6.0', 'd d d d'], [null, '6.3 6.2 6.0 -', 'd d d -']], { drums: 'sludge', barsPerLine: 4 }),
  riff(1, 'garage-ghost', 'Garage Ghost', 'Now the riff moves between counts. Say "one and two and" out loud while you play. Yes, out loud.', 55, 115, P, [
    [null, '5.0 - 5.0 5.3 - 5.0 5.2 -', 'd - d u - u d -'], [null, '5.0 - 5.0 5.3 - 5.5 5.3 5.2', 'd - d u - u d u']]),

  drill(2, 'finger-pairs', 'Weird Finger Pairs', 'Fingers 1 and 3, then 2 and 4. Fingers 3 and 4 always argue, so go slow and let them sort it out.', 50, 110, F, [
    [null, '4.5 4.7 4.5 4.7 4.6 4.8 4.6 4.8', '1 3 1 3 2 4 2 4'], [null, '3.5 3.7 3.5 3.7 3.6 3.8 3.6 3.8', '1 3 1 3 2 4 2 4']], { drums: 'easy' }),
  drill(2, 'string-hop', 'String Hop', 'Open strings only. Jump the pick from string to string without looking at it. Start slow enough to never miss.', 50, 110, P, [
    [null, '6.0 5.0 6.0 4.0 6.0 5.0 6.0 4.0', 'd d d d d d d d'], [null, '5.0 4.0 5.0 3.0 5.0 4.0 5.0 3.0', 'd d d d d d d d']], { drums: 'easy' }),
  riff(2, 'basement-flood', 'Basement Flood', 'Slow, heavy and a bit creepy. Let the low string growl under everything.', 60, 105, P, [
    ['E5', '6.0 - 5.2 - 5.1 5.0 6.3 -', 'd - d - d u d -'], ['E5', '6.0 - 5.2 - 5.3 5.2 5.0 -', 'd - d - d u d -']], { drums: 'sludge' }),
  riff(2, 'kickflip', 'Kickflip', 'A bright, bouncy one. Keep finger 1 near fret 2 and reach for fret 4 with your ring finger.', 65, 140, F, [
    ['A5', '5.0 5.0 5.4 - 4.2 - 5.4 5.2', '- - 3 - 1 - 3 1'], ['A5', '5.0 5.0 5.4 - 4.4 - 4.2 -', '- - 3 - 3 - 1 -']], { drums: 'punk' }),

  drill(3, 'the-claw', 'The Claw', 'This is the power chord shape: finger 1 on the thick string, finger 3 two frets up on the next one. Freeze your hand and slide the whole thing. Pick only those two strings.', 50, 110, F, [
    ['A5', '6.5+5.7 6.5+5.7 6.5+5.7 -', '13 13 13 -'], ['G5', '6.3+5.5 6.3+5.5 6.3+5.5 -', '13 13 13 -'], ['F5', '6.1+5.3 6.1+5.3 6.1+5.3 -', '13 13 13 -'], ['G5', '6.3+5.5 6.3+5.5 6.3+5.5 -', '13 13 13 -']], { drums: 'easy', barsPerLine: 4 }),
  drill(3, 'claw-jump', 'Claw Jump', 'Same shape, same fret, but it hops over one string and back. Lift both fingers together and land them together.', 50, 120, F, [
    ['G5', `${G5} ${G5} ${C5} ${C5}`, '13 13 13 13'], ['G5', `${G5} ${C5} ${G5} ${C5}`, '13 13 13 13']], { drums: 'easy' }),
  riff(3, 'slam-the-locker', 'Slam the Locker', 'Your first real power chord riff. E5 and A5 use open strings, so they only need one finger.', 65, 140, P, [
    ['E5', `${E5} ${E5} ${G5} - ${A5} - ${G5} -`, 'd d d - d - d -'], ['E5', `${E5} ${E5} ${G5} - ${A5} ${G5} ${E5} -`, 'd d d - d d d -']]),
  riff(3, 'gone-by-friday', 'Gone by Friday', 'Four chords, eight hits each, all down strokes. This is the sound of a thousand punk songs. Arm tired? That means it is working.', 80, 180, P, [
    ['G5', down(G5), d8], ['C5', down(C5), d8], ['D5', down(D5), d8], ['C5', down(C5), d8]], { drums: 'punk' }),

  drill(4, 'mute-switch', 'Mute Switch', 'Rest the side of your picking hand on the strings, right where they meet the bridge. Too far in and the note dies. Lift it for the last four hits.', 60, 140, P, [
    [null, '*6.0 *6.0 *6.0 *6.0 6.0 6.0 6.0 6.0', d8], [null, '*5.0 *5.0 *5.0 *5.0 5.0 5.0 5.0 5.0', d8]]),
  drill(4, 'down-strokes', 'Down Strokes Only', 'Punk is all down strokes. Stay loose, play it for one minute, then shake your arm out. Stop if it hurts.', 80, 180, P, [
    ['E5', down('*' + E5), d8], ['A5', down('*' + A5), d8]], { drums: 'punk' }),
  riff(4, 'chug-and-slam', 'Chug and Slam', 'Tiny chugs, giant slams. The bigger the difference, the better it sounds.', 70, 150, P, [
    ['E5', `*6.0 *6.0 ${E5} *6.0 *6.0 ${G5} - -`, 'd d d d d d - -'], ['E5', `*6.0 *6.0 ${E5} *6.0 *6.0 ${A5} ${G5} -`, 'd d d d d d d -']]),
  riff(4, 'late-again', 'Late Again', 'Chug through each chord and open up on the last two hits to push into the next one.', 80, 170, P, [
    ['A5', `${Array(6).fill('*' + A5).join(' ')} ${A5} ${A5}`, d8], ['D5', `${Array(6).fill('*' + D5).join(' ')} ${D5} ${D5}`, d8],
    ['E5', `${Array(6).fill('*' + E5).join(' ')} ${E5} ${E5}`, d8], ['D5', `*${D5} *${D5} ${D5} - ${B5} - ${B5} -`, 'd d d - d - d -']], { drums: 'punk' }),

  drill(5, 'chord-race', 'Chord Race', 'One strum, then move. Go slow enough that the change is never late. Getting stuck? Practice just those two chords for a minute.', 50, 110, P, [
    ['Em', '6.0+5.2+4.2+3.0+2.0+1.0 - - -', 'd - - -'], ['C', '5.3+4.2+3.0+2.1+1.0 - - -', 'd - - -'], ['G', '6.3+5.2+4.0+3.0+2.0+1.3 - - -', 'd - - -'], ['D', '4.0+3.2+2.3+1.2 - - -', 'd - - -']], { drums: 'easy', showShapes: true, barsPerLine: 4 }),
  drill(5, 'drip-drip', 'Drip Drip', 'Hold E minor and pick one string at a time. Every note should ring into the next. Buzzing? Curl your fingers so they stand up tall.', 50, 100, P, [
    ['Em', '6.0 4.2 3.0 2.0 1.0 2.0 3.0 4.2', 'd d d d u u u u'], ['Em', '6.0 5.2 4.2 3.0 2.0 3.0 4.2 5.2', 'd d d d d u u u']], { drums: 'easy', showShapes: true }),
  riff(5, 'quiet-part', 'The Quiet Part', 'Turn it down and hold each chord while you pick. Learn this, then play The Loud Part straight after it.', 60, 115, P, [
    ['Em', '6.0 4.2 3.0 2.0 1.0 2.0 3.0 -', 'd d d d d u u -'], ['C', '5.3 4.2 3.0 2.1 1.0 2.1 3.0 -', 'd d d d d u u -'], ['G', '6.3 4.0 3.0 2.0 1.3 2.0 3.0 -', 'd d d d d u u -'], ['D', '4.0 3.2 2.3 1.2 2.3 3.2 4.0 -', 'd d d d u u u -']], { fuzz: false, drums: 'easy', showShapes: true }),
  riff(5, 'loud-part', 'The Loud Part', 'The same four chords, now as power chords with the fuzz on. Quiet, then loud, then quiet again: that is a whole song.', 60, 130, P, [
    ['E5', `${E5} ${E5} - ${E5} ${E5} - ${E5} ${E5}`, 'd d - u d - d u'], ['C5', `${C5} ${C5} - ${C5} ${C5} - ${C5} ${C5}`, 'd d - u d - d u'], ['G5', `${G5} ${G5} - ${G5} ${G5} - ${G5} ${G5}`, 'd d - u d - d u'], ['D5', `${D5} ${D5} - 5.x+4.x 5.x+4.x - ${D5} ${D5}`, 'd d - u d - d u']], { drums: 'sludge' }),

  drill(6, 'hammer-time', 'Hammer Drop', 'Pick once, then drop finger 3 like a hammer so the second note sounds by itself. No second pick. Hard and close to the fret.', 50, 120, F, [
    [null, '3.5 3.7 3.5 3.7 2.5 2.8 2.5 2.8', '1 3 1 3 1 4 1 4', 'h0 h2 h4 h6'], [null, '4.5 4.7 4.5 4.7 3.5 3.7 3.5 3.7', '1 3 1 3 1 3 1 3', 'h0 h2 h4 h6']], { drums: 'easy' }),
  drill(6, 'hummingbird', 'Hummingbird', 'Four picks for every beat. Tiny moves, just the tip of the pick. Speed comes from staying relaxed, so slow down the second you get tense.', 40, 100, P, [
    [null, '6.0 6.0 6.0 6.0 6.0 6.0 6.0 6.0 5.0 5.0 5.0 5.0 5.0 5.0 5.0 5.0', 'd u d u d u d u d u d u d u d u']], { barsPerLine: 1 }),
  riff(6, 'first-solo', 'My First Solo', 'Five frets, two strings, done. Lean into the long notes. Once you know it, change it. Nobody can stop you.', 65, 130, F, [
    ['A5', '3.5 3.7 2.5 - 2.8 2.5 3.7 -', '1 3 1 - 4 1 3 -', 'h0'], ['A5', '2.8 - 2.5 3.7 3.5 - 4.7 -', '4 - 1 3 1 - 3 -'],
    ['A5', '3.5 3.7 2.5 - 2.8 2.5 1.5 -', '1 3 1 - 4 1 1 -', 'h0'], ['A5', '1.8 1.5 2.8 2.5 3.7 - - -', '4 1 4 1 3 - - -', 'p0 p2']]),
  riff(6, 'everything', 'Everything at Once', 'Chugs, slams, a run and a big finish. Learn two bars at a time. If you can play this, you can play in a band.', 80, 170, P, [
    ['E5', `*6.0 *6.0 *6.0 *6.0 ${G5} - ${A5} -`, 'd d d d d - d -'], ['E5', `*6.0 *6.0 *6.0 *6.0 ${B5} ${A5} ${G5} -`, 'd d d d d d d -'],
    ['E5', `*6.0 *6.0 *6.0 *6.0 6.3 5.0 5.2 4.0`, 'd d d d d u d u'], ['C5', `${C5} ${C5} ${D5} ${D5} ${E5} - - -`, 'd d d d d - - -']], { drums: 'hardcore' }),
];
export const pieceById = (id) => PIECES.find((p) => p.id === id);
export const levelPieces = (n) => PIECES.filter((p) => p.level === n);

const c8 = ['1', '+', '2', '+', '3', '+', '4', '+'], strum = (strokes, accents = [], more = {}) => ({ strokes: strokes.split(' '), counts: strokes.split(' ').length === 4 ? ['1', '2', '3', '4'] : c8, accents, beats: 4, ...more });
export const JAMS = [
  { id: 'one-chord', level: 1, title: 'One-Chord Wonder', tempo: 80, max: 140, fuzz: true, tip: 'E5 needs one finger. Hit it on every beat and lock in with the drums. Whole songs have been written with less.', chart: Array(4).fill('E5'), pattern: strum('D D D D', [0], { drums: 'rock' }) },
  { id: 'two-chord', level: 2, title: 'Two-Chord Trouble', tempo: 80, max: 150, fuzz: true, tip: 'The same one finger moves over one string. Watch the next box, not your hand.', chart: ['E5', 'E5', 'A5', 'A5'], pattern: strum('D D D D', [0], { drums: 'rock' }) },
  { id: 'three-chord', level: 3, title: 'Three Chords and a Grudge', tempo: 110, max: 190, fuzz: true, tip: 'A5, D5 and E5 all use open strings. Down strokes only.', chart: ['A5', 'A5', 'D5', 'D5', 'E5', 'D5', 'A5', 'A5'], pattern: strum('D D D D D D D D', [0, 4], { drums: 'punk' }) },
  { id: 'chug-club', level: 4, title: 'Chug Club', tempo: 100, max: 170, fuzz: true, tip: 'Gray arrows are palm mutes. Colored arrows are the big hits.', chart: ['E5', 'E5', 'G5', 'A5', 'E5', 'E5', 'C5', 'B5'], pattern: strum('D M M D M M D D', [0, 3, 6], { drums: 'rock' }) },
  { id: 'bedroom-floor', level: 5, title: 'Bedroom Floor', tempo: 80, max: 130, fuzz: false, tip: 'Open chords, no fuzz. Your hand keeps moving down and up the whole time, even when it misses the strings.', chart: ['Em', 'C', 'G', 'D', 'Em', 'C', 'G', 'D'], pattern: strum('D - D U - U D U', [2, 6], { drums: 'easy' }) },
  { id: 'forty-seconds', level: 6, title: 'Forty Seconds', tempo: 130, max: 200, fuzz: true, tip: 'Hardcore speed. The snare hits between every beat, so let it push you. Tiny pick moves and a loose arm.', chart: ['A5', 'A5', 'C5', 'D5', 'A5', 'A5', 'F5', 'G5'], pattern: strum('D D D D D D D D', [0], { drums: 'hardcore' }) },
  { id: 'big-chorus', level: 6, title: 'Big Dumb Chorus', tempo: 140, max: 200, fuzz: true, tip: 'Four chords, one huge singalong. Make up some words and yell them.', chart: ['G5', 'D5', 'E5', 'C5', 'G5', 'D5', 'C5', 'C5'], pattern: strum('D D D D D D D D', [0, 4], { drums: 'punk' }) },
];
export const jamById = (id) => JAMS.find((j) => j.id === id);
