// Sky, cloud sea and light. The clock runs on progress: golden hour when you
// arrive, night by the time the town is lit, dawn when breakfast is served.
import * as THREE from 'three';
import { TAU, clamp, lerp, rng } from './util.js';
import { U, patch } from './mats.js';
import { AMBIENT } from './cat.js';

const K = (t, o) => ({ t, ...o });
const KEYS = [
  K(0, { top: '#2f6fc0', mid: '#eda0a0', hor: '#ffc56e', sun: '#ffb870', si: 3.5, el: 0.42, hs: '#9fbcff', hg: '#c98f62', hi: 1.15, ca: '#ffe9cf', cb: '#d99aa0', lamp: 0.45, star: 0, moon: 0, dim: 0.14 }),
  K(0.4, { top: '#4a5fb0', mid: '#ee9189', hor: '#ffc07a', sun: '#ff9f66', si: 2.9, el: 0.26, hs: '#969ee8', hg: '#b9786a', hi: 1.15, ca: '#ffc9a8', cb: '#a87aa6', lamp: 0.7, star: 0.12, moon: 0.2, dim: 0.28 }),
  K(0.7, { top: '#2f3a86', mid: '#8f64a8', hor: '#f08f78', sun: '#e58aa0', si: 1.3, el: 0.22, hs: '#7680d4', hg: '#785680', hi: 1.2, ca: '#c48fb4', cb: '#5f5596', lamp: 0.95, star: 0.5, moon: 0.7, dim: 0.42 }),
  K(1, { top: '#141c4c', mid: '#34397e', hor: '#7a5f9c', sun: '#a9bcff', si: 0.95, el: 0.8, hs: '#4f60c4', hg: '#362f60', hi: 0.9, ca: '#7f88c8', cb: '#343a78', lamp: 1.15, star: 1, moon: 1, dim: 0.45 }),
  K(2, { top: '#5fa4de', mid: '#ffd0b8', hor: '#fff0c8', sun: '#ffdca0', si: 3.4, el: 0.5, hs: '#d2e2ff', hg: '#e0b890', hi: 1.35, ca: '#fff6e8', cb: '#e8b0b4', lamp: 0.35, star: 0, moon: 0, dim: 0 }),
];
for (const k of KEYS) for (const n of ['top', 'mid', 'hor', 'sun', 'hs', 'hg', 'ca', 'cb']) k[n] = new THREE.Color(k[n]);

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.t = -1; this.goal = 0;
    this.sun = new THREE.DirectionalLight('#fff', 3); this.hemi = new THREE.HemisphereLight('#fff', '#888', 1.5);
    this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.camera.near = 1; s.camera.far = 150; s.bias = -0.0006; s.normalBias = 0.045; this.setShadowSpan(34);
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.Fog('#fff', 90, 900);
    this.u = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, moonD: { value: new THREE.Vector3(-0.62, 0.5, -0.6).normalize() }, star: { value: 0 }, moon: { value: 0 }, sunVis: { value: 1 }, uTime: U.uTime, ca: { value: new THREE.Color() }, cb: { value: new THREE.Color() }, fogC: { value: new THREE.Color() } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
      fragmentShader: /* glsl */`
        varying vec3 vD; uniform vec3 top, mid, hor, sunC, sunD, moonD, ca; uniform float star, moon, uTime, sunVis;
        float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec3 d = normalize(vD); float y = d.y;
          float side = dot(normalize(d.xz), normalize(sunD.xz)) * .5 + .5; vec3 low = mix(mix(mid, top, .42), hor, .12 + .88 * side * side);
          vec3 c = mix(low, mid, smoothstep(-.02, .22, y)); c = mix(c, top, smoothstep(.06, .6, y));
          float s = max(0., dot(d, sunD));
          c += sunC * (pow(s, 6.) * .16 + pow(s, 48.) * .3 + smoothstep(.9988, .9992, s) * 1.6) * sunVis;
          // long feathery clouds
          vec2 q = d.xz / (abs(y) + .16) * 1.5; float f = n(q * vec2(1., 2.4) + uTime * .008) * .55 + n(q * vec2(2.3, 5.) - uTime * .011) * .3 + n(q * 9.) * .15;
          c = mix(c, ca, smoothstep(.56, .84, f) * smoothstep(.02, .22, y) * smoothstep(1., .4, y) * .5);
          if (star > .01 && y > 0.) {
            vec2 g = vec2(atan(d.z, d.x) * 46., y * 62.), id = floor(g), r = fract(g) - .5; float k = h(id);
            float tw = .65 + .35 * sin(uTime * (1. + k * 3.) + k * 40.);
            c += vec3(1., .95, .85) * smoothstep(.93, 1., k) * smoothstep(.12 + .1 * h(id + 3.), .0, length((r - (vec2(h(id + 9.), h(id + 5.)) - .5) * .6) * vec2(max(.25, sqrt(1. - y * y)), 1.))) * tw * star * smoothstep(.02, .25, y) * 1.6;
          }
          // the moon has ears. nobody discusses it.
          vec3 mx = normalize(cross(vec3(0, 1, 0), moonD)), my = cross(moonD, mx); vec2 m = vec2(dot(d, mx), dot(d, my)) / .085;
          if (dot(d, moonD) > 0.) {
            float disc = 1. - smoothstep(.97, 1., length(m * vec2(1., 1.06)));
            vec2 e = vec2(abs(m.x), m.y); float ear = smoothstep(0., .03, min(min(e.y - .45 + (e.x - .62) * .4, (1.42 - e.y) * .52 - (e.x - .78) * 1. + .06), (e.x - .12) - (e.y - .78) * .62));
            float cat = max(disc, ear * step(.3, e.x) * step(e.x, 1.));
            float cr = smoothstep(.16, .12, length(m - vec2(.42, .3))) + smoothstep(.12, .08, length(m - vec2(-.5, -.35))) + smoothstep(.2, .16, length(m - vec2(.1, -.55)));
            float face = max(smoothstep(.03, .0, abs(length(e - vec2(.38, -.02)) - .17) ) * step(-.02, e.y), smoothstep(.07, .04, length(m - vec2(0., -.2))));
            c = mix(c, vec3(1.25, 1.17, .92) * (1. - .1 * min(cr, 1.)) * (1. - face * .32), cat * moon);
            c += vec3(.75, .72, .9) * pow(max(0., dot(d, moonD)), 60.) * .3 * moon;
          }
          c = mix(c, low, smoothstep(.035, -.03, y));
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);

    // the cloud sea
    const g = new THREE.RingGeometry(30, 860, 90, 44), p = g.attributes.position; g.rotateX(-Math.PI / 2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), k = Math.pow(Math.max(0, r - 30) / 830, 1.9); const q = (40 + k * 820) / r; p.setX(i, x * q); p.setZ(i, z * q); }
    this.sea = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */`
        varying vec3 vP; varying float vH; uniform float uTime;
        float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { vec3 p = position; vec2 q = p.xz * .035; float a = n(q + uTime * .03) , b = n(q * 2.3 - uTime * .04);
          vH = a * .65 + b * .35; p.y = -8.5 + (1. - pow(abs(a * 2. - 1.), 1.4)) * 3.4 + b * 2.2; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: /* glsl */`
        varying vec3 vP; varying float vH; uniform vec3 ca, cb, hor, mid, top, sunC, sunD; uniform float uTime, sunVis;
        float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float puff = 1. - abs(n(vP.xz * .09 + uTime * .05) * 2. - 1.), fine = 1. - abs(n(vP.xz * .23 - uTime * .06) * 2. - 1.);
          float k = clamp((vP.y + 8.) * .13 + puff * .42 + fine * .16 - .16, 0., 1.);
          vec3 c = mix(cb, ca, k); vec3 v = normalize(vP - cameraPosition); c += sunC * pow(max(0., dot(v, normalize(vec3(sunD.x, -.05, sunD.z)))), 5.) * .22 * sunVis * k;
          float side = dot(normalize(v.xz), normalize(sunD.xz)) * .5 + .5; c = mix(c, mix(mix(mid, top, .42), hor, .12 + .88 * side * side), smoothstep(160., 700., length(vP.xz - cameraPosition.xz)));
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.sea.frustumCulled = false; scene.add(this.sea);

    // whipped cream piled against the island
    const R = rng(4), pg = new THREE.SphereGeometry(1, 14, 10), n = 150;
    this.puffMat = patch(new THREE.MeshLambertMaterial(), { rim: 0.5, key: 'puff' });
    this.puffs = new THREE.InstancedMesh(pg, this.puffMat, n); const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R.range(-0.03, 0.03), r = (i % 3 ? 88 - (a / TAU) * 24 : 108) + R.range(-3, 13), s = R.range(3, 7.5); m.makeScale(s * 1.25, s * 0.72, s * 1.1).setPosition(Math.cos(a) * r, -8.4 + R.range(-1, 0.8), Math.sin(a) * r); this.puffs.setMatrixAt(i, m); }
    this.puffs.receiveShadow = false; scene.add(this.puffs);

    const pm = new THREE.PMREMGenerator(renderer); this.set(0);
    const es = new THREE.Scene(); es.add(this.dome.clone()); this.env = pm.fromScene(es, 0, 1, 1000); scene.environment = this.env.texture; scene.environmentIntensity = 0.75; pm.dispose();
  }
  setShadowSpan(r) { const c = this.sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); this.span = r; }
  set(t) {
    if (Math.abs(t - this.t) < 1e-5) return; this.t = t;
    let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = clamp((t - a.t) / (b.t - a.t)), n = (q) => lerp(a[q], b[q], k), c = (q, out) => out.copy(a[q]).lerp(b[q], k), u = this.u;
    c('top', u.top.value); c('mid', u.mid.value); c('hor', u.hor.value); c('sun', u.sunC.value); c('ca', u.ca.value); c('cb', u.cb.value);
    c('sun', this.sun.color); this.sun.intensity = n('si'); c('hs', this.hemi.color); c('hg', this.hemi.groundColor); this.hemi.intensity = n('hi');
    this.scene.fog.color.copy(u.hor.value).lerp(u.mid.value, 0.35); u.star.value = n('star'); u.moon.value = n('moon'); u.sunVis.value = clamp(1 - (t - 0.55) / 0.3) + clamp((t - 1.3) / 0.5);
    const az = t < 1.5 ? 0.75 : 1.9, el = n('el'), d = u.sunD.value;
    d.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    this.lightDir = t > 0.72 && t < 1.4 ? u.moonD.value : d;
    U.uLamp.value = n('lamp'); U.uDim.value = n('dim'); this.puffMat.color.copy(u.ca.value).lerp(new THREE.Color('#fff'), 0.35);
    AMBIENT.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity * 0.3).add(new THREE.Color().copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.16));
  }
  update(dt, focus) {
    this.set(this.t + (this.goal - this.t) * (1 - Math.exp(-dt * 0.45)));
    // snap the shadow frustum to its own texels, or the edges crawl
    const tx = (this.span * 2) / this.sun.shadow.mapSize.x, d = this.lightDir;
    const r = Math.hypot(d.x, d.z), rx = -d.z / r, rz = d.x / r, ux = -d.y * d.x / r, uy = r, uz = -d.y * d.z / r;
    let a = focus.x * rx + focus.z * rz, b = focus.x * ux + focus.y * uy + focus.z * uz; const da = Math.round(a / tx) * tx - a, db = Math.round(b / tx) * tx - b;
    this.sun.target.position.set(focus.x + rx * da + ux * db, focus.y + uy * db, focus.z + rz * da + uz * db);
    this.sun.position.copy(this.sun.target.position).addScaledVector(d, 75); this.sun.target.updateMatrixWorld();
  }
}
