// One pool of particles, a butter smear, and the blur around a spinning cat.
import * as THREE from 'three';
import { TAU, clamp, lerp } from './util.js';
import { AMBIENT } from './cat.js';
import { U } from './mats.js';

const MAX = 1100, rnd = (a, b) => a + Math.random() * (b - a);
export const SOFT = 0, DROP = 1, STAR = 2, FEATHER = 3, HEART = 4, RING = 5;
const col = new THREE.Color();
export class Fx {
  constructor(scene) {
    this.p = Array.from({ length: MAX }, () => ({ life: 0 })); this.i = 0;
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    for (const [n, x] of [['aA', this.a], ['aB', this.b], ['aC', this.c]]) { x.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, x); } g.instanceCount = 0;
    const m = this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uAmb: AMBIENT },
      vertexShader: 'attribute vec4 aA, aB; attribute vec3 aC; varying vec2 vU; varying vec4 vC; varying float vS, vAdd; uniform vec3 uAmb; void main(){ vU = position.xy; vS = aC.y; vAdd = aC.z; vec4 mv = viewMatrix * vec4(aA.xyz, 1.); float c = cos(aC.x), s = sin(aC.x); mv.xy += mat2(c, s, -s, c) * position.xy * aA.w; vC = vec4(aB.rgb * mix(min(uAmb * 1.15 + .12, vec3(1.1)), vec3(1.), max(aC.z, abs(aC.y - 1.) < .5 ? .62 : 0.)), aB.a); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vS, vAdd; void main(){ float r = length(vU), a; vec3 c = vC.rgb;
        if (vS < .5) { a = smoothstep(1., .35, r); c *= .86 + .2 * vU.y; } else if (vS < 1.5) { a = smoothstep(1., .82, r); c += .35 * smoothstep(.3, .1, length(vU - vec2(-.3, .35))); }
        else if (vS < 2.5) { vec2 q = abs(vU); a = clamp(.09 / (q.x * q.y * 14. + .09) * (1. - r), 0., 1.) + smoothstep(.35, 0., r); } else if (vS < 3.5) { a = smoothstep(1., .85, length(vU * vec2(3.2 + vU.y, 1.))); c *= .85 + .25 * step(0., vU.x); }
        else if (vS < 4.5) { vec2 q = vU * 1.25; q.y -= .15; q.y -= .75 * sqrt(abs(q.x)) * .8; a = smoothstep(.95, .85, length(vec2(q.x, q.y))); } else { a = smoothstep(.1, 0., abs(r - .88)); }
        a *= vC.a; if (a < .004) discard; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - vAdd)); }`,
    })); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);

    // butter smear left by a sliding cat
    const N = this.sn = 160; this.sp = new Float32Array(N * 2 * 3); this.sa = new Float32Array(N * 2 * 2); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(this.sp, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('aS', new THREE.BufferAttribute(this.sa, 2).setUsage(THREE.DynamicDrawUsage)); const ix = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); sg.setIndex(ix);
    this.smearM = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uAmb: AMBIENT, uTime: U.uTime }, vertexShader: 'attribute vec2 aS; varying vec2 vS; varying vec3 vP; void main(){ vS = aS; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vS; varying vec3 vP; uniform vec3 uAmb; void main(){ float w = 1. - abs(vS.x); float edge = smoothstep(.0, .25, w + .12 * sin(vP.x * 9.) * sin(vP.z * 11.)); float a = vS.y * edge * .85; if (a < .01) discard; gl_FragColor = vec4(vec3(1., .82, .28) * (uAmb * .95 + .1) + .25 * smoothstep(.55, .9, w) * (.5 + .5 * sin(vP.x * 3. + vP.z * 5.)), a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.smearM.frustumCulled = false; this.smearM.renderOrder = 1; scene.add(this.smearM); this.sh = 0; this.sLast = null; this.sLive = 0;

    // spin blur
    const cy = new THREE.CylinderGeometry(0.56, 0.5, 1.15, 28, 1, true); cy.rotateX(Math.PI / 2);
    this.swU = { uK: { value: 0 }, uTime: U.uTime, uC: { value: 0 } }; this.swirl = new THREE.Mesh(cy, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.swU, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; uniform float uK, uTime, uC; void main(){ float a = 0.; for (int i = 0; i < 4; i++) { float f = float(i); float y = .16 + f * .225; float x = fract(vU.x * 2. - uTime * (3.4 + uC * 3.) + f * .37); a += smoothstep(.035 + .03 * x, 0., abs(vU.y - y - .02 * sin(x * 6.))) * pow(x, 2.5); } gl_FragColor = vec4(mix(vec3(1., .82, .36), vec3(1., .97, .8), uC) * a * uK, 1.); }' })); this.swirl.renderOrder = 7; this.swirl.frustumCulled = false; scene.add(this.swirl);
  }
  add(o) { const p = this.p[this.i = (this.i + 1) % MAX]; p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.life = p.max = o.life || 0.6; p.s0 = o.s ?? 0.15; p.s1 = o.s1 ?? p.s0; p.g = o.g || 0; p.d = o.d || 0; p.a = o.a ?? 1; p.shape = o.shape || 0; p.add = o.add || 0; p.rot = o.rot ?? Math.random() * TAU; p.vr = o.vr || 0; col.set(o.c || '#ffffff'); p.r = col.r * (o.k || 1); p.gg = col.g * (o.k || 1); p.b = col.b * (o.k || 1); p.floor = o.floor; return p; }
  burst(n, x, y, z, sp, o) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = rnd(o.up0 ?? -0.3, o.up1 ?? 1), h = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))), s = sp * rnd(0.45, 1); this.add({ ...o, x, y, z, vx: Math.cos(a) * h * s, vy: u * s, vz: Math.sin(a) * h * s, life: (o.life || 0.6) * rnd(0.6, 1.1), s: (o.s ?? 0.15) * rnd(0.7, 1.3), c: Array.isArray(o.c) ? o.c[Math.floor(Math.random() * o.c.length)] : o.c }); } }
  smear(p, dir) { // p on the ground, dir = travel heading; null ends the streak
    if (!p) { if (this.sLast) { this.sLast = null; this._sp(null); } return; }
    if (this.sLast && Math.hypot(p.x - this.sLast.x, p.z - this.sLast.z) < 0.35) return;
    if (!this.sLast) this._sp({ x: p.x, y: p.y, z: p.z, a: 0, dir }); this._sp({ x: p.x, y: p.y, z: p.z, a: 1, dir }); this.sLast = { x: p.x, z: p.z };
  }
  _sp(q) { const i = this.sh = (this.sh + 1) % this.sn, w = 0.27; const prev = (i - 1 + this.sn) % this.sn; if (!q) { for (const e of [0, 1]) { for (let k = 0; k < 3; k++) this.sp[(i * 2 + e) * 3 + k] = this.sp[(prev * 2 + e) * 3 + k]; this.sa[(i * 2 + e) * 2 + 1] = 0; } } else { const rx = Math.cos(q.dir) * w, rz = -Math.sin(q.dir) * w; for (const [e, s] of [[0, 1], [1, -1]]) { this.sp.set([q.x + rx * s, q.y + 0.045, q.z + rz * s], (i * 2 + e) * 3); this.sa.set([s, q.a], (i * 2 + e) * 2); } }
    const nx = (i + 1) % this.sn; for (const e of [0, 1]) { this.sa[(nx * 2 + e) * 2 + 1] = 0; for (let k = 0; k < 3; k++) this.sp[(nx * 2 + e) * 3 + k] = this.sp[(i * 2 + e) * 3 + k]; } this.sLive = 9; }
  update(dt) {
    let n = 0; const A = this.a.array, B = this.b.array, C = this.c.array;
    for (const p of this.p) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) continue; const k = Math.exp(-p.d * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt; if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      const t = 1 - p.life / p.max, o = n * 4; A[o] = p.x; A[o + 1] = p.y; A[o + 2] = p.z; A[o + 3] = lerp(p.s0, p.s1, t); B[o] = p.r; B[o + 1] = p.gg; B[o + 2] = p.b; B[o + 3] = p.a * (t < 0.12 ? t / 0.12 : 1) * (t > 0.55 ? 1 - (t - 0.55) / 0.45 : 1); C[n * 3] = p.rot; C[n * 3 + 1] = p.shape; C[n * 3 + 2] = p.add; n++; }
    this.g.instanceCount = n; this.m.visible = n > 0; if (n) this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
    this.smearM.visible = this.sLive > 0; if (this.sLive > 0) { this.sLive -= dt; for (let i = 0; i < this.sn * 2; i++) this.sa[i * 2 + 1] = Math.max(0, this.sa[i * 2 + 1] - dt * 0.13); this.smearM.geometry.attributes.position.needsUpdate = this.smearM.geometry.attributes.aS.needsUpdate = true; }
  }
}
