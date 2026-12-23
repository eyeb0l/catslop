// Upper Crust: the town, its machinery, and everything that grows there.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, rng, noise2 } from './util.js';
import { Collider, TAG } from './collide.js';
import { at, frame, edge, laneY, heightAt, laneAt, sAt, buildTerrain, DISTRICTS, ROAD, SUMMIT, plazaAt, upLane } from './island.js';
import { Builder, house, stall, GOODS, lampPost, hayBale, barrel, crate, jar, lantern, windowAt, doorAt, cached, crustTop, hex, WOOD, WOOD2, CREAM, GLASS } from './builder.js';
import { patch, U, MAP_HALF, HEIGHT_RANGE, LIT_GLSL } from './mats.js';

const X = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

export function buildWorld(scene) {
  const col = new Collider(), b = new Builder(col, 20), R = rng(77);
  const W = { col, dynamos: [], updrafts: [], waters: [], spinners: [], occ: [], strings: [], pies: [] };
  const occupy = (m, r) => { const p = new THREE.Vector3().setFromMatrixPosition(m); W.occ.push([p.x, p.z, r]); };
  const free = (x, z, r) => W.occ.every(([a, c, q]) => (x - a) ** 2 + (z - c) ** 2 > (r + q) ** 2);
  const put = (T, s, r, fn, h = 0, ry = 0) => { const m = frame(T, s, h, ry); b.chunk(`t${Math.floor(T * 4)}`).at(m); occupy(m, r); fn(b); return m; };

  // -- terrain
  const land = new THREE.Mesh(buildTerrain(col, TAG), null); land.receiveShadow = true; land.castShadow = true;

  // -- quay ----------------------------------------------------------------
  const dynamo = (id, y) => { const p = b.world(0, y, 0); W.dynamos[id] = { pos: p, i: id }; };
  put(DISTRICTS[0].T, 0.5, 4, () => { // harbour plinth
    b.footprint(5.4, 5.4);
    b.cyl(0, -0.5, 0, 3.2, 3, 1.1, '#cdb08a', { n: 20, solid: TAG.stone }); b.cyl(0, 0.6, 0, 2.5, 2.2, 2.5, '#e9cfa4', { n: 20, solid: TAG.stone, ao: 1.5 }); b.cyl(0, 3.05, 0, 2.55, 2.55, 0.35, '#b98a5a', { n: 20, solid: TAG.stone, ao: 0 });
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10; b.box(Math.sin(a) * 2.32, 0.7, Math.cos(a) * 2.32, 0.4, 2.3, 0.18, '#c79a68', { ry: a, ao: 0 }); }
    dynamo(0, 3.4);
    crate(b, 3.9, 0, 1.6, 1.3, 0.3); crate(b, 3.3, 0, 2.9, 1.5, 0.1); crate(b, 3.35, 1.5, 2.85, 1.0, 0.5); barrel(b, -3.9, 0, 1.2); barrel(b, -3.6, 0, 2.4, 0.9);
  });
  { // pier over the clouds, and the ferry that has not left since the lights went out
    const m = X(78, 0, 0, Math.PI); b.chunk('pier').at(m); // local +z runs out along world -z
    for (let i = 0; i < 26; i++) b.box(R.range(-0.08, 0.08), -0.16, i * 0.98 - 0.6, 5.2 + R.range(-0.15, 0.15), 0.2, 0.9, i % 3 ? '#b98350' : '#a87443', { ao: 0 });
    b.ghost(cached('unit', () => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; }), { y: -0.3, z: 12, sx: 5.2, sy: 0.34, sz: 26, solid: TAG.wood });
    for (let i = 0; i < 6; i++) for (const q of [-1, 1]) { const z = i * 4.8 + 0.6; b.cyl(q * 2.5, -9, z, 0.24, 0.24, 10.2, WOOD2, { n: 8, ao: 0, solid: TAG.wood }); b.ball(q * 2.5, 1.25, z, 0.26, CREAM, { n: 8, ao: 0 }); if (i < 5) b.cyl(q * 2.5, 0.85, z, 0.035, 0.035, 4.8, '#d9c39a', { rx: Math.PI / 2, n: 5, ao: 0 }); }
    for (const z of [5.4, 15]) { b.at(m.clone().multiply(X(-2.1, 0, z))); lampPost(b, 2.7); }
    b.at(m); crate(b, 1.5, 0.02, 20.6, 1.1, 0.4); crate(b, 1.7, 0.02, 22.2, 1.3, 0.1); crate(b, 1.6, 1.3, 22.1, 0.9, 0.7); barrel(b, 1.7, 0.02, 17.8);
    // the ferry: a loaf tin under a balloon
    b.at(m.clone().multiply(X(6.4, -0.6, 14)));
    const tin = '#7f95a8';
    b.box(0, -1.2, 0, 4, 1.7, 8, tin, { taper: 1.12, solid: TAG.metal, ao: 0 }); b.box(0, 0.42, 0, 4.7, 0.18, 9.1, '#b9c8d4', { ao: 0, solid: TAG.metal });
    b.puff(0, 0.4, 0, 4.1, 1.5, 8.3, crustTop('#b9682c', '#e9ad62'), { solid: TAG.roof, ao: 0 });
    for (const z of [-2.4, 0, 2.4]) b.ball(0, 1.82, z, 1, '#f6d59a', { sx: 1.4, sy: 0.12, sz: 0.24, ry: 0.4, ao: 0, n: 10 });
    for (const x of [-1.6, 1.6]) for (const z of [-3, 3]) b.cyl(x, 0.5, z, 0.04, 0.04, 6.6, '#d9c39a', { n: 5, ao: 0, rz: x * 0.05 });
    b.ball(0, 10.4, 0, 1, (p, n, c) => c.copy(hex(Math.floor((Math.atan2(p.y, p.x) + 7) * 16 / TAU) % 2 ? '#fff0d6' : '#d8495a')), { sx: 3.4, sy: 3.5, sz: 5.6, n: 24, ao: 0, solid: TAG.awning });
  }
  // -- rye fields ------------------------------------------------------------
  put(DISTRICTS[1].T, 0.8, 4.2, () => {
    b.footprint(6, 6);
    b.cyl(0, -1, 0, 3.1, 2.15, 10, (p, n, c) => c.copy(hex('#f8ead0')).multiplyScalar(Math.floor(p.y * 5) % 2 ? 1 : 0.96), { n: 20, solid: TAG.stone, ao: 2.4 });
    b.cyl(0, 8.9, 0, 2.7, 2.7, 0.35, WOOD, { n: 20, solid: TAG.wood, ao: 0 }); b.cyl(0, 9.25, 0, 2.3, 1.9, 1, '#c5484f', { n: 20, solid: TAG.roof, ao: 0 }); b.cyl(0, 10.2, 0, 2.25, 2.25, 0.25, '#e9cfa4', { n: 20, solid: TAG.stone, ao: 0 });
    dynamo(1, 10.45);
    b.box(0, 7.3, 2.4, 0.7, 0.7, 1.2, WOOD, { ao: 0 });
    doorAt(b, 2.95, '#3f7f86'); for (const a of [0.9, -0.9, 2.4, -2.4]) { windowAt(b, Math.sin(a) * 2.66, 3.3, Math.cos(a) * 2.66, a, 0.8, 1); } windowAt(b, 0, 4.8, 2.5, 0, 0.9, 1.1);
    lantern(b, 1.2, 2.3, 3.15);
    W.mill = { m: b.m.clone().multiply(X(0, 7.65, 3.15)) };
  });
  put(0.418, 0.8, 5, () => { // barn, with a staircase of hay
    b.footprint(7.5, 5.6);
    b.box(0, -0.8, 0, 7.2, 4.6, 5.2, '#c0564a', { solid: TAG.wood, ao: 2.2 }); b.prism(0, 3.8, 0, 7.5, 2.5, 5.7, '#a8483e', { ao: 0, solid: TAG.roof });
    for (const q of [-1, 1]) for (let i = 0; i < 5; i++) b.box(0, 3.8 + 2.5 * (i + 0.5) / 5, q * 2.9 * (1 - (i + 0.5) / 5), 7.9, 0.12, 0.92, i % 2 ? '#8a5f4a' : '#7d5340', { rx: q * 0.72, ao: 0 });
    b.box(0, 0, 2.62, 2.8, 2.9, 0.1, CREAM, { ao: 0 }); for (const q of [-1, 1]) { b.box(q * 0.68, 0.1, 2.68, 1.26, 2.7, 0.1, '#a8483e', { ao: 0 }); b.box(q * 0.68, 1.35, 2.74, 0.16, 2.9, 0.05, CREAM, { rz: q * 0.42, y: 0, ao: 0 }); }
    windowAt(b, 0, 4.0, 2.78, 0, 0.9, 0.9); lantern(b, 2.1, 2.5, 2.9);
    hayBale(b, 4.9, 0, 0.6, 0.1); hayBale(b, 5.0, 1.35, 0.4, 0.3); hayBale(b, 5.2, 0, -1.2, 1.5); hayBale(b, 7.0, 0, 0.9, 0.5);
  });
  for (const [T, s, ry] of [[0.345, 0.2, 0.3], [0.375, 0.78, 1], [0.5, 0.18, 0.4], [0.53, 0.8, 1.2], [0.552, 0.24, 0.2], [0.49, 0.74, 0.8], [0.6, 0.72, 0.5]]) put(T, s, 1.8, () => { b.footprint(2.4, 1.8); hayBale(b, 0, 0, 0, ry); if (ry > 0.7) hayBale(b, 0.1, 1.35, 0, ry + 0.4); });
  { // the pond. Nobody has ever been in it on purpose.
    const m = put(0.555, 0.8, 5.2, () => {
      b.cyl(0, -0.35, 0, 4.7, 4.5, 0.42, '#cbb090', { n: 26, ao: 0, solid: TAG.stone }); b.cyl(0, 0.06, 0, 4.1, 4.1, 0.05, '#5aa9b8', { n: 26, ao: 0 });
      for (let i = 0; i < 22; i++) { const a = i * TAU / 22; b.ball(Math.cos(a) * 4.45, 0.05, Math.sin(a) * 4.45, R.range(0.35, 0.55), i % 3 ? '#c9b59c' : '#a99686', { sy: 0.3, n: 8, ao: 0 }); }
      for (const [x, z] of [[1.4, 1], [-1.7, -0.6], [0.2, -2.1]]) { b.cyl(x, 0.11, z, 0.55, 0.55, 0.04, '#7aa84e', { n: 12, ao: 0 }); b.ball(x + 0.1, 0.24, z, 0.14, '#f3a6b8', { n: 7, ao: 0 }); }
    });
    const p = new THREE.Vector3().setFromMatrixPosition(m); W.waters.push({ x: p.x, z: p.z, r: 3.9, y: p.y + 0.12 }); W.pond = p;
  }
  // -- jam market --------------------------------------------------------------
  put(DISTRICTS[2].T, 0.5, 3.6, () => {
    b.footprint(5.2, 5.2, { a: 0.7 }); b.cyl(0, -0.4, 0, 3, 2.9, 0.75, '#e0c59b', { n: 8, solid: TAG.stone });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * TAU / 8; b.cyl(Math.sin(a) * 2.4, 0.3, Math.cos(a) * 2.4, 0.15, 0.12, 4.7, CREAM, { n: 8, ao: 0.8 }); if (i % 2) b.ghost(cached('postc'), { x: Math.sin(a) * 2.4, y: 0.3, z: Math.cos(a) * 2.4, sy: 4.7 }); b.box(Math.sin(a + TAU / 16) * 2.25, 4.45, Math.cos(a + TAU / 16) * 2.25, 1.8, 0.4, 0.12, '#c8364a', { ry: a + TAU / 16, ao: 0 }); }
    b.puff(0, 4.95, 0, 6.6, 1.5, 6.6, crustTop('#c8364a', '#f3b0a0'), { e: 0.7, solid: TAG.roof, ao: 0 }); b.cyl(0, 6.3, 0, 2, 1.8, 0.35, CREAM, { n: 20, solid: TAG.stone, ao: 0 });
    b.lamp(0, 4, 0, 9, 1); b.cyl(0, 4.1, 0, 0.28, 0.28, 0.4, '#ffe2a0', { glow: 1.6, ao: 0 });
    b.cyl(0, 0.3, 0, 0.9, 0.7, 0.9, '#d9b98a', { n: 14, ao: 0.4, solid: TAG.stone }); b.puff(0, 1.2, 0, 1.6, 0.7, 1.1, crustTop('#b9682c', '#e9ad62'), { ao: 0, solid: TAG.stone });
    dynamo(2, 6.65);
  });
  { const c = at(DISTRICTS[2].T, 0.5), base = Math.atan2(c.x, c.z), kinds = Object.values(GOODS), cols = ['#c8364a', '#3f7f86', '#e08a2c', '#5f6db0', '#5d8f4e', '#a4557c'];
    [0.62, 1.35, 2.05, 4.2, 4.95, 5.7].forEach((a, i) => { const x = c.x + Math.sin(base + a) * 7.4, z = c.z + Math.cos(base + a) * 7.4, m = X(x, heightAt(x, z), z, base + a + Math.PI); b.chunk('market').at(m); occupy(m, 2.4); stall(b, cols[i], kinds[i % 4]); }); }
  put(0.835, 0.5, 2.6, () => { // fountain
    b.cyl(0, -0.4, 0, 2.3, 2.3, 1, '#dcc29a', { n: 20, solid: TAG.stone }); b.cyl(0, 0.52, 0, 1.95, 1.95, 0.1, '#5aa9b8', { n: 20, ao: 0 });
    b.cyl(0, 0.5, 0, 0.35, 0.25, 1.4, CREAM, { n: 10, ao: 0, solid: TAG.stone }); b.puff(0, 1.75, 0, 1.5, 0.6, 1.1, crustTop('#b9682c', '#e9ad62'), { ao: 0 });
    b.footprint(4, 4); const p = b.world(0, 0, 0); W.waters.push({ x: p.x, z: p.z, r: 1.85, y: p.y + 0.62 }); W.fountain = b.world(0, 2.3, 0);
  });
  // -- chimney rise ---------------------------------------------------------------
  const stack = (x, z, r, h, up) => {
    b.cyl(x, -0.5, z, r * 1.1, r * 0.86, h + 0.5, (p, n, c) => c.copy(hex('#bb6a4c')).lerp(hex('#8e4836'), (Math.floor(p.y * h * 1.1) % 2) * 0.35), { n: 16, solid: TAG.stone, ao: 2 });
    for (const q of [0.35, 0.7]) b.cyl(x, h * q, z, r * 1.06, r * 1.04, 0.28, '#e2b98a', { n: 16, ao: 0 });
    b.cyl(x, h - 0.1, z, r * 1.15, r * 1.15, 0.5, '#8d4a38', { n: 16, solid: TAG.stone, ao: 0 });
    if (up) { b.cyl(x, h + 0.4, z, r * 0.8, r * 0.8, 0.03, '#ff9a3a', { n: 16, glow: 0.8, ao: 0 }); const p = b.world(x, h + 0.4, z); W.updrafts.push({ x: p.x, z: p.z, r: r + 0.75, y0: p.y - 0.4, y1: p.y + up }); }
  };
  put(DISTRICTS[3].T, 0.74, 5.6, () => {
    b.footprint(9, 5.4); b.box(0, -0.8, 0, 8.6, 5, 5, '#e6b98d', { solid: TAG.stone, ao: 2.4 }); b.box(0, 4.1, 0, 9, 0.4, 5.4, '#8d4a38', { solid: TAG.stone, ao: 0 });
    for (const x of [-2.7, 0, 2.7]) { b.cyl(x, 0, 2.45, 0.95, 0.95, 0.16, '#8d4a38', { rx: Math.PI / 2, y: 0, n: 20, ao: 0 }); b.cyl(x, 0.9, 2.45, 0.95, 0.95, 0.14, '#8d4a38', { rx: Math.PI / 2, n: 20, ao: 0 }); b.cyl(x, 0.9, 2.5, 0.72, 0.72, 0.16, '#ff8a34', { rx: Math.PI / 2, n: 20, glow: 1.1, ao: 0 }); b.box(x, 0, 2.52, 1.44, 0.9, 0.16, '#ff8a34', { glow: 1.1, ao: 0 }); b.lamp(x, 1, 3.4, 5, 0.8, 0.8); windowAt(b, x, 2.6, 2.5, 0, 1.2, 0.9); }
    stack(0, -0.3, 1.75, 12.6, 0); b.cyl(0, 12.95, -0.3, 2.2, 2.2, 0.3, '#e2b98a', { n: 18, solid: TAG.stone, ao: 0 }); { const p = b.world(0, 13.25, -0.3); W.dynamos[3] = { pos: p, i: 3 }; }
    stack(3.3, 0.6, 0.95, 6.4, 12); stack(-3.3, -0.9, 0.8, 8.2, 10);
  });
  for (const [T, s, h] of [[1.335, 0.2, 5], [1.6, 0.8, 7], [1.66, 0.18, 4.5]]) put(T, s, 1.8, () => { b.footprint(2.6, 2.6); stack(0, 0, 1, h, 9); });
  // -- old crumb and its clock ----------------------------------------------------
  put(DISTRICTS[4].T, 0.5, 3.6, () => {
    b.footprint(5, 5, { a: 0.7 }); const w = 3.7;
    b.box(0, -0.6, 0, w + 1.2, 1.4, w + 1.2, '#b89a7c', { solid: TAG.stone }); b.box(0, 0.8, 0, w, 15, w, (p, n, c) => c.copy(hex('#f4ddb8')).lerp(hex('#e3b98c'), p.y * 0.5), { solid: TAG.stone, ao: 2 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * w / 2, 0.8, z * w / 2, 0.42, 15, 0.42, '#b9835a', { ao: 0 });
    for (const y of [5, 10]) { b.box(0, y, 0, w + 2.3, 0.35, w + 2.3, '#a86d43', { solid: TAG.wood, ao: 0 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(x * (w / 2 + 0.95), y + 0.35, z * (w / 2 + 0.95), 0.09, 0.07, 0.6, CREAM, { n: 6, ao: 0 }); }
    b.box(0, 15.7, 0, w + 1.3, 0.4, w + 1.3, '#8d4a38', { solid: TAG.stone, ao: 0 }); b.box(0, 16.1, 0, 3.6, 0.4, 3.6, CREAM, { solid: TAG.stone, ao: 0 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), o = w / 2; const off = (d) => [s * (o + d), c * (o + d)];
      let [x, z] = off(0); b.cyl(x, 13, z, 1.42, 1.42, 0.14, '#8d4a38', { ry: a, rx: Math.PI / 2, n: 24, ao: 0 }); [x, z] = off(0.08); b.cyl(x, 13, z, 1.22, 1.22, 0.1, '#ffe9b8', { ry: a, rx: Math.PI / 2, n: 24, glow: 0.75, ao: 0 });
      for (let k = 0; k < 12; k++) { const h = k * TAU / 12; b.box(...((r) => [x + c * Math.sin(h) * r + s * 0.12, 13 + Math.cos(h) * r - 0.07, z - s * Math.sin(h) * r + c * 0.12])(0.98), 0.07, 0.14, 0.05, '#5a3426', { ry: a, ao: 0 }); }
      windowAt(b, off(0)[0], 2.6, off(0)[1], a, 0.9, 1.3); windowAt(b, off(0)[0], 7, off(0)[1], a, 0.9, 1.5); }
    W.clockHands = b.m.clone(); W.clockW = w; dynamo(4, 16.5);
  });
  // -- the Great Toaster ------------------------------------------------------------
  { const m = X(0, SUMMIT, 0, Math.PI / 2); occupy(m, 12); b.chunk('toaster').at(m);
    b.footprint(17, 10, { a: 0.75, soft: 2 }); const unit = cached('unit');
    b.cyl(0, 0, 0, 14.5, 14, 0.35, '#d9b98a', { n: 40, solid: TAG.stone, ao: 0 });
    b.ghost(cached('puff0.35|1', () => { const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position, f = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.35); for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)), f(p.getY(i)), f(p.getZ(i))); return g; }), { y: 6, sx: 8.6, sy: 4.75, sz: 4.7, solid: TAG.metal });
    b.ghost(unit, { y: 10.3, sx: 13.5, sy: 0.6, sz: 6.4, solid: TAG.metal });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(x * 6.6, 0.3, z * 3.1, 1, 0.7, 1.1, '#4a3a3a', { n: 14, solid: TAG.metal });
    W.toaster = m; W.dynamos[5] = { pos: b.world(0, 10.95, 0), i: 5 };
    // a stairway of breakfast
    b.at(m.clone().multiply(X(11.6, 0.35, 2.4, 0.4))); jar(b, 1.9, 3, '#c8263c');
    b.at(m.clone().multiply(X(10.6, 0.35, -2.6, 0.2))); b.footprint(4.4, 4.4); b.cyl(0, 0, 0, 1.7, 2.1, 6, '#74b6c9', { n: 28, solid: TAG.stone, ao: 1.5 }); b.cyl(0, 6, 0, 2.18, 2.18, 0.25, '#f6fbf8', { n: 28, solid: TAG.stone, ao: 0 }); b.cyl(0, 6.22, 0, 1.85, 1.85, 0.05, '#6b3f22', { n: 24, ao: 0 }); b.torus(2.2, 3.3, 0, 1.25, 0.32, '#74b6c9', { ao: 0 }); for (let i = 0; i < 3; i++) b.torus(0, 1.6 + i * 1.4, 0, 1.86 + i * 0.09, 0.09, '#fff4e0', { rx: Math.PI / 2, ao: 0 });
    { const p = b.world(0, 6.2, 0); W.updrafts.push({ x: p.x, z: p.z, r: 2, y0: p.y - 0.3, y1: p.y + 9 }); W.mug = p; }
    b.at(m.clone().multiply(X(-11.4, 0.35, 1, -0.3))); jar(b, 1.7, 2.6, '#f08a24'); b.at(m.clone().multiply(X(-11, 0.35, -3.2, 0.3))); jar(b, 2, 5.6, '#6a3f98');
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + 0.3; b.at(X(Math.cos(a) * 16.8, SUMMIT, Math.sin(a) * 16.8)); if (free(Math.cos(a) * 16.8, Math.sin(a) * 16.8, -11)) lampPost(b, 3.6); }
  }
  // -- Bap's bakery, and its other branches, which are also Bap
  W.shops = [];
  for (const [T, s, ry] of [[0.118, 0.2, Math.PI], [1.045, 0.22, Math.PI], [2.27, 0.24, Math.PI]]) put(T, s, 2.8, () => { stall(b, '#c8364a', GOODS.bread); b.box(0, 3.35, 1.0, 2.6, 0.9, 0.14, '#fff4e0', { ao: 0 }); b.puff(0, 3.5, 1.1, 1.5, 0.55, 0.3, crustTop('#b9682c', '#e9ad62'), { ao: 0 }); W.shops.push({ pos: b.world(0, 0, 2.6), cat: b.world(0, 0, -0.75), yaw: Math.PI / 2 - T * TAU + ry }); }, 0, ry);
  // -- pies: they come out of the oven faster than anyone can eat them --------------
  for (const [T, s] of [[0.2, 0.68], [0.64, 0.74], [1.12, 0.74], [1.8, 0.72], [2.42, 0.62]]) put(T, s, 2.3, () => {
    b.footprint(3.2, 3.2); b.cyl(0, 0, 0, 1.35, 1.75, 0.65, '#8fa3b5', { n: 20, solid: TAG.metal, ao: 0.4 }); b.puff(0, 0.6, 0, 3.5, 0.6, 3.5, crustTop('#c57a35', '#eeb970'), { e: 0.9, solid: TAG.hay, ao: 0 });
    for (const x of [-0.8, 0, 0.8]) for (const r of [0, Math.PI / 2]) b.ball(r ? 0 : x, 1.03 - Math.abs(x) * 0.08, r ? x : 0, 1, '#f0c27a', { ry: r, sx: 0.12, sy: 0.17, sz: 1.35 - Math.abs(x) * 0.35, n: 8, ao: 0 });
    b.ball(0, 1.12, 0, 0.3, '#ff9a5a', { sy: 0.12, glow: 0.5, ao: 0 });
    const p = b.world(0, 0, 0); W.updrafts.push({ x: p.x, z: p.z, r: 1.9, y0: p.y + 0.4, y1: p.y + 14 }); W.pies.push(p);
  });

  // -- houses -----------------------------------------------------------------------
  const street = (T0, T1, s, gap, opts = () => ({})) => {
    let T = T0; while (T < T1) {
      const p = at(T, s), o = opts(T), w = o.w || R.range(4.6, 6.2), arc = TAU * lerp(edge(T), edge(T + 1), s);
      if (free(p.x, p.z, 2.8)) put(T, s, 3.0, () => house(b, { ...o, w }), 0, (s < 0.5 ? Math.PI : 0) + R.range(-0.1, 0.1));
      T += (w + R.range(gap * 0.6, gap * 1.4)) / arc;
    }
  };
  street(0.022, 0.29, 0.84, 2.2); street(0.13, 0.27, 0.12, 6); put(0.012, 0.16, 3, () => house(b, { style: 'loaf', w: 5, h: 3.4 }), 0, Math.PI);
  street(0.32, 0.36, 0.86, 3); street(0.585, 0.63, 0.14, 4, () => ({ style: 'loaf' }));
  street(0.68, 1.2, 0.85, 1.6); street(0.7, 1.18, 0.12, 3.4);
  street(1.24, 1.76, 0.86, 3); street(1.24, 1.74, 0.12, 6, () => ({ h: R.range(3, 4.2) }));
  const small = () => ({ w: R.range(3.8, 4.8), d: 3.7, h: R.range(4.2, 6), style: R.pick(['gable', 'gable', 'loaf', 'muffin']) });
  street(1.84, 2.5, 0.85, 1.2, small); street(1.86, 2.36, 0.13, 2.4, small);

  // -- street furniture ----------------------------------------------------------------
  for (let T = 0.02, k = 0; T < 2.95; k++) { const s = k % 2 ? ROAD[0] - 0.045 : ROAD[1] + 0.045, p = at(T, s); if (free(p.x, p.z, 0.5) && plazaAt(p.x, p.z) < 0.5) put(T, s, 0.6, () => lampPost(b)); T += (T > 0.3 && T < 0.62 ? 19 : 11.5) / (TAU * edge(T)); }
  for (const [T, s] of [[0.05, 0.3], [0.19, 0.3], [0.7, 0.3], [0.89, 0.72], [1.02, 0.68], [1.1, 0.3], [1.4, 0.3], [1.55, 0.3], [1.95, 0.28], [2.05, 0.7], [2.3, 0.28], [2.6, 0.75]]) { const p = at(T, s); if (!free(p.x, p.z, 1.2)) continue; put(T, s, 1.3, () => { if (R() < 0.5) { barrel(b, 0, 0, 0); barrel(b, 1.1, 0, 0.3, 0.8); } else { crate(b, 0, 0, 0, 1.2, R()); crate(b, 1.3, 0, 0.2, 0.9, R()); } }); }
  // picket fence on the parts of the edge that people keep walking off
  for (let T = 0.02; T < 2.9; T += 1.25 / (TAU * edge(T))) {
    if (Math.sin(T * 61) < 0.1) continue; const p = at(T, 0.028); if (!free(p.x, p.z, 0.4)) continue;
    b.chunk(`t${Math.floor(T * 4)}`).at(frame(T, 0.028)); for (const x of [-0.42, 0, 0.42]) { b.box(x, -0.1, 0, 0.17, 0.85, 0.08, CREAM, { ao: 0.5 }); b.ball(x, 0.76, 0, 0.11, CREAM, { n: 6, sz: 0.05, ao: 0 }); } b.box(0, 0.42, -0.05, 1.3, 0.1, 0.06, '#ecd9b4', { ao: 0 });
    b.ghost(cached('unit'), { sx: 1.3, sy: 0.75, sz: 0.12, solid: TAG.wood });
  }
  // strings of lights across the busy streets
  for (const [T0, T1, n] of [[0.03, 0.17, 5], [0.76, 1.1, 10], [1.98, 2.4, 9]]) for (let i = 0; i < n; i++) {
    const T = lerp(T0, T1, i / (n - 1)), z = i % 2 ? 0.012 : -0.012; W.strings.push([at(T, 0.24, 5.4), at(T + z, 0.76, 5.8)]);
    for (const [t, s, h] of [[T, 0.24, 5.4], [T + z, 0.76, 5.8]]) { b.chunk(`t${Math.floor(T * 4)}`).at(frame(t, s)); b.cyl(0, 0, 0, 0.1, 0.07, h, WOOD2, { n: 6, ao: 1 }); }
  }

  // -- little islands on the horizon
  b.chunk('far');
  for (const [a, r, y, k, type] of [[0.5, 190, 6, 13, 0], [1.7, 240, 20, 17, 1], [2.9, 210, -2, 12, 2], [4.1, 250, 26, 18, 0], [5.3, 200, 10, 13, 1], [6.0, 290, 34, 16, 2]]) {
    b.at(X(Math.cos(a) * r, y, Math.sin(a) * r, a * 3)); const o = { ao: 0, n: 16 };
    if (type === 2) { b.torus(0, 0, 0, k, k * 0.45, '#b5672a', { rx: Math.PI / 2, ao: 0 }); b.torus(0, k * 0.1, 0, k, k * 0.42, '#a9b85c', { rx: Math.PI / 2, ao: 0 }); } else { b.puff(0, -k * 0.7, 0, k * 2.2, k * 0.9, k * 2, '#a9b85c', { e: 0.85, ao: 0 }); b.ball(0, -k * 0.8, 0, k, '#b5672a', { ...o, sy: k * 0.86, sx: k * 1.06, sz: k * 0.97 }); }
    for (let i = 0; i < 4; i++) { const q = i * 1.7 + a, s = k * 0.09; const rr = type === 2 ? k : k * 0.45; b.box(Math.cos(q) * rr, type === 2 ? k * 0.4 : k * 0.05, Math.sin(q) * rr, s * 3, s * 4, s * 3, CREAM, { ao: 0 }); b.prism(Math.cos(q) * rr, (type === 2 ? k * 0.4 : k * 0.05) + s * 4, Math.sin(q) * rr, s * 3.6, s * 2, s * 3.6, '#c5484f', { ao: 0 }); }
  }

  // -- bake: light map, collision, meshes --------------------------------------------
  // Trees first, since they collide.
  const trees = [];
  const tryTree = (T, s) => { const p = at(T, s); if (!free(p.x, p.z, 1.3) || plazaAt(p.x, p.z) > 0) return; W.occ.push([p.x, p.z, 1.4]); trees.push({ p, k: R.range(0.8, 1.35), v: R() }); };
  for (let i = 0; i < 260; i++) { const T = R() * 2.95; if (T > 0.3 && T < 0.62 && R() < 0.75) continue; tryTree(T, R() < 0.5 ? R.range(0.05, 0.3) : R.range(0.7, 0.95)); }
  const blob = cached('ball8', () => new THREE.SphereGeometry(1, 8, 6));
  for (const t of trees) { b.at(X(t.p.x, t.p.y, t.p.z)); b.footprint(1.6, 1.6, { a: 0.45, soft: 1.6 }); b.ghost(cached('postc'), { sx: 1.6, sz: 1.6, sy: 2 * t.k }); b.ghost(blob, { y: 2.9 * t.k, sx: 1.35 * t.k, sy: 1.15 * t.k, sz: 1.35 * t.k, solid: TAG.hay }); }
  U.uMap.value = bakeMap(b);
  const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { glow: true, key: 'town' });
  land.material = mat; land.matrixAutoUpdate = false;
  W.group = new THREE.Group(); W.group.add(land); W.town = b.meshes(mat); for (const m of W.town) { if (m.name === 'far') m.castShadow = false; W.group.add(m); }
  col.build(); W.material = mat; W.trees = trees;
  scene.add(W.group);

  plant(W, R, free); lights(W, b.lamps); machinery(W, mat);
  W.free = free;
  return W;
}

/** R: lamp light, G: ground occlusion, B: ground height. */
function bakeMap(b) {
  const N = 1024, k = N / (MAP_HALF * 2), cv = (fill) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = fill; g.fillRect(0, 0, N, N); return g; };
  const L = cv('#000'), A = cv('#fff'); L.globalCompositeOperation = 'lighter';
  for (const l of b.lamps) { const x = (l.x + MAP_HALF) * k, y = (l.z + MAP_HALF) * k, r = l.r * k, g = L.createRadialGradient(x, y, 0, x, y, r); for (const [t, a] of [[0, 1], [0.15, 0.78], [0.35, 0.4], [0.6, 0.15], [1, 0]]) g.addColorStop(t, `rgba(255,255,255,${a * l.i * 0.72})`); L.fillStyle = g; L.fillRect(x - r, y - r, r * 2, r * 2); }
  const v = new THREE.Vector3(), e = b.shade;
  for (const s of e) { // soft contact shadow, as a few nested rounded rects
    const el = s.m.elements; A.setTransform(el[0] * k, el[2] * k, el[8] * k, el[10] * k, (el[12] + MAP_HALF) * k, (el[14] + MAP_HALF) * k);
    for (let i = 0; i < 6; i++) { const g = s.soft * (1 - i / 5); A.fillStyle = `rgba(40,24,30,${1 - Math.pow(1 - s.a, 1 / 6)})`; A.beginPath(); A.roundRect(s.x - s.w / 2 - g, s.z - s.d / 2 - g, s.w + g * 2, s.d + g * 2, 0.3 + g); A.fill(); }
  }
  const l = L.getImageData(0, 0, N, N).data, a = A.getImageData(0, 0, N, N).data, out = new Uint8Array(N * N * 4);
  for (let j = 0, i = 0; j < N; j++) for (let q = 0; q < N; q++, i += 4) {
    const h = heightAt((q + 0.5) / k - MAP_HALF, (j + 0.5) / k - MAP_HALF);
    out[i] = l[i]; out[i + 1] = a[i]; out[i + 2] = clamp(h / HEIGHT_RANGE) * 255; out[i + 3] = 255;
  }
  const t = new THREE.DataTexture(out, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sv = new THREE.Vector3(), Cc = new THREE.Color();
const mtx = (x, y, z, rx, ry, rz, sx, sy, sz) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), Sv.set(sx, sy, sz));

/** Everything instanced: trees, grass, rye, flowers, cobbles, icing. */
function plant(W, R, free) {
  const inst = (geo, mat, list, name, cast = false) => {
    // split along the lane so that parts off screen or far away are skipped
    const parts = new Map(); for (const it of list) { const k = Math.floor(Math.min(3.99, Math.max(0, laneAt(it.m[12] * 0.995, it.m[14] * 0.995))) * 6); if (!parts.has(k)) parts.set(k, []); parts.get(k).push(it); }
    for (const l of parts.values()) { const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((it, i) => { m.instanceMatrix.array.set(it.m, i * 16); m.setColorAt(i, it.c); }); m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); m.matrixAutoUpdate = false; m.name = name; W.group.add(m); (W.far ||= []).push({ m, c: m.boundingSphere.center, r: m.boundingSphere.radius, d: { grass: 42, flowers: 46, rye: 95, cobbles: 62, trees: 400, icing: 400 }[name] }); }
  };
  const item = (c) => ({ m: M.toArray(), c: c.clone() });
  // trees: clumps of puff on a trunk, like broccoli that has done well for itself
  const variants = [0, 1].map((v) => {
    const b = new Builder(null, 5 + v), q = rng(9 + v);
    b.cyl(0, -0.3, 0, 0.26, 0.17, 2.3, '#8a5a3a', { n: 7, ao: 1 });
    const pts = [[0, 3.05, 0, 1.15], [0.75, 2.6, 0.2, 0.8], [-0.7, 2.55, 0.35, 0.82], [0.1, 2.5, -0.8, 0.8], [-0.1, 2.35, 0.85, 0.7], [0.35, 3.75, -0.1, 0.72]];
    for (const [x, y, z, r] of pts) b.ball(x + q.range(-0.1, 0.1), y, z, r, (p, n, c) => c.set('#ffffff').multiplyScalar(0.62 + 0.4 * smooth(-0.9, 0.9, p.y)), { n: 9, sy: r * 0.9, ao: 0, vary: 0.12 });
    const g = b.meshes(null)[0].geometry, col = g.attributes.color, gl = new Float32Array(col.count); for (let i = 0; i < col.count; i++) gl[i] = g.attributes.position.getY(i) < 1.9 && Math.hypot(g.attributes.position.getX(i), g.attributes.position.getZ(i)) < 0.3 ? 1 : 0;
    g.setAttribute('aTrunk', new THREE.BufferAttribute(gl, 1)); return g;
  });
  const treeMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { rim: 0.4, key: 'tree', extra: (sh) => { // trunks keep their own colour
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTrunk;').replace('#include <color_vertex>', '#include <color_vertex>\n if (aTrunk > .5) vColor.rgb = color;'); } });
  const leaf = ['#8fb04e', '#a9bd58', '#7a9e4c', '#e8a24a', '#f0b8b4', '#d9c25a'].map((h) => new THREE.Color(h));
  const tl = [[], []];
  for (const t of W.trees) { mtx(t.p.x, t.p.y, t.p.z, 0, t.v * 6, 0, t.k, t.k, t.k); const T = laneAt(t.p.x, t.p.z); const c = T > 0.65 && T < 1.2 ? leaf[t.v < 0.5 ? 4 : 0] : T > 1.2 && T < 1.8 ? leaf[t.v < 0.5 ? 3 : 5] : leaf[Math.floor(t.v * 3)]; tl[t.v * 10 % 1 < 0.5 ? 0 : 1].push(item(c)); }
  variants.forEach((g, i) => inst(g, treeMat, tl[i], 'trees', true));

  const blades = (list) => { const p = [], n = [], c = []; for (const [x, z, h, w, lean, a, top] of list) { const cx = Math.cos(a) * w, cz = Math.sin(a) * w; const lx = Math.cos(a + 1.5) * lean, lz = Math.sin(a + 1.5) * lean; const P = [[x - cx, 0, z - cz], [x + cx, 0, z + cz], [x + lx, h, z + lz]]; for (const q of P) { p.push(...q); n.push(0, 1, 0); const k = q[1] ? 1.12 : 0.66; c.push(k, k, k); } if (top) { const w2 = 0.05, y0 = h * 0.72; for (const s of [0, 1.57]) { const dx = Math.cos(s) * w2, dz = Math.sin(s) * w2, X0 = x + lx * 0.8, Z0 = z + lz * 0.8, X1 = x + lx * 1.25, Z1 = z + lz * 1.25; p.push(X0 - dx, y0, Z0 - dz, X0 + dx, y0, Z0 + dz, X1, h * 1.18, Z1); for (let i = 0; i < 3; i++) { n.push(0, 1, 0); c.push(1.25, 1.1, 0.8); } } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
  const swayMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.16, key: 'sway' });
  const grass = blades(Array.from({ length: 7 }, (_, i) => [R.range(-0.28, 0.28), R.range(-0.28, 0.28), R.range(0.22, 0.44), 0.035, R.range(-0.12, 0.12), i * 0.9, false]));
  const rye = blades(Array.from({ length: 6 }, (_, i) => [R.range(-0.36, 0.36), R.range(-0.36, 0.36), R.range(0.85, 1.2), 0.028, R.range(-0.16, 0.16), i * 1.05, true]));
  const gl = [], rl = [], fl = [], c2 = new THREE.Color();
  const onRoad = (s) => s > ROAD[0] - 0.03 && s < ROAD[1] + 0.03;
  for (let i = 0; i < 7500; i++) { const T = Math.pow(R(), 1.25) * 2.98, s = R.range(0.03, 0.95), p = at(T, s); if (onRoad(s) || plazaAt(p.x, p.z) > 0.2 || !free(p.x, p.z, -0.6)) continue; mtx(p.x, p.y - 0.03, p.z, 0, R() * 6, 0, 1, R.range(0.7, 1.4), 1); c2.set('#a3b552').lerp(Cc.set('#7c9c4c'), noise2(p.x * 0.09, p.z * 0.09)).multiplyScalar(R.range(0.85, 1.12)); gl.push(item(c2)); }
  for (let i = 0; i < 5200; i++) { const T = R.range(0.31, 0.62), s = R() < 0.5 ? R.range(0.05, 0.33) : R.range(0.67, 0.95), p = at(T, s); if (!free(p.x, p.z, -0.2)) continue; mtx(p.x, p.y - 0.03, p.z, 0, R() * 6, 0, 1, R.range(0.8, 1.15), 1); c2.set('#e9bd57').lerp(Cc.set('#cf9238'), noise2(p.x * 0.2, p.z * 0.2)).multiplyScalar(R.range(0.9, 1.1)); rl.push(item(c2)); }
  const fb = new Builder(null, 3); fb.cyl(0, 0, 0, 0.02, 0.02, 0.3, '#6f9a48', { n: 4, ao: 0 }); for (let i = 0; i < 5; i++) fb.ball(Math.cos(i * TAU / 5) * 0.075, 0.32, Math.sin(i * TAU / 5) * 0.075, 0.062, '#ffffff', { n: 4, sy: 0.03, ao: 0 }); fb.ball(0, 0.335, 0, 0.045, '#ffcf4a', { n: 5, ao: 0 });
  const flower = fb.meshes(null)[0].geometry;
  for (let i = 0; i < 160; i++) { const T = R() * 2.95, s0 = R() < 0.5 ? R.range(0.08, 0.3) : R.range(0.7, 0.92), c = new THREE.Color(R.pick(['#ff9aa8', '#ffe08a', '#ffffff', '#c9a0e8', '#ffb070'])); for (let k = 0; k < 6; k++) { const p = at(T + R.range(-1, 1) * 0.004, s0 + R.range(-0.03, 0.03)); if (!free(p.x, p.z, 0) || plazaAt(p.x, p.z) > 0) continue; const q = R.range(0.9, 1.6); mtx(p.x, p.y, p.z, 0, R() * 6, 0, q, q, q); fl.push(item(c)); } }
  inst(grass, swayMat, gl, 'grass'); inst(rye, swayMat, rl, 'rye'); inst(flower, swayMat, fl, 'flowers');
  // cobbles
  const cob = new THREE.SphereGeometry(1, 6, 2, 0, TAU, 0, Math.PI / 2).toNonIndexed(); cob.computeVertexNormals(); cob.deleteAttribute('uv');
  const plain = patch(new THREE.MeshLambertMaterial(), { key: 'plain' }), cl = [];
  for (let T = 0.004; T < 2.98; T += 0.95 / (TAU * edge(T))) { const n = Math.max(2, Math.round((edge(T) - edge(T + 1)) * 0.25 / 0.92)); for (let j = 0; j < n; j++) { if (R() < 0.16) continue; const s = ROAD[0] + 0.012 + (ROAD[1] - ROAD[0] - 0.024) * ((j + 0.5 + R.range(-0.2, 0.2)) / n), p = at(T + R.range(-0.2, 0.2) / (TAU * edge(T)), s); if (!free(p.x, p.z, -0.4)) continue; const w = R.range(0.34, 0.47); mtx(p.x, p.y - 0.03, p.z, 0, R() * 6, 0, w, R.range(0.06, 0.1), w * R.range(0.75, 1)); c2.set(R.pick(['#e7c797', '#d9b182', '#cfa678', '#efd6ae'])).multiplyScalar(R.range(0.9, 1.05)); cl.push(item(c2)); } }
  inst(cob, plain, cl, 'cobbles');
  // icing, because the island is what it is
  const drip = new THREE.SphereGeometry(1, 7, 5), il = [], ice = patch(new THREE.MeshLambertMaterial({ color: '#ffffff' }), { rim: 0.35, key: 'ice' });
  for (let T = 0.001; T < 3.99; T += 0.82 / (TAU * edge(T))) {
    if (T > 2.93 && T < 3.06) continue; const a = T * TAU, r = edge(T) + 0.12, y = laneY(T), long = R() < 0.3 ? Math.pow(noise2(T * 70, 3), 1.6) * 5.5 : R() * 0.25, h = 0.4 + long;
    const hh = Math.min(h, T >= 2 ? Math.max(0.35, (y - laneY(T - 1)) * 0.3) : 3); mtx(Math.cos(a) * r, y - hh * 0.72 + 0.12, Math.sin(a) * r, 0, -a, 0, 0.42 + R() * 0.12, hh, 0.56 + R() * 0.3); c2.set('#fff3e2').lerp(Cc.set('#ffdccb'), R() * 0.5); il.push(item(c2));
  }
  for (let r = edge(1); r < edge(0); r += 0.8) { const h = 0.45 + Math.pow(noise2(r * 0.9, 1), 2.4) * 4; mtx(r, -h * 0.72 + 0.12, -0.12, 0, Math.PI / 2, 0, 0.45, h, 0.6); il.push(item(c2.set('#fff3e2'))); }
  inst(drip, ice, il, 'icing');
}

/** Bulbs on strings, and a halo round every lamp. */
function lights(W, lamps) {
  const bulbs = [], pts = [], cols = ['#ffd25a', '#ff8a5a', '#ffe9b0', '#ff7a8a', '#8fe0d0'];
  for (const [a, b] of W.strings) { let prev = null; for (let i = 0; i <= 13; i++) { const t = i / 13, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 1.5; if (prev) pts.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); prev = p; if (i && i < 13) bulbs.push({ p: p.clone().setY(p.y - 0.12), c: new THREE.Color(cols[(i + bulbs.length) % 5]) }); } }
  const wire = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: '#4a3a3a' })); W.group.add(wire);
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.105, 7, 5), new THREE.ShaderMaterial({
    uniforms: { uDist: U.uDist, uLamp: U.uLamp, uTime: U.uTime },
    vertexShader: `varying vec3 vC; ${LIT_GLSL} uniform float uLamp, uTime; void main(){ vec4 p = instanceMatrix * vec4(position, 1.); vec3 o = (instanceMatrix * vec4(0.,0.,0.,1.)).xyz; float l = litAt(o.xz) * (.86 + .14 * sin(uTime * 3. + o.x * 5.)); vC = instanceColor * mix(.32, .85 + uLamp * .4, l); gl_Position = projectionMatrix * modelViewMatrix * p; }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }), bulbs.length);
  bulbs.forEach((q, i) => { im.setMatrixAt(i, M.makeTranslation(q.p.x, q.p.y, q.p.z)); im.setColorAt(i, q.c); }); im.computeBoundingSphere(); W.group.add(im);
  const all = [...lamps.map((l) => ({ p: new THREE.Vector3(l.x, l.y, l.z), s: 1.5 * l.halo * (0.5 + l.r / 16), c: new THREE.Color('#ffb045') })), ...bulbs.map((q) => ({ p: q.p, s: 0.62, c: q.c }))];
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = all.length;
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap((q) => [q.p.x, q.p.y, q.p.z, q.s])), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap((q) => q.c.toArray())), 3));
  const halo = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uDist: U.uDist, uLamp: U.uLamp },
    vertexShader: `attribute vec4 aP; attribute vec3 aC; varying vec2 vU; varying vec3 vC; ${LIT_GLSL} uniform float uLamp; void main(){ vU = position.xy; vec4 mv = viewMatrix * vec4(aP.xyz, 1.); float d = -mv.z; float l = litAt(aP.xz) * uLamp; vC = aC * l * .62 * smoothstep(260., 60., d); mv.xy += position.xy * aP.w * (1. + d * .006); mv.z += .5; gl_Position = l < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
    fragmentShader: 'varying vec2 vU; varying vec3 vC; void main(){ float d = 1. - min(1., length(vU)); gl_FragColor = vec4(vC * (d * d * d * .75 + pow(d, 12.) * .6), 1.); }',
  })); halo.frustumCulled = false; halo.renderOrder = 5; W.group.add(halo);
}

/** The parts that move: dynamos, mill sails, clock hands, the toaster itself. */
function machinery(W, mat) {
  const one = (fn) => { const b = new Builder(new Collider(), 4); fn(b); const m = b.meshes(mat)[0]; m.matrixAutoUpdate = true; m.castShadow = true; return m; };
  const COPPER = '#d9783c', BRASS = '#f2c14e';
  W.dynamos.forEach((d, i) => {
    const big = i === 5, g = new THREE.Group(); g.position.copy(d.pos); W.group.add(g); d.group = g;
    if (!big) {
      g.add(one((b) => { b.cyl(0, 0, 0, 1.25, 1.1, 0.25, '#5a4a50', { n: 20, ao: 0 }); b.torus(0, 0.38, 0, 0.98, 0.14, COPPER, { rx: Math.PI / 2, ao: 0 }); b.torus(0, 0.6, 0, 0.9, 0.12, COPPER, { rx: Math.PI / 2, ao: 0 }); for (const q of [-1, 1]) { b.torus(q * 1.45, 0.95, 0, 0.95, 0.09, BRASS, { arc: Math.PI, rz: q > 0 ? -Math.PI / 2 : Math.PI / 2, ry: 0, ao: 0 }); b.ball(q * 1.5, 1.95, 0, 0.2, '#ffe2a0', { glow: 1.4, ao: 0 }); } }));
      d.rotor = one((b) => { b.cyl(0, 0.3, 0, 0.16, 0.16, 0.65, BRASS, { n: 10, ao: 0 }); for (let k = 0; k < 6; k++) b.box(Math.cos(k * TAU / 6) * 0.42, 0.52, Math.sin(k * TAU / 6) * 0.42, 0.62, 0.1, 0.26, k % 2 ? BRASS : COPPER, { ry: -k * TAU / 6, rx: 0.5, ao: 0 }); b.ball(0, 1.0, 0, 0.2, BRASS, { ao: 0 }); }); g.add(d.rotor);
    }
    // a column of light says "here"
    d.beamU = { uK: { value: 1 }, uTime: U.uTime, uCharge: { value: 0 } };
    const r = big ? 5.4 : 2.1, h = big ? 34 : 26, cy = new THREE.CylinderGeometry(r, r * 0.92, h, 28, 1, true); cy.translate(0, h / 2, 0);
    d.beam = new THREE.Mesh(cy, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: d.beamU,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vU; uniform float uK, uTime, uCharge; void main(){ float a = pow(1. - vU.y, 2.) * .085; float s = smoothstep(.75, 1., sin(vU.x * 50. + vU.y * 9. - uTime * (1.5 + uCharge * 14.)) * .5 + .5) * pow(1. - vU.y, 3.) * (.1 + uCharge * .2); gl_FragColor = vec4(mix(vec3(1., .74, .25), vec3(1., .95, .7), uCharge) * (a * (1. + uCharge * .5) + s) * uK, 1.); }' }));
    d.beam.renderOrder = 6; g.add(d.beam);
  });
  // sails
  const sails = one((b) => { b.cyl(0, 0, -0.5, 0.35, 0.3, 1.1, WOOD2, { rx: Math.PI / 2, n: 10, ao: 0 }); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); b.box(c * 2.6, s * 2.6 - 2.6, 0.3, 0.16, 5.2, 0.12, WOOD2, { ao: 0, rz: 0 }); } });
  sails.geometry.dispose(); // built properly below: each sail is one rotated set
  sails.geometry = one((b) => { b.cyl(0, 0, -0.6, 0.36, 0.28, 1.2, WOOD2, { rx: Math.PI / 2, n: 10, ao: 0 }); for (let k = 0; k < 4; k++) { b.at(new THREE.Matrix4().makeRotationZ(k * Math.PI / 2 + 0.4)); b.box(0, 0.2, 0.35, 0.16, 5.4, 0.12, WOOD2, { ao: 0 }); b.box(0.62, 1.4, 0.33, 1.1, 4, 0.05, '#fff1d8', { ao: 0 }); for (let j = 0; j < 5; j++) b.box(0.6, 1.4 + j * 0.98, 0.37, 1.2, 0.08, 0.06, WOOD, { ao: 0 }); b.box(1.17, 1.4, 0.36, 0.08, 4, 0.06, WOOD, { ao: 0 }); } }).geometry;
  const mg = new THREE.Group(); W.mill.m.decompose(mg.position, mg.quaternion, mg.scale); mg.add(sails); W.group.add(mg); W.sails = sails;
  // clock hands
  W.hands = []; for (let i = 0; i < 4; i++) for (const [len, w] of [[0.95, 0.1], [0.62, 0.14]]) { const h = one((b) => b.box(0, -0.1, 0, w, len + 0.1, 0.05, '#5a3426', { ao: 0 })); const g = new THREE.Group(); W.clockHands.clone().multiply(new THREE.Matrix4().makeRotationY(i * Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(0, 13, W.clockW / 2 + 0.24))).decompose(g.position, g.quaternion, g.scale); g.add(h); W.group.add(g); W.hands.push({ h, hour: len < 0.9 }); }
  // the Great Toaster: enamel, chrome, and an expression
  const T = new THREE.Group(); W.toaster.decompose(T.position, T.quaternion, T.scale); W.group.add(T); W.toasterGroup = T;
  const enamel = patch(new THREE.MeshPhysicalMaterial({ color: '#8fd0bd', roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.15 }), { key: 'enamel' });
  const chrome = patch(new THREE.MeshStandardMaterial({ color: '#e9edf2', roughness: 0.18, metalness: 0.92 }), { key: 'chrome' });
  const sq = (e, w = 32, h = 22) => { const g = new THREE.SphereGeometry(1, w, h), p = g.attributes.position, f = (x) => Math.sign(x) * Math.pow(Math.abs(x), e); for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)), f(p.getY(i)), f(p.getZ(i))); g.computeVertexNormals(); return g; };
  const add = (g, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.scale.set(sx, sy, sz); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; T.add(q); return q; };
  const body = sq(0.35); add(body, enamel, 0, 6, 0, 8.6, 4.75, 4.7); add(body, chrome, 0, 1.75, 0, 8.75, 0.5, 4.85); add(body, chrome, 0, 10.55, 0, 7.1, 0.42, 3.4);
  // ears, obviously
  const earG = new THREE.ConeGeometry(1, 1, 24, 1); for (const q of [-1, 1]) { add(earG, enamel, q * 5.7, 11.6, 0, 1.7, 3.4, 1.0, 0, 0, -q * 0.2); add(earG, new THREE.MeshLambertMaterial({ color: '#f2a79c' }), q * 5.66, 11.35, 0.32, 1.15, 2.5, 0.8, 0, 0, -q * 0.2); }
  W.heat = { value: 0 };
  const hot = new THREE.ShaderMaterial({ uniforms: { uHeat: W.heat, uTime: U.uTime }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vP; uniform float uHeat, uTime; void main(){ float w = .7 + .3 * sin(vP.x * 60.); vec3 c = mix(vec3(.05, .035, .04), vec3(2.4, .75, .16) * (.85 + .15 * sin(uTime * 7. + vP.x * 5.)), uHeat * w); gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const bx = new THREE.BoxGeometry(1, 1, 1); for (const z of [-1.35, 1.35]) add(bx, hot, 0, 10.72, z, 10.5, 0.56, 1.35);
  const eyeR = new THREE.CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2);
  W.toastEyes = { value: 0 };
  const glowEye = new THREE.ShaderMaterial({ uniforms: { uOn: W.toastEyes, uTime: U.uTime, uCharge: W.heat }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vP; uniform float uOn, uTime, uCharge; void main(){ vec2 p = vP.xy; float r = length(p); vec3 off = mix(vec3(.13, .16, .2), vec3(.25, .3, .34), smoothstep(.2, 1., p.y + .4)); vec3 on = mix(vec3(1.5, 1., .3), vec3(.9, .42, .08), smoothstep(.2, .95, r)); vec3 c = mix(off, on, uOn); float slit = length(p / vec2(mix(.16, .5, uCharge), .72)); c = mix(vec3(.05, .03, .04), c, smoothstep(.92, 1.02, slit)); float lid = mix(.12, 1.3, uOn) - p.x * p.x * .3; c = mix(c, vec3(.36, .62, .55) * .7, smoothstep(lid - .03, lid + .03, p.y)); c = mix(c, vec3(.1, .08, .1), smoothstep(.93, .97, r)); gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  for (const q of [-1, 1]) { add(eyeR, chrome, q * 3.7, 6.7, 4.55, 1.75, 1.75, 0.5); add(eyeR, glowEye, q * 3.7, 6.7, 4.65, 1.5, 1.5, 0.5); }
  add(sq(0.8, 16, 12), new THREE.MeshLambertMaterial({ color: '#ef8f8a' }), 0, 5.35, 4.75, 0.7, 0.45, 0.35);
  const smile = new THREE.TorusGeometry(0.8, 0.1, 8, 20, Math.PI); for (const q of [-1, 1]) add(smile, chrome, q * 0.8, 4.7, 4.75, 1, 1, 1, 0, 0, Math.PI);
  const wh = new THREE.CylinderGeometry(0.07, 0.04, 4.4, 8); for (const q of [-1, 1]) for (let i = 0; i < 3; i++) add(wh, chrome, q * 4.6, 5.0 - i * 0.55, 5.15, 1, 1, 1, 0, 0, q * (Math.PI / 2 + 0.1 - i * 0.13));
  W.lever = add(sq(0.5, 16, 12), new THREE.MeshLambertMaterial({ color: '#c8364a' }), 9.1, 8.4, 0, 0.8, 0.4, 1.1); add(bx, chrome, 8.55, 6.2, 0, 0.2, 5.4, 0.5);
}

/** Per-frame motion of the scenery. */
export function tickWorld(W, dt, time, state) {
  const e = state.eye, k = state.detail ?? 1;
  for (const f of W.far) f.m.visible = Math.hypot(e.x - f.c.x, e.y - f.c.y, e.z - f.c.z) - f.r < f.d * (f.d < 200 ? k : 1);
  const lit = state.lit;
  W.sailV = lerp(W.sailV || 0.25, lit[1] ? 1.5 : 0.22, 1 - Math.exp(-dt * 0.6)); W.sails.rotation.z -= W.sailV * dt;
  for (const { h, hour } of W.hands) h.rotation.z = -(lit[4] ? time * (hour ? 0.05 : 0.6) : hour ? 2.2 : 0.4);
  W.dynamos.forEach((d, i) => {
    const c = state.charge[i] || 0; d.spin = lerp(d.spin || 0, lit[i] ? 7 : c * 26, 1 - Math.exp(-dt * 3)); if (d.rotor) d.rotor.rotation.y += d.spin * dt;
    d.beamU.uCharge.value = c; const want = lit[i] || (i === 5 && !state.finaleOpen) ? 0 : 1; d.beamU.uK.value = lerp(d.beamU.uK.value, want, 1 - Math.exp(-dt * 2)); d.beam.visible = d.beamU.uK.value > 0.01;
  });
}
