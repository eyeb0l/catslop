// Accumulates coloured geometry (and its collision) into a few big meshes.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng } from './util.js';
import { TAG } from './collide.js';

const cc = new Map();
export const hex = (h) => { if (!cc.has(h)) cc.set(h, new THREE.Color(h)); return cc.get(h); };
const v = new THREE.Vector3(), nrm = new THREE.Vector3(), tmpC = new THREE.Color(), local = new THREE.Matrix4(), full = new THREE.Matrix4(), nm = new THREE.Matrix3(), eul = new THREE.Euler(), quat = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();

const geoCache = new Map();
const cached = (key, make) => { if (!geoCache.has(key)) { const g = make(); geoCache.set(key, g.index ? g.toNonIndexed() : g); } return geoCache.get(key); };

/** Boxy dome: a loaf when e is small, a muffin when e is near 1. */
function puffGeo(e, full) {
  const g = new THREE.SphereGeometry(1, 18, full ? 12 : 7, 0, Math.PI * 2, 0, full ? Math.PI : Math.PI / 2), p = g.attributes.position;
  const f = (x) => Math.sign(x) * Math.pow(Math.abs(x), e);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, f(p.getX(i)), y < 1e-6 && !full ? 0 : f(y), f(p.getZ(i))); }
  g.computeVertexNormals();
  return g;
}

export class Builder {
  constructor(collider, seed = 1) { this.col = collider; this.R = rng(seed); this.chunks = new Map(); this.m = new THREE.Matrix4(); this.lamps = []; this.shade = []; this.chunk('main'); }
  chunk(name) { if (!this.chunks.has(name)) this.chunks.set(name, { p: [], n: [], c: [], g: [] }); this.cur = this.chunks.get(name); return this; }
  at(m) { this.m.copy(m); return this; }

  /** o: {x,y,z,rx,ry,rz,sx,sy,sz, glow, solid (TAG), smooth, ao, vary} ; colour: hex string or fn(localPos, normal, outColor) */
  add(geo, colour, o = {}) {
    const P = geo.attributes.position, N = geo.attributes.normal, cur = this.cur;
    local.compose(pos.set(o.x || 0, o.y || 0, o.z || 0), quat.setFromEuler(eul.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), scl.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
    full.multiplyMatrices(this.m, local); nm.getNormalMatrix(full);
    const fn = typeof colour === 'function', base = fn ? null : hex(colour), jit = 1 + (this.R() - 0.5) * (o.vary ?? 0.07), start = cur.p.length;
    const ao = o.ao ?? 1.4;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); nrm.fromBufferAttribute(N, i);
      if (fn) colour(v, nrm, tmpC); else tmpC.copy(base);
      const ly = v.applyMatrix4(local).y;
      tmpC.multiplyScalar(jit * (ao ? lerp(0.7, 1, smooth(-0.2, ao, ly)) : 1));
      v.applyMatrix4(this.m); nrm.applyMatrix3(nm).normalize();
      cur.p.push(v.x, v.y, v.z); cur.n.push(nrm.x, nrm.y, nrm.z); cur.c.push(tmpC.r, tmpC.g, tmpC.b); cur.g.push(o.glow || 0);
    }
    if (o.solid !== undefined) this.solidFrom(cur.p, start, o.solid);
    return this;
  }
  solidFrom(p, start, tag) { for (let i = start; i < p.length; i += 9) this.col.add(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5], p[i + 6], p[i + 7], p[i + 8], tag); }
  /** Collision without anything to see. */
  ghost(geo, o = {}) { const keep = this.cur, tmp = { p: [], n: [], c: [], g: [] }; this.cur = tmp; this.add(geo, '#fff', { ...o, solid: o.solid ?? TAG.stone }); this.cur = keep; }

  /** y is the bottom of the box. taper scales the top. */
  box(x, y, z, w, h, d, colour, o = {}) {
    const t = o.taper ?? 1;
    const g = cached(`box${t}`, () => { const b = new THREE.BoxGeometry(1, 1, 1); b.translate(0, 0.5, 0); const p = b.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5) p.setXYZ(i, p.getX(i) * t, p.getY(i), p.getZ(i) * t); b.computeVertexNormals(); return b; });
    return this.add(g, colour, { ...o, x, y, z, sx: w, sy: h, sz: d });
  }
  cyl(x, y, z, r0, r1, h, colour, o = {}) {
    const k = r1 / r0, n = o.n || 16;
    const g = cached(`cyl${k.toFixed(3)}|${n}|${o.open ? 1 : 0}`, () => { const b = new THREE.CylinderGeometry(k, 1, 1, n, 1, !!o.open); b.translate(0, 0.5, 0); return b; });
    return this.add(g, colour, { ...o, x, y, z, sx: r0, sy: h, sz: o.rz2 || r0 });
  }
  ball(x, y, z, r, colour, o = {}) {
    const g = cached(`ball${o.n || 12}`, () => new THREE.SphereGeometry(1, o.n || 12, Math.ceil((o.n || 12) * 0.7)));
    return this.add(g, colour, { sx: r, sy: r, sz: r, ...o, x, y, z });
  }
  puff(x, y, z, w, h, d, colour, o = {}) {
    const e = o.e ?? 0.5;
    return this.add(cached(`puff${e}|${o.full ? 1 : 0}`, () => puffGeo(e, o.full)), colour, { ...o, x, y, z, sx: w / 2, sy: o.full ? h / 2 : h, sz: d / 2 });
  }
  torus(x, y, z, R, r, colour, o = {}) {
    const g = cached(`tor${(r / R).toFixed(3)}|${o.arc || 0}`, () => new THREE.TorusGeometry(1, r / R, 7, 22, o.arc || Math.PI * 2));
    return this.add(g, colour, { ...o, x, y, z, sx: R, sy: R, sz: R });
  }
  prism(x, y, z, w, h, d, colour, o = {}) { // ridge runs along x
    const g = cached('prism', () => {
      const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
      const b = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); b.translate(0, 0, -0.5); b.rotateY(Math.PI / 2); return b;
    });
    return this.add(g, colour, { ...o, x, y, z, sx: w, sy: h, sz: d });
  }
  /** World-space point of a local one. */
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
  lamp(x, y, z, r = 9, i = 1, halo = 1) { const p = this.world(x, y, z); this.lamps.push({ x: p.x, y: p.y, z: p.z, r, i, halo }); }
  footprint(w, d, o = {}) { this.shade.push({ m: this.m.clone(), w, d, soft: o.soft ?? 1.1, a: o.a ?? 0.55, x: o.x || 0, z: o.z || 0 }); }

  meshes(material) {
    const out = [];
    for (const [name, c] of this.chunks) {
      if (!c.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c.c, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(c.g, 1));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, material); m.name = name; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; out.push(m);
    }
    this.chunks.clear();
    return out;
  }
}

// ---------------------------------------------------------------------------
// The kit of parts
const WOOD = '#8a5a34', WOOD2 = '#6d4427', CREAM = '#fbeed3', GLASS = '#5d7894';
const crustTop = (hi, lo) => (p, n, c) => c.copy(hex(lo)).lerp(hex(hi), smooth(0.0, 0.75, p.y)).lerp(hex('#8c4a20'), 0.18 * smooth(0.5, 0, p.y));

export function windowAt(b, x, y, z, ry, w = 0.9, h = 1.1, o = {}) {
  const s = Math.sin(ry), c = Math.cos(ry), g = b.R() < 0.86 ? b.R.range(0.65, 1.1) : 0.12;
  const off = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  let [px, pz] = off(0, 0.03); b.box(px, y - 0.08, pz, w + 0.22, h + 0.16, 0.12, o.frame || CREAM, { ry, ao: 0 });
  [px, pz] = off(0, 0.075); b.box(px, y, pz, w, h, 0.08, GLASS, { ry, glow: g, ao: 0 });
  [px, pz] = off(0, 0.115); b.box(px, y, pz, 0.07, h, 0.05, o.frame || CREAM, { ry, ao: 0 }); b.box(px, y + h * 0.52, pz, w, 0.07, 0.05, o.frame || CREAM, { ry, ao: 0 });
  if (o.shutter) for (const q of [-1, 1]) { [px, pz] = off(q * (w * 0.5 + 0.3), 0.06); b.box(px, y - 0.02, pz, 0.36, h + 0.04, 0.08, o.shutter, { ry, ao: 0 }); }
  if (o.flowers) {
    [px, pz] = off(0, 0.25); b.box(px, y - 0.32, pz, w + 0.2, 0.24, 0.32, WOOD, { ry, ao: 0 });
    for (let i = 0; i < 6; i++) { [px, pz] = off((i / 5 - 0.5) * w, 0.25 + b.R.range(-0.08, 0.08)); b.ball(px, y - 0.03 + b.R.range(-0.05, 0.05), pz, 0.12, i % 3 ? b.R.pick(['#e8596a', '#ffd35a', '#fff3e0', '#b678c9']) : '#6f9a48', { n: 6, ao: 0 }); }
  }
}
export function doorAt(b, z, colour, x = 0) {
  b.box(x, 0, z + 0.02, 1.35, 1.75, 0.14, CREAM, { ao: 0.5 }); b.cyl(x, 1.75, z - 0.052, 0.675, 0.675, 0.14, CREAM, { rx: Math.PI / 2, y: 0, ao: 0, n: 20 });
  b.box(x, 0, z + 0.07, 1.05, 1.75, 0.14, colour, { ao: 0.5 }); b.cyl(x, 1.75, z - 0.002, 0.525, 0.525, 0.14, colour, { rx: Math.PI / 2, ao: 0, n: 20 });
  b.ball(x, 1.72, z + 0.24, 0.2, GLASS, { sz: 0.05, glow: 0.9, ao: 0 });
  b.box(x, 0.1, z + 0.15, 0.56, 0.6, 0.05, WOOD2, { ao: 0 }); // the important door
  b.ball(x + 0.38, 0.95, z + 0.25, 0.06, '#ffd45a', { ao: 0, n: 8 });
  b.box(x, -0.05, z + 0.55, 1.6, 0.14, 0.9, '#cdb293', { ao: 0, solid: TAG.stone });
}
export function lantern(b, x, y, z, r = 8, i = 0.9) { b.cyl(x, y - 0.2, z, 0.11, 0.15, 0.34, '#ffe2a0', { glow: 1.5, ao: 0, n: 8 }); b.cyl(x, y + 0.14, z, 0.2, 0.05, 0.14, '#4a3a3a', { ao: 0, n: 8 }); b.box(x, y - 0.26, z, 0.26, 0.06, 0.26, '#4a3a3a', { ao: 0 }); b.lamp(x, y, z, r, i); }

const WALLS = ['#f7e3c0', '#f3cfa6', '#f6d5c4', '#e6e0b8', '#d9e3dc', '#f2dfd0', '#efc68e'];
const DOORS = ['#c8364a', '#3f7f86', '#e08a2c', '#5f6db0', '#5d8f4e', '#a4557c'];
/** A house you could eat. style: 'loaf' | 'gable' | 'muffin' */
export function house(b, o = {}) {
  const R = b.R, w = o.w || R.range(4.6, 6), d = o.d || R.range(4, 4.8), h = o.h || R.range(3, 5.4), style = o.style || R.pick(['loaf', 'loaf', 'gable', 'gable', 'muffin']);
  const wall = o.wall || R.pick(WALLS), door = R.pick(DOORS), shut = R() < 0.6 ? R.pick(DOORS) : null;
  b.footprint(w, d);
  if (style === 'muffin') {
    const r = Math.min(w, d) * 0.5;
    b.cyl(0, -1, 0, r * 0.94, r * 1.06, h + 1, (p, n, c) => { c.copy(hex('#e9b7a6')).lerp(hex('#f6d9c2'), Math.floor((Math.atan2(p.z, p.x) + 9) * 5) % 2); }, { solid: TAG.stone, n: 24, ao: 1.8 });
    const icing = R.pick(['#e8798a', '#c98147', '#f3d08a', '#9a6ab0']);
    b.puff(0, h - 0.25, 0, r * 2.75, r * 1.15, r * 2.75, crustTop(icing, '#d99a5a'), { e: 0.85, solid: TAG.roof, ao: 0 });
    b.cyl(0, h - 0.32, 0, r * 1.36, r * 1.36, 0.1, '#b9753a', { n: 20, ao: 0 });
    b.ball(0, h + r * 1.15 - 0.2, 0, 0.42, '#c8263c', { ao: 0 }); b.cyl(0, h + r * 1.15 + 0.1, 0, 0.03, 0.03, 0.4, '#5d7a35', { n: 5, rz: 0.3, ao: 0 });
    for (let i = 0; i < 14; i++) { const a = R() * 6.28, q = R.range(0.35, 0.9); b.ball(Math.cos(a) * r * 1.33 * q, h - 0.25 + r * 1.15 * Math.pow(1 - Math.pow(q, 2.3), 0.44), Math.sin(a) * r * 1.33 * q, 0.13, R.pick(['#4d5a9a', '#fff3df', '#ffd35a']), { n: 6, ao: 0 }); }
    doorAt(b, r * 0.96, door);
    for (const a of [0.95, -0.95, 1.9, -1.9, 3.14]) windowAt(b, Math.sin(a) * r * 1.0, h * 0.42, Math.cos(a) * r * 1.0, a, 0.75, 0.95);
    lantern(b, 1.05, 2.0, r * 1.02 + 0.1);
    return { w: r * 2, d: r * 2, top: h + r };
  }
  // walls lean outward a touch as they rise
  b.box(0, -1, 0, w * 0.95, 1.25, d * 0.95, '#a98b74', { solid: TAG.stone, ao: 0 });
  b.box(0, 0, 0, w * 0.94, h, d * 0.94, wall, { taper: 1.07, solid: TAG.stone, ao: 2.2 });
  const T = (y) => 0.94 * (1 + 0.07 * (y / h));
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * w * 0.485, 0, z * d * 0.485, 0.26, h, 0.26, WOOD, { ao: 1.5, rz: -x * 0.035 * w / h * 0.5, rx: z * 0.035 * d / h * 0.5 });
  const two = h > 4;
  if (two) { const y = h * 0.52; b.box(0, y, 0, w * T(y) + 0.14, 0.2, d * T(y) + 0.14, WOOD, { ao: 0 }); }
  b.box(0, h - 0.24, 0, w * 1.02, 0.24, d * 1.02, WOOD, { ao: 0 });
  // openings
  const dx = R() < 0.5 ? -w * 0.2 : w * 0.2, zf = d * 0.47 + 0.04; doorAt(b, zf, door, dx);
  const op = { shutter: shut, flowers: R() < 0.65 };
  windowAt(b, -dx * 1.15, 0.95, zf + 0.03, 0, 1, 1.05, op);
  if (two) { const y = h * 0.52 + 0.55, z = d * T(y) / 2; for (const x of [-w * 0.24, w * 0.24]) windowAt(b, x, y, z, 0, 0.85, Math.min(1, h - y - 0.4), { ...op, flowers: false }); }
  for (const q of [-1, 1]) { const y = two ? h * 0.52 + 0.5 : 1; windowAt(b, q * w * T(y) / 2, y, 0, q * Math.PI / 2, 0.9, 1, { shutter: shut }); }
  windowAt(b, 0, 1.1, -d * T(1.1) / 2, Math.PI, 0.9, 1);
  lantern(b, dx + (dx > 0 ? -1 : 1), 2.15, zf + 0.3);
  let top;
  if (style === 'loaf') {
    const rh = Math.min(2.6, w * 0.38), rw = w * 1.16, rd = d * 1.22;
    b.puff(0, h - 0.12, 0, rw, rh, rd, crustTop('#b9682c', '#e9ad62'), { e: 0.52, solid: TAG.roof, ao: 0 });
    b.box(0, h - 0.18, 0, rw * 0.96, 0.1, rd * 0.95, '#f0cf98', { ao: 0 });
    for (const x of [-0.27, 0, 0.27]) b.ball(x * rw, h - 0.12 + rh * 0.955, 0, 1, (p, n, c) => c.copy(hex('#f6d59a')).lerp(hex('#d18a45'), smooth(0.3, 0.9, Math.abs(p.x))), { sx: 0.24, sy: rh * 0.09, sz: rd * 0.34, ry: 0.5, ao: 0, n: 10 });
    top = h + rh;
  } else {
    const rh = d * 0.62, rw = w * 1.14, tile = o.roof || R.pick(['#c5484f', '#d9713a', '#5a7fa0', '#a5567a']), half = d * 0.62, ang = Math.atan2(rh, half), len = Math.hypot(rh, half), rows = 6;
    b.prism(0, h, 0, w * 1.02, rh * 0.98, d * 1.02, wall, { ao: 0 });
    b.ghost(cached('prismS', () => { const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); g.rotateY(Math.PI / 2); return g; }), { y: h - 0.05, sx: rw, sy: rh + 0.2, sz: half * 2.06, solid: TAG.roof });
    for (const q of [-1, 1]) for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) / rows; const sh = 0.9 + 0.14 * ((i * 7 + (q > 0 ? 3 : 0)) % 3) / 2;
      b.box(0, h + rh * t - 0.02, q * half * (1 - t), rw + (i % 2) * 0.05, 0.13, len / rows * 1.16, (p, n, c) => c.copy(hex(tile)).multiplyScalar(sh * (0.92 + 0.12 * (Math.floor(p.x * 9 + 20 + (i % 2) * 0.5) % 2))), { rx: q * (ang + 0.05), ao: 0 });
    }
    b.cyl(-rw / 2 - 0.05, h + rh + 0.02, 0, 0.17, 0.17, rw + 0.1, WOOD, { rz: -Math.PI / 2, n: 8, ao: 0 });
    b.add(cached('circ', () => new THREE.CylinderGeometry(1, 1, 1, 18)), GLASS, { x: w * 0.512, y: h + rh * 0.4, sx: 0.36, sy: 0.08, sz: 0.36, rz: Math.PI / 2, glow: 0.9, ao: 0 });
    b.add(cached('circ'), GLASS, { x: -w * 0.512, y: h + rh * 0.4, sx: 0.36, sy: 0.08, sz: 0.36, rz: Math.PI / 2, glow: 0.9, ao: 0 });
    top = h + rh;
  }
  if (o.chimney !== false && R() < 0.75) { const cx = (dx > 0 ? -1 : 1) * w * 0.33, cz = -d * 0.18; b.box(cx, h, cz, 0.8, top - h + 0.9, 0.8, '#b5664a', { solid: TAG.stone, ao: 0 }); b.box(cx, top + 0.85, cz, 1, 0.2, 1, '#8d4a38', { ao: 0, solid: TAG.stone }); }
  return { w, d, top };
}

export function stall(b, colour, goods) { // market stall with a trampoline for a roof
  const w = 3.6, d = 2.6; b.footprint(w, d, { a: 0.5 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(x * w * 0.47, 0, z * d * 0.45, 0.08, 0.08, z > 0 ? 2.5 : 3, WOOD, { n: 6 });
  b.box(0, 0, 0.45, w, 1, 1.3, WOOD, { solid: TAG.wood, ao: 1 }); b.box(0, 1, 0.45, w + 0.15, 0.1, 1.45, '#c08a55', { ao: 0, solid: TAG.wood });
  const N = 10, g = cached('awning', () => { const p = new THREE.PlaneGeometry(1, 1, N, 5); p.rotateX(-Math.PI / 2); const a = p.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i) + 0.5; a.setY(i, -z * 0.32 - Math.sin(z * Math.PI) * 0.14 + (z > 0.99 ? -0.06 : 0)); } p.computeVertexNormals(); return p; });
  b.add(g, (p, n, c) => c.copy(hex(Math.floor((p.x + 0.5) * N - 0.001 * Math.sign(p.x)) % 2 ? '#fff4e0' : colour)), { y: 3.15, sx: w + 0.5, sy: 1.6, sz: d + 0.9, solid: TAG.awning, ao: 0 });
  b.add(g, (p, n, c) => c.copy(hex(colour)).multiplyScalar(0.5), { y: 3.1, sx: w + 0.5, sy: 1.6, sz: d + 0.9, ao: 0, rx: 0 });
  for (let i = 0; i <= 10; i++) b.ball((i / 10 - 0.5) * (w + 0.4), 2.52, (d + 0.9) / 2, 0.2, i % 2 ? '#fff4e0' : colour, { sz: 0.06, n: 8, ao: 0 });
  for (let i = 0; i < 9; i++) goods(b, (i % 5 - 2) * 0.68, 1.1, 0.2 + Math.floor(i / 5) * 0.55, i);
  b.lamp(0, 2.3, 0.6, 7, 0.8); b.cyl(0, 2.2, 0.6, 0.12, 0.12, 0.2, '#ffe2a0', { glow: 1.5, ao: 0, n: 8 });
}
export const GOODS = {
  jam: (b, x, y, z, i) => { b.cyl(x, y, z, 0.2, 0.2, 0.36, ['#c8263c', '#6a3f98', '#f08a24', '#d8495a'][i % 4], { ao: 0, n: 10, glow: 0.12 }); b.cyl(x, y + 0.36, z, 0.23, 0.21, 0.09, i % 2 ? '#fff4e0' : '#e8798a', { ao: 0, n: 10 }); },
  bread: (b, x, y, z) => b.puff(x, y, z, 0.5, 0.3, 0.34, crustTop('#b9682c', '#e9ad62'), { ao: 0, e: 0.7 }),
  fish: (b, x, y, z, i) => { b.ball(x, y + 0.1, z, 0.24, i % 2 ? '#8fb8c9' : '#e59a86', { sy: 0.1, sz: 0.12, n: 8, ao: 0 }); b.box(x - 0.27, y + 0.02, z, 0.1, 0.16, 0.05, '#7da3b5', { ao: 0 }); },
  cheese: (b, x, y, z, i) => b.cyl(x, y, z, 0.27, 0.27, 0.2 + (i % 3) * 0.08, i % 2 ? '#ffcf4a' : '#f6e3a4', { ao: 0, n: 14 }),
};
export function lampPost(b, h = 3.1) {
  b.cyl(0, 0, 0, 0.2, 0.14, 0.4, '#4a3f4a', { n: 8, ao: 0.5 }); b.cyl(0, 0.3, 0, 0.075, 0.06, h - 0.3, '#4a3f4a', { n: 6, ao: 0 });
  b.cyl(0, h, 0, 0.2, 0.27, 0.5, '#ffe2a0', { glow: 1.6, ao: 0, n: 10 }); b.cyl(0, h + 0.5, 0, 0.36, 0.08, 0.26, '#4a3f4a', { n: 10, ao: 0 }); b.ball(0, h + 0.8, 0, 0.08, '#ffd45a', { n: 6, ao: 0 });
  b.ghost(cached('postc', () => { const g = new THREE.CylinderGeometry(0.16, 0.16, 1, 6); g.translate(0, 0.5, 0); return g; }), { sy: h + 0.8, solid: TAG.metal });
  b.lamp(0, h + 0.2, 0, 11, 1, 1.4);
}
export function hayBale(b, x, y, z, ry = 0) {
  b.box(x, y, z, 2.1, 1.35, 1.5, (p, n, c) => c.copy(hex('#e6bd55')).lerp(hex('#c08f32'), 0.5 + 0.5 * Math.sin(p.y * 40 + p.x * 9)), { ry, solid: TAG.hay, ao: 0.6 });
  for (const q of [-0.5, 0.5]) { const s = Math.sin(ry), c = Math.cos(ry); b.box(x + q * c, y - 0.01, z - q * s, 0.1, 1.38, 1.54, '#b5553a', { ry, ao: 0 }); }
}
export function barrel(b, x, y, z, k = 1) { b.cyl(x, y, z, 0.42 * k, 0.5 * k, 0.55 * k, '#a86d3c', { solid: TAG.wood, n: 12, ao: 0.4 }); b.cyl(x, y + 0.55 * k, z, 0.5 * k, 0.42 * k, 0.55 * k, '#a86d3c', { solid: TAG.wood, n: 12, ao: 0 }); for (const q of [0.2, 0.8]) b.cyl(x, y + q * 1.1 * k, z, 0.485 * k, 0.485 * k, 0.09, '#5a5560', { n: 12, ao: 0 }); }
export function crate(b, x, y, z, s = 1.2, ry = 0) { b.box(x, y, z, s, s, s, '#bb8349', { ry, solid: TAG.wood, ao: 0.4 }); for (const q of [0.0, 0.86]) b.box(x, y + q * s, z, s * 1.05, s * 0.14, s * 1.05, WOOD, { ry, ao: 0 }); }
export function jar(b, r, h, jam) { // enormous
  b.cyl(0, 0, 0, r, r, h, jam, { solid: TAG.stone, n: 24, ao: 1.5 }); b.cyl(0, h, 0, r * 0.86, r * 0.86, h * 0.1, '#f3e6d0', { n: 24, ao: 0 });
  b.cyl(0, h * 1.06, 0, r * 1.06, r * 1.0, h * 0.14, (p, n, c) => c.copy(hex((Math.floor((Math.atan2(p.z, p.x) + 7) * 4) + (p.y > 0.5 ? 1 : 0)) % 2 ? '#fff4e0' : jam)), { solid: TAG.stone, n: 24, ao: 0 });
  b.box(0, h * 0.28, r * 0.96, r * 1.05, h * 0.42, 0.12, '#fff7e6', { ao: 0 }); b.ball(0, h * 0.49, r * 0.96 + 0.08, r * 0.2, jam, { sz: 0.05, ao: 0 });
  b.footprint(r * 1.8, r * 1.8);
}
export { cached, crustTop, WOOD, WOOD2, CREAM, GLASS };
