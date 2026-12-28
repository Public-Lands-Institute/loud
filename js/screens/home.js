import { LEVELS } from '../riffs.js';
import { today, week, earned, progress } from '../levels.js';
import { store } from '../store.js';
import { esc } from '../draw.js';
import { skullPick, pin, ransom } from '../art.js';
import { heading, itemInfo, answers, pieceRow, jamRow } from '../ui.js';
import { levelPieces, JAMS } from '../riffs.js';

const TICK = '<svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true"><path d="M4 16l8 9L27 4" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export function homeScreen() {
  const t = today(), name = store.settings.band || 'Loud', days = week(), count = days.filter((d) => d.played).length;
  const words = { tune: ['Tune up', 'Everything sounds better in tune', 'tuner'], warm: ['Warm up', '', 'riff'], learn: ['Learn', '', 'riff'], jam: ['Make noise', '', 'jam'] };
  const step = (s, i) => { const x = s.piece || s.jam, [label, plain, to] = words[s.what]; return `<li><a class="set${s.done ? ' done' : ''}" href="#/${to}${x ? '/' + x.id : ''}"><span class="set-n">${s.done ? TICK : i + 1}</span><span class="set-t"><small>${label}, ${s.min} min${s.done ? '. Done' : ''}</small><b>${x ? esc(x.title) : plain}</b></span></a></li>`; };
  const all = t.steps.every((s) => s.done), left = t.steps.filter((s) => !s.done).length, p = progress(t.level.n), first = !store.log.length && !Object.keys(store.items).length;
  return { title: 'Home', live: true, html: `<div class="hero2"><div><h1>${ransom(name)}</h1><p class="scrawl">${all ? 'Set finished. Encore?' : count ? `Played ${count} of the last 7 days` : 'Plug in. Play badly. Get better.'}</p>
      <ol class="wk" aria-label="Days played this week">${days.map((d) => `<li class="${d.played ? 'on' : ''}${d.today ? ' now' : ''}"><span aria-hidden="true">${new Date(d.day + 'T12:00').toLocaleDateString('en-US', { weekday: 'narrow' })}</span><span class="vh">${d.day}: ${d.played ? 'played' : 'not played'}</span></li>`).join('')}</ol></div>${skullPick()}</div>
    <div class="page">${first ? '<a class="first" href="#/basics"><b>Never held a guitar? Start here.</b><span>How to hold it, how to read tab, and why your fingers hurt</span></a>' : ''}
    <section aria-label="Today's set">${heading("Today's Set", all ? 'All done' : left === 4 ? 'About ten minutes' : `${left} to go`)}<ol class="setlist">${t.steps.map(step).join('')}</ol>
    ${t.again ? `<div class="panelbox"><p><b>Still got it?</b> Play ${itemInfo(t.again).link} once, then say how it went.</p>${answers(t.again)}</div>` : ''}</section>
    ${heading(`Level ${t.level.n}: ${t.level.title}`, `${p.done} of ${p.total} done`)}<p class="soft">${esc(t.level.sub)}. Tap a circle when you have got it. Finish all four to earn the pin.</p>
    <ul class="exlist">${levelPieces(t.level.n).map(pieceRow).join('')}${JAMS.filter((j) => j.level === t.level.n).map(jamRow).join('')}</ul>
    ${heading('Your Pins')}<div class="pins">${LEVELS.map((l) => pin(l, earned(l.n))).join('')}</div>
    ${heading('Rules')}<ul class="dots"><li>Ten minutes today beats an hour on Sunday.</li><li>Play it slow and right three times, then go 5 bpm faster.</li><li>Sore fingertips are normal and go away in a few weeks. A sore wrist is not, so stop and rest.</li><li>Miss a day? Nothing breaks. Just play today.</li></ul></div>` };
}
