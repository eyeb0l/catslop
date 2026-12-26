// All sound is synthesised here with Web Audio: there are no audio files.
import { clamp, rand } from '../util.js';

const MUSIC_DEFAULT = 0.7;
const SFX_DEFAULT = 0.8;

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.musicVolume = MUSIC_DEFAULT;
    this.sfxVolume = SFX_DEFAULT;
    this.listener = { x: 0, z: 0, fx: 0, fz: 1 };
    this.cool = {};
    this.loops = {};
  }

  get ready() {
    return this.ctx && this.ctx.state === 'running';
  }

  /** Must be called from a key or click the first time. */
  unlock() {
    if (!this.ctx) this.build();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  build() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = (this.ctx = new Ctx());
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 1.5;
    this.master.connect(comp);
    this.sfx = ctx.createGain();
    this.music = ctx.createGain();
    this.sfx.connect(this.master);
    this.music.connect(this.master);
    // Each category has its own way into the reverb, so its slider covers both.
    this.musicSend = ctx.createGain();
    this.sfxSend = ctx.createGain();
    this.setVolumes(this.musicVolume, this.sfxVolume);

    // A small room, made from decaying noise.
    const len = (ctx.sampleRate * 1.3) | 0;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    this.verb = ctx.createConvolver();
    this.verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    this.verb.connect(wet);
    wet.connect(this.master);
    this.musicSend.connect(this.verb);
    this.sfxSend.connect(this.verb);

    this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  setVolumes(music, sfx) {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(music * 0.55, this.ctx.currentTime, 0.05);
    this.sfx.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.05);
    // Unity at the default settings.
    this.musicSend.gain.setTargetAtTime(music / MUSIC_DEFAULT, this.ctx.currentTime, 0.05);
    this.sfxSend.gain.setTargetAtTime(sfx / SFX_DEFAULT, this.ctx.currentTime, 0.05);
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  /** Loudness and stereo position for something happening at a point. */
  place(pos) {
    if (!pos) return { gain: 1, pan: 0 };
    const l = this.listener;
    const dx = pos.x - l.x, dz = pos.z - l.z;
    const d = Math.hypot(dx, dz);
    // Camera forward is (fx, fz); right is (-fz, fx).
    const pan = d > 0.1 ? clamp((dx * -l.fz + dz * l.fx) / d, -1, 1) * 0.75 : 0;
    return { gain: clamp(1.4 / (1 + d * 0.28), 0.12, 1), pan };
  }

  out(pan, verb, bus) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    let tail = g;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      tail = p;
    }
    tail.connect(bus || this.sfx);
    if (verb) {
      const send = ctx.createGain();
      send.gain.value = verb;
      tail.connect(send);
      send.connect(bus === this.music ? this.musicSend : this.sfxSend);
    }
    return g;
  }

  tone({ freq, type = 'sine', at = 0, dur = 0.2, peak = 0.2, attack = 0.005, slide, pan = 0, verb = 0, bus, detune = 0 }) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.value = detune;
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    const g = this.out(pan, verb, bus);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise({ at = 0, dur = 0.2, peak = 0.2, type = 'lowpass', freq = 1000, q = 0.7, slide, attack = 0.004, pan = 0, verb = 0, bus, rate = 1 }) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
    const g = this.out(pan, verb, bus);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    src.start(t, Math.random() * 1.2);
    src.stop(t + dur + 0.02);
  }

  throttle(key, seconds) {
    const now = performance.now();
    if ((this.cool[key] || 0) > now) return true;
    this.cool[key] = now + seconds * 1000;
    return false;
  }

  /** A voice: a buzzy source through two moving vowel formants. */
  voice({ pitch, dur, vowels, peak = 0.2, at = 0, pan = 0, verb = 0.12, type = 'sawtooth', rough = 0 }) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    pitch.forEach(([k, f], i) => (i ? osc.frequency.linearRampToValueAtTime(f, t + k * dur) : osc.frequency.setValueAtTime(f, t)));
    const out = this.out(pan, verb);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.06, dur * 0.25));
    out.gain.setValueAtTime(peak, t + dur * 0.65);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = rough ? 38 : 6.5;
    lfoGain.gain.value = rough ? pitch[0][1] * rough : pitch[0][1] * 0.012;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    for (let band = 0; band < 2; band++) {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = band ? 7 : 4;
      vowels.forEach(([k, ...freqs], i) => (i ? f.frequency.linearRampToValueAtTime(freqs[band], t + k * dur) : f.frequency.setValueAtTime(freqs[band], t)));
      const g = ctx.createGain();
      g.gain.value = band ? 1.5 : 2.2;
      osc.connect(f);
      f.connect(g);
      g.connect(out);
    }
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);
  }

  // ---- The cat ----

  meow(kind = 'meow') {
    const v = rand(0.92, 1.1);
    if (kind === 'mrrp') {
      this.voice({ pitch: [[0, 420 * v], [1, 720 * v]], dur: 0.24, vowels: [[0, 420, 1400], [1, 700, 2100]], peak: 0.13, rough: 0.09 });
    } else if (kind === 'yowl') {
      this.voice({ pitch: [[0, 520 * v], [0.25, 980 * v], [1, 430 * v]], dur: 0.85, vowels: [[0, 500, 1900], [0.3, 1100, 2300], [1, 500, 900]], peak: 0.32, rough: 0.03 });
    } else {
      this.voice({ pitch: [[0, 530 * v], [0.35, 780 * v], [1, 470 * v]], dur: rand(0.48, 0.66), vowels: [[0, 380, 2400], [0.4, 950, 1700], [1, 480, 900]], peak: 0.2 });
    }
  }

  hiss() {
    this.noise({ dur: 0.55, peak: 0.22, type: 'highpass', freq: 2600, attack: 0.03 });
  }

  step(surface, speed, pan = 0) {
    if (this.throttle('step', 0.07)) return;
    const v = 0.05 + Math.min(0.12, speed * 0.03);
    const freq = { soft: 420, tile: 1500, wood: 900 }[surface] || 900;
    this.noise({ dur: 0.045, peak: v, freq: freq * rand(0.85, 1.2), pan });
  }

  jump() {
    this.noise({ dur: 0.18, peak: 0.16, type: 'bandpass', freq: 500, slide: 1800, q: 1.2 });
  }

  land(impact) {
    const k = clamp(impact / 5, 0.2, 1);
    this.tone({ freq: 130, slide: 55, dur: 0.13, peak: 0.22 * k });
    this.noise({ dur: 0.1, peak: 0.13 * k, freq: 650 });
  }

  swat() {
    this.noise({ dur: 0.13, peak: 0.24, type: 'bandpass', freq: 1400, slide: 500, q: 1.5 });
  }

  scratch() {
    if (this.throttle('scratch', 0.1)) return;
    this.noise({ dur: 0.09, peak: 0.12, type: 'bandpass', freq: rand(1800, 3400), q: 2.5 });
  }

  /** Purring is a continuous, gently pulsing rumble. */
  purr(on) {
    if (!this.ready) return;
    if (!this.loops.purr) {
      if (!on) return;
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 190;
      f.Q.value = 5;
      const am = ctx.createGain();
      am.gain.value = 0.55;
      const lfo = ctx.createOscillator();
      lfo.type = 'square';
      lfo.frequency.value = 26;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.45;
      lfo.connect(lfoGain);
      lfoGain.connect(am.gain);
      const breath = ctx.createGain();
      breath.gain.value = 0.7;
      const slow = ctx.createOscillator();
      slow.frequency.value = 0.55;
      const slowGain = ctx.createGain();
      slowGain.gain.value = 0.3;
      slow.connect(slowGain);
      slowGain.connect(breath.gain);
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f);
      f.connect(am);
      am.connect(breath);
      breath.connect(g);
      g.connect(this.sfx);
      src.start();
      lfo.start();
      slow.start();
      this.loops.purr = { g };
    }
    this.loops.purr.g.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, on ? 0.35 : 0.12);
  }

  // ---- Things ----

  tap(sound, pos) {
    if (this.throttle(`tap-${sound}`, 0.05)) return;
    const { pan, gain } = this.place(pos);
    const f = { glass: 2400, ceramic: 1500, metal: 1100, wood: 420, plastic: 800, paper: 3000, soft: 250, squeak: 900, alarm: 1300 }[sound] || 700;
    if (sound === 'squeak') {
      this.tone({ freq: 900, slide: 1800, type: 'square', dur: 0.12, peak: 0.09 * gain, pan });
      this.tone({ freq: 1700, slide: 700, type: 'square', at: 0.12, dur: 0.16, peak: 0.07 * gain, pan });
    } else if (sound === 'paper' || sound === 'soft') {
      this.noise({ dur: 0.09, peak: 0.09 * gain, freq: f, pan });
    } else {
      this.tone({ freq: f * rand(0.95, 1.08), dur: 0.11, peak: 0.1 * gain, type: 'triangle', pan, verb: 0.1 });
      this.noise({ dur: 0.04, peak: 0.07 * gain, freq: f * 2.2, type: 'bandpass', pan });
    }
  }

  crash(sound, pos, broke, weight = 1) {
    const { pan, gain } = this.place(pos);
    const g = gain * clamp(weight, 0.4, 1.3);
    if (sound === 'glass') {
      this.noise({ dur: broke ? 0.3 : 0.08, peak: 0.34 * g, type: 'highpass', freq: 3200, pan, verb: 0.3 });
      const n = broke ? 13 : 3;
      for (let i = 0; i < n; i++) this.tone({ freq: rand(2100, 7200), at: rand(0, broke ? 0.34 : 0.05), dur: rand(0.08, 0.36), peak: 0.07 * g, pan, verb: 0.35 });
    } else if (sound === 'ceramic') {
      this.noise({ dur: broke ? 0.28 : 0.08, peak: 0.36 * g, type: 'bandpass', freq: 1900, q: 0.8, pan, verb: 0.25 });
      const n = broke ? 9 : 2;
      for (let i = 0; i < n; i++) this.tone({ freq: rand(700, 3100), type: 'triangle', at: rand(0, broke ? 0.24 : 0.02), dur: rand(0.06, 0.22), peak: 0.1 * g, pan, verb: 0.25 });
      this.tone({ freq: 160, slide: 70, dur: 0.16, peak: 0.2 * g, pan });
    } else if (sound === 'metal' || sound === 'alarm') {
      for (const [m, v] of [[1, 0.13], [2.76, 0.08], [5.4, 0.05], [8.9, 0.03]]) this.tone({ freq: 410 * m * rand(0.97, 1.03), dur: 0.8 / Math.sqrt(m), peak: v * g, pan, verb: 0.3 });
      this.noise({ dur: 0.06, peak: 0.2 * g, freq: 3500, pan });
      if (sound === 'alarm') this.alarm(pos);
    } else if (sound === 'wood') {
      this.tone({ freq: 190, slide: 80, dur: 0.16, peak: 0.3 * g, pan, verb: 0.2 });
      this.noise({ dur: 0.1, peak: 0.22 * g, freq: 1200, pan, verb: 0.2 });
      this.noise({ at: 0.09, dur: 0.07, peak: 0.1 * g, freq: 900, pan });
    } else if (sound === 'paper') {
      for (let i = 0; i < 4; i++) this.noise({ at: i * 0.045, dur: 0.09, peak: 0.1 * g, type: 'highpass', freq: rand(1800, 4200), pan });
    } else if (sound === 'plastic') {
      this.tone({ freq: 520, slide: 300, type: 'square', dur: 0.07, peak: 0.09 * g, pan });
      this.noise({ dur: 0.06, peak: 0.14 * g, freq: 2200, type: 'bandpass', pan });
    } else if (sound === 'squeak') {
      this.tap('squeak', pos);
    } else {
      this.tone({ freq: 120, slide: 60, dur: 0.12, peak: 0.16 * g, pan });
      this.noise({ dur: 0.11, peak: 0.11 * g, freq: 500, pan });
    }
  }

  splash(pos) {
    const { pan, gain } = this.place(pos);
    this.noise({ dur: 0.45, peak: 0.25 * gain, type: 'bandpass', freq: 1800, slide: 420, q: 0.8, pan, verb: 0.2 });
    for (let i = 0; i < 6; i++) this.tone({ freq: rand(500, 1400), slide: rand(1600, 2600), at: rand(0.05, 0.4), dur: 0.06, peak: 0.05 * gain, pan });
  }

  keyClick(pos) {
    const { pan, gain } = this.place(pos);
    this.noise({ dur: 0.022, peak: 0.3 * gain, type: 'bandpass', freq: rand(2200, 3600), q: 2, pan });
  }

  alarm(pos) {
    if (this.throttle('alarm', 1.6)) return;
    const { pan, gain } = this.place(pos);
    for (let i = 0; i < 14; i++) this.tone({ freq: i % 2 ? 2050 : 1750, type: 'square', at: i * 0.065, dur: 0.05, peak: 0.055 * gain, pan });
  }

  door(pos) {
    const { pan, gain } = this.place(pos);
    this.tone({ freq: 190, slide: 330, type: 'sawtooth', dur: 0.5, peak: 0.025 * gain, attack: 0.2, pan, verb: 0.3 });
    this.noise({ at: 0.45, dur: 0.1, peak: 0.12 * gain, freq: 500, pan, verb: 0.3 });
  }

  // ---- The human ----

  snore(gain, pan) {
    if (gain < 0.02) return;
    this.noise({ dur: 1.5, peak: 0.075 * gain, type: 'bandpass', freq: 260, slide: 460, q: 4, attack: 0.8, pan });
    this.tone({ freq: 72, slide: 92, type: 'sawtooth', dur: 1.3, peak: 0.02 * gain, attack: 0.6, pan });
    this.noise({ at: 2.0, dur: 1.3, peak: 0.038 * gain, type: 'bandpass', freq: 900, slide: 320, q: 2, attack: 0.3, pan });
  }

  /** Sleepy or furious gibberish, one syllable at a time. */
  mumble(mood, pos) {
    const { pan, gain } = this.place(pos);
    const g = Math.max(gain, 0.4);
    const vowels = { a: [750, 1150], e: [480, 1850], i: [320, 2200], o: [480, 850], u: [330, 700], m: [260, 900] };
    const lines = {
      stir: [['m', 0.34, 120], ['u', 0.3, 108]],
      wake: [['i', 0.14, 170], ['u', 0.16, 160], ['i', 0.45, 215]],
      angry: [['i', 0.16, 210], ['e', 0.36, 270]],
      aww: [['a', 0.2, 180], ['u', 0.5, 250]],
      sleepy: [['m', 0.2, 130], ['o', 0.18, 118], ['i', 0.15, 135], ['u', 0.35, 96]],
      fine: [['a', 0.6, 190], ['u', 0.2, 140], ['o', 0.5, 110]],
      good: [['u', 0.16, 165], ['i', 0.25, 205], ['i', 0.34, 160]],
    }[mood] || [['m', 0.3, 120]];
    let at = 0;
    for (const [v, dur, pitch] of lines) {
      this.voice({ pitch: [[0, pitch * 1.04], [1, pitch * 0.93]], dur, vowels: [[0, ...vowels.m], [0.3, ...vowels[v]], [1, ...vowels[v]]], peak: (mood === 'angry' ? 0.3 : 0.17) * g, at, pan, type: 'sawtooth' });
      at += dur * 0.92;
    }
  }

  footstep(pos) {
    const { pan, gain } = this.place(pos);
    this.tone({ freq: 95, slide: 48, dur: 0.16, peak: 0.3 * gain, pan, verb: 0.25 });
    this.noise({ dur: 0.09, peak: 0.12 * gain, freq: 420, pan, verb: 0.2 });
  }

  // ---- Machines ----

  vacuum(level, pos) {
    if (!this.ready) return;
    if (!this.loops.vac) {
      if (level <= 0) return;
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 108;
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 217;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 620;
      const g = ctx.createGain();
      g.gain.value = 0;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      osc.connect(f);
      osc2.connect(f);
      src.connect(f);
      f.connect(g);
      if (pan) { g.connect(pan); pan.connect(this.sfx); } else g.connect(this.sfx);
      osc.start();
      osc2.start();
      src.start();
      this.loops.vac = { g, pan };
    }
    const where = this.place(pos);
    this.loops.vac.g.gain.setTargetAtTime(level * 0.075 * where.gain * where.gain, this.ctx.currentTime, 0.1);
    this.loops.vac.pan?.pan.setTargetAtTime(where.pan, this.ctx.currentTime, 0.1);
  }

  beep(pos) {
    const { pan, gain } = this.place(pos);
    this.tone({ freq: 880, type: 'square', dur: 0.08, peak: 0.07 * gain, pan });
    this.tone({ freq: 1320, type: 'square', at: 0.11, dur: 0.14, peak: 0.07 * gain, pan });
  }

  /** The rising strings while a paw edges something off a ledge. */
  tension(progress) {
    if (!this.ready) return;
    const ctx = this.ctx;
    if (!this.loops.tension) {
      if (progress <= 0) return;
      const g = ctx.createGain();
      g.gain.value = 0;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      const oscs = [-9, 0, 8].map((detune) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.detune.value = detune;
        o.frequency.value = 196;
        o.connect(f);
        o.start();
        return o;
      });
      f.connect(g);
      g.connect(this.sfx);
      const send = ctx.createGain();
      send.gain.value = 0.5;
      g.connect(send);
      send.connect(this.sfxSend);
      this.loops.tension = { g, f, oscs };
    }
    const l = this.loops.tension;
    const t = ctx.currentTime;
    l.g.gain.setTargetAtTime(progress > 0 ? 0.02 + progress * 0.045 : 0, t, progress > 0 ? 0.08 : 0.04);
    l.f.frequency.setTargetAtTime(600 + progress * 2600, t, 0.08);
    if (progress > 0) l.oscs.forEach((o, i) => o.frequency.setTargetAtTime([196, 233, 294][i] * (1 + progress * 0.42), t, 0.08));
  }

  // ---- Stingers and interface ----

  blip(up = false) {
    this.tone({ freq: up ? 660 : 440, slide: up ? 990 : 440, type: 'triangle', dur: 0.09, peak: 0.12 });
  }

  chime(notes, at = 0, step = 0.085, peak = 0.13) {
    notes.forEach((n, i) => {
      const f = 440 * Math.pow(2, (n - 69) / 12);
      this.tone({ freq: f, at: at + i * step, dur: 0.7, peak, verb: 0.35 });
      this.tone({ freq: f * 4, at: at + i * step, dur: 0.18, peak: peak * 0.18 });
    });
  }

  task() {
    this.chime([72, 76, 79, 84]);
  }

  combo(n) {
    const scale = [72, 74, 76, 79, 81, 84, 86, 88, 91];
    this.chime([scale[Math.min(n - 1, scale.length - 1)]], 0.06, 0, 0.11);
  }

  stamp() {
    this.tone({ freq: 140, slide: 50, dur: 0.18, peak: 0.45 });
    this.noise({ dur: 0.12, peak: 0.3, freq: 900 });
  }

  sting() {
    for (const [f, d] of [[932, 0], [988, 12], [1397, -8], [1480, 6]]) this.tone({ freq: f, type: 'sawtooth', dur: 0.75, peak: 0.075, detune: d, verb: 0.4 });
    this.noise({ dur: 0.3, peak: 0.2, type: 'highpass', freq: 1500 });
  }

  crunch() {
    for (let i = 0; i < 4; i++) this.noise({ at: i * 0.13 + rand(0, 0.03), dur: 0.06, peak: 0.14, type: 'bandpass', freq: rand(1500, 3200), q: 1.4 });
  }

  kibble() {
    for (let i = 0; i < 40; i++) this.tone({ freq: rand(1600, 3600), type: 'triangle', at: i * 0.022 + rand(0, 0.02), dur: 0.04, peak: 0.045 });
  }
}
