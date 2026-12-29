import { store } from '../store.js';
import { SLOTS, MAX_BARS, MAX_FRET, BEATS, COUNTS, emptyBar, cleanRiff, asPiece, claw, surprise } from '../myriffs.js';
import { exerciseSong, midiOf } from '../music.js';
import { tapNotes, guitar } from '../audio.js';
import { TabView, esc } from '../draw.js';
import { Player, PLAY_ICON } from '../player.js';
import { titleBand, heading, riffNav } from '../ui.js';

const STRINGS = ['E', 'B', 'G', 'D', 'A', 'E'];
const nice = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export function myRiffsScreen() {
  const all = Object.entries(store.riffs).sort(([, a], [, b]) => b.changed - a.changed);
  return { title: 'My Riffs', html: titleBand('My Riffs', 'Written by you. No rules') + `<div class="page">${riffNav('my-riffs')}
    <div class="w-go new-riff"><button class="btn main" data-n="new">New riff</button><button class="btn" data-n="idea">Start me off</button></div>
    ${all.length ? `<ul class="exlist gap">${all.map(([id, r]) => `<li class="exrow"><a href="#/my-riff/${id}"><span class="play-dot">${PLAY_ICON}</span><span class="ex-t"><b>${esc(r.name || 'No name yet')}</b><small>${r.bars.length} ${r.bars.length === 1 ? 'bar' : 'bars'}, ${r.bpm} bpm, ${nice(r.changed)}</small></span></a></li>`).join('')}</ul>` : '<div class="empty"><h2>Nothing here yet</h2><p><b>New riff</b> gives you a blank bar. <b>Start me off</b> makes one up, so you can wreck it and make it yours.</p></div>'}
    ${heading('Riff tricks')}<ul class="dots"><li>Three notes are plenty. Lots of great riffs use fewer.</li><li>Repeat it, then change only the end.</li><li>Leave a gap. Notes ring until the next one, so put an <b>x</b> where you want them to stop dead.</li><li>Hum something first, then hunt for it on the thick strings.</li></ul></div>`,
  mount(el, app) {
    el.querySelector('.new-riff').onclick = (e) => {
      const what = e.target.closest('[data-n]')?.dataset.n; if (!what) return;
      const now = Date.now(), id = now.toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0'), n = Object.keys(store.riffs).length + 1;
      store.setRiff(id, cleanRiff({ name: `Riff ${n}`, bpm: 100, beat: 'punk', bars: [emptyBar()], made: now, changed: now, ...(what === 'idea' ? surprise() : {}) })); app.go('my-riff/' + id);
    };
  } };
}

export function myRiffScreen(id) {
  const r = store.riffs[id]; if (!r) return null;
  const frets = [...Array(MAX_FRET + 1).keys()];
  return { title: r.name || 'My riff', tag: 'My Riffs',
    html: `<div class="page write" data-mode="edit"><label class="notebox riff-name">Name<input type="text" maxlength="40" value="${esc(r.name)}" autocomplete="off" placeholder="Every riff needs a dumb name"></label>
      <div class="wr-top"><div class="segment" role="group" aria-label="View"><button data-w="edit" aria-pressed="true">Write</button><button data-w="tab" aria-pressed="false">See it as tab</button></div>
        <label class="sortby">Drums <select aria-label="Drum beat">${BEATS.map(([k, t]) => `<option value="${k}" ${k === r.beat ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <p class="soft wr-how">Pick a fret below, then tap a string where you want it. Tap it again to take it off. The bottom line is the thickest string.</p>
      <div class="wr-bars"></div><div class="tabwrap" hidden></div>
      <div class="w-go wr-add"><button class="btn" data-w="add">Add a bar</button><button class="btn" data-w="undo" disabled>Undo</button><button class="btn" data-w="delete">Delete riff</button></div>
      <div class="pad" role="group" aria-label="Frets"><div class="pad-f">${frets.map((f) => `<button data-f="${f}" aria-pressed="${f === 0}" aria-label="Fret ${f}${f ? '' : ', open string'}">${f}</button>`).join('')}<button data-f="x" aria-pressed="false" aria-label="Scratch">x</button></div>
        <div class="pad-t"><button data-t="claw" aria-pressed="false">Power chord</button><button data-t="mute" aria-pressed="false">Palm mute</button></div></div></div>`,
    mount(el, app) {
      const $ = (s) => el.querySelector(s), page = $('.write'), barsEl = $('.wr-bars'), pad = $('.pad'), wrap = $('.tabwrap');
      let fret = 0, chord = false, mute = false, tab = null; const past = [], song = exerciseSong(asPiece(r));
      const save = () => { r.changed = Date.now(); store.setRiff(id, r, true); };
      // The song changes in place, so an edit made while it loops is heard the next time around.
      const remake = () => { const s = exerciseSong(asPiece(r)); song.bars.splice(0, song.bars.length, ...s.bars); song.drums = r.beat; };
      const cell = (b, i, s) => { const p = r.bars[b].n[i].find((x) => x[0] === s), m = p && r.bars[b].m.includes(i); return { html: p ? `<b>${p[1]}</b>` : '', cls: `wc${p ? ' has' : ''}${m ? ' pm' : ''}`, say: `Bar ${b + 1}, count ${COUNTS[i] === '+' ? COUNTS[i - 1] + ' and' : COUNTS[i]}, string ${s}${p ? `: ${p[1] === 'x' ? 'scratch' : 'fret ' + p[1]}${m ? ', muted' : ''}` : ': empty'}` }; };
      const draw = () => {
        const n = r.bars.length;
        barsEl.innerHTML = r.bars.map((bar, b) => `<section class="wb" data-b="${b}" aria-label="Bar ${b + 1}"><div class="wb-h"><b>Bar ${b + 1}</b><button data-w="copy" ${n >= MAX_BARS ? 'disabled' : ''}>Copy</button>${n > 1 ? '<button data-w="drop">Remove</button>' : ''}</div>
          <div class="wg">${STRINGS.map((name, k) => `<span class="ws" aria-hidden="true">${name}</span>${bar.n.map((_, i) => { const c = cell(b, i, k + 1); return `<button class="${c.cls}" data-i="${i}" data-s="${k + 1}" aria-label="${c.say}">${c.html}</button>`; }).join('')}`).join('')}<span></span>${COUNTS.map((c, i) => `<span class="wn${i % 2 ? '' : ' main'}" data-i="${i}" aria-hidden="true">${c}</span>`).join('')}</div></section>`).join('');
        $('[data-w="add"]').disabled = n >= MAX_BARS; $('[data-w="undo"]').disabled = !past.length;
      };
      const paintSlot = (b, i) => { barsEl.querySelectorAll(`[data-b="${b}"] .wc[data-i="${i}"]`).forEach((x) => { const c = cell(b, i, +x.dataset.s); x.className = c.cls; x.innerHTML = c.html; x.setAttribute('aria-label', c.say); }); $('[data-w="undo"]').disabled = !past.length; };
      const change = (work) => { past.push(JSON.stringify(r.bars)); if (past.length > 60) past.shift(); work(); remake(); save(); };
      const stamp = (b, i, s) => {
        const bar = r.bars[b], want = chord && fret !== 'x' ? claw(s, fret) : chord && s > 1 ? [[s, 'x'], [s - 1, 'x']] : [[s, fret]], has = (p) => bar.n[i].some((x) => x[0] === p[0] && x[1] === p[1]);
        const off = want.every(has) && bar.m.includes(i) === mute;
        change(() => {
          bar.n[i] = bar.n[i].filter((x) => !want.some((p) => p[0] === x[0])); if (!off) bar.n[i].push(...want);
          bar.m = bar.m.filter((x) => x !== i); if (mute && bar.n[i].length) bar.m.push(i);
        });
        paintSlot(b, i);
        if (!off && !player.clock.playing) { const real = want.filter((p) => p[1] !== 'x'); if (real.length) tapNotes([real.map(([string, f]) => ({ string, fret: f, midi: midiOf(string, f), mute }))], { spread: 0.008 }); else guitar.wake().then(() => guitar.slap('tap', guitar.ctx.currentTime + 0.03, 0.55)); }
      };
      const halt = () => { if (player.clock.playing) player.stop(); player.setRange(null); };
      let at = null; const lit = () => barsEl.querySelectorAll('.now').forEach((x) => x.classList.remove('now'));
      const view = {
        mark(b, i, sound) {
          if (tab) { const line = tab.mark(b, i, sound); return line; }
          if (sound || i === 0) { lit(); barsEl.querySelectorAll(`[data-b="${b}"] [data-i="${i}"]`).forEach((x) => x.classList.add('now')); }
          if (at !== b) { at = b; const box = barsEl.querySelector(`[data-b="${b}"]`); if (box) { const q = box.getBoundingClientRect(), top = el.getBoundingClientRect().top, floor = pad.getBoundingClientRect().top; if (q.top < top + 4 || q.bottom > floor - 4) el.scrollBy({ top: q.top - top - 10, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }
          return null;
        },
        clear() { at = null; lit(); tab?.clear(); },
        setRange(x, first = null) { barsEl.querySelectorAll('.wb').forEach((s, i) => s.classList.toggle('sel', (!!x && i >= x[0] && i <= x[1]) || first === i)); tab?.setRange(x, first); },
      };
      const player = new Player(app.dock, { song, view, id: 'my:' + id, tempo: r.bpm, scroller: el, onTempo: (bpm) => { r.bpm = bpm; save(); } });
      const show = (mode) => {
        halt(); page.dataset.mode = mode; el.querySelectorAll('.segment [data-w]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.w === mode)); wrap.hidden = mode !== 'tab'; tab?.destroy(); tab = null; wrap.innerHTML = '';
        if (mode === 'tab') tab = new TabView(wrap, asPiece(r), { big: store.settings.big, linkFor: () => '#' });
      };
      $('.riff-name input').oninput = (e) => { r.name = e.target.value.slice(0, 40); save(); };
      $('select').onchange = (e) => { r.beat = e.target.value; remake(); save(); };
      page.onclick = (e) => {
        const f = e.target.closest('[data-f]'), t = e.target.closest('[data-t]'), c = e.target.closest('.wc'), w = e.target.closest('[data-w]')?.dataset.w, box = e.target.closest('.wb'), b = box && +box.dataset.b;
        if (f) { fret = f.dataset.f === 'x' ? 'x' : +f.dataset.f; pad.querySelectorAll('[data-f]').forEach((x) => x.setAttribute('aria-pressed', x === f)); }
        if (t) { if (t.dataset.t === 'claw') chord = !chord; else mute = !mute; t.setAttribute('aria-pressed', t.dataset.t === 'claw' ? chord : mute); }
        if (c) { stamp(b, +c.dataset.i, +c.dataset.s); return; }
        if (box && player.picking !== null && !w) { player.tapBar(b); return; }
        if (w === 'edit' || w === 'tab') show(w);
        if (w === 'add' || w === 'copy') { halt(); change(() => r.bars.splice(w === 'copy' ? b + 1 : r.bars.length, 0, w === 'copy' ? structuredClone(r.bars[b]) : emptyBar())); draw(); }
        if (w === 'drop') { halt(); change(() => r.bars.splice(b, 1)); draw(); }
        if (w === 'undo' && past.length) { halt(); r.bars = JSON.parse(past.pop()); remake(); save(); draw(); }
        if (w === 'delete') { halt(); const keep = r; store.setRiff(id, null); app.go('my-riffs', { replace: true }); app.toast('Riff deleted', 'Undo', () => { store.setRiff(id, keep); app.go('my-riff/' + id); }, 12000); }
      };
      draw();
      return { player, destroy: () => { tab?.destroy(); player.destroy(); } };
    } };
}
