// The play bar: buttons, tempo, looping, and keeping the page in step with the sound.
import { Transport, guitar } from './audio.js';
import { store } from './store.js';
import { dayKey } from './review.js';

const icon = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${d}</svg>`;
const PLAY = icon('<path d="M6 3l15 9-15 9z" fill="currentColor"/>'), STOP = icon('<rect x="5" y="5" width="14" height="14" fill="currentColor"/>');
export const PLAY_ICON = PLAY;
const line = (d) => icon(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`);
const FULL = line('M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5'), SMALL = line('M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5');

export class Player {
  // view needs mark, clear and setRange. onTempo is told about every change so the last tempo is remembered.
  constructor(dock, { song, view, id, tempo, scroller, onTempo, log = true, fuzz = true, layers = false }) {
    Object.assign(this, { dock, song, view, id, scroller, onTempo, log, layers });
    this.range = null; this.picking = null; this.lock = null;
    this.clock = new Transport({
      onStep: (b, s, sound) => { this.count(null); const line = view.mark(b, s, sound); if (line) this.follow(line); },
      onCount: (n) => this.count(n), onEnd: () => this.finished(),
    });
    this.clock.bpm = tempo; this.clock.loop = store.settings.loop;
    guitar.setGuitar(layers || store.settings.guitar); if (layers) { guitar.setBeat('drums'); guitar.setClick(!!store.settings.click); } else guitar.setBeat(store.settings.beat);
    this.fuzzKey = id; if (!layers) guitar.setFuzz(store.settings.fuzz[id] ?? fuzz);
    dock.hidden = false;
    dock.innerHTML = `
      <button class="p-play" data-p="play" aria-label="Play">${PLAY}</button>
      <div class="p-tempo"><button data-p="slower" aria-label="5 bpm slower">&minus;5</button>
        <label class="p-slide"><span class="p-bpm"></span><input type="range" min="30" max="200" step="1" aria-label="Tempo in beats per minute"></label>
        <button data-p="faster" aria-label="5 bpm faster">+5</button></div>
      <div class="p-tog"><button data-p="loop" aria-pressed="false">Loop</button><button data-p="bars">Pick bars</button>${layers ? '<button data-p="click" aria-pressed="false">Click</button>' : '<button data-p="beat"></button><button data-p="guitar" aria-pressed="false">Guitar</button><button data-p="fuzz" aria-pressed="false">Fuzz</button>'}<button class="p-full" data-p="full" aria-pressed="false" aria-label="Full screen">${FULL}</button></div>`;
    this.q = (n) => dock.querySelector(`[data-p="${n}"]`);
    this.slider = dock.querySelector('input'); this.bpmText = dock.querySelector('.p-bpm');
    this.slider.oninput = () => this.setTempo(+this.slider.value);
    dock.onclick = (e) => { const b = e.target.closest('[data-p]'); if (b) this.press(b.dataset.p); };
    this.onVisible = () => { if (!document.hidden && this.clock.playing) { this.keepAwake(); if (guitar.ctx.state !== 'running') this.stop(); } };
    document.addEventListener('visibilitychange', this.onVisible);
    this.setTempo(tempo, true); this.paint();
  }
  get tempo() { return this.clock.bpm; }
  press(what) {
    if (what === 'play') return this.clock.playing ? this.stop() : this.play();
    if (what === 'slower') this.setTempo(this.clock.bpm - 5);
    if (what === 'faster') this.setTempo(this.clock.bpm + 5);
    if (what === 'loop') { this.clock.loop = !this.clock.loop; store.set({ loop: this.clock.loop }, true); }
    if (what === 'beat') { guitar.setBeat({ drums: 'click', click: 'off' }[guitar.beat] || 'drums'); store.set({ beat: guitar.beat }, true); }
    if (what === 'click') { guitar.setClick(!guitar.clickOn); store.set({ click: guitar.clickOn }, true); }
    if (what === 'fuzz') { guitar.setFuzz(!guitar.fuzzOn); store.set({ fuzz: { ...store.settings.fuzz, [this.fuzzKey]: guitar.fuzzOn } }, true); }
    if (what === 'guitar') { guitar.setGuitar(!guitar.guitarOn); store.set({ guitar: guitar.guitarOn }, true); }
    if (what === 'full') store.set({ full: !store.settings.full }, true);
    if (what === 'bars') { if (this.range || this.picking !== null) this.setRange(null); else { this.picking = 'first'; } }
    this.paint();
  }
  setTempo(bpm, quiet) {
    this.clock.bpm = Math.max(30, Math.min(200, Math.round(bpm)));
    this.slider.value = this.clock.bpm; this.slider.style.setProperty('--at', ((this.clock.bpm - 30) / 170) * 100 + '%');
    this.bpmText.textContent = this.clock.bpm + ' bpm';
    if (!quiet) this.onTempo(this.clock.bpm);
  }
  setRange(range) {
    this.range = range; this.picking = null; this.clock.range = range; this.view.setRange(range);
    if (range) { this.clock.loop = true; if (this.clock.playing && (this.clock.bar < range[0] || this.clock.bar > range[1])) this.play(range[0]); }
    this.paint();
  }
  tapBar(n) {
    if (this.picking === 'first') { this.picking = n; this.view.setRange(null, n); this.paint(); return; }
    if (typeof this.picking === 'number') { this.setRange([Math.min(this.picking, n), Math.max(this.picking, n)]); return; }
    if (this.range && (n < this.range[0] || n > this.range[1])) this.setRange(null);
    this.play(n);
  }
  play(from = null) {
    this.bank();
    guitar.stop && guitar.stop('play');
    this.view.clear();
    this.started = Date.now();
    const line = this.view.lineOf?.(from ?? this.range?.[0] ?? 0); if (line) this.follow(line);
    const go = this.clock.start(this.song, from);
    this.keepAwake(); this.paint();
    return go;
  }
  stop() { this.clock.stop(); this.finished(); }
  finished() { this.view.clear(); this.count(null); this.bank(); this.sleepOk(); this.paint(); }
  // Add what was played to the practice log once it is more than a quick listen.
  bank() {
    if (!this.started) return;
    const seconds = Math.round((Date.now() - this.started) / 1000); this.started = null;
    if (this.log && seconds >= 10) store.addLog({ id: this.id, day: dayKey(), time: Date.now(), bpm: this.clock.bpm, seconds });
  }
  count(n) { if (this.counted === n) return; this.counted = n; const b = this.q('play'); if (n) b.innerHTML = `<span class="p-count">${n}</span>`; else b.innerHTML = this.clock.playing ? STOP : PLAY; }
  // Keeps the whole tab in view when it fits on the screen, or else the line being played.
  follow(line) {
    const box = this.scroller.getBoundingClientRect(), all = line.closest('.tabwrap')?.getBoundingClientRect();
    const r = all && all.height <= box.height - 24 ? all : line.getBoundingClientRect();
    if (r.top < box.top + 8 || r.bottom > box.bottom - 8) this.scroller.scrollBy({ top: r.top - box.top - 16, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  async keepAwake() {
    try { if (navigator.wakeLock && !this.lock) { this.lock = await navigator.wakeLock.request('screen'); this.lock.onrelease = () => { this.lock = null; }; if (!this.clock.playing) this.sleepOk(); } } catch { this.lock = null; }
  }
  sleepOk() { if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; } }
  paint() {
    const on = this.clock.playing, p = this.q('play');
    if (!this.counted) p.innerHTML = on ? STOP : PLAY;
    p.setAttribute('aria-label', on ? 'Stop' : 'Play'); p.classList.toggle('on', on);
    this.q('loop').setAttribute('aria-pressed', this.clock.loop);
    if (this.layers) this.q('click').setAttribute('aria-pressed', guitar.clickOn); else {
      this.q('guitar').setAttribute('aria-pressed', guitar.guitarOn); this.q('fuzz').setAttribute('aria-pressed', guitar.fuzzOn);
      const k = this.q('beat'); k.textContent = { drums: 'Drums', click: 'Click', off: 'No beat' }[guitar.beat]; k.setAttribute('aria-pressed', guitar.beat !== 'off'); k.setAttribute('aria-label', `Beat: ${k.textContent}. Tap to change.`);
    }
    // Full screen practice hides the bars at the top and bottom, only while a player is open.
    const full = !!store.settings.full, f = this.q('full');
    document.body.classList.toggle('full', full); f.innerHTML = full ? SMALL : FULL;
    f.setAttribute('aria-pressed', full); f.setAttribute('aria-label', full ? 'Leave full screen' : 'Full screen');
    const b = this.q('bars'), r = this.range;
    b.textContent = this.picking === 'first' ? 'Tap first bar' : typeof this.picking === 'number' ? 'Tap last bar' : r ? (r[0] === r[1] ? `Bar ${r[0] + 1} ×` : `Bars ${r[0] + 1} to ${r[1] + 1} ×`) : 'Pick bars';
    b.classList.toggle('hot', this.picking !== null || !!r);
  }
  destroy() {
    this.clock.stop(); this.bank(); this.sleepOk(); this.view.destroy && this.view.destroy();
    document.removeEventListener('visibilitychange', this.onVisible);
    for (const k of ['play', 'lead', 'bass']) guitar.setFuzz(false, false, k); guitar.setVolumes(); guitar.tapTo('play'); document.body.classList.remove('full'); this.dock.hidden = true; this.dock.innerHTML = ''; this.dock.onclick = null;
  }
}
