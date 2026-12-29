import { LEVELS, JAMS, pieceById, jamById, levelPieces, PIECES } from '../riffs.js';
import { progress, earned, currentLevel } from '../levels.js';
import { book } from '../data.js';
import { exerciseSong, shapesFor, strumSong, pretty } from '../music.js';
import { TabView, strumRow, esc } from '../draw.js';
import { store } from '../store.js';
import { Player } from '../player.js';
import { titleBand, heading, pieceRow, jamRow, segment, reviewBox, chordCard, chordLink, route, href, riffNav } from '../ui.js';

export function riffsScreen() {
  const now = currentLevel().n;
  return { title: 'Riffs', live: true, html: titleBand('Riffs and Drills', 'Drills make your fingers obey. Riffs are the reward') + `<div class="page">${riffNav('riffs')}
    ${LEVELS.map((l) => { const p = progress(l.n); return `<section class="lv${l.n === now ? ' mine' : ''}">${heading(`${l.n}. ${l.title}`, earned(l.n) ? 'Pin earned' : `${p.done} of ${p.total}`)}<p class="soft">${esc(l.sub)}</p><ul class="exlist">${levelPieces(l.n).map(pieceRow).join('')}</ul></section>`; }).join('')}
    <p class="soft gap">Nothing is locked. Jump ahead whenever you want, and come back when it gets too hard.</p></div>` };
}
export function jamsScreen() {
  return { title: 'Jam', html: titleBand('Jam', 'Just you, some chords and a drummer who never gets tired') + `<div class="page"><ul class="exlist jams">${JAMS.map(jamRow).join('')}</ul>
    ${heading('How to jam')}<ul class="dots"><li>Tap <b>Play</b> and hit the chord in the bright box.</li><li>Tap <b>Guitar</b> to turn the app's guitar off. Now it is only you and the drums.</li><li>Lost? Stop, wait for the first box, and jump back in. Real bands do this all the time.</li></ul></div>` };
}
const niceDay = (key) => new Date(key + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export function bestInner(id) {
  const it = store.item(id);
  let s = it.best ? `<b>Your record: ${it.best.bpm} bpm</b> on ${niceDay(it.best.date)}` : 'Tap Got it when you can play it three times in a row without a mistake. Your speed is saved as your record.';
  if (it.status === 'complete') s += `<br><button class="btn best-b" data-act="best" data-id="${id}">Save this speed as my record</button>`;
  return s;
}
export function riffScreen(key) {
  const ex = pieceById(key); if (!ex) return null;
  const id = 'li:' + ex.id, item = store.item(id), level = LEVELS[ex.level - 1], at = PIECES.indexOf(ex), next = PIECES[at + 1], prev = PIECES[at - 1];
  const names = ex.showShapes ? [...new Set(ex.bars.map((b) => b.chord))] : [], pm = ex.bars.some((b) => b.pm.length), dead = ex.bars.some((b) => b.notes.flat().some((n) => n.fret === 'x'));
  const key2 = [ex.labelKind === 'pickStrokes' ? '<b>d</b> pick down, <b>u</b> pick up' : `<b>1 2 3 4</b> index, middle, ring, pinky${ex.bars.some((b) => b.labels.some((l) => l && l.length > 1)) ? '. Two numbers: the bottom one is for the thicker string' : ''}`, pm && '<b>P.M.</b> palm mute', dead && '<b>x</b> touch the string without pressing, so it just scratches', ex.bars.some((b) => b.techniques.length) && '<b>h</b> hammer-on, <b>p</b> pull-off'].filter(Boolean).join('. ');
  const step = (p, dir) => (p ? `<a class="step ${dir}" href="#/riff/${p.id}" data-replace="1"><span><small>${dir === 'prev' ? 'Back' : 'Next'}</small>${esc(p.title)}</span></a>` : '<span></span>');
  return {
    title: ex.title, tag: `Level ${level.n}`,
    html: `<div class="page ex-page"><div class="ex-head"><div><h1>${esc(ex.title)}</h1><p class="ex-meta"><b class="kind">${ex.kind === 'drill' ? 'Finger drill' : 'Riff'}</b><b>${ex.tempoMin} to ${ex.tempoMax} bpm</b></p></div></div>
      <p class="tip">${esc(pretty(ex.tip))}</p>${reviewBox(id)}
      ${names.length ? `<div class="shapes">${names.map((c) => chordCard(c, shapesFor(c, book.chords).book[0], { small: true, caption: ' ' })).join('')}</div>` : ''}
      <div class="tabwrap"></div><p class="soft keyline">${key2}. <a href="#/basics">How to read tab</a></p>
      <div class="ex-foot"><div>${segment(id)}<p class="best" data-best="${id}">${bestInner(id)}</p></div>
        <label class="notebox">Your note<input type="text" maxlength="200" data-note="${id}" value="${esc(item.note || '')}" placeholder="Such as: bar 2 is evil"></label></div>
      <div class="steps">${step(prev, 'prev')}${step(next, 'next')}</div></div>`,
    mount(el, app) {
      const view = new TabView(el.querySelector('.tabwrap'), ex, { big: store.settings.big, linkFor: (c) => href(route('chord', c)) });
      const player = new Player(app.dock, { song: exerciseSong(ex), view, id, tempo: item.tempo || ex.tempoMin, scroller: el, fuzz: ex.fuzz, onTempo: (bpm) => store.patchItem(id, { tempo: bpm }, true) });
      return { player, destroy: () => player.destroy() };
    },
  };
}
export function jamScreen(key) {
  const j = jamById(key); if (!j) return null;
  const names = [...new Set(j.chart)], at = JAMS.indexOf(j), next = JAMS[at + 1];
  return {
    title: j.title, tag: 'Jam',
    html: `<div class="page"><div class="ex-head"><div><h1>${esc(j.title)}</h1><p class="ex-meta"><b class="kind">Jam</b><b>${j.tempo} to ${j.max} bpm</b><span>Level ${j.level}</span></p></div></div><p class="tip">${esc(j.tip)}</p>
      <div class="chart live">${j.chart.map((c, i) => `<div class="cell" data-act="bar" data-bar="${i}" role="button" tabindex="0" aria-label="Play from box ${i + 1}, ${esc(pretty(c))}"><small class="c-n">${i + 1}</small>${chordLink(c)}</div>`).join('')}</div>
      <div class="pattern">${strumRow(j.pattern)}</div>
      <div class="shapes">${names.map((c) => chordCard(c, shapesFor(c, book.chords).book[0], { small: true, caption: ' ' })).join('')}</div>
      <p class="soft">Tap a box to start there. Tap a chord name to see it big.</p>${next ? `<p class="gap"><a class="btn" href="#/jam/${next.id}">Next jam: ${esc(next.title)}</a></p>` : ''}</div>`,
    mount(el, app) {
      const cells = [...el.querySelectorAll('.cell')], strokes = [...el.querySelectorAll('.pattern .sr')], cards = [...el.querySelectorAll('.shapes .chordcard')];
      const view = {
        lineOf: (b) => cells[b],
        mark(b, s, sound) { const moved = this.bar !== b; this.bar = b; cells.forEach((c, i) => c.classList.toggle('cur', i === b)); cards.forEach((c, i) => c.classList.toggle('cur', names[i] === j.chart[b])); if (sound || s === 0) strokes.forEach((g, i) => g.classList.toggle('on', i === s && sound)); return moved ? cells[b] : null; },
        clear() { this.bar = null; [...cells, ...cards].forEach((c) => c.classList.remove('cur')); strokes.forEach((g) => g.classList.remove('on')); },
        setRange(r, pick = null) { cells.forEach((c, i) => { c.classList.toggle('sel', !!r && i >= r[0] && i <= r[1]); c.classList.toggle('picked', pick === i); }); },
      };
      const tempos = store.settings.songTempo || {};
      const player = new Player(app.dock, { song: strumSong(j.chart, j.pattern, book.chords), view, id: 'pr:' + j.id, tempo: tempos[j.id] || j.tempo, scroller: el, fuzz: j.fuzz, onTempo: (bpm) => store.set({ songTempo: { ...store.settings.songTempo, [j.id]: bpm } }, true) });
      return { player, destroy: () => player.destroy() };
    },
  };
}
