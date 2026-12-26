// Procedural animation: gaits with planted feet (inverse kinematics), body
// flex, poses for everything a cat does, a sprung tail, blinks and head look.
//
// Poses are flat records of numbers. Locomotion is computed every frame; an
// action pose (sit, loaf, swat, ...) is smoothed and blended over the top.
import * as THREE from 'three';
import { jointPos } from './model.js';
import { TAU, clamp, lerp, smoothstep, damp } from '../util.js';

// Front left, front right, hind left, hind right: where each paw rests.
const HOME = [[0.053, 0.048, 0.09], [-0.053, 0.048, 0.09], [0.06, 0.028, -0.128], [-0.06, 0.028, -0.128]];
const TAIL_REST = [16, 31, 47, 63, 78, 86, 100];
const DEG = Math.PI / 180;

const SIZES = { hips: 3, hr: 3, sr: 3, cr: 3, nr: 3, er: 3, p0: 3, p1: 3, p2: 3, p3: 3, pp: 4, hk: 2, tp: 7, ty: 7, ear: 1, eyes: 1, mouth: 1, pupil: 1, puff: 1 };
const KEYS = Object.keys(SIZES);

function makePose() {
  const p = {};
  for (const k of KEYS) p[k] = new Array(SIZES[k]).fill(0);
  return p;
}

function neutral(p) {
  for (const k of KEYS) p[k].fill(0);
  for (let i = 0; i < 4; i++) for (let a = 0; a < 3; a++) p[`p${i}`][a] = HOME[i][a];
  p.eyes[0] = 1;
  p.pupil[0] = 0.3;
  return p;
}

function blend(out, a, b, t) {
  for (const k of KEYS) for (let i = 0; i < SIZES[k]; i++) out[k][i] = a[k][i] + (b[k][i] - a[k][i]) * t;
  return out;
}

const set = (arr, ...v) => { for (let i = 0; i < v.length; i++) arr[i] = v[i]; };
/** Mirrored paw pair. */
const pair = (p, first, x, y, z) => { set(p[`p${first}`], x, y, z); set(p[`p${first + 1}`], -x, y, z); };

/** Give the elevation each tail segment should have, get joint angles. */
function tailShape(p, degrees) {
  let total = p.hr[0];
  for (let i = 0; i < 7; i++) {
    const delta = degrees[i] * DEG - TAIL_REST[i] * DEG - total;
    p.tp[i] = delta;
    total += delta;
  }
}

const bell = (t, start, end) => Math.sin(Math.PI * clamp((t - start) / (end - start), 0, 1));

const POSES = {
  sit(p, t) {
    set(p.hips, 0, -0.112, 0.02);
    p.hr[0] = -0.74; p.sr[0] = 0.04; p.cr[0] = 0.02;
    p.nr[0] = 0.33; p.er[0] = 0.4;
    pair(p, 0, 0.042, 0.048, 0.062);
    pair(p, 2, 0.092, 0.028, -0.062);
    set(p.hk, -1.2, -1.2);
    tailShape(p, [-30, -18, -8, 0, 2, 4, 14]);
    for (let i = 0; i < 7; i++) p.ty[i] = 0.18 + i * 0.045;
    p.ty[6] += Math.sin(t * 2.3) * 0.3;
  },
  loaf(p, t) {
    set(p.hips, 0, -0.128, 0.012);
    p.nr[0] = -0.12; p.er[0] = 0.14;
    pair(p, 0, 0.036, 0.034, 0.112);
    pair(p, 2, 0.078, 0.028, -0.078);
    set(p.hk, -1.35, -1.35);
    tailShape(p, [-48, -30, -6, 0, 0, 0, 4]);
    for (let i = 0; i < 7; i++) p.ty[i] = 0.3 + i * 0.05;
    p.eyes[0] = 0.34 + Math.sin(t * 0.7) * 0.08;
    p.sr[2] = 0.02;
  },
  groom(p, t) {
    POSES.sit(p, t);
    const lick = Math.sin(t * 11);
    set(p.p0, 0.02, 0.222 + lick * 0.008, 0.172);
    p.pp[0] = -0.7;
    p.nr[0] = 0.55 + lick * 0.06; p.er[0] = 0.55 + lick * 0.1;
    p.er[1] = 0.2; p.er[2] = 0.16;
    p.eyes[0] = 0.08;
  },
  yawn(p, t) {
    POSES.sit(p, t);
    const open = bell(t, 0.2, 2.1);
    p.mouth[0] = open * 1.25;
    p.er[0] -= open * 0.6; p.nr[0] -= open * 0.25;
    p.eyes[0] = 1 - open;
    p.ear[0] = open * 0.5;
  },
  stretch(p, t) {
    const s = bell(t, 0, 2.6);
    set(p.hips, 0, 0.012 * s, -0.02 * s);
    p.hr[0] = 0.4 * s; p.cr[0] = 0.08 * s;
    p.nr[0] = -0.45 * s; p.er[0] = -0.25 * s;
    pair(p, 0, 0.056, lerp(0.048, 0.03, s), lerp(0.09, 0.235, s));
    tailShape(p, [62, 76, 88, 96, 98, 92, 78]);
    p.eyes[0] = 1 - s * 0.8;
  },
  crouch(p, t) {
    set(p.hips, Math.sin(t * 24) * 0.006, -0.082, -0.01);
    p.hr[1] = Math.sin(t * 24) * 0.11;
    p.cr[0] = 0.06; p.nr[0] = 0.02; p.er[0] = -0.05;
    pair(p, 0, 0.056, 0.048, 0.13);
    pair(p, 2, 0.072, 0.028, -0.12);
    set(p.hk, -0.7, -0.7);
    tailShape(p, [6, 2, 0, 0, 0, 4, 12]);
    for (let i = 0; i < 7; i++) p.ty[i] = Math.sin(t * 11 - i * 0.7) * 0.22;
    p.pupil[0] = 0.8;
  },
  air(p, t, ctx) {
    const k = smoothstep(-2.2, 2.2, ctx.vy);
    pair(p, 0, 0.052, lerp(0.02, 0.165, k), lerp(0.175, 0.21, k));
    pair(p, 2, lerp(0.075, 0.062, k), lerp(0.1, 0.06, k), lerp(-0.075, -0.265, k));
    set(p.hk, lerp(-0.7, 0.75, k), lerp(-0.7, 0.75, k));
    p.hr[0] = lerp(0.26, -0.34, k);
    p.cr[0] = lerp(-0.1, 0.05, k);
    p.nr[0] = lerp(-0.18, 0.12, k); p.er[0] = lerp(-0.1, 0.14, k);
    p.pp[0] = p.pp[1] = lerp(-0.2, 0.7, k);
    tailShape(p, [lerp(40, 4, k), lerp(52, 2, k), lerp(64, 0, k), lerp(74, 0, k), lerp(80, 4, k), lerp(80, 12, k), lerp(70, 20, k)]);
    p.pupil[0] = 0.65;
  },
  land(p) {
    set(p.hips, 0, -0.07, 0);
    p.cr[0] = 0.12; p.nr[0] = 0.18;
    pair(p, 0, 0.062, 0.048, 0.12);
    pair(p, 2, 0.072, 0.028, -0.115);
    set(p.hk, -0.75, -0.75);
    tailShape(p, [22, 30, 42, 56, 66, 70, 70]);
  },
  startle(p, t) {
    set(p.hips, 0, 0.032, 0);
    p.hr[0] = -0.34; p.sr[0] = 0.12; p.cr[0] = 0.56;
    p.nr[0] = -0.12; p.er[0] = -0.18;
    pair(p, 0, 0.078, 0.048, 0.11);
    pair(p, 2, 0.085, 0.028, -0.15);
    tailShape(p, [78, 88, 92, 96, 96, 92, 86]);
    p.ear[0] = 1; p.pupil[0] = 1.05; p.puff[0] = 1;
    p.mouth[0] = 0.55;
    p.sr[2] = Math.sin(t * 40) * 0.03;
  },
  swat(p, t) {
    const lift = bell(t, 0, 0.2);
    const strike = bell(t, 0.1, 0.42);
    set(p.p0, 0.053 + lift * 0.03 - strike * 0.06, 0.048 + lift * 0.13 + strike * 0.07, 0.09 + lift * 0.05 + strike * 0.19);
    p.pp[0] = lift * 0.9 - strike * 0.4;
    p.cr[0] = 0.08 + strike * 0.12; p.cr[1] = -strike * 0.25;
    set(p.hips, 0, -0.022, 0);
    p.er[0] = 0.22; p.nr[0] = 0.1;
    tailShape(p, [30, 38, 46, 56, 68, 84, 96]);
    p.pupil[0] = 0.7;
  },
  push(p, t, ctx) {
    const k = ctx.progress;
    set(p.hips, 0, -0.058, 0);
    p.cr[0] = 0.04; p.nr[0] = 0.16; p.er[0] = 0.1;
    set(p.p0, 0.022, 0.062 + Math.sin(k * 26) * 0.006 + Math.min(k * 5, 1) * 0.045, 0.125 + k * 0.15);
    p.pp[0] = 0.25 - k * 0.4;
    pair(p, 2, 0.072, 0.028, -0.12);
    set(p.hk, -0.6, -0.6);
    tailShape(p, [40, 58, 72, 84, 92, 100, 118]);
    p.ty[5] = Math.sin(t * 3.4) * 0.35; p.ty[6] = Math.sin(t * 3.4 - 0.8) * 0.45;
    p.eyes[0] = 0.78; p.pupil[0] = 0.55;
  },
  scratch(p, t) {
    set(p.hips, 0, -0.035, 0.015);
    p.hr[0] = -0.62; p.cr[0] = -0.08; p.nr[0] = 0.3; p.er[0] = 0.28;
    const s = Math.sin(t * 17);
    set(p.p0, 0.045, 0.245 + s * 0.045, 0.19);
    set(p.p1, -0.045, 0.245 - s * 0.045, 0.19);
    p.pp[0] = p.pp[1] = -0.9;
    tailShape(p, [48, 66, 80, 90, 96, 100, 112]);
    p.eyes[0] = 0.45;
  },
  knead(p, t) {
    set(p.hips, Math.sin(t * 4.4) * 0.008, -0.022, 0);
    p.cr[2] = Math.sin(t * 4.4) * 0.05;
    set(p.p0, 0.056, 0.048 + Math.max(0, Math.sin(t * 4.4)) * 0.048, 0.105);
    set(p.p1, -0.056, 0.048 + Math.max(0, -Math.sin(t * 4.4)) * 0.048, 0.105);
    p.nr[0] = 0.16; p.er[0] = 0.18;
    tailShape(p, [50, 66, 78, 88, 94, 100, 110]);
    p.eyes[0] = 0.22;
  },
  eat(p, t) {
    set(p.hips, 0, -0.048, 0);
    p.hr[0] = 0.12; p.cr[0] = 0.18;
    p.nr[0] = 0.66 + Math.sin(t * 13) * 0.07; p.er[0] = 0.5 + Math.sin(t * 13 + 1) * 0.1;
    p.mouth[0] = Math.max(0, Math.sin(t * 13)) * 0.35;
    pair(p, 2, 0.07, 0.028, -0.12);
    set(p.hk, -0.4, -0.4);
    tailShape(p, [30, 40, 50, 62, 76, 90, 104]);
    p.eyes[0] = 0.5;
  },
  caught(p, t) {
    POSES.crouch(p, 0);
    p.hr[1] = 0; p.hips[0] = 0; p.hips[1] = -0.092;
    p.ear[0] = 1; p.eyes[0] = 0.85; p.pupil[0] = 0.95;
    p.nr[0] = 0.12; p.er[0] = -0.22;
    tailShape(p, [-30, -22, -8, -2, 0, 0, 2]);
    for (let i = 0; i < 7; i++) p.ty[i] = 0.24;
  },
};

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _e = new THREE.Euler();
const _one = new THREE.Vector3(1, 1, 1);
const _m = new THREE.Matrix4();
const BACK = new THREE.Vector3(0, 0, -1);
const FRONT = new THREE.Vector3(0, 0, 1);

export class CatAnimator {
  constructor(model) {
    this.model = model;
    this.loco = neutral(makePose());
    this.action = neutral(makePose());
    this.actionTarget = neutral(makePose());
    this.out = neutral(makePose());
    this.weight = 0;
    this.phase = 0;
    this.time = 0;
    this.tail = Array.from({ length: 7 }, () => ({ p: 0, pv: 0, y: 0, yv: 0 }));
    this.look = { yaw: 0, pitch: 0 };
    this.blinkIn = 2;
    this.blinkT = 1;
    this.earTwitchIn = 3;
    this.earTwitch = [0, 0];
    this.meowT = 1;
    this.meowLen = 0.6;
    this.stepCallback = null;
    this.stance = [true, true, true, true];
    this.mChest = new THREE.Matrix4();
    this.mHips = new THREE.Matrix4();
    this.qChest = new THREE.Quaternion();
  }

  meow(length = 0.6) {
    this.meowT = 0;
    this.meowLen = length;
  }

  locomotion(dt, s) {
    const p = neutral(this.loco);
    const t = this.time;
    const speed = Math.abs(s.speed);
    const stepSpeed = Math.max(speed, Math.min(Math.abs(s.omega) * 0.13, 0.55));
    const wt = smoothstep(0.75, 1.2, speed);
    const wg = smoothstep(2.15, 2.9, speed);
    const stride = lerp(lerp(0.25, 0.38, wt), 0.74, wg);
    const duty = lerp(lerp(0.64, 0.5, wt), 0.36, wg);
    const moving = smoothstep(0.02, 0.22, stepSpeed);
    const freq = stepSpeed / stride;
    if (s.grounded) this.phase = (this.phase + dt * freq) % 1;

    // Footfall order: walk LH LF RH RF, trot diagonals, gallop hinds then fores.
    const walk = [0.25, 0.75, 0, 0.5];
    const trot = [0, 0.5, 0.5, 0];
    const gallop = [0.52, 0.64, 0, 0.1];
    const mix = (a, b, k) => {
      let d = b - a;
      d -= Math.round(d);
      return (a + d * k + 1) % 1;
    };
    const lift = lerp(lerp(0.028, 0.045, wt), 0.082, wg);
    for (let i = 0; i < 4; i++) {
      const offset = mix(mix(walk[i], trot[i], wt), gallop[i], wg);
      const u = (this.phase + offset) % 1;
      const home = HOME[i];
      const stanceTime = duty / Math.max(freq, 0.6);
      // Ground velocity under this paw, in body space, so planted feet do not skate.
      let dx = s.omega * home[2] * stanceTime;
      let dz = (speed - s.omega * home[0]) * stanceTime;
      const reach = Math.hypot(dx, dz);
      const max = lerp(0.14, 0.25, wg);
      if (reach > max) { dx *= max / reach; dz *= max / reach; }
      let k, y = 0, swing = 0;
      const inStance = u < duty;
      if (inStance) k = 0.5 - u / duty;
      else {
        swing = (u - duty) / (1 - duty);
        k = -0.5 + swing * swing * (3 - 2 * swing);
        y = Math.sin(Math.PI * swing);
      }
      if (inStance && !this.stance[i] && moving > 0.6 && s.grounded && this.stepCallback) this.stepCallback(i, speed);
      this.stance[i] = inStance;
      const paw = p[`p${i}`];
      paw[0] = home[0] + dx * k * moving;
      paw[1] = home[1] + y * lift * moving;
      paw[2] = home[2] + dz * k * moving;
      p.pp[i] = y * moving * (i < 2 ? 0.8 : 0.45);
      if (i >= 2) p.hk[i - 2] = -y * moving * 0.45;
    }

    const cycle = this.phase * TAU;
    const bob = Math.cos(cycle * 2) * moving * (1 - wg) * lerp(0.004, 0.009, wt);
    const flex = Math.sin(cycle + 0.7) * wg * moving;
    p.hips[1] = bob + Math.sin(cycle + 2.2) * 0.028 * wg + Math.sin(t * 2.1) * 0.0016;
    p.hr[0] = flex * 0.19;
    p.cr[0] = -flex * 0.27 + Math.sin(t * 2.1) * 0.008;
    p.sr[0] = flex * 0.07;
    const sway = Math.sin(cycle) * 0.05 * (1 - wt) * moving;
    p.hr[2] = sway - clamp(s.omega * speed * 0.028, -0.18, 0.18);
    p.cr[2] = -sway * 0.8;
    const turn = clamp(s.omega, -7, 7);
    p.sr[1] = turn * 0.032;
    p.cr[1] = turn * 0.034;
    p.hr[1] = -turn * 0.022;

    p.nr[0] = wg * 0.2 + wt * 0.06 + Math.cos(cycle * 2 + 1) * 0.03 * moving;
    p.er[0] = -p.nr[0] * 0.7 - p.hr[0] * 0.6 - p.cr[0] * 0.5;

    const still = 1 - moving;
    tailShape(p, [
      lerp(lerp(-4, 55, moving), 14, wg),
      lerp(lerp(10, 70, moving), 12, wg),
      lerp(lerp(24, 80, moving), 8, wg),
      lerp(lerp(42, 90, moving), 8, wg),
      lerp(lerp(60, 98, moving), 12, wg),
      lerp(lerp(82, 112, moving), 20, wg),
      lerp(lerp(104, 134, moving), 30, wg),
    ]);
    for (let i = 0; i < 7; i++) p.ty[i] = Math.sin(t * 1.6 - i * 0.62) * (0.05 + still * 0.085) + Math.sin(cycle - i * 0.5) * 0.06 * moving;
    p.pupil[0] = 0.3 + wg * 0.25;
    p.ear[0] = wg * 0.35;
    return p;
  }

  update(dt, s) {
    this.time += dt;
    const model = this.model;
    const loco = this.locomotion(dt, s);

    const fn = s.action && POSES[s.action];
    if (fn) {
      neutral(this.actionTarget);
      fn(this.actionTarget, s.actionT, s);
      if (this.weight < 0.02) blend(this.action, loco, this.actionTarget, 0.25);
      const rate = s.action === 'swat' ? 45 : s.action === 'air' || s.action === 'startle' || s.action === 'land' ? 20 : 9;
      blend(this.action, this.action, this.actionTarget, 1 - Math.exp(-rate * dt));
      this.weight = damp(this.weight, 1, rate * 1.3, dt);
    } else {
      this.weight = damp(this.weight, 0, 11, dt);
    }
    const p = blend(this.out, loco, this.action, this.weight);

    // Meow overlay.
    if (this.meowT < this.meowLen) {
      this.meowT += dt;
      const open = bell(this.meowT, 0, this.meowLen);
      p.mouth[0] = Math.max(p.mouth[0], open * 0.95);
      p.er[0] -= open * 0.2;
      p.nr[0] -= open * 0.08;
    }

    // Head look.
    let yaw = 0, pitch = 0;
    if (s.lookTarget) {
      model.root.updateMatrixWorld();
      _v.copy(s.lookTarget);
      model.root.worldToLocal(_v);
      _v.y -= 0.31 + p.hips[1];
      _v.z -= 0.2;
      const flat = Math.hypot(_v.x, _v.z);
      const rawYaw = Math.atan2(_v.x, _v.z);
      if (Math.abs(rawYaw) < 2.3 && flat > 0.05) {
        yaw = clamp(rawYaw, -1.35, 1.35);
        pitch = clamp(Math.atan2(_v.y, flat), -0.65, 0.85);
      }
    }
    this.look.yaw = damp(this.look.yaw, yaw, 7, dt);
    this.look.pitch = damp(this.look.pitch, pitch, 7, dt);
    p.nr[1] += this.look.yaw * 0.4;
    p.er[1] += this.look.yaw * 0.52;
    p.nr[0] -= this.look.pitch * 0.35;
    p.er[0] -= this.look.pitch * 0.55;
    p.er[2] += this.look.yaw * 0.08;

    this.apply(dt, p, s);
  }

  apply(dt, p, s) {
    const b = this.model.bones;
    const rot = (bone, r) => bone.rotation.set(r[0], r[1], r[2], 'YXZ');
    b.hips.position.copy(jointPos.hips).add(_v.set(...p.hips));
    rot(b.hips, p.hr);
    rot(b.spine, p.sr);
    rot(b.chest, p.cr);
    rot(b.neck, p.nr);
    rot(b.head, p.er);

    this.mHips.compose(b.hips.position, b.hips.quaternion, _one);
    this.mChest.copy(this.mHips).multiply(_m.compose(b.spine.position, b.spine.quaternion, _one))
      .multiply(_m.compose(b.chest.position, b.chest.quaternion, _one));
    this.qChest.copy(b.hips.quaternion).multiply(b.spine.quaternion).multiply(b.chest.quaternion);

    const flat = (pitch) => _qa.setFromEuler(_e.set(pitch, 0, 0));
    for (const [i, side] of [[0, 'L'], [1, 'R']]) {
      const paw = b[`fPaw${side}`];
      _v3.set(...p[`p${i}`]);
      const mid = this.solve(this.mChest, this.qChest, b[`fShoulder${side}`], b[`fElbow${side}`], paw, _v3, BACK);
      paw.quaternion.copy(mid.invert()).multiply(flat(p.pp[i]));
    }
    for (const [i, side] of [[2, 'L'], [3, 'R']]) {
      const thigh = b[`hThigh${side}`], shin = b[`hShin${side}`], hock = b[`hHock${side}`], paw = b[`hPaw${side}`];
      const target = new THREE.Vector3(...p[`p${i}`]);
      const theta = p.hk[i - 2];
      const offset = jointPos[`hHock${side}`].clone().sub(jointPos[`hPaw${side}`]).applyAxisAngle(_axis.set(1, 0, 0), theta);
      const hockTarget = target.clone().add(offset);
      const worldShin = this.solve(this.mHips, b.hips.quaternion, thigh, shin, hock, hockTarget, FRONT);
      // Point the lower leg from where the hock ended up towards the paw.
      const down = target.sub(this.endPoint).normalize().applyQuaternion(_q.copy(worldShin).invert());
      hock.quaternion.setFromUnitVectors(_v2.copy(paw.position).normalize(), down);
      const worldHock = worldShin.multiply(hock.quaternion);
      paw.quaternion.copy(worldHock.invert()).multiply(flat(p.pp[i]));
    }

    // Tail springs give it follow-through.
    const omega = clamp(s.omega, -8, 8);
    const step = Math.min(dt, 0.034);
    for (let i = 0; i < 7; i++) {
      const j = this.tail[i];
      const ty = p.ty[i] + omega * 0.035 * (i < 5 ? 1 : 0.6);
      const tp = p.tp[i] + clamp(-s.vy * 0.04, -0.2, 0.2);
      const k = 150 - i * 9, c = 17;
      for (let n = Math.ceil(dt / step) || 1; n > 0; n--) {
        j.pv += ((tp - j.p) * k - j.pv * c) * step;
        j.p += j.pv * step;
        j.yv += ((ty - j.y) * k - j.yv * c) * step;
        j.y += j.yv * step;
      }
      b[`tail${i}`].rotation.set(j.p, j.y, 0, 'YXZ');
    }

    // Ears, with the odd twitch.
    this.earTwitchIn -= dt;
    if (this.earTwitchIn <= 0) {
      this.earTwitch[Math.random() < 0.5 ? 0 : 1] = 1;
      this.earTwitchIn = 1.5 + Math.random() * 4;
    }
    for (const [i, bone, side] of [[0, b.earL, 1], [1, b.earR, -1]]) {
      this.earTwitch[i] = Math.max(0, this.earTwitch[i] - dt * 6);
      const tw = Math.sin(this.earTwitch[i] * Math.PI) * 0.35;
      bone.rotation.set(-p.ear[0] * 0.95 + tw * 0.4, -side * tw * 0.5, -side * p.ear[0] * 0.75);
    }

    // Blinking.
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinkT = 0;
      this.blinkLen = s.action === 'loaf' ? 1.1 : 0.16;
      this.blinkIn = 1.8 + Math.random() * 3.5;
    }
    let blink = 0;
    if (this.blinkT < this.blinkLen) {
      this.blinkT += dt;
      blink = bell(this.blinkT, 0, this.blinkLen);
    }
    // Nobody blinks during a staring contest.
    if (s.action === 'push') blink = 0;
    this.model.setEyes(clamp(p.eyes[0] * (1 - blink), 0, 1));
    this.model.setMouth(p.mouth[0]);
    const u = this.model.eyeUniforms;
    u.uPupil.value = damp(u.uPupil.value, p.pupil[0], 6, dt);
    const shared = this.model.shared;
    shared.uPuff.value = damp(shared.uPuff.value, p.puff[0], 14, dt);
  }

  /** Two-bone IK. Returns the model-space rotation of the middle bone. */
  solve(parentMatrix, parentQuat, root, mid, end, target, pole) {
    _v.copy(root.position).applyMatrix4(parentMatrix);
    const rootPoint = (this.rootPoint ||= new THREE.Vector3()).copy(_v);
    const d = _v2.copy(target).sub(rootPoint).applyQuaternion(_q.copy(parentQuat).invert());
    const a = mid.position.length(), c = end.position.length();
    const dist = clamp(d.length(), Math.abs(a - c) + 0.004, a + c - 0.0015);
    d.normalize();
    const angle = Math.acos(clamp((a * a + dist * dist - c * c) / (2 * a * dist), -1, 1));
    _axis.crossVectors(d, pole).normalize();
    const upper = d.clone().applyAxisAngle(_axis, angle);
    const lower = d.clone().multiplyScalar(dist).addScaledVector(upper, -a).normalize();
    root.quaternion.setFromUnitVectors(_v.copy(mid.position).normalize(), upper);
    lower.applyQuaternion(_q.copy(root.quaternion).invert());
    mid.quaternion.setFromUnitVectors(_v.copy(end.position).normalize(), lower);
    this.endPoint = (this.endPoint || new THREE.Vector3()).copy(d).multiplyScalar(dist).applyQuaternion(parentQuat).add(rootPoint);
    return _qb.copy(parentQuat).multiply(root.quaternion).multiply(mid.quaternion);
  }
}
