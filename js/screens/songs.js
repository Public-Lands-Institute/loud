import { store } from '../store.js';
import { getFile, putFile, removeFile, storedIds, idFor, guessName, openPdf, drawPage, playableTab } from '../library.js';
import { Player } from '../player.js';
import { SONG_IDEAS, LISTEN } from '../songlist.js';
import { LEVELS } from '../riffs.js';
import { GENRES, labels } from '../genres.js';
import { dayKey, statusOf } from '../review.js';
import { esc } from '../draw.js';
import { titleBand, heading, chip, segment, reviewBox } from '../ui.js';

const SORTS = { title: 'Title', genre: 'Genre', artist: 'Artist', played: 'Last played', added: 'Newest' };
let view = { folder: null, find: '', genre: '' };
const songs = () => Object.entries(store.songs).map(([id, s]) => ({ id, ...s, ...labels(s) }));
// The genre list holds only what is in the library. A genre with more than one subgenre can be narrowed down.
function genreOptions() {
  const all = songs(), used = [...new Set(all.map((s) => s.genre))].sort((a, b) => !a - !b || a.localeCompare(b));
  const opts = [['', 'All']]; for (const g of used) {
    opts.push([g || '-', g || 'No genre yet']); const subs = g ? [...new Set(all.filter((s) => s.genre === g).map((s) => s.sub).filter(Boolean))].sort() : [];
    if (subs.length > 1) for (const s of subs) opts.push([`${g}|${s}`, `${g}: ${s}`]);
  }
  if (!opts.some(([v]) => v === view.genre)) view.genre = '';
  return opts.map(([v, t]) => `<option value="${esc(v)}" ${v === view.genre ? 'selected' : ''}>${esc(t)}</option>`).join('');
}
const inGenre = (s) => { const [g, sub] = view.genre.split('|'); return !g || (g === '-' ? !s.genre : s.genre === g && (!sub || s.sub === sub)); };
const folders = () => [...new Set(songs().map((s) => s.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b));
const link = (id) => `#/song/${id}`;

function list(have) {
  const sort = store.settings.songSort || 'title', q = view.find.trim().toLowerCase();
  const by = { genre: (a, b) => a.sub.localeCompare(b.sub) || a.title.localeCompare(b.title), title: (a, b) => a.title.localeCompare(b.title), artist: (a, b) => (a.artist || '~').localeCompare(b.artist || '~') || a.title.localeCompare(b.title), played: (a, b) => (b.played || 0) - (a.played || 0) || a.title.localeCompare(b.title), added: (a, b) => b.added - a.added }[sort];
  if (view.folder && !folders().includes(view.folder)) view.folder = null;
  const show = songs().filter((s) => (!view.folder || s.folder === view.folder) && inGenre(s) && (!q || `${s.title} ${s.artist} ${s.folder} ${s.genre} ${s.sub}`.toLowerCase().includes(q))).sort(by);
  if (!songs().length) return `<div class="empty"><h2>No songs yet</h2><p>Got a tab as a PDF? Tap <b>Add PDFs</b>. Need ideas? Tap <b>Songs to learn</b>.</p></div>`;
  if (!show.length) return '<p class="gap">Nothing matches that.</p>';
  const row = (s) => `<li class="exrow song"><a href="${link(s.id)}"><span class="ex-t"><b>${esc(s.title)}</b><small>${[s.artist, s.book ? `Songbook, ${s.pages} pages` : `${s.pages} ${s.pages === 1 ? 'page' : 'pages'}`].filter(Boolean).map(esc).join(', ')}${s.genre ? `<br>${esc(s.genre)}${s.sub ? `: ${esc(s.sub)}` : ''}` : ''}${have && !have.has(s.id) ? '. <b class="warn">Add the PDF again to open it</b>' : ''}</small></span></a><a class="more" href="#/song-details/${s.id}" aria-label="Details for ${esc(s.title)}"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><g fill="currentColor"><circle cx="5" cy="12" r="2.200"/><circle cx="12" cy="12" r="2.200"/><circle cx="19" cy="12" r="2.200"/></g></svg></a>${chip('so:' + s.id)}</li>`;
  if (sort === 'genre') return [...new Set(show.map((s) => s.genre))].sort((a, b) => !a - !b || a.localeCompare(b)).map((g) => `${heading(g || 'No genre yet')}<ul class="exlist">${show.filter((s) => s.genre === g).map(row).join('')}</ul>`).join('');
  if (view.folder || q || !folders().length) return `<ul class="exlist gap">${show.map(row).join('')}</ul>`;
  return [...folders(), ''].map((f) => [f, show.filter((s) => (s.folder || '') === f)]).filter(([, l]) => l.length).map(([f, l]) => `${heading(f || 'Not in a folder')}<ul class="exlist">${l.map(row).join('')}</ul>`).join('');
}
const chips = () => (folders().length ? `<button data-folder="" class="${view.folder ? '' : 'here'}">All</button>${folders().map((f) => `<button data-folder="${esc(f)}" class="${view.folder === f ? 'here' : ''}">${esc(f)}</button>`).join('')}` : '');

export function songsScreen() {
  const sort = store.settings.songSort || 'title';
  return {
    title: 'Songs', html: titleBand('Songs', 'Your own tabs, kept only on this device') + `<div class="page">
      <div class="lib-top"><button class="btn main" data-l="add">Add PDFs</button><input type="file" accept="application/pdf,.pdf" multiple hidden>
        <a class="btn" href="#/song-ideas">Songs to learn</a><label class="search"><span class="vh">Find a song</span><input type="search" placeholder="Find a song" autocomplete="off" value="${esc(view.find)}"></label>
        <label class="sortby">Genre <select data-l="genre"></select></label>
        <label class="sortby">Sort by <select data-l="sort">${Object.entries(SORTS).map(([k, t]) => `<option value="${k}" ${k === sort ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <p class="lib-busy" role="status" hidden></p><nav class="chips" aria-label="Folders"></nav><div class="results"></div>
      <p class="soft gap">PDFs are never uploaded or shared. They are kept only on this device, so <a href="#/settings">save a backup</a> now and then.</p></div>`,
    mount(el, app) {
      let have = null, gone = false; const $ = (s) => el.querySelector(s), busy = $('.lib-busy');
      const paint = () => { if (gone) return; genreOptions(); $('.results').innerHTML = list(have); $('.chips').innerHTML = chips(); $('[data-l="genre"]').innerHTML = genreOptions(); };
      const check = () => storedIds().then((h) => { have = h; paint(); }).catch(() => { busy.hidden = false; busy.textContent = 'This browser is not letting the app store files.'; });
      paint(); check();
      $('[data-l="add"]').onclick = () => $('input[type=file]').click();
      $('.search input').oninput = (e) => { view.find = e.target.value; paint(); };
      $('[data-l="genre"]').onchange = (e) => { view.genre = e.target.value; paint(); };
      $('[data-l="sort"]').onchange = (e) => { store.set({ songSort: e.target.value }, true); paint(); };
      $('.chips').onclick = (e) => { const b = e.target.closest('[data-folder]'); if (b) { view.folder = b.dataset.folder || null; paint(); } };
      $('input[type=file]').onchange = async (e) => {
        const files = [...e.target.files]; e.target.value = ''; let added = 0, again = 0; const bad = [];
        for (const [i, f] of files.entries()) {
          busy.hidden = false; busy.textContent = `Adding ${i + 1} of ${files.length}: ${f.name}`;
          let doc = null;
          try {
            const bytes = await f.arrayBuffer(), id = await idFor(bytes); doc = await openPdf(bytes);
            await putFile(id, bytes);
            if (store.songs[id]) again++; else { store.setSong(id, { ...guessName(f.name), folder: view.folder || '', pages: doc.numPages, page: 1, added: Date.now(), marks: [] }); added++; }
          } catch (err) { console.warn('Could not add', f.name, err); bad.push(err && err.name === 'QuotaExceededError' ? `${f.name} (this device is out of space)` : f.name); }
          doc?.loadingTask?.destroy?.();
        }
        busy.hidden = !bad.length; busy.textContent = bad.length ? 'Could not add: ' + bad.join(', ') : '';
        app.toast([added && `Added ${added}`, again && `${again} already here`].filter(Boolean).join(', ') || 'Nothing was added'); check();
      };
      return { destroy: () => { gone = true; } };
    },
  };
}

export function songIdeasScreen() {
  const mine = songs(), owned = (s) => mine.find((m) => s.find.test(`${m.title} ${m.artist || ''}`));
  const card = (s) => { const own = owned(s); return `<section class="week idea"><h3>${esc(s.title)}</h3><p class="by">${esc(s.by)}</p><p>${esc(s.why)}</p><p>Get ready with <a href="#/${s.ready[0]}">${esc(s.ready[1])}</a></p>${own ? `<div class="w-go"><a class="btn" href="${link(own.id)}">Open it in your songs</a></div>` : ''}</section>`; };
  return { title: 'Songs to learn', tag: 'Songs', html: titleBand('Songs to Learn', 'Sorted by level, so you know when you are ready') + `<div class="page">
    <div class="panelbox"><p><b>Pick the one you love most.</b> You will practice it ten times more. If it is above your level, just learn the first riff.</p></div>
    ${SONG_IDEAS.map((g) => `${heading(`Level ${g.level}: ${LEVELS[g.level - 1].title}`)}<div class="weeks">${g.songs.map(card).join('')}</div>`).join('')}
    ${heading('Getting the music')}<ul class="dots"><li>The app does not include songs. Get the guitar tab as a PDF, then add it in Songs. On Ultimate Guitar, the kind marked Pro usually works best.</li><li>Open the song after you add it. If a Play button shows up, the app can play it, slow it down and loop the hard part.</li><li>Sounds wrong next to the recording? The band probably tuned lower. The top of the tab tells you, and the <a href="#/tuner">tuner</a> can do it too.</li></ul>
    ${heading('Bands to put on loud')}<ul class="dots">${LISTEN.map(([n, w]) => `<li><b>${esc(n)}.</b> ${esc(w)}</li>`).join('')}</ul></div>` };
}

export function songDetailsScreen(id) {
  const s = store.songs[id];
  if (!s) return null;
  const tag = labels(s), options = (l) => l.map((x) => `<option value="${esc(x)}">`).join('');
  const field = (k, label, more = '') => `<label class="notebox">${label}<input type="text" maxlength="120" data-f="${k}" value="${esc((k in tag ? tag[k] : s[k]) || '')}" ${more}></label>`;
  return {
    title: s.title, tag: 'Songs', html: `<div class="page details"><h1>${esc(s.title)}</h1><p class="gap"><a class="btn main" href="${link(id)}">Open the music</a></p>
      <div class="gap">${reviewBox('so:' + id)}${segment('so:' + id)}</div>
      <div class="form">${field('title', 'Title')}${field('artist', 'Artist or composer')}${field('folder', 'Folder', 'list="folders" placeholder="Type a new name or pick one"')}${field('genre', 'Genre', 'list="genres" placeholder="Pick one or type your own"')}${field('sub', 'Subgenre', 'list="subs" placeholder="Optional"')}<datalist id="genres">${options(Object.keys(GENRES))}</datalist><datalist id="subs">${options(GENRES[tag.genre] || [])}</datalist><datalist id="folders">${folders().map((f) => `<option value="${esc(f)}">`).join('')}</datalist>
      <label class="notebox">Your note<input type="text" maxlength="200" data-note="so:${id}" value="${esc(store.item('so:' + id).note || '')}" placeholder="Such as: slow down at bar 12"></label></div>
      <label class="tick"><input type="checkbox" data-l="book" ${tag.book ? 'checked' : ''}> This is a whole songbook, not one song</label>
      ${folders().length ? `<nav class="chips" aria-label="Move to a folder">${folders().map((f) => `<button data-pick="${esc(f)}" class="${f === s.folder ? 'here' : ''}">${esc(f)}</button>`).join('')}<button data-pick="" class="${s.folder ? '' : 'here'}">No folder</button></nav>` : ''}
      ${heading('Remove')}<div class="rm"><button class="btn" data-l="remove">Remove from this device</button></div></div>`,
    mount(el, app) {
      el.querySelector('[data-l="book"]').onchange = (e) => store.setSong(id, { ...store.songs[id], book: e.target.checked });
      // A new genre or artist can change the other labels, so show what they are now.
      const relabel = () => { const t = labels(store.songs[id]); el.querySelector('[data-f="genre"]').value = t.genre; el.querySelector('[data-f="sub"]').value = t.sub; el.querySelector('#subs').innerHTML = options(GENRES[t.genre] || []); el.querySelector('[data-l="book"]').checked = t.book; };
      el.querySelectorAll('[data-f]').forEach((i) => { i.onchange = () => { const v = i.value.trim(); if (i.dataset.f === 'title' && !v) { i.value = store.songs[id].title; return; } store.setSong(id, { ...store.songs[id], [i.dataset.f]: v, ...(i.dataset.f === 'genre' ? { sub: undefined } : {}) }); relabel(); if (i.dataset.f === 'title') el.querySelector('h1').textContent = v; }; });
      el.onclick = async (e) => {
        const p = e.target.closest('[data-pick]');
        if (p) { store.setSong(id, { ...store.songs[id], folder: p.dataset.pick }); el.querySelector('[data-f="folder"]').value = p.dataset.pick; el.querySelectorAll('[data-pick]').forEach((b) => b.classList.toggle('here', b === p)); }
        const l = e.target.closest('[data-l]')?.dataset.l, box = el.querySelector('.rm');
        if (l === 'remove') box.innerHTML = '<p>This removes the PDF, its note and its progress from the app. Your original file is not touched.</p><div class="answers"><button data-l="yes">Yes, remove it</button><button data-l="no">Keep it</button></div>';
        if (l === 'no') box.innerHTML = '<button class="btn" data-l="remove">Remove from this device</button>';
        if (l === 'yes') { await removeFile(id); store.setSong(id, null); app.go('songs', { replace: true }); app.toast('Removed'); }
      };
      return { destroy: () => { el.onclick = null; } };
    },
  };
}

export function songScreen(id, params) {
  const s = store.songs[id];
  if (!s) return null;
  return {
    title: s.title, reader: true, html: `<div class="reader"><div class="rd-stage" aria-label="Sheet music"><p class="rd-msg">Opening</p></div>
      <div class="rd-bar rd-top"><button data-act="back">&lsaquo; Back</button><b>${esc(s.title)}</b><button data-act="open-ref">Chords</button><a href="#/song-details/${id}">Details</a></div>
      <div class="rd-bar rd-bot"><button data-r="prev" aria-label="Previous page">&lsaquo;</button><input type="range" min="1" max="${s.pages}" value="1" aria-label="Page"><button data-r="next" aria-label="Next page">&rsaquo;</button><span class="rd-n"></span><button data-r="marks">Bookmarks</button><button class="rd-play" data-r="play" hidden>Play</button></div>
      <div class="rd-marks" hidden></div></div>`,
    mount(el, app) {
      const $ = (q) => el.querySelector(q), stage = $('.rd-stage'), root = $('.reader'), slider = $('input[type=range]'), box = $('.rd-marks');
      let doc = null, page = Math.min(s.pages, Math.max(1, parseInt(params.get('page'), 10) || s.page || 1)), two = false, gone = false, job = 0, started = Date.now(), lock = null;
      const cache = new Map();
      const awake = async () => { try { if (!lock && navigator.wakeLock) { const l = await navigator.wakeLock.request('screen'); if (gone) l.release(); else { lock = l; l.onrelease = () => { lock = null; }; } } } catch { /* the screen may dim */ } };
      const size = () => { const w = stage.clientWidth, h = stage.clientHeight; two = w > h * 1.1 && s.pages > 1; return [two ? w / 2 - 3 : w, h]; };
      // Pages are drawn once and kept nearby, so a page turn is instant.
      const sheet = (n) => {
        if (!cache.has(n)) { const c = document.createElement('canvas'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${n}`); const [w, h] = size(); cache.set(n, drawPage(doc, n, c, w, h).then(() => c)); cache.get(n).catch(() => cache.delete(n)); }
        return cache.get(n);
      };
      const label = () => { const last = two && page < s.pages ? `${page} and ${page + 1}` : page; $('.rd-n').textContent = `${last} of ${s.pages}`; slider.value = page; };
      async function show(n) {
        if (!doc) return;
        const my = ++job; page = Math.max(1, Math.min(s.pages, n)); label();
        store.setSong(id, { ...store.songs[id], page, played: Date.now() }, true);
        const want = two && page < s.pages ? [page, page + 1] : [page];
        try {
          const cs = await Promise.all(want.map(sheet)); if (gone || my !== job) return;
          stage.replaceChildren(...cs, over); stage.dataset.page = page; shown = want; paint();
          const step = two ? 2 : 1, near = []; for (const k of [page + step, page + step + 1, page - step, page - step + 1]) if (k >= 1 && k <= s.pages && (two || k === page + 1 || k === page - 1)) near.push(k);
          for (const k of near) { await sheet(k); if (gone || my !== job) return; }
          for (const k of cache.keys()) if (Math.abs(k - page) > 4) cache.delete(k);
        } catch (e) { if (gone || my !== job) return; console.error(e); stage.innerHTML = '<p class="rd-msg">This page could not be drawn.</p>'; }
      }
      // Playing the tab inside the PDF. The bar and the note being played are marked on the page itself.
      const over = document.createElement('div'); over.className = 'rd-over'; over.setAttribute('aria-hidden', 'true');
      let music = null, player = null, shown = [], at = null, range = null, first = null;
      const place = (bar) => {
        const i = shown.indexOf(bar.page), c = stage.querySelectorAll('canvas')[i]; if (!c) return null;
        const r = c.getBoundingClientRect(), s0 = stage.getBoundingClientRect(), b = bar.box;
        return { left: r.left - s0.left + b.l * r.width, top: r.top - s0.top + b.t * r.height, width: (b.r - b.l) * r.width, height: (b.b - b.t) * r.height, x: (f) => (f - b.l) * r.width };
      };
      function paint() {
        over.innerHTML = ''; if (!player) return;
        const box = (n, cls) => { const p = place(music.tab.bars[n]); if (!p) return null; const d = document.createElement('div'); d.className = cls; d.style.cssText = `left:${p.left}px;top:${p.top}px;width:${p.width}px;height:${p.height}px`; over.append(d); return [d, p]; };
        if (range) for (let n = range[0]; n <= range[1]; n++) box(n, 'rd-sel'); else if (first !== null) box(first, 'rd-sel');
        if (!at) return;
        const now = box(at[0], 'rd-now'); if (!now) return;
        const st = music.song.bars[at[0]].steps[at[1]] || at[2]; if (st) { at[2] = st; const m = document.createElement('i'); m.style.left = now[1].x(st.at) + 'px'; now[0].append(m); }
      }
      const pageView = {
        mark(b, s, sound) { if (sound || !at || at[0] !== b) at = [b, s, null]; const p = music.tab.bars[b].page; if (!shown.includes(p)) { if (page !== p) show(p); } else paint(); return null; },
        clear() { at = null; paint(); }, setRange(r, pick = null) { range = r; first = pick; paint(); },
      };
      const closePlayer = () => { if (!player) return; player.destroy(); player = null; at = range = first = null; paint(); root.classList.remove('playing'); document.body.classList.remove('song-play'); $('.rd-play').textContent = 'Play'; };
      function openPlayer() {
        document.body.classList.add('song-play'); root.classList.add('playing'); $('.rd-play').textContent = 'Stop playing';
        player = new Player(app.dock, { song: music.song, view: pageView, id: 'so:' + id, tempo: store.songs[id].tempo || music.tempo, scroller: el, log: false, onTempo: (bpm) => store.setSong(id, { ...store.songs[id], tempo: bpm }, true) });
        const done = document.createElement('button'); done.className = 'p-done'; done.textContent = 'Done'; done.onclick = () => { closePlayer(); bars(true); }; app.dock.querySelector('.p-tog').append(done);
        hold(); bars(false); app.toast('Tap any bar to play from there', null, null, 3500);
      }
      const barAt = (e) => { if (!player) return -1; const s0 = stage.getBoundingClientRect(), x = e.clientX - s0.left, y = e.clientY - s0.top; return music.tab.bars.findIndex((b) => { const p = place(b); return p && x >= p.left && x < p.left + p.width && y >= p.top && y < p.top + p.height; }); };
      const turn = (d) => { const n = page + d * (two ? 2 : 1); if (n < 1 && page === 1) return; if (n > s.pages) return; show(n); };
      const marks = () => {
        const m = store.songs[id].marks || [], here = m.find((k) => k.page === page);
        box.innerHTML = `<h3>Bookmarks</h3>${m.length ? `<ul>${m.map((k) => `<li><button data-to="${k.page}"><b>${esc(k.name)}</b> <small>page ${k.page}</small></button><button data-del="${k.page}" aria-label="Remove bookmark ${esc(k.name)}">&times;</button></li>`).join('')}</ul>` : '<p>None yet. They help in long books.</p>'}
          <form><input type="text" maxlength="80" placeholder="Name for page ${page}" value="${esc(here ? here.name : '')}" aria-label="Bookmark name"><button class="btn main">${here ? 'Rename' : 'Add'}</button></form>`;
        box.querySelector('form').onsubmit = (e) => { e.preventDefault(); const name = box.querySelector('input').value.trim() || `Page ${page}`; store.setSong(id, { ...store.songs[id], marks: [...m.filter((k) => k.page !== page), { page, name }].sort((a, b) => a.page - b.page) }, true); marks(); };
      };
      box.onclick = (e) => { const to = e.target.closest('[data-to]'), del = e.target.closest('[data-del]'); if (to) { box.hidden = true; show(+to.dataset.to); } if (del) { store.setSong(id, { ...store.songs[id], marks: store.songs[id].marks.filter((k) => k.page !== +del.dataset.del) }, true); marks(); } };
      let fade, touched = false; const hold = () => { touched = true; clearTimeout(fade); };
      root.addEventListener('pointerdown', hold, true);
      const flip = (d) => { hold(); bars(false); turn(d); };
      const bars = (on) => { root.classList.toggle('bare', !on); if (!on) box.hidden = true; };
      root.addEventListener('click', (e) => { const r = e.target.closest('[data-r]')?.dataset.r; if (r === 'next') turn(1); if (r === 'prev') turn(-1); if (r === 'play') { if (player) closePlayer(); else openPlayer(); } if (r === 'marks') { box.hidden = !box.hidden; if (!box.hidden) marks(); } });
      slider.oninput = () => { $('.rd-n').textContent = `${slider.value} of ${s.pages}`; }; slider.onchange = () => show(+slider.value);
      // Tap the right side for the next page, the left for the one before, the middle for the controls. Swipes work too.
      let down = null, fingers = 0;
      stage.onpointerdown = (e) => { fingers++; down = fingers === 1 ? { x: e.clientX, y: e.clientY } : null; };
      const lift = () => { fingers = Math.max(0, fingers - 1); };
      stage.onpointercancel = () => { lift(); down = null; };
      stage.onpointerup = (e) => {
        lift(); if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
        const zoomed = window.visualViewport && window.visualViewport.scale > 1.05;
        if (zoomed) return;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) return flip(dx < 0 ? 1 : -1);
        if (Math.hypot(dx, dy) > 12) return;
        const hit = barAt(e); if (hit >= 0) { player.tapBar(hit); return; }
        const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
        if (x > 0.65) flip(1); else if (x < 0.35) flip(-1); else bars(root.classList.contains('bare'));
      };
      // Bluetooth pedals act as a keyboard and send one of these keys.
      const key = (e) => {
        if (e.target.matches('input[type=text], input[type=search]') || document.querySelector('#panel.open')) return;
        const d = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key) ? 1 : ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key) ? -1 : 0;
        if (!d || ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('button, a'))) return;
        e.preventDefault(); flip(d);
      };
      document.addEventListener('keydown', key);
      const bank = () => { const sec = Math.round((Date.now() - started) / 1000); if (doc && sec >= 20) store.addLog({ id: 'so:' + id, day: dayKey(), time: Date.now(), seconds: sec }); started = Date.now(); };
      const vis = () => { if (document.hidden) bank(); else { started = Date.now(); awake(); } };
      document.addEventListener('visibilitychange', vis);
      let seen = '', timer; const watch = new ResizeObserver(() => { const now = stage.clientWidth + 'x' + stage.clientHeight; if (now === seen) return; seen = now; clearTimeout(timer); timer = setTimeout(() => { cache.clear(); size(); show(page); }, 80); });
      getFile(id).then(async (bytes) => {
        if (gone) return; if (!bytes) { stage.innerHTML = '<p class="rd-msg">This PDF is not on this device. Go to Songs, tap Add PDFs and choose the file again. Your notes and progress will reconnect to it.</p>'; return; }
        doc = await openPdf(bytes); if (gone) { doc.loadingTask.destroy(); return; }
        size(); seen = stage.clientWidth + 'x' + stage.clientHeight; watch.observe(stage); await show(page);
        // Show the controls briefly, then get them off the music.
        playableTab(doc).then((m) => { if (gone || !m) return; music = m; $('.rd-play').hidden = false; }).catch((e) => console.warn('No tab to play', e));
        if (!gone && !touched) fade = setTimeout(() => bars(false), 3000);
      }).catch((e) => { if (gone) return; console.error(e); stage.innerHTML = '<p class="rd-msg">This PDF could not be opened.</p>'; });
      awake(); label();
      return { get player() { return player || undefined; }, destroy() { closePlayer(); gone = true; bank(); clearTimeout(timer); clearTimeout(fade); watch.disconnect(); document.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', vis); lock?.release().catch(() => {}); doc?.loadingTask?.destroy?.(); cache.clear(); } };
    },
  };
}
export { statusOf };
