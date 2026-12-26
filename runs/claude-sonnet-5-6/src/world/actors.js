// The other residents: the sleeping (and occasionally not sleeping) human, the
// robot vacuum and the loo roll.
import * as THREE from 'three';
import { Piece, canvasTexture } from './build.js';
import { clamp, damp, angleDiff, rand, smoothstep } from '../util.js';

const SKIN = '#e8b694';
const HAIR = '#4a2e22';
const PJ = '#5b77b8';
const PJ2 = '#47619d';

function headModel(awake) {
  const p = new Piece();
  p.ball(0, 0, 0, 0.13, SKIN, 0.95, 1.05, 0.98);
  p.add(new THREE.SphereGeometry(0.14, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), HAIR, 0, 0.016, -0.014, -0.5);
  for (const [x, y, z, r] of [[-0.08, 0.11, 0.02, 0.05], [0.02, 0.14, 0.03, 0.055], [0.09, 0.1, -0.01, 0.048], [0, 0.11, -0.09, 0.07], [-0.1, 0.02, -0.07, 0.055], [0.1, 0.02, -0.07, 0.055]]) p.ball(x, y, z, r, HAIR);
  p.ball(0, -0.012, 0.128, 0.022, '#dca082', 0.9, 1, 0.9);
  for (const s of [-1, 1]) {
    p.ball(0.128 * s, -0.005, -0.005, 0.028, SKIN, 0.5, 1, 0.8);
    if (awake) {
      p.ball(0.045 * s, 0.015, 0.117, 0.014, '#f4f0ea', 1.2, 0.7, 0.6);
      p.ball(0.043 * s, 0.013, 0.127, 0.007, '#2a1c14');
      p.box(0.022 * s - 0.028 + 0.022 * s, 0.022 * s + 0.028 + 0.022 * s, 0.032, 0.04, 0.114, 0.128, SKIN);
    } else {
      p.add(new THREE.TorusGeometry(0.022, 0.0035, 4, 12, Math.PI), '#4a2e22', 0.045 * s, 0.022, 0.121, 0, 0, Math.PI);
    }
    p.add(new THREE.BoxGeometry(0.046, 0.008, 0.01), HAIR, 0.046 * s, 0.052, 0.117, 0, 0, awake ? 0.22 * s : -0.08 * s);
  }
  p.ball(0, -0.062, 0.114, 0.018, '#7a3b3b', 1.3, awake ? 0.3 : 0.75, 0.4);
  // Sleep mask, pushed up.
  p.add(new THREE.TorusGeometry(0.135, 0.008, 5, 30), '#2b2740', 0, 0.072, -0.008, Math.PI / 2 - 0.22);
  for (const s of [-1, 1]) p.ball(0.042 * s, 0.096, 0.11, 0.034, '#8c5fb0', 1.15, 0.75, 0.35);
  return p.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }));
}

const NODES = {
  bed: [3.25, -2.9], bedIn: [0.7, -1.2], bedOut: [0.7, 0.25], hall: [0.2, 1.7], lounge: [-2.3, 1.6], south: [-2.2, 3.3],
  kitDoor: [1.0, 2.2], kitIn: [2.0, 2.2], kitSouth: [2.4, 3.55], kitEast: [4.5, 3.6], kitNorth: [4.3, 0.9], kitWest: [2.2, 0.8],
  studyOut: [-3.1, 0.3], studyIn: [-3.1, -1.2], study: [-2.3, -2.6],
};
const EDGES = [
  ['bed', 'bedIn'], ['bedIn', 'bedOut'], ['bedOut', 'hall'], ['hall', 'lounge'], ['lounge', 'south'], ['hall', 'kitDoor'],
  ['kitDoor', 'kitIn'], ['kitIn', 'kitSouth'], ['kitSouth', 'kitEast'], ['kitIn', 'kitWest'], ['kitWest', 'kitNorth'],
  ['lounge', 'studyOut'], ['bedOut', 'studyOut'], ['studyOut', 'studyIn'], ['studyIn', 'study'],
];
const roomOf = (x, z) => (z < -0.5 ? (x < -0.5 ? 'study' : 'bedroom') : x > 1.5 ? 'kitchen' : 'living');

function route(from, to) {
  const prev = { [from]: null };
  const queue = [from];
  while (queue.length) {
    const n = queue.shift();
    for (const [a, b] of EDGES) {
      const m = a === n ? b : b === n ? a : null;
      if (m && !(m in prev)) { prev[m] = n; queue.push(m); }
    }
  }
  const path = [];
  for (let n = to; n; n = prev[n]) path.unshift(n);
  return path;
}

export class Human {
  constructor(world, audio, events) {
    this.world = world;
    this.audio = audio;
    this.events = events;
    this.group = new THREE.Group();
    this.buildSleeper();
    this.buildWalker();
    this.body = world.solid(3.75, 5.2, 0.48, 0.66, -3.32, -2.48, { tag: 'human', noShove: true });
    this.head = world.solid(5.28, 5.62, 0.48, 0.74, -3.06, -2.74, { tag: 'face' });
    this.facePoint = new THREE.Vector3(5.45, 0.74, -2.9);
    this.eye = new THREE.Vector3();
    this.reset();
  }

  buildSleeper() {
    const s = (this.sleeper = new THREE.Group());
    const pillow = new Piece();
    pillow.box(5.22, 5.72, 0.46, 0.57, -3.45, -2.35, '#f7f3ea', 0.05);
    s.add(pillow.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
    const head = headModel(false);
    head.position.set(5.42, 0.645, -2.9);
    head.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
    s.add(head);
    this.sleepHead = head;
    this.group.add(s);

    // The duvet: a grid pushed up where there is a body underneath.
    const quilt = canvasTexture(256, 256, (g, w, h, r) => {
      const cols = ['#2f6f8f', '#3f86a0', '#d9a441', '#2b5c80', '#c96f5b'];
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          g.fillStyle = cols[(x * 3 + y * 5 + ((r() * 2) | 0)) % cols.length];
          g.fillRect(x * 32, y * 32, 32, 32);
        }
      }
      g.strokeStyle = 'rgba(255,255,255,0.28)';
      g.setLineDash([5, 4]);
      for (let i = 0; i <= 8; i++) {
        g.beginPath();
        g.moveTo(i * 32, 0); g.lineTo(i * 32, h);
        g.moveTo(0, i * 32); g.lineTo(w, i * 32);
        g.stroke();
      }
    });
    const geo = new THREE.PlaneGeometry(1.66, 2.02, 44, 48);
    geo.rotateX(-Math.PI / 2);
    this.duvetGeo = geo;
    const duvet = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: quilt, side: THREE.DoubleSide }));
    duvet.position.set(4.44, 0, -2.9);
    duvet.receiveShadow = true;
    duvet.castShadow = true;
    this.group.add(duvet);
    this.shapeDuvet(1, 0);
  }

  /** body: how much person is under the duvet. breath: -1..1. */
  shapeDuvet(body, breath) {
    const p = this.duvetGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const torso = Math.exp(-(((x - 0.45) / 0.36) ** 2) - (z / 0.34) ** 2) * (0.17 + breath * 0.012);
      const hips = Math.exp(-(((x - 0.02) / 0.3) ** 2) - (z / 0.3) ** 2) * 0.13;
      const legs = Math.exp(-(((x + 0.45) / 0.42) ** 2) - ((Math.abs(z) - 0.13) / 0.14) ** 2) * 0.1;
      let y = 0.492 + Math.max(torso, hips, legs) * body + Math.sin(x * 17 + z * 5) * 0.004 + Math.sin(z * 23 - x * 3) * 0.004;
      // Drape over the sides and foot.
      const side = Math.max(0, Math.abs(z) - 0.86);
      const foot = Math.max(0, -x - 0.76);
      y -= Math.min(0.24, side * 1.9 + foot * 2.6);
      p.setY(i, y);
    }
    p.needsUpdate = true;
    this.duvetGeo.computeVertexNormals();
    this.duvetGeo.computeBoundingSphere();
  }

  buildWalker() {
    const w = (this.walker = new THREE.Group());
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const limb = (build) => {
      const piece = new Piece();
      build(piece);
      return piece.mesh(mat);
    };
    this.legs = [-1, 1].map((s) => {
      const leg = limb((p) => {
        p.cyl(0, -0.78, 0, 0, 0.07, PJ2, 0.095, 12);
        p.cyl(0, -0.82, -0.76, 0, 0.05, SKIN, 0.05, 10);
        p.box(-0.075, 0.075, -0.86, -0.79, -0.08, 0.16, '#e58a86', 0.035);
        p.ball(0, -0.79, 0.1, 0.055, '#fbeee8', 1.2, 0.7, 1);
      });
      leg.position.set(0.11 * s, 0.86, 0);
      w.add(leg);
      return leg;
    });
    w.add(limb((p) => {
      p.cyl(0, 0.82, 1.36, 0, 0.19, PJ, 0.2, 18);
      p.ball(0, 1.34, 0, 0.2, PJ, 1.12, 0.62, 0.85);
      p.ball(0, 0.85, 0, 0.19, PJ2, 1, 0.55, 0.9);
      for (let i = 0; i < 4; i++) p.ball(0, 1.28 - i * 0.11, 0.195, 0.014, '#f4ead6');
      for (const x of [-0.1, 0.1]) p.box(x - 0.008, x + 0.008, 0.86, 1.33, 0.185, 0.197, '#8fa8de');
      p.cyl(0, 1.4, 1.5, 0, 0.05, SKIN, 0.05, 12);
    }));
    this.arms = [-1, 1].map((s) => {
      const arm = limb((p) => {
        p.cyl(0, -0.3, 0, 0, 0.052, PJ, 0.062, 10);
        p.cyl(0, -0.58, -0.3, 0, 0.036, SKIN, 0.045, 10);
        p.ball(0, -0.62, 0.01, 0.045, SKIN, 0.8, 1.1, 1);
      });
      arm.position.set(0.25 * s, 1.33, 0);
      arm.rotation.z = 0.08 * s;
      w.add(arm);
      return arm;
    });
    const phone = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 0.14), new THREE.MeshLambertMaterial({ color: '#15131c' }));
    phone.position.set(0, -0.64, 0.06);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.02, 12), new THREE.MeshBasicMaterial({ color: '#fffbe8' }));
    bulb.position.set(0, -0.64, 0.132);
    this.arms[0].add(phone, bulb);
    this.walkHead = new THREE.Group();
    this.walkHead.position.set(0, 1.6, 0.01);
    this.walkHead.add(headModel(true));
    w.add(this.walkHead);
    w.visible = false;
    this.group.add(w);

    // Where they are looking: a fan of torchlight on the floor.
    const range = 2.5, half = 0.78;
    const fan = new THREE.CircleGeometry(range, 28, -Math.PI / 2 - half, half * 2);
    fan.rotateX(-Math.PI / 2);
    const colors = new Float32Array(fan.attributes.position.count * 3);
    for (let i = 0; i < fan.attributes.position.count; i++) {
      const k = i === 0 ? 1 : 0.35;
      colors.set([k, k, k], i * 3);
    }
    fan.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.cone = new THREE.Mesh(fan, new THREE.MeshBasicMaterial({ color: '#ffd978', vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.cone.position.y = 0.025;
    this.cone.visible = false;
    this.group.add(this.cone);
    this.torch = new THREE.SpotLight('#fff0c8', 0, 4.5, 0.62, 0.5, 1.2);
    this.group.add(this.torch, this.torch.target);
  }

  reset() {
    this.state = 'asleep';
    this.t = 0;
    this.path = [];
    this.pos = new THREE.Vector3(3.25, 0, -2.9);
    this.yaw = Math.PI;
    this.stir = 0;
    this.snoreIn = 2;
    this.stepPhase = 0;
    this.sleeper.visible = true;
    this.walker.visible = false;
    this.cone.visible = false;
    this.torch.intensity = 0;
    this.body.off = this.head.off = false;
    this.shapeDuvet(1, 0);
    this.openedDoors = [];
    this.fedUp = false;
  }

  get up() {
    return this.state !== 'asleep';
  }

  /** Get out of bed and go to see what made that noise. */
  investigate(at) {
    if (this.state !== 'asleep') return;
    this.goal = at.clone();
    this.state = 'rising';
    this.t = 0;
    this.audio.mumble('wake', this.head.min);
  }

  /** Finale: get up properly and go to the food bowl. */
  feed() {
    this.fedUp = true;
    this.goal = new THREE.Vector3(2.05, 0, 4.35);
    this.state = 'rising';
    this.t = 0;
    this.audio.mumble('fine', this.head.min);
  }

  sendBack() {
    if (this.state === 'asleep' || this.state === 'returning') return;
    this.state = 'returning';
    this.plan(new THREE.Vector3(...[NODES.bed[0], 0, NODES.bed[1]]));
  }

  plan(target) {
    const nearest = (x, z, room) => {
      let best = null, d = Infinity;
      for (const [name, [nx, nz]] of Object.entries(NODES)) {
        if (roomOf(nx, nz) !== room) continue;
        const dd = Math.hypot(nx - x, nz - z);
        if (dd < d) { d = dd; best = name; }
      }
      return best;
    };
    const from = nearest(this.pos.x, this.pos.z, roomOf(this.pos.x, this.pos.z)) || 'hall';
    const to = nearest(target.x, target.z, roomOf(target.x, target.z)) || 'hall';
    this.path = route(from, to).map((n) => new THREE.Vector3(NODES[n][0], 0, NODES[n][1]));
    // Don't walk back to a node only to turn around.
    if (this.path.length > 1 && this.pos.distanceTo(this.path[1]) < this.path[0].distanceTo(this.path[1])) this.path.shift();
  }

  clearBetween(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const n = Math.ceil(Math.hypot(dx, dz) / 0.06);
    for (let i = 1; i < n; i++) {
      const x = a.x + (dx * i) / n, z = a.z + (dz * i) / n;
      for (const c of this.world.colliders) {
        if (!c.wall || c.off || c.min.y > 1.1 || c.max.y < 1.1) continue;
        if (x > c.min.x && x < c.max.x && z > c.min.z && z < c.max.z) return false;
      }
    }
    return true;
  }

  canSee(point) {
    if (this.state !== 'walking' && this.state !== 'searching' && this.state !== 'returning') return false;
    const dx = point.x - this.pos.x, dz = point.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const lookYaw = this.yaw + this.walkHead.rotation.y;
    const off = Math.abs(angleDiff(lookYaw, Math.atan2(dx, dz)));
    if (d > 2.5 || (d > 0.75 && off > 0.78)) return false;
    return this.clearBetween(this.pos, point);
  }

  update(dt, time, catPos) {
    this.t += dt;
    const walker = this.walker;
    if (this.state === 'asleep') {
      this.stir = Math.max(0, this.stir - dt);
      const breath = Math.sin(time * 1.55);
      this.shapeAccum = (this.shapeAccum || 0) + dt;
      if (this.shapeAccum > 0.066) {
        this.shapeAccum = 0;
        this.shapeDuvet(1, breath + Math.sin(this.stir * 14) * this.stir * 2);
      }
      this.sleepHead.rotation.z = -Math.PI / 2 + Math.sin(this.stir * 6) * 0.22 * Math.min(1, this.stir);
      this.snoreIn -= dt;
      if (this.snoreIn <= 0 && this.stir <= 0) {
        this.snoreIn = 4.1;
        const where = this.audio.place(this.head.min);
        this.audio.snore(clamp(where.gain * 1.2 - 0.25, 0.05, 1), where.pan);
        this.events.emit('snore', {});
      }
      return;
    }

    if (this.state === 'rising') {
      if (this.t > 0.7 && this.sleeper.visible) {
        this.sleeper.visible = false;
        this.body.off = this.head.off = true;
        this.shapeDuvet(0, 0);
        walker.visible = true;
        this.pos.set(3.25, 0, -2.9);
        this.yaw = -Math.PI / 2;
      }
      walker.position.set(this.pos.x, -0.45 * (1 - smoothstep(0.7, 1.6, this.t)), this.pos.z);
      walker.rotation.y = this.yaw;
      if (this.t > 1.7) {
        this.state = 'walking';
        this.plan(this.goal);
        this.cone.visible = !this.fedUp;
        this.torch.intensity = this.fedUp ? 0 : 5;
      }
      return;
    }

    let moving = false;
    if (this.state === 'walking' || this.state === 'returning') {
      let target = this.path[0];
      if (!target && this.state === 'walking') {
        // Last stretch: straight towards the mess, stopping short of it.
        const d = Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z);
        const keep = this.fedUp ? 0.3 : 1.0;
        if (d > keep && d < 3.5 && this.clearBetween(this.pos, this.goal)) target = this.goal;
      }
      if (target) {
        const dx = target.x - this.pos.x, dz = target.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        const want = Math.atan2(dx, dz);
        const diff = angleDiff(this.yaw, want);
        this.yaw += clamp(diff, -3.4 * dt, 3.4 * dt);
        const speed = (this.fedUp ? 1.0 : 1.15) * (Math.abs(diff) > 1.2 ? 0.25 : 1);
        const step = Math.min(d, speed * dt);
        this.pos.x += (dx / (d || 1)) * step;
        this.pos.z += (dz / (d || 1)) * step;
        moving = true;
        this.openDoorsNear();
        if (d < (target === this.goal ? (this.fedUp ? 0.3 : 1.0) : 0.12)) {
          if (this.path.length) this.path.shift();
          if (target === this.goal) this.arrive();
        }
      } else if (this.state === 'walking') this.arrive();
      else this.backToBed();
    } else if (this.state === 'searching') {
      // Sweep left and right, then give up.
      this.yaw += Math.sin(this.t * 1.5) * dt * 1.25;
      if (this.t > 5) this.sendBack();
    } else if (this.state === 'serving') {
      this.yaw += clamp(angleDiff(this.yaw, Math.atan2(2.05 - this.pos.x, 4.62 - this.pos.z)), -3 * dt, 3 * dt);
    }
    if (this.state === 'asleep') return;

    // Walk cycle.
    const before = Math.sin(this.stepPhase);
    if (moving) this.stepPhase += dt * 6.2;
    const swing = moving ? Math.sin(this.stepPhase) : 0;
    if (moving && Math.sign(before) !== Math.sign(Math.sin(this.stepPhase))) this.audio.footstep(this.pos);
    this.legs[0].rotation.x = damp(this.legs[0].rotation.x, swing * 0.48, 14, dt);
    this.legs[1].rotation.x = damp(this.legs[1].rotation.x, -swing * 0.48, 14, dt);
    this.arms[0].rotation.x = damp(this.arms[0].rotation.x, this.fedUp ? swing * 0.4 : -1.15, 8, dt);
    this.arms[1].rotation.x = damp(this.arms[1].rotation.x, this.state === 'serving' ? -0.9 : swing * 0.4, 8, dt);
    this.walkHead.rotation.y = this.state === 'searching' ? Math.sin(this.t * 2.4) * 0.55 : damp(this.walkHead.rotation.y, 0, 6, dt);
    this.walkHead.rotation.x = this.state === 'searching' ? 0.45 : 0.18;
    walker.position.set(this.pos.x, Math.abs(Math.cos(this.stepPhase)) * (moving ? 0.025 : 0), this.pos.z);
    walker.rotation.y = this.yaw;

    const lookYaw = this.yaw + this.walkHead.rotation.y;
    this.cone.position.set(this.pos.x, 0.025, this.pos.z);
    this.cone.rotation.y = lookYaw;
    this.torch.position.set(this.pos.x + Math.sin(this.yaw) * 0.3 + Math.cos(this.yaw) * -0.25, 1.15, this.pos.z + Math.cos(this.yaw) * 0.3 + Math.sin(this.yaw) * 0.25);
    this.torch.target.position.set(this.pos.x + Math.sin(lookYaw) * 1.6, 0, this.pos.z + Math.cos(lookYaw) * 1.6);
    void catPos;
  }

  openDoorsNear() {
    for (const [name, d] of Object.entries(this.world.doors)) {
      if (d.open) continue;
      const cx = (d.collider.min.x + d.collider.max.x) / 2, cz = (d.collider.min.z + d.collider.max.z) / 2;
      if (Math.hypot(cx - this.pos.x, cz - this.pos.z) < 0.95) {
        this.world.setDoor(name, true);
        this.audio.door(this.pos);
        this.openedDoors.push(name);
      }
    }
  }

  arrive() {
    if (this.state !== 'walking') return;
    this.path = [];
    this.t = 0;
    if (this.fedUp) {
      this.state = 'serving';
      this.events.emit('served', {});
    } else {
      this.state = 'searching';
      this.audio.mumble('sleepy', this.pos);
      this.events.emit('searching', {});
    }
  }

  backToBed() {
    const doors = this.openedDoors;
    this.reset();
    this.events.emit('asleep', { doors });
  }
}

/** A robot vacuum with stick-on eyes. It can be ridden. */
export class Vacuum {
  constructor(world, audio, events) {
    this.world = world;
    this.audio = audio;
    this.events = events;
    this.group = new THREE.Group();
    const p = new Piece();
    p.cyl(0, 0.012, 0.1, 0, 0.19, '#3a3f55', 0.19, 32);
    p.cyl(0, 0.1, 0.118, 0, 0.18, '#dfe4ee', 0.165, 32);
    p.cyl(0, 0.118, 0.123, -0.02, 0.06, '#2b2f42', 0.06, 24);
    p.add(new THREE.TorusGeometry(0.185, 0.009, 6, 36), '#8b93ad', 0, 0.055, 0, Math.PI / 2);
    for (const s of [-1, 1]) {
      p.ball(0.05 * s, 0.121, 0.105, 0.033, '#ffffff', 1, 0.45, 1);
      p.ball(0.05 * s + 0.006, 0.137, 0.112, 0.014, '#111111', 1, 0.5, 1);
    }
    this.mesh = p.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.group.add(this.mesh);
    this.led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshBasicMaterial({ color: '#57ffa6' }));
    this.led.position.set(0, 0.124, -0.02);
    this.group.add(this.led);
    this.collider = world.solid(0, 0.3, 0, 0.12, 0, 0.3, { tag: 'vacuum', velocity: new THREE.Vector3() });
    this.pos = new THREE.Vector3();
    this.reset(false);
  }

  reset(active) {
    this.active = active;
    this.pos.set(2.3, 0, 0.6);
    this.heading = 0.7;
    this.turning = 0;
    this.collider.off = !active;
    this.group.visible = active;
    this.ridden = false;
    this.sync(0);
    if (!active) this.audio.vacuum(0);
  }

  free(x, z) {
    if (x < 1.82 || x > 5.1 || z < -0.1 || z > 4.15) return false;
    for (const c of this.world.colliders) {
      if (c === this.collider || c.off || c.min.y > 0.14 || c.max.y < 0.02) continue;
      if (x > c.min.x - 0.19 && x < c.max.x + 0.19 && z > c.min.z - 0.19 && z < c.max.z + 0.19) return false;
    }
    return true;
  }

  sync(speed) {
    const c = this.collider;
    c.min.set(this.pos.x - 0.16, 0, this.pos.z - 0.16);
    c.max.set(this.pos.x + 0.16, 0.12, this.pos.z + 0.16);
    c.velocity.set(Math.sin(this.heading) * speed, 0, Math.cos(this.heading) * speed);
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;
  }

  update(dt, time, cat) {
    if (!this.active) return;
    let speed = this.ridden ? 0.55 : 0.36;
    if (this.turning > 0) {
      this.turning -= dt;
      this.heading += this.spinDir * dt * 3.2;
      speed = 0;
    } else {
      const nx = this.pos.x + Math.sin(this.heading) * speed * dt;
      const nz = this.pos.z + Math.cos(this.heading) * speed * dt;
      const catInWay = !this.ridden && cat.pos.y < 0.1 && Math.hypot(cat.pos.x - nx, cat.pos.z - nz) < 0.33;
      if (this.free(nx, nz) && !catInWay) {
        this.pos.x = nx;
        this.pos.z = nz;
      } else {
        this.turning = rand(0.45, 1.1);
        this.spinDir = Math.random() < 0.5 ? -1 : 1;
        speed = 0;
      }
    }
    this.sync(speed);
    this.led.material.color.setStyle(this.ridden ? (Math.sin(time * 14) > 0 ? '#ff5d8f' : '#6fe3ff') : '#57ffa6');
    this.audio.vacuum(1, this.pos);
  }
}

/** The loo roll: every swat pays out a bit more paper. */
export class LooRoll {
  constructor() {
    this.group = new THREE.Group();
    this.anchor = new THREE.Vector3(-5.85, 0.62, -3.94);
    const white = new THREE.MeshLambertMaterial({ color: '#fbfaf6', side: THREE.DoubleSide, emissive: '#1a1a20' });
    this.roll = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.14, 24), white);
    barrel.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.143, 14), new THREE.MeshLambertMaterial({ color: '#a8804f' }));
    core.rotation.x = Math.PI / 2;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.063, 0.141), new THREE.MeshLambertMaterial({ color: '#e3ded2' }));
    stripe.position.y = 0.031;
    this.roll.add(barrel, core, stripe);
    this.roll.position.copy(this.anchor);
    this.group.add(this.roll);
    this.hang = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 1, 1, 1), white);
    this.hang.rotation.y = Math.PI / 2;
    this.group.add(this.hang);
    const trail = new THREE.PlaneGeometry(1, 0.13, 60, 1);
    trail.rotateX(-Math.PI / 2);
    this.trailGeo = trail;
    this.trail = new THREE.Mesh(trail, white);
    this.trail.receiveShadow = true;
    this.trail.frustumCulled = false;
    this.group.add(this.trail);
    this.reset();
  }

  reset() {
    this.progress = 0;
    this.shown = 0;
    this.spin = 0;
    this.layout(0);
  }

  swat() {
    this.progress = Math.min(1, this.progress + 0.34);
    this.spin = 1;
  }

  layout(amount) {
    const hangLen = Math.max(0.05, Math.min(1, amount * 3) * 0.6);
    this.hang.scale.y = hangLen;
    this.hang.position.set(this.anchor.x + 0.063, this.anchor.y - hangLen / 2, this.anchor.z);
    const floor = Math.max(0, amount - 0.33) * 2.9;
    this.trail.visible = floor > 0.01;
    const p = this.trailGeo.attributes.position;
    const cols = 61;
    for (let i = 0; i < p.count; i++) {
      const col = i % cols;
      const u = col / (cols - 1);
      const along = u * floor;
      const side = i < cols ? -0.065 : 0.065;
      const wave = Math.sin(along * 4.2) * Math.min(0.28, along * 0.3);
      p.setXYZ(i, this.anchor.x + 0.063 + Math.min(along, 0.9) + Math.sin(along * 2) * 0.05, 0.016 + Math.abs(Math.sin(along * 23)) * 0.012, this.anchor.z + side + wave + Math.max(0, along - 0.9) * 0.8);
    }
    p.needsUpdate = true;
    this.trailGeo.computeVertexNormals();
  }

  update(dt) {
    if (Math.abs(this.progress - this.shown) > 0.001) {
      this.shown = damp(this.shown, this.progress, 3.5, dt);
      this.layout(this.shown);
    }
    this.roll.rotation.z -= this.spin * dt * 18;
    this.spin = Math.max(0, this.spin - dt * 1.3);
  }
}
