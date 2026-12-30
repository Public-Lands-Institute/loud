// Sound: the guitar, the click and the clock that keeps them in time. No screen code here.
import { pluck, freqOf } from './pluck.js';
import { slotBeat } from './music.js';
import { drumKit, beatFor } from './drums.js';

class Guitar {
  constructor() { this.ctx = null; this.cache = new Map(); this.voices = { play: {}, lead: {}, bass: {}, tap: {} }; this.live = { play: new Set(), lead: new Set(), bass: new Set(), tap: new Set() }; }

  // Must be called from a tap the first time, or Safari stays silent.
  wake() {
    if (navigator.audioSession) { try { navigator.audioSession.type = this.mic ? 'play-and-record' : 'playback'; } catch { /* older Safari */ } }
    if (!this.ctx) this.build();
    if (this.ctx.state !== 'running') return this.ctx.resume();
    return Promise.resolve();
  }
  build() {
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const node = (type, props) => { const n = ctx.createBiquadFilter(); n.type = type; for (const k in props) n[k].value = props[k]; return n; };
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -10; limit.ratio.value = 5; limit.attack.value = 0.004; limit.release.value = 0.2;
    const room = ctx.createConvolver(), wet = ctx.createGain();
    const len = Math.floor(ctx.sampleRate * 0.9), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < len; i++) { l += 0.35 * (Math.random() * 2 - 1 - l); d[i] = l * Math.exp((-6 * i) / len); } }
    room.buffer = ir; wet.gain.value = 0.16;
    // Everything meets here. Four layers at full volume are held back and rounded off, so they get dense but never crackle.
    const glue = ctx.createDynamicsCompressor(), round = this.final = ctx.createWaveShaper(); glue.threshold.value = -4; glue.knee.value = 4; glue.ratio.value = 20; glue.attack.value = 0.002; glue.release.value = 0.12;
    round.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 2, a = Math.abs(x); return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); });
    const half = ctx.createGain(); half.gain.value = 0.42; glue.connect(half); half.connect(round); round.connect(ctx.destination);
    limit.connect(glue); this.out = limit; room.connect(wet); wet.connect(limit);
    // One amp for each layer. Two guitars pushed through the same distortion turn to mud, so each gets its own.
    const curve = (push) => Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * push; return Math.tanh(x + 0.15) - Math.tanh(0.15); });
    const strip = (body, front, back, drive, level) => {
      const input = ctx.createGain(), clean = ctx.createGain(), fuzz = ctx.createGain(), out = ctx.createGain(), push = ctx.createGain(), clip = ctx.createWaveShaper();
      push.gain.value = drive; clip.oversample = '4x'; clip.curve = curve(6); fuzz.gain.value = 0;
      [input, ...body, clean, out].reduce((a, b) => (a.connect(b), b)); [input, ...front, push, clip, ...back, fuzz, out].reduce((a, b) => (a.connect(b), b));
      const send = ctx.createGain(); clean.connect(send); send.connect(room); out.connect(limit); return { input, clean, fuzz, out, send, level };
    };
    const wood = () => [node('highpass', { frequency: 65, Q: 0.6 }), node('peaking', { frequency: 110, Q: 1.4, gain: 3.5 }), node('peaking', { frequency: 215, Q: 1.6, gain: 3 }), node('peaking', { frequency: 2400, Q: 0.9, gain: 1.5 }), node('highshelf', { frequency: 5000, gain: -6 })];
    const cab = (mid) => [node('highpass', { frequency: 80, Q: 0.7 }), node('peaking', { frequency: 750, Q: 0.8, gain: mid }), node('peaking', { frequency: 2200, Q: 1, gain: 4 }), node('lowpass', { frequency: 4200, Q: 0.8 }), node('lowpass', { frequency: 5200, Q: 0.6 })];
    this.strips = {
      play: strip(wood(), [node('highpass', { frequency: 110, Q: 0.7 })], cab(-3), 16, 0.19),
      lead: strip(wood(), [node('highpass', { frequency: 180, Q: 0.7 })], cab(3), 18, 0.17),
      bass: strip([node('highpass', { frequency: 32, Q: 0.6 }), node('peaking', { frequency: 85, Q: 0.9, gain: 4 }), node('peaking', { frequency: 700, Q: 0.9, gain: 3 }), node('lowpass', { frequency: 2600, Q: 0.6 })], [node('highpass', { frequency: 40, Q: 0.6 })], [node('lowpass', { frequency: 1800, Q: 0.7 })], 5, 0.26),
    };
    const kit = this.kit = ctx.createGain(), kitLimit = ctx.createDynamicsCompressor(); kitLimit.threshold.value = -8; kitLimit.ratio.value = 4; kitLimit.attack.value = 0.002; kitLimit.release.value = 0.1;
    kit.connect(kitLimit); kitLimit.connect(glue); this.drums = drumKit(ctx);
    this.bus = { click: ctx.createGain() }; this.bus.click.connect(ctx.destination);
    for (const k of ['play', 'lead', 'bass', 'tap']) { this.bus[k] = ctx.createGain(); this.bus[k].gain.value = 0.75; if (k !== 'tap') this.bus[k].connect(this.strips[k].input); }
    this.tapTo(this.tapLayer || 'play'); this.setVolumes(this.volumes);
    this.setGuitar(this.guitarOn ?? true, true); this.setBeat(this.beat ?? 'drums', true); for (const k of ['play', 'lead', 'bass']) this.setFuzz(!!this.fuzz?.[k], true, k);
  }
  setGuitar(on, now) { this.guitarOn = on; if (this.ctx) this.bus.play.gain.setTargetAtTime(on ? 0.75 : 0, this.ctx.currentTime, now ? 0.001 : 0.02); }
  setFuzz(on, now, layer = 'play') {
    (this.fuzz ||= {})[layer] = on; if (layer === 'play') this.fuzzOn = on; if (!this.ctx) return;
    const s = this.strips[layer], t = this.ctx.currentTime, k = now ? 0.001 : 0.02; s.clean.gain.setTargetAtTime(on ? 0 : 1, t, k); s.fuzz.gain.setTargetAtTime(on ? s.level : 0, t, k);
  }
  // Loudness of each layer, where 1 is normal. Nothing given puts them all back.
  setVolumes(v = null) { this.volumes = v; if (!this.ctx) return; const t = this.ctx.currentTime; for (const k of ['play', 'lead', 'bass']) for (const g of [this.strips[k].out, this.strips[k].send]) g.gain.setTargetAtTime(v ? v[k] : 1, t, 0.02); this.kitGain(); }
  kitGain(now) { if (this.ctx) this.kit.gain.setTargetAtTime(this.beat === 'drums' ? 0.75 * (this.volumes ? this.volumes.drums : 1) : 0, this.ctx.currentTime, now ? 0.001 : 0.02); }
  // Which amp a tapped note is heard through.
  tapTo(layer) { this.tapLayer = layer; if (!this.ctx) return; this.bus.tap.disconnect(); this.bus.tap.connect(this.strips[layer].input); }
  // What keeps time: 'drums', 'click' or 'off'.
  setBeat(beat, now) { this.beat = beat; this.setClick(beat === 'click', now); this.kitGain(now); }
  hit(what, when, vel, ch = 'play') {
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = this.drums[what]; gain.gain.value = vel; src.connect(gain); gain.connect(this.kit); src.start(when);
    const v = { src, gain, when }; this.live[ch].add(v); src.onended = () => this.live[ch].delete(v);
  }
  setClick(on, now) { this.clickOn = on; if (this.ctx) this.bus.click.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, now ? 0.001 : 0.02); }

  buffer(midi, soft) {
    const key = midi + (soft ? 's' : '');
    if (!this.cache.has(key)) {
      const d = pluck(midi, this.ctx.sampleRate, soft);
      const b = this.ctx.createBuffer(1, d.length, this.ctx.sampleRate);
      b.getChannelData(0).set(d);
      this.cache.set(key, b);
    }
    return this.cache.get(key);
  }
  // A note rings until the same string is played again.
  note(ch, n, when, vel) {
    const ctx = this.ctx, prev = this.voices[ch][n.string];
    if (prev) {
      if (n.slideFrom !== null && n.slideFrom !== undefined) {
        const start = Math.max(prev.when + 0.02, when - 0.08);
        prev.src.playbackRate.setValueAtTime(1, start);
        prev.src.playbackRate.linearRampToValueAtTime(freqOf(n.midi) / freqOf(n.slideFrom), when);
      }
      prev.gain.gain.setTargetAtTime(0, when, n.soft ? 0.015 : 0.006);
      prev.src.stop(when + 0.15);
    }
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = this.buffer(n.midi, n.soft);
    gain.gain.setValueAtTime(vel * (n.soft ? 0.6 : 1), when);
    if (n.mute) { // a palm mute: the side of the hand kills the ring and the sparkle
      const dull = ctx.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 900; src.connect(dull); dull.connect(gain);
      gain.gain.setTargetAtTime(0, when + 0.035, 0.045);
    } else src.connect(gain);
    gain.connect(this.bus[ch]);
    src.start(when);
    const v = { src, gain, when };
    this.voices[ch][n.string] = v; this.live[ch].add(v);
    src.onended = () => this.live[ch].delete(v);
  }
  step(ch, s, when) {
    if (s.hush) { this.hush(ch, when); return; }
    if (s.slap) { this.slap(ch, when, s.vel); return; }
    const order = [...s.notes].sort((a, b) => (s.up ? a.string - b.string : b.string - a.string));
    order.forEach((n, i) => this.note(ch, n, when + i * s.spread, s.vel * (n.gain ?? 1)));
  }
  slap(ch, when, vel) {
    this.hush(ch, when);
    const ctx = this.ctx;
    if (!this.slapBuf) {
      const len = Math.floor(ctx.sampleRate * 0.09); this.slapBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.slapBuf.getChannelData(0); let l = 0;
      for (let i = 0; i < len; i++) { l += 0.3 * (Math.random() * 2 - 1 - l); d[i] = l * Math.exp((-7 * i) / len) * 1.6; }
    }
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = this.slapBuf; g.gain.value = vel; src.connect(g); g.connect(this.bus[ch]); src.start(when);
    const v = { src, gain: g, when }; this.live[ch].add(v); src.onended = () => this.live[ch].delete(v);
  }
  hush(ch, when) {
    for (const v of Object.values(this.voices[ch])) { v.gain.gain.setTargetAtTime(0, when, 0.01); v.src.stop(when + 0.1); }
    this.voices[ch] = {};
  }
  // Stop everything on a channel now, including notes already queued.
  stop(ch) {
    if (!this.ctx) return;
    if (ch === 'play') { this.stop('lead'); this.stop('bass'); }
    const t = this.ctx.currentTime;
    for (const v of this.live[ch]) { v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, 0.03); v.src.stop(t + 0.2); }
    this.voices[ch] = {};
  }
  click(when, level) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = level === 2 ? 1760 : level === 1 ? 1175 : 880;
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(level === 2 ? 0.9 : level === 1 ? 0.6 : 0.22, when + 0.001);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
    o.connect(g); g.connect(this.countBus || this.bus.click); o.start(when); o.stop(when + 0.06);
    const v = { src: o, gain: g, when }; this.live.play.add(v); o.onended = () => this.live.play.delete(v);
  }
}
export const guitar = new Guitar();

// Short sounds for taps on notes, chord boxes and scales.
let tapRun = 0;
export async function tapNotes(groups, { gap = 0, spread = 0, onStep = null, vel = 0.7 } = {}) {
  const run = ++tapRun;
  await guitar.wake();
  if (run !== tapRun) return;
  guitar.stop('tap');
  const t0 = guitar.ctx.currentTime + 0.05;
  groups.forEach((notes, i) => guitar.step('tap', { notes, spread, vel, up: false }, t0 + i * gap));
  if (!onStep) return;
  const watch = () => {
    if (run !== tapRun) return onStep(-1);
    const i = Math.floor((guitar.ctx.currentTime - t0) / gap);
    if (i >= groups.length) return onStep(-1);
    if (i >= 0) onStep(i);
    requestAnimationFrame(watch);
  };
  watch();
}
export function stopTaps() { tapRun++; guitar.stop('tap'); }

// The player's clock. It looks a little ahead and books every note on the audio clock, so timing never drifts.
export class Transport {
  constructor({ onStep, onCount, onEnd }) { Object.assign(this, { onStep, onCount, onEnd }); this.playing = false; this.bpm = 80; this.loop = true; this.range = null; this.session = 0; }

  async start(song, from = null) {
    this.halt();
    const session = ++this.session;
    stopTaps();
    this.playing = true;
    await guitar.wake();
    if (session !== this.session || !this.playing) return;
    this.song = song;
    for (const b of song.bars) for (const s of b.steps) if (s) for (const n of s.notes) guitar.buffer(n.midi, n.soft);
    if (song.layered) for (const b of song.bars) for (const e of b.events) if (e.step) for (const n of e.step.notes) guitar.buffer(n.midi, n.soft);
    const [a] = this.span();
    this.bar = from ?? a; this.slot = 0; this.counting = true; this.ended = null; this.queue = [];
    this.time = guitar.ctx.currentTime + 0.12;
    this.timer = setInterval(() => this.fill(), 25);
    this.fill();
    const draw = () => { if (!this.playing || session !== this.session) return; this.show(); this.raf = requestAnimationFrame(draw); };
    draw();
  }
  span() { return this.range || [0, this.song.bars.length - 1]; }
  fill() {
    const now = guitar.ctx.currentTime;
    if (this.ended !== null) { if (now >= this.ended) { this.playing = false; clearInterval(this.timer); this.onEnd(); } return; }
    // If the iPad paused us for a while, carry on from now instead of rushing to catch up.
    if (this.time < now - 0.05) this.time = now + 0.05;
    const ahead = document.hidden ? 1.6 : 0.2;
    while (this.ended === null && this.time < now + ahead) this.book();
  }
  book() {
    const b = this.song.bars[this.bar], per = b.slots / b.beats, t = this.time, i = this.slot;
    const onBeat = i % per === 0, pulse = this.song.compound && b.slots % 6 === 0 && i % (b.slots / 6) === 0;
    if (onBeat || pulse) {
      if (this.counting) guitar.countBus = this.countBus();
      guitar.click(t, i === 0 ? 2 : onBeat ? 1 : 0);
      guitar.countBus = null;
      if (this.counting) this.queue.push({ t, count: (this.song.compound ? i / (b.slots / 6) : i / per) + 1 });
    }
    if (!this.counting) {
      if (b.steps[i]) guitar.step('play', b.steps[i], t);
      this.queue.push({ t, bar: this.bar, slot: i, sound: !!b.steps[i] || !!this.song.layered });
    }
    const here = slotBeat(i, b), next = i + 1 === b.slots ? b.beats : slotBeat(i + 1, b);
    const secs = 60 / (this.bpm * (b.rate || 1));
    // Layered songs keep their own notes and drums, at any point in the bar.
    if (!this.counting && this.song.layered) { for (const e of b.events) if (e.beat >= here - 1e-6 && e.beat < next - 1e-6) { const w = t + (e.beat - here) * secs; if (e.drum) guitar.hit(e.drum, w, e.vel); else guitar.step(e.layer, e.step, w); } }
    else if (!this.counting) for (const [beat, what, vel] of beatFor(this.song, b)) if (beat >= here - 1e-6 && beat < next - 1e-6) guitar.hit(what, t + (beat - here) * secs, vel);
    this.time += (next - here) * secs;
    if (++this.slot < b.slots) return;
    this.slot = 0;
    if (this.counting) { this.counting = false; return; }
    const [first, last] = this.span();
    if (this.bar === last || this.bar >= this.song.bars.length - 1) {
      if (this.loop) this.bar = first; else this.ended = this.time;
    } else this.bar++;
  }
  // The count-in is always heard, even when the click is switched off.
  countBus() {
    if (!this._count) { this._count = guitar.ctx.createGain(); this._count.gain.value = 0.5; this._count.connect(guitar.ctx.destination); }
    return this._count;
  }
  show() {
    const now = guitar.ctx.currentTime - (guitar.ctx.outputLatency || 0);
    let step = null, count = null;
    while (this.queue.length && this.queue[0].t <= now) { const q = this.queue.shift(); if (q.count) count = q.count; else { count = null; if (q.sound || q.slot === 0) step = q; } }
    if (count) this.onCount(count);
    if (step) this.onStep(step.bar, step.slot, step.sound);
  }
  halt() { this.session++; this.playing = false; clearInterval(this.timer); cancelAnimationFrame(this.raf); }
  stop() { this.halt(); guitar.stop('play'); }
}
