// Ties it together: addresses, Back, the slide-over panel, taps, and offline updates.
import { store, onChange } from './store.js';
import { makeBackup, loadBackup } from './backup.js';
import { setStatus, answerReview, dayKey, reviewsToday, statusOf, STATUSES, STATUS_NAMES } from './review.js';
import { tapNotes, stopTaps } from './audio.js';
import { midiOf } from './music.js';
import { pieceById } from './riffs.js';
import { earned } from './levels.js';
import { chipInner, chipLabel, segInner, reviewInner, itemInfo } from './ui.js';
import { homeScreen } from './screens/home.js';
import { riffsScreen, riffScreen, jamsScreen, jamScreen, bestInner } from './screens/riffs.js';
import { myRiffsScreen, myRiffScreen, getScreen, newSong } from './screens/myriffs.js';
import { chordsScreen, chordScreen, tunerScreen } from './screens/tools.js';
import { songsScreen, songScreen, songDetailsScreen, songIdeasScreen } from './screens/songs.js';
import { settingsScreen, backedText, logScreen, coverScreen, COLORS } from './screens/more.js';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const main = $('#main'), panel = $('#panel'), scrim = $('#scrim'), toastEl = $('#toast'), dock = $('#dock');
const app = { dock, offline: 'checking', offlineText: () => ({ ready: 'Ready offline. Every file is saved on this device.', checking: 'Saving the app for offline use. Keep this page open for a moment.', none: 'This browser cannot save the app for offline use.', failed: 'The app is not saved for offline use yet. It tries again the next time you open it online.' }[app.offline]) };

const ROUTES = {
  home: [homeScreen, 'home'], cover: [coverScreen, 'home'], settings: [() => settingsScreen(app), 'home'], log: [logScreen, 'home'],
  riffs: [riffsScreen, 'riffs'], riff: [riffScreen, 'riffs'], jams: [jamsScreen, 'riffs'], jam: [jamScreen, 'riffs'],
  'my-riffs': [myRiffsScreen, 'my-riffs'], 'my-riff': [myRiffScreen, 'my-riffs'], get: [getScreen, 'my-riffs'],
  songs: [songsScreen, 'songs'], song: [songScreen, 'songs'], 'song-details': [songDetailsScreen, 'songs'], 'song-ideas': [songIdeasScreen, 'songs'],
  chords: [chordsScreen, 'chords', true], chord: [chordScreen, 'chords', true], tuner: [tunerScreen, 'chords'],
};
const TABS = [
  ['home', 'Home', 'M3 11l9-8 9 8M6 9v11h12V9M10 20v-6h4v6'], ['my-riffs', 'Write', 'M4 5h10M4 10h16M4 15h7M4 20h5M13 20l1-4 6-6 3 3-6 6z'],
  ['riffs', 'Practice', 'M8 3h8l4 18H4zM12 17l5-10M6 17h12'],
  ['songs', 'Songs', 'M9 18V5l11-2v13M9 18a3 2.500 0 1 1-6 0a3 2.500 0 1 1 6 0M20 16a3 2.500 0 1 1-6 0a3 2.500 0 1 1 6 0'], ['chords', 'Tools', 'M5 4h14v16H5zM9.700 4v16M14.300 4v16M5 9.300h14M5 14.600h14'],
];

// An address is #/main or #/main~panel, for example #/riff/kickflip~chord/E5
function parse(hash = location.hash) {
  const [m, p] = hash.replace(/^#\/?/, '').split('~');
  return { main: m || 'home', panel: p || null };
}
function build(path) {
  const [route, query = ''] = path.split('?'), i = route.indexOf('/');
  const kind = i < 0 ? route : route.slice(0, i), def = Object.hasOwn(ROUTES, kind) && ROUTES[kind];
  let arg; try { arg = i < 0 ? undefined : decodeURIComponent(route.slice(i + 1)); } catch { return { missing: true }; }
  const screen = def && def[0](arg, new URLSearchParams(query));
  return screen ? { ...screen, tab: def[1], ref: !!def[2] } : { missing: true, tab: 'home', title: 'Not found', html: '<div class="page"><h1>That page is not here</h1><p class="gap"><a class="btn" href="#/home">Go home</a></p></div>' };
}

let now = { main: null, panel: null }, mainScreen = null, panelScreen = null, index = 0;
const live = { main: null, panel: null };
const scrolls = JSON.parse(sessionStorage.getItem('scrolls') || '{}');
const panelBody = () => $('.pn-body', panel);
const keepScroll = () => { scrolls[index] = { m: main.scrollTop, p: panelBody() ? panelBody().scrollTop : 0 }; try { sessionStorage.setItem('scrolls', JSON.stringify(scrolls)); } catch { /* only a convenience */ } };

function show(restore) {
  const want = parse(), state = history.state || {}, saved = restore ? scrolls[index] : null;
  if (want.main !== now.main) {
    live.main?.destroy?.(); live.main = null; stopTaps();
    mainScreen = build(want.main);
    main.innerHTML = mainScreen.html;
    live.main = mainScreen.mount?.(main, app) || null;
    main.scrollTop = saved ? saved.m : 0;
    document.body.classList.toggle('docked', !dock.hidden);
    if (mainScreen.reader) toastEl.hidden = true;
    document.body.classList.toggle('bare', !!mainScreen.bare); document.body.classList.toggle('reading', !!mainScreen.reader);
    if (!want.panel) main.focus({ preventScroll: true });
  }
  if (want.panel !== now.panel) {
    live.panel?.destroy?.(); live.panel = null;
    if (want.panel) {
      panelScreen = build(want.panel);
      const deep = (state.depth || 1) > 1;
      panel.innerHTML = `<div class="pn-top"><button data-act="back" ${deep ? '' : 'style="visibility:hidden"'}>&lsaquo; Back</button><b>CHORDS</b><button data-act="close">Close</button></div><div class="pn-body">${panelScreen.html}</div>`;
      panel.inert = false; main.inert = true; scrim.hidden = false; panel.classList.add('open');
      live.panel = panelScreen.mount?.(panelBody(), app) || null;
      panelBody().scrollTop = saved ? saved.p : 0;
      if (!now.panel) $('[data-act="close"]', panel).focus({ preventScroll: true });
    } else { panel.classList.remove('open'); panel.inert = true; main.inert = false; scrim.hidden = true; stopTaps(); if (app.opener?.isConnected) app.opener.focus({ preventScroll: true }); }
  }
  now = want;
  document.title = (panelScreen && want.panel ? panelScreen.title : mainScreen.title) + ' | Fourtrack';
  chrome();
}
function chrome() {
  const root = now.main === mainScreen.tab, s = mainScreen;
  $('#top').innerHTML = `<div class="side">${root && !index ? '' : root && index ? '<button data-act="back">&lsaquo; Back</button>' : '<button data-act="back">&lsaquo; Back</button>'}</div><div class="mid">${s.tag || ''}</div>
    <div class="side"><a href="#/tuner">Tuner</a><a href="#/log" aria-label="Practice log">Log</a><a href="#/settings" aria-label="Settings"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M3 6h10m6 0h2M3 12h3m6 0h9M3 18h10m6 0h2" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/><g fill="none" stroke="currentColor" stroke-width="2.400"><circle cx="16" cy="6" r="2.600"/><circle cx="9" cy="12" r="2.600"/><circle cx="16" cy="18" r="2.600"/></g></svg></a></div>`;
  const due = reviewsToday(store.items, dayKey()).length;
  $('#tabs').innerHTML = TABS.map(([r, t, d]) => `<a href="#/${r}" data-tab="1" ${mainScreen.tab === r ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>${t}${r === 'home' && due ? `<span class="badge" aria-label="${due} riffs to play again">${due}</span>` : ''}</a>`).join('');
  if (store.settings.badge && navigator.setAppBadge) (due ? navigator.setAppBadge(due) : navigator.clearAppBadge()).catch(() => {});
}
function go(address, { replace = false } = {}) {
  const from = history.state || {}, to = '#/' + address, want = parse(to);
  if (to === location.hash) return;
  const depth = want.panel ? (want.main === now.main && now.panel ? from.depth || 1 : 0) + (replace ? 0 : 1) : 0;
  keepScroll();
  if (!replace) index++;
  history[replace ? 'replaceState' : 'pushState']({ index, depth: Math.max(depth, want.panel ? 1 : 0) }, '', to);
  show(false);
}
const openPanel = (r) => { if (!now.panel) app.opener = document.activeElement; go(now.main + '~' + r); };
function closePanel() {
  const depth = (history.state || {}).depth || 0;
  // Step back past everything opened in the panel, so Back afterwards goes where you expect.
  if (depth && index >= depth) history.go(-depth); else go(now.main, { replace: true });
}
function back() { if (index > 0) history.back(); else if (now.panel) closePanel(); else go(mainScreen.tab === now.main ? 'home' : mainScreen.tab, { replace: true }); }
window.addEventListener('popstate', () => {
  keepScroll();
  if (!history.state) history.replaceState({ index: index + 1, depth: parse().panel ? 1 : 0 }, '');
  index = history.state.index; show(true);
});

// Status changes, with one tap to undo.
let toastTimer;
function toast(text, label, action, time = 6000) {
  toastEl.innerHTML = `<span></span>${label ? `<button>${label}</button>` : ''}`; $('span', toastEl).textContent = text;
  if (label) $('button', toastEl).onclick = () => { toastEl.hidden = true; action(); };
  toastEl.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, time);
}
function changeItem(id, value, text, alsoLog) {
  const before = store.items[id] ? structuredClone(store.items[id]) : null, logBefore = structuredClone(store.log);
  store.setItem(id, value);
  if (alsoLog) store.addLog(alsoLog);
  toast(typeof text === 'function' ? text() : text, 'Undo', () => { if (alsoLog) store.replaceLog(logBefore); store.setItem(id, before); });
}
function changeStatus(id, to) {
  const item = store.item(id); if (statusOf(item) === to) return;
  let bpm = null;
  if (to === 'complete' && id.startsWith('li:')) bpm = now.main === 'riff/' + id.slice(3) && live.main ? live.main.player.tempo : item.tempo || null;
  const p = id.startsWith('li:') && pieceById(id.slice(3)), had = p && earned(p.level);
  const text = () => (p && !had && earned(p.level) ? `Level ${p.level} is complete` : `${itemInfo(id).title}: ${STATUS_NAMES[to]}${bpm ? ` at ${bpm} bpm` : ''}`);
  changeItem(id, setStatus(item, to, dayKey(), bpm), text);
}
onChange((what) => {
  if (what === 'failed') { toast('This device is out of space, so progress could not be saved. Save a backup in Settings.', null, null, 12000); return; }
  $$('[data-st]').forEach((b) => { b.innerHTML = chipInner(b.dataset.st); b.setAttribute('aria-label', new DOMParser().parseFromString(chipLabel(b.dataset.st), 'text/html').body.textContent); });
  $$('[data-seg]').forEach((b) => { b.innerHTML = segInner(b.dataset.seg); });
  $$('[data-review]').forEach((b) => { b.innerHTML = reviewInner(b.dataset.review); });
  $$('[data-best]').forEach((b) => { b.innerHTML = bestInner(b.dataset.best); });
  if (mainScreen && mainScreen.live) { const top = main.scrollTop; main.innerHTML = build(now.main).html; main.scrollTop = top; }
  if (mainScreen) chrome();
});

let backingUp = false;
const count = (n) => `${n} ${n === 1 ? 'PDF' : 'PDFs'}`;
async function exportFile() {
  if (backingUp) return; backingUp = true;
  toast('Getting your backup ready', null, null, 60000);
  try {
    const { file, saved, missing } = await makeBackup((n, all) => toast(`Packing PDF ${n} of ${all}`, null, null, 60000));
    const finish = () => { store.set({ backedUp: dayKey() }, true); $$('[data-backed]').forEach((el) => { el.textContent = backedText(); }); toast(`Backup made with ${count(saved)}.${missing ? ` ${count(missing)} could not be found on this device.` : ''}`, null, null, 9000); };
    if (navigator.maxTouchPoints > 1 && navigator.canShare && navigator.canShare({ files: [file] })) {
      // Packing can take long enough that the iPad wants a fresh tap before it opens the share sheet.
      const share = () => navigator.share({ files: [file] }).then(finish);
      const ask = (e) => { if (e.name === 'AbortError') { toast('No backup was saved.'); return; } toast('Your backup is ready.', 'Save it', () => share().catch((x) => toast(x.name === 'AbortError' ? 'No backup was saved.' : 'The iPad could not save the backup. Please try again.')), 120000); };
      await share().catch(ask); return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000); finish();
  } catch (e) { console.warn('Backup failed', e); toast('The backup could not be made. Nothing was changed.'); } finally { backingUp = false; }
}
async function importFile(input) {
  const file = input.files[0]; input.value = ''; if (!file || backingUp) return; backingUp = true;
  toast('Reading the backup', null, null, 60000);
  try {
    const got = await loadBackup(file, (n, all) => toast(`Loading PDF ${n} of ${all}`, null, null, 60000));
    if (!got) { toast('That file is not a Fourtrack backup. Nothing was changed.'); return; }
    toast(`Loaded your progress${got.restored ? ` and ${count(got.restored)}` : ''}.${got.damaged ? ` ${count(got.damaged)} in the backup could not be read.` : ''}`, 'Undo', () => got.undo(), 15000);
  } catch (e) { console.warn('Could not load', e); toast(e && e.name === 'QuotaExceededError' ? 'There is not enough space on this device for the PDFs. Nothing was changed.' : 'That backup could not be read. Nothing was changed.'); } finally { backingUp = false; }
}
async function toggle(key) {
  if (key === 'badge') {
    if (!store.settings.badge && 'Notification' in window && Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') { toast('The iPad did not give permission, so the number stays off. You can change that in the iPad Settings app.'); return; }
    if (store.settings.badge) navigator.clearAppBadge?.().catch(() => {});
  }
  store.set({ [key]: !store.settings[key] });
  $$(`[data-key="${key}"]`).forEach((b) => b.setAttribute('aria-pressed', store.settings[key]));
}

const ACTIONS = {
  back, close: closePanel, 'new-song': () => newSong(app), 'new-idea': () => newSong(app, true), 'open-ref': () => openPanel('chords'),
  bar: (el) => live.main?.player?.tapBar(Number(el.dataset.bar)),
  cycle: (el) => changeStatus(el.dataset.st, STATUSES[(STATUSES.indexOf(statusOf(store.items[el.dataset.st])) + 1) % 3]),
  status: (el) => changeStatus(el.dataset.id, el.dataset.to),
  review: (el) => { const { id, how } = el.dataset, day = dayKey(); const value = answerReview(store.item(id), how, day); const days = Math.round((new Date(value.due) - new Date(day)) / 86400000); changeItem(id, value, `${itemInfo(id).title}: back in ${days} days`, { id, day, time: Date.now(), review: how }); },
  best: (el) => { const { id } = el.dataset, item = store.item(id), bpm = live.main.player.tempo; if (item.best && bpm <= item.best.bpm) { toast(`Your record is already ${item.best.bpm} bpm`); return; } changeItem(id, { ...item, best: { bpm, date: dayKey() } }, `New record: ${bpm} bpm`); },
  color: (el) => { store.set({ color: el.dataset.color }, true); paintColor(); },
  strum: (el) => tapNotes([el.dataset.frets.split('.').map((f, i) => (f === 'x' ? null : { string: 6 - i, fret: +f, midi: midiOf(6 - i, +f) })).filter(Boolean)], { spread: 0.035, vel: 0.5 }),
  export: exportFile, import: () => $('#loadfile').click(), toggle: (el) => toggle(el.dataset.key),
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]'), act = e.target.closest('[data-act]');
  if (a && !(act && a.contains(act))) {
    const to = a.getAttribute('href'); if (!to.startsWith('#/') || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const r = to.slice(2);
    if (a.dataset.tab) { if (now.main === r) main.scrollTo({ top: 0, behavior: 'smooth' }); else go(r); } else if (a.dataset.ref && (panel.contains(a) || !mainScreen.ref)) openPanel(r); else go(r, { replace: !!a.dataset.replace });
  } else if (act) ACTIONS[act.dataset.act]?.(act);
});
scrim.addEventListener('click', closePanel);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && now.panel) closePanel();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-act]')) { e.preventDefault(); ACTIONS[e.target.dataset.act](e.target); }
});
document.addEventListener('change', (e) => {
  if ('band' in e.target.dataset) store.set({ band: e.target.value.trim() }, true);
  if (e.target.id === 'loadfile') importFile(e.target);
  if (e.target.dataset.note) store.patchItem(e.target.dataset.note, { note: e.target.value.trim() || undefined }, true);
});
// A new day may have started while the app was in the background.
let shownDay = dayKey();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (app.update && !mainScreen?.reader && !live.main?.player?.clock.playing) location.reload(); return; }
  if (shownDay !== dayKey()) { shownDay = dayKey(); if (now.main === 'home') { const t = main.scrollTop; main.innerHTML = build('home').html; main.scrollTop = t; } chrome(); }
  askForUpdate();
});

// Offline copy and updates. The service worker compares every file with the site and swaps in a new set when something changed.
let asked = 0;
function askForUpdate() { if (Date.now() - asked < 60000 || !navigator.serviceWorker?.controller || !navigator.onLine) return; asked = Date.now(); navigator.serviceWorker.controller.postMessage('check'); navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {}); }
function setOffline(s) { app.offline = s; $$('[data-offline]').forEach((el) => { el.textContent = app.offlineText(); }); }
async function offline() {
  if (!('serviceWorker' in navigator)) { setOffline('none'); return; }
  const opened = Date.now();
  let touched = false; addEventListener('pointerdown', () => { touched = true; }, { once: true });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data === 'ready') { const first = !localStorage.getItem('loud-offline'); setOffline('ready'); if (first) { localStorage.setItem('loud-offline', '1'); toast('Ready offline'); } }
    if (e.data === 'updated') { app.update = true; if (!touched && Date.now() - opened < 15000) location.reload(); else toast('A new version is ready.', 'Update now', () => location.reload(), 10000); }
  });
  try { await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); const reg = await navigator.serviceWorker.ready; reg.active.postMessage('status'); setTimeout(askForUpdate, 1500); } catch (e) { console.warn('Offline copy not available', e); setOffline('failed'); }
}

// Tuning and color changes redraw the page in place.
const redraw = () => { live.main?.destroy?.(); mainScreen = build(now.main); main.innerHTML = mainScreen.html; live.main = mainScreen.mount?.(main, app) || null; };
function paintColor() { document.documentElement.dataset.color = COLORS.some(([k]) => k === store.settings.color) ? store.settings.color : 'xerox'; $$('[data-color][data-act]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.color === store.settings.color)); }
Object.assign(app, { toast, go, redraw });
try {
  paintColor();
  history.scrollRestoration = 'manual';
  if (!location.hash && !localStorage.getItem('loud-opened')) { localStorage.setItem('loud-opened', '1'); history.replaceState({ index: 0, depth: 0 }, '', '#/cover'); }
  index = (history.state && history.state.index) || 0;
  if (!history.state) history.replaceState({ index: 0, depth: 0 }, '', location.hash || '#/home');
  show(true);
} catch (e) { console.error(e); main.innerHTML = '<div class="page"><h1>Fourtrack could not open</h1><p class="gap">Close the app and open it again. If this is the first time, check that you are online.</p></div>'; }
offline();
