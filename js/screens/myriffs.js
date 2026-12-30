import { store } from '../store.js';
import { TICKS, HALF, LAST, MAX_FRET, LAYERS, NAMES, ROWS, DRUMS, BEATS, COUNTS, midiFor, beatHits, emptyBar, cleanRiff, volumes, songBar, layeredSong, tabPiece, claw, surprise, unpackSong, linkFor, dataIn } from '../myriffs.js';
import { tapNotes, guitar } from '../audio.js';
import { TabView, esc } from '../draw.js';
import { Player, PLAY_ICON } from '../player.js';
import { titleBand, heading } from '../ui.js';

const SPEAKER = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path class="waves" d="M16.500 8.500a5 5 0 0 1 0 7M19 5.500a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2"/><path class="cross" d="M16.500 9l6 6m0-6l-6 6" stroke="currentColor" stroke-width="2"/></svg>';
const nice = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const barsText = (r) => `${r.bars.length} ${r.bars.length === 1 ? 'bar' : 'bars'}`;
export const newest = () => Object.entries(store.riffs).sort(([, a], [, b]) => b.changed - a.changed);
export const mineRow = ([id, r]) => `<li class="exrow"><a href="#/my-riff/${id}"><span class="play-dot">${PLAY_ICON}</span><span class="ex-t"><b>${esc(r.name || 'Untitled')}</b><small>${barsText(r)}, ${r.bpm} bpm, ${nice(r.changed)}</small></span></a></li>`;
export const newButtons = '<div class="w-go new-riff"><button class="btn main" data-act="new-song">New song</button><button class="btn" data-act="new-idea">Random idea</button></div>';
// Saves a song under a fresh id and opens it.
export function keepSong(app, song, replace = false) {
  const now = Date.now(), id = now.toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
  store.setRiff(id, cleanRiff({ ...song, made: now, changed: now })); app.go('my-riff/' + id, { replace });
}
export const newSong = (app, idea) => { let n = 1; const used = new Set(Object.values(store.riffs).map((r) => r.name)); while (used.has(`Song ${n}`)) n++; keepSong(app, { v: 2, name: `Song ${n}`, bpm: 100, bars: [emptyBar(beatHits('rock'))], ...(idea ? surprise() : {}) }); };

export function myRiffsScreen() {
  const all = newest();
  return { title: 'Write', html: titleBand('My Music', 'Songs and riffs you have written') + `<div class="page">${newButtons}
    ${all.length ? `<ul class="exlist gap">${all.map(mineRow).join('')}</ul>` : '<div class="empty"><h2>Nothing here yet</h2><p><b>New song</b> starts with one bar and a drum beat. <b>Random idea</b> makes up four bars for you to change.</p></div>'}
    ${heading('Add a shared song')}<p class="soft">Did someone send you a link? Copy it, then paste it here.</p><div class="paste"><label class="notebox"><span class="vh">Shared link</span><input type="url" inputmode="url" autocomplete="off" placeholder="Paste the link"></label><button class="btn" data-get>Open it</button></div>
    ${heading('Ideas')}<ul class="dots"><li>Three notes are plenty. Lots of great riffs use fewer.</li><li>Repeat it, then change only the end.</li><li>Leave a gap. Notes ring until the next one, so put an <b>x</b> where you want them to stop dead.</li><li>Hum something first, then hunt for it on the thick strings.</li></ul></div>`,
  mount(el, app) {
    const box = el.querySelector('.paste input'), open = () => { const d = dataIn(box.value); if (d) app.go('get/' + d); else app.toast(box.value.trim() ? 'That is not a link to a shared song.' : 'Paste a link first.'); };
    el.querySelector('[data-get]').onclick = open; box.onkeydown = (e) => { if (e.key === 'Enter') open(); };
  } };
}

// A song someone sent. Nothing is saved until you say so.
export function getScreen(data) {
  const installed = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  return { title: 'Shared song', tag: 'Shared song', html: '<div class="page got"><p>Opening the song</p></div>', mount(el, app) {
    const page = el.querySelector('.got'); let gone = false, player = null;
    unpackSong(data || '').then((r) => {
      if (gone) return;
      if (!r) { page.innerHTML = '<h1>This link is not complete</h1><p class="gap">Part of it may have been cut off on the way. Ask for it to be sent again.</p><p class="gap"><a class="btn" href="#/my-riffs">My Music</a></p>'; return; }
      const used = LAYERS.filter((k) => r.bars.some((b) => b[k].length)), first = used.find((k) => k !== 'drums');
      page.innerHTML = `<h1>${esc(r.name || 'Untitled')}</h1><p class="ex-meta"><b>${barsText(r)}</b><b>${r.bpm} bpm</b><span>${used.map((k) => NAMES[k]).join(', ')}</span></p>
        <div class="w-go"><button class="btn main" data-keep>Save to My Music</button></div>${installed ? '' : '<p class="soft gap">Do you have the app on your Home Screen? Copy this page\'s link, open the app, tap Write and paste it there, so the song is saved in the app and not in this browser.</p>'}
        ${first ? `${heading(NAMES[first])}<div class="tabwrap"></div>` : ''}`;
      const piece = first && tabPiece(r, first), tab = first ? new TabView(page.querySelector('.tabwrap'), piece, { big: store.settings.big, linkFor: () => '#' }) : null;
      player = new Player(app.dock, { song: layeredSong(r), view: tab ? tabMarks(tab, piece) : { mark() {}, clear() {}, setRange() {} }, id: 'my:shared', tempo: r.bpm, scroller: el, onTempo() {}, log: false, layers: true });
      guitar.setVolumes(volumes(r)); for (const k of ['play', 'lead', 'bass']) guitar.setFuzz(r.fuzz[k], false, k); document.body.classList.add('docked');
      page.querySelector('[data-keep]').onclick = () => { keepSong(app, r, true); app.toast('Saved to My Music'); };
    });
    return { get player() { return player; }, destroy() { gone = true; player?.destroy(); } };
  } };
}
// The clock ticks 32 times a bar. This turns a tick into the note to light up in the tab.
function tabMarks(tab, piece) {
  let bar = null, upto = -1;
  return {
    lineOf: (b) => tab.lineOf(b),
    mark(b, i) { if (b !== bar || i * 6 < upto) { bar = b; upto = -1; } const to = i * 6 + 5, hit = piece.bars[b]?.hits.filter(([at]) => at > upto && at <= to).pop(); upto = to; return tab.mark(b, hit ? hit[1] : 0, !!hit); },
    clear() { bar = null; upto = -1; tab.clear(); }, setRange: (...a) => tab.setRange(...a), destroy: () => tab.destroy(),
  };
}

// Where a moment in the bar sits across its box, in percent.
const LEFT = 5.5, WIDE = 91, across = (at) => LEFT + (at / TICKS) * WIDE, ROW = 44;
const near = (a, b) => Math.abs(a - b) < 6;
export function myRiffScreen(id) {
  const r = store.riffs[id]; if (!r) return null;
  const frets = [...Array(MAX_FRET + 1).keys()];
  return { title: r.name || 'Untitled', tag: 'My Music',
    html: `<div class="page write" data-mode="edit"><div class="wr-name"><label class="notebox riff-name">Name<input type="text" maxlength="40" value="${esc(r.name)}" autocomplete="off" placeholder="Untitled"></label><button class="btn" data-w="share">Share</button></div>
      <div class="mixer" role="group" aria-label="Volume of each layer">${LAYERS.map((k) => `<div class="mx" data-k="${k}"><div class="mx-h"><button data-w="on" aria-label="${NAMES[k]} on">${SPEAKER}${NAMES[k]}</button>${k === 'drums' ? '' : `<button data-w="fuzz" aria-label="${NAMES[k]} fuzz">Fuzz</button>`}</div><input type="range" min="0" max="100" step="1" value="${r.vol[k]}" aria-label="${NAMES[k]} volume"></div>`).join('')}</div>
      <div class="wr-top"><div class="segment" role="group" aria-label="View"><button data-w="edit" aria-pressed="true">Write</button><button data-w="tab" aria-pressed="false">See it as tab</button></div></div>
      <p class="soft wr-how"></p>
      <div class="wr-bars"></div><div class="tabwrap" hidden></div>
      <div class="w-go wr-add"><button class="btn" data-w="add">Add a bar</button><button class="btn" data-w="undo" disabled>Undo</button><button class="btn" data-w="delete">Delete song</button></div>
      <div class="pad"><div class="pad-l" role="group" aria-label="Layer">${LAYERS.map((k) => `<button data-l="${k}">${NAMES[k]}</button>`).join('')}</div>
        <div class="pad-f" role="group" aria-label="Frets">${frets.map((f) => `<button data-f="${f}" aria-label="Fret ${f}${f ? '' : ', open string'}">${f}</button>`).join('')}<button data-f="x" aria-label="Scratch">x</button></div>
        <div class="pad-b" role="group" aria-label="Fill with a beat">${BEATS.map(([k, t]) => `<button data-beat="${k}">${t}</button>`).join('')}<button data-beat="">Clear</button></div>
        <div class="pad-t"><button data-t="lock">Lock to beat</button><button data-t="slide">Slide</button><button data-t="claw">Power chord</button><button data-t="mute">Palm mute</button></div></div></div>`,
    mount(el, app) {
      const $ = (s) => el.querySelector(s), $$ = (s) => [...el.querySelectorAll(s)], page = $('.write'), barsEl = $('.wr-bars'), pad = $('.pad'), wrap = $('.tabwrap');
      let layer = 'play', fret = 0, chord = false, mute = false, slide = !!store.settings.slide, mode = 'edit', tab = null, drag = null; const past = [], song = layeredSong(r);
      const save = () => { r.changed = Date.now(); store.setRiff(id, r, true); };
      // The song changes in place, so an edit made while it loops is heard the next time around.
      const remake = () => song.bars.splice(0, song.bars.length, ...r.bars.map(songBar));
      const change = (work, b = null) => { past.push(JSON.stringify(r.bars)); if (past.length > 60) past.shift(); work(); if (b === null) remake(); else song.bars[b] = songBar(r.bars[b]); save(); $('[data-w="undo"]').disabled = false; };
      const when = (at) => { const beat = Math.floor(at / 48) + 1, rest = at % 48; return `beat ${beat}${rest === 0 ? '' : rest === HALF ? ' and a half' : ` and ${Math.round((rest / 48) * 100)} percent`}`; };
      const noteHtml = (n) => { const drum = layer === 'drums', what = drum ? ROWS.drums[n[1] - 1] : `string ${n[1]}, ${n[2] === 'x' ? 'scratch' : 'fret ' + n[2]}${n[3] ? ', muted' : ''}`; return `<button class="nt${drum ? ' dr' : ''}${n[3] ? ' pm' : ''}" data-at="${n[0]}" data-s="${n[1]}" style="left:${across(n[0])}%;top:${(n[1] - 1) * ROW}px" aria-label="${what}, ${when(n[0])}"><b>${drum ? '' : n[2]}</b></button>`; };
      const trackHtml = (b) => `<i class="grid"></i>${r.bars[b][layer].map(noteHtml).join('')}`;
      const draw = () => {
        const rows = ROWS[layer], n = r.bars.length, counts = COUNTS.map((c, i) => `<span class="${i % 2 ? '' : 'main'}" style="left:${across(i * HALF)}%">${c}</span>`).join('');
        barsEl.dataset.layer = layer;
        barsEl.innerHTML = r.bars.map((_, b) => `<section class="wb" data-b="${b}" aria-label="Bar ${b + 1}"><div class="wb-h"><b>Bar ${b + 1}</b><button data-w="copy">Copy</button>${n > 1 ? '<button data-w="drop">Remove</button>' : ''}</div>
          <div class="wg"><div class="ws" aria-hidden="true">${rows.map((x) => `<span>${x}</span>`).join('')}</div><div class="track" style="height:${rows.length * ROW}px">${trackHtml(b)}</div><div class="wn" aria-hidden="true">${counts}</div></div></section>`).join('');
        $('[data-w="undo"]').disabled = !past.length; view.setRange(player?.range || null);
      };
      const redrawBar = (b) => { const t = barsEl.querySelector(`[data-b="${b}"] .track`), ph = t.querySelector('.ph'); t.innerHTML = trackHtml(b); if (ph) t.append(ph); };
      // Everything that shows which layer, fret and tools are chosen.
      const paint = () => {
        const drums = layer === 'drums', press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', on(b)));
        page.dataset.mode = mode; page.dataset.layer = layer; page.dataset.move = slide ? 'slide' : 'lock';
        press($$('[data-l]'), (b) => b.dataset.l === layer); press($$('[data-f]'), (b) => b.dataset.f === String(fret)); press($$('[data-t]'), (b) => ({ lock: !slide, slide, claw: chord, mute }[b.dataset.t]));
        press($$('.segment [data-w]'), (b) => b.dataset.w === mode); press($$('.mx [data-w="on"]'), (b) => !r.off[b.closest('.mx').dataset.k]); press($$('.mx [data-w="fuzz"]'), (b) => r.fuzz[b.closest('.mx').dataset.k]);
        $$('.mx').forEach((m) => { const i = m.querySelector('input'); i.style.setProperty('--at', i.value + '%'); m.classList.toggle('off', r.off[m.dataset.k]); });
        $('[data-l="drums"]').disabled = mode === 'tab'; $('.segment [data-w="tab"]').disabled = drums; wrap.hidden = mode !== 'tab';
        $('.wr-how').textContent = `${drums ? 'Tap a line to add a hit, and tap a hit to take it off. The beats below fill every bar, or only the bars you picked.' : 'Pick a fret below, then tap a string where you want it. Tap it again to take it off. The bottom line is the thickest string.'} ${slide ? 'Slide is on: put notes anywhere, and drag them left or right.' : 'Notes lock to the beat, also when you drag them.'}`;
      };
      const sound = () => { guitar.setVolumes(volumes(r)); for (const k of ['play', 'lead', 'bass']) guitar.setFuzz(r.fuzz[k], false, k); guitar.tapTo(layer === 'drums' ? 'play' : layer); };
      const halt = () => { if (player.clock.playing) player.stop(); if (player.range || player.picking !== null) player.setRange(null); };
      const hear = (notes) => {
        if (player.clock.playing) return;
        if (layer === 'drums') { guitar.wake().then(() => guitar.hit(DRUMS[notes[0][0] - 1], guitar.ctx.currentTime + 0.03, 0.8, 'tap')); return; }
        const real = notes.filter((n) => n[1] !== 'x');
        if (real.length) tapNotes([real.map(([string, f]) => ({ string, fret: f, midi: midiFor(layer, string, f), mute }))], { spread: 0.008 }); else guitar.wake().then(() => guitar.slap('tap', guitar.ctx.currentTime + 0.03, 0.55));
      };
      const tidy = (at) => (slide ? Math.max(0, Math.min(LAST, Math.round(at / 3) * 3)) : Math.max(0, Math.min(TICKS - HALF, Math.round(at / HALF) * HALF)));
      // Puts a note down, or takes it off when the same one is already there.
      const stamp = (b, at, s) => {
        const bar = r.bars[b], want = layer === 'drums' ? [[s]] : chord && layer !== 'bass' ? claw(s, fret) : [[s, fret]], m = mute ? 1 : 0, at0 = bar[layer].find((n) => n[1] === s && near(n[0], at))?.[0] ?? at;
        const same = (n, w) => n[1] === w[0] && near(n[0], at0), off = want.every((w) => bar[layer].some((n) => same(n, w) && (layer === 'drums' || (n[2] === w[1] && n[3] === m))));
        change(() => { bar[layer] = bar[layer].filter((n) => !want.some((w) => same(n, w))); if (!off) bar[layer].push(...want.map((w) => (layer === 'drums' ? [at0, w[0]] : [at0, w[0], w[1], m]))); bar[layer].sort((x, y) => x[0] - y[0] || x[1] - y[1]); }, b);
        redrawBar(b); if (!off) hear(want);
      };
      // Moves a note, along with the rest of its chord. A drum hit moves alone.
      const group = (b, at, s) => r.bars[b][layer].filter((n) => n[0] === at && (layer !== 'drums' || n[1] === s));
      const move = (b, from, s, to) => {
        if (to === from) { redrawBar(b); return; }
        change(() => { const bar = r.bars[b], go = group(b, from, s), rest = bar[layer].filter((n) => !go.includes(n) && !go.some((g) => g[1] === n[1] && near(n[0], to))); bar[layer] = [...rest, ...go.map((n) => [to, ...n.slice(1)])].sort((x, y) => x[0] - y[0] || x[1] - y[1]); }, b);
        redrawBar(b);
      };
      const place = (track, x) => { const q = track.getBoundingClientRect(); return (((x - q.left) / q.width) * 100 - LEFT) / WIDE * TICKS; };
      barsEl.onpointerdown = (e) => {
        const track = e.target.closest('.track'); if (!track || e.button || drag) return;
        const nt = e.target.closest('.nt'), b = +track.closest('.wb').dataset.b, q = track.getBoundingClientRect();
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, b, track, nt, at: nt ? +nt.dataset.at : place(track, e.clientX), s: nt ? +nt.dataset.s : Math.max(1, Math.min(ROWS[layer].length, Math.floor((e.clientY - q.top) / ROW) + 1)), far: false };
        if (nt) { drag.off = drag.at - place(track, e.clientX); drag.els = [...track.querySelectorAll(layer === 'drums' ? `.nt[data-at="${drag.at}"][data-s="${drag.s}"]` : `.nt[data-at="${drag.at}"]`)]; }
        try { barsEl.setPointerCapture(e.pointerId); } catch { /* the finger is already up */ }
      };
      barsEl.onpointermove = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) drag.far = true;
        if (drag.far && drag.nt) { drag.to = tidy(place(drag.track, e.clientX) + drag.off); drag.els.forEach((n) => { n.classList.add('held'); n.style.left = across(drag.to) + '%'; }); }
      };
      barsEl.onpointerup = (e) => {
        if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
        if (d.far) { if (d.to !== undefined) move(d.b, d.at, d.s, d.to); return; }
        if (player.picking !== null) { player.tapBar(d.b); return; }
        stamp(d.b, d.nt ? d.at : tidy(d.at), d.s);
      };
      barsEl.onpointercancel = () => { if (drag?.els) redrawBar(drag.b); drag = null; };
      barsEl.onkeydown = (e) => {
        const nt = e.target.closest('.nt'), step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!nt || !step) return; e.preventDefault();
        const b = +nt.closest('.wb').dataset.b, at = +nt.dataset.at, to = tidy(at + step * (slide ? 3 : HALF)); move(b, at, +nt.dataset.s, to); barsEl.querySelector(`[data-b="${b}"] .nt[data-at="${to}"][data-s="${nt.dataset.s}"]`)?.focus();
      };
      let bar = null, upto = -1; const line = document.createElement('i'); line.className = 'ph';
      const view = {
        mark(b, i) {
          if (tab) return tab.mark(b, i);
          const box = barsEl.querySelector(`[data-b="${b}"]`); if (!box) return null;
          if (bar !== b || i * 6 < upto) {
            bar = b; upto = -1; box.querySelector('.track').append(line);
            const q = box.getBoundingClientRect(), top = el.getBoundingClientRect().top, floor = pad.getBoundingClientRect().top;
            if (!drag && (q.top < top + 4 || q.bottom > floor - 4)) el.scrollBy({ top: q.top - top - 10, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
          }
          const to = i * 6 + 5, on = [...box.querySelectorAll('.nt')].filter((n) => +n.dataset.at > upto && +n.dataset.at <= to); upto = to; line.style.left = across(i * 6) + '%';
          if (on.length) { barsEl.querySelectorAll('.nt.now').forEach((n) => n.classList.remove('now')); on.forEach((n) => n.classList.add('now')); }
          return null;
        },
        clear() { bar = null; upto = -1; line.remove(); barsEl.querySelectorAll('.nt.now').forEach((n) => n.classList.remove('now')); tab?.clear(); },
        setRange(x, first = null) { barsEl.querySelectorAll('.wb').forEach((s, i) => s.classList.toggle('sel', (!!x && i >= x[0] && i <= x[1]) || first === i)); tab?.setRange(x, first); },
      };
      let player = null;
      player = new Player(app.dock, { song, view, id: 'my:' + id, tempo: r.bpm, scroller: el, layers: true, onTempo: (bpm) => { r.bpm = bpm; save(); } });
      const show = () => { tab?.destroy(); tab = null; wrap.innerHTML = ''; paint(); if (mode === 'tab') { const piece = tabPiece(r, layer); tab = tabMarks(new TabView(wrap, piece, { big: store.settings.big, linkFor: () => '#' }), piece); tab.setRange(player.range); } else draw(); sound(); };
      const share = async () => {
        const url = await linkFor(r), title = r.name || 'Untitled', long = url.length > 8000 ? ' It is a long song, so check that the whole link arrives.' : '';
        const copy = () => navigator.clipboard.writeText(url).then(() => app.toast('Link copied. Paste it into a message.' + long, null, null, 9000), () => app.toast('Your link is ready.', 'Copy it', copy, 30000));
        if (navigator.maxTouchPoints > 1 && navigator.share) navigator.share({ title, url }).then(() => { if (long) app.toast('Shared.' + long, null, null, 9000); }, (e) => { if (e.name !== 'AbortError') app.toast('Your link is ready.', 'Copy it', copy, 30000); }); else copy();
      };
      $('.riff-name input').oninput = (e) => { r.name = e.target.value.slice(0, 40); save(); };
      $('.mixer').oninput = (e) => { const k = e.target.closest('.mx').dataset.k; r.vol[k] = +e.target.value; r.off[k] = false; paint(); sound(); save(); };
      page.onclick = (e) => {
        const t = e.target.closest('button'), d = t?.dataset; if (!t) { const h = e.target.closest('.wb-h'); if (h && player.picking !== null) player.tapBar(+h.closest('.wb').dataset.b); return; }
        const box = t.closest('.wb'), b = box && +box.dataset.b, w = d.w;
        if (t.classList.contains('nt')) { if (e.detail === 0) stamp(b, +d.at, +d.s); return; }
        if (d.l && d.l !== layer) { layer = d.l; show(); }
        if (d.f) { fret = d.f === 'x' ? 'x' : +d.f; paint(); }
        if (d.t) { if (d.t === 'claw') chord = !chord; else if (d.t === 'mute') mute = !mute; else { slide = d.t === 'slide'; store.set({ slide }, true); } paint(); }
        if (d.beat !== undefined) { const [from, to] = player.range || [0, r.bars.length - 1]; change(() => { for (let i = from; i <= to; i++) r.bars[i].drums = beatHits(d.beat); }); draw(); }
        if (w === 'on' || w === 'fuzz') { const k = t.closest('.mx').dataset.k, o = w === 'on' ? r.off : r.fuzz; o[k] = !o[k]; paint(); sound(); save(); }
        if ((w === 'edit' || w === 'tab') && w !== mode) { mode = w; show(); }
        if (w === 'share') share();
        // A new bar keeps the drums going, so the beat does not drop out.
        if (w === 'add') { halt(); change(() => r.bars.push(emptyBar(r.bars[r.bars.length - 1].drums))); draw(); barsEl.lastElementChild.scrollIntoView({ block: 'center' }); }
        if (w === 'copy') { halt(); change(() => r.bars.splice(b + 1, 0, structuredClone(r.bars[b]))); draw(); }
        if (w === 'drop') { halt(); change(() => r.bars.splice(b, 1)); draw(); }
        if (w === 'undo' && past.length) { halt(); r.bars = JSON.parse(past.pop()); remake(); save(); draw(); }
        if (w === 'delete') { halt(); const keep = r; store.setRiff(id, null); app.go('my-riffs', { replace: true }); app.toast('Song deleted', 'Undo', () => { store.setRiff(id, keep); app.go('my-riff/' + id); }, 12000); }
      };
      show();
      return { player, destroy: () => { tab?.destroy(); tab = null; player.destroy(); } };
    } };
}
