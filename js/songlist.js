// Songs to learn, by level. Names and advice only. The music itself is never part of this app.
export const SONG_IDEAS = [
  { level: 1, songs: [{ title: 'Seven Nation Army', by: 'The White Stripes', find: /seven nation army/i, why: 'The whole riff fits on one string. Learn it today, play it forever.', ready: ['riff/one-string-stomp', 'One-String Stomp'] }] },
  { level: 2, songs: [
    { title: 'Blister in the Sun', by: 'Violent Femmes', find: /blister in the sun/i, why: 'A riff everybody knows, one note at a time. Turn the fuzz off: this band made punk with acoustic guitars.', ready: ['riff/kickflip', 'Kickflip'] },
    { title: 'Come As You Are', by: 'Nirvana', find: /come as you are/i, why: 'A creepy riff on the two thickest strings. The band tuned down a whole step, so yours sounds higher than the recording. It still works.', ready: ['riff/basement-flood', 'Basement Flood'] }] },
  { level: 3, songs: [
    { title: 'Suburban Home', by: 'Descendents', find: /suburban home/i, why: 'Under two minutes, and the bass starts it, so you get a second to breathe. Then it is all power chords.', ready: ['riff/slam-the-locker', 'Slam the Locker'] },
    { title: 'Brain Stew', by: 'Green Day', find: /brain stew/i, why: 'Five power chords walking down the neck, with lots of space to move your hand.', ready: ['riff/slam-the-locker', 'Slam the Locker'] },
    { title: 'Blitzkrieg Bop', by: 'Ramones', find: /blitzkrieg bop/i, why: 'Three chords, all down strokes, and everyone knows the shouting part.', ready: ['jam/three-chord', 'Three Chords and a Grudge'] },] },
  { level: 4, songs: [
    { title: 'Mickey Mouse Is Dead', by: 'Subhumans', find: /mickey mouse is dead/i, why: 'One main riff keeps coming back, so once your hand knows it, you are most of the way there.', ready: ['riff/late-again', 'Late Again'] },
    { title: 'When I Come Around', by: 'Green Day', find: /when i come around/i, why: 'Four power chords around and around. The bounce comes from the muted hits.', ready: ['riff/late-again', 'Late Again'] },
    { title: 'Smells Like Teen Spirit', by: 'Nirvana', find: /teen spirit/i, why: 'Four power chords with scratchy muted strums in between. The rhythm is the hard part.', ready: ['jam/chug-club', 'Chug Club'] }] },
  { level: 5, songs: [
    { title: 'About a Girl', by: 'Nirvana', find: /about a girl/i, why: 'The verse is two open chords, back and forth.', ready: ['jam/bedroom-floor', 'Bedroom Floor'] },
    { title: 'Good Riddance (Time of Your Life)', by: 'Green Day', find: /good riddance|time of your life/i, why: 'No fuzz at all, just picking. Hard to play without somebody getting sad.', ready: ['riff/quiet-part', 'The Quiet Part'] }] },
  { level: 6, songs: [
    { title: 'Hope', by: 'Descendents', find: /descendents.*hope|hope.*descendents/i, why: 'Fast, sad and catchy all at once. Learn the changes slowly before you chase the record.', ready: ['jam/forty-seconds', 'Forty Seconds'] },
    { title: 'Nervous Breakdown', by: 'Black Flag', find: /nervous breakdown/i, why: 'Short, furious and simple. The hard part is keeping your arm loose.', ready: ['jam/forty-seconds', 'Forty Seconds'] },
    { title: 'Basket Case', by: 'Green Day', find: /basket case/i, why: 'Fast, and it hardly ever stops. Start at half speed.', ready: ['jam/big-chorus', 'Big Dumb Chorus'] }] },
];
export const LISTEN = [
  ['Minor Threat', 'Short, fast and self-made. They put out their own records.'],
  ['X-Ray Spex', 'Poly Styrene was a teenager when she started the band. Loud voice, louder saxophone.'],
  ['Bad Religion', 'They started in high school. Fast songs with real melodies, like the Descendents.'],
  ['The Linda Lindas', 'They started the band as kids and went viral playing in a library.'],
];
