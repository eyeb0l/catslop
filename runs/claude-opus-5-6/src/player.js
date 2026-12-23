// How the cat moves. The whole game is one argument: cats land on their feet,
// toast lands butter side down. Hold Space and neither gives way, so you hover.
// Hold Shift and the toast wins, so you drop, and then you slide.
import * as THREE from 'three';
import { TAU, clamp, lerp, damp, dampAngle, wrapAngle, smooth, approach } from './util.js';
import { TAG } from './collide.js';
import { laneAt, sAt, heightAt } from './island.js';

const R = 0.38;
export class Player {
  constructor(world, cat, emit) {
    this.w = world; this.cat = cat; this.emit = emit;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0;
    this.mode = 'air'; this.grounded = false; this.normal = new THREE.Vector3(0, 1, 0); this.tag = 0;
    this.butter = 1; this.bites = 0; this.roll = 0; this.rollV = 0; this.rpm = 0; this.revs = 0;
    this.up = { butter: 0, crust: 0, zoom: 0, bell: 0 };
    this.coyote = 0; this.buffer = 0; this.kicks = 0; this.wall = { t: 9, nx: 0, nz: 0 };
    this.safe = new THREE.Vector3(); this.safeYaw = 0; this.safeT = 0;
    this.idle = 0; this.idlePose = 'stand'; this.locked = false; this.cream = 0; this.dunk = 0; this.airT = 0; this.slideAir = 0; this.stun = 0; this.wedged = 0;
    this.yawRate = 0; this.zone = null; this.hoverT = 0; this.free = false; this.upside = 0; this.dizzy = 0; this.lastSpeed = 0; this.maxRpm = 0;
  }
  /** Seconds of hovering on a full pat. */
  get capacity() { return (2.5 + this.up.butter * 0.95) * (1 - this.bites * 0.12); }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  place(p, yaw) { this.pos.copy(p); this.vel.set(0, 0, 0); this.yaw = yaw; this.safe.copy(p); this.safeYaw = yaw; this.mode = 'air'; this.grounded = false; this.roll = 0; this.dunk = 0; this.cat.group.visible = true; this.cat.group.position.copy(p); this.cat.group.rotation.y = yaw; }

  setMode(m) {
    if (m === this.mode) return; const old = this.mode; this.mode = m;
    if (m === 'hover') this.emit('hoverStart', { swoop: old === 'dive' }); if (old === 'hover') this.emit('hoverEnd');
    if (m === 'dive') this.emit('dive'); if (m === 'slide') this.emit('slideStart'); if (old === 'slide') this.emit('slideEnd');
  }

  update(dt, inp, camYaw) {
    if (this.dunk > 0) { this._dunk(dt); return this._animate(dt, 0, 0); }
    const v = this.vel, p = this.pos;
    let wx = 0, wz = 0, wl = 0;
    if (!this.locked) {
      const s = Math.sin(camYaw), c = Math.cos(camYaw); wx = s * inp.y - c * inp.x; wz = c * inp.y + s * inp.x; wl = Math.hypot(wx, wz);
      if (wl > 1) { wx /= wl; wz /= wl; wl = 1; }
    }
    const jump = !this.locked && inp.jump, jumpEdge = !this.locked && inp.jumpEdge, shift = !this.locked && inp.dash, shiftEdge = !this.locked && inp.dashEdge;
    this.coyote = this.grounded ? 0.12 : this.coyote - dt; this.buffer = jumpEdge ? 0.13 : this.buffer - dt; this.wall.t += dt; this.stun = Math.max(0, this.stun - dt);
    let speed = this.speed;
    const face = Math.atan2(v.x, v.z), oldYaw = this.yaw;

    // --- jumps
    let kicked = false;
    if (this.buffer > 0 && (this.grounded || this.coyote > 0) && this.mode !== 'hover') {
      const slid = this.mode === 'slide'; v.y = (slid ? 12 : 10.4) + Math.min(speed, 16) * 0.06; this.buffer = 0; this.coyote = 0; this.grounded = false; this.setMode('air'); this.emit('jump', { slid }); this.cat.thump(-3.5); this.jumped = true;
    } else if (jumpEdge && !this.grounded && this.wall.t < 0.16 && this.kicks < 2) {
      this.kicks++; kicked = true; v.x = this.wall.nx * 7.5 + wx * 3; v.z = this.wall.nz * 7.5 + wz * 3; v.y = 10.2; this.setMode('air'); this.emit('kick'); this.buffer = 0; this.jumped = true; this.yaw = Math.atan2(v.x, v.z);
    }
    // --- the argument
    if (!this.grounded && this.mode !== 'hover' && jump && this.butter > 0.02 && this.stun <= 0 && ((jumpEdge && !kicked && !this.jumped) || v.y < 2.2) && this.mode !== 'slide') {
      if (this.mode === 'dive') { // swoop: falling becomes flying
        const g = Math.min(-v.y, 34) * 0.62, dx = wl > 0.1 ? wx : Math.sin(this.yaw), dz = wl > 0.1 ? wz : Math.cos(this.yaw); v.x = v.x * 0.6 + dx * g; v.z = v.z * 0.6 + dz * g; v.y *= 0.25;
        const s = this.speed; if (s > 25) { v.x *= 25 / s; v.z *= 25 / s; }
      }
      this.setMode('hover'); this.hoverT = 0;
    }
    if (this.mode === 'hover' && (!jump || this.butter <= 0)) { if (this.butter <= 0) this.emit('empty'); this.setMode('air'); }
    if (!this.grounded && (this.mode === 'air' || this.mode === 'hover') && shiftEdge) { this.setMode('dive'); v.y = Math.min(v.y, -7); }
    if (this.mode === 'dive' && !shift && !this.grounded) this.setMode('air');
    this.jumped = this.jumped && jump && !this.grounded;

    // --- drafts of hot air
    let draft = 0; for (const u of this.w.updrafts) { const d = Math.hypot(p.x - u.x, p.z - u.z); if (d < u.r && p.y > u.y0 && p.y < u.y1) draft = Math.max(draft, smooth(u.y1, u.y1 - 3, p.y)); }
    this.draft = draft;

    // --- forces, by mode
    if (this.mode === 'slide') {
      const g = 24; v.x += this.normal.x * g * dt; v.z += this.normal.z * g * dt; speed = this.speed;
      if (speed > 0.1) {
        const drag = Math.exp(-(0.16 + Math.max(0, speed - 15) * 0.05) * dt); let a = Math.atan2(v.x, v.z);
        if (wl > 0.1) a += clamp(wrapAngle(Math.atan2(wx, wz) - a), -1, 1) * 2.7 * dt;
        const s = speed * drag; v.x = Math.sin(a) * s; v.z = Math.cos(a) * s;
      }
      this.slideAir = this.grounded ? 0 : this.slideAir + dt; if (!this.grounded) v.y -= 26 * dt;
      if (!shift || speed < 4.2 || this.slideAir > 0.28) { this.setMode('air'); if (this.grounded) { this.mode = 'ground'; this.emit('popup'); } }
    } else if (this.grounded) {
      const run = 8.4, top = shift ? 13.2 + this.up.zoom * 1.9 : run, tx = wx * top, tz = wz * top;
      const acc = wl < 0.05 ? 42 : speed > run - 0.5 && shift ? 17 + 30 * (1 - Math.max(0, (v.x * wx + v.z * wz) / (speed || 1))) : speed > top ? 22 : 46;
      const dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz), k = d > 0 ? Math.min(1, (acc * dt) / d) : 0; v.x += dx * k; v.z += dz * k;
      // follow the slope
      v.y = -(this.normal.x * v.x + this.normal.z * v.z) / Math.max(0.4, this.normal.y) - 1.5;
      this.mode = 'ground';
    } else if (this.mode === 'hover') {
      this.hoverT += dt; const top = 10.5 + this.up.zoom * 0.8;
      if (wl > 0.05) { const along = v.x * wx + v.z * wz; if (along < top) { const a = Math.min(26 * dt, top - along); v.x += wx * a; v.z += wz * a; } const sx = v.x - wx * along, sz = v.z - wz * along, k = 1 - Math.exp(-3.2 * dt); v.x -= sx * k; v.z -= sz * k; }
      const over = this.speed; if (over > top) { const k = Math.exp(-0.42 * dt); v.x *= k; v.z *= k; } else if (wl < 0.05) { const k = Math.exp(-2.4 * dt); v.x *= k; v.z *= k; }
      let climb = 3.5 + this.up.crust * 1.15; if (draft > 0) climb = lerp(climb, 11.5, draft);
      if (this.zone) { const z = this.zone, k = 1 - Math.exp(-4 * dt); v.x += ((z.x - p.x) * 3 - v.x) * k * (wl > 0.1 ? 0.45 : 1); v.z += ((z.z - p.z) * 3 - v.z) * k * (wl > 0.1 ? 0.45 : 1); climb = clamp((z.y - p.y) * 2.5, -4, 4); }
      v.y += (climb - v.y) * (1 - Math.exp(-(v.y < 0 ? 9 : 4.2) * dt));
      const drain = draft > 0.05 || this.zone?.warm ? -0.35 : this.zone ? 0.72 : 1; this.butter = clamp(this.butter - (drain * dt) / this.capacity);
    } else if (this.mode === 'dive') {
      v.y = Math.max(-35, v.y - 78 * dt); const k = 1 - Math.exp(-1.6 * dt); v.x += (wx * 9 - v.x) * k; v.z += (wz * 9 - v.z) * k;
    } else {
      const g = v.y > 0 ? (jump ? 23 : 46) : 27; v.y = Math.max(-27, v.y - g * dt); if (draft > 0 && v.y < 3) v.y += 38 * draft * dt;
      const top = Math.max(8.4, Math.min(speed, 24)); if (wl > 0.05) { const tx = wx * top, tz = wz * top, dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz), k = d > 0 ? Math.min(1, (24 * dt) / d) : 0; v.x += dx * k; v.z += dz * k; } else { const k = Math.exp(-0.9 * dt); v.x *= k; v.z *= k; }
    }

    // --- move and collide
    const wasGround = this.grounded, vy0 = v.y; let ground = false, best = 0, gx = 0, gy = 1, gz = 0, tag = 0;
    const dist = v.length() * dt, n = Math.max(1, Math.min(24, Math.ceil(dist / 0.22))), h = dt / n, c = this._c || (this._c = { x: 0, y: 0, z: 0 });
    const touch = (nx, ny, nz, depth, t) => {
      if (ny > 0.55) { if (ny > best) { best = ny; gx = nx; gy = ny; gz = nz; tag = t; } ground = true; } else if (Math.abs(ny) < 0.35) { this.wall.t = 0; this.wall.nx = nx; this.wall.nz = nz; }
      const vn = v.x * nx + v.y * ny + v.z * nz; if (vn < 0 && !(ny > 0.55 && wasGround && this.mode !== 'dive')) { v.x -= nx * vn; v.y -= ny * vn; v.z -= nz * vn; } else if (vn < 0) { v.y = Math.max(v.y, -1.5); }
    };
    c.x = p.x; c.y = p.y + R; c.z = p.z;
    for (let i = 0; i < n; i++) { c.x += v.x * h; c.y += v.y * h; c.z += v.z * h; this.w.col.sphere(c, R, touch); }
    // stay stuck to gentle drops
    if (wasGround && !ground && v.y <= 0.5 && this.mode !== 'air') { const y0 = c.y, x0 = c.x, z0 = c.z; c.y -= 0.34; this.w.col.sphere(c, R, touch); if (!ground) { c.x = x0; c.y = y0; c.z = z0; } }
    // the nose needs room as well
    const nose = this._n || (this._n = { x: 0, y: 0, z: 0 }), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); const hx = c.x + fx * 0.42, hz = c.z + fz * 0.42;
    nose.x = hx; nose.y = c.y + 0.24; nose.z = hz; this.w.col.sphere(nose, 0.26, null); const px = nose.x - hx, pz = nose.z - hz; const pl = Math.hypot(px, pz);
    if (pl > 0.001 && pl < 0.6 && !this.w.col.ray(c.x, c.y, c.z, px / pl, 0, pz / pl, pl + 0.1)) { c.x += px; c.z += pz; } // but never through a wall
    // Being pushed about can still squeeze the cat through a wall. If its middle crossed a surface, put it back and ease it
    // away, and if it stays wedged, return it to the last good footing.
    const mx = c.x - p.x, my = c.y - p.y - R, mz = c.z - p.z, ml = Math.hypot(mx, my, mz), hit = ml > 0.01 && this.w.col.ray(p.x, p.y + R, p.z, mx / ml, my / ml, mz / ml, ml);
    this.wedged = Math.max(0, this.wedged + (hit ? dt : -dt * 0.5));
    if (hit) { const vn = Math.min(0, v.x * hit.nx + v.y * hit.ny + v.z * hit.nz) - 1.5; v.x -= hit.nx * vn; v.y -= hit.ny * vn; v.z -= hit.nz * vn; c.x = p.x; c.y = p.y + R; c.z = p.z; }
    if (this.wedged > 0.5) { this.wedged = 0; c.x = this.safe.x; c.y = this.safe.y + R + 0.3; c.z = this.safe.z; v.set(0, 0, 0); this.setMode('air'); ground = false; }
    p.set(c.x, c.y - R, c.z);

    // --- landing
    if (ground && !(v.y > 2 && !wasGround)) {
      if (!wasGround) {
        const hit = -vy0, dive = this.mode === 'dive'; this.kicks = 0;
        const boing = tag === TAG.awning ? (dive ? 19 : hit > 3 ? 13.5 : 0) : tag === TAG.hay && (dive || hit > 7) ? (dive ? 16.5 : 9.5) : 0;
        if (boing) { v.y = boing; ground = false; this.setMode('air'); this.emit('boing', { tag, dive }); this.cat.thump(5); this.butter = Math.min(1, this.butter + 0.5); this.jumped = true; } else if (dive) {
          this.emit('splat', { hit }); this.cat.thump(9);
          if (jump) { v.y = 9.5 + hit * 0.2; ground = false; this.setMode('air'); this.emit('boing', { tag, dive: true }); this.jumped = true; } else {
            const s = Math.max(9, this.speed + hit * 0.3), a = wl > 0.1 ? Math.atan2(wx, wz) : this.speed > 1 ? Math.atan2(v.x, v.z) : this.yaw; v.x = Math.sin(a) * s; v.z = Math.cos(a) * s; this.slideAir = 0; this.setMode('slide');
          }
        } else { if (hit > 4) { this.emit('land', { hit, tag }); this.cat.thump(Math.min(7, hit * 0.42)); } if (this.mode !== 'slide') this.setMode('ground'); }
      }
      if (ground) { this.normal.set(gx, gy, gz); this.tag = tag; }
    }
    this.grounded = ground && v.y < 3; if (!this.grounded) { this.normal.set(0, 1, 0); if (this.mode === 'ground') this.setMode('air'); this.airT += dt; } else this.airT = 0;
    if (this.grounded) this.butter = Math.min(1, this.butter + dt / 0.75);

    // --- facing
    const sp = this.speed; if (this.mode === 'slide') this.yaw = dampAngle(this.yaw, Math.atan2(v.x, v.z), 9, dt); else if (wl > 0.05 && !(this.mode === 'hover' && sp < 1)) this.yaw = dampAngle(this.yaw, sp > 1.5 && this.grounded ? Math.atan2(v.x, v.z) : Math.atan2(wx, wz), this.grounded ? 13 : 7, dt);
    this.yawRate = damp(this.yawRate, dt > 0 ? wrapAngle(this.yaw - oldYaw) / dt : 0, 12, dt);

    // --- water, cloud, safety
    for (const w of this.w.waters) if (Math.hypot(p.x - w.x, p.z - w.z) < w.r && p.y < w.y + 0.12 && p.y > w.y - 1.5) { p.y = w.y + 0.15; v.y = 14.5; const a = Math.atan2(p.x - w.x, p.z - w.z); v.x = Math.sin(a) * 8; v.z = Math.cos(a) * 8; this.grounded = false; this.setMode('air'); this.jumped = true; this.emit('water', { x: p.x, y: w.y, z: p.z }); }
    if (p.y < -8.5) { this.dunk = 1.1; this.setMode('air'); this.emit('cream', { x: p.x, z: p.z }); }
    this.safeT -= dt; if (this.grounded && this.safeT < 0) { const T = laneAt(p.x, p.z), s = T >= 0 ? sAt(p.x, p.z, T) : -1; if (s > 0.09 && s < 0.93 && Math.abs(p.y - heightAt(p.x, p.z)) < 0.5) { this.safe.copy(p); this.safeYaw = this.yaw; this.safeT = 0.3; } }
    this.cream = Math.max(0, this.cream - dt);
    this._animate(dt, wl, sp);
  }

  _dunk(dt) { // the clouds are whipped cream. this is not a problem for a cat
    this.dunk -= dt; this.pos.y -= dt * 3;
    if (this.dunk <= 0) { this.pos.copy(this.safe); this.pos.y += 5; this.vel.set(0, 0, 0); this.yaw = this.safeYaw; this.cream = 14; this.butter = 1; this.mode = 'air'; this.grounded = false; this.emit('respawn'); }
  }

  bite() { this.bites = Math.min(4, this.bites + 1); this.stun = 0.35; if (this.mode === 'hover') this.setMode('air'); this.vel.y = Math.max(this.vel.y, 3); }

  _animate(dt, wl, sp) {
    const cat = this.cat, m = this.mode, v = this.vel;
    // roll: hovering spins it, everything else settles it the right (or wrong) way up
    let target = 0; const half = Math.PI;
    if (m === 'hover') { this.rollV = damp(this.rollV, 25 + (this.zone ? 14 * (this.zone.k || 0) : 0), 7, dt); this.roll += this.rollV * dt; this.revs += (this.rollV * dt) / TAU; } else {
      target = m === 'dive' || m === 'slide' ? Math.round((this.roll - half) / TAU) * TAU + half : Math.round(this.roll / TAU) * TAU;
      this.rollV = damp(this.rollV, 0, 14, dt); this.roll += this.rollV * dt * 0.3; this.roll = damp(this.roll, target, m === 'dive' ? 20 : 13, dt);
    }
    this.rpm = damp(this.rpm, m === 'hover' ? this.rollV * 60 / TAU : 0, 6, dt);
    this.upside = damp(this.upside, m === 'slide' ? 1 : 0, 14, dt);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    let pitch = 0; if (this.grounded) pitch = Math.atan2(this.normal.x * fx + this.normal.z * fz, this.normal.y); else if (m === 'air') pitch = clamp(-v.y * 0.028, -0.35, 0.35); else if (m === 'hover') pitch = clamp(sp * 0.012, 0, 0.25); else if (m === 'dive') pitch = 0.12;
    this.pitchS = damp(this.pitchS || 0, pitch, 12, dt); const bank = this.grounded && m !== 'slide' ? clamp(-this.yawRate * sp * 0.0065, -0.34, 0.34) : 0; this.bankS = damp(this.bankS || 0, bank, 10, dt);
    // idling: sit, wash, loaf, sleep
    const still = this.grounded && sp < 0.35 && wl < 0.05 && m === 'ground'; this.idle = still ? this.idle + dt : 0;
    let pose = 'stand'; const t = this.idle; if (t > 1.6) pose = 'sit'; if (t > 4.2 && t < 7.2) pose = 'groom'; if (t > 11) pose = 'loaf'; if (t > 21) pose = 'sleep'; if (this.forcePose) pose = this.forcePose;
    if (this.stretch > 0 && still) { this.stretch -= dt; pose = 'stretch'; } if (pose !== this.idlePose) { if (this.idlePose === 'sleep' || this.idlePose === 'loaf') { if (still) this.stretch = 1; } this.emit('idle', pose); this.idlePose = pose; }
    cat.setButter(this.butter);
    const eg = cat.eyeGoal; this.dizzy = Math.max(0, this.dizzy - dt); if (m === 'hover' && this.hoverT > 2.6) this.dizzy = Math.max(this.dizzy, 0.9);
    eg.dizzy = this.dizzy > 0 && m !== 'hover' ? 1 : 0; eg.pupil = m === 'dive' || m === 'hover' || this.stun > 0 ? 1 : sp > 10 ? 0.8 : 0.4; eg.open = pose === 'loaf' ? 0.45 : 1; eg.smile = m === 'slide' ? 0.7 : pose === 'groom' || pose === 'loaf' ? 0.9 : 0;
    cat.openMouth = damp(cat.openMouth || 0, m === 'dive' ? 0.9 : m === 'slide' ? 0.5 : 0, 10, dt);
    const walking = this.grounded && m === 'ground' && !still && !this.forcePose;
    cat.group.position.copy(this.pos); cat.group.rotation.y = this.yaw;
    cat.update(dt, { mode: m === 'ground' ? (walking ? 'ground' : 'idle') : m, pose, speed: sp, vy: v.y, turn: clamp(this.yawRate * 0.22, -1, 1), yawRate: this.yawRate, accel: 0, pitch: this.pitchS * (m === 'slide' ? -1 : 1), bank: this.bankS, roll: this.roll, upside: this.upside, beat: this.beat });
    if (cat.steps.length) this.emit('step', { tag: this.tag, speed: sp });
  }
}

export class Camera {
  constructor(cam, world) { this.cam = cam; this.w = world; this.yaw = 0; this.pitch = 0.24; this.dist = 5.3; this.want = 5.3; this.cur = 5.3; this.pivot = new THREE.Vector3(); this.idle = 9; this.shake = 0; this.fov = 58; this.locked = false; this.t = 0; }
  turn(dx, dy) { this.yaw = wrapAngle(this.yaw - dx); this.pitch = clamp(this.pitch + dy, -0.75, 1.25); this.idle = 0; }
  snap(pl) { this.pivot.copy(pl.pos).y += 0.95; this.yaw = pl.yaw; this.cur = this.want; }
  update(dt, pl) {
    this.idle += dt; this.t += dt; const sp = pl.speed, p = pl.pos;
    // trail behind when the mouse is resting; never fight someone who is looking around
    if (this.idle > (this.locked ? 1.6 : 0.7) && sp > 2) { const d = wrapAngle(pl.yaw - this.yaw), k = Math.abs(d) > 2.5 ? 0.15 : 1; this.yaw += d * k * (1 - Math.exp(-dt * (pl.mode === 'slide' ? 2.4 : 1.25) * clamp(sp / 9))); const wantP = pl.mode === 'dive' ? 0.6 : pl.mode === 'slide' ? 0.3 : 0.24; this.pitch = damp(this.pitch, wantP, 0.7, dt); }
    const lead = 0.055; const tx = p.x + pl.vel.x * lead, ty = p.y + 0.95 + clamp(pl.vel.y * 0.02, -0.5, 0.3), tz = p.z + pl.vel.z * lead;
    this.pivot.x = damp(this.pivot.x, tx, 16, dt); this.pivot.z = damp(this.pivot.z, tz, 16, dt); this.pivot.y = damp(this.pivot.y, ty, pl.grounded ? 9 : 14, dt);
    this.dist = damp(this.dist, this.want + clamp((sp - 8) * 0.11, 0, 1.8), 3, dt);
    const cp = Math.cos(this.pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp, q = this.pivot;
    let d = this.dist; const rx = -Math.cos(this.yaw) * 0.22, rz = Math.sin(this.yaw) * 0.22;
    for (const s of [0, 1, -1]) { const h = this.w.col.ray(q.x + rx * s, q.y, q.z + rz * s, dx, dy, dz, this.dist + 0.35); if (h) d = Math.min(d, h.t - 0.32); }
    d = Math.max(0.9, d); this.cur = d < this.cur ? damp(this.cur, d, 26, dt) : damp(this.cur, d, 3.2, dt);
    this.shake = Math.max(0, this.shake - dt * 2.4); const sh = this.shake * this.shake * 0.22, T = this.t * 38;
    this.cam.position.set(q.x + dx * this.cur + Math.sin(T) * sh, q.y + dy * this.cur + Math.sin(T * 1.31 + 1) * sh, q.z + dz * this.cur + Math.cos(T * 0.87) * sh);
    this.cam.lookAt(q.x + Math.sin(T * 1.1) * sh * 0.3, q.y + 0.12, q.z);
    const f = 58 + clamp((sp - 8) * 0.95, 0, 15) + (pl.mode === 'dive' ? 5 : 0); this.fov = damp(this.fov, f, 4, dt); if (Math.abs(this.cam.fov - this.fov) > 0.01) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
    pl.cat.group.visible = this.cur > 1.25;
  }
}
