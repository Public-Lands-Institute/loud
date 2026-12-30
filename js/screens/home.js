import { LEVELS } from '../riffs.js';
import { today, week, earned, progress } from '../levels.js';
import { store } from '../store.js';
import { esc } from '../draw.js';
import { logo, levelMark } from '../art.js';
import { newest, mineRow, newButtons } from './myriffs.js';
import { heading, itemInfo, answers, pieceRow, jamRow } from '../ui.js';
import { levelPieces, JAMS } from '../riffs.js';

const TICK = '<svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true"><path d="M4 16l8 9L27 4" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export function homeScreen() {
  const t = today(), name = store.settings.band || 'Fourtrack', days = week(), count = days.filter((d) => d.played).length;
  const words = { tune: ['Tune up', 'Tune your guitar', 'tuner'], warm: ['Warm up', '', 'riff'], learn: ['Learn', '', 'riff'], jam: ['Jam', '', 'jam'] };
  const step = (s, i) => { const x = s.piece || s.jam, [label, plain, to] = words[s.what]; return `<li><a class="set${s.done ? ' done' : ''}" href="#/${to}${x ? '/' + x.id : ''}"><span class="set-n">${s.done ? TICK : i + 1}</span><span class="set-t"><small>${label}, ${s.min} min${s.done ? '. Done' : ''}</small><b>${x ? esc(x.title) : plain}</b></span></a></li>`; };
  const all = t.steps.every((s) => s.done), left = t.steps.filter((s) => !s.done).length, p = progress(t.level.n), mine = newest().slice(0, 4);
  return { title: 'Home', live: true, html: `<div class="hero2"><div><h1>${esc(name)}</h1><p class="lead">${count ? `Played ${count} of the last 7 days` : 'Your last 7 days'}</p>
      <ol class="wk" aria-label="Days played this week">${days.map((d) => `<li class="${d.played ? 'on' : ''}${d.today ? ' now' : ''}"><span aria-hidden="true">${new Date(d.day + 'T12:00').toLocaleDateString('en-US', { weekday: 'narrow' })}</span><span class="vh">${d.day}: ${d.played ? 'played' : 'not played'}</span></li>`).join('')}</ol></div>${logo()}</div>
    <div class="page"><section aria-label="My Music">${heading('My Music')}${mine.length ? `<ul class="exlist">${mine.map(mineRow).join('')}</ul>` : '<p class="soft">Write with four layers: background guitar, lead, bass and drums.</p>'}${newButtons}</section>
    <section aria-label="Today's practice">${heading("Today's Practice", all ? 'All done' : left === 4 ? 'About ten minutes' : `${left} to go`)}<ol class="setlist">${t.steps.map(step).join('')}</ol>
    ${t.again ? `<div class="panelbox"><p><b>Still got it?</b> Play ${itemInfo(t.again).link} once, then say how it went.</p>${answers(t.again)}</div>` : ''}</section>
    ${heading(`Level ${t.level.n}: ${t.level.title}`, `${p.done} of ${p.total} done`)}<p class="soft">${esc(t.level.sub)}. Tap a circle when you have got it. Finish all four to complete the level.</p>
    <ul class="exlist">${levelPieces(t.level.n).map(pieceRow).join('')}${JAMS.filter((j) => j.level === t.level.n).map(jamRow).join('')}</ul>
    ${heading('Levels')}<ol class="levels">${LEVELS.map((l) => levelMark(l, earned(l.n), l.n === t.level.n)).join('')}</ol>
    ${heading('Practice Tips')}<ul class="dots"><li>Ten minutes today beats an hour on Sunday.</li><li>Play it slow and right three times, then go 5 bpm faster.</li><li>Sore fingertips are normal and go away in a few weeks. A sore wrist is not, so stop and rest.</li><li>Miss a day? Nothing breaks. Just play today.</li></ul></div>` };
}
