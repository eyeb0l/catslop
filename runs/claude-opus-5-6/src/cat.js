// The living cat: a flat skeleton (every bone is posed in cat space, so feet
// can be planted with two-bone IK), a procedural animator, a face, and toast.
import * as THREE from 'three';
import { catGeometry, paint, COATS, REST, BONES } from './catmesh.js';
import { patch, U } from './mats.js';
import { TAU, clamp, lerp, smooth, damp, rng } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RV = Object.fromEntries(Object.entries(REST).map(([k, v]) => [k, V(...v)]));
export const AMBIENT = { value: new THREE.Color(1, 1, 1) }; // rough scene light for unlit bits like eyelids

// --- materials --------------------------------------------------------------
const furBase = () => patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { rim: 0.55, key: 'cat', vivid: true });
const SHELLS = 9;
function shellGeometry(geo, colour) {
  const n = geo.attributes.position.count, g = new THREE.BufferGeometry();
  const rep = (attr, Type) => {
    const s = attr.itemSize, out = new Type(n * s * SHELLS);
    for (let k = 0; k < SHELLS; k++) out.set(attr.array, k * n * s);
    return new THREE.BufferAttribute(out, s);
  };
  for (const [name, T] of [['position', Float32Array], ['normal', Float32Array], ['skinIndex', Uint16Array], ['skinWeight', Float32Array], ['aFur', Float32Array]]) g.setAttribute(name, rep(geo.attributes[name], T));
  g.setAttribute('color', rep(colour, Float32Array));
  const sh = new Float32Array(n * SHELLS);
  for (let k = 0; k < SHELLS; k++) sh.fill((k + 1) / SHELLS, k * n, (k + 1) * n);
  g.setAttribute('aShell', new THREE.BufferAttribute(sh, 1));
  const src = geo.index.array, idx = new Uint32Array(src.length * SHELLS);
  for (let k = 0; k < SHELLS; k++) for (let i = 0; i < src.length; i++) idx[k * src.length + i] = src[i] + k * n;
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
function furShells(uSweep) {
  return patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    rim: 0.5, vivid: true, key: 'shell', extra: (sh) => {
      sh.uniforms.uSweep = uSweep;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aShell; attribute float aFur; varying float vShell; varying vec3 vRest; varying float vFur; uniform vec3 uSweep;')
        .replace('#include <begin_vertex>', `vShell = aShell; vRest = position; vFur = aFur;
          vec3 transformed = position + (normal * .85 + uSweep * aShell) * aShell * aFur * .03;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying float vShell; varying vec3 vRest; varying float vFur;
          float h31(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }`)
        .replace('#include <clipping_planes_fragment>', `
          if (vFur < .06) discard;
          vec3 fp = vRest * vec3(135., 135., 105.); vec3 ic = floor(fp); vec3 fc = fract(fp) - .5;
          float strand = .25 + .75 * h31(ic + 50.);
          if (vShell > strand || dot(fc, fc) > .5 * (1.08 - vShell * .85)) discard;
          #include <clipping_planes_fragment>`)
        .replace('#include <opaque_fragment>', 'outgoingLight *= .8 + .32 * vShell;\n#include <opaque_fragment>');
    },
  });
}

const eyeMat = (coat, lid) => new THREE.ShaderMaterial({
  uniforms: {
    uIris: { value: new THREE.Color(coat.eye) }, uLid: { value: lid }, uAmb: AMBIENT,
    uGaze: { value: new THREE.Vector2() }, uOpen: { value: 1 }, uSmile: { value: 0 }, uPupil: { value: 0.5 }, uDizzy: { value: 0 }, uTime: U.uTime,
  },
  vertexShader: 'varying vec3 vN; void main(){ vN = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */`
    varying vec3 vN; uniform vec3 uIris, uLid, uAmb; uniform vec2 uGaze; uniform float uOpen, uSmile, uPupil, uDizzy, uTime;
    void main() {
      vec2 p = vN.xy; float r = length(p);
      vec2 q = p - uGaze * .34; float d = length(q);
      vec3 iris = mix(uIris * 1.12, uIris * .42, smoothstep(.2, .82, d + q.y * .25));
      iris += uIris * .35 * smoothstep(.75, .3, length(q - vec2(0., -.38)));
      vec3 col = mix(iris, uIris * .16, smoothstep(.76, .84, d));
      float w = mix(.13, .52, uPupil), h = mix(.6, .62, uPupil);
      float pup = length(q / vec2(w, h));
      col = mix(vec3(.02, .015, .03), col, smoothstep(.92, 1.06, pup));
      float an = atan(p.y, p.x), sp = sin(an + r * 17. - uTime * 9.);
      col = mix(col, mix(vec3(.05), vec3(1., .98, .9), smoothstep(-.2, .2, sp)), uDizzy);
      col += vec3(1.) * smoothstep(.2, .14, length(p - vec2(-.27, .36))) * (1. - uDizzy);
      col += vec3(.55) * smoothstep(.11, .06, length(p - vec2(.27, -.3))) * (1. - uDizzy);
      col *= .55 + .6 * max(uAmb, vec3(.25));
      float top = mix(-.32, 1.25, uOpen) - p.x * p.x * .32, bot = mix(-1.3, .02, uSmile) - p.x * p.x * .5 * uSmile;
      float shut = max(smoothstep(top - .05, top + .02, p.y), smoothstep(bot + .05, bot - .02, p.y));
      float line = max(smoothstep(.13, .05, abs(p.y - top)), smoothstep(.1, .04, abs(p.y - bot)) * uSmile);
      col = mix(col, uLid * uAmb, shut);
      col = mix(col, vec3(.09, .05, .06) * uAmb, max(line * .92, smoothstep(.86, .95, r) * (1. - shut)));
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

// --- accessories --------------------------------------------------------------
export function colourise(geo, colour) {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count;
  const col = new THREE.Color(colour), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}
export function mergeAll(list) {
  const total = list.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const a = new Float32Array(total * 3); let o = 0;
    for (const g of list) { a.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(a, 3));
  }
  return out;
}

const BITES = [[0.2, 0.19, 0.095], [-0.21, 0.1, 0.09], [0.19, -0.17, 0.1], [-0.17, -0.2, 0.1]];
function breadOutline(kind, inset, bites) {
  const pts = [], N = 96;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, c = Math.cos(a), s = Math.sin(a);
    let x, y;
    if (kind === 'bagel' || kind === 'crumpet') { x = c * 0.235; y = s * 0.235; } else {
      const p = 0.36, r = 1 / Math.pow(Math.pow(Math.abs(c), 1 / p) + Math.pow(Math.abs(s), 1 / p), p);
      x = c * r * 0.205; y = s * r * 0.225;
      const top = smooth(0.03, 0.12, y);
      x *= 1 + top * 0.15 - 0.09 * Math.exp(-(((y - 0.045) / 0.035) ** 2));
      if (kind === 'waffle') x = c * r * 0.225;
    }
    const l = Math.hypot(x, y); x *= 1 - inset / l; y *= 1 - inset / l;
    for (let b = 0; b < bites; b++) {
      const [bx, by, br] = BITES[b], R = br + inset * 0.6;
      let g = 0;
      while (Math.hypot(x - bx, y - by) < R && g++ < 40) { x *= 0.97; y *= 0.97; }
    }
    pts.push(new THREE.Vector2(x, y));
  }
  return pts;
}
const slab = (pts, depth, bevel, hole) => {
  const s = new THREE.Shape(pts);
  if (hole) s.holes.push(new THREE.Path().absarc(0, 0, hole, 0, TAU, true));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24 });
  g.rotateX(-Math.PI / 2); // lies flat, top crust pointing at -z... then spun to face the tail
  g.rotateY(Math.PI);
  return g;
};
/** Bread geometry lying on y = 0, buttered face up. */
export function breadGeometry(kind = 'toast', bites = 0) {
  const crust = { toast: '#a55a22', sourdough: '#7a4320', bagel: '#b5672a', crumpet: '#d39a55', waffle: '#c98132' }[kind];
  const face = { toast: '#f0a94a', sourdough: '#f0d9ae', bagel: '#f2d49c', crumpet: '#eec27d', waffle: '#e5a64b' }[kind];
  const spread = '#ffc21f';
  const hole = kind === 'bagel' ? 0.06 : 0;
  const parts = [
    colourise(slab(breadOutline(kind, 0.016, bites), 0.05, 0.016, hole), crust),
    colourise(slab(breadOutline(kind, 0.034, bites), 0.07, 0.008, hole ? hole + 0.02 : 0), face),
    colourise(slab(breadOutline(kind, 0.062, bites).map((p, i) => p.multiplyScalar(0.94 + 0.07 * Math.sin(i * 0.52) + 0.03 * Math.sin(i * 1.31))), 0.078, 0.007, hole ? hole + 0.03 : 0), spread),
  ];
  if (kind === 'waffle') for (let i = -2; i <= 2; i++) for (const r of [0, 1]) {
    const bar = new THREE.BoxGeometry(r ? 0.4 : 0.022, 0.03, r ? 0.022 : 0.4); bar.translate(r ? 0 : i * 0.075, 0.095, r ? i * 0.075 : 0);
    parts.push(colourise(bar, '#d08a35'));
  }
  if (kind === 'crumpet') { const R = rng(5); for (let i = 0; i < 26; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 0.17, h = new THREE.CylinderGeometry(0.009, 0.009, 0.004, 6); h.translate(Math.cos(a) * d, 0.0895, Math.sin(a) * d); parts.push(colourise(h, '#a96a2c')); } }
  return mergeAll(parts);
}
const breadMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#2a1400' }), { key: 'bread', vivid: true });
const butterMat = patch(new THREE.MeshPhysicalMaterial({ color: '#ffdf52', roughness: 0.3, clearcoat: 0.5, envMapIntensity: 0.35, emissive: '#7a4a00', emissiveIntensity: 0.7 }), { key: 'butter', vivid: true });

export const HATS = {
  none: 'No hat', chef: "Chef's hat", cosy: 'Tea cosy', egg: 'Egg cup', cone: 'Traffic cone', crown: 'Crust crown',
};
function hatGeometry(kind) {
  const parts = [], add = (g, col, x = 0, y = 0, z = 0) => { g.translate(x, y, z); parts.push(colourise(g, col)); };
  if (kind === 'chef') {
    add(new THREE.CylinderGeometry(0.1, 0.095, 0.1, 20), '#fdf9f0', 0, 0.05);
    for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(0.068, 12, 9), '#ffffff', Math.cos(i * TAU / 6) * 0.075, 0.14, Math.sin(i * TAU / 6) * 0.075);
    add(new THREE.SphereGeometry(0.085, 12, 9), '#ffffff', 0, 0.17);
  } else if (kind === 'cosy') {
    for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(0.1 - i * 0.0155 - i * i * 0.001, 0.023, 8, 22).rotateX(Math.PI / 2), i % 2 ? '#f6e7c8' : '#d8495a', 0, 0.015 + i * 0.033);
    add(new THREE.SphereGeometry(0.042, 12, 9), '#ffd75e', 0, 0.19);
  } else if (kind === 'egg') {
    add(new THREE.CylinderGeometry(0.105, 0.075, 0.075, 20), '#74b6c9', 0, 0.035);
    const e = new THREE.SphereGeometry(0.09, 18, 14); e.scale(1, 1.3, 1); add(e, '#fbe6cf', 0, 0.09);
  } else if (kind === 'cone') {
    add(new THREE.BoxGeometry(0.22, 0.02, 0.22), '#ef6a2c', 0, 0.01);
    add(new THREE.CylinderGeometry(0.05, 0.085, 0.11, 18), '#ef6a2c', 0, 0.07);
    add(new THREE.CylinderGeometry(0.034, 0.05, 0.05, 18), '#fff7ea', 0, 0.15);
    add(new THREE.CylinderGeometry(0.012, 0.034, 0.08, 18), '#ef6a2c', 0, 0.215);
  } else if (kind === 'crown') {
    add(new THREE.CylinderGeometry(0.1, 0.095, 0.05, 20, 1, true), '#c57a2f', 0, 0.03);
    add(new THREE.CylinderGeometry(0.092, 0.088, 0.05, 20, 1, true).scale(-1, 1, 1), '#f3cd8b', 0, 0.03);
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7; add(new THREE.ConeGeometry(0.036, 0.075, 8), '#d98f3a', Math.cos(a) * 0.095, 0.085, Math.sin(a) * 0.095); add(new THREE.SphereGeometry(0.013, 8, 6), '#ffe07a', Math.cos(a) * 0.095, 0.127, Math.sin(a) * 0.095); }
  }
  return parts.length ? mergeAll(parts) : null;
}
const propMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { rim: 0.2, key: 'prop', vivid: true });

// --- poses --------------------------------------------------------------------
// A pose is a flat array so that any two can be blended.
const K = { hy: 0, hz: 1, hp: 2, hr: 3, hw: 4, cy: 5, cz: 6, cp: 7, cr: 8, cw: 9, ny: 10, nz: 11, np: 12, nw: 13, nr: 14, tp: 15, tc: 16, tw: 17, ts: 18, ear: 19, sq: 20, f: 21 };
const PN = K.f + 16;
const P = (o, feet) => {
  const a = new Float32Array(PN);
  a[K.hy] = 0.47; a[K.hz] = -0.26; a[K.cy] = 0.48; a[K.cz] = 0.22; a[K.tp] = 0.5; a[K.tc] = 0.12; a[K.ts] = 0.12; a[K.sq] = 1;
  for (const k in o) a[K[k]] = o[k];
  const f = feet || {};
  const put = (i, d, v) => a.set(v || d, K.f + i * 4);
  put(0, [0.115, 0, 0.25, 0], f.fl || f.f); put(1, [-0.115, 0, 0.25, 0], f.fr || mir(f.f));
  put(2, [0.125, 0, -0.25, 0], f.bl || f.b); put(3, [-0.125, 0, -0.25, 0], f.br || mir(f.b));
  return a;
};
const mir = (v) => v && [-v[0], v[1], v[2], v[3]];
const POSE = {
  stand: P({ tp: 0.9, tc: 0.13 }),
  sit: P({ hy: 0.225, hz: -0.14, hp: -0.72, cy: 0.455, cz: 0.12, cp: -0.62, ny: 0.0, nz: -0.045, tp: -0.62, tc: 0.13, tw: 0.42, ts: 0.05 }, { f: [0.075, 0, 0.235, 0], b: [0.17, 0, 0.03, 0] }),
  groom: P({ hy: 0.225, hz: -0.14, hp: -0.72, cy: 0.44, cz: 0.12, cp: -0.55, ny: -0.1, nz: 0.0, np: 0.62, nw: -0.18, nr: 0.2, tp: -0.62, tc: 0.13, tw: 0.42, ts: 0.05 }, { fl: [0.075, 0, 0.22, 0], fr: [-0.05, 0.4, 0.4, -1.5], b: [0.17, 0, 0.03, 0] }),
  loaf: P({ hy: 0.185, hz: -0.21, cy: 0.2, cz: 0.14, ny: -0.045, nz: -0.05, tp: -0.62, tc: 0.13, tw: 0.44, ts: 0.03 }, { f: [0.07, 0.02, 0.14, 0], b: [0.11, 0.02, -0.16, 0] }),
  sleep: P({ hy: 0.17, hz: -0.2, hw: 0.25, cy: 0.165, cz: 0.14, cw: -0.1, ny: -0.155, nz: 0.03, np: 0.2, nr: 0.16, tp: -0.6, tc: 0.13, tw: 0.5, ts: 0.0, ear: 0.2 }, { f: [0.085, 0.0, 0.34, 0], b: [0.13, 0.01, -0.1, 0] }),
  stretch: P({ hy: 0.5, hz: -0.24, hp: 0.34, cy: 0.235, cz: 0.12, cp: 0.12, ny: 0.03, nz: 0.02, np: -0.45, tp: 1.35, tc: 0.12 }, { f: [0.12, 0, 0.44, -0.1], b: [0.125, 0, -0.27, 0] }),
  crouch: P({ hy: 0.33, hz: -0.27, hp: -0.1, cy: 0.3, cz: 0.2, cp: 0.05, ny: -0.02, tp: 0.1, tc: 0.05, ear: 0.4 }),
  rise: P({ hy: 0.47, hz: -0.25, hp: -0.12, cy: 0.52, cz: 0.23, cp: -0.12, np: 0.05, tp: -0.25, tc: 0.08, ear: 0.25 }, { f: [0.12, 0.2, 0.42, -0.5], b: [0.13, 0.05, -0.5, 1.1] }),
  fall: P({ hy: 0.5, hz: -0.25, hp: 0.12, cy: 0.47, cz: 0.23, cp: 0.12, np: 0.12, tp: 1.0, tc: 0.12, ear: 0.3 }, { f: [0.15, 0.03, 0.34, 0.1], b: [0.16, 0.08, -0.22, 0.4] }),
  hover: P({ hy: 0.47, hz: -0.27, hp: 0.05, cy: 0.47, cz: 0.24, cp: -0.05, np: -0.05, tp: 0.12, tc: 0.0, ts: 0.3, ear: 0.7 }, { f: [0.36, 0.24, 0.42, -0.9], b: [0.36, 0.22, -0.46, 0.9] }),
  dive: P({ hy: 0.46, hz: -0.25, hp: 0.0, cy: 0.46, cz: 0.23, cp: 0.0, np: 0.1, tp: -0.7, tc: -0.1, ear: 1 }, { f: [0.14, -0.02, 0.26, 0.6], b: [0.15, -0.04, -0.3, 0.5] }),
  slide: P({ hy: 0.47, hz: -0.25, hp: 0.08, cy: 0.47, cz: 0.22, cp: -0.08, np: 0.42, ny: -0.03, tp: 0.2, tc: 0.1, ts: 0.3, ear: 0.5 }, { f: [0.11, 0.16, 0.3, 0.9], b: [0.17, 0.12, -0.32, 0.3] }),
  dance: P({ hy: 0.31, hz: -0.12, hp: -1.25, cy: 0.72, cz: 0.02, cp: -1.2, ny: 0.0, nz: -0.1, tp: -0.6, tc: 0.18, ts: 0.3 }, { fl: [0.27, 0.86, 0.26, -1.4], fr: [-0.27, 0.86, 0.26, -1.4], b: [0.14, 0, -0.02, 0] }),
};
export const IDLE_POSES = ['sit', 'loaf', 'sleep', 'stand', 'groom', 'dance'];

// --- animator -----------------------------------------------------------------
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), qa = new THREE.Quaternion(), e0 = new THREE.Euler(0, 0, 0, 'YXZ');
const a0 = V(), b0 = V(), c0 = V(), d0 = V(), t0 = V(), t1 = V(), j0 = V(), jj = V();
const LEGS = [
  { up: 'flUp', lo: 'flLo', paw: 'flPaw', side: 1, front: true }, { up: 'frUp', lo: 'frLo', paw: 'frPaw', side: -1, front: true },
  { up: 'blUp', lo: 'blLo', meta: 'blMeta', paw: 'blPaw', side: 1 }, { up: 'brUp', lo: 'brLo', meta: 'brMeta', paw: 'brPaw', side: -1 },
];
const WRIST = V(0, 0.045, -0.045), HOCK = V(0, 0.095, -0.08);
for (const l of LEGS) {
  const s = l.side;
  l.end = l.front ? RV[l.paw].clone().add(WRIST) : RV[l.meta].clone();
  l.l1 = RV[l.up].distanceTo(RV[l.lo]); l.l2 = RV[l.lo].distanceTo(l.end);
  l.d1 = RV[l.lo].clone().sub(RV[l.up]).normalize(); l.d2 = l.end.clone().sub(RV[l.lo]).normalize();
  l.root = RV[l.up].clone().sub(RV[l.front ? 'chest' : 'hips']);
  l.pole = l.front ? V(s * 0.25, -0.1, -1) : V(s * 0.3, 0.1, 1);
}

export class Cat {
  /**
   * opts: {coat, cell, fat, head, scale, fur (bool), toast (bool), seed}
   */
  constructor(opts = {}) {
    this.opts = opts;
    this.group = new THREE.Group();
    this.tilt = new THREE.Group();   // spins and squashes about the middle of the cat
    this.tilt.position.y = 0.45;
    this.body = new THREE.Group(); this.body.position.y = -0.45;
    this.tilt.add(this.body); this.group.add(this.tilt);
    this.group.scale.setScalar(opts.scale || 1);

    this.geo = catGeometry(opts);
    this.bones = {};
    const list = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; b.position.copy(RV[n]); this.body.add(b); this.bones[n] = b; return b; });
    this.body.updateWorldMatrix(true, true);
    const inv = list.map((b) => new THREE.Matrix4().makeTranslation(-b.position.x, -b.position.y, -b.position.z));
    this.skeleton = new THREE.Skeleton(list, inv);
    this.mesh = new THREE.SkinnedMesh(this.geo.clone(), furBase());
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.mesh.bind(this.skeleton, new THREE.Matrix4());
    this.body.add(this.mesh);
    this.uSweep = { value: V() };
    this.setCoat(opts.coat || 'crumpet');
    this._face();
    if (opts.toast) this.setBread('toast', 0);
    if (opts.fur && !this.shell) this._shell();

    this.R = rng((opts.seed || 1) * 977);
    this.pose = P({}); this.from = P({}); this.target = P({}); this.blend = 1; this.blendT = 0.2; this.mode = '';
    this.phase = this.R(); this.gait = 0;
    this.tail = Array.from({ length: 7 }, () => ({ y: 0, p: 0, vy: 0, vp: 0 }));
    this.look = { yaw: 0, pitch: 0, ty: 0, tp: 0 };
    this.blink = { t: 1 + this.R() * 3, v: 0 };
    this.time = this.R() * 50;
    this.eye = { open: 1, smile: 0, pupil: 0.45, dizzy: 0 };
    this.eyeGoal = { open: 1, smile: 0, pupil: 0.45, dizzy: 0 };
    this.meowT = 0; this.squash = 1; this.squashV = 0; this.roll = 0; this.spin = 0;
    this.earTw = [0, 0];
    this.steps = []; // paws that landed this frame, for sound and dust
    this.wasDown = [true, true, true, true];
  }

  setCoat(name) {
    this.coat = COATS[name] || COATS.crumpet; this.coatName = name;
    const col = paint(this.geo, this.coat);
    this.mesh.geometry.setAttribute('color', col);
    if (this.opts.fur) this._shell(col);
    if (this.eyeM) {
      this.eyeM.uniforms.uIris.value.set(this.coat.eye); this.eyeM.uniforms.uLid.value.copy(this._lid());
      this.face.geometry.dispose(); this.face.geometry = this._faceGeo();
    }
  }
  _lid() { const c = this.coat; return (c.pattern === 'point' || c.pattern === 'tuxedo' ? c.dark : c.pattern === 'patch' ? c.alt : c.base).clone().multiplyScalar(0.85); }
  _shell(col) {
    const shown = this.shell?.visible ?? true; if (this.shell) { this.body.remove(this.shell); this.shell.geometry.dispose(); }
    const g = shellGeometry(this.geo, col || this.mesh.geometry.attributes.color);
    this.shell = new THREE.SkinnedMesh(g, this.shell ? this.shell.material : furShells(this.uSweep));
    this.shell.visible = shown; this.shell.frustumCulled = false; this.shell.receiveShadow = true;
    this.shell.bind(this.skeleton, new THREE.Matrix4());
    this.body.add(this.shell);
  }
  setFur(on) { if (this.shell) this.shell.visible = on; }

  _faceGeo() {
    const s = this.opts.head || 1, parts = [];
    const nose = new THREE.SphereGeometry(0.024, 12, 9); nose.scale(1.15, 0.72, 0.7);
    const np = nose.attributes.position; for (let i = 0; i < np.count; i++) if (np.getY(i) < 0) np.setX(i, np.getX(i) * (1 + np.getY(i) * 38 * 0.7));
    nose.computeVertexNormals(); nose.translate(0, -0.027 * s, 0.207 * s); parts.push(colourise(nose, this.coat.nose));
    const dark = this.coat.pattern === 'plain' ? '#3d3347' : '#4a2a26';
    const line = (pts) => colourise(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(p[0] * s, p[1] * s, p[2] * s))), 8, 0.0042, 5), dark);
    parts.push(line([[0, -0.04, 0.21], [0, -0.055, 0.2125], [0, -0.066, 0.21]]));
    for (const q of [1, -1]) {
      parts.push(line([[0, -0.066, 0.21], [q * 0.018, -0.082, 0.211], [q * 0.042, -0.08, 0.203], [q * 0.06, -0.066, 0.19]]));
      for (let i = 0; i < 3; i++) {
        const w = new THREE.ConeGeometry(0.0034, 0.2, 4); w.translate(0, 0.1, 0);
        w.rotateZ(-q * (Math.PI / 2 - 0.16 + i * 0.17)); w.rotateY(q * 0.32);
        w.translate(q * 0.07 * s, (-0.052 - i * 0.013) * s, 0.183 * s);
        parts.push(colourise(w, this.coat.pattern === 'plain' ? '#8d86a0' : '#fffaf0'));
      }
    }
    return mergeAll(parts);
  }
  _face() {
    const s = this.opts.head || 1, h = this.bones.head;
    this.eyeM = eyeMat(this.coat, this._lid());
    const eg = new THREE.SphereGeometry(0.06, 20, 14);
    this.eyes = [1, -1].map((q) => {
      const m = new THREE.Mesh(eg, this.eyeM);
      m.position.set(q * 0.088 * s, 0.022 * s, 0.137 * s); m.rotation.set(-0.08, q * 0.36, 0, 'YXZ'); m.scale.set(s, s * 1.06, s * 0.78);
      h.add(m); return m;
    });
    this.face = new THREE.Mesh(this._faceGeo(), propMat); h.add(this.face);
    const mg = new THREE.SphereGeometry(0.032, 14, 10);
    this.mouth = new THREE.Group(); this.mouth.position.set(0, -0.098 * s, 0.178 * s);
    const maw = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: '#4a1420' })); maw.scale.set(1, 1.15, 0.6);
    const tongue = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: '#e8707a' })); tongue.scale.set(0.66, 0.55, 0.5); tongue.position.set(0, -0.012, 0.009);
    this.mouth.add(maw, tongue); this.mouth.visible = false; h.add(this.mouth);
    if (this.opts.collar !== false) {
      const t = colourise(new THREE.TorusGeometry(0.118, 0.017, 8, 28).rotateX(Math.PI / 2 - 0.0), this.opts.collar || '#c8364a');
      const bell = colourise(new THREE.SphereGeometry(0.03, 12, 9).translate(0, -0.035, 0.125), '#ffcf4a');
      const col = new THREE.Mesh(mergeAll([t, bell]), propMat); col.rotation.x = 0.62; col.position.set(0, 0.005, 0.0); col.scale.setScalar(this.opts.fat > 1.1 ? 1.12 : 1);
      this.bones.neck.add(col);
    }
  }
  setHat(kind) {
    if (this.hat) { this.bones.head.remove(this.hat); this.hat.geometry.dispose(); this.hat = null; }
    const g = kind && kind !== 'none' && hatGeometry(kind);
    if (!g) return;
    this.hat = new THREE.Mesh(g, propMat); this.hat.castShadow = true;
    this.hat.position.set(0, 0.165 * (this.opts.head || 1), -0.005); this.hat.rotation.set(-0.08, 0, 0.1);
    this.hat.scale.setScalar(1.12 * (this.opts.head || 1));
    this.bones.head.add(this.hat);
  }
  /** Toast, twine and butter, riding on the spine. */
  setBread(kind, bites) {
    this.breadKind = kind; this.bites = bites;
    const old = this.bread?.geometry;
    if (!this.toast) {
      this.toast = new THREE.Group(); this.body.add(this.toast);
      this.bread = new THREE.Mesh(undefined, breadMat); this.bread.castShadow = true; this.toast.add(this.bread);
      const bg = new THREE.BoxGeometry(0.15, 0.05, 0.13, 6, 4, 6), bp = bg.attributes.position;
      for (let i = 0; i < bp.count; i++) { // rounded, slightly slumped pat
        const x = bp.getX(i) / 0.075, y = bp.getY(i) / 0.025, z = bp.getZ(i) / 0.065;
        const k = Math.pow(Math.pow(Math.abs(x), 5) + Math.pow(Math.abs(y), 5) + Math.pow(Math.abs(z), 5), -0.2) * Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
        const sl = 1 + 0.14 * (1 - y) * 0.5; bp.setXYZ(i, x * k * 0.075 * sl, y * k * 0.025, z * k * 0.065 * sl);
      }
      bg.computeVertexNormals(); bg.translate(0, 0.025, 0);
      this.butter = new THREE.Mesh(bg, butterMat); this.butter.position.y = 0.084; this.butter.castShadow = true; this.toast.add(this.butter);
      const loop = [];
      for (const z of [0.105, -0.125]) {
        const pts = [], ry = z > 0 ? 0.193 : 0.183, rx = z > 0 ? 0.176 : 0.182;
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * TAU, c = Math.cos(a), s = Math.sin(a);
          // Round under the belly, square over the bread.
          pts.push(s > 0.42 ? V(clamp(c * 0.27, -0.218, 0.218), 0.09 - 0.03 * smooth(0.19, 0.24, Math.abs(c * 0.27)), z) : V(c * rx * (1 + 0.18 * smooth(-0.1, 0.42, s)), -0.2 + s * ry, z));
        }
        loop.push(colourise(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 60, 0.0085, 5, true), '#c8364a'));
      }
      this.twine = new THREE.Mesh(mergeAll(loop), propMat); this.toast.add(this.twine);
    }
    this.bread.geometry = breadGeometry(kind, bites);
    old?.dispose();
  }
  setButter(f) { if (this.butter) { const s = 0.25 + 0.75 * f; this.butter.scale.set(s, 0.15 + f * 1.05, s); this.butter.visible = f > 0.01; } }

  meow(len = 0.45) { this.meowT = this.meowLen = len; }
  thump(v) { this.squashV -= v; }

  setMode(m, t) {
    if (m === this.mode) return;
    this.mode = m; this.from.set(this.pose); this.blend = 0; this.blendT = t ?? { rise: 0.12, hover: 0.14, dive: 0.12, slide: 0.12, walk: 0.13 }[m] ?? 0.35;
  }

  /** Locomotion pose for the current speed and phase. */
  _walk(p, speed, turn, dt, accel) {
    const S = POSE.stand, m = clamp(speed / 0.5);
    const trot = smooth(1.6, 3.4, speed), gal = smooth(5.6, 7.6, speed);
    let stride = lerp(lerp(0.62, 1.25, trot), 1.9 + speed * 0.11, gal);
    const duty = lerp(lerp(0.62, 0.48, trot), 0.32, gal);
    this.phase = (this.phase + (speed * dt) / stride) % 1;
    const ph = this.phase, sw = TAU * ph;
    const offs = [lerp(lerp(0.25, 0.5, trot), 0.44, gal), lerp(lerp(0.75, 1.0, trot), 0.58, gal), 0, lerp(0.5, 0.12, gal)];
    p.set(S);
    const flex = gal * Math.sin(sw - 0.5), bob = lerp(0.012 * Math.sin(sw * 2 + 1), 0.022 * Math.sin(sw * 2 + 0.4), trot) * m * (1 - gal);
    const low = lerp(0, 0.025, trot) + gal * 0.05;
    p[K.hy] = 0.47 - low + bob + gal * 0.045 * Math.sin(sw + 0.5); p[K.cy] = 0.48 - low + bob * 0.8 + gal * 0.045 * Math.sin(sw - 1.3);
    p[K.hz] = -0.26 + flex * 0.05; p[K.cz] = 0.22 - flex * 0.035;
    p[K.hp] = -flex * 0.34 + accel * 0.06; p[K.cp] = flex * 0.24;
    p[K.hr] = (1 - gal) * 0.05 * Math.sin(sw) * m; p[K.cr] = -(1 - gal) * 0.05 * Math.sin(sw + 0.8) * m;
    p[K.hw] = (1 - gal) * 0.07 * Math.sin(sw + 0.6) * m - turn * 0.1; p[K.cw] = -(1 - gal) * 0.06 * Math.sin(sw + 0.6) * m + turn * 0.12;
    p[K.nw] = turn * 0.2; p[K.np] = 0.04 + gal * 0.06 - flex * 0.05; p[K.nz] = gal * 0.04; p[K.ny] = -gal * 0.05 - trot * 0.01;
    p[K.tp] = lerp(lerp(0.9, 1.05, trot), 0.22 + 0.25 * flex, gal); p[K.tc] = lerp(0.13, 0.05, gal); p[K.ts] = lerp(0.12, 0.2, gal); p[K.ear] = gal * 0.45;
    const reach = Math.min(stride * duty, lerp(0.42, 0.66, gal)) * m;
    for (let i = 0; i < 4; i++) {
      const o = K.f + i * 4, f = i < 2, q = (ph + offs[i]) % 1;
      const cx = (f ? 0.1 : 0.115) * (LEGS[i].side) * lerp(1, 0.86, trot), cz = f ? 0.235 : -0.25;
      let z, y = 0, tilt = 0;
      if (q < duty) { const t = q / duty; z = lerp(0.5, -0.5, t) * reach; tilt = smooth(0.6, 1, t) * 0.75 * m; } else {
        const t = (q - duty) / (1 - duty), k = t * t * (3 - 2 * t);
        z = lerp(-0.5, 0.5, k) * reach; const lift = lerp(lerp(0.055, 0.1, trot), 0.15, gal) * m;
        y = Math.sin(Math.pow(t, 0.8) * Math.PI) * lift; tilt = lerp(0.9, -0.25, smooth(0, 0.85, t)) * m;
      }
      const down = q < duty && m > 0.3;
      if (down && !this.wasDown[i]) this.steps.push(i);
      this.wasDown[i] = down;
      p[o] = cx + turn * z * -0.12; p[o + 1] = y; p[o + 2] = cz + z + (f ? 0.02 : 0) * gal; p[o + 3] = tilt;
    }
  }

  /**
   * s: {mode:'ground'|'air'|'hover'|'dive'|'slide'|'idle', pose, speed, vy, turn, accel, pitch, bank, spin, beat}
   */
  update(dt, s) {
    this.time += dt; const T = this.time, g = this.target; this.steps.length = 0;
    const speed = s.speed || 0, turn = s.turn || 0;
    let mode = s.mode;
    if (mode === 'idle') mode = s.pose || 'stand'; else if (mode === 'ground') mode = 'walk'; else if (mode === 'air') mode = s.vy > 1 ? 'rise' : 'fall';
    this.setMode(mode);
    // -- target pose
    if (mode === 'walk') this._walk(g, speed, turn, dt, s.accel || 0);
    else {
      g.set(POSE[mode] || POSE.stand);
      const br = Math.sin(T * 1.9) * 0.006; g[K.cy] += br; g[K.hy] += br * 0.6; g[K.ny] += br * 0.5;
      if (mode === 'sleep') { const b = Math.sin(T * 1.15) * 0.014; g[K.cy] += b; g[K.hy] += b; }
      if (mode === 'groom') { const l = Math.sin(T * 9); g[K.np] += l * 0.13; g[K.ny] += l * 0.012; g[K.f + 5] += l * 0.02; }
      if (mode === 'stretch') { const l = Math.sin(clamp(this.blend) * Math.PI); g[K.hy] += l * 0.02; }
      if (mode === 'hover') { for (let i = 0; i < 4; i++) { g[K.f + i * 4 + 1] += Math.sin(T * 24 + i * 2) * 0.03; } }
      if (mode === 'dive') { for (let i = 0; i < 4; i++) g[K.f + i * 4 + 2] += Math.sin(T * 40 + i * 1.7) * 0.02; }
      if (mode === 'slide') { for (let i = 0; i < 4; i++) { g[K.f + i * 4 + 2] += Math.sin(T * 13 + i * 1.57) * 0.09; g[K.f + i * 4 + 1] += Math.cos(T * 13 + i * 1.57) * 0.05; } g[K.nr] += Math.sin(T * 5) * 0.12; }
      if (mode === 'dance') {
        const b = (s.beat ?? T * 2.2) * Math.PI, hop = Math.abs(Math.sin(b));
        g[K.hy] += hop * 0.05; g[K.cy] += hop * 0.055; g[K.hw] = Math.sin(b) * 0.22; g[K.cw] = -Math.sin(b) * 0.25; g[K.nr] = Math.sin(b) * 0.22;
        g[K.f] += Math.sin(b) * 0.07; g[K.f + 4] += Math.sin(b) * 0.07; g[K.f + 1] += Math.sin(b) * 0.08; g[K.f + 5] -= Math.sin(b) * 0.08;
      }
    }
    this.blend = Math.min(1, this.blend + dt / this.blendT);
    const bl = this.blend * this.blend * (3 - 2 * this.blend), p = this.pose;
    for (let i = 0; i < PN; i++) p[i] = lerp(this.from[i], g[i], bl);

    // -- where to look
    const calm = mode !== 'sleep' && mode !== 'dive';
    this.look.yaw = damp(this.look.yaw, calm ? clamp(this.look.ty, -1.1, 1.1) : 0, 7, dt);
    this.look.pitch = damp(this.look.pitch, calm ? clamp(this.look.tp, -0.6, 0.7) : 0, 7, dt);

    // -- whole-body transform
    const sp = this.tilt;
    this.squashV += (1 - this.squash) * 420 * dt; this.squashV *= Math.exp(-13 * dt);
    this.squash = clamp(this.squash + this.squashV * dt, 0.45, 1.5);
    const sq = this.squash, wide = 1 / Math.sqrt(sq);
    sp.scale.set(wide, sq, wide);
    const upside = s.upside || 0;
    e0.set(s.pitch || 0, 0, (s.bank || 0) + (s.roll || 0)); sp.quaternion.setFromEuler(e0);
    sp.position.y = lerp(0.45, 0.305, upside) * sq;

    // -- torso
    const B = this.bones, hips = B.hips, chest = B.chest;
    hips.position.set(0, p[K.hy], p[K.hz]); hips.quaternion.setFromEuler(e0.set(p[K.hp], p[K.hw], p[K.hr]));
    chest.position.set(0, p[K.cy], p[K.cz]); chest.quaternion.setFromEuler(e0.set(p[K.cp], p[K.cw], p[K.cr]));
    B.spine.quaternion.copy(hips.quaternion).slerp(chest.quaternion, 0.5);
    a0.set(0, 0.02, 0.22).applyQuaternion(hips.quaternion).add(hips.position);
    b0.set(0, 0.01, -0.22).applyQuaternion(chest.quaternion).add(chest.position);
    B.spine.position.lerpVectors(a0, b0, 0.5);
    // -- neck and head: the head keeps itself level
    const ly = this.look.yaw, lp = this.look.pitch;
    c0.set(0, 0.05, 0.11).applyQuaternion(chest.quaternion).add(chest.position);
    d0.set(Math.sin(ly) * 0.045, 0.2 + p[K.ny] - lp * 0.03, 0.12 + p[K.nz] - Math.abs(ly) * 0.015).add(c0);
    B.head.position.copy(d0);
    const meow = this.meowT > 0 ? Math.sin((1 - this.meowT / this.meowLen) * Math.PI) : 0; this.meowT = Math.max(0, this.meowT - dt);
    B.head.quaternion.setFromEuler(e0.set(p[K.np] + lp - meow * 0.3 - (s.pitch || 0) * 0.5, p[K.nw] + ly, p[K.nr] - (s.bank || 0) * 0.5));
    t0.subVectors(RV.head, RV.neck).normalize(); t1.subVectors(d0, c0);
    B.neck.position.copy(c0).addScaledVector(t1, 0.42); t1.normalize();
    B.neck.quaternion.setFromUnitVectors(t0, t1);
    // -- ears
    for (let i = 0; i < 2; i++) {
      if (this.R() < dt * 0.22) this.earTw[i] = 1;
      this.earTw[i] = damp(this.earTw[i], 0, 9, dt);
      const q = i ? -1 : 1, bn = i ? B.earR : B.earL, hs = this.opts.head || 1;
      t0.copy(i ? RV.earR : RV.earL).sub(RV.head).multiplyScalar(1); t0.x *= hs; t0.y *= hs;
      // Bones share the mesh's rest offset, so only the rotation is animated.
      t0.copy(i ? RV.earR : RV.earL).sub(RV.head);
      bn.position.copy(t0).applyQuaternion(B.head.quaternion).add(B.head.position);
      q1.setFromEuler(e0.set(-p[K.ear] * 0.75, -q * p[K.ear] * 0.5 + q * Math.sin(this.earTw[i] * 9) * 0.35 * this.earTw[i], -q * p[K.ear] * 0.35));
      bn.quaternion.copy(B.head.quaternion).multiply(q1);
    }
    // -- legs
    for (let i = 0; i < 4; i++) {
      const L = LEGS[i], o = K.f + i * 4, par = L.front ? chest : hips, tilt = p[o + 3];
      a0.copy(L.root).applyQuaternion(par.quaternion).add(par.position);
      const paw = B[L.paw]; paw.position.set(p[o], p[o + 1] + 0.035, p[o + 2]);
      qa.setFromEuler(e0.set(tilt * (L.front ? 1 : 0.55), 0, 0)); paw.quaternion.copy(qa);
      if (!L.front) q0.setFromEuler(e0.set(tilt, 0, 0));
      b0.copy(L.front ? WRIST : HOCK).applyQuaternion(L.front ? qa : q0).add(paw.position);
      // two-bone IK from the joint a0 to b0
      c0.subVectors(b0, a0); let d = c0.length(); const max = (L.l1 + L.l2) * 0.995, min = 0.06;
      if (d > max) { // overstretched: let the paw follow rather than detach
        c0.multiplyScalar(max / d); t0.copy(b0); b0.copy(a0).add(c0); paw.position.add(b0).sub(t0); d = max;
      }
      d = Math.max(d, min); c0.normalize();
      const x = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x));
      j0.copy(L.pole).addScaledVector(c0, -L.pole.dot(c0)).normalize();
      jj.copy(a0).addScaledVector(c0, x).addScaledVector(j0, h);
      const up = B[L.up], lo = B[L.lo];
      up.position.copy(a0); up.quaternion.setFromUnitVectors(L.d1, t0.subVectors(jj, a0).normalize());
      lo.position.copy(jj); lo.quaternion.setFromUnitVectors(L.d2, t0.subVectors(b0, jj).normalize());
      if (!L.front) { B[L.meta].position.copy(b0); B[L.meta].quaternion.copy(q0); }
    }
    // -- tail: a chain of springs, each segment chasing the one before
    const yawKick = -(s.yawRate || 0) * 0.055;
    a0.set(0, 0.06, -0.16).applyQuaternion(hips.quaternion).add(hips.position);
    let ay = p[K.hw], ap = -p[K.hp] * 0.4;
    for (let i = 0; i < 7; i++) {
      const sg = this.tail[i], w = i / 6;
      const ty = p[K.tw] * (i ? 1 : 0.6) + Math.sin(T * (1.6 + p[K.ts] * 14) - i * 0.62) * p[K.ts] * (0.4 + w) + yawKick * (0.5 + w);
      const tp = (i ? 0 : p[K.tp]) + (i ? p[K.tc] * (i < 4 ? -0.55 : 2.1) : 0) + clamp(-(s.vy || 0) * 0.012, -0.12, 0.16) * (s.mode === 'ground' || s.mode === 'idle' ? 0 : 1);
      const st = 190 - 95 * w, dm = Math.exp(-(15 - 7 * w) * dt), h = Math.min(dt, 0.033);
      sg.vy = (sg.vy + (ty - sg.y) * st * h) * dm; sg.vp = (sg.vp + (tp - sg.p) * st * h) * dm; sg.y += sg.vy * h; sg.p += sg.vp * h;
      ay += sg.y; ap += sg.p;
      let pitch = ap;
      if (a0.y < 0.07 && pitch < 0 && !upside) pitch = Math.max(pitch, 0); // rest along the floor
      const bn = B[`tail${i}`]; bn.position.copy(a0); bn.quaternion.setFromEuler(e0.set(pitch, ay, 0));
      if (a0.y < 0.07 && ap < 0) ap = 0;
      a0.add(t0.set(0, 0, -0.105).applyQuaternion(bn.quaternion));
    }
    // -- toast
    if (this.toast) {
      this.toast.quaternion.copy(B.spine.quaternion);
      this.toast.position.set(0, 0.158, -0.005).applyQuaternion(B.spine.quaternion).add(B.spine.position);
    }
    // -- face
    const eg = this.eyeGoal, ey = this.eye;
    this.blink.t -= dt; if (this.blink.t < 0) { this.blink.t = 1.6 + this.R() * 4; this.blink.v = 1; }
    this.blink.v = Math.max(0, this.blink.v - dt * 6.5);
    ey.open = damp(ey.open, mode === 'sleep' ? 0 : eg.open, 14, dt); ey.smile = damp(ey.smile, eg.smile, 10, dt); ey.pupil = damp(ey.pupil, eg.pupil, 8, dt); ey.dizzy = damp(ey.dizzy, eg.dizzy, 9, dt);
    const u = this.eyeM.uniforms;
    u.uOpen.value = ey.open * (1 - Math.sin(this.blink.v * Math.PI)); u.uSmile.value = Math.max(ey.smile, meow * 0.3); u.uPupil.value = ey.pupil; u.uDizzy.value = ey.dizzy;
    u.uGaze.value.set(clamp(this.look.ty - ly, -1, 1), clamp(-(this.look.tp - lp), -1, 1));
    const m = Math.max(meow, this.openMouth || 0);
    this.mouth.visible = m > 0.05; this.mouth.scale.set(0.8 + m * 0.4, m * 1.25, 1);
    // -- fur trails behind the motion
    this.uSweep.value.set(-turn * 0.4, -0.35 - clamp((s.vy || 0) * 0.05, -0.8, 0.8), -clamp(speed * 0.09, 0.1, 1));
  }
}
