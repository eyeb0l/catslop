// The cat is sculpted, not assembled: a couple of dozen ellipsoids and tapered
// capsules are blended as a signed distance field, meshed with surface nets,
// and skinned automatically from the distance to each bone's own shapes.
import * as THREE from 'three';
import { clamp, lerp, smooth, noise3 } from './util.js';

/** Rest positions of every bone, in cat space: y up, nose towards +z, paws at y = 0. */
export const REST = {
  hips: [0, 0.47, -0.26], spine: [0, 0.49, -0.02], chest: [0, 0.48, 0.22], neck: [0, 0.59, 0.35], head: [0, 0.73, 0.45],
  earL: [0.125, 0.86, 0.42], earR: [-0.125, 0.86, 0.42],
  tail0: [0, 0.53, -0.42], tail1: [0, 0.53, -0.525], tail2: [0, 0.53, -0.63], tail3: [0, 0.53, -0.735],
  tail4: [0, 0.53, -0.84], tail5: [0, 0.53, -0.945], tail6: [0, 0.53, -1.05],
  flUp: [0.11, 0.42, 0.22], flLo: [0.115, 0.24, 0.17], flPaw: [0.115, 0.035, 0.25],
  frUp: [-0.11, 0.42, 0.22], frLo: [-0.115, 0.24, 0.17], frPaw: [-0.115, 0.035, 0.25],
  blUp: [0.12, 0.42, -0.26], blLo: [0.135, 0.25, -0.17], blMeta: [0.125, 0.13, -0.33], blPaw: [0.125, 0.035, -0.25],
  brUp: [-0.12, 0.42, -0.26], brLo: [-0.135, 0.25, -0.17], brMeta: [-0.125, 0.13, -0.33], brPaw: [-0.125, 0.035, -0.25],
};
export const BONES = Object.keys(REST);
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));

// --- distance field -------------------------------------------------------
const E = (bone, x, y, z, rx, ry, rz) => ({ t: 0, bone: B[bone], x, y, z, rx, ry, rz });
const C = (bone, a, b, r1, r2) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  return { t: 1, bone: B[bone], x: a[0], y: a[1], z: a[2], dx: d[0], dy: d[1], dz: d[2], l2: d[0] ** 2 + d[1] ** 2 + d[2] ** 2, r1, r2 };
};

function sculpt({ fat = 1, head = 1 }) {
  const f = fat, f2 = lerp(1, fat, 0.45);
  const g = [];
  g.push({ k: 0.1, j: 0, p: [
    E('hips', 0, 0.465, -0.27, 0.148 * f, 0.158 * f2, 0.19),
    E('spine', 0, 0.455, -0.03, 0.142 * f, 0.15 * f, 0.23),
    E('chest', 0, 0.465, 0.2, 0.14 * f, 0.172 * f2, 0.18),
    C('neck', [0, 0.52, 0.27], [0, 0.67, 0.41], 0.125 * f2, 0.108),
  ] });
  const [hx, hy, hz] = REST.head, s = head;
  g.push({ k: 0.045, j: 0.05, p: [
    E('head', hx, hy + 0.012, hz, 0.212 * s, 0.176 * s, 0.186 * s),
    E('head', 0.098 * s, hy - 0.055, hz + 0.055, 0.108 * s, 0.092 * s, 0.108 * s),
    E('head', -0.098 * s, hy - 0.055, hz + 0.055, 0.108 * s, 0.092 * s, 0.108 * s),
    E('head', 0.036 * s, hy - 0.062 * s, hz + 0.165 * s, 0.05, 0.04, 0.046),
    E('head', -0.036 * s, hy - 0.062 * s, hz + 0.165 * s, 0.05, 0.04, 0.046),
    E('head', 0, hy - 0.1 * s, hz + 0.135 * s, 0.045, 0.034, 0.045),
  ] });
  for (const [n, q] of [['l', 1], ['r', -1]]) {
    const R = (b) => REST[b + ''];
    const u = R(`f${n}Up`), l = R(`f${n}Lo`);
    g.push({ k: 0.03, j: 0.06, p: [
      C(`f${n}Up`, u, l, 0.076, 0.056),
      C(`f${n}Lo`, l, [q * 0.115, 0.07, 0.21], 0.054, 0.046),
      E(`f${n}Paw`, q * 0.116, 0.042, 0.248, 0.06, 0.043, 0.076),
    ] });
    const bu = R(`b${n}Up`), bl = R(`b${n}Lo`), bm = R(`b${n}Meta`);
    g.push({ k: 0.03, j: 0.06, p: [
      C(`b${n}Up`, [q * 0.105, 0.41, -0.27], bl, 0.118, 0.07),
      C(`b${n}Lo`, bl, bm, 0.062, 0.042),
      C(`b${n}Meta`, bm, [q * 0.125, 0.05, -0.28], 0.043, 0.042),
      E(`b${n}Paw`, q * 0.126, 0.041, -0.245, 0.06, 0.042, 0.082),
    ] });
  }
  const tail = [];
  for (let i = 0; i < 7; i++) {
    const a = REST[`tail${i}`];
    const r = (t) => lerp(0.05, 0.046, t) + 0.012 * Math.sin(clamp(t) * Math.PI) - (t > 0.93 ? 0.012 : 0);
    tail.push(C(`tail${i}`, i ? a : [0, 0.52, -0.38], [0, 0.53, a[2] - 0.105], r(i / 7), r((i + 1) / 7)));
  }
  g.push({ k: 0.015, j: 0.05, p: tail });
  return g;
}

function dPrim(p, x, y, z) {
  if (p.t === 0) {
    const a = (x - p.x) / p.rx, b = (y - p.y) / p.ry, c = (z - p.z) / p.rz;
    const k0 = Math.sqrt(a * a + b * b + c * c);
    const a2 = a / p.rx, b2 = b / p.ry, c2 = c / p.rz;
    const k1 = Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2);
    return k1 < 1e-6 ? -Math.min(p.rx, p.ry, p.rz) : (k0 * (k0 - 1)) / k1;
  }
  const px = x - p.x, py = y - p.y, pz = z - p.z;
  const t = clamp((px * p.dx + py * p.dy + pz * p.dz) / p.l2);
  const ax = px - p.dx * t, ay = py - p.dy * t, az = pz - p.dz * t;
  return Math.sqrt(ax * ax + ay * ay + az * az) - lerp(p.r1, p.r2, t);
}
const smin = (a, b, k) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
function field(groups, x, y, z) {
  let d = 1e9;
  for (const g of groups) {
    let e = 1e9;
    for (const p of g.p) e = e === 1e9 ? dPrim(p, x, y, z) : smin(e, dPrim(p, x, y, z), g.k);
    d = d === 1e9 ? e : smin(d, e, g.j);
  }
  return d;
}

// --- surface nets ---------------------------------------------------------
function mesh(groups, h) {
  const lo = [-0.4, -0.03, -1.24], hi = [0.4, 1.0, 0.74];
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / h) + 1);
  const [nx, ny, nz] = n;
  const F = new Float32Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let q = 0; q < nx; q++, i++) {
    F[i] = field(groups, lo[0] + q * h, lo[1] + j * h, lo[2] + k * h);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const P = [], I = [];
  const at = (q, j, k) => q + nx * (j + ny * k);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let q = 0; q < nx - 1; q++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const v = (a, b, d) => F[at(q + a, j + b, k + d)];
    const edge = (a0, b0, c0, a1, b1, c1) => {
      const f0 = v(a0, b0, c0), f1 = v(a1, b1, c1);
      if ((f0 < 0) === (f1 < 0)) return;
      const t = f0 / (f0 - f1);
      sx += a0 + (a1 - a0) * t; sy += b0 + (b1 - b0) * t; sz += c0 + (c1 - c0) * t; c++;
    };
    edge(0, 0, 0, 1, 0, 0); edge(0, 1, 0, 1, 1, 0); edge(0, 0, 1, 1, 0, 1); edge(0, 1, 1, 1, 1, 1);
    edge(0, 0, 0, 0, 1, 0); edge(1, 0, 0, 1, 1, 0); edge(0, 0, 1, 0, 1, 1); edge(1, 0, 1, 1, 1, 1);
    edge(0, 0, 0, 0, 0, 1); edge(1, 0, 0, 1, 0, 1); edge(0, 1, 0, 0, 1, 1); edge(1, 1, 0, 1, 1, 1);
    if (!c) continue;
    id[at(q, j, k)] = P.length / 3;
    P.push(lo[0] + (q + sx / c) * h, lo[1] + (j + sy / c) * h, lo[2] + (k + sz / c) * h);
  }
  const quad = (a, b, c, d, flip) => { if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let q = 1; q < nx - 1; q++) {
    const s = F[at(q, j, k)] < 0;
    if (s !== F[at(q + 1, j, k)] < 0) quad(id[at(q, j - 1, k - 1)], id[at(q, j, k - 1)], id[at(q, j, k)], id[at(q, j - 1, k)], !s);
    if (s !== F[at(q, j + 1, k)] < 0) quad(id[at(q - 1, j, k - 1)], id[at(q - 1, j, k)], id[at(q, j, k)], id[at(q, j, k - 1)], !s);
    if (s !== F[at(q, j, k + 1)] < 0) quad(id[at(q - 1, j - 1, k)], id[at(q, j - 1, k)], id[at(q, j, k)], id[at(q - 1, j, k)], !s);
  }
  return { P, I };
}

/** Curved, cupped ears as two sheets joined at the rim. */
function ear(side, headScale, out) {
  const NU = 8, NV = 9, base = REST[side > 0 ? 'earL' : 'earR'], bone = B[side > 0 ? 'earL' : 'earR'];
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(base[0] * headScale, REST.head[1] + (base[1] - REST.head[1]) * headScale, base[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, side * 0.3, -side * 0.33)), new THREE.Vector3(1, 1, 1));
  const v = new THREE.Vector3(), start = out.P.length / 3;
  for (let sheet = 0; sheet < 2; sheet++) for (let i = 0; i <= NV; i++) for (let j = 0; j <= NU; j++) {
    const t = i / NV, u = (j / NU) * 2 - 1, open = 1 - t;
    const w = 0.004 + 0.098 * Math.pow(open, 0.72) * (1 + 0.12 * Math.sin(t * Math.PI));
    const bow = Math.sqrt(Math.max(0, 1 - u * u));
    const depth = sheet ? -0.068 * bow * Math.pow(open, 0.6) - 0.004 : -0.034 * bow * Math.pow(open, 0.7);
    v.set(u * w + side * 0.012 * t * t, -0.045 + t * 0.205, depth + 0.012 * open - 0.018 * t * t).applyMatrix4(m);
    out.P.push(v.x, v.y, v.z);
    out.ear.push({ inner: !sheet && Math.abs(u) < 0.8 && t < 0.86 ? 1 : 0, tip: t, bone });
  }
  const row = NU + 1, sheetN = row * (NV + 1);
  for (let sheet = 0; sheet < 2; sheet++) for (let i = 0; i < NV; i++) for (let j = 0; j < NU; j++) {
    const a = start + sheet * sheetN + i * row + j, b = a + 1, c = a + row, d = c + 1;
    if (sheet) out.I.push(a, c, b, b, c, d); else out.I.push(a, b, c, b, d, c);
  }
}

const cache = new Map();
/** Shared skinned geometry (no colours). shape: {cell, fat, head} */
export function catGeometry(shape = {}) {
  const { cell = 0.02, fat = 1, head = 1 } = shape;
  const key = `${cell}|${fat}|${head}`;
  if (cache.has(key)) return cache.get(key);
  const groups = sculpt({ fat, head });
  const m = mesh(groups, cell);
  const nb = m.P.length / 3;
  m.ear = [];
  ear(1, head, m); ear(-1, head, m);
  const n = m.P.length / 3;
  const pos = new Float32Array(m.P), nor = new Float32Array(n * 3);
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), fur = new Float32Array(n);
  const prims = groups.flatMap((g) => g.p);
  const dist = new Float32Array(BONES.length);
  const e = 0.004;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (i >= nb) { si[i * 4] = m.ear[i - nb].bone; sw[i * 4] = 1; fur[i] = m.ear[i - nb].inner ? 0 : 0.3; continue; }
    const gx = field(groups, x + e, y, z) - field(groups, x - e, y, z);
    const gy = field(groups, x, y + e, z) - field(groups, x, y - e, z);
    const gz = field(groups, x, y, z + e) - field(groups, x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    nor[i * 3] = gx / l; nor[i * 3 + 1] = gy / l; nor[i * 3 + 2] = gz / l;
    dist.fill(1e9);
    for (const p of prims) dist[p.bone] = Math.min(dist[p.bone], dPrim(p, x, y, z));
    let min = 1e9;
    for (const d of dist) min = Math.min(min, d);
    const w = [...dist].map((d, b) => [Math.exp(-(d - min) / 0.026), b]).sort((a, b) => b[0] - a[0]).slice(0, 4);
    const sum = w.reduce((a, q) => a + q[0], 0);
    w.forEach((q, j) => { si[i * 4 + j] = q[1]; sw[i * 4 + j] = q[0] / sum; });
    // Fluffy cheeks, bib and tail; short on the face and feet.
    const face = smooth(0.08, 0.2, z - REST.head[2]) * smooth(0.6, 0.66, y);
    const cheek = Math.exp(-(((Math.abs(x) - 0.19) / 0.06) ** 2) - ((y - 0.66) / 0.07) ** 2 - ((z - 0.47) / 0.1) ** 2);
    const bib = Math.exp(-((x / 0.12) ** 2) - ((y - 0.5) / 0.12) ** 2 - ((z - 0.38) / 0.09) ** 2);
    const paw = 1 - smooth(0.05, 0.16, y);
    const tail = smooth(-0.55, -0.8, z);
    fur[i] = clamp(0.75 - face * 0.72 - paw * 0.5 + cheek * 0.8 + bib * 0.7 + tail * 0.6, 0.04, 1.6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(m.I);
  // The ears have no field: take their normals from the triangles.
  const tmp = g.clone(); tmp.computeVertexNormals();
  nor.set(tmp.attributes.normal.array.subarray(nb * 3), nb * 3);
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setAttribute('aFur', new THREE.BufferAttribute(fur, 1));
  g.userData = { earStart: nb, ear: m.ear, head };
  cache.set(key, g);
  return g;
}

// --- coats ----------------------------------------------------------------
const c = (hex) => new THREE.Color(hex);
export const COATS = {
  crumpet: { label: 'Marmalade', base: c('#e8862f'), dark: c('#b04f12'), pale: c('#fff0da'), pattern: 'tabby', eye: '#7ed27a', nose: '#e9807a' },
  tuxedo: { label: 'Black Tie', base: c('#24222b'), dark: c('#17151c'), pale: c('#fbf6ee'), pattern: 'tuxedo', eye: '#f3cf4c', nose: '#4a3a40' },
  calico: { label: 'Tortilla', base: c('#fbf1e2'), dark: c('#35292a'), pale: c('#fffaf2'), alt: c('#e0812f'), pattern: 'patch', eye: '#9fd36b', nose: '#f0a09a' },
  siamese: { label: 'Toasted', base: c('#f2dfc2'), dark: c('#4b342b'), pale: c('#fbeedb'), pattern: 'point', eye: '#6fc4ff', nose: '#5b3f38' },
  grey: { label: 'Burnt Bit', base: c('#7d8496'), dark: c('#4a5064'), pale: c('#d9dce6'), pattern: 'tabby', eye: '#ffc34d', nose: '#8f6a72' },
  cow: { label: 'Milk Jug', base: c('#fdf8ef'), dark: c('#2a262c'), pale: c('#ffffff'), alt: c('#2a262c'), pattern: 'patch', eye: '#8fd0c0', nose: '#f0a3a0' },
  void: { label: 'The Void', base: c('#1a1722'), dark: c('#120f19'), pale: c('#221d2c'), pattern: 'plain', eye: '#ffe14a', nose: '#2b2330' },
  cream: { label: 'Custard', base: c('#f7d79b'), dark: c('#e3ae62'), pale: c('#fff6e2'), pattern: 'tabby', eye: '#7cc7d6', nose: '#ee9a90' },
  brown: { label: 'Wholemeal', base: c('#9a7350'), dark: c('#4d3524'), pale: c('#ead3b4'), pattern: 'tabby', eye: '#c3d95a', nose: '#c0716a' },
};

/** Per-vertex colours for one coat on one geometry. */
export function paint(geo, coat) {
  const p = geo.attributes.position.array, nr = geo.attributes.normal.array, n = p.length / 3;
  const { earStart, ear: ears, head } = geo.userData;
  const out = new Float32Array(n * 3), col = new THREE.Color(), pink = c('#f2a79c');
  if (coat.pattern === 'plain') pink.set('#4a3246');
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], ny = nr[i * 3 + 1];
    const ax = Math.abs(x);
    const hy = (y - REST.head[1]) / head, hz = (z - REST.head[2]) / head, hx = ax / head;
    const isHead = smooth(0.58, 0.66, y) * smooth(0.2, 0.3, z);
    const isTail = smooth(-0.44, -0.52, z) * (y > 0.4 ? 1 : 0);
    const isLeg = 1 - smooth(0.2, 0.34, y);
    const wob = (noise3(x * 7 + 4, y * 7, z * 7) - 0.5);
    const fine = (noise3(x * 60, y * 60, z * 60) - 0.5) * 0.1;
    // Where white fur grows: muzzle, bib, belly, socks, tail tip.
    const muzzle = isHead * smooth(0.12, 0.07, Math.hypot(hx * 0.95, (hy + 0.085) * 1.1, Math.max(0, 0.14 - hz) * 1.2) + wob * 0.03);
    const blaze = isHead * smooth(0.034, 0.016, hx + Math.max(0, hy) * 0.14 + wob * 0.02) * smooth(0.06, 0.12, hz) * smooth(0.17, 0.1, hy);
    const bib = (1 - isHead) * smooth(0.24, 0.32, z + wob * 0.05) * smooth(0.14, 0.09, ax + Math.max(0, y - 0.6)) * smooth(0.68, 0.6, y);
    const belly = (1 - isTail) * smooth(-0.45, -0.85, ny) * smooth(0.22, 0.3, y) * (1 - isHead);
    const sock = 1 - smooth(0.085, 0.115, y + wob * 0.05);
    let white = 0;
    if (i >= earStart) {
      const e = ears[i - earStart];
      col.copy(coat.pattern === 'point' || coat.pattern === 'tuxedo' ? coat.dark : coat.base);
      if (coat.pattern === 'patch') col.copy(x > 0 ? coat.alt : coat.dark);
      if (coat.pattern === 'tabby') col.lerp(coat.dark, e.tip * 0.55);
      if (e.inner) col.copy(pink).multiplyScalar(0.8 + 0.25 * e.tip);
    } else {
      col.copy(coat.base);
      if (coat.pattern === 'tabby') {
        let s = 0;
        const back = smooth(0.36, 0.5, y);
        const body = Math.sin(z * 44 + Math.sin(y * 14 + x * 5) * 0.8 + wob * 5) * 0.5 + 0.5;
        s = smooth(0.5, 0.85, body) * back * (1 - isHead) * (1 - isTail);
        s = Math.max(s, smooth(0.045, 0.02, ax) * smooth(0.5, 0.6, y) * (1 - isHead) * (1 - isTail) * 0.9);
        s = Math.max(s, isTail * smooth(0.35, 0.75, Math.sin(z * 52) * 0.5 + 0.5));
        s = Math.max(s, isLeg * smooth(0.55, 0.85, Math.sin(y * 78 + wob * 3) * 0.5 + 0.5) * 0.85);
        // The "M" every tabby wears, and cheek stripes.
        const brow = isHead * smooth(0.055, 0.1, hy) * smooth(-0.05, 0.05, hz);
        s = Math.max(s, brow * smooth(0.35, 0.8, Math.cos(hx * 82) * 0.5 + 0.5) * smooth(0.13, 0.09, hx));
        const cheek = isHead * smooth(0.135, 0.17, hx) * smooth(0.09, -0.02, hy);
        s = Math.max(s, cheek * smooth(0.4, 0.8, Math.sin(hy * 88 + hz * 20) * 0.5 + 0.5));
        col.lerp(coat.dark, clamp(s) * 0.82);
        white = Math.max(muzzle, blaze * 0.9, bib, belly * 0.8, sock, isTail * smooth(-1.04, -1.09, z + wob * 0.05));
      } else if (coat.pattern === 'tuxedo') {
        white = Math.max(muzzle, blaze, bib, belly, sock, isTail * smooth(-1.06, -1.1, z));
      } else if (coat.pattern === 'patch') {
        const a = noise3(x * 5.2 + 11.3, y * 4.2 + 3, z * 4.6 + 2.2), b = noise3(x * 4.4 - 7.1, y * 5 + 9, z * 4.2 - 4);
        if (a > 0.56) col.copy(coat.alt); else if (b > 0.6) col.copy(coat.dark);
        if (isHead > 0.5 && hy > 0.0 && ax > 0.035) col.copy(x > 0 ? coat.alt : coat.dark);
        white = Math.max(muzzle, sock, bib);
      } else if (coat.pattern === 'point') {
        const mask = isHead * smooth(0.2, 0.1, Math.hypot(hx, hy + 0.03, Math.max(0, 0.16 - hz)) + wob * 0.05);
        const m = Math.max(mask, isTail * smooth(-0.46, -0.62, z), 1 - smooth(0.1, 0.3, y + wob * 0.06));
        col.lerp(coat.dark, m * 0.92);
        white = belly * 0.5;
      }
      col.lerp(coat.pale, clamp(white));
    }
    const k = 1 + fine;
    out[i * 3] = col.r * k; out[i * 3 + 1] = col.g * k; out[i * 3 + 2] = col.b * k;
  }
  return new THREE.BufferAttribute(out, 3);
}
