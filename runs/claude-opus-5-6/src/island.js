// The shape of Upper Crust: a cinnamon roll. One lane starts at the quay and
// winds inwards and upwards for three turns to the summit, so everything on the
// island can be placed with two numbers: T (turns along the lane) and s (0 at
// the outer edge, 1 against the inner cliff).
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, noise2 } from './util.js';

export const STEP = 11, TURNS = 3, SUMMIT = STEP * TURNS;
export const edge = (T) => 90 - 26.5 * T + 2.25 * T * T;
export const laneY = (T) => STEP * Math.min(T, TURNS);
const bump = (x, z) => (noise2(x * 0.11 + 9, z * 0.11) - 0.5) * 0.7;

/** World position of (T, s), h above the ground. */
export function at(T, s, h = 0, out = new THREE.Vector3()) {
  const r = lerp(edge(T), edge(T + 1), s), a = T * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
  return out.set(x, groundY(x, z, T) + h, z);
}
const lipFade = (r, T) => smooth(0, 2.5, edge(T) - r) * smooth(0.2, 2.5, r - edge(T + 1));
function groundY(x, z, T) {
  if (T >= TURNS) return SUMMIT;
  return laneY(T) + bump(x, z) * lipFade(Math.hypot(x, z), T) * smooth(0, 0.02, T);
}
/** Which lane is under (x, z)? Returns T, or -1 off the island. */
export function laneAt(x, z) {
  const r = Math.hypot(x, z); let a = Math.atan2(z, x) / TAU; if (a < 0) a += 1;
  if (r > edge(a)) return -1;
  for (let k = 0; k < 4; k++) if (r > edge(k + a + 1)) return k + a;
  return 3 + a;
}
export function heightAt(x, z) { const T = laneAt(x, z); return T < 0 ? -30 : groundY(x, z, T); }
export const sAt = (x, z, T) => clamp((edge(T) - Math.hypot(x, z)) / (edge(T) - edge(T + 1)));
/** Matrix at (T, s): local +z points away from the island's centre, +x back down the lane. */
export function frame(T, s, h = 0, ry = 0) {
  const p = at(T, s, h);
  return new THREE.Matrix4().makeRotationY(Math.PI / 2 - T * TAU + ry).setPosition(p);
}
/** Heading (yaw) that faces up the lane. */
export const upLane = (T) => { const a = T * TAU; return Math.atan2(-Math.sin(a), Math.cos(a)); };

// Districts: where they are, what they cost to wind, how far their light reaches.
export const DISTRICTS = [
  { id: 'quay', name: 'Crust Quay', T: 0.075, s: 0.5, need: 1.6, reach: 42 },
  { id: 'rye', name: 'Rye Fields', T: 0.46, s: 0.8, need: 2.8, reach: 60 },
  { id: 'market', name: 'Jam Market', T: 0.93, s: 0.5, need: 3.2, reach: 44 },
  { id: 'chimney', name: 'Chimney Rise', T: 1.47, s: 0.74, need: 3.8, reach: 52 },
  { id: 'clock', name: 'Old Crumb', T: 2.16, s: 0.5, need: 4.5, reach: 40 },
  { id: 'toaster', name: 'The Great Toaster', T: 4, s: 1, need: 16, reach: 130 },
];
export const ROAD = [0.37, 0.63];

const col = (h) => new THREE.Color(h);
const PAL = { grassA: col('#a7b653'), grassB: col('#7fa050'), grassC: col('#c9bd62'), road: col('#dcb583'), rye: col('#d8a13f'), pave: col('#e3cba4'), pave2: col('#c99a72'), crustA: col('#efbd74'), crustB: col('#c17c3a'), crustC: col('#7d4524'), swirl: col('#6b3516') };

export function groundColour(x, z, T, s, out) {
  const n = noise2(x * 0.09, z * 0.09), n2 = noise2(x * 0.45 + 40, z * 0.45);
  out.copy(PAL.grassA).lerp(PAL.grassB, smooth(0.35, 0.7, n)).lerp(PAL.grassC, smooth(0.55, 0.8, n2) * 0.6);
  if (T > 0.29 && T < 0.64) out.lerp(PAL.rye, smooth(0.29, 0.33, T) * smooth(0.64, 0.6, T) * 0.65);
  const w = 0.012 * (n2 - 0.5) * 2;
  const road = smooth(ROAD[0] - 0.02 + w, ROAD[0] + 0.015 + w, s) * smooth(ROAD[1] + 0.02 + w, ROAD[1] - 0.015 + w, s) * (T < TURNS ? 1 : 0);
  out.lerp(PAL.road, road);
  const plaza = plazaAt(x, z);
  if (plaza > 0) out.lerp(plaza > 1.5 ? PAL.pave2 : PAL.pave, Math.min(1, plaza));
  if (T >= TURNS) { const r = Math.hypot(x, z); out.lerp(r % 5 < 2.5 ? PAL.pave : PAL.pave2, smooth(19.5, 18, r)); }
  return out.multiplyScalar(0.94 + n2 * 0.12);
}
const PLAZAS = [[0.075, 0.5, 10], [0.93, 0.5, 9], [1.47, 0.5, 6], [2.16, 0.5, 7.5]].map(([T, s, r]) => { const p = at(T, s); return [p.x, p.z, r]; });
export function plazaAt(x, z) {
  let v = 0;
  for (const [px, pz, r] of PLAZAS) { const d = Math.hypot(x - px, z - pz); if (d < r + 1) v = Math.max(v, d % 3.2 < 0.8 && d < r ? 2 : smooth(r + 1, r - 0.5, d)); }
  return v;
}

/** The land itself: lane, cliffs, crust. Returns {geometry, solid(add)}. */
export function buildTerrain(collider, TAG) {
  const S = [0, 0.02, 0.05, 0.1, 0.16, 0.22, 0.28, 0.33, 0.355, 0.385, 0.44, 0.5, 0.56, 0.615, 0.645, 0.68, 0.73, 0.79, 0.85, 0.9, 0.95, 0.985, 1];
  const P = [], C = [], I = [], tags = [], c = new THREE.Color(), v = new THREE.Vector3();
  const seg = (T) => 1.35 / (TAU * edge(T)); // even spacing along the lane
  const Ts = [0]; while (Ts[Ts.length - 1] < TURNS) Ts.push(Math.min(TURNS, Ts[Ts.length - 1] + seg(Ts[Ts.length - 1])));
  const push = (x, y, z) => { P.push(x, y, z); C.push(c.r, c.g, c.b); return P.length / 3 - 1; };
  const crust = (k, x, y, z) => { // k: 0 at the top of a cliff, 1 at its foot
    const n = noise2(Math.atan2(z, x) * 30, y * 0.8), band = Math.sin(y * 2.2 + noise2(x * 0.15, z * 0.15) * 7);
    c.copy(PAL.crustA).lerp(PAL.crustB, smooth(0, 0.35, k)).lerp(PAL.crustC, smooth(0.35, 1.05, k + (n - 0.5) * 0.5));
    c.lerp(PAL.swirl, smooth(0.55, 0.95, band) * 0.55);
  };
  const tri = (a, b, d, tag) => { I.push(a, b, d); tags.push(tag); };
  const strip = (A, B, tag) => { for (let i = 0; i < A.length - 1; i++) { const t = typeof tag === 'function' ? tag(i) : tag; tri(A[i], A[i + 1], B[i], t); tri(B[i], A[i + 1], B[i + 1], t); } };
  // lanes
  let prev = null;
  for (const T of Ts) {
    const row = S.map((s) => { at(T, s, 0, v); groundColour(v.x, v.z, T, s, c); return push(v.x, v.y, v.z); });
    if (prev) strip(prev, row, (i) => (S[i] >= 0.35 && S[i] < 0.64 ? TAG.stone : TAG.grass));
    prev = row;
  }
  // cliffs between one turn and the next
  prev = null;
  for (const T of Ts) {
    const a = T * TAU, y0 = laneY(T), y1 = laneY(T + 1), r = edge(T + 1), H = y1 - y0, row = [];
    for (let j = 0; j <= 7; j++) {
      const k = j / 7, y = lerp(y0 - 0.2, y1, k), bul = Math.sin(k * Math.PI) * 0.5 + (1 - k) * 0.9 + (noise2(a * 26, k * 4) - 0.5) * 0.9 * Math.sin(k * Math.PI);
      const rr = r + bul * clamp(H / 6); const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      crust(1 - k * clamp(H / 11 + 0.2), x, y, z); row.push(push(x, y, z));
    }
    if (prev) strip(prev, row, TAG.stone);
    prev = row;
  }
  // the outer crust, down into the cloud
  prev = null;
  const rim = (a, r, y0) => {
    const row = [];
    for (let j = 0; j <= 9; j++) {
      const k = j / 9, y = lerp(y0, -20, k), rr = r + (Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.6) * 1.7 - k * k * 13 + (noise2(a * 22, k * 6) - 0.5) * 2.2 * smooth(0, 0.25, k));
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr; crust(k * 1.3, x, y, z); row.push(push(x, y, z));
    }
    return row;
  };
  for (const T of Ts) { if (T > 1) break; const row = rim(T * TAU, edge(T), laneY(T)); if (prev) strip(row, prev, TAG.stone); prev = row; }
  { const row = rim(TAU, edge(1), laneY(1)); strip(row, prev, TAG.stone); }
  // the cut end of the roll, behind the quay
  prev = null;
  for (let i = 0; i <= 14; i++) {
    const r = lerp(edge(1) - 0.5, edge(0) + (i === 14 ? 0 : 0), i / 14), row = [];
    for (let j = 0; j <= 9; j++) {
      const k = j / 9, y = lerp(0, -20, k), out = Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.6) * 1.2 - k * k * 6;
      const rr = i === 14 ? r + (Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.6) * 1.7 - k * k * 13 + (noise2(0, k * 6) - 0.5) * 2.2 * smooth(0, 0.25, k)) : r;
      crust(k * 1.3, r, y, k * 9); if (Math.abs(((r * 0.16 + k * 1.2) % 1) - 0.5) < 0.12) c.copy(PAL.swirl);
      row.push(push(rr, y, i === 14 ? 0 : -out));
    }
    if (prev) strip(prev, row, TAG.stone);
    prev = row;
  }
  // summit
  const rings = [0, 0.2, 0.4, 0.6, 0.72, 0.8, 0.88, 0.94, 1]; prev = null;
  for (const T of [2, ...Ts.filter((t) => t > 2.001)]) {
    const a = T * TAU, R = edge(T + 1);
    const row = rings.map((k) => { const x = Math.cos(a) * R * k, z = Math.sin(a) * R * k; groundColour(x, z, 3.5, 0, c); return push(x, SUMMIT, z); });
    if (prev) strip(row, prev, TAG.stone);
    prev = row;
  }
  // lanes and cliffs wind the other way: fix any triangle that faces wrong
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), p0 = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < I.length; i += 3) {
    p0.fromArray(P, I[i] * 3); e1.fromArray(P, I[i + 1] * 3).sub(p0); e2.fromArray(P, I[i + 2] * 3).sub(p0); n.crossVectors(e1, e2);
    const flat = Math.abs(n.y) > n.length() * 0.75;
    const isEnd = p0.z < 0.05 && p0.z > -8 && p0.x > 60 && p0.y < 0.01 && Math.abs(n.z) > n.length() * 0.5;
    const bad = isEnd ? n.z > 0 : flat && p0.y > -1 ? n.y < 0 : n.x * p0.x + n.z * p0.z < 0;
    if (bad) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
    const [a, b, d] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3];
    collider.add(P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[d], P[d + 1], P[d + 2], tags[i / 3]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3), 1));
  g.setIndex(I); g.computeVertexNormals();
  return g;
}
