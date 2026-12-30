// Small building blocks shared by the screens.
import { chordBox, statusIcon, esc } from './draw.js';
import { pretty, fretKey } from './music.js';
import { store } from './store.js';
import { pieceById, jamById } from './riffs.js';
import { statusOf, STATUS_NAMES, STATUSES, isDue, dayKey } from './review.js';
import { PLAY_ICON } from './player.js';

export const route = (kind, name, query = '') => `${kind}/${encodeURIComponent(name)}${query}`;
export const href = (r) => '#/' + r;
// Links to reference pages open in the slide-over panel unless you are already in Reference.
export const refLink = (r, html, cls = '') => `<a href="${href(r)}" data-ref="1" class="${cls}">${html}</a>`;
export const chordLink = (name, cls = 'chord') => refLink(route('chord', name), esc(pretty(name)), cls);

// Ids: li: for drills and riffs, so: for songs, pr: for jams.
export function itemInfo(id) {
  const kind = id.slice(0, 2), key = id.slice(3), at = (x, r) => (x ? { title: x.title, link: `<a href="#/${r}/${key}">${esc(x.title)}</a>` } : null);
  if (kind === 'li') return at(pieceById(key), 'riff');
  if (kind === 'pr') return at(jamById(key), 'jam');
  if (kind === 'my') { const r = store.riffs[key]; return at(r && { title: r.name || 'Untitled' }, 'my-riff'); }
  if (kind === 'so') return at(store.songs[key], 'song');
  return null;
}
export const chipInner = (id) => { const st = statusOf(store.items[id]); return statusIcon(st); };
export const chip = (id) => `<button class="chip" data-act="cycle" data-st="${esc(id)}" aria-label="${chipLabel(id)}">${chipInner(id)}</button>`;
export const chipLabel = (id) => { const i = itemInfo(id); return esc(`${i ? i.title : id}: ${STATUS_NAMES[statusOf(store.items[id])]}. Tap to change.`); };
export const segInner = (id) => STATUSES.map((s) => `<button data-act="status" data-id="${esc(id)}" data-to="${s}" aria-pressed="${statusOf(store.items[id]) === s}">${statusIcon(s)}<span>${STATUS_NAMES[s]}</span></button>`).join('');
export const segment = (id) => `<div class="segment" role="group" aria-label="Progress" data-seg="${esc(id)}">${segInner(id)}</div>`;
export const answers = (id) => `<div class="answers"><button data-act="review" data-id="${esc(id)}" data-how="easy">Easy</button><button data-act="review" data-id="${esc(id)}" data-how="ok">OK</button><button data-act="review" data-id="${esc(id)}" data-how="rusty">Rusty</button></div>`;
export const reviewInner = (id) => (isDue(store.items[id], dayKey()) ? `<div class="panelbox due"><p><b>Still got it?</b> Play it once, then say how it went.</p>${answers(id)}</div>` : '');
export const reviewBox = (id) => `<div data-review="${esc(id)}">${reviewInner(id)}</div>`;

export const riffNav = (here) => `<nav class="subnav" aria-label="Practice">${[['riffs', 'Drills and Riffs'], ['jams', 'Jams']].map(([r, t]) => `<a href="#/${r}" data-tab="1" class="${r === here ? 'here' : ''}">${t}</a>`).join('')}</nav>`;
export const heading = (title, note = '') => `<h2 class="rule"><span>${esc(title)}</span>${note ? `<small>${esc(note)}</small>` : ''}</h2>`;
export const titleBand = (title, sub, tag, extra = '') => `<div class="band"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${tag ? `<span class="tag">${tag}</span>` : ''}${extra}</div>`;

export function chordCard(name, shape, { caption = '', small = false } = {}) {
  const cap = caption || (shape.moved ? '' : shape.note) || '';
  return `<div class="chordcard${small ? ' small' : ''}">${refLink(route('chord', name), esc(pretty(name)), 'cc-name')}
    <button class="cc-box" data-act="strum" data-frets="${fretKey(shape.frets)}" aria-label="Hear ${esc(pretty(name))}">${chordBox(name, shape)}</button>
    ${cap ? `<span class="cc-cap">${esc(cap)}</span>` : ''}</div>`;
}
export const pieceRow = (p) => `<li class="exrow"><a href="#/riff/${p.id}"><span class="play-dot">${PLAY_ICON}</span><span class="ex-t"><b>${esc(p.title)}</b><small>${p.kind === 'drill' ? 'Finger drill' : 'Riff'}, ${p.tempoMin} to ${p.tempoMax} bpm</small></span></a>${chip('li:' + p.id)}</li>`;
export const jamRow = (j) => `<li class="exrow jam"><a href="#/jam/${j.id}"><span class="play-dot">${PLAY_ICON}</span><span class="ex-t"><b>${esc(j.title)}</b><small>Jam: ${[...new Set(j.chart)].map(pretty).join(', ')}</small></span></a></li>`;
