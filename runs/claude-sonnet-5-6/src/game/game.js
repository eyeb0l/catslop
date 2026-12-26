// The rules: shifts, tasks, mischief, the sleep meter, getting caught, what the
// F key does, and the shape of the whole night.
import * as THREE from 'three';
import { COATS } from '../cat/coat.js';
import { SHIFTS, OVERTIME, UPGRADES, HATS, NOISE, RATINGS } from './shifts.js';
import { clamp, damp, rand, pick, angleDiff } from '../util.js';

const SAVE_KEY = 'catslop.claude-sonnet-5-6.v1';
const SILL = new THREE.Vector3(-2.4, 0.75, 4.84);
const START = new THREE.Vector3(-2.6, 0, 3.85);
const PILLOW = new THREE.Vector3(5.45, 0.57, -2.9);

const freshSave = () => ({
  shift: 1, treats: 0, owned: [], wearing: 'none', coat: 'ginger', finished: false, bestOvertime: 0,
  stats: { score: 0, broken: 0, eyes: 0, caught: 0 },
  settings: { music: 0.7, sfx: 0.8, sens: 1, invert: false, quality: 'auto' },
});

export function loadSave() {
  const base = freshSave();
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (data && typeof data === 'object') {
      return { ...base, ...data, stats: { ...base.stats, ...data.stats }, settings: { ...base.settings, ...data.settings } };
    }
  } catch { /* storage unavailable or corrupt: start afresh */ }
  return base;
}

export class Game {
  constructor(ctx) {
    Object.assign(this, ctx); // world, props, human, vacuum, roll, cat, controller, anim, rig, ui, audio, music, fx, input, events
    this.save = loadSave();
    this.state = 'title';
    this.time = 0;
    this.timeScale = 1;
    this.slowFor = 0;
    this.paused = false;
    this.playedTime = 0;
    this.bind();
    this.applySettings();
    this.cat.setCoat(this.save.coat);
    this.cat.setAccessory(this.save.wearing);
    this.buildKibble();
    this.toTitle();
  }

  persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* private mode */ }
  }

  get perks() {
    return Object.fromEntries(this.save.owned.map((id) => [id, true]));
  }

  applySettings() {
    const s = this.save.settings;
    this.audio.setVolumes(s.music, s.sfx);
    this.rig.settings.sensitivity = s.sens;
    this.rig.settings.invertY = s.invert;
    this.onQuality?.(s.quality);
  }

  buildKibble() {
    const geo = new THREE.SphereGeometry(0.011, 6, 5);
    const mat = new THREE.MeshLambertMaterial({ color: '#b8763a', emissive: '#2a1606' });
    this.kibble = new THREE.InstancedMesh(geo, mat, 70);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 70; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 70) * 0.075;
      m.makeTranslation(2.05 + Math.cos(a) * r, 0.064 + (1 - i / 70) * 0.02 + (i % 3) * 0.002, 4.62 + Math.sin(a) * r);
      this.kibble.setMatrixAt(i, m);
    }
    this.kibble.visible = false;
    this.world.group.add(this.kibble);
  }

  // ---------------------------------------------------------------- Events

  bind() {
    const ev = this.events;
    ev.on('propHit', ({ prop, by }) => {
      this.audio.tap(prop.def.sound, prop.pos);
      if (by === 'paw') this.noise(1.2, prop.pos);
    });
    ev.on('clink', ({ a }) => this.audio.tap(a.def.sound, a.pos));
    ev.on('splash', ({ at }) => this.audio.splash(at));
    ev.on('propFall', ({ prop }) => {
      if (prop.eyeContact && this.state === 'play') this.slowFor = 0.75;
    });
    ev.on('propLanded', (d) => this.onLanded(d));
    ev.on('jump', () => this.audio.jump());
    ev.on('land', ({ impact, fell }) => {
      this.audio.land(impact);
      if (impact > 3.2) this.fx.dust(this.controller.pos, 7);
      if (fell > 0.5) this.noise((fell - 0.4) * 7, this.controller.pos);
      if (this.controller.ground?.tag === 'vacuum') this.boardVacuum();
    });
    ev.on('leaveBox', () => {
      this.controller.grounded = false;
      this.controller.vel.set(Math.sin(this.controller.yaw) * 1.1, 3.1, Math.cos(this.controller.yaw) * 1.1);
      this.controller.airFrom = this.controller.pos.y;
    });
    ev.on('snore', () => {
      if (this.state !== 'title') this.fx.zed({ x: 5.35, y: 0.92, z: -2.9 }, 0.18);
    });
    ev.on('searching', () => {
      if (this.state === 'play') this.fx.float(this.headOfHuman(), pick(['“Biscuit?”', '“…hello?”', '“Was that you?”']), 'soft');
    });
    ev.on('asleep', ({ doors }) => this.humanAsleep(doors));
    ev.on('served', () => this.served());
  }

  headOfHuman() {
    const h = this.human;
    if (h.state === 'asleep') return { x: 5.4, y: 0.9, z: -2.9 };
    return { x: h.pos.x, y: 1.82, z: h.pos.z };
  }

  onLanded({ prop, drop, broke, toppled, first }) {
    const def = prop.def;
    if (broke) this.audio.crash(def.sound, prop.pos, true, def.value > 80 ? 1.25 : 1);
    else if (drop > 0.25 || toppled) this.audio.crash(def.sound, prop.pos, false, toppled ? 1.3 : 0.6);
    else this.audio.tap(def.sound, prop.pos);
    if (this.state !== 'play') return;

    if (drop > 0.14 && first !== false) {
      const amount = toppled ? 30 : (NOISE[def.sound] || 6) * (broke ? 1 : 0.5) * clamp(0.6 + drop * 0.5, 0.7, 1.25);
      this.noise(amount, prop.pos);
    }
    if (prop.type === 'alarmClock' && drop > 0.2) {
      this.audio.alarm(prop.pos);
      this.ringing = { t: 2.6, at: prop.pos.clone() };
    }
    if (toppled) this.rig.shake = 0.5;
    if (broke && prop.def.value >= 80) this.rig.shake = 0.35;

    if (prop.scored || (drop < 0.2 && !toppled) || def.value <= 0) return;
    prop.scored = true;
    this.combo = this.time - this.lastScoreAt < 5 ? this.combo + 1 : 1;
    this.lastScoreAt = this.time;
    this.mischiefAt = this.time;
    const eye = prop.eyeContact ? 3 : 1;
    const points = def.value * Math.min(this.combo, 6) * eye;
    this.addScore(points);
    this.shiftStats.broken += 1;
    const at = { x: prop.pos.x, y: prop.pos.y + 0.1, z: prop.pos.z };
    this.fx.float(at, `+${points}  ${def.name}`, eye > 1 ? 'gold' : '');
    if (eye > 1) {
      this.fx.float({ ...at, y: at.y + 0.2 }, 'EYE CONTACT ×3', 'big');
      this.shiftStats.eyes += 1;
      this.task('eye');
      this.audio.chime([64, 71, 76], 0.1, 0.1, 0.14);
    }
    if (this.combo > 1) this.audio.combo(this.combo);
    this.taskSet('combo', this.combo);
    this.task('knock');
    if (broke && (prop.opts.kitchen || (prop.pos.x > 1.6 && prop.pos.z > -0.5))) this.task('glass');
    if (prop.type === 'alarmClock') this.task('clock');
    if (prop.type === 'monstera') this.task('plant');
    if (this.shift.finale && !this.human.up) {
      const nearBed = prop.pos.x > -0.5 && prop.pos.z < -0.5;
      if (prop.type === 'alarmClock') this.rouse(34, 'BRRRING');
      else if (prop.type === 'waterGlass') this.rouse(30, 'splosh');
      else if (nearBed && broke) this.rouse(10);
    }
  }

  addScore(n) {
    this.score = Math.max(0, this.score + n);
  }

  // ---------------------------------------------------------------- Noise

  noise(amount, pos) {
    if (this.state !== 'play') return;
    const human = this.human;
    if (human.up) {
      if (amount > 9 && human.state === 'searching' && !this.shift.finale) {
        human.goal.copy(pos);
        human.state = 'walking';
        human.plan(pos);
      }
      return;
    }
    const distance = Math.hypot(pos.x - 4.6, pos.z + 2.9);
    let scaled = amount * this.shift.light * clamp(1.28 - distance * 0.052, 0.6, 1.3);
    if (this.perks.velvet) scaled *= 0.65;
    if (this.shift.finale) scaled *= 0.55;
    const before = this.wake;
    this.wake = Math.min(100, this.wake + scaled);
    this.quietFor = 0;
    this.lastNoise.copy(pos);
    if (before < 62 && this.wake >= 62 && this.wake < 100) this.stir();
    if (this.wake >= 100) this.wakeHuman();
  }

  stir() {
    this.human.stir = 1.8;
    this.audio.mumble('stir', this.human.facePoint);
    this.fx.float(this.headOfHuman(), 'mmf…', 'soft');
    if (!this.warned && !this.shift.finale) {
      this.warned = true;
      this.flashHint('They are stirring. Lie low, or keep quiet for a moment.', 4);
    }
  }

  /** Finale: poking the sleeper directly. */
  rouse(amount, word) {
    if (!this.shift.finale || this.human.up) return;
    const before = this.wake;
    this.wake = Math.min(100, this.wake + amount);
    this.quietFor = 0;
    this.human.stir = 1.4;
    if (word) this.fx.float({ x: 5.3, y: 1.0, z: -2.9 }, word, 'gold');
    for (const [at, mood, text] of [[30, 'stir', 'mmf.'], [55, 'sleepy', '“five more minutes”'], [80, 'angry', '“NO.”']]) {
      if (before < at && this.wake >= at && this.wake < 100) {
        this.audio.mumble(mood, this.human.facePoint);
        this.fx.float(this.headOfHuman(), text, 'soft');
      }
    }
    if (this.wake >= 100) this.wakeHuman();
  }

  wakeHuman() {
    if (this.human.up) return;
    this.wake = 100;
    if (this.shift.finale) {
      this.human.feed();
      this.task('wake');
      this.ui.banner('THEY ARE UP', '“Fine. FINE.”  Follow them to the kitchen.', 'gold', 3.5);
      this.world.setDoor('bedroom', true);
      this.world.setDoor('kitchen', true);
      this.focusHuman(3);
      return;
    }
    this.sawInnocent = false;
    this.suspicion = 0;
    this.human.investigate(this.lastNoise);
    this.ui.banner('THE HUMAN IS UP', 'Hide under something, or press C and look innocent.', 'bad', 3.6);
    this.audio.sting();
    this.focusHuman(1.7);
  }

  focusHuman(seconds) {
    const look = new THREE.Vector3(3.4, 0.9, -2.8);
    const pos = new THREE.Vector3(1.2, 2.2, -1.2);
    this.rig.setShot(pos, look, 4);
    this.shotFor = seconds;
  }

  humanAsleep(doors) {
    for (const name of doors) {
      const inside = name === 'bedroom' && this.controller.pos.z < -0.45 && this.controller.pos.x > -0.5;
      const d = this.world.doors[name];
      const blocking = Math.hypot(this.controller.pos.x - (d.collider.min.x + d.collider.max.x) / 2, this.controller.pos.z - (d.collider.min.z + d.collider.max.z) / 2) < 0.9;
      if (!this.shift.doors.includes(name) && !inside && !blocking) this.world.setDoor(name, false);
    }
    if (this.state !== 'play') return;
    this.wake = 22;
    if (this.sawInnocent) {
      this.addScore(75);
      this.fx.float({ x: this.controller.pos.x, y: this.controller.pos.y + 0.4, z: this.controller.pos.z }, '+75  fooled them', 'gold');
      this.audio.chime([72, 79, 84]);
    }
    this.ui.banner('Back to sleep', 'As you were.', '', 1.8);
  }

  caught() {
    if (this.perks.innocent && !this.forgiven) {
      this.forgiven = true;
      this.suspicion = 0;
      this.audio.mumble('aww', this.human.pos);
      this.fx.float(this.headOfHuman(), '“…aww. Look at those eyes.”', 'gold');
      this.human.sendBack();
      return;
    }
    this.strikes += 1;
    this.shiftStats.caught += 1;
    this.combo = 0;
    const lost = Math.min(150, this.score);
    this.addScore(-lost);
    this.controller.setState('caught');
    this.controller.locked = true;
    this.controller.speed = 0;
    this.caughtFor = 2.6;
    this.suspicion = 0;
    this.audio.mumble('angry', this.human.pos);
    this.audio.meow('mrrp');
    this.audio.stamp();
    const high = this.controller.pos.y > 0.65;
    this.ui.banner('CAUGHT', high ? '“GET DOWN FROM THERE.”' : '“Biscuit. No.”', 'bad', 2.4);
    if (lost) this.fx.float({ x: this.controller.pos.x, y: this.controller.pos.y + 0.35, z: this.controller.pos.z }, `−${lost}`, 'bad');
    // Turn to face the music.
    const c = this.controller.pos, h = this.human.pos;
    const away = new THREE.Vector3(c.x - h.x, 0, c.z - h.z).normalize();
    this.rig.setShot(new THREE.Vector3(c.x + away.x * 0.85, c.y + 0.5, c.z + away.z * 0.85), new THREE.Vector3((c.x + h.x) / 2, c.y + 0.55, (c.z + h.z) / 2), 7);
    this.shotFor = 2.4;
    this.controller.yaw = Math.atan2(h.x - c.x, h.z - c.z);
  }

  // ---------------------------------------------------------------- Tasks

  task(id, n = 1) {
    const t = this.tasks.find((x) => x.id === id);
    if (!t || t.done) return false;
    t.count = Math.min(t.goal, t.count + n);
    this.progressAt = this.elapsed;
    if (t.count >= t.goal) this.completeTask(t);
    return true;
  }

  taskSet(id, value) {
    const t = this.tasks.find((x) => x.id === id);
    if (!t || t.done || value <= t.count) return;
    t.count = Math.min(t.goal, value);
    this.progressAt = this.elapsed;
    if (t.count >= t.goal) this.completeTask(t);
  }

  completeTask(t) {
    t.done = true;
    t.freshUntil = this.time + 1;
    this.audio.task();
    this.fx.float({ x: this.controller.pos.x, y: this.controller.pos.y + 0.45, z: this.controller.pos.z }, `✓ ${t.text}`, 'gold');
    this.fx.sparkle({ x: this.controller.pos.x, y: this.controller.pos.y + 0.3, z: this.controller.pos.z }, 10);
    if (!this.shift.finale && this.tasks.every((x) => x.done)) {
      this.ui.banner('Work order complete', 'Clock out at your bed, or stay and cause more trouble.', 'gold', 3.4);
      this.audio.chime([60, 64, 67, 72, 76], 0.45, 0.09);
    }
  }

  // ---------------------------------------------------------------- Flow

  resetScene() {
    this.props.reset();
    this.human.reset();
    this.roll.reset();
    this.fx.clear();
    this.world.drawLaptop('', false);
    for (const name in this.world.doors) this.world.setDoor(name, false, true);
    this.kibble.visible = false;
    this.cucumber = null;
    this.rig.clearShot();
    this.shotFor = 0;
    this.controller.locked = false;
    this.audio.purr(false);
    this.audio.tension(0);
    this.ui.hideBanner();
  }

  toTitle() {
    this.resetScene();
    this.state = 'title';
    this.paused = false;
    this.world.setDoor('kitchen', false, true);
    this.vacuum.reset(false);
    this.world.sky.value = 0;
    const c = this.controller;
    c.reset(SILL.x, SILL.y, SILL.z, Math.PI);
    c.setState('loaf');
    c.state = 'loaf';
    c.ground = null;
    this.ui.hud(false);
    this.ui.title(true);
    this.input.enabled = false;
    this.input.releaseLock();
    this.titleTime = 0;
    this.rig.setShot(new THREE.Vector3(-2.05, 1.08, 3.55), new THREE.Vector3(-1.93, 0.96, 4.84), 30);
    this.rig.blend = 1;
    this.music.setMode('title');
    this.syncTitle();
  }

  syncTitle() {
    const next = document.getElementById('press');
    const n = this.save.shift;
    next.innerHTML = this.save.finished ? '<kbd>Enter</kbd> or click to work overtime'
      : n > 1 ? `<kbd>Enter</kbd> or click to start shift ${n}`
        : '<kbd>Enter</kbd> or click to clock in';
    document.getElementById('btn-new').hidden = !(n > 1 || this.save.finished || this.save.treats > 0);
  }

  newGame() {
    const { settings, coat } = this.save;
    this.save = { ...freshSave(), settings, coat };
    this.cat.setAccessory('none');
    this.persist();
    this.syncTitle();
  }

  /** Leave the title screen. */
  begin() {
    if (this.state !== 'title') return;
    this.audio.unlock();
    this.music.start();
    this.ui.title(false);
    this.input.enabled = true;
    this.startShift(this.save.finished ? 6 : this.save.shift, true);
    this.input.requestLock();
    this.audio.meow('mrrp');
  }

  startShift(number, fromSill = false) {
    this.resetScene();
    this.number = number;
    this.shift = number > 5 ? OVERTIME : SHIFTS[number - 1];
    this.tasks = this.shift.tasks.map((t) => ({ ...t, count: 0, done: false }));
    this.state = 'play';
    this.paused = false;
    this.elapsed = 0;
    this.progressAt = 0;
    this.score = 0;
    this.combo = 0;
    this.lastScoreAt = -99;
    this.mischiefAt = -99;
    this.wake = this.shift.finale ? 0 : 0;
    this.quietFor = 9;
    this.lastNoise = new THREE.Vector3(0, 0, 2);
    this.suspicion = 0;
    this.strikes = 0;
    this.forgiven = false;
    this.warned = false;
    this.caughtFor = 0;
    this.sawInnocent = false;
    this.shiftStats = { broken: 0, eyes: 0, caught: 0 };
    this.spots = new Set();
    this.pending = null;
    this.push = null;
    this.eating = null;
    this.servedUp = false;
    this.cucumberAt = this.shift.cucumber ? 40 : this.shift.overtime ? 70 : Infinity;
    this.typed = '';
    this.sent = false;
    this.typeIn = 0;
    this.stillFor = 0;
    this.slowFor = 0;
    this.ringing = null;
    this.shiftClock = 0;
    this.introCard = 5.5;
    this.zedIn = 0;

    for (const name of this.shift.doors) this.world.setDoor(name, true, true);
    this.vacuum.reset(this.shift.vacuum);
    this.world.sky.value = this.shift.finale ? 0.25 : 0;
    this.controller.perks = this.perks;

    const c = this.controller;
    if (fromSill) {
      // Hop down off the window seat into the room.
      c.reset(SILL.x, SILL.y, SILL.z, 0);
      c.perks = this.perks;
      c.yaw = Math.atan2(START.x - SILL.x, START.z - SILL.z);
      c.aim = { to: START.clone(), on: null };
      c.setState('prep');
      this.turnAfterLanding = -2.1;
    } else {
      c.reset(START.x, 0, START.z, -2.1);
      c.perks = this.perks;
      this.turnAfterLanding = null;
    }
    this.rig.clearShot();
    this.rig.wantDist = 1.75;
    this.rig.snap({ pos: START, yaw: -2.1 }, -2.1);
    if (fromSill) this.rig.hold = 0.85;
    this.ui.hud(true);
    this.ui.closeReview();
    this.ui.closePause();
    const title = this.shift.overtime ? 'Overtime' : `Shift ${number} · ${this.shift.name}`;
    this.ui.banner(title, this.shift.memo, '', 3.4);
    this.music.setMode(this.shift.finale ? 'sneak' : 'sneak');
    if (number === 1 && !this.save.tutorialDone) this.tutorial = { step: 0, t: 0, moved: 0, looked: 0 };
    else this.tutorial = null;
  }

  // ---------------------------------------------------------------- Pause

  pause() {
    if (this.state !== 'play' || this.paused) return;
    this.paused = true;
    this.input.releaseLock();
    this.input.clear();
    this.input.enabled = false;
    this.audio.purr(false);
    this.audio.tension(0);
    this.audio.vacuum(0);
    this.ui.openPause();
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.input.enabled = true;
    this.input.clear();
    this.ui.closeSettings();
    this.ui.closePause();
    this.audio.unlock();
    this.input.requestLock();
  }

  // ---------------------------------------------------------------- Per frame

  update(dt, realDt) {
    this.time += dt;
    this.events.time = this.time;
    if (this.state === 'title') this.updateTitle(dt);
    else if (this.state === 'play') this.updatePlay(dt);
    else this.updateIdleScene(dt);
    if (this.shotFor > 0) {
      this.shotFor -= realDt;
      if (this.shotFor <= 0 && this.state === 'play') this.rig.clearShot();
    }
  }

  updateTitle(dt) {
    this.titleTime += dt;
    const c = this.controller;
    const t = this.titleTime % 16;
    // The cat on the sill: mostly watching you, occasionally grooming.
    c.state = t < 6 ? 'loaf' : t < 9.5 ? 'sit' : t < 12.5 ? 'groom' : t < 14.8 ? 'yawn' : 'sit';
    c.stateT = t < 6 ? t : t < 9.5 ? t - 6 : t < 12.5 ? t - 9.5 : t < 14.8 ? t - 12.5 : t - 14.8;
    c.yaw = Math.PI + 0.55;
    this.rig.shot.pos.set(-2.05 + Math.sin(this.titleTime * 0.19) * 0.07, 1.08 + Math.sin(this.titleTime * 0.27) * 0.025, 3.55);
    this.lookTarget = c.state === 'loaf' || c.state === 'sit' ? this.rig.camera.position : null;
  }

  updateIdleScene() {
    this.lookTarget = this.state === 'ending' ? this.rig.camera.position : null;
    this.audio.vacuum(0);
  }

  inputVector() {
    const i = this.input;
    let f = (i.down('KeyW') ? 1 : 0) - (i.down('KeyS') ? 1 : 0);
    let r = (i.down('KeyD') ? 1 : 0) - (i.down('KeyA') ? 1 : 0);
    const len = Math.hypot(f, r);
    if (len > 1) { f /= len; r /= len; }
    const s = Math.sin(this.rig.yaw), c = Math.cos(this.rig.yaw);
    return { x: s * f - c * r, z: c * f + s * r, zoom: i.down('ShiftLeft', 'ShiftRight'), jump: i.pressed('Space') };
  }

  get hidden() {
    const c = this.controller;
    if (c.state === 'box') return true;
    const p = c.pos;
    return this.world.colliders.some((s) => s.hide && !s.off && p.x > s.min.x && p.x < s.max.x && p.z > s.min.z && p.z < s.max.z && s.min.y > p.y + 0.12);
  }

  updatePlay(dt) {
    const c = this.controller;
    const input = this.input;
    const move = this.inputVector();
    this.elapsed += dt;
    this.playedTime += dt;

    if (this.turnAfterLanding !== null && c.grounded && c.state === 'free' && this.elapsed > 0.3) {
      if (!c.moveDir && Math.hypot(move.x, move.z) === 0) c.yaw = this.turnAfterLanding;
      this.turnAfterLanding = null;
    }

    this.handleActions(dt);
    const prevState = c.state;
    c.update(dt, move);
    if (prevState !== 'box' && c.state !== 'box') void prevState;
    c.updateIdle(dt, !!(move.x || move.z || input.down('KeyE', 'Mouse0') || this.push));
    this.updateSwat();
    this.updatePush(dt);
    this.updateRide();

    this.vacuum.update(dt, this.time, c);
    this.props.update(dt, c.state === 'box' ? null : c);
    this.roll.update(dt);
    this.updateCarry();
    this.human.update(dt, this.time, c.pos);
    this.updateHumanEncounter(dt);
    this.updateWake(dt, move);
    this.updateSpecials(dt, move);
    this.updateClock(dt);
    this.updateMood(dt);
    this.updateHud(dt);
    if (this.state === 'play') this.updateLook();
  }

  handleActions(dt) {
    const c = this.controller;
    const input = this.input;
    if (input.pressed('Escape', 'KeyP')) { this.pause(); return; }
    if (input.pressed('KeyH')) this.keysShown = !this.keysShown;
    if (input.pressed('KeyQ', 'KeyM')) this.meow();
    if (c.locked) return;
    if (input.pressed('KeyC')) {
      if (c.state === 'loaf') c.setState('free');
      else if (c.state === 'free' && c.grounded) {
        c.setState('loaf');
        c.speed = 0;
      }
    }
    if (input.pressed('KeyF')) this.interact();

    // Swat, or hold to push.
    const pressed = input.pressed('KeyE', 'Mouse0');
    const held = input.down('KeyE', 'Mouse0');
    if (input.pressed('Click0') && c.state === 'free' && c.grounded) this.startSwat();
    if (pressed && !this.push && c.grounded && (c.state === 'free' || c.state === 'loaf')) {
      const target = this.props.target(c.pos, c.yaw);
      const edge = target && !target.def.tall && this.props.edgeDirection(target);
      if (edge) this.pending = { prop: target, edge, t: 0 };
      else this.startSwat();
    } else if (this.pending) {
      this.pending.t += dt;
      if (!held) {
        this.pending = null;
        this.startSwat();
      } else if (this.pending.t > 0.2) {
        this.startPush(this.pending);
        this.pending = null;
      }
    }
  }

  meow() {
    const c = this.controller;
    if (this.meowCool > this.time) return;
    this.meowCool = this.time + 0.55;
    const kind = pick(['meow', 'meow', 'meow', 'mrrp', 'yowl']);
    this.audio.meow(kind);
    this.anim.meow(kind === 'yowl' ? 0.85 : kind === 'mrrp' ? 0.3 : 0.55);
    const at = { x: c.pos.x, y: c.pos.y + 0.42, z: c.pos.z };
    this.fx.float(at, kind === 'yowl' ? 'MRAAOW' : kind === 'mrrp' ? 'mrrp?' : pick(['mew', 'meow', 'mow!']), 'soft');
    if (this.shift?.finale && !this.human.up) {
      const near = c.pos.distanceTo(this.human.facePoint) < 1.3;
      if (near) this.rouse(kind === 'yowl' ? 13 : 9, null);
      else this.noise(kind === 'yowl' ? 8 : 4, c.pos);
    } else {
      this.noise(kind === 'yowl' ? 10 : 5, c.pos);
    }
  }

  startSwat() {
    const c = this.controller;
    if (!c.grounded || !(c.state === 'free' || c.state === 'loaf')) return;
    const target = this.props.target(c.pos, c.yaw);
    if (target) {
      const dx = target.pos.x - c.pos.x, dz = target.pos.z - c.pos.z;
      if (Math.hypot(dx, dz) > 0.05) c.yaw += clamp(angleDiff(c.yaw, Math.atan2(dx, dz)), -0.9, 0.9);
    }
    c.setState('swat');
    this.anim.weight = Math.min(this.anim.weight, 0.01);
    this.swatDone = false;
    this.audio.swat();
  }

  updateSwat() {
    const c = this.controller;
    if (c.state !== 'swat' || this.swatDone || c.stateT < 0.2) return;
    this.swatDone = true;
    const f = c.forward;
    const nose = { x: c.pos.x + f.x * 0.27, z: c.pos.z + f.z * 0.27 };
    const target = this.props.target(c.pos, c.yaw);
    if (target) {
      const dx = target.pos.x - c.pos.x, dz = target.pos.z - c.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      const dir = { x: dx / d * 0.55 + f.x * 0.45, z: dz / d * 0.55 + f.z * 0.45 };
      this.props.hit(target, dir, this.perks.heavy ? 2 : 1);
    }
    const roll = this.roll.anchor;
    if (Math.hypot(nose.x - roll.x, nose.z - roll.z) < 0.34 && c.pos.y < 0.6) this.swatRoll();
    const bowl = this.world.interactables.find((i) => i.type === 'fishbowl');
    if (Math.hypot(nose.x - bowl.x, nose.z - bowl.z) < 0.28 && Math.abs(c.pos.y - bowl.y) < 0.25) this.tapBowl();
  }

  swatRoll() {
    if (this.roll.progress >= 1) return;
    this.roll.swat();
    this.audio.noise({ dur: 0.35, peak: 0.15, type: 'bandpass', freq: 900, slide: 2400 });
    this.noise(3, this.roll.anchor);
    this.addScore(15);
    this.fx.float({ x: -5.7, y: 0.75, z: -3.94 }, 'fwip', 'soft');
    if (this.roll.progress >= 1) {
      this.addScore(150);
      this.fx.float({ x: -5.6, y: 0.95, z: -3.94 }, '+150  festive', 'gold');
      this.task('roll');
      this.mischiefAt = this.time;
    }
  }

  tapBowl() {
    this.world.fishPanic = 2.2;
    this.audio.tap('glass', this.controller.pos);
    if (!this.spots.has('bowl')) {
      this.spots.add('bowl');
      this.addScore(25);
      this.fx.float({ x: -2.02, y: 0.85, z: -0.19 }, '+25  the fish knows', '');
    } else this.fx.float({ x: -2.02, y: 0.85, z: -0.19 }, 'blub!', 'soft');
  }

  startPush({ prop, edge }) {
    const c = this.controller;
    if (prop.state !== 'rest' && prop.state !== 'down') return;
    c.setState('push');
    c.speed = 0;
    this.push = {
      prop, dir: edge.dir, t: 0, from: prop.pos.clone(),
      to: prop.pos.clone().addScaledVector(edge.dir, edge.dist + 0.012),
      duration: clamp(1.25 + edge.dist * 2.2, 1.35, 2.3),
    };
    prop.vel.set(0, 0, 0);
  }

  updatePush(dt) {
    const push = this.push;
    if (!push) return;
    const c = this.controller;
    const { prop, dir } = push;
    const held = this.input.down('KeyE', 'Mouse0');
    if (!held || c.state !== 'push' || (prop.state !== 'rest' && prop.state !== 'down')) {
      this.push = null;
      this.audio.tension(0);
      this.rig.clearShot();
      if (c.state === 'push') c.setState('free');
      return;
    }
    push.t += dt;
    const k = clamp(push.t / push.duration, 0, 1);
    c.data = { progress: k };
    // Creep, stop, creep: it is all in the timing.
    const creep = k < 0.25 ? k * 0.6 : k < 0.55 ? 0.15 + (k - 0.25) * 1.2 : k < 0.72 ? 0.51 : 0.51 + (k - 0.72) * 1.75;
    prop.pos.lerpVectors(push.from, push.to, clamp(creep, 0, 1));
    prop.mesh.position.x = prop.pos.x;
    prop.mesh.position.z = prop.pos.z;
    c.yaw += angleDiff(c.yaw, Math.atan2(prop.pos.x - c.pos.x, prop.pos.z - c.pos.z)) * Math.min(1, dt * 8);
    this.audio.tension(0.05 + k * 0.95);

    // Look past the object, straight into the cat's face.
    const eye = (push.eye ||= new THREE.Vector3());
    const look = (push.look ||= new THREE.Vector3());
    const toProp = (push.toProp ||= new THREE.Vector3()).set(push.from.x - c.pos.x, 0, push.from.z - c.pos.z).normalize();
    const out = (push.out ||= new THREE.Vector3()).copy(toProp).lerp(dir, 0.3).normalize();
    const dist = 0.8 - k * 0.2;
    eye.set(c.pos.x + out.x * dist, c.pos.y + 0.34 - k * 0.04, c.pos.z + out.z * dist);
    eye.x = clamp(eye.x, -5.85, 5.85);
    eye.z = clamp(eye.z, -4.85, 4.85);
    look.set(c.pos.x + toProp.x * 0.14, c.pos.y + 0.23, c.pos.z + toProp.z * 0.14);
    this.rig.setShot(eye, look, 6.5);

    if (k >= 1) {
      this.push = null;
      this.audio.tension(0);
      prop.eyeContact = true;
      prop.state = 'rest';
      prop.vel.set(dir.x * 0.5, 0, dir.z * 0.5);
      this.shotFor = 1.15;
      c.setState('free');
      this.pushedRecently = this.time;
    }
  }

  boardVacuum() {
    const c = this.controller;
    if (c.state !== 'free') return;
    c.setState('ride');
    c.speed = 0;
    this.vacuum.ridden = true;
    this.audio.beep(this.vacuum.pos);
    if (!this.spots.has('ride')) {
      this.spots.add('ride');
      this.addScore(150);
      this.fx.float({ x: c.pos.x, y: 0.5, z: c.pos.z }, '+150  your majesty', 'gold');
    }
    this.task('ride');
    this.flashHint('<kbd>Space</kbd> to disembark', 2.5);
  }

  updateRide() {
    const c = this.controller, v = this.vacuum;
    if (c.state !== 'ride') {
      v.ridden = false;
      return;
    }
    if (!c.grounded) { c.setState('free'); return; }
    c.ground = v.collider;
    c.pos.x = damp(c.pos.x, v.pos.x, 12, 1 / 60);
    c.pos.z = damp(c.pos.z, v.pos.z, 12, 1 / 60);
    c.pos.y = v.collider.max.y;
  }

  updateCarry() {
    const c = this.controller;
    const prop = c.carrying;
    if (!prop) return;
    const m = (this.mouthAt ||= new THREE.Vector3());
    this.cat.mouthPoint.getWorldPosition(m);
    prop.mesh.position.copy(m);
    prop.mesh.rotation.set(0, c.yaw + Math.PI / 2, 0);
    prop.pos.set(c.pos.x, c.pos.y, c.pos.z);
  }

  /** What F would do right now, if anything. */
  available() {
    const c = this.controller;
    const p = c.pos;
    if (c.locked) return null;
    const near = (x, z, r) => Math.hypot(p.x - x, p.z - z) < r;
    if (c.carrying) {
      const gift = c.carrying.type === 'toyMouse' && near(PILLOW.x, PILLOW.z, 0.75) && p.y > 0.4;
      return { text: gift ? 'Leave a little gift on their pillow' : `Put down the ${c.carrying.def.name}`, run: () => this.drop() };
    }
    if (c.state === 'box' || c.state === 'ride') return null;

    if (this.shift.finale && this.servedUp && near(2.05, 4.62, 0.55) && p.y < 0.2) return { text: 'Eat breakfast', run: () => this.eatBreakfast() };
    if (c.ground?.tag === 'face' && !this.human.up) return { text: this.shift.finale ? 'Sit on their face' : 'Sit on their face (risky)', run: () => this.sitOnFace() };
    if (c.ground?.tag === 'human' && !this.human.up) return { text: 'Knead your human', run: () => this.knead() };

    const carry = this.props.props.find((q) => q.def.carry && q.state !== 'broken' && q.state !== 'fall' && near(q.pos.x, q.pos.z, 0.36) && Math.abs(q.pos.y - p.y) < 0.14);
    if (carry) {
      if (carry.def.food) return { text: 'Eat the sardine', run: () => this.eatFish(carry) };
      return { text: `Pick up the ${carry.def.name}`, run: () => this.pickUp(carry) };
    }
    for (const it of this.world.interactables) {
      if (it.type === 'box' && near(it.x, it.z, it.r) && p.y < 0.3) return { text: 'Quality-check the box', run: () => this.enterBox(it) };
      if (it.type === 'scratch' && near(it.x, it.z, it.r) && p.y < 0.2) return { text: it.post ? 'Scratch the post' : 'Scratch the sofa', run: () => this.scratch(it) };
      if (it.type === 'fishbowl' && near(it.x, it.z, it.r) && p.y < 0.7) return { text: 'Tap the glass', run: () => { c.yaw = Math.atan2(it.x - p.x, it.z - p.z); this.startSwat(); this.tapBowl(); this.swatDone = true; } };
      if (it.type === 'catbed' && near(it.x, it.z, it.r) && p.y < 0.2) {
        const done = !this.shift.finale && !this.shift.overtime && this.tasks.every((t) => t.done);
        return done ? { text: 'Clock out', run: () => this.endShift('clockout') } : { text: 'Have a little lie down', run: () => { c.setState('loaf'); c.speed = 0; } };
      }
    }
    return null;
  }

  interact() {
    const c = this.controller;
    if (!c.grounded || !(c.state === 'free' || c.state === 'loaf' || c.state === 'ride')) return;
    this.available()?.run();
  }

  pickUp(prop) {
    this.controller.carrying = prop;
    prop.state = 'carried';
    prop.vel.set(0, 0, 0);
    this.audio.tap('squeak', prop.pos);
    this.flashHint('<kbd>F</kbd> to put it down', 2.5);
  }

  drop() {
    const c = this.controller;
    const prop = c.carrying;
    if (!prop) return;
    c.carrying = null;
    const f = c.forward;
    const onPillow = Math.hypot(c.pos.x - PILLOW.x, c.pos.z - PILLOW.z) < 0.75 && c.pos.y > 0.4;
    if (onPillow && prop.type === 'toyMouse') {
      prop.pos.set(PILLOW.x - 0.1, this.human.up ? 0.57 : 0.63, PILLOW.z + 0.34);
      prop.state = 'rest';
      prop.fallFrom = prop.pos.y;
      this.props.place(prop);
      // One bonus a shift: the mouse can be fetched and given again.
      if (!this.spots.has('gift')) {
        this.spots.add('gift');
        this.addScore(200);
        this.fx.float({ x: prop.pos.x, y: 0.85, z: prop.pos.z }, '+200  a gift. you are welcome', 'gold');
      }
      this.fx.hearts({ x: prop.pos.x, y: 0.8, z: prop.pos.z }, 6);
      this.audio.meow('mrrp');
      this.task('gift');
      return;
    }
    prop.pos.set(c.pos.x + f.x * 0.26, c.pos.y + 0.04, c.pos.z + f.z * 0.26);
    prop.state = 'fall';
    prop.fallFrom = prop.pos.y;
    prop.landedAt = null;
    prop.vel.set(f.x * 0.2, 0, f.z * 0.2);
    prop.spin.set(0, 0, 0);
    prop.mesh.quaternion.identity();
  }

  eatFish(prop) {
    const c = this.controller;
    c.yaw = Math.atan2(prop.pos.x - c.pos.x, prop.pos.z - c.pos.z);
    c.setState('eat');
    c.speed = 0;
    c.locked = true;
    this.eating = { t: 0, prop };
    this.audio.crunch();
    this.audio.purr(true);
  }

  enterBox(it) {
    const c = this.controller;
    c.pos.set(it.x, 0.012, it.z);
    c.setState('box');
    c.speed = 0;
    c.grounded = true;
    c.yaw = this.rig.yaw + Math.PI;
    this.audio.tap('paper', c.pos);
    this.audio.noise({ dur: 0.25, peak: 0.16, type: 'bandpass', freq: 700 });
    this.fx.hearts({ x: it.x, y: 0.45, z: it.z }, 3);
    if (!this.spots.has('box')) {
      this.spots.add('box');
      this.addScore(60);
      this.fx.float({ x: it.x, y: 0.55, z: it.z }, 'If it fits, you sits. +60', 'gold');
    }
    this.task('box');
  }

  scratch(it) {
    const c = this.controller;
    if (it.face) c.yaw = Math.atan2(it.face[0], it.face[1]);
    else {
      const d = Math.hypot(it.x - c.pos.x, it.z - c.pos.z);
      c.yaw = d > 0.01 ? Math.atan2(it.x - c.pos.x, it.z - c.pos.z) : c.yaw;
      c.pos.x = it.x - Math.sin(c.yaw) * 0.25;
      c.pos.z = it.z - Math.cos(c.yaw) * 0.25;
    }
    c.setState('scratch');
    c.speed = 0;
    const key = it.post ? 'post' : 'sofa';
    if (!this.spots.has(key)) {
      this.spots.add(key);
      this.addScore(it.post ? 20 : 80);
      this.fx.float({ x: c.pos.x, y: 0.6, z: c.pos.z }, it.post ? '+20  responsible' : '+80  vintage finish', it.post ? '' : 'gold');
    }
    c.zoom = 1;
  }

  knead() {
    const c = this.controller;
    c.setState('knead');
    c.speed = 0;
    this.kneadFor = 0;
    this.audio.purr(true);
  }

  sitOnFace() {
    const c = this.controller;
    c.pos.set(5.45, 0.74, -2.9);
    c.yaw = -Math.PI / 2;
    c.setState('loaf');
    c.speed = 0;
    this.onFace = 0.001;
    this.audio.meow('mrrp');
    this.fx.float({ x: 5.3, y: 1.15, z: -2.9 }, '“mmmph”', 'soft');
  }

  updateSpecials(dt, move) {
    const c = this.controller;
    // Kneading.
    if (c.state === 'knead') {
      this.kneadFor += dt;
      if (this.kneadFor > 2.8 && !this.spots.has('knead')) {
        this.spots.add('knead');
        this.addScore(120);
        this.wake = Math.max(0, this.wake - 30);
        this.audio.mumble('good', this.human.facePoint);
        this.fx.float(this.headOfHuman(), '“…good kitty…”', 'soft');
        this.fx.float({ x: c.pos.x, y: c.pos.y + 0.45, z: c.pos.z }, '+120  biscuits made', 'gold');
        this.task('knead');
      }
      if (this.shift.finale) this.rouse(dt * 5);
    }
    // Sitting on a face.
    if (this.onFace > 0) {
      if (c.state !== 'loaf' || this.human.up) this.onFace = 0;
      else {
        const before = this.onFace;
        this.onFace += dt;
        if (this.shift.finale) this.rouse(dt * 9);
        else {
          this.noise(dt * 7, c.pos);
          if (before < 1.5 && this.onFace >= 1.5) this.fx.float(this.headOfHuman(), '“can’t… breathe… cat”', 'soft');
        }
        if (this.shift.finale && before < 4 && this.onFace >= 4 && !this.human.up) {
          // A heavy sleeper's defence.
          this.onFace = 0;
          this.fx.float(this.headOfHuman(), '*shove*', 'bad');
          this.audio.mumble('angry', this.human.facePoint);
          c.setState('free');
          c.grounded = false;
          c.pos.y += 0.1;
          c.vel.set(-1.3, 2.8, 0.7);
          c.airFrom = c.pos.y;
        }
      }
    }
    // Eating the sardine.
    if (this.eating) {
      this.eating.t += dt;
      const { prop, t } = this.eating;
      if (prop.type) prop.mesh.scale.setScalar(Math.max(0.05, 1 - t / 2.2));
      if (t > 1 && !this.eating.more) { this.eating.more = true; this.audio.crunch(); }
      if (t > 2.3) {
        prop.state = 'broken';
        prop.mesh.visible = false;
        prop.mesh.scale.setScalar(1);
        this.eating = null;
        c.locked = false;
        c.setState('free');
        this.addScore(180);
        this.fx.float({ x: c.pos.x, y: c.pos.y + 0.4, z: c.pos.z }, '+180  delicious, and not yours', 'gold');
        this.fx.hearts({ x: c.pos.x, y: c.pos.y + 0.35, z: c.pos.z }, 5);
        this.task('fish');
      }
    }
    // The fridge and the bookshelf.
    if (c.grounded && c.pos.y > 1.7) {
      const where = c.pos.x > 5 ? 'summit' : 'shelf';
      if (!this.spots.has(where)) {
        this.spots.add(where);
        this.addScore(120);
        this.fx.float({ x: c.pos.x, y: c.pos.y + 0.4, z: c.pos.z }, where === 'summit' ? '+120  summit reached' : '+120  head librarian', 'gold');
        if (where === 'summit') this.task('summit');
      }
    }
    // Bath time.
    const bath = this.world.interactables.find((i) => i.type === 'water');
    if (Math.abs(c.pos.x - bath.x) < bath.hx && Math.abs(c.pos.z - bath.z) < bath.hz && c.pos.y < bath.top && c.grounded && c.state !== 'startle') {
      this.audio.splash(c.pos);
      this.audio.meow('yowl');
      this.props.burst(new THREE.Vector3(c.pos.x, 0.36, c.pos.z), '#9fdcff', 40, 1.5, 0.014);
      c.startle();
      c.yaw = 0;
      c.vel.set(0, 4.6, 1.9);
      this.noise(15, c.pos);
      this.fx.float({ x: c.pos.x, y: 0.85, z: c.pos.z }, 'WET.', 'big');
      if (!this.spots.has('bath')) { this.spots.add('bath'); this.addScore(40); }
    }
    this.updateLaptop(dt);
    this.updateCucumber(dt, move);
  }

  updateLaptop(dt) {
    const c = this.controller;
    if (!c.grounded || !c.ground?.keyboard) return;
    this.typeIn -= dt * (c.speed > 0.1 ? 3 : 1);
    if (this.typeIn > 0) return;
    this.typeIn = 0.2;
    if (this.sent) return;
    this.typed += pick(['j', 'j', 'f', 'k', ';', 'd', ' ', 'h', 'g', 'l', 'mmm', '7', 'kk']);
    this.audio.keyClick(c.pos);
    this.noise(0.45, c.pos);
    if (this.typed.length >= 36) {
      this.sent = true;
      this.audio.chime([79, 86], 0, 0.1);
      this.addScore(250);
      this.mischiefAt = this.time;
      this.fx.float({ x: -2.1, y: 1.3, z: -4.5 }, '+250  email sent to everyone', 'gold');
      this.task('email');
    }
    this.world.drawLaptop(this.typed.slice(0, 52), this.sent);
  }

  updateCucumber(dt, move) {
    const c = this.controller;
    const still = c.grounded && c.speed < 0.1 && !move.x && !move.z;
    this.stillFor = still ? this.stillFor + dt : 0;
    if (!this.cucumber) {
      if (this.elapsed < this.cucumberAt || !still || c.state === 'push' || c.carrying || this.human.up) return;
      const late = this.elapsed > this.cucumberAt + 35;
      if (this.stillFor < (late ? 0.1 : 0.9)) return;
      const f = c.forward;
      const x = c.pos.x - f.x * 0.42, z = c.pos.z - f.z * 0.42;
      const support = this.props.supportAt(x, z, c.pos.y + 0.05).y;
      if (Math.abs(support - c.pos.y) > 0.06 || c.blockedAt(x, c.pos.y + 0.03, c.pos.y + 0.15, z, 0.1)) {
        if (late) c.yaw += 0.8;
        return;
      }
      const prop = this.props.add('cucumber', x, support, z, { rot: c.yaw + 0.2 });
      prop.temporary = true;
      this.cucumber = { prop, t: 0 };
      return;
    }
    const q = this.cucumber;
    if (q.done) return;
    q.t += dt;
    if (q.t > 1.5 && c.grounded && c.state !== 'push') {
      q.done = true;
      c.yaw = Math.atan2(q.prop.pos.x - c.pos.x, q.prop.pos.z - c.pos.z);
      c.locked = true;
      this.lockFor = 1.5;
      c.startle();
      this.audio.sting();
      this.audio.meow('yowl');
      this.audio.hiss();
      this.noise(16, c.pos);
      this.fx.float({ x: c.pos.x, y: c.pos.y + 0.9, z: c.pos.z }, 'CUCUMBER', 'big');
      this.fx.sprite('bang', { x: c.pos.x, y: c.pos.y + 0.6, z: c.pos.z }, { size: 0.16, life: 0.9, onTop: true });
      this.rig.shake = 0.8;
      const side = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
      this.rig.setShot(c.pos.clone().addScaledVector(side, 1.25).add(new THREE.Vector3(0, 0.55, 0)), c.pos.clone().add(new THREE.Vector3(0, 0.45, 0)), 9);
      this.shotFor = 1.5;
      this.slowFor = 0.55;
      this.addScore(100);
      this.task('cucumber');
    }
  }

  updateHumanEncounter(dt) {
    const c = this.controller;
    if (this.lockFor > 0) {
      this.lockFor -= dt;
      if (this.lockFor <= 0) c.locked = false;
    }
    if (this.caughtFor > 0) {
      this.caughtFor -= dt;
      if (this.caughtFor <= 0) {
        c.locked = false;
        c.setState('free');
        this.human.sendBack();
        if (this.strikes >= 3 && !this.shift.overtime) this.endShift('caught');
      }
      return;
    }
    const human = this.human;
    if (!human.up || this.shift.finale) return;
    // Don't stand inside their ankles.
    const dx = c.pos.x - human.pos.x, dz = c.pos.z - human.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.27 && d > 0.001 && c.pos.y < 0.6) {
      c.pos.x += (dx / d) * (0.27 - d);
      c.pos.z += (dz / d) * (0.27 - d);
    }
    if (human.state === 'returning' || human.state === 'rising') {
      this.suspicion = 0;
      return;
    }
    const seen = !this.hidden && human.canSee({ x: c.pos.x, y: c.pos.y + 0.2, z: c.pos.z });
    const loafing = c.state === 'loaf' || c.state === 'box';
    const innocent = loafing && c.pos.y <= 0.65;
    if (seen && !innocent) {
      this.suspicion += dt * (c.speed > 0.3 || !c.grounded ? 2.2 : 1.1) * (d < 1 ? 1.5 : 1);
      if (this.suspicion >= 1) this.caught();
    } else {
      this.suspicion = Math.max(0, this.suspicion - dt * 1.2);
      if (seen && innocent && !this.sawInnocent) {
        this.sawInnocent = true;
        this.audio.mumble('aww', human.pos);
        this.fx.float(this.headOfHuman(), '“Oh. You’re asleep. Good kitty.”', 'soft');
        this.human.t = Math.max(this.human.t, 3.2);
      }
    }
    if (this.suspicion > 0.05) {
      this.bangIn = (this.bangIn || 0) - dt;
      if (this.bangIn <= 0) {
        this.bangIn = 0.22;
        this.fx.sprite('bang', { x: human.pos.x, y: 2.0, z: human.pos.z }, { size: 0.1 + this.suspicion * 0.18, life: 0.24, vy: 0, onTop: true });
      }
    }
  }

  updateWake(dt, move) {
    const c = this.controller;
    this.quietFor += dt;
    // The alarm clock goes on complaining after it lands.
    if (this.ringing) {
      this.ringing.t -= dt;
      this.noise(dt * 24, this.ringing.at);
      if (this.ringing.t <= 0) this.ringing = null;
    }
    if (c.zooming && c.speed > 2 && c.grounded) this.noise(dt * 2.6, c.pos);
    if (c.state === 'scratch') {
      this.audio.scratch();
      this.noise(dt * 2, c.pos);
      if (c.stateT > 2.4) c.setState('free');
    }
    if (!this.human.up && this.quietFor > 1.4) {
      const calm = c.state === 'loaf' || c.state === 'box' || c.state === 'knead';
      this.wake = Math.max(0, this.wake - dt * (this.shift.finale ? 1.6 : calm ? 13 : 5.5));
    }
    if (this.time - this.lastScoreAt > 5) this.combo = 0;
    void move;
  }

  updateClock(dt) {
    if (this.shift.overtime || this.shift.finale) return;
    if (this.elapsed >= this.shift.duration) this.endShift('time');
    else if (this.shift.duration - this.elapsed < 20) {
      this.tickIn = (this.tickIn || 0) - dt;
      if (this.tickIn <= 0) {
        this.tickIn = 1;
        this.audio.tone({ freq: 1500, dur: 0.04, peak: 0.09, type: 'square' });
      }
    }
  }

  updateMood(dt) {
    const c = this.controller;
    const cosy = c.state === 'loaf' || c.state === 'box' || c.state === 'knead' || c.state === 'ride' || c.idle === 'loaf' || this.eating;
    this.audio.purr(!!cosy);
    if (cosy) {
      this.heartIn = (this.heartIn || 1) - dt;
      if (this.heartIn <= 0) {
        this.heartIn = rand(1.6, 2.6);
        this.fx.hearts({ x: c.pos.x, y: c.pos.y + 0.36, z: c.pos.z }, 1);
      }
    }
    let mode = 'sneak';
    if (this.shift.finale && this.human.up) mode = 'dawn';
    else if (this.human.up) mode = 'alert';
    else if (this.combo >= 2 || c.zooming || this.shift.finale) mode = 'chaos';
    if (mode === 'chaos') this.chaosUntil = this.time + 4;
    else if (mode === 'sneak' && this.time < (this.chaosUntil || 0)) mode = 'chaos';
    this.music.setMode(mode);
    // Lights come up when somebody else is.
    this.world.hemi.intensity = damp(this.world.hemi.intensity, this.human.up ? 1.9 : 1.35, 2, dt);
    if (this.shift.finale) this.world.sky.value = damp(this.world.sky.value, this.servedUp ? 0.85 : this.human.up ? 0.6 : 0.3, 0.3, dt);
  }

  updateLook() {
    const c = this.controller;
    let target = null;
    if (c.state === 'push') target = this.rig.camera.position;
    else if (this.human.up && this.human.state !== 'rising' && Math.hypot(this.human.pos.x - c.pos.x, this.human.pos.z - c.pos.z) < 2.6) {
      target = (this.lookVec ||= new THREE.Vector3()).set(this.human.pos.x, 1.5, this.human.pos.z);
    } else if (c.idle === 'sit' || c.state === 'box' || c.state === 'ride' || (c.state === 'loaf' && c.stateT > 1)) target = this.rig.camera.position;
    else if (c.state === 'free' || c.state === 'swat') {
      const prop = this.props.target(c.pos, c.yaw, 0.9);
      if (prop) target = (this.lookVec ||= new THREE.Vector3()).set(prop.pos.x, prop.pos.y + prop.def.h * 0.6, prop.pos.z);
    }
    this.lookTarget = target;
  }

  flashHint(html, seconds) {
    this.tempHint = { html, until: this.time + seconds };
  }

  tutorialHint(dt) {
    const tut = this.tutorial;
    if (!tut) return null;
    const c = this.controller;
    tut.t += dt;
    tut.moved += c.speed * dt;
    tut.looked += Math.abs(this.input.lookX) + Math.abs(this.input.lookY) + (this.input.down('ArrowLeft', 'ArrowRight') ? 5 : 0);
    const steps = [
      ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to pad about. <kbd>Shift</kbd> for zoomies.', () => tut.moved > 1.6],
      [this.input.locked ? 'Look around with the mouse.' : 'Drag with the mouse to look around (or use the arrow keys).', () => tut.looked > 160 || tut.t > 7],
      ['Face the coffee table and press <kbd>Space</kbd>. The paw print shows where you will land.', () => c.pos.y > 0.3],
      ['Swat with <kbd>E</kbd>. Better: <strong>hold</strong> <kbd>E</kbd> beside something near an edge.', () => this.shiftStats.eyes > 0 || this.shiftStats.broken >= 3],
      ['Racket wakes your human (top right). <kbd>C</kbd> loafs and looks innocent.', () => tut.t > 9],
    ];
    const step = steps[tut.step];
    if (!step) {
      this.tutorial = null;
      this.save.tutorialDone = true;
      this.persist();
      return null;
    }
    if (tut.t > 1 && step[1]()) {
      tut.step += 1;
      tut.t = 0;
      this.audio.blip(true);
    }
    return this.elapsed > 1.4 ? step[0] : null;
  }

  updateHud(dt) {
    const c = this.controller;
    const ui = this.ui;
    const shift = this.shift;
    this.introCard -= dt;

    const items = this.tasks.map((t) => ({ ...t, fresh: t.freshUntil > this.time, text: t.id === 'cucumber' && !t.done ? 'Survive the night' : t.text }));
    let foot = '';
    if (shift.overtime) {
      // Overtime never clocks out, so save a record as soon as it is set.
      if (this.score > this.save.bestOvertime) {
        this.save.bestOvertime = this.score;
        this.persist();
      }
      foot = `Best overtime: ${this.save.bestOvertime.toLocaleString('en-GB')}`;
    } else if (!shift.finale && this.tasks.every((t) => t.done)) foot = 'Clock out at your bed (F)';
    ui.order(shift.overtime ? 'Overtime: no rules' : `Shift ${this.number} · ${shift.name}`, items, foot);
    // Tuck the card away when the cat is busy, unless it just changed.
    const busy = c.state === 'push';
    ui.orderStyle(busy, this.introCard < 0 && c.speed > 1.2 && !items.some((t) => t.fresh));

    let minutes = 180 + (shift.duration ? (this.elapsed / shift.duration) * 180 : 0);
    if (shift.finale) minutes = Math.min(359, 345 + this.elapsed / 6);
    ui.clock(minutes, minutes > 330, !shift.overtime);

    const human = this.human;
    if (shift.finale) {
      ui.wake(this.wake, human.up ? 'Awake. Grumpy.' : 'Get them up!', human.up ? 'up' : this.wake > 55 ? 'stirring' : '');
    } else {
      ui.wake(human.up ? 100 : this.wake, human.up ? (human.state === 'returning' ? 'Going back to bed' : 'THEY’RE UP') : this.wake > 62 ? 'Stirring…' : this.wake > 25 ? 'Dozing' : 'Fast asleep', human.up ? 'up' : this.wake > 62 ? 'stirring' : '');
    }
    ui.score(this.score);
    ui.combo(this.combo);
    ui.strikes(this.strikes);
    ui.zoom(c.zoom);

    // The bottom of the screen: a lesson, then whatever can be done here.
    let hint = this.tutorialHint(dt);
    if (this.tempHint && this.tempHint.until > this.time) hint = this.tempHint.html;
    else if (!hint && !human.up && !shift.finale && !shift.overtime && this.elapsed - this.progressAt > 45 && this.tasks.some((t) => !t.done)) {
      hint = 'Lost the thread? Hold <kbd>Tab</kbd> to sniff out your jobs.';
    } else if (human.up && !shift.finale && this.caughtFor <= 0) {
      hint = this.hidden ? 'Hidden. Stay put.' : c.state === 'loaf' ? (c.pos.y > 0.65 ? 'Loafing up here looks guilty. Get down.' : 'Looking very innocent.') : 'Hide under furniture or press <kbd>C</kbd> to loaf.';
    } else if (shift.finale && !human.up && !hint && c.state !== 'knead') {
      hint = this.wake < 15 && this.elapsed > 4 ? 'Ideas: meow in their ear, knock things off the nightstand, sit on their face.' : null;
    } else if (shift.finale && this.servedUp) hint = 'Breakfast is served. To your bowl.';
    ui.hint(hint);

    let prompt = null;
    const use = c.grounded && !c.locked && c.state !== 'push' ? this.available() : null;
    if (c.state === 'push') prompt = 'Keep holding… <kbd>don’t blink</kbd>';
    else if (use) prompt = `<kbd>F</kbd> ${use.text}`;
    else if (c.grounded && c.state === 'free' && !c.locked) {
      const target = this.props.target(c.pos, c.yaw);
      if (target) {
        const edge = !target.def.tall && this.props.edgeDirection(target);
        prompt = edge ? `<kbd>E</kbd> swat the ${target.def.name} · <strong>hold</strong> to stare and push` : `<kbd>E</kbd> swat the ${target.def.name}`;
      }
    } else if (c.state === 'box') prompt = '<kbd>Space</kbd> to leap out';
    const roll = this.roll.anchor;
    if (!prompt && this.roll.progress < 1 && c.pos.y < 0.6 && Math.hypot(c.pos.x - roll.x, c.pos.z - roll.z) < 0.6) prompt = '<kbd>E</kbd> swat the loo roll';
    ui.prompt(prompt);
    ui.keys(this.keysShown || (this.number === 1 && this.elapsed < 14));
  }

  // ---------------------------------------------------------------- Finding things

  /** Where an unfinished job is waiting, or null if it can be done anywhere. */
  spotFor(id) {
    const props = this.props.props;
    const near = (list) => {
      const p = this.controller.pos;
      return list.sort((a, b) => a.pos.distanceToSquared(p) - b.pos.distanceToSquared(p))[0];
    };
    const perched = (q) => q.state === 'rest' && !q.scored && q.def.value > 0 && q.pos.y > 0.2 && !this.shut(q.pos);
    const at = (v, up, label) => v && { x: v.x, y: v.y + up, z: v.z, label };
    const prop = (type) => props.find((q) => q.type === type && q.state !== 'broken');
    switch (id) {
      case 'knock': return at(near(props.filter(perched))?.pos, 0.2, 'Knock this off');
      case 'eye': return at(near(props.filter((q) => perched(q) && !q.def.tall && this.props.edgeDirection(q)))?.pos, 0.2, 'Stare and push');
      case 'box': return { x: -0.9, y: 0.4, z: 3.7, label: 'The box' };
      case 'ride': return at(this.vacuum.pos, 0.3, 'Ride me');
      case 'fish': return at(prop('fish')?.pos, 0.2, 'Sardine');
      case 'glass': return at(near(props.filter((q) => perched(q) && q.def.breaks && q.pos.x > 1.6 && q.pos.z > -0.5))?.pos, 0.2, 'Kitchenware');
      case 'summit': return { x: 5.55, y: 1.95, z: 0.05, label: 'The summit' };
      case 'email': return { x: -2.1, y: 0.98, z: -4.44, label: 'Laptop' };
      case 'roll': return at(this.roll.anchor, 0.12, 'Loo roll');
      case 'plant': return at(prop('monstera')?.pos, 0.55, 'Monstera');
      case 'gift': return this.controller.carrying?.type === 'toyMouse' ? { x: PILLOW.x, y: 0.85, z: PILLOW.z + 0.2, label: 'Pillow' } : at(prop('toyMouse')?.pos, 0.2, 'Toy mouse');
      case 'knead': return { x: 4.4, y: 0.9, z: -2.9, label: 'Knead here' };
      case 'clock': return at(prop('alarmClock')?.pos, 0.2, 'Alarm clock');
      case 'wake': return { x: 5.45, y: 1.0, z: -2.9, label: 'Their face' };
      case 'eat': return this.servedUp ? { x: 2.05, y: 0.3, z: 4.62, label: 'Breakfast' } : null;
      default: return null;
    }
  }

  /** Behind a door that has not been opened tonight. */
  shut(pos) {
    const open = (name) => this.world.doors[name].open;
    if (pos.x > 1.56 && pos.z > -0.44) return !open('kitchen');
    if (pos.z < -0.56) return !open(pos.x < -0.5 ? 'study' : 'bedroom');
    return false;
  }

  /** The markers to show this frame. */
  beacons() {
    if (this.state !== 'play' || this.paused) return [];
    const open = this.tasks.filter((t) => !t.done);
    const sniffing = this.input.down('Tab');
    if (!this.shift.finale && !this.shift.overtime && this.tasks.length && !open.length) return [{ x: 0.75, y: 0.3, z: 4.42, label: 'Clock out' }];
    if (this.servedUp) return [this.spotFor('eat')].filter(Boolean);
    if (!sniffing) return [];
    const spots = open.map((t) => this.spotFor(t.id)).filter(Boolean);
    // Two jobs on one object share a marker; the later, more specific one wins.
    return spots.filter((a, i) => !spots.slice(i + 1).some((b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.15));
  }

  // ---------------------------------------------------------------- Endings

  endShift(reason) {
    if (this.state !== 'play') return;
    const success = reason === 'clockout' || (reason === 'time' && this.tasks.every((t) => t.done));
    this.state = 'review';
    this.input.enabled = false;
    this.input.clear();
    this.input.releaseLock();
    this.audio.purr(false);
    this.audio.tension(0);
    this.audio.stamp();
    this.music.setMode('title');
    this.ui.prompt('');
    this.ui.hint('');
    this.ui.hideBanner();
    const done = this.tasks.filter((t) => t.done).length;
    const early = reason === 'clockout' ? Math.floor((this.shift.duration - this.elapsed) / 20) : 0;
    let treats = Math.floor(this.score / 90) + done * 3 + (success ? 6 : 0) + Math.max(0, early);
    if (!success) treats = Math.ceil(treats / 2);
    this.save.treats += treats;
    const st = this.save.stats;
    st.score += this.score;
    st.broken += this.shiftStats.broken;
    st.eyes += this.shiftStats.eyes;
    st.caught += this.shiftStats.caught;
    if (success) this.save.shift = Math.min(5, this.number + 1);
    this.persist();
    this.showReview({ reason, success, treats, early, done });
  }

  showReview(r) {
    const rating = [...RATINGS].reverse().find(([min]) => this.score >= min)[1];
    const why = r.reason === 'caught' ? 'You have been shut in the bathroom. Three strikes.' : r.success ? 'Shift complete. Human none the wiser.' : 'Dawn broke before the work order did. Have another go.';
    const dialog = this.ui.review(`
      <h2 id="review-title">Performance review · Shift ${this.number}</h2>
      <p class="note">${why}</p>
      <p class="stamp ${r.success ? 'good' : ''}">${r.success ? rating : 'See me'}</p>
      <ul class="results">
        ${this.tasks.map((t) => `<li><span>${t.done ? '✓' : '✗'} ${t.text}</span><span>${t.done ? 'done' : `${t.count}/${t.goal}`}</span></li>`).join('')}
        <li><span>Mischief</span><span>${this.score.toLocaleString('en-GB')}</span></li>
        <li><span>Objects relocated</span><span>${this.shiftStats.broken}</span></li>
        <li><span>Eye contact maintained</span><span>${this.shiftStats.eyes}</span></li>
        <li><span>Times caught</span><span>${this.shiftStats.caught}</span></li>
        ${r.early > 0 ? `<li><span>Early finish bonus</span><span>+${r.early}</span></li>` : ''}
        <li><span><strong>Treats earned</strong></span><span><strong>${r.treats}</strong></span></li>
      </ul>
      <div class="menu row">
        <button type="button" data-do="quit">Quit to title</button>
        <button type="button" class="primary" data-do="shop">Staff benefits →</button>
      </div>`);
    dialog.querySelector('[data-do="quit"]').onclick = () => { this.audio.blip(); this.ui.closeReview(); this.toTitle(); };
    dialog.querySelector('[data-do="shop"]').onclick = () => { this.audio.blip(true); this.showShop(r.success); };
  }

  showShop(success, focusId) {
    const item = (it, hat) => {
      const owned = this.save.owned.includes(it.id);
      const wearing = this.save.wearing === it.id;
      const label = owned ? (hat ? (wearing ? 'Wearing · take off' : 'Owned · wear') : 'Owned') : `${it.cost} treats`;
      const disabled = (!owned && this.save.treats < it.cost) || (owned && !hat);
      return `<button type="button" class="${owned ? 'owned' : ''}" data-item="${it.id}" data-hat="${hat ? 1 : ''}" ${disabled ? 'disabled' : ''}>
        <strong>${it.name}</strong><span>${it.text}</span><em>${label}</em></button>`;
    };
    const next = success ? this.save.shift : this.number;
    const dialog = this.ui.review(`
      <h2 id="review-title">Staff benefits</h2>
      <div class="shop-head"><span>Perks</span><span class="treats">${this.save.treats} treats</span></div>
      <div class="shop">${UPGRADES.map((u) => item(u, false)).join('')}</div>
      <div class="shop-head"><span>Uniform</span></div>
      <div class="shop">${HATS.map((u) => item(u, true)).join('')}</div>
      <div class="menu row">
        <button type="button" data-do="quit">Quit to title</button>
        <button type="button" class="primary" data-do="next">${success ? `Start shift ${next}` : `Retry shift ${next}`} →</button>
      </div>`);
    for (const button of dialog.querySelectorAll('[data-item]')) {
      button.onclick = () => {
        const id = button.dataset.item;
        const isHat = !!button.dataset.hat;
        const def = [...UPGRADES, ...HATS].find((x) => x.id === id);
        if (!this.save.owned.includes(id)) {
          if (this.save.treats < def.cost) return;
          this.save.treats -= def.cost;
          this.save.owned.push(id);
          if (isHat) this.save.wearing = id;
          this.audio.chime([76, 83, 88]);
        } else if (isHat) {
          this.save.wearing = this.save.wearing === id ? 'none' : id;
          this.audio.blip(true);
        }
        this.cat.setAccessory(this.save.wearing);
        this.persist();
        this.showShop(success, id);
      };
    }
    dialog.querySelector('[data-do="quit"]').onclick = () => { this.audio.blip(); this.ui.closeReview(); this.toTitle(); };
    dialog.querySelector('[data-do="next"]').onclick = () => {
      this.audio.blip(true);
      this.ui.closeReview();
      this.input.enabled = true;
      this.startShift(next);
      this.input.requestLock();
    };
    if (focusId) dialog.querySelector(`[data-item="${focusId}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }

  served() {
    this.servedUp = true;
    this.kibble.visible = true;
    this.audio.kibble();
    this.ui.banner('Breakfast is served', 'To your bowl.', 'gold', 3);
    this.fx.sparkle({ x: 2.05, y: 0.25, z: 4.62 }, 14);
  }

  eatBreakfast() {
    const c = this.controller;
    c.pos.set(2.05, 0, 4.34);
    c.yaw = 0;
    c.setState('eat');
    c.speed = 0;
    c.locked = true;
    this.task('eat');
    this.state = 'ending';
    this.endingT = 0;
    this.input.enabled = false;
    this.input.releaseLock();
    this.ui.prompt('');
    this.ui.hint('');
    this.ui.hud(false);
    this.music.setMode('dawn');
    this.audio.crunch();
    this.audio.purr(true);
    // The human steps back out of the picture to watch.
    this.human.pos.set(1.72, 0, 3.55);
    this.human.yaw = Math.atan2(2.05 - 1.72, 4.4 - 3.55);
    this.rig.setShot(new THREE.Vector3(2.8, 0.36, 4.72), new THREE.Vector3(2.02, 0.2, 4.42), 2.5);
    this.rig.blend = 1;
  }

  /** The closing scene: breakfast, then the certificate. */
  updateEnding(dt) {
    if (this.state !== 'ending') return;
    this.endingT += dt;
    const t = this.endingT;
    const c = this.controller;
    this.world.sky.value = damp(this.world.sky.value, 1, 0.5, dt);
    const step = (at) => t >= at && t - dt < at;
    if (step(1.4) || step(2.8)) { this.audio.crunch(); this.fx.hearts({ x: 2.05, y: 0.35, z: 4.4 }, 3); }
    if (step(4.4)) {
      c.setState('sit');
      c.yaw = Math.atan2(0.72, -0.34);
      this.audio.meow('mrrp');
      this.anim.meow(0.35);
      this.rig.setShot(new THREE.Vector3(2.77, 0.46, 4.0), new THREE.Vector3(2.03, 0.3, 4.36), 3);
    }
    if (step(6.6)) { c.setState('loaf'); this.fx.hearts({ x: 2.05, y: 0.4, z: 4.34 }, 5); }
    if (step(8.6)) this.certificate();
  }

  certificate() {
    const st = this.save.stats;
    const total = st.score + this.score;
    st.score = total;
    st.broken += this.shiftStats.broken;
    st.eyes += this.shiftStats.eyes;
    this.save.finished = true;
    this.persist();
    this.audio.chime([60, 64, 67, 72, 76, 79, 84], 0, 0.11);
    const name = COATS.find((x) => x.id === this.save.coat)?.name || 'Marmalade';
    const dialog = this.ui.review(`
      <h2 id="review-title">End of the night</h2>
      <div class="certificate">
        <p>This certifies that</p>
        <h3>Biscuit (${name})</h3>
        <p>is <strong>Employee of the Month</strong>,<br>having relocated ${st.broken} objects, held eye contact ${st.eyes} times,<br>been caught ${st.caught} times and regretted nothing.</p>
        <p>Total mischief: ${total.toLocaleString('en-GB')}</p>
      </div>
      <p class="note">Biscuit then slept for eleven hours, on the clean laundry.</p>
      <div class="menu row">
        <button type="button" data-do="quit">Back to title</button>
        <button type="button" class="primary" data-do="over">Work overtime →</button>
      </div>`);
    this.state = 'review';
    dialog.querySelector('[data-do="quit"]').onclick = () => { this.ui.closeReview(); this.toTitle(); };
    dialog.querySelector('[data-do="over"]').onclick = () => {
      this.ui.closeReview();
      this.input.enabled = true;
      this.startShift(6);
      this.input.requestLock();
    };
  }
}
