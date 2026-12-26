// The score: a small night-time jazz combo that is played live and changes with
// the situation. Modes: title, sneak, chaos, alert, dawn.

const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

// Eight bars of ii-V-I in C with a turnaround. [voicing, bass root, bass fifth]
const NIGHT = [
  [[53, 57, 60, 64], 38, 45], [[53, 57, 59, 64], 43, 38], [[52, 55, 59, 62], 36, 43], [[49, 55, 58, 64], 45, 40],
  [[53, 57, 60, 64], 38, 45], [[53, 56, 59, 62], 43, 38], [[52, 55, 59, 64], 40, 47], [[55, 58, 61, 64], 45, 37],
];
const DAWN = [
  [[52, 55, 59, 62], 36, 43], [[53, 57, 60, 64], 41, 48], [[52, 55, 59, 62], 40, 47], [[53, 57, 60, 64], 45, 40],
  [[53, 57, 60, 64], 38, 45], [[53, 59, 62, 65], 43, 38], [[52, 55, 59, 64], 36, 43], [[53, 59, 64, 69], 43, 47],
];
// The tune: [beat, note, length in beats] per bar.
const THEME = [
  [[0, 74, 0.66], [0.66, 77, 0.34], [1, 81, 1.66], [3, 79, 1]],
  [[0, 77, 0.66], [0.66, 76, 0.34], [1, 74, 1], [2.66, 71, 1.3]],
  [[0, 72, 0.66], [0.66, 76, 0.34], [1, 79, 1], [2, 83, 0.66], [2.66, 81, 1.3]],
  [[0, 79, 1], [1.66, 77, 0.34], [2, 73, 2]],
  [[0, 74, 0.66], [0.66, 77, 0.34], [1, 81, 1], [2.66, 86, 1.3]],
  [[0, 84, 0.66], [0.66, 80, 0.34], [1, 77, 2]],
  [[0, 76, 0.66], [0.66, 79, 0.34], [1, 83, 1], [2.66, 79, 1.3]],
  [[0, 76, 1], [1.66, 73, 0.34], [2, 69, 1.5]],
];

export class Music {
  constructor(engine) {
    this.engine = engine;
    this.mode = 'title';
    this.beat = 0;
    this.next = 0;
    this.timer = null;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.schedule(), 40);
  }

  setMode(mode) {
    this.mode = mode;
  }

  get tempo() {
    return { title: 78, sneak: 84, chaos: 112, alert: 66, dawn: 108 }[this.mode] || 84;
  }

  schedule() {
    const e = this.engine;
    if (!e.ready) return;
    const now = e.ctx.currentTime;
    if (this.next < now) this.next = now + 0.05;
    while (this.next < now + 0.18) {
      this.playBeat(this.beat, this.next - now);
      this.next += 60 / this.tempo;
      this.beat++;
    }
  }

  keys(note, at, dur, vel) {
    const e = this.engine;
    const ctx = e.ctx;
    const t = ctx.currentTime + at;
    const f = hz(note);
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const index = ctx.createGain();
    car.frequency.value = f;
    mod.frequency.value = f;
    index.gain.setValueAtTime(f * 1.3, t);
    index.gain.exponentialRampToValueAtTime(f * 0.12, t + Math.min(dur, 0.7));
    mod.connect(index);
    index.connect(car.frequency);
    const g = e.out(0, 0.22, e.music);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + 0.012);
    g.gain.exponentialRampToValueAtTime(vel * 0.35, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
    car.connect(g);
    car.start(t);
    mod.start(t);
    car.stop(t + dur + 0.15);
    mod.stop(t + dur + 0.15);
  }

  vibes(note, at, dur, vel) {
    const e = this.engine;
    const f = hz(note);
    e.tone({ freq: f, at, dur: dur + 0.6, peak: vel, verb: 0.45, bus: e.music });
    e.tone({ freq: f * 4.01, at, dur: 0.22, peak: vel * 0.16, bus: e.music });
    e.tone({ freq: f * 1.003, at, dur: dur + 0.4, peak: vel * 0.4, bus: e.music });
  }

  bass(note, at, dur, vel) {
    const e = this.engine;
    e.tone({ freq: hz(note), type: 'triangle', at, dur, peak: vel, attack: 0.012, bus: e.music });
    e.tone({ freq: hz(note) * 2, at, dur: dur * 0.35, peak: vel * 0.25, bus: e.music });
  }

  kick(at, vel) {
    const e = this.engine;
    e.tone({ freq: 118, slide: 44, at, dur: 0.17, peak: vel, bus: e.music });
  }

  brush(at, vel) {
    const e = this.engine;
    e.noise({ at, dur: 0.2, peak: vel, type: 'bandpass', freq: 2600, q: 0.6, attack: 0.02, bus: e.music, verb: 0.15 });
  }

  hat(at, vel) {
    const e = this.engine;
    e.noise({ at, dur: 0.045, peak: vel, type: 'highpass', freq: 7600, bus: e.music });
  }

  playBeat(beat, at) {
    const spb = 60 / this.tempo;
    const inBar = beat % 4;
    const bar = Math.floor(beat / 4);
    const mode = this.mode;
    const chords = mode === 'dawn' ? DAWN : NIGHT;
    const [voicing, root, fifth] = chords[bar % 8];
    const swing = at + spb * 0.64;

    if (mode === 'alert') {
      // Held breath: a low pulse and a ticking clock.
      this.kick(at, 0.3);
      this.kick(at + spb * 0.28, 0.2);
      this.hat(at + spb * 0.5, 0.12);
      if (inBar === 0) {
        this.bass(33, at, spb * 4, 0.2);
        this.bass(34, at + spb * 2, spb * 2, 0.11);
      }
      if (inBar === 2 && bar % 2) this.vibes(70, at, spb, 0.05);
      return;
    }

    if (mode === 'title') {
      if (inBar === 0) voicing.forEach((n, i) => this.keys(n, at + i * 0.045, spb * 3.6, 0.07));
      if (inBar === 0) this.bass(root, at, spb * 1.8, 0.26);
      if (inBar === 2) this.bass(fifth, at, spb * 1.6, 0.18);
      if (inBar === 1 || inBar === 3) this.brush(at, 0.03);
      for (const [b, n, l] of THEME[bar % 8]) if (Math.floor(b) === inBar) this.vibes(n, at + (b % 1) * spb, l * spb, 0.085);
      return;
    }

    if (mode === 'sneak') {
      // Tiptoeing: short bass notes, soft comping, room to hear the house.
      if (inBar === 0) this.bass(root, at, spb * 0.55, 0.28);
      if (inBar === 1) this.bass(root + 3, swing, spb * 0.3, 0.16);
      if (inBar === 2) this.bass(fifth, at, spb * 0.55, 0.24);
      if (inBar === 3) this.bass(fifth - 1, at, spb * 0.4, 0.16);
      if (inBar === 1) voicing.forEach((n) => this.keys(n, swing, spb * 0.45, 0.038));
      if (inBar === 3 && bar % 2) voicing.forEach((n) => this.keys(n, at, spb * 0.9, 0.03));
      if (inBar % 2) this.brush(at, 0.028);
      this.hat(swing, 0.022);
      if (bar % 8 >= 4) for (const [b, n, l] of THEME[bar % 8]) if (Math.floor(b) === inBar) this.keys(n, at + (b % 1) * spb, l * spb * 0.6, 0.038);
      return;
    }

    const dawn = mode === 'dawn';
    // Walking bass and a full kit.
    const walk = [root, root + 4, fifth, chords[(bar + 1) % 8][1] - 1];
    this.bass(walk[inBar], at, spb * 0.85, 0.3);
    if (inBar === 0 || inBar === 2) this.kick(at, 0.32);
    if (inBar === 1 || inBar === 3) this.brush(at, 0.085);
    this.hat(at, 0.05);
    this.hat(swing, 0.032);
    if (inBar === 3 && bar % 4 === 3) { this.kick(swing, 0.24); this.brush(at + spb * 0.82, 0.05); }
    if (inBar === 0) voicing.forEach((n) => this.keys(n + (dawn ? 12 : 0), at, spb * 0.5, 0.048));
    if (inBar === 1) voicing.forEach((n) => this.keys(n, swing, spb * 0.7, 0.042));
    for (const [b, n, l] of THEME[bar % 8]) if (Math.floor(b) === inBar) this.vibes(n + (dawn && bar % 16 >= 8 ? 12 : 0), at + (b % 1) * spb, l * spb, 0.075);
  }
}
