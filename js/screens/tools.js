import { book, CHORD_GROUPS } from '../data.js';
import { pretty, midiOf } from '../music.js';
import { esc, TabView } from '../draw.js';
import { store } from '../store.js';
import { dayKey } from '../review.js';
import { guitar, tapNotes } from '../audio.js';
import { TUNINGS, pitchOf, nearest } from '../pitch.js';
import { titleBand, heading, chordCard } from '../ui.js';

const nav = (here) => `<nav class="subnav" aria-label="Tools">${[['chords', 'Chords'], ['tuner', 'Tuner'], ['basics', 'Basics']].map(([r, t]) => `<a href="#/${r}" data-tab="1" class="${r === here ? 'here' : ''}">${t}</a>`).join('')}</nav>`;
export const chordsScreen = () => ({ title: 'Chords', html: titleBand('Chords', 'Tap a box to hear it') + `<div class="page">${nav('chords')}${CHORD_GROUPS.map((g) => `${heading(g.title)}<p class="soft">${esc(g.sub)}</p><div class="chordgrid wide">${book.chords.filter((c) => c.group === g.id).map((c) => chordCard(c.name, c)).join('')}</div>`).join('')}</div>` });
export function chordScreen(name) {
  const all = book.chords.filter((c) => c.name === name); if (!all.length) return null;
  const five = name.endsWith('5');
  return { title: pretty(name), html: titleBand(pretty(name), all.length > 1 ? 'Two places to play it' : '') + `<div class="page"><div class="shapes bigshapes">${all.map((c) => chordCard(name, c)).join('')}</div>
    <p>${five ? 'A power chord is just two notes, so it stays clean with loads of fuzz. Pick only the strings with a circle or a dot.' : 'Press close to the fret and keep your fingers curled. Pick the strings one at a time and fix any that buzz.'}</p>
    <p class="gap">The top line is the head of the guitar. The left string is the thickest one. An X means skip that string, and an O means play it with no finger.</p></div>` };
}

export function basicsScreen() {
  const demo = { barsPerLine: 1, bars: [{ chord: null, beats: 4, slots: 4, labels: ['d', 'd', 'd', 'd'], techniques: [], notes: [[{ string: 6, fret: 0 }], [{ string: 6, fret: 3 }], [{ string: 5, fret: 2 }], [{ string: 6, fret: 0 }, { string: 5, fret: 2 }]] }] };
  return { title: 'Basics', html: titleBand('Basics', 'Five minutes, then go play') + `<div class="page basics">${nav('basics')}
    ${heading('Hold it')}<ul class="dots"><li>Sit up and rest the guitar on your leg. Tip the neck up a little, never down.</li><li>Hold the pick between your thumb and the side of your pointer finger. Let only the tip stick out.</li><li>Fretting thumb goes behind the neck. Fingers curl and press with the tips.</li><li>Press right behind the metal fret. Too far back and it buzzes.</li></ul>
    ${heading('Read tab')}<p>Six lines for six strings. <b>The bottom line is the thickest string</b>, the one closest to your face. The number is the fret. 0 means no finger. Tap the bar to hear it.</p><div class="tabwrap" data-demo></div>
    <p>That says: thick string open, thick string fret 3, next string fret 2, then two strings at once.</p>
    ${heading('The strings')}<p>Thick to thin: <b>E A D G B E</b>. Try "Every Angry Dog Growls Before Eating."</p>
    ${heading('Make it loud')}<ul class="dots"><li>The <b>Fuzz</b> button makes the app sound like a loud amp. On a real amp, turn up the gain.</li><li>No amp? An acoustic works for everything here. Punk does not care.</li><li>Loud is fun, but keep headphones low enough to hear someone talking to you.</li></ul>
    ${heading('Is this normal?')}<ul class="dots"><li><b>Sore fingertips:</b> yes. Take breaks. They toughen up in a few weeks.</li><li><b>Buzzing notes:</b> yes. Press closer to the fret.</li><li><b>Feeling slow:</b> yes. Everyone you like was slow first.</li><li><b>Pain in your wrist or arm:</b> no. Stop, shake it out, and try again tomorrow.</li></ul>
    <p class="gap"><a class="btn main" href="#/riff/one-string-stomp">Play your first riff</a></p></div>`,
  mount(el) {
    const v = new TabView(el.querySelector('[data-demo]'), demo, { big: true, linkFor: () => '#' });
    el.querySelector('[data-demo]').onclick = (e) => { e.stopPropagation(); tapNotes(demo.bars[0].notes.map((n) => n.map((x) => ({ ...x, midi: midiOf(x.string, x.fret) }))), { gap: 0.6, onStep: (i) => (i < 0 ? v.clear() : v.mark(0, i, true)) }); };
    return { destroy: () => v.destroy() };
  } };
}

export function tunerScreen() {
  const t = TUNINGS.find((x) => x.id === store.settings.tuning) || TUNINGS[0];
  return { title: 'Tuner', html: titleBand('Tuner', 'Do this first, every time') + `<div class="page tuner">${nav('tuner')}
    <div class="tn-box" data-state="off"><p class="tn-note" aria-live="polite">?</p><div class="tn-dial" aria-hidden="true"><i class="tn-mid"></i><i class="tn-needle"></i></div><p class="tn-say" role="status">Tap Listen, then pick one string</p><button class="btn main tn-go">Listen</button></div>
    <div class="tn-strings">${t.notes.map((n, i) => `<button data-i="${i}" aria-label="Hear string ${6 - i}, ${n}"><b>${n}</b><small>${i === 0 ? 'thickest' : i === 5 ? 'thinnest' : '&nbsp;'}</small></button>`).join('')}</div>
    <p class="soft">The microphone is only used to work out the note. Nothing is recorded or sent. You can also tap a string to hear it and match it by ear.</p>
    ${heading('Tuning')}<div class="tn-kinds">${TUNINGS.map((x) => `<button class="btn${x === t ? ' main' : ''}" data-t="${x.id}" aria-pressed="${x === t}">${x.name}</button>`).join('')}</div><p class="soft gap tn-why">${esc(t.why)}</p></div>`,
  mount(el, app) {
    const $ = (s) => el.querySelector(s), box = $('.tn-box'), note = $('.tn-note'), say = $('.tn-say'), needle = $('.tn-needle'), go = $('.tn-go'), strings = [...el.querySelectorAll('.tn-strings button')];
    let stream = null, source = null, node = null, timer = null, gone = false, held = 0, last = null, smooth = [];
    const ok = new Set();
    const stop = () => {
      clearInterval(timer); timer = null; source?.disconnect(); node?.disconnect(); source = node = null; stream?.getTracks().forEach((x) => x.stop()); stream = null; guitar.mic = false;
      if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch { /* older Safari */ }
      if (!gone) { box.dataset.state = 'off'; go.textContent = 'Listen'; }
    };
    const listen = () => {
      const buf = new Float32Array(4096);
      timer = setInterval(() => {
        node.getFloatTimeDomainData(buf); const hz = pitchOf(buf, guitar.ctx.sampleRate);
        if (!hz) { smooth = []; held = 0; return; } // leave the last answer up while the string fades
        const n = nearest(hz, t); if (n.index !== last) { smooth = []; held = 0; } last = n.index;
        smooth.push(n.cents); if (smooth.length > 5) smooth.shift();
        const cents = [...smooth].sort((a, b) => a - b)[smooth.length >> 1], good = Math.abs(cents) <= 5;
        note.textContent = t.notes[n.index]; needle.style.left = `${50 + Math.max(-46, Math.min(46, cents))}%`;
        box.dataset.state = good ? 'good' : 'on';
        say.textContent = good ? 'In tune!' : Math.abs(cents) > 100 ? (cents < 0 ? 'Way too low. Tighten it slowly' : 'Way too high. Loosen it') : cents < 0 ? 'Too low. Tighten it' : 'Too high. Loosen it a little';
        strings.forEach((b, i) => b.classList.toggle('now', i === n.index));
        held = good ? held + 1 : 0;
        if (held === 6) { ok.add(n.index); strings[n.index].classList.add('good'); if (ok.size === 6) store.set({ tuned: dayKey() }); }
        if (good && ok.size === 6) say.textContent = 'All six in tune. Go make noise!';
      }, 70);
    };
    go.onclick = async () => {
      if (stream) { stop(); say.textContent = 'Tap Listen, then pick one string'; return; }
      if (!navigator.mediaDevices?.getUserMedia) { say.textContent = 'This browser cannot use the microphone. Tap a string below and match it by ear.'; return; }
      go.disabled = true;
      try {
        guitar.mic = true; await guitar.wake();
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        if (gone) { s.getTracks().forEach((x) => x.stop()); guitar.mic = false; return; }
        stream = s; node = guitar.ctx.createAnalyser(); node.fftSize = 4096; source = guitar.ctx.createMediaStreamSource(s); source.connect(node); // kept, or Safari may drop the microphone
        box.dataset.state = 'on'; go.textContent = 'Stop'; say.textContent = 'Pick one string'; listen();
      } catch (e) { stop(); say.textContent = e.name === 'NotAllowedError' ? 'The microphone is off for this app. You can allow it in the iPad settings, or tap a string below and match it by ear.' : 'The microphone did not start. Tap a string below and match it by ear.'; }
      go.disabled = false;
    };
    strings.forEach((b, i) => { b.onclick = () => { tapNotes([[{ string: 6 - i, fret: 0, midi: t.midi[i] }]]); b.classList.add('ring'); setTimeout(() => b.classList.remove('ring'), 400); if (!stream) { ok.add(i); if (ok.size === 6) store.set({ tuned: dayKey() }); } }; });
    el.querySelector('.tn-kinds').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b && b.dataset.t !== t.id) { store.set({ tuning: b.dataset.t }, true); app.redraw(); } };
    const hide = () => { if (document.hidden && stream) { stop(); say.textContent = 'Tap Listen, then pick one string'; } };
    document.addEventListener('visibilitychange', hide);
    return { destroy() { gone = true; stop(); document.removeEventListener('visibilitychange', hide); } };
  } };
}
