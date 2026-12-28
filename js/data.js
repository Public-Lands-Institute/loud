// The chords. Frets and fingers run from the thickest string to the thinnest. x means do not play that string.
const c = (group, name, frets, fingers, note = '') => ({ group, name, frets: frets.split(' ').map((f) => (f === 'x' ? null : +f)), fingers: fingers.split(' '), note });
export const book = { chords: [
  c('easy', 'E5', '0 2 x x x x', '- 1 - - - -', 'one finger'),
  c('easy', 'A5', 'x 0 2 x x x', '- - 1 - - -', 'one finger'),
  c('easy', 'D5', 'x x 0 2 x x', '- - - 1 - -', 'one finger'),
  c('claw', 'F5', '1 3 x x x x', '1 3 - - - -'), c('claw', 'F#5', '2 4 x x x x', '1 3 - - - -'), c('claw', 'G5', '3 5 x x x x', '1 3 - - - -'), c('claw', 'G#5', '4 6 x x x x', '1 3 - - - -'), c('claw', 'A5', '5 7 x x x x', '1 3 - - - -'),
  c('claw5', 'Bb5', 'x 1 3 x x x', '- 1 3 - - -'), c('claw5', 'B5', 'x 2 4 x x x', '- 1 3 - - -'), c('claw5', 'C5', 'x 3 5 x x x', '- 1 3 - - -'), c('claw5', 'C#5', 'x 4 6 x x x', '- 1 3 - - -'), c('claw5', 'D5', 'x 5 7 x x x', '- 1 3 - - -'), c('claw5', 'E5', 'x 7 9 x x x', '- 1 3 - - -'),
  c('open', 'Em', '0 2 2 0 0 0', '- 2 3 - - -', 'start here'), c('open', 'G', '3 2 0 0 0 3', '2 1 - - - 3'), c('open', 'C', 'x 3 2 0 1 0', '- 3 2 - 1 -'), c('open', 'D', 'x x 0 2 3 2', '- - - 1 3 2'),
  c('open', 'Am', 'x 0 2 2 1 0', '- - 2 3 1 -'), c('open', 'A', 'x 0 2 2 2 0', '- - 1 2 3 -'), c('open', 'E', '0 2 2 1 0 0', '- 2 3 1 - -'), c('open', 'Cadd9', 'x 3 2 0 3 3', '- 2 1 - 3 4'),
] };
export const CHORD_GROUPS = [
  { id: 'easy', title: 'One-Finger Power Chords', sub: 'Two strings, one finger. Learn these three first' },
  { id: 'claw', title: 'The Claw on String 6', sub: 'Finger 1 names the chord. Slide the shape anywhere' },
  { id: 'claw5', title: 'The Claw on String 5', sub: 'The same shape, one string over' },
  { id: 'open', title: 'Open Chords', sub: 'Big, ringing chords for quiet verses. Best without fuzz' },
];
