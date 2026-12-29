import { store } from '../store.js';
import { titleBand, heading, itemInfo } from '../ui.js';
import { dayKey, addDays } from '../review.js';
import { esc } from '../draw.js';
import { skullPick, ransom } from '../art.js';

export const COLORS = [['xerox', 'Photocopy'], ['red', 'Fire alarm'], ['pink', 'Hot pink'], ['green', 'Slime'], ['blue', 'Electric blue'], ['orange', 'Traffic cone'], ['purple', 'Grape'],
  ['brick', 'Brick', 1], ['mustard', 'Old mustard', 1], ['army', 'Army jacket', 1], ['denim', 'Denim', 1], ['rose', 'Dead rose', 1], ['bruise', 'Bruise', 1], ['coffee', 'Coffee', 1]];
const swatch = ([k, n]) => `<button data-act="color" data-color="${k}" aria-pressed="${store.settings.color === k}"><i class="sw-${k}"></i>${n}</button>`;
const swatches = () => `<div class="swatches" role="group" aria-label="Color"><span class="sw-group">Loud</span>${COLORS.filter((c) => !c[2]).map(swatch).join('')}<span class="sw-group">Faded</span>${COLORS.filter((c) => c[2]).map(swatch).join('')}</div>`;
const bandBox = () => `<label class="notebox band-name">Your band name<input type="text" maxlength="24" data-band value="${esc(store.settings.band)}" placeholder="You can change it later" autocomplete="off" autocapitalize="words"></label>`;
export const coverScreen = () => ({ title: 'Loud', bare: true, html: `<div class="cover2">${skullPick()}<h1>${ransom('Loud')}</h1><p class="scrawl">Learn guitar. Annoy the neighbors.</p>${bandBox()}${swatches()}<a class="btn main start" href="#/home" data-replace="1">Plug in</a></div>` });

const dayTitle = (k) => { const t = dayKey(); return k === t ? 'Today' : k === addDays(t, -1) ? 'Yesterday' : new Date(k + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: k.slice(0, 4) === t.slice(0, 4) ? undefined : 'numeric' }); };
const mins = (s) => (s < 60 ? 'under a minute' : `${Math.round(s / 60)} min`);
export function logScreen() {
  const days = [...new Set(store.log.map((e) => e.day))].sort().reverse();
  const row = (e) => {
    const i = itemInfo(e.id);
    if (!i) return '';
    const facts = [e.seconds ? mins(e.seconds) : '', e.bpm ? `up to ${Number(e.bpm)} bpm` : '', e.review ? `review: ${{ easy: 'Easy', ok: 'OK', rusty: 'Rusty' }[e.review] || ''}` : ''].filter(Boolean).join(', ');
    return `<li class="logrow"><div class="log-i"><div><b>${i.link}</b><small>${facts}</small></div></div>${/^(so|li):/.test(e.id) ? `<label class="notebox"><span class="vh">Note</span><input type="text" maxlength="200" data-note="${esc(e.id)}" value="${esc(store.item(e.id).note || '')}" placeholder="Add a note"></label>` : ''}</li>`;
  };
  return { title: 'Practice log', live: true, html: titleBand('Practice Log', 'What you played, and when') + `<div class="page">${days.length ? days.map((d) => `${heading(dayTitle(d))}<ul>${store.log.filter((e) => e.day === d).sort((a, b) => b.time - a.time).map(row).join('')}</ul>`).join('') : '<p>Nothing here yet. Play something for ten seconds or more and it shows up here by itself.</p>'}</div>` };
}
export const backedText = () => { const d = store.settings.backedUp; return /^\d{4}-\d\d-\d\d$/.test(d || '') ? `Last backup: ${dayTitle(d)}` : 'No backup yet.'; };
export function settingsScreen(app) {
  const s = store.settings, badge = 'setAppBadge' in navigator, asks = 'Notification' in window;
  return { title: 'Settings', html: titleBand('Settings', '') + `<div class="page settings">
    ${heading('Make it yours')}${bandBox()}${swatches()}
    ${heading('Backup')}<p>Everything is kept on this device only. A backup is one file with your songs, your own riffs, notes, pins and progress. Save it to iCloud Drive now and then. It holds your song PDFs, so keep it private.</p><p class="soft" data-backed>${backedText()}</p>
    <div class="answers"><button data-act="export">Save a backup</button><button data-act="import">Load a backup</button></div><input type="file" id="loadfile" accept=".zip,application/zip,.json,application/json" hidden>
    <p class="soft">Loading a backup puts your progress back to how it was that day. Songs you have added since then stay.</p>
    <p class="gap"><a class="btn" href="#/log">Open the practice log</a></p>
    ${heading('Reading')}<button class="toggle" data-act="toggle" data-key="big" aria-pressed="${!!s.big}">Extra large tab</button>
    ${badge ? `${heading('App icon')}<p>Show a number on the app icon when an old riff is ready to play again. ${asks ? 'The iPad asks for permission to show notifications first. The app never sends any.' : ''} The number updates when you open the app.</p><button class="toggle" data-act="toggle" data-key="badge" aria-pressed="${!!s.badge}">Number on the app icon</button>` : ''}
    ${heading('Offline')}<p data-offline>${app.offlineText()}</p>
    ${heading('About')}<p>Loud is a guitar app for beginners who like it noisy. No accounts, no ads, no tracking, and nothing leaves this device. Fonts: Archivo Black and Roboto Condensed, both under the SIL Open Font License. PDFs are shown with PDF.js by Mozilla, under the Apache License.</p></div>` };
}
