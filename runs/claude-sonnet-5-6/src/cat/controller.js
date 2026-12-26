// How the cat moves: cat-like steering, collision with the furniture, aimed
// leaps onto ledges, and the little things it does when left alone.
import * as THREE from 'three';
import { clamp, damp, smoothstep, angleDiff, rand, pick } from '../util.js';

const GRAVITY = 13;
const WALK = 1.45;
const ZOOM = 3.3;

// Body as three circles along the spine: [offset along facing, radius].
const PARTS = [[0.14, 0.1], [0, 0.115], [-0.11, 0.105]];

export class CatController {
  constructor(world, events) {
    this.world = world;
    this.events = events;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.perks = {};
    this.reset(0, 0, 0, 0);
  }

  reset(x, y, z, yaw) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.speed = 0;
    this.omega = 0;
    this.grounded = true;
    this.ground = null;
    this.state = 'free';
    this.stateT = 0;
    this.idleT = 0;
    this.idle = null;
    this.idleLeft = 0;
    this.zoom = 1;
    this.zooming = false;
    this.crouched = false;
    this.aim = null;
    this.jumpBuffer = 0;
    this.airFrom = y;
    this.landT = 0;
    this.carrying = null;
    this.locked = false;
  }

  get forward() {
    return (this.fwd ||= new THREE.Vector3()).set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }

  setState(state, data) {
    this.state = state;
    this.stateT = 0;
    this.data = data;
    this.idle = null;
    this.idleT = 0;
  }

  /** The animation pose that goes with what the cat is doing. */
  get action() {
    switch (this.state) {
      case 'free':
        if (!this.grounded) return 'air';
        if (this.landT > 0 && Math.abs(this.speed) < 1.2) return 'land';
        return this.idle;
      case 'prep': return 'crouch';
      case 'box': return 'loaf';
      case 'startle': return this.grounded && this.stateT > 0.9 ? 'caught' : 'startle';
      case 'ride': return 'sit';
      default: return this.state;
    }
  }

  get actionT() {
    return this.state === 'free' && this.idle ? this.idleClock : this.stateT;
  }

  solids() {
    return this.world.colliders;
  }

  /** Highest surface under (x, z) that is no higher than `from`. */
  groundAt(x, z, from, margin = 0.04) {
    let best = 0, on = null;
    for (const c of this.solids()) {
      if (c.off || c.max.y <= best || c.max.y > from) continue;
      if (x < c.min.x - margin || x > c.max.x + margin || z < c.min.z - margin || z > c.max.z + margin) continue;
      best = c.max.y;
      on = c;
    }
    return { y: best, on };
  }

  blockedAt(x, y0, y1, z, r = 0.08) {
    for (const c of this.solids()) {
      if (c.off || c.max.y <= y0 || c.min.y >= y1) continue;
      if (x > c.min.x - r && x < c.max.x + r && z > c.min.z - r && z < c.max.z + r) return c;
    }
    return null;
  }

  /** Does a straight line between two points pass through anything? */
  clearLine(a, b) {
    const d = (this.tmpD ||= new THREE.Vector3()).subVectors(b, a);
    const steps = Math.ceil(d.length() / 0.05);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.blockedAt(a.x + d.x * t, a.y + d.y * t, a.y + d.y * t + 0.01, a.z + d.z * t, 0.01)) return false;
    }
    return true;
  }

  /** Where would a jump in this direction land? Null means an ordinary hop. */
  findLedge(dx, dz) {
    const maxUp = this.perks.springs ? 0.92 : 0.64;
    const y = this.pos.y;
    const from = new THREE.Vector3(this.pos.x, y + 0.3, this.pos.z);
    let sawDrop = false;
    for (let d = 0.2; d <= 1.3; d += 0.07) {
      const x = this.pos.x + dx * d, z = this.pos.z + dz * d;
      if (this.groundAt(x, z, y + 0.08, 0).y < y - 0.2) sawDrop = true;
      let found = null;
      for (const c of this.solids()) {
        if (c.off || c.noPerch) continue;
        if (x < c.min.x || x > c.max.x || z < c.min.z || z > c.max.z) continue;
        const rise = c.max.y - y;
        const up = rise > 0.11 && rise <= maxUp;
        const across = sawDrop && rise > -0.25 && rise <= 0.11 && d > 0.3;
        if (!up && !across) continue;
        if (found && c.max.y >= found.max.y) continue;
        if (this.blockedAt(x, c.max.y + 0.03, c.max.y + 0.2, z, 0.02)) continue;
        found = c;
      }
      if (!found) continue;
      // Aim a little past the edge so the whole cat ends up on the surface.
      let landing = d;
      for (let extra = 0.04; extra <= 0.2; extra += 0.04) {
        const ex = this.pos.x + dx * (d + extra), ez = this.pos.z + dz * (d + extra);
        if (ex < found.min.x + 0.03 || ex > found.max.x - 0.03 || ez < found.min.z + 0.03 || ez > found.max.z - 0.03) break;
        if (this.blockedAt(ex, found.max.y + 0.03, found.max.y + 0.2, ez, 0.04)) break;
        landing = d + extra;
      }
      const to = new THREE.Vector3(this.pos.x + dx * landing, found.max.y, this.pos.z + dz * landing);
      const over = new THREE.Vector3(to.x, to.y + 0.28, to.z);
      const above = new THREE.Vector3(from.x, Math.max(from.y, over.y), from.z);
      if (!this.clearLine(from, above) || !this.clearLine(above, over)) continue;
      return { to, on: found };
    }
    // Nothing to climb: if we are up high, pick a spot to hop down to.
    if (y > 0.25) {
      const x = this.pos.x + dx * 0.55, z = this.pos.z + dz * 0.55;
      const g = this.groundAt(x, z, y - 0.2, 0);
      if (this.groundAt(this.pos.x + dx * 0.45, this.pos.z + dz * 0.45, y + 0.05, 0).y < y - 0.2 && !this.blockedAt(x, g.y + 0.05, g.y + 0.2, z, 0.08)) {
        return { to: new THREE.Vector3(x, g.y, z), on: g.on };
      }
    }
    return null;
  }

  jump() {
    const dir = this.moveDir || this.forward;
    const len = Math.hypot(dir.x, dir.z) || 1;
    this.aim = this.findLedge(dir.x / len, dir.z / len);
    if (this.aim) this.yaw = Math.atan2(this.aim.to.x - this.pos.x, this.aim.to.z - this.pos.z);
    this.setState('prep');
  }

  launch() {
    this.state = 'free';
    this.grounded = false;
    this.ground = null;
    this.airFrom = this.pos.y;
    if (this.aim) {
      const { to } = this.aim;
      const rise = to.y - this.pos.y;
      const dist = Math.hypot(to.x - this.pos.x, to.z - this.pos.z);
      let time = clamp(0.3 + dist * 0.13 + Math.abs(rise) * 0.1, 0.32, 0.62);
      // Make sure the arc clears the lip.
      while (time < 1) {
        const vy = (rise + 0.5 * GRAVITY * time * time) / time;
        if ((vy * vy) / (2 * GRAVITY) >= Math.max(rise, 0) + 0.11) break;
        time += 0.02;
      }
      this.vel.set((to.x - this.pos.x) / time, (rise + 0.5 * GRAVITY * time * time) / time, (to.z - this.pos.z) / time);
      this.aim.time = time;
      this.aim.t = 0;
    } else {
      const f = this.forward;
      const s = Math.max(this.speed, this.moveDir ? 1.2 : 0);
      this.vel.set(f.x * s, this.perks.springs ? 3.5 : 3.0, f.z * s);
    }
    this.events.emit('jump', { aimed: !!this.aim });
  }

  startle() {
    const f = this.forward;
    this.setState('startle');
    this.grounded = false;
    this.ground = null;
    this.aim = null;
    this.airFrom = this.pos.y;
    this.vel.set(-f.x * 0.9, 4.6, -f.z * 0.9);
  }

  interruptIdle() {
    this.idle = null;
    this.idleT = 0;
  }

  updateIdle(dt, busy) {
    if (busy || this.state !== 'free' || !this.grounded) {
      this.interruptIdle();
      return;
    }
    this.idleT += dt;
    if (this.idle) {
      this.idleClock += dt;
      this.idleLeft -= dt;
      if (this.idleLeft > 0) return;
      this.idle = this.idle === 'sit' ? pick(['groom', 'yawn', 'groom', 'sit']) : this.idle === 'stretch' ? 'sit' : pick(['sit', 'sit', 'loaf']);
      if (this.idle === 'loaf' && this.idleT < 16) this.idle = 'sit';
    } else {
      if (this.idleT < 2.6) return;
      this.idle = Math.random() < 0.22 ? 'stretch' : 'sit';
    }
    this.idleClock = 0;
    this.idleLeft = { sit: rand(2.5, 4), groom: rand(3, 4.5), yawn: 2.3, stretch: 2.6, loaf: 12 }[this.idle];
  }

  /** input: { x, z } in world space (length <= 1), zoom, jump */
  update(dt, input) {
    this.stateT += dt;
    this.landT -= dt;
    this.jumpBuffer -= dt;
    const moving = Math.hypot(input.x, input.z) > 0.01 && !this.locked;
    this.moveDir = moving ? (this.md ||= new THREE.Vector3()).set(input.x, 0, input.z) : null;
    if (input.jump && !this.locked) this.jumpBuffer = 0.16;

    // States that hand control back when the player asks to move.
    if (['loaf', 'box', 'ride', 'scratch', 'knead', 'eat'].includes(this.state) && this.stateT > 0.25 && !this.locked) {
      if (this.jumpBuffer > 0 || (moving && this.state !== 'ride')) {
        if (this.state === 'box') this.events.emit('leaveBox', this.data);
        this.setState('free');
      }
    }
    if (this.state === 'swat' && this.stateT > 0.42) this.setState('free');
    if (this.state === 'startle' && this.grounded && this.stateT > 1.5) this.setState('free');
    if (this.state === 'land') this.setState('free');

    if (this.jumpBuffer > 0 && this.grounded && this.state === 'free') {
      this.jumpBuffer = 0;
      this.jump();
    }
    if (this.state === 'prep' && this.stateT > 0.085) this.launch();

    const canSteer = !this.locked && (this.state === 'free' || this.state === 'swat' || this.state === 'ride');
    let targetSpeed = 0;
    let turn = 0;
    this.zooming = false;
    if (moving && canSteer && this.state !== 'ride') {
      const want = Math.atan2(input.x, input.z);
      const diff = angleDiff(this.yaw, want);
      turn = clamp(diff * 13, -11, 11);
      let top = WALK;
      if (input.zoom && this.zoom > 0.02) {
        top = ZOOM * (this.perks.turbo ? 1.18 : 1);
        this.zooming = true;
      }
      targetSpeed = top * Math.min(1, Math.hypot(input.x, input.z)) * (1 - 0.75 * smoothstep(0.7, 2.6, Math.abs(diff)));
      if (this.state === 'swat') targetSpeed *= 0.25;
      if (this.crouched) targetSpeed = Math.min(targetSpeed, 0.9);
    }
    const drain = this.perks.turbo ? 0.13 : 0.26;
    this.zoom = clamp(this.zoom + (this.zooming ? -drain : 0.2) * dt, 0, 1);

    if (this.grounded || !this.aim) {
      const air = this.grounded ? 1 : 0.35;
      this.yaw += turn * dt * air;
      this.speed = damp(this.speed, targetSpeed, (targetSpeed > this.speed ? 7.5 : 13) * air, dt);
      if (this.speed < 0.005) this.speed = 0;
    }
    this.omega = damp(this.omega, this.grounded ? turn : 0, 14, dt);

    const prevY = this.pos.y;
    if (this.grounded) {
      const f = this.forward;
      this.vel.set(f.x * this.speed, 0, f.z * this.speed);
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      if (this.ground?.velocity) {
        this.pos.x += this.ground.velocity.x * dt;
        this.pos.z += this.ground.velocity.z * dt;
      }
    } else {
      if (!this.aim && moving && canSteer) {
        const f = this.forward;
        this.vel.x = damp(this.vel.x, f.x * Math.max(this.speed, 0.9), 3, dt);
        this.vel.z = damp(this.vel.z, f.z * Math.max(this.speed, 0.9), 3, dt);
      }
      this.vel.y -= GRAVITY * dt;
      this.pos.addScaledVector(this.vel, dt);
      if (this.aim) {
        this.aim.t += dt;
        if (this.aim.t > this.aim.time + 0.05) this.aim = null;
      }
    }

    this.collide(dt);
    this.vertical(dt, prevY);
    // Stay inside the building whatever happens.
    this.pos.x = clamp(this.pos.x, -5.86, 5.86);
    this.pos.z = clamp(this.pos.z, -4.86, 4.86);
  }

  collide(dt) {
    const p = this.pos;
    // Duck under low furniture.
    let low = false;
    for (const c of this.solids()) {
      if (c.off || c.min.y < p.y + 0.165 || c.min.y > p.y + 0.31) continue;
      if (p.x > c.min.x - 0.2 && p.x < c.max.x + 0.2 && p.z > c.min.z - 0.2 && p.z < c.max.z + 0.2) { low = true; break; }
    }
    this.crouched = low && this.grounded;
    const height = low ? 0.165 : 0.29;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const step = this.grounded ? 0.075 : 0.03;
    for (const c of this.solids()) {
      if (c.off || c.max.y <= p.y + step || c.min.y >= p.y + height) continue;
      // While leaping onto something, don't snag on its own edge.
      if (this.aim && !this.grounded && c.max.y <= this.aim.to.y + 0.03) continue;
      for (const [along, r] of PARTS) {
        const cx = p.x + fx * along, cz = p.z + fz * along;
        const nx = clamp(cx, c.min.x, c.max.x), nz = clamp(cz, c.min.z, c.max.z);
        let dx = cx - nx, dz = cz - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          p.x += (dx / d) * (r - d);
          p.z += (dz / d) * (r - d);
        } else {
          // Centre is inside: push out of the nearest face, judged from the cat's middle.
          const left = p.x - (c.min.x - r), right = c.max.x + r - p.x;
          const back = p.z - (c.min.z - r), front = c.max.z + r - p.z;
          const m = Math.min(left, right, back, front);
          const amount = Math.min(m, 1.5 * dt);
          if (m === left) p.x -= amount;
          else if (m === right) p.x += amount;
          else if (m === back) p.z -= amount;
          else p.z += amount;
        }
      }
    }
  }

  vertical(dt, prevY) {
    const p = this.pos;
    if (this.grounded) {
      const g = this.groundAt(p.x, p.z, p.y + 0.075);
      if (g.y < p.y - 0.03) {
        this.grounded = false;
        this.ground = null;
        this.airFrom = p.y;
        this.aim = null;
        this.vel.y = 0;
      } else {
        p.y = g.y;
        this.ground = g.on;
      }
      return;
    }
    if (this.vel.y > 0) {
      for (const c of this.solids()) {
        if (c.off || c.min.y < prevY + 0.2 || c.min.y > p.y + 0.25) continue;
        if (this.aim && c.max.y <= this.aim.to.y + 0.03) continue;
        if (p.x > c.min.x && p.x < c.max.x && p.z > c.min.z && p.z < c.max.z) {
          this.vel.y = 0;
          p.y = Math.min(p.y, c.min.y - 0.25);
        }
      }
      return;
    }
    const g = this.groundAt(p.x, p.z, Math.max(prevY, p.y) + 0.02, 0.06);
    if (p.y <= g.y) {
      const fell = this.airFrom - g.y;
      p.y = g.y;
      this.ground = g.on;
      this.grounded = true;
      const impact = -this.vel.y;
      this.vel.y = 0;
      if (this.aim) this.speed *= 0.4;
      this.aim = null;
      if (impact > 1.6) {
        this.landT = 0.17;
        this.events.emit('land', { impact, fell, surface: g.on });
      }
      this.airFrom = g.y;
    }
    if (this.pos.y > this.airFrom) this.airFrom = this.pos.y;
  }
}
