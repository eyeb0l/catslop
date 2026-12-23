// All sound is synthesised here. The music is one waltz whose arrangement fills
// in as the town gets its power back.
import { clamp, lerp, rng } from './util.js';

const N = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const midi = (s) => { const m = /^([A-G][#b]?)(\d)$/.exec(s); return N[m[1]] + 12 * (Number(m[2]) + 1); };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// "The Upper Crust Waltz". Melody as note:beats, three beats to the bar.
const A1 = 'C5:1 F5:1 A5:1 | G5:.5 A5:.5 G5:1 F5:1 | D5:1 F5:1 Bb5:1 | A5:.5 Bb5:.5 A5:1 G5:1 | C5:1 F5:1 A5:1 | C6:1.5 A5:.5 F5:1 | G5:1 Bb5:.5 A5:.5 E5:1 | F5:2 -:1';
const A2 = 'C5:1 F5:1 A5:1 | G5:.5 A5:.5 G5:1 F5:1 | D5:1 F5:1 Bb5:1 | A5:.5 Bb5:.5 A5:1 G5:1 | C6:1 A5:1 F5:1 | D6:1.5 C6:.5 A5:1 | Bb5:.5 A5:.5 G5:1 E5:1 | F5:3';
const B1 = 'A5:1.5 G5:.5 F5:1 | E5:1 C#5:1 E5:1 | F5:1.5 E5:.5 D5:1 | F#5:1 A5:1 C6:1 | Bb5:1.5 A5:.5 G5:1 | Db6:1 Bb5:1 F5:1 | A5:1 C6:1 A5:1 | G5:1 D5:.5 E5:.5 G5:1';
const CH = { F: ['F2', 'A3 C4 F4'], 'F/A': ['A2', 'A3 C4 F4'], Bb: ['Bb2', 'Bb3 D4 F4'], C7: ['C3', 'G3 Bb3 E4'], Dm: ['D3', 'A3 D4 F4'], Gm: ['G2', 'Bb3 D4 G4'], A7: ['A2', 'G3 C#4 E4'], D7: ['D3', 'F#3 C4 D4'], Bbm: ['Bb2', 'Bb3 Db4 F4'], 'F/C': ['C3', 'A3 C4 F4'] };
const PA = 'F F/A Bb C7 F Dm Gm|C7 F', PB = 'Dm A7 Dm D7 Gm Bbm F/C C7';
const parse = (mel, prog) => mel.split('|').map((bar, i) => { let t = 0; const notes = bar.trim().split(' ').map((q) => { const [n, d] = q.split(':'); const e = { n: n === '-' ? null : midi(n), t, d: Number(d) }; t += e.d; return e; }); return { notes, ch: prog.split(' ')[i].split('|') }; });
const TUNE = [...parse(A1, PA), ...parse(A2, PA), ...parse(B1, PB), ...parse(A2, PA)];

export class Audio {
  constructor() { this.ctx = null; this.vol = { music: 0.7, sfx: 0.8 }; this.layers = 0; this.R = rng(3); this.streak = 0; this.streakT = 0; this.finale = false; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    let c; try { c = this.ctx = new AC(); } catch { return; }
    if (c.state === 'suspended') c.resume().catch(() => {});
    const g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(c.destination);
    this.master = g(0.9, comp);
    this.sfx = g(this.vol.sfx, this.master); this.mus = g(this.vol.music, this.master);
    this.musF = c.createBiquadFilter(); this.musF.type = 'lowpass'; this.musF.frequency.value = 9000; this.musF.connect(this.mus);
    // a small hall
    const len = c.sampleRate * 1.9, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const conv = c.createConvolver(); conv.buffer = ir; const wet = g(0.32, this.musF); conv.connect(wet); this.verb = conv; const wet2 = g(0.18, this.sfx), conv2 = c.createConvolver(); conv2.buffer = ir; conv2.connect(wet2); this.sverb = conv2;
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // continuous voices, all silent until something happens
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const a = g(0, this.sfx); s.connect(fl); fl.connect(a); s.start(); return { f: fl.frequency, g: a.gain, s }; };
    this.wind = loop('bandpass', 500, 0.8); this.air = loop('lowpass', 260, 0.2); this.sizzle = loop('highpass', 3800, 0.6); this.steam = loop('bandpass', 2400, 0.7);
    { const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), am = c.createGain(), l = c.createOscillator(), ld = c.createGain(), a = g(0, this.sfx); o.type = 'sawtooth'; o2.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 3; l.frequency.value = 7; ld.gain.value = 0.45; am.gain.value = 0.55; l.connect(ld); ld.connect(am.gain); o.connect(f); o2.connect(f); f.connect(am); am.connect(a); o.start(); o2.start(); l.start(); this.whirr = { o: o.frequency, o2: o2.frequency, f: f.frequency, l: l.frequency, g: a.gain }; }
    { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const f = c.createBiquadFilter(), am = c.createGain(), l = c.createOscillator(), ld = c.createGain(), a = g(0, this.sfx); f.type = 'lowpass'; f.frequency.value = 170; l.type = 'sawtooth'; l.frequency.value = 24; ld.gain.value = 0.6; am.gain.value = 0.5; l.connect(ld); ld.connect(am.gain); s.connect(f); f.connect(am); am.connect(a); s.start(); l.start(); this.purrG = a.gain; }
    this.bar = 0; this.next = c.currentTime + 0.35; this.beat0 = this.next; this.cricketT = 0; this.birdT = 0;
  }
  setVol(k, v) { this.vol[k] = v; if (this.ctx) (k === 'music' ? this.mus : this.sfx).gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  get now() { return this.ctx.currentTime; }

  // --- building blocks
  tone(f, d, o = {}) {
    if (!this.ctx) return; const c = this.ctx, t = (o.at || c.currentTime) + (o.delay || 0), s = c.createOscillator(), a = c.createGain(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || d));
    const v = o.v ?? 0.2, at = o.a ?? 0.005; a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(v, t + at); if (o.hold) a.gain.setValueAtTime(v, t + at + o.hold); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let out = s; if (o.lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.setValueAtTime(o.lp, t); if (o.lpTo) f2.frequency.exponentialRampToValueAtTime(o.lpTo, t + d); f2.Q.value = o.q || 0.7; s.connect(f2); out = f2; }
    if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vibR || 5.5; lg.gain.value = o.vib; l.connect(lg); lg.connect(s.detune); l.start(t); l.stop(t + d); }
    out.connect(a); a.connect(o.bus || this.sfx); if (o.verb) { const w = c.createGain(); w.gain.value = o.verb; a.connect(w); w.connect(o.bus === this.musF ? this.verb : this.sverb); }
    s.start(t); s.stop(t + d + 0.05);
  }
  hiss(d, o = {}) {
    if (!this.ctx) return; const c = this.ctx, t = (o.at || c.currentTime) + (o.delay || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); f.Q.value = o.q ?? 1;
    a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(o.v ?? 0.2, t + (o.a ?? 0.004)); a.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(a); a.connect(o.bus || this.sfx); s.start(t, Math.random()); s.stop(t + d + 0.05);
  }
  /** pitch 1 = our cat. mood: 'hi' | 'yowl' | 'trill' | 'grump' */
  meow(pitch = 1, mood = 'hi', v = 0.5) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + 0.01, s = c.createOscillator(), s2 = c.createOscillator(), mix = c.createGain(), out = c.createGain();
    const D = { hi: 0.46, yowl: 0.95, trill: 0.3, grump: 0.38 }[mood] * lerp(0.92, 1.1, Math.random()), P = { hi: [560, 760, 470], yowl: [700, 1120, 520], trill: [480, 640, 860], grump: [420, 440, 300] }[mood].map((x) => x * pitch * lerp(0.96, 1.05, Math.random()));
    for (const [o, k] of [[s, 1], [s2, 1.004]]) { o.type = 'sawtooth'; o.frequency.setValueAtTime(P[0] * k, t); o.frequency.linearRampToValueAtTime(P[1] * k, t + D * 0.35); o.frequency.exponentialRampToValueAtTime(P[2] * k, t + D); o.connect(mix); o.start(t); o.stop(t + D + 0.05); }
    const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = mood === 'trill' ? 26 : 7; vg.gain.value = mood === 'trill' ? 90 : mood === 'yowl' ? 45 : 16; vib.connect(vg); vg.connect(s.detune); vg.connect(s2.detune); vib.start(t); vib.stop(t + D + 0.05); mix.gain.value = 0.5;
    // mouth: "mi - a - ow"
    for (const [f, q, g] of [[[330, 950, 480], 5, 1], [[2300, 1550, 900], 7, 0.75], [[3300, 2900, 2500], 8, 0.28]]) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.Q.value = q; const fs = f.map((x) => x * lerp(1, pitch, 0.5)); b.frequency.setValueAtTime(fs[0], t); b.frequency.linearRampToValueAtTime(fs[1], t + D * 0.42); b.frequency.exponentialRampToValueAtTime(fs[2], t + D); bg.gain.value = g * 1.9; mix.connect(b); b.connect(bg); bg.connect(out); }
    out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(v * 0.55, t + 0.05); out.gain.linearRampToValueAtTime(v, t + D * 0.4); out.gain.exponentialRampToValueAtTime(0.0001, t + D);
    out.connect(this.sfx); const w = c.createGain(); w.gain.value = 0.3; out.connect(w); w.connect(this.sverb);
  }

  play(name, d = {}) {
    if (!this.ctx) return; const r = (a, b) => a + Math.random() * (b - a);
    switch (name) {
      case 'step': { const s = clamp(d.speed / 13); this.hiss(0.05, { f: d.tag === 1 ? r(500, 800) : r(1100, 1700), q: 1.2, v: 0.02 + s * 0.045 }); this.tone(r(150, 190), 0.05, { to: 80, v: 0.02 + s * 0.04 }); break; }
      case 'jump': this.tone(300, 0.16, { to: 640, v: 0.09, type: 'triangle' }); this.hiss(0.12, { f: 900, to: 2200, v: 0.05 }); break;
      case 'kick': this.tone(260, 0.14, { to: 720, v: 0.12, type: 'triangle' }); this.hiss(0.08, { f: 1800, v: 0.12 }); break;
      case 'land': this.tone(170, 0.12, { to: 60, v: clamp(d.hit / 60, 0.04, 0.3) }); this.hiss(0.08, { f: 700, v: clamp(d.hit / 120, 0.03, 0.15) }); break;
      case 'hoverStart': this.tone(160, 0.3, { to: 520, v: 0.09, type: 'sawtooth', lp: 1400 }); if (d.swoop) this.hiss(0.55, { f: 400, to: 3400, v: 0.24, q: 0.8, a: 0.1 }); break;
      case 'empty': this.tone(420, 0.32, { to: 110, v: 0.1, type: 'square', lp: 900 }); break;
      case 'dive': this.tone(1100, 0.5, { to: 240, v: 0.08, type: 'triangle' }); break;
      case 'splat': this.hiss(0.22, { f: 900, to: 180, v: 0.42, q: 0.6, type: 'lowpass' }); this.tone(130, 0.2, { to: 42, v: 0.42 }); this.hiss(0.3, { f: 2600, to: 700, v: 0.1, delay: 0.04, q: 3 }); this.duck = 1; break;
      case 'boing': for (let i = 0; i < 2; i++) this.tone(150 * (1 + i), 0.5, { to: 430 * (1 + i), v: 0.2 / (1 + i), type: 'triangle', vib: 180, vibR: 17 }); break;
      case 'popup': this.tone(420, 0.09, { to: 820, v: 0.08, type: 'triangle' }); break;
      case 'crumb': { const s = [0, 2, 4, 7, 9]; this.streak = this.streakT > 0 ? this.streak + 1 : 0; this.streakT = 1.6; const k = Math.min(this.streak, 14), m = 77 + s[k % 5] + 12 * Math.floor(k / 5); this.tone(hz(m), 0.22, { v: 0.1, type: 'triangle', verb: 0.5 }); this.tone(hz(m + 12), 0.1, { v: 0.035 }); this.hiss(0.03, { f: 5200, v: 0.05 }); break; }
      case 'butter': [0, 4, 7, 12].forEach((s, i) => this.tone(hz(69 + s), 0.35, { v: 0.09, delay: i * 0.055, type: 'triangle', verb: 0.6 })); break;
      case 'water': this.hiss(0.5, { f: 1300, to: 400, v: 0.35, q: 0.5 }); for (let i = 0; i < 6; i++) this.tone(r(500, 1300), 0.09, { to: r(900, 2000), v: 0.06, delay: r(0.03, 0.35) }); this.meow(1.15, 'yowl', 0.6); break;
      case 'cream': this.hiss(0.6, { f: 500, to: 160, v: 0.4, type: 'lowpass' }); this.tone(220, 0.4, { to: 70, v: 0.2 }); this.meow(1, 'grump', 0.35); break;
      case 'respawn': this.tone(300, 0.3, { to: 900, v: 0.08 }); break;
      case 'gull': for (let i = 0; i < 3; i++) this.tone(r(1500, 1700), 0.17, { to: 950, v: 0.075 * (d.v ?? 1), type: 'sawtooth', lp: 3200, delay: i * 0.19, vib: 60, vibR: 30 }); break;
      case 'bite': for (let i = 0; i < 3; i++) this.hiss(0.05, { f: r(1500, 3000), v: 0.35, delay: i * 0.055, q: 2 }); this.tone(200, 0.15, { to: 90, v: 0.2 }); break;
      case 'scare': this.hiss(0.35, { f: 2400, to: 700, v: 0.14, q: 1.5 }); this.tone(1700, 0.25, { to: 2600, v: 0.05, type: 'sawtooth', lp: 3500 }); break;
      case 'ring': { const m = 72 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][d.i % 12]; this.tone(hz(m), 0.5, { v: 0.15, type: 'triangle', verb: 0.7 }); this.tone(hz(m + 7), 0.4, { v: 0.07, delay: 0.05, verb: 0.5 }); break; }
      case 'win': [0, 4, 7, 12, 16, 19].forEach((s, i) => this.tone(hz(65 + s), 0.6, { v: 0.11, delay: i * 0.08, type: 'triangle', verb: 0.8 })); break;
      case 'fail': [7, 5, 3, 0].forEach((s, i) => this.tone(hz(57 + s), 0.3, { v: 0.1, delay: i * 0.13, type: 'square', lp: 1100 })); break;
      case 'lit': { this.tone(50, 1.6, { to: 38, v: 0.5 }); this.hiss(1.4, { f: 300, to: 5200, v: 0.2, q: 0.5, a: 0.25 }); [0, 7, 12, 16, 19, 24, 28, 31].forEach((s, i) => this.tone(hz(53 + s), 1.6, { v: 0.1, delay: 0.12 + i * 0.07, type: 'triangle', verb: 1 })); break; }
      case 'zap': this.hiss(0.06, { f: r(2500, 6000), v: 0.08, q: 6 }); break;
      case 'ui': this.tone(d.f || 620, 0.07, { v: 0.07, type: 'triangle' }); break;
      case 'buy': [0, 5, 9].forEach((s, i) => this.tone(hz(77 + s), 0.25, { v: 0.1, delay: i * 0.06, type: 'triangle', verb: 0.5 })); break;
      case 'no': this.tone(190, 0.16, { to: 150, v: 0.12, type: 'square', lp: 700 }); break;
      case 'boop': this.tone(520, 0.12, { to: 1040, v: 0.16 }); this.tone(1560, 0.2, { v: 0.05, delay: 0.08, verb: 0.5 }); break;
      case 'lever': this.tone(90, 0.3, { to: 45, v: 0.5 }); this.hiss(0.12, { f: 1400, v: 0.4 }); this.hiss(0.2, { f: 3000, v: 0.2, delay: 0.16, q: 5 }); break;
      case 'ding': for (const [f, v] of [[1568, 0.3], [3140, 0.12], [4710, 0.06], [6230, 0.03]]) this.tone(f, 2.8, { v, verb: 1 }); break;
      case 'pop': this.tone(80, 0.9, { to: 900, v: 0.35, type: 'triangle' }); this.hiss(1.8, { f: 260, to: 4600, v: 0.5, q: 0.4 }); this.tone(44, 1.4, { to: 30, v: 0.6 }); break;
    }
  }

  /** s: {speed, hover, rpm, charge, slide, draft, purr, dive, night, high, paused} */
  tick(dt, s) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.now, set = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k);
    this.streakT -= dt;
    set(this.wind.g, clamp((s.speed - 9) / 26) * 0.24 + (s.dive ? 0.16 : 0)); set(this.wind.f, 380 + s.speed * 48);
    set(this.air.g, 0.05 + s.high * 0.05, 0.8); set(this.sizzle.g, s.slide ? 0.05 + clamp(s.speed / 26) * 0.09 : 0); set(this.steam.g, s.draft * 0.1, 0.15);
    const h = s.hover ? 1 : 0, f = 70 + s.rpm * 0.42 + s.charge * 210; set(this.whirr.g, h * (0.075 + s.charge * 0.07), 0.05); set(this.whirr.o, f, 0.05); set(this.whirr.o2, f * 1.5, 0.05); set(this.whirr.f, 500 + s.rpm * 3 + s.charge * 1600); set(this.whirr.l, 4 + s.rpm / 30);
    set(this.purrG, s.purr * 0.9, 0.3);
    this.duck = Math.max(0, (this.duck || 0) - dt * 2.2);
    set(this.musF.frequency, s.paused ? 620 : s.dive ? 900 : 9000 - (this.duck || 0) * 7600, s.dive ? 0.12 : 0.2);
    if ((this.cricketT -= dt) < 0) { this.cricketT = 0.7 + Math.random() * 1.6; if (s.night > 0.6) { const f0 = 4100 + Math.random() * 500; for (let i = 0; i < 4; i++) this.tone(f0, 0.035, { v: 0.009 * s.night, delay: i * 0.055 }); } else if (Math.random() < 0.25) { const b = 2300 + Math.random() * 900; for (let i = 0; i < 3; i++) this.tone(b, 0.09, { to: b * (1.1 + Math.random() * 0.3), v: 0.013, delay: i * 0.13, verb: 0.6 }); } }
    while (this.next < t + 0.45) this._bar();
    if (this.next < t - 1) this.next = t + 0.1;
  }
  get tempo() { return this.finale ? 184 : 132 + Math.min(this.layers, 5) * 3; }
  /** Position in beats, so that cats can dance in time. */
  get beatPos() { return this.ctx && this.ctx.state === 'running' ? (this.now - (this.barAt || 0)) / (60 / this.tempo) + (this.barN || 0) * 3 : performance.now() / 450; }
  _bar() {
    const q = 60 / this.tempo, t0 = this.next, L = this.layers, i = this.bar % 32, lap = Math.floor(this.bar / 32), b = TUNE[i], bus = this.musF, key = this.finale ? 2 : 0, hu = () => (Math.random() - 0.5) * 0.012;
    const note = (m, at, d, o) => this.tone(hz(m + key), d, { bus, at: Math.max(this.now, t0 + at * q + hu()), ...o });
    const pick = (m, at, v) => { note(m, at, 0.9, { type: 'triangle', v, lp: 1500, lpTo: 300 }); note(m, at, 0.12, { type: 'square', v: v * 0.16, lp: 900 }); };
    const cA = CH[b.ch[0]], cB = CH[b.ch[1] || b.ch[0]];
    // bass
    pick(midi(cA[0]), 0, 0.26); if (L >= 5) note(midi(cA[0]) - 12, 0, 0.5, { type: 'sawtooth', v: 0.1, lp: 320 }); if (L >= 2 && i % 2) pick(midi(cB[0]) + 7, 2, 0.13);
    // strummed chords on two and three
    if (L >= 1) for (const [beat, ch] of [[1, cA], [2, cB]]) ch[1].split(' ').forEach((n, k) => note(midi(n), beat + k * 0.035, 0.34, { type: 'triangle', v: 0.05 + (beat === 1 ? 0.012 : 0), lp: 2400, lpTo: 600, verb: 0.3 }));
    // brushes
    if (L >= 2) { const hat = (at, v, f = 5200) => this.hiss(0.09, { bus, at: t0 + at * q, f, v, q: 0.7, type: 'highpass' }); hat(1, 0.045); hat(2, 0.055); if (L >= 4) { hat(1.5, 0.018); hat(2.5, 0.022); } this.tone(92, 0.14, { bus, at: t0, to: 46, v: 0.2 }); if (i % 8 === 7) hat(2.66, 0.05, 3000); }
    // accordion
    if (L >= 3) for (const n of cA[1].split(' ')) for (const dt of [-5, 6]) note(midi(n) + dt / 100, 0, 3 * q * (b.ch[1] ? 0.66 : 1), { type: 'sawtooth', v: 0.0125, a: 0.12, hold: q * 1.2, lp: 1500, vib: 5 });
    // tune: a music box alone in the dark, then a clarinet, then both
    const rest = L < 3 && lap % 2 === 1 && i >= 16 && i < 24;
    if (!rest) for (const n of b.notes) { if (n.n === null) continue; const d = n.d * q;
      if (L < 3 || L >= 5 || i >= 16) { note(n.n + 12, n.t, 1.3, { v: 0.05, verb: 0.9 }); note(n.n + 24, n.t, 0.4, { v: 0.013, verb: 0.5 }); }
      if (L >= 3 && !(i >= 16 && i < 24 && L < 5)) { note(n.n, n.t, Math.max(0.16, d * 0.96), { type: 'square', v: 0.05, a: 0.03, hold: d * 0.5, lp: 1250, vib: n.d >= 1 ? 9 : 0, verb: 0.45 }); if (L >= 5) note(n.n - (n.n % 12 === 5 || n.n % 12 === 0 ? 3 : 4) + (n.n % 12 === 0 ? 0 : 0), n.t, Math.max(0.16, d * 0.9), { type: 'triangle', v: 0.035, a: 0.03, hold: d * 0.4, lp: 1600 }); } }
    // glockenspiel filigree
    if (L >= 4 && i % 4 !== 3) { const ns = cB[1].split(' ').map(midi); [0, 0.5, 1, 1.5, 2, 2.5].forEach((at, k) => { if ((k + i) % 3) note(ns[(k + i) % ns.length] + 24, at, 0.6, { v: 0.018, verb: 0.8 }); }); }
    this.barAt = t0; this.barN = this.bar; this.bar++; this.next = t0 + 3 * q;
  }
}
