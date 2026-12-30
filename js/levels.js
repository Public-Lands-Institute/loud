// Works out what to play today and which levels are complete. No screen code here.
import { LEVELS, JAMS, levelPieces } from './riffs.js';
import { store } from './store.js';
import { statusOf, dayKey, dayNumber, addDays, reviewsToday } from './review.js';

const got = (p) => statusOf(store.items['li:' + p.id]) === 'complete';
export function progress(n) { const all = levelPieces(n); return { done: all.filter(got).length, total: all.length }; }
export const earned = (n) => { const p = progress(n); return p.done === p.total; };
export const currentLevel = () => LEVELS.find((l) => !earned(l.n)) || LEVELS[LEVELS.length - 1];

export function today() {
  const day = dayKey(), level = currentLevel(), all = levelPieces(level.n), drills = all.filter((p) => p.kind === 'drill'), riffs = all.filter((p) => p.kind === 'riff');
  const played = (id) => store.log.some((e) => e.day === day && e.id === id), again = reviewsToday(store.items, day)[0] || null;
  // The two drills take turns, so both hands get a workout.
  const warm = drills[dayNumber(day) % drills.length];
  // Something already played today stays on the list, so a finished step does not swap itself for a new one.
  const learn = riffs.find((p) => played('li:' + p.id)) || riffs.find((p) => !got(p)) || drills.find((p) => p !== warm && !got(p)) || riffs[riffs.length - 1];
  const jam = JAMS.find((j) => j.level === level.n);
  return { level, again, steps: [
    { what: 'tune', min: 1, done: store.settings.tuned === day },
    { what: 'warm', min: 2, piece: warm, done: played('li:' + warm.id) },
    { what: 'learn', min: 5, piece: learn, done: played('li:' + learn.id) },
    { what: 'jam', min: 3, jam, done: played('pr:' + jam.id) },
  ] };
}
// The last seven days, oldest first.
export function week() { const day = dayKey(); return Array.from({ length: 7 }, (_, i) => { const k = addDays(day, i - 6); return { day: k, played: store.log.some((e) => e.day === k), today: k === day }; }); }
