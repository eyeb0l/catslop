// Rules, townsfolk, gulls, bagels, dynamos and breakfast.
import * as THREE from 'three';
import { TAU, clamp, lerp, damp, dampAngle, smooth, rng, wrapAngle } from './util.js';
import { at, edge, laneY, DISTRICTS, SUMMIT, upLane, laneAt } from './island.js';
import { Cat, IDLE_POSES } from './cat.js';
import { U, patch } from './mats.js';
import { Builder, cached } from './builder.js';
import { Collider, TAG } from './collide.js';
import { tickWorld } from './world.js';
import { SOFT, DROP, STAR, FEATHER, HEART, RING } from './fx.js';
import { TOWNSFOLK, BAKER, SHOP, RUNS } from './data.js';

const KEY = 'butter-side-down/v1', rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const GOLD = ['#ffd75e', '#ffb03a', '#fff0b8', '#ff8a5a'];
const blankSave = () => ({ crumbs: 0, got: [], lit: [false, false, false, false, false, false], up: { butter: 0, crust: 0, zoom: 0, bell: 0 }, own: ['toast', 'none'], bread: 'toast', hat: 'none', coat: 'crumpet', boops: [], medals: {}, best: {}, done: false, tut: 0, stats: { time: 0, revs: 0, gulls: 0, falls: 0, bites: 0, earned: 0, splats: 0 } });
export function loadSave() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.lit) return { ...blankSave(), ...s, up: { ...blankSave().up, ...s.up }, stats: { ...blankSave().stats, ...s.stats } }; } catch { /* private window, or nonsense: start fresh */ } return null; }

export class Game {
  constructor(ctx) {
    Object.assign(this, ctx); // scene, world, sky, player, cam, fx, audio, ui, camera (THREE)
    this.save = loadSave() || blankSave(); this.time = 0; this.charge = [0, 0, 0, 0, 0, 0]; this.dist = [-10, -10, -10, -10, -10, -10]; this.wave = [0, 0, 0, 0, 0, 0];
    this.state = { lit: this.save.lit, charge: this.charge, finaleOpen: false, eye: this.camera.position, detail: 1 };
    this.slow = 1; this.slowT = 0; this.fireworks = 0; this.meowCd = 0; this.cine = null; this.timers = []; this.talk = null; this.finale = null; this.run = null; this.gullT = 14; this.party = 0;
    DISTRICTS.forEach((d, i) => { const p = i === 5 ? new THREE.Vector3() : at(d.T, d.s); U.uDist.value[i].set(p.x, p.z, -10, 0); });
    this._crumbs(); this._butter(); this._folk(); this._gulls(); this._hoops();
    this.applySave();
  }
  after(t, fn) { this.timers.push({ t, fn }); }
  store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { /* nothing to be done */ } }
  get litCount() { return this.save.lit.slice(0, 5).filter(Boolean).length; }
  applySave() {
    const s = this.save, P = this.player; this.state.lit = s.lit; Object.assign(P.up, s.up); P.up = s.up; P.cat.setCoat(s.coat); P.cat.setHat(s.hat); P.cat.setBread(s.bread, P.bites);
    s.lit.forEach((l, i) => { this.dist[i] = l ? DISTRICTS[i].reach : -10; this.charge[i] = l ? 1 : 0; }); this.state.finaleOpen = this.litCount === 5 && !s.done;
    this.sky.goal = s.done ? 2 : [0, 0.24, 0.45, 0.66, 0.84, 1][this.litCount]; this.sky.set(this.sky.goal); this.audio.layers = this.litCount; this.audio.finale = false; this.world.heat.value = 0; this.world.toastEyes.value = s.done || this.litCount === 5 ? 1 : 0;
    const got = new Set(s.got); this.crumbs.forEach((c, i) => { c.got = got.has(i); c.x = c.ox; c.y = c.oy; c.z = c.oz; c.fly = 0; this._setCrumb(c, i); }); this.crumbMesh.instanceMatrix.needsUpdate = true;
  }
  reset() { const coat = this.save.coat; this.save = blankSave(); this.save.coat = coat; this.player.bites = 0; this.run = null; this.finale = null; this.talk = null; this.timers = []; this.gulls.forEach((g) => { g.s = 'circle'; });
    // the ending gathers the town at the summit, so send everybody home
    this.party = this.fireworks = 0; this.eyesGoal = undefined; this.folk.forEach((f) => { f.pos.copy(f.home); f.yaw = f.homeYaw = f.yaw0; f.happy = f.hop = 0; });
    this.applySave(); this.store(); }
  earn(n) { this.save.crumbs += n; this.save.stats.earned += n; this.ui.crumbs(this.save.crumbs, n); }

  // --- crumbs ---------------------------------------------------------------
  _crumbs() {
    const L = [], col = this.world.col, q = new THREE.Vector3(), add = (x, y, z) => { if (L.every((c) => (c.x - x) ** 2 + (c.y - y) ** 2 + (c.z - z) ** 2 > 1.2)) L.push({ x, y, z, ox: x, oy: y, oz: z, got: false, fly: 0 }); };
    const line = (T0, T1, s0, s1, n, h = 0.6, arc = 0) => { for (let i = 0; i < n; i++) { const k = i / (n - 1), T = lerp(T0, T1, k); at(T, lerp(s0, s1, k), 0, q); const g = col.below(q.x, q.y + 1.2, q.z, 4) ?? q.y; add(q.x, g + h + Math.sin(k * Math.PI) * arc, q.z); } };
    for (let i = 0; i < 7; i++) add(78 + Math.sin(i * 0.9) * 0.5, 0.6, -19 + i * 2.4);
    line(0.02, 0.05, 0.5, 0.5, 6); line(0.13, 0.17, 0.42, 0.58, 6, 0.6, 1.8); line(0.24, 0.29, 0.58, 0.42, 7); line(0.31, 0.38, 0.4, 0.6, 8, 0.6, 2.2); line(0.42, 0.52, 0.5, 0.5, 10); line(0.565, 0.62, 0.42, 0.58, 7, 0.6, 2.4);
    line(0.67, 0.75, 0.5, 0.5, 9); line(0.78, 0.82, 0.44, 0.56, 5); line(0.99, 1.02, 0.45, 0.45, 4); line(1.07, 1.15, 0.55, 0.45, 8, 0.6, 2); line(1.2, 1.32, 0.5, 0.5, 10); line(1.38, 1.43, 0.42, 0.42, 5); line(1.52, 1.62, 0.5, 0.5, 8, 0.6, 2.4);
    line(1.68, 1.8, 0.45, 0.55, 9); line(1.86, 2.02, 0.5, 0.5, 11); line(2.24, 2.36, 0.5, 0.5, 8, 0.6, 2); line(2.45, 2.6, 0.5, 0.5, 8); line(2.66, 2.92, 0.5, 0.5, 11);
    // rooftops, for people who have noticed that they can fly
    for (const [s, step] of [[0.86, 0.021], [0.13, 0.03]]) for (let T = 0.03; T < 2.5; T += step * (1 + T * 0.35)) { at(T, s, 0, q); const y = col.below(q.x, q.y + 10.5, q.z, 10); if (y !== null && y > q.y + 2.6 && y < q.y + 10) add(q.x, y + 0.6, q.z); }
    for (const u of this.world.updrafts) for (let i = 0; i < 4; i++) add(u.x, lerp(u.y0 + 3.4, u.y1 - 0.5, i / 3), u.z);
    { const w = this.world, d = w.dynamos[4].pos; for (const y of [-11.1, -6.1]) for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.78; add(d.x + Math.cos(a) * 3.0, d.y + y, d.z + Math.sin(a) * 3.0); } }
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; add(Math.cos(a) * 15.3, SUMMIT + 0.6, Math.sin(a) * 15.3); }
    { const y = col.below(71.6, 9, -14, 14); if (y !== null) for (let i = 0; i < 3; i++) { const yy = col.below(71.6, 5, -16.4 + i * 2.4, 9); if (yy !== null) add(71.6, yy + 0.6, -16.4 + i * 2.4); } }
    this.crumbs = L;
    const b = new Builder(null, 6), g0 = new THREE.DodecahedronGeometry(0.17, 0); b.add(g0, (p, n, c) => c.set(p.y > 0.02 ? '#ffc95a' : '#d98a35'), { sy: 0.8, sx: 1.15, ao: 0, vary: 0.2 }); b.box(0.02, 0.06, 0, 0.17, 0.07, 0.16, '#ffe88a', { ao: 0, ry: 0.5 });
    const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#8a4a08', emissiveIntensity: 0.9 }), { rim: 0.6, key: 'crumb', extra: (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float a = uTime * 2.2 + instanceMatrix[3].x + instanceMatrix[3].z * .7; float c = cos(a), s = sin(a); transformed.xz = mat2(c, s, -s, c) * transformed.xz; transformed.y += sin(a * 1.2) * .1; }`); } });
    this.crumbMesh = new THREE.InstancedMesh(b.meshes(null)[0].geometry, mat, L.length); this.crumbMesh.frustumCulled = false; this.crumbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(this.crumbMesh);
  }
  _setCrumb(c, i, s = 1) { const a = this.crumbMesh.instanceMatrix.array, o = i * 16; a.fill(0, o, o + 16); const k = c.got ? 0 : s * 1.1; a[o] = a[o + 5] = a[o + 10] = k; a[o + 15] = 1; a[o + 12] = c.x; a[o + 13] = c.y; a[o + 14] = c.z; }
  _tickCrumbs(dt) {
    const p = this.player.pos, py = p.y + 0.45, reach = [1.25, 3.4, 6][this.save.up.bell]; let dirty = false;
    for (let i = 0; i < this.crumbs.length; i++) {
      const c = this.crumbs[i]; if (c.got) continue; const dx = p.x - c.x, dy = py - c.y, dz = p.z - c.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < reach * reach || c.fly > 0) {
        c.fly += dt; const d = Math.sqrt(d2) || 1;
        if (d < 0.95) { c.got = true; this.save.got.push(i); this.earn(1); this.audio.play('crumb'); this.fx.burst(5, c.x, c.y, c.z, 2.4, { c: GOLD, s: 0.07, life: 0.4, g: 5, shape: DROP }); this.fx.add({ x: c.x, y: c.y, z: c.z, s: 0.2, s1: 0.55, life: 0.22, shape: STAR, add: 1, c: '#ffd070' }); } else { const v = Math.min(d, (9 + c.fly * 40) * dt); c.x += dx / d * v; c.y += dy / d * v; c.z += dz / d * v; }
        this._setCrumb(c, i); dirty = true;
      }
    }
    if (dirty) this.crumbMesh.instanceMatrix.needsUpdate = true;
  }

  // --- pats of butter: instant refill, mends bites ----------------------------
  _butter() {
    const spots = [[0.145, 0.62, 3.2], [0.232, 0.5, 5], [0.4, 0.5, 5.4], [0.515, 0.8, 4.4], [0.66, 0.4, 3.2], [0.885, 0.5, 5.4], [1.02, 0.84, 9.6], [1.21, 0.4, 4], [1.5, 0.52, 8], [1.44, 0.46, 9], [1.71, 0.5, 4], [1.93, 0.5, 4.4], [2.12, 0.5, 9.4], [2.2, 0.5, 14.4], [2.5, 0.5, 4], [2.85, 0.5, 3.4]];
    const g = this.player.cat.butter.geometry, m = this.player.cat.butter.material; this.pats = spots.map(([T, s, h]) => { const q = new THREE.Mesh(g, m); q.position.copy(at(T, s, h)); q.scale.setScalar(3); q.castShadow = true; this.scene.add(q); return { m: q, y: q.position.y, t: 0 }; });
  }
  _tickButter(dt) {
    const p = this.player; for (const b of this.pats) { b.t -= dt; b.m.visible = b.t <= 0; if (b.t > 0) continue; b.m.rotation.set(0.35, this.time * 1.4 + b.y, 0); b.m.position.y = b.y + Math.sin(this.time * 2 + b.y) * 0.16;
      if (b.m.position.distanceToSquared(p.pos) < 2.9 && (p.butter < 0.97 || p.bites)) { b.t = 9; p.butter = 1; this._heal(); this.audio.play('butter'); this.fx.burst(16, b.m.position.x, b.m.position.y, b.m.position.z, 4, { c: ['#ffe35a', '#fff1a0'], s: 0.13, g: 9, shape: DROP, life: 0.7 }); this.ui.pulse(); } }
  }
  _heal() { const p = this.player; if (p.bites) { p.bites = 0; p.cat.setBread(this.save.bread, 0); this.ui.note('Fresh slice'); } }

  // --- townsfolk -----------------------------------------------------------------
  _folk() {
    const col = this.world.col, v = new THREE.Vector3(); this.folk = [];
    const add = (def, pos, yaw, i) => { const fat = def.fat ? 1.32 : def.chonk ? 1.45 : 1, cat = new Cat({ coat: def.c, cell: 0.026, fat, head: def.kid ? 1.16 : 1, scale: def.kid ? 0.68 : def.chonk ? 1.35 : 1.0, seed: i + 3, collar: ['#3f7f86', '#e08a2c', '#5f6db0', '#5d8f4e', '#c8364a'][i % 5] }); cat.group.position.copy(pos); cat.group.rotation.y = yaw; if (def.hat) cat.setHat(def.hat); this.scene.add(cat.group); const f = { def, cat, pos: pos.clone(), home: pos.clone(), yaw, homeYaw: yaw, yaw0: yaw, i, pose: def.pose, hop: 0, happy: 0, r: def.chonk ? 1.7 : 1.15 }; for (let k = 0; k < 40; k++) cat.update(1 / 30, { mode: 'idle', pose: def.pose }); this.folk.push(f); return f; };
    TOWNSFOLK.forEach((d, i) => { if (d.xyz) v.set(...d.xyz); else { at(d.at[0], d.at[1], 0, v); v.y = col.below(v.x, v.y + 1.5, v.z, 4) ?? v.y; } add(d, v, d.xyz ? Math.PI * 0.9 : upLane(d.at[0]) + Math.PI + (d.at[1] < 0.5 ? -0.7 : 0.7), i); });
    this.shops = this.world.shops.map((s, i) => { const f = add({ n: 'Bap', c: 'cow', pose: 'loaf', hat: 'chef', chonk: 1, shop: 1 }, s.cat.clone().setY(s.cat.y + 1.0), s.yaw, 20 + i); f.stand = s.pos; return f; });
  }
  districtOf(p) { let b = -1, d = 1e9; for (let i = 0; i < 6; i++) { const u = U.uDist.value[i], q = Math.hypot(p.x - u.x, p.z - u.y) / DISTRICTS[i].reach; if (q < d) { d = q; b = i; } } return b; }
  isLit(p) { for (let i = 0; i < 6; i++) { const u = U.uDist.value[i]; if (Math.hypot(p.x - u.x, p.z - u.y) < this.dist[i]) return true; } return false; }
  _tickFolk(dt) {
    const p = this.player.pos, eye = this.camera.position; let near = null, nd = 1e9;
    for (const f of this.folk) {
      const d = f.pos.distanceTo(eye), show = d < (this.cine ? 140 : 62 * Math.max(0.7, this.state.detail)); f.cat.group.visible = show; if (!show) continue;
      const lit = this.isLit(f.pos), dx = p.x - f.pos.x, dz = p.z - f.pos.z, dp = Math.hypot(dx, dz); f.happy = Math.max(0, f.happy - dt);
      let pose = f.def.pose; if (f.happy > 0 || this.party > 0) pose = f.def.shop ? 'sit' : 'dance'; else if (lit && pose === 'sleep') pose = 'loaf'; else if (dp < 5 && pose === 'sleep') pose = 'loaf';
      const look = pose !== 'sleep' && dp < 11; if (look) { const a = wrapAngle(Math.atan2(dx, dz) - f.yaw); f.cat.look.ty = clamp(a, -1.1, 1.1); f.cat.look.tp = clamp(-(p.y + 0.6 - f.pos.y - 0.6) / Math.max(1.5, dp), -0.6, 0.4); if (!f.def.shop && dp < 4 && Math.abs(a) > 1) f.yaw += Math.sign(a) * dt * 2.2; else if (dp > 8) f.yaw = dampAngle(f.yaw, f.homeYaw, 1, dt); } else { f.cat.look.ty = Math.sin(this.time * 0.3 + f.i) * 0.5; f.cat.look.tp = 0; }
      f.hop = Math.max(0, f.hop - dt * 2.4); f.cat.group.position.set(f.pos.x, f.pos.y + Math.sin(f.hop * Math.PI) * 0.5, f.pos.z); f.cat.group.rotation.y = f.yaw;
      const e = f.cat.eyeGoal; e.smile = f.happy > 0 || this.party > 0 || f.hop > 0 ? 1 : pose === 'loaf' ? 0.4 : 0; e.open = pose === 'loaf' && !look ? 0.35 : f.def.n === 'Old Sourdough' ? 0.6 : 1; e.pupil = lit ? 0.35 : 0.85;
      if (d < 34 || (this.frame + f.i) % 3 === 0) f.cat.update(d < 34 ? dt : dt * 3, { mode: 'idle', pose, beat: this.audio.beatPos + (f.i % 2) });
      // shove: cats are solid, briefly
      if (dp < 0.62 * (f.def.chonk ? 2 : 1) && Math.abs(p.y - f.pos.y) < 0.8 && dp > 0.01) { const k = (0.62 * (f.def.chonk ? 2 : 1) - dp); p.x += dx / dp * k; p.z += dz / dp * k; }
      const spot = f.stand || f.pos, sd = Math.hypot(p.x - spot.x, p.z - spot.z); if (sd < (f.def.shop ? 2.6 : 2.1) && Math.abs(p.y - spot.y) < 1.8 && sd < nd) { nd = sd; near = f; }
    }
    this.near = this.player.grounded && !this.cine && !this.run ? near : null;
    this.ui.prompt(this.near ? (this.near.def.shop ? ['E', "Bap's Bakery"] : ['E', `Boop ${this.near.def.n}`]) : null);
    if (this.talk) { this.talk.t -= dt; const f = this.talk.f; if (this.talk.t < 0 || f.pos.distanceTo(p) > 7) { this.talk = null; this.ui.say(null); } }
  }
  interact() {
    const f = this.near; if (!f || this.cine) return; const P = this.player;
    P.yaw = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z); P.idle = 0;
    if (f.def.shop) { this._heal(); const first = !this.save.met; this.save.met = true; this.audio.meow(0.62, 'grump', 0.4); this.ui.openShop(first ? BAKER.first : pick(BAKER.again)); return; }
    const lit = this.isLit(f.pos); f.hop = 1; this.audio.play('boop'); this.after(0.12, () => this.audio.meow(f.def.kid ? 1.65 : f.def.fat ? 0.75 : 0.85 + (f.i % 5) * 0.1, f.def.pose === 'sleep' || f.def.n === 'Old Sourdough' ? 'grump' : 'trill', 0.4)); f.cat.meow(0.4); P.cat.thump(2);
    for (let i = 0; i < 6; i++) this.fx.add({ x: f.pos.x + rnd(-0.3, 0.3), y: f.pos.y + 1.0, z: f.pos.z + rnd(-0.3, 0.3), vy: rnd(1, 2.2), vx: rnd(-0.7, 0.7), vz: rnd(-0.7, 0.7), d: 1.2, s: 0.05, s1: 0.17, life: 1.1, c: pick(['#ff6f86', '#ff9aa8']), shape: HEART, rot: rnd(-0.3, 0.3), add: 0.3 });
    this.talk = { f, t: 7 }; this.ui.say(f.def.n, lit ? f.def.l : f.def.d);
    if (!this.save.boops.includes(f.i)) { this.save.boops.push(f.i); this.earn(10); this.ui.note(`Booped ${f.def.n}`, `${this.save.boops.length} of ${TOWNSFOLK.length}`); if (this.save.boops.length === TOWNSFOLK.length) this.after(1.5, () => { this.earn(60); this.audio.play('win'); this.ui.banner('Everybody booped', 'A clean sweep. +60 crumbs'); }); this.store(); }
  }
  meow() {
    if (this.meowCd > 0) return; this.meowCd = 0.38; const P = this.player, p = P.pos; this.audio.meow(1, P.mode === 'dive' ? 'yowl' : P.mode === 'hover' ? 'yowl' : 'hi', 0.55); P.cat.meow(0.45); P.idle = 0;
    this.fx.add({ x: p.x, y: p.y + 0.8, z: p.z, s: 0.3, s1: 3.4, life: 0.42, shape: RING, c: '#fff2cc', add: 0.6, a: 0.7 }); this.fx.add({ x: p.x, y: p.y + 0.8, z: p.z, s: 0.1, s1: 2.3, life: 0.5, shape: RING, c: '#ffd070', add: 0.6, a: 0.5 });
    for (const g of this.gulls) if (g.s === 'attack' && g.pos.distanceTo(p) < 12.5) this._scare(g);
    for (const f of this.folk) if (f.cat.group.visible && f.pos.distanceTo(p) < 9 && !f.def.shop) this.after(0.45 + Math.random() * 0.7, () => { f.cat.meow(0.35); this.audio.meow(f.def.kid ? 1.6 : 0.8 + (f.i % 5) * 0.12, 'hi', 0.16); });
    this.didMeow = true;
  }

  // --- gulls ------------------------------------------------------------------------
  _gulls() {
    const mk = (fn) => { const b = new Builder(new Collider(), 2); fn(b); return b.meshes(null)[0].geometry; }, mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { rim: 0.3, key: 'gull' });
    const body = mk((b) => { b.ball(0, 0, 0, 1, (p, n, c) => c.set(p.y > 0.25 ? '#b9c2cf' : '#ffffff'), { sx: 0.27, sy: 0.25, sz: 0.55, ao: 0, n: 14 }); b.ball(0, 0.2, 0.5, 0.2, '#ffffff', { ao: 0 }); b.add(cached('beak', () => { const g = new THREE.ConeGeometry(0.075, 0.34, 8); g.rotateX(Math.PI / 2); return g; }), '#ffa22e', { y: 0.16, z: 0.8, ao: 0 }); for (const q of [-1, 1]) { b.ball(q * 0.13, 0.25, 0.63, 0.045, '#1a1420', { ao: 0, n: 7 }); b.box(q * 0.13, 0.285, 0.645, 0.13, 0.03, 0.06, '#5a5560', { ao: 0, rz: -q * 0.5 }); } b.box(0, -0.03, -0.66, 0.3, 0.05, 0.4, '#ffffff', { ao: 0 }); });
    const wing = mk((b) => { b.box(0.5, 0, 0, 0.95, 0.06, 0.44, '#b9c2cf', { ao: 0 }); b.box(1.22, 0, -0.06, 0.6, 0.05, 0.32, '#8d97a6', { ao: 0, ry: 0.22 }); b.box(1.6, 0, -0.14, 0.34, 0.045, 0.18, '#3a3a48', { ao: 0, ry: 0.4 }); });
    this.gulls = Array.from({ length: 5 }, (_, i) => { const g = new THREE.Group(), l = new THREE.Mesh(wing, mat), r = new THREE.Mesh(wing, mat); r.scale.x = -1; l.position.set(0.12, 0.1, 0.05); r.position.set(-0.12, 0.1, 0.05); const bd = new THREE.Mesh(body, mat); bd.castShadow = l.castShadow = r.castShadow = true; g.add(bd, l, r); g.scale.setScalar(1.05); this.scene.add(g); return { g, l, r, i, pos: new THREE.Vector3(Math.cos(i * 1.3) * 60, 40, Math.sin(i * 1.3) * 60), vel: new THREE.Vector3(1, 0, 0), s: 'circle', t: 0, ph: i * 1.7, toast: false }; });
  }
  _scare(g) { g.s = 'flee'; g.t = 0; this.audio.play('scare'); this.save.stats.gulls++; this.earn(4); this.fx.burst(12, g.pos.x, g.pos.y, g.pos.z, 4, { c: ['#ffffff', '#dfe5ee'], s: 0.16, g: 2.4, d: 2, life: 1.2, shape: FEATHER, vr: 3 }); this.ui.note(pick(['Told off', 'Shooed', 'Reconsidered', 'Not today']), '+4 crumbs'); this.kick(0.35); }
  _attack() { const free = this.gulls.filter((g) => g.s === 'circle'); if (!free.length) return; const p = this.player.pos, g = free.sort((a, b) => a.pos.distanceToSquared(p) - b.pos.distanceToSquared(p))[0], a = Math.random() * TAU; if (this.finale || g.pos.distanceTo(p) > 40) g.pos.set(p.x + Math.cos(a) * 26, p.y + 9, p.z + Math.sin(a) * 26); g.s = 'attack'; g.t = 0; this.audio.play('gull'); }
  /** Gulls only go for the toast while somebody is `playing`; otherwise they just circle. */
  _tickGulls(dt, playing = !this.cine) {
    const P = this.player, p = P.pos; let warn = null, wd = 1e9;
    if (playing && this.litCount >= 1 && !this.save.done && !this.finale && !this.run && !P.dunk && (this.gullT -= dt) < 0) { this.gullT = rnd(17, 30); if (!P.zone) this._attack(); else this.gullT = 5; }
    for (const g of this.gulls) {
      g.t += dt; const v = g.vel, q = g.pos; let tx, ty, tz, sp, turn = 1.6;
      if (g.s === 'circle') { const a = this.time * 0.16 + g.i * TAU / 5, r = 38 + g.i * 7; tx = Math.cos(a) * r; tz = Math.sin(a) * r; ty = 44 + g.i * 3 + Math.sin(this.time * 0.4 + g.i) * 3; sp = 9; } else if (g.s === 'attack') { tx = p.x; ty = p.y + 0.7; tz = p.z; sp = Math.min(14.5, 9 + g.t * 2); turn = 3.4; const d = q.distanceTo(p); if (d < wd) { wd = d; warn = g; } if (playing && d < 1.25 && !P.dunk) { g.s = 'flee'; g.t = 0; g.toast = true; this._bite(g); } else if (g.t > 8 || !playing) { g.s = 'flee'; g.t = 0; } } else { tx = q.x + v.x * 4; tz = q.z + v.z * 4; ty = q.y + 14; sp = 17; turn = 2.6; if (g.t > 4) { g.s = 'circle'; g.toast = false; } }
      const dx = tx - q.x, dy = ty - q.y, dz = tz - q.z, d = Math.hypot(dx, dy, dz) || 1, k = 1 - Math.exp(-turn * dt); v.x += (dx / d * sp - v.x) * k; v.y += (dy / d * sp - v.y) * k; v.z += (dz / d * sp - v.z) * k; q.addScaledVector(v, dt);
      g.ph += dt * (g.s === 'circle' ? 5 : g.s === 'attack' ? 11 : 17); const glide = g.s === 'circle' ? smooth(-0.2, 0.6, Math.sin(this.time * 0.5 + g.i * 2)) : 0, f = Math.sin(g.ph) * lerp(0.75, 0.08, glide) + 0.12; g.l.rotation.z = f; g.r.rotation.z = -f; g.g.position.copy(q); g.g.rotation.set(-Math.asin(clamp(v.y / (v.length() || 1), -1, 1)) * 0.7, Math.atan2(v.x, v.z), 0, 'YXZ');
    }
    this.ui.warn(warn && wd < 20 ? warn.pos : null, wd);
  }
  _bite(g) {
    const P = this.player; P.bite(); P.cat.setBread(this.save.bread, P.bites); this.save.stats.bites++; this.audio.play('bite'); this.audio.meow(1.1, 'yowl', 0.5); this.kick(0.8); this.fx.burst(18, P.pos.x, P.pos.y + 0.7, P.pos.z, 5, { c: ['#e9b765', '#a55a22', '#ffe07a'], s: 0.09, g: 14, shape: DROP, life: 0.8 }); this.ui.note('A gull had some of that', P.bites === 1 ? 'Meow at them. Bread mends at any butter pat.' : 'Less toast, less hover'); if (this.finale) this.charge[5] = Math.max(0, this.charge[5] - 0.09);
  }

  // --- bagel runs ----------------------------------------------------------------------
  _hoops() {
    const geo = (() => { const b = new Builder(null, 8); b.torus(0, 0, 0, 1.9, 0.42, (p, n, c) => c.set(n.z > 0.1 ? '#c87a35' : '#a35a22'), { ao: 0 }); const R = rng(3); for (let i = 0; i < 60; i++) { const a = R() * TAU, q = R.range(-0.3, 0.3); for (const s of [1, -1]) b.ball(Math.cos(a) * (1.9 + q), Math.sin(a) * (1.9 + q), s * Math.sqrt(Math.max(0, 0.42 * 0.42 - q * q)), 0.05, '#fff1cf', { n: 5, ao: 0, sy: 0.08, rz: a }); } return b.meshes(null)[0].geometry; })();
    const mk = (em) => { const m = new THREE.Mesh(geo, patch(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ff9a20', emissiveIntensity: em }), { rim: 0.4, key: `hoop${em}` })); m.visible = false; this.scene.add(m); return m; };
    this.hoopNow = mk(0.55); this.hoopNext = mk(0.12); this.hoopNext.scale.setScalar(0.8);
    this.runs = RUNS.map((r) => { const pts = r.hoops.map(([T, s, h]) => at(T, s, h + 0.9)); let len = 0; for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]); const m = mk(0.3); m.position.copy(pts[0]); m.lookAt(pts[1]); return { ...r, pts, len, par: [len / 11.2, len / 9, len / 6.6].map((x) => Math.ceil(x * 2) / 2), m }; });
  }
  _tickRuns(dt) {
    const p = this.player.pos, c = this._pc || (this._pc = new THREE.Vector3()); c.set(p.x, p.y + 0.45, p.z);
    for (const r of this.runs) { r.m.visible = this.save.lit[r.needs] && !this.run && !this.finale && !this.cine; if (!r.m.visible) continue; r.m.position.y = r.pts[0].y + Math.sin(this.time * 2) * 0.1; const d = c.distanceTo(r.pts[0]); if (d < 9) { const b = this.save.best[r.id]; this.ui.runHint(`${r.name}  ${b ? `best ${b.toFixed(1)}s` : `gold ${r.par[0]}s`}`); } if (d < 1.9 && !this.runCool) { this.run = { r, i: 1, t: 0 }; this.audio.play('ring', { i: 0 }); this.ui.banner(r.name, `Through every bagel. Gold is ${r.par[0]} seconds`, 1.8); this._hoopPlace(); } }
    this.runCool = Math.max(0, (this.runCool || 0) - dt);
    const R = this.run; this.hoopNow.visible = !!R; this.hoopNext.visible = !!R && R.i + 1 < R.r.pts.length; if (!R) { this.ui.timer(null); return; }
    R.t += dt; this.ui.timer(R.t, `${R.i} / ${R.r.pts.length}`, R.r.par); this.hoopNow.rotateZ(dt * 1.2); const s = 1 + Math.sin(this.time * 7) * 0.04; this.hoopNow.scale.setScalar(s);
    if (c.distanceTo(this.hoopNow.position) < 2.15) { this.audio.play('ring', { i: R.i }); this.fx.burst(20, this.hoopNow.position.x, this.hoopNow.position.y, this.hoopNow.position.z, 6, { c: GOLD, s: 0.12, life: 0.6, shape: STAR, add: 1, d: 2 }); this.player.butter = Math.min(1, this.player.butter + 0.6); R.i++; if (R.i >= R.r.pts.length) this._runDone(); else this._hoopPlace(); } else if (R.t > R.r.par[2] * 2.2 + 6 || this.player.dunk > 0) { this.run = null; this.runCool = 2; this.audio.play('fail'); this.ui.banner('Run over', 'The bagels have gone stale', 2); }
  }
  _hoopPlace() { const { r, i } = this.run, a = r.pts[i], b = r.pts[i + 1], z = r.pts[i - 1]; this.hoopNow.position.copy(a); this.hoopNow.lookAt(b ? a.clone().multiplyScalar(2).sub(z).add(b).multiplyScalar(0.5) : a.clone().multiplyScalar(2).sub(z)); if (b) { this.hoopNext.position.copy(b); this.hoopNext.lookAt(a); } }
  _runDone() {
    const { r, t } = this.run; this.run = null; this.runCool = 3; const m = t <= r.par[0] ? 3 : t <= r.par[1] ? 2 : t <= r.par[2] ? 1 : 0, old = this.save.medals[r.id] || 0, pay = [0, 10, 25, 50]; this.audio.play('win'); const best = this.save.best[r.id]; if (!best || t < best) this.save.best[r.id] = t; const won = Math.max(0, pay[m] - pay[old]); if (m > old) this.save.medals[r.id] = m; if (won) this.earn(won);
    this.ui.banner(`${['Finished', 'Bronze', 'Silver', 'Gold'][m]} ${t.toFixed(1)}s`, m === 3 ? `Toasted to perfection.${won ? ` +${won} crumbs` : ''}` : `${won ? `+${won} crumbs. ` : ''}${['Bronze', 'Silver', 'Gold'][m]} is ${r.par[2 - m]}s`, 3.4); this.store();
  }

  // --- dynamos ------------------------------------------------------------------------------
  _tickDynamos(dt) {
    const P = this.player, p = P.pos; P.zone = null; let near = -1, nd = 1e9; this.charging = 0;
    for (let i = 0; i < 6; i++) {
      this.wave[i] = Math.max(0, this.wave[i] - dt * 0.42); const u = U.uDist.value[i]; if (this.save.lit[i] && this.dist[i] < DISTRICTS[i].reach) this.dist[i] = Math.min(DISTRICTS[i].reach, this.dist[i] + dt * (8 + Math.max(0, this.dist[i]) * 0.9)); u.z = this.dist[i]; u.w = this.wave[i];
      if (this.save.lit[i] || (i === 5 && !this.state.finaleOpen)) continue; const d = this.world.dynamos[i], big = i === 5, dx = p.x - d.pos.x, dz = p.z - d.pos.z, dh = Math.hypot(dx, dz); if (dh < nd) { nd = dh; near = i; }
      const inside = dh < (big ? 5.2 : 2.2) && p.y > d.pos.y - 0.3 && p.y < d.pos.y + (big ? 9 : 7);
      if (inside && P.mode === 'hover' && !this.cine) {
        if (big && !this.finale) this._startFinale(); P.zone = { x: d.pos.x, z: d.pos.z, y: d.pos.y + (big ? 2.4 : 1.9), warm: big, k: this.charge[i] }; this.charge[i] = Math.min(1, this.charge[i] + dt / DISTRICTS[i].need); this.charging = 0.15 + this.charge[i] * 0.85; this._arcs(d, this.charge[i], big, dt); if (this.charge[i] >= 1) { if (big) this._breakfast(); else this._light(i); }
      } else this.charge[i] = Math.max(0, this.charge[i] - dt * (big ? 0.012 : 0.05));
      if (inside || (big && this.finale)) this.ui.meter(DISTRICTS[i].name, this.charge[i], Math.round(this.charge[i] * DISTRICTS[i].need * (big ? 250 : 12)), P.mode === 'hover' ? '' : big ? 'Hold Space over the slots' : 'Hold Space to wind it');
    }
    if (near < 0 || !(this.charge[near] > 0.001 && nd < 14) && !this.finale) this.ui.meter(null); this.nearDyn = near;
  }
  _arcs(d, k, big, dt) {
    const p = this.player.pos; this.arcT = (this.arcT || 0) - dt; if (this.arcT > 0) return; this.arcT = lerp(0.075, 0.022, k); if (Math.random() < 0.5) this.audio.play('zap'); const q = Math.random() < 0.5 ? 1 : -1; const e = this._e || (this._e = new THREE.Euler()); void e;
    const src = big ? new THREE.Vector3(rnd(-5, 5), 0, q * 1.35) : new THREE.Vector3(q * 1.5, 1.95, 0); src.applyAxisAngle(new THREE.Vector3(0, 1, 0), big ? Math.PI / 2 : 0).add(d.pos); const n = big ? 16 : 9; let jx = 0, jy = 0, jz = 0; for (let i = 0; i <= n; i++) { const t = i / n; jx += rnd(-0.16, 0.16); jy += rnd(-0.16, 0.16); jz += rnd(-0.16, 0.16); const w = Math.sin(t * Math.PI); this.fx.add({ x: lerp(src.x, p.x, t) + jx * w, y: lerp(src.y, p.y + 0.5, t) + jy * w, z: lerp(src.z, p.z, t) + jz * w, s: 0.13 + k * 0.1, s1: 0.02, life: 0.11, shape: SOFT, add: 1, c: i % 2 ? '#fff3c0' : '#ffb040', k: 1.4 }); }
    if (Math.random() < 0.5) this.fx.burst(2, p.x, p.y + 0.5, p.z, 5, { c: ['#ffe35a'], s: 0.09, g: 12, shape: DROP, life: 0.7 });
  }
  _light(i) {
    const d = this.world.dynamos[i], D = DISTRICTS[i], n = this.litCount + 1; this.save.lit[i] = true; this.save.last = i; this.dist[i] = 0; this.wave[i] = 1; this.charge[i] = 1; this.audio.play('lit'); this.audio.layers = n; this.slow = 0.25; this.slowT = 0.9; this.kick(1); this.player.butter = 1; this.player.vel.y = 9; this._heal(); this.player.dizzy = 2.2; this.earn(25);
    this.sky.goal = [0, 0.24, 0.45, 0.66, 0.84, 1][n]; this.fireworks = 5; this.fwAt = d.pos.clone(); for (const f of this.folk) if (Math.hypot(f.pos.x - d.pos.x, f.pos.z - d.pos.z) < D.reach) this.after(0.5 + f.pos.distanceTo(d.pos) * 0.045, () => { f.happy = 11; f.hop = 1; });
    this.fx.burst(70, d.pos.x, d.pos.y + 1.5, d.pos.z, 13, { c: GOLD, s: 0.2, s1: 0.03, life: 1.1, shape: STAR, add: 1, d: 1.6, g: 3 }); this.after(0.35, () => this.ui.banner(`${D.name} is back on`, ['', 'One down. The band has noticed.', 'The kettle sends its regards.', 'You can see your own paws from here.', 'Four! The gulls are worried.', 'That is every last lamp.'][n], 3.6)); this.store();
    if (n === 1) this.after(5.5, () => this.ui.tip('gull')); if (n === 2) this.after(6, () => this.ui.tip('wall')); if (n === 5) this.after(5, () => this._wake());
  }
  _wake() { // show them where to go
    this.state.finaleOpen = true; const t = this.world.toasterGroup, f = new THREE.Vector3(1, 0, 0); void t; this.runCinematic([
      { t: 3.6, from: [46, SUMMIT + 7, 13], to: [31, SUMMIT + 8, 6], look: [0, SUMMIT + 6, 0], start: () => { this.ui.letterbox(true); this.after(1.1, () => { this.eyesGoal = 1; this.audio.play('lever'); this.kick(0.6); }); this.after(1.5, () => this.ui.subtitle('The Great Toaster has opened its eyes.')); } },
      { t: 2.8, from: [16, SUMMIT + 21, 14], to: [9, SUMMIT + 19, 11], look: [0, SUMMIT + 10.5, 0], start: () => this.ui.subtitle('It would like some toast.') },
    ], () => { this.ui.letterbox(false); this.ui.subtitle(null); this.ui.banner('Climb to the summit', 'Hover over the slots. Hold on.', 3.4); }); void f;
  }
  _startFinale() { this.finale = { t: 0, g: 2.6, n: 0 }; this.audio.finale = true; this.ui.banner('Make breakfast', 'Stay over the slots. Meow at the gulls.', 2.8); }
  _tickFinale(dt) {
    const w = this.world; w.toastEyes.value = damp(w.toastEyes.value, this.eyesGoal ?? w.toastEyes.value, 3, dt); w.heat.value = damp(w.heat.value, this.save.done ? 0.1 : this.finale ? 0.35 + this.charge[5] * 0.75 : 0, 2.5, dt);
    const F = this.finale; if (!F || this.cine) return; F.t += dt; const P = this.player; if ((F.g -= dt) < 0) { F.g = Math.max(1.7, 3.4 - this.charge[5] * 1.7); if (P.zone) this._attack(); }
    if (Math.random() < dt * 26) this.fx.add({ x: rnd(-1.6, 1.6), y: SUMMIT + 11.2, z: rnd(-5, 5), vy: rnd(3, 7), s: 0.3, s1: 1.2, life: 1.4, c: '#ffb878', a: 0.22, add: 0.5 });
    if (P.pos.y < SUMMIT + 5 && F.t > 4 && !P.zone) F.away = (F.away || 0) + dt; else F.away = 0; if (F.away > 14) { this.finale = null; this.audio.finale = false; }
  }
  /** Ding. */
  _breakfast() {
    const P = this.player, c = P.cat, slot = new THREE.Vector3(0, SUMMIT + 9.6, 0); this.finale = null; this.save.lit[5] = true; this.save.done = true; this.gulls.forEach((g) => { if (g.s === 'attack') { g.s = 'flee'; g.t = 0; } }); P.locked = true; P.free = true; this.store(); const st = { v: 0, y: slot.y }; this.end = st;
    const ring = this.folk.filter((f) => !f.def.shop), spin = (dt, k) => { P.roll += dt * k; P.revs += dt * k / TAU; };
    const hold = (y, dt, o = {}) => { P.pos.set(o.x || 0, y, o.z || 0); P.vel.set(0, 0, 0); P.yaw = dampAngle(P.yaw, o.yaw ?? Math.PI / 2, 5, dt); P.upside = 0; c.group.position.copy(P.pos); c.group.rotation.y = P.yaw; c.eyeGoal.pupil = 1; c.eyeGoal.dizzy = o.dizzy || 0; c.update(dt, { mode: o.mode || 'idle', pose: o.pose || 'sit', roll: o.roll ? P.roll : 0, vy: o.vy || 0, beat: this.audio.beatPos }); };
    this.runCinematic([
      { t: 1.9, from: [9.5, SUMMIT + 14, 4.4], to: [6.6, SUMMIT + 12.7, 2.6], look: [0.9, SUMMIT + 11.2, 0], start: () => { this.ui.letterbox(true); this.ui.meter(null); this.audio.play('lever'); this.kick(0.8); this.audio.finale = false; this.audio.layers = 0; }, tick: (dt, k) => { st.y = lerp(SUMMIT + 11.9, slot.y + 0.55, smooth(0, 0.35, k)); hold(st.y, dt, { x: 1.35 }); this.leverY = lerp(8.4, 3.6, smooth(0.0, 0.2, k)); } },
      { t: 2.3, from: [22, SUMMIT + 5.5, -4], to: [19, SUMMIT + 6, -2.5], look: [0, SUMMIT + 7, 0], start: () => this.ui.subtitle('...'), tick: (dt) => hold(st.y, dt, { x: 1.35 }) },
      { t: 1.5, from: [6.4, SUMMIT + 11.7, 0.9], to: [5.2, SUMMIT + 11.5, 0.6], look: [1.35, SUMMIT + 11.0, 0], start: () => { this.ui.subtitle(null); this.after(0.75, () => { this.audio.play('ding'); this.ui.subtitle('Ding.'); }); }, tick: (dt, k) => { hold(st.y, dt, { x: 1.35 }); c.look.tp = k > 0.5 ? -0.2 : 0; } },
      { t: 3.4, rel: true, from: [9, -4.5, 5], to: [8, -7, 4.5], look: [0, 0.6, 0], start: () => { this.ui.subtitle(null); this.leverY = 8.4; this.audio.play('pop'); this.audio.meow(1.05, 'yowl', 0.7); this.kick(1.6); this.wave[5] = 1.4; this.dist[5] = 0; this.audio.layers = 5; this.fireworks = 9; this.fwAt = new THREE.Vector3(0, SUMMIT + 6, 0); this.party = 75; this.fx.burst(90, 0, SUMMIT + 11, 0, 20, { up0: 0.2, c: [...GOLD, '#c98a4b'], s: 0.24, life: 1.7, g: 10, d: 0.8, shape: DROP }); ring.forEach((f, i) => { const a = i / ring.length * TAU; f.pos.set(Math.cos(a) * 15.6, SUMMIT, Math.sin(a) * 15.6); f.yaw = f.homeYaw = Math.PI / 2 - a; }); }, tick: (dt, k) => { st.y += lerp(52, 17, smooth(0, 1, k)) * dt; spin(dt, 24); hold(st.y, dt, { mode: 'hover', roll: 1 }); this._trail(P.pos, 3); } },
      { t: 6.2, rel: true, from: [5.4, 0.5, 3.4], to: [4.2, 0.9, 4.6], look: [0, 0.45, 0], start: () => { this.moonShot = true; this.after(0.8, () => this.ui.subtitle('Cats land on their feet.')); this.after(2.6, () => this.ui.subtitle('Toast lands butter side down.')); this.after(4.5, () => this.ui.subtitle('You are not landing.')); }, tick: (dt) => { st.y += 3.2 * dt; spin(dt, 4.4); hold(st.y, dt, { mode: 'hover', roll: 1, dizzy: 0 }); } },
      { t: 3.4, from: [30, SUMMIT + 26, 22], to: [44, SUMMIT + 30, 34], look: [0, SUMMIT + 5, 0], start: () => { this.ui.flash(); this.moonShot = false; this.sky.goal = 2; this.sky.set(1.7); this.ui.subtitle('And that is how Upper Crust got breakfast.'); }, tick: (dt, k) => { st.y = lerp(SUMMIT + 90, SUMMIT + 60, k); hold(st.y, dt, { mode: 'hover' }); } },
      { t: 3.6, from: [21, SUMMIT + 4, 8], to: [23.5, SUMMIT + 3.2, 5], look: [11, SUMMIT + 2, 0], start: () => { this.ui.subtitle(null); st.y = SUMMIT + 17; st.v = 0; this.landed = false; }, tick: (dt) => { if (!this.landed) { st.v += 26 * dt; st.y -= st.v * dt; if (st.y < SUMMIT + 0.36) { st.y = SUMMIT + 0.36; this.landed = true; this.audio.play('land', { hit: 20 }); c.thump(8); this.kick(0.5); this.fx.burst(20, 13, st.y, 0, 5, { up0: 0, c: '#fff1d8', s: 0.3, life: 0.7, d: 3 }); this.after(0.7, () => this.audio.meow(1, 'trill', 0.5)); } } hold(st.y, dt, { x: 13, mode: this.landed ? 'idle' : 'air', pose: 'sit', vy: this.landed ? 0 : -8 }); this.landed && (c.eyeGoal.smile = 1); } },
    ], () => { this.ui.letterbox(false); P.locked = false; P.free = false; P.place(new THREE.Vector3(13, SUMMIT + 0.4, 0), Math.PI / 2); this.state.lit = this.save.lit; this.store(); this.ui.ending(this.save, { crumbs: this.crumbs.length, folk: TOWNSFOLK.length }); });
  }
  _trail(p, n) { for (let i = 0; i < n; i++) this.fx.add({ x: p.x + rnd(-0.4, 0.4), y: p.y + rnd(-0.6, 0.4), z: p.z + rnd(-0.4, 0.4), vy: -4, s: 0.32, s1: 0.04, life: 0.9, c: pick(GOLD), add: 1, shape: STAR }); }

  // --- cutscenes ----------------------------------------------------------------------------
  runCinematic(shots, done) { this.cine = { shots, i: 0, t: 0, done }; this.player.locked = true; this.player.cat.group.visible = true; this.ui.prompt(null); this.ui.warn(null); this.ui.say(null); this.talk = null; shots[0].start?.(); }
  _tickCine(dt) {
    const C = this.cine; if (!C) return; const s = C.shots[C.i]; C.t += dt; const k = clamp(C.t / s.t), e = k * k * (3 - 2 * k); s.tick?.(dt, k); const o = s.rel ? this.player.pos : { x: 0, y: 0, z: 0 }, cam = this.camera, sh = this.cam.shake * this.cam.shake * 0.25; this.cam.shake = Math.max(0, this.cam.shake - dt * 1.6); const T = this.time * 40;
    cam.position.set(o.x + lerp(s.from[0], s.to[0], e) + Math.sin(T) * sh, o.y + lerp(s.from[1], s.to[1], e) + Math.sin(T * 1.3) * sh, o.z + lerp(s.from[2], s.to[2], e)); cam.lookAt(o.x + s.look[0], o.y + s.look[1], o.z + s.look[2]); if (cam.fov !== (s.fov || 46)) { cam.fov = s.fov || 46; cam.updateProjectionMatrix(); }
    if (C.t >= s.t) { C.i++; C.t = 0; if (C.i >= C.shots.length) { this.cine = null; if (!this.player.free) this.player.locked = false; this.cam.snap(this.player); C.done?.(); } else C.shots[C.i].start?.(); }
  }
  kick(v) { this.cam.shake = Math.min(1.8, Math.max(this.cam.shake, v)); }

  // --- things the player does, made visible ------------------------------------------------------
  on(type, d = {}) {
    const P = this.player, p = P.pos, fx = this.fx; this.audio.play(type, d);
    const dust = (n, sp, c = '#e9d3ae') => fx.burst(n, p.x, p.y + 0.1, p.z, sp, { up0: 0, up1: 0.5, c, s: 0.13, s1: 0.4, life: 0.5, d: 4, a: 0.55 }), ground = d.tag === TAG.grass ? '#c9c98a' : '#e9d3ae';
    if (type === 'step' && d.speed > 6) dust(d.speed > 10.5 ? 2 : 1, 1.4, ground); if (type === 'jump') dust(6, 2.4); if (type === 'land') dust(Math.min(14, d.hit * 0.7), 3.4, ground); if (type === 'kick') dust(9, 4);
    if (type === 'splat') { this.save.stats.splats++; this.kick(0.75); fx.burst(26, p.x, p.y + 0.15, p.z, 7, { up0: 0.05, up1: 0.8, c: ['#ffe35a', '#ffd23f', '#fff1a0'], s: 0.13, g: 17, life: 0.75, shape: DROP }); fx.add({ x: p.x, y: p.y + 0.3, z: p.z, s: 0.3, s1: 2.4, life: 0.3, shape: RING, c: '#ffe88a', add: 0.5 }); dust(10, 5); for (const f of this.folk) if (f.pos.distanceTo(p) < 6) f.hop = 1; }
    if (type === 'boing') { this.kick(0.3); fx.burst(12, p.x, p.y, p.z, 5, { up0: 0, c: d.tag === TAG.hay ? ['#e6bd55', '#c08f32'] : ['#ffffff', '#ffd23f'], s: 0.12, g: 9, life: 0.7, shape: d.tag === TAG.hay ? FEATHER : DROP }); }
    if (type === 'water') { fx.burst(34, d.x, d.y + 0.1, d.z, 8, { up0: 0.2, c: ['#bfeaf0', '#7cc7d6', '#ffffff'], s: 0.13, g: 17, life: 0.9, shape: DROP }); P.cat.meow(0.9); this.ui.note(pick(['No', 'Absolutely not', 'Wet', 'We agreed never again'])); }
    if (type === 'cream') { this.save.stats.falls++; P.cat.group.visible = true; fx.burst(46, d.x, -6.5, d.z, 9, { up0: 0.1, c: ['#ffffff', '#fff1e4'], s: 0.55, s1: 1, g: 11, life: 1.2, d: 0.8 }); this.ui.note(pick(['Whipped', 'Soft landing', 'The clouds are cream. You checked.', 'Delicious, though'])); }
    if (type === 'respawn') { this.cream.visible = true; this.cam.idle = 9; }
    if (type === 'hoverStart' && d.swoop) { fx.burst(16, p.x, p.y + 0.4, p.z, 5, { c: ['#ffffff', '#ffe9a8'], s: 0.1, s1: 0.4, life: 0.4, d: 3, a: 0.5 }); this.kick(0.25); this.didSwoop = true; }
    if (type === 'slideStart') this.didSlide = true; if (type === 'idle' && (d === 'loaf' || d === 'sleep')) this.purring = 1;
  }
  _tickFx(dt) {
    const P = this.player, p = P.pos, fx = this.fx, U0 = fx.swU, hov = P.mode === 'hover' ? 1 : 0; U0.uK.value = damp(U0.uK.value, hov * clamp(P.rpm / 200) * 0.75, 10, dt); U0.uC.value = this.charging; fx.swirl.visible = U0.uK.value > 0.01; if (fx.swirl.visible) { fx.swirl.position.set(p.x, p.y + 0.45, p.z); fx.swirl.rotation.set(0, P.yaw, 0); const s = 1 + this.charging * 0.35; fx.swirl.scale.set(s, s, 1 + this.charging * 0.15); }
    this.acc = (this.acc || 0) + dt; while (this.acc > 0.033) { this.acc -= 0.033;
      if (hov) { const a = P.roll, sx = Math.cos(P.yaw), sz = -Math.sin(P.yaw), r = 0.35, v = 3.4; if (Math.random() < 0.55) fx.add({ x: p.x + sx * Math.sin(-a) * r, y: p.y + 0.45 + Math.cos(a) * r, z: p.z + sz * Math.sin(-a) * r, vx: sx * Math.sin(-a) * v, vy: Math.cos(a) * v, vz: sz * Math.sin(-a) * v, s: 0.07, life: 0.7, g: 13, shape: DROP, c: '#ffdf52' }); }
      if (P.mode === 'slide' && P.grounded) { fx.smear({ x: p.x + P.normal.x * 0.02, y: p.y, z: p.z }, Math.atan2(P.vel.x, P.vel.z)); if (Math.random() < 0.6) fx.burst(1, p.x, p.y + 0.12, p.z, 3.4, { up0: 0.2, c: '#ffe35a', s: 0.075, g: 14, shape: DROP, life: 0.5 }); } else fx.smear(null);
      if (P.mode === 'dive') fx.add({ x: p.x + rnd(-0.4, 0.4), y: p.y + 1.2, z: p.z + rnd(-0.4, 0.4), vy: 2, s: 0.035, s1: 0.02, life: 0.35, c: '#fff6dd', a: 0.7, add: 0.4 });
      if (P.grounded && P.speed > 11 && P.mode === 'ground') fx.add({ x: p.x + rnd(-0.2, 0.2), y: p.y + 0.12, z: p.z + rnd(-0.2, 0.2), vy: 0.8, s: 0.12, s1: 0.42, life: 0.45, c: '#efdcb8', a: 0.4 });
      for (const u of this.world.updrafts) { const d = Math.hypot(u.x - this.camera.position.x, u.z - this.camera.position.z); if (d > 70 || Math.random() > (d < 30 ? 0.32 : 0.13)) continue; const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * u.r * 0.6; fx.add({ x: u.x + Math.cos(a) * r, y: u.y0 + 0.6, z: u.z + Math.sin(a) * r, vx: Math.cos(a) * 0.2, vy: (u.y1 - u.y0) / 2.6, vz: Math.sin(a) * 0.2, s: 0.3, s1: 1.25, life: 2.5, c: '#fff4e2', a: 0.2 }); }
      if (this.world.fountain && this.camera.position.distanceTo(this.world.fountain) < 40) { const f = this.world.fountain, a = Math.random() * TAU; fx.add({ x: f.x, y: f.y + 0.1, z: f.z, vx: Math.cos(a) * 1.5, vy: 3.6, vz: Math.sin(a) * 1.5, s: 0.07, g: 9, life: 0.95, shape: DROP, c: '#bfeaf0' }); }
      if (P.idlePose === 'sleep' && Math.random() < 0.035) fx.add({ x: p.x + Math.sin(P.yaw) * 0.5, y: p.y + 0.6, z: p.z + Math.cos(P.yaw) * 0.5, vy: 0.5, vx: 0.15, s: 0.05, s1: 0.16, life: 2, shape: HEART, c: '#ffd0c0', rot: 0 });
    }
    if (this.fireworks > 0) { this.fireworks -= dt; if (Math.random() < dt * 3.6) { const f = this.fwAt, x = f.x + rnd(-13, 13), y = f.y + rnd(7, 17), z = f.z + rnd(-13, 13), c = pick([['#ffd75e', '#fff3c0'], ['#ff7a8a', '#ffd0c0'], ['#8fe0d0', '#eafff8'], ['#c9a0ff', '#f4e4ff']]); fx.burst(36, x, y, z, 9, { up0: -1, c, s: 0.26, s1: 0.03, life: 1.3, shape: STAR, add: 1, d: 1.5, g: 3 }); this.audio.hiss(0.5, { f: 900, to: 200, v: 0.09, type: 'lowpass' }); this.audio.hiss(0.6, { f: 5200, v: 0.03, delay: 0.12, q: 2 }); } }
    if (!this.cream) { this.cream = new THREE.Group(); const m = patch(new THREE.MeshLambertMaterial({ color: '#fffaf0' }), { rim: 0.4, key: 'ice' }); for (const [y, r] of [[0, 0.115], [0.055, 0.085], [0.105, 0.05], [0.14, 0.022]]) { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), m); q.position.y = y; q.scale.y = 0.7; this.cream.add(q); } this.cream.visible = false; P.cat.bones.head.add(this.cream); }
    this.cream.position.set(0, this.save.hat === 'none' ? 0.17 : 0.34, 0); this.cream.visible = P.cream > 0; const cs = clamp(P.cream / 2); this.cream.scale.setScalar(Math.max(0.01, cs * 1.25));
  }

  /** What the big arrow points at. */
  objective() {
    if (this.cine || this.save.done) return null; if (this.litCount === 5) return { i: 5, p: this.world.dynamos[5].pos, name: 'The Great Toaster' };
    for (let i = 0; i < 5; i++) if (!this.save.lit[i]) { const n = this.nearDyn; if (n >= 0 && n < 5 && !this.save.lit[n] && Math.hypot(this.player.pos.x - this.world.dynamos[n].pos.x, this.player.pos.z - this.world.dynamos[n].pos.z) < 24) i = n; return { i, p: this.world.dynamos[i].pos, name: DISTRICTS[i].name }; }
    return null;
  }

  buy(item) {
    const s = this.save; if (item.kind === 'up') { const l = s.up[item.id], c = item.cost[l]; if (l >= item.max) return 'max'; if (s.crumbs < c) return 'poor'; s.crumbs -= c; s.up[item.id]++; } else { const k = item.kind; if (!s.own.includes(item.id)) { if (s.crumbs < item.cost[0]) return 'poor'; s.crumbs -= item.cost[0]; s.own.push(item.id); s[k] = item.id; } else s[k] = s[k] === item.id ? (k === 'hat' ? 'none' : 'toast') : item.id; if (k === 'hat') this.player.cat.setHat(s.hat); else this.player.cat.setBread(s.bread, 0); }
    this.player.cat.thump(3); this.ui.crumbs(s.crumbs, 0); this.store(); return 'ok';
  }
  setCoat(c) { this.save.coat = c; this.player.cat.setCoat(c); this.store(); }

  tickScenery(dt) { tickWorld(this.world, dt, this.time, this.state); this._tickButter(0); }

  update(dt, inp) {
    this.frame = (this.frame || 0) + 1; this.time += dt; this.party = Math.max(0, this.party - dt); for (const t of this.timers) t.t -= dt; const due = this.timers.filter((t) => t.t <= 0); if (due.length) { this.timers = this.timers.filter((t) => t.t > 0); for (const t of due) t.fn(); }
    this.slowT -= dt; const ts = this.slowT > 0 ? this.slow : 1, d = dt * ts; this.meowCd -= dt;
    const P = this.player; P.beat = this.audio.beatPos;
    if (inp.meow && !this.cine) this.meow(); if (inp.use) this.interact();
    this._tickDynamos(d); if (!P.free) P.update(d, inp, this.cam.yaw); if (this.cine) this._tickCine(d); this._tickCrumbs(d); this._tickButter(d); this._tickFolk(d); this._tickGulls(d); if (!this.cine) this._tickRuns(d); this._tickFinale(d); this._tickFx(d); this.fx.update(d);
    if (this.leverY !== undefined) this.world.lever.position.y = damp(this.world.lever.position.y, this.leverY, 16, dt);
    tickWorld(this.world, d, this.time, this.state); U.uTime.value += d; U.uPlayer.value.copy(P.pos); if (!this.cine) this.save.stats.time += dt; this.save.stats.revs = Math.max(this.save.stats.revs, 0) + (P.revs - (this.lastRevs ?? P.revs)); this.lastRevs = P.revs;
    this.saveT = (this.saveT || 0) + dt; if (this.saveT > 6) { this.saveT = 0; this.store(); }
    this.audio.tick(dt, { speed: P.speed, hover: P.mode === 'hover', rpm: P.rpm, charge: this.charging, slide: P.mode === 'slide' && P.grounded, draft: P.draft || 0, dive: P.mode === 'dive', purr: P.idlePose === 'loaf' || P.idlePose === 'sleep' ? 0.5 : this.talk ? 0.18 : 0, night: smooth(0.5, 1, this.sky.t) * (this.sky.t < 1.3 ? 1 : 0), high: clamp((P.pos.y - 5) / 40), paused: false });
  }
}
