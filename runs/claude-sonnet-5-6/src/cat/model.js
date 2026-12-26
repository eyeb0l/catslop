// Builds the cat: skeleton, a single smooth skinned skin (body, legs, head,
// ears, tail), fur layers, eyes with lids, nose, mouth, whiskers and hats.
// The cat faces +Z, stands on y = 0, and +X is its left.
import * as THREE from 'three';
import { buildSurface, ellipsoid, cone } from './sdf.js';
import { COATS, makeCoatMaterial } from './coat.js';

const TAIL = [[0, 0.252, -0.178], [0, 0.264, -0.22], [0, 0.286, -0.257], [0, 0.317, -0.286], [0, 0.354, -0.305], [0, 0.395, -0.314], [0, 0.437, -0.317], [0, 0.476, -0.31]];

/** Rest-pose joint positions in cat space. Left side has +x. */
export const JOINTS = (() => {
  const list = [
    ['root', null, [0, 0, 0]],
    ['hips', 'root', [0, 0.235, -0.118]],
    ['spine', 'hips', [0, 0.242, -0.035]],
    ['chest', 'spine', [0, 0.24, 0.052]],
    ['neck', 'chest', [0, 0.268, 0.122]],
    ['head', 'neck', [0, 0.318, 0.178]],
    ['earL', 'head', [0.04, 0.378, 0.198]],
    ['earR', 'head', [-0.04, 0.378, 0.198]],
  ];
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    list.push([`fShoulder${side}`, 'chest', [0.049 * s, 0.212, 0.086]]);
    list.push([`fElbow${side}`, `fShoulder${side}`, [0.052 * s, 0.128, 0.064]]);
    list.push([`fPaw${side}`, `fElbow${side}`, [0.052 * s, 0.048, 0.086]]);
  }
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    list.push([`hThigh${side}`, 'hips', [0.052 * s, 0.222, -0.12]]);
    list.push([`hShin${side}`, `hThigh${side}`, [0.062 * s, 0.14, -0.07]]);
    list.push([`hHock${side}`, `hShin${side}`, [0.058 * s, 0.078, -0.154]]);
    list.push([`hPaw${side}`, `hHock${side}`, [0.058 * s, 0.026, -0.128]]);
  }
  for (let i = 0; i < 7; i++) list.push([`tail${i}`, i ? `tail${i - 1}` : 'hips', TAIL[i]]);
  return list;
})();

const index = Object.fromEntries(JOINTS.map(([n], i) => [n, i]));
export const jointPos = Object.fromEntries(JOINTS.map(([n, , p]) => [n, new THREE.Vector3(...p)]));

function primitives() {
  const b = (n) => index[n];
  const P = [];
  // Torso: ribcage, waist, haunches.
  P.push(ellipsoid([0, 0.228, 0.05], [0.07, 0.084, 0.092], b('chest'), 0.035));
  P.push(ellipsoid([0, 0.232, -0.035], [0.062, 0.07, 0.092], b('spine'), 0.04));
  P.push(ellipsoid([0, 0.232, -0.112], [0.069, 0.076, 0.082], b('hips'), 0.04));
  P.push(cone([0, 0.245, 0.085], [0, 0.306, 0.166], 0.054, 0.043, b('neck'), 0.03));
  // Head: skull, cheek ruffs, muzzle pads, chin, nose bridge.
  P.push(ellipsoid([0, 0.34, 0.205], [0.07, 0.06, 0.06], b('head'), 0.022));
  for (const s of [1, -1]) {
    P.push(ellipsoid([0.036 * s, 0.318, 0.22], [0.043, 0.031, 0.036], b('head'), 0.018));
    P.push(ellipsoid([0.0135 * s, 0.308, 0.259], [0.02, 0.0155, 0.018], b('head'), 0.009));
  }
  P.push(ellipsoid([0, 0.295, 0.245], [0.017, 0.013, 0.016], b('head'), 0.01));
  P.push(cone([0, 0.345, 0.245], [0, 0.323, 0.27], 0.016, 0.009, b('head'), 0.012));
  // Front legs.
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const sh = [0.047 * s, 0.212, 0.084], el = [0.052 * s, 0.128, 0.064], wr = [0.052 * s, 0.048, 0.086];
    P.push(cone(sh, el, 0.035, 0.022, b(`fShoulder${side}`), 0.022));
    P.push(cone(el, wr, 0.022, 0.0175, b(`fElbow${side}`), 0.012));
    P.push(ellipsoid([0.052 * s, 0.022, 0.099], [0.025, 0.021, 0.032], b(`fPaw${side}`), 0.012));
    P.push(cone(wr, [0.052 * s, 0.028, 0.094], 0.0175, 0.019, b(`fPaw${side}`), 0.008));
  }
  // Hind legs.
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const hip = [0.052 * s, 0.222, -0.12], kn = [0.062 * s, 0.14, -0.07], hk = [0.058 * s, 0.078, -0.154], pw = [0.058 * s, 0.026, -0.128];
    P.push(ellipsoid([0.05 * s, 0.19, -0.108], [0.034, 0.064, 0.055], b(`hThigh${side}`), 0.022));
    P.push(cone(hip, kn, 0.042, 0.028, b(`hThigh${side}`), 0.016));
    P.push(cone(kn, hk, 0.027, 0.0165, b(`hShin${side}`), 0.012));
    P.push(cone(hk, pw, 0.0165, 0.0175, b(`hHock${side}`), 0.009));
    P.push(ellipsoid([0.058 * s, 0.022, -0.11], [0.025, 0.021, 0.034], b(`hPaw${side}`), 0.01));
  }
  // Tail.
  for (let i = 0; i < 7; i++) {
    P.push(cone(TAIL[i], TAIL[i + 1], 0.026 - i * 0.0012, 0.0248 - i * 0.0012, b(`tail${i}`), i === 0 ? 0.02 : 0.006));
  }
  return P;
}

/** Pointed, slightly cupped ears, appended to the skin and bound to ear bones. */
function addEar(buffers, side, boneIndex) {
  const geo = new THREE.BufferGeometry();
  const rings = 9, seg = 20;
  const base = new THREE.Vector3(0.042 * side, 0.374, 0.2);
  const tip = new THREE.Vector3(0.07 * side, 0.452, 0.19);
  const axis = tip.clone().sub(base).normalize();
  const lateral = new THREE.Vector3(axis.y, -axis.x, 0).normalize();
  const pos = [], region = [], idx = [];
  for (let r = 0; r <= rings; r++) {
    const v = r / rings;
    const centre = base.clone().lerp(tip, v);
    const w = 0.035 * (1 - Math.pow(v, 1.35)) + 0.0022;
    const d = 0.016 * (1 - v) + 0.0026;
    for (let s = 0; s < seg; s++) {
      const u = (s / seg) * Math.PI * 2;
      const c = Math.cos(u), sn = Math.sin(u);
      const z = sn > 0 ? sn * d * 0.55 - Math.max(0, 1 - Math.abs(c) * 1.25) * d * 0.75 : sn * d;
      const p = centre.clone().addScaledVector(lateral, c * w);
      p.z += z;
      p.x += side * 0.004 * Math.sin(v * Math.PI);
      pos.push(p.x, p.y, p.z);
      region.push(sn > 0.2 && Math.abs(c) < 0.72 && v > 0.12 && v < 0.8 ? 1 : 0);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < seg; s++) {
      const a = r * seg + s, b = r * seg + ((s + 1) % seg), c = a + seg, d = b + seg;
      idx.push(a, b, d, a, d, c);
    }
  }
  const tipIdx = pos.length / 3;
  pos.push(tip.x, tip.y + 0.003, tip.z);
  region.push(0);
  for (let s = 0; s < seg; s++) idx.push(rings * seg + s, rings * seg + ((s + 1) % seg), tipIdx);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Make sure the winding faces outwards.
  const nrm = geo.attributes.normal;
  let outward = 0;
  for (let s = 0; s < seg; s++) {
    const i = 3 * seg + s;
    const centre = base.clone().lerp(tip, 3 / rings);
    outward += (pos[i * 3] - centre.x) * nrm.getX(i) + (pos[i * 3 + 2] - centre.z) * nrm.getZ(i) * 0.2;
  }
  if (outward < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  const offset = buffers.positions.length / 3;
  for (let i = 0; i < pos.length / 3; i++) {
    buffers.positions.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    buffers.normals.push(geo.attributes.normal.getX(i), geo.attributes.normal.getY(i), geo.attributes.normal.getZ(i));
    buffers.skinIndex.push(boneIndex, 0, 0, 0);
    buffers.skinWeight.push(1, 0, 0, 0);
    buffers.region.push(region[i]);
  }
  for (const i of geo.index.array) buffers.indices.push(i + offset);
}

const EYE = { x: 0.0305, y: 0.3455, z: 0.251, r: 0.0182 };

function skinGeometry() {
  const prims = primitives();
  const carve = [1, -1].map((s) => [EYE.x * s, EYE.y, EYE.z + 0.015, 0.0185]);
  const s = buildSurface(prims, carve, 0.0062, JOINTS.length);
  const buffers = {
    positions: Array.from(s.positions), normals: Array.from(s.normals), indices: s.indices,
    skinIndex: Array.from(s.skinIndex), skinWeight: Array.from(s.skinWeight),
    region: new Array(s.positions.length / 3).fill(0),
  };
  addEar(buffers, 1, index.earL);
  addEar(buffers, -1, index.earR);

  const count = buffers.positions.length / 3;
  const fur = new Float32Array(count);
  const tail = new Float32Array(count);
  const firstTail = index.tail0;
  for (let i = 0; i < count; i++) {
    const x = buffers.positions[i * 3], y = buffers.positions[i * 3 + 1], z = buffers.positions[i * 3 + 2];
    for (let k = 0; k < 4; k++) if (buffers.skinIndex[i * 4 + k] >= firstTail) tail[i] += buffers.skinWeight[i * 4 + k];
    let len = 0.0115;
    if (y < 0.15) len = 0.0065;
    if (y < 0.06) len = 0.0035;
    if (z > 0.14 && y > 0.27) len = 0.0085;
    if (z > 0.06 && z <= 0.19 && y < 0.285 && y > 0.16) len = 0.017;
    const face = Math.hypot(x, y - 0.322, z - 0.275);
    if (face < 0.062) len = Math.min(len, 0.0028 + Math.max(0, face - 0.035) * 0.2);
    const eye = Math.hypot(Math.abs(x) - EYE.x, y - EYE.y, z - EYE.z - 0.01);
    if (eye < 0.03) len = Math.min(len, 0.0007);
    if (i >= s.positions.length / 3) len = buffers.region[i] > 0.5 ? 0.001 : 0.0055;
    if (tail[i] > 0.5) len = 0.02;
    fur[i] = len;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buffers.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buffers.normals, 3));
  geo.setAttribute('aRest', new THREE.Float32BufferAttribute(buffers.positions, 3));
  geo.setAttribute('aRegion', new THREE.Float32BufferAttribute(buffers.region, 1));
  geo.setAttribute('aFur', new THREE.BufferAttribute(fur, 1));
  geo.setAttribute('aTail', new THREE.BufferAttribute(tail, 1));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(buffers.skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(buffers.skinWeight, 4));
  geo.setIndex(buffers.indices);
  return geo;
}

/**
 * An eyelid cap using the coat material. Its rest positions are taken with the
 * lid shut, so face markings run across a closed eye.
 */
function coatPatch(geometry, material, eye) {
  const n = geometry.attributes.position.count;
  const fill = (v, size) => {
    const a = new Float32Array(n * size);
    for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) a[i * size + k] = v[k];
    return new THREE.BufferAttribute(a, size);
  };
  const shut = geometry.attributes.position.clone().applyMatrix4(new THREE.Matrix4().makeRotationX(1.52));
  shut.applyMatrix4(new THREE.Matrix4().makeTranslation(eye[0], eye[1], eye[2]));
  geometry.setAttribute('aRest', shut);
  geometry.setAttribute('aRegion', fill([0], 1));
  geometry.setAttribute('aFur', fill([0], 1));
  geometry.setAttribute('aTail', fill([0], 1));
  return new THREE.Mesh(geometry, material);
}

function eyeMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */`
      varying vec3 vP;
      void main() {
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uIris;
      uniform float uPupil;
      uniform float uGlow;
      varying vec3 vP;
      void main() {
        vec3 d = normalize(vP);
        float iris = smoothstep(0.28, 0.42, d.z);
        float r = length(d.xy);
        vec3 ic = uIris * (1.15 - 0.55 * smoothstep(0.15, 0.85, r)) + vec3(0.12) * smoothstep(0.1, -0.7, d.y) * iris;
        vec3 col = mix(vec3(0.05, 0.03, 0.025), ic, iris);
        float pupil = (1.0 - smoothstep(0.92, 1.08, length(d.xy / vec2(uPupil, 0.66)))) * iris;
        col = mix(col, vec3(0.008, 0.006, 0.012), pupil);
        col += uIris * uGlow * iris * (1.0 - pupil);
        col += vec3(0.95) * (1.0 - smoothstep(0.13, 0.19, length(d.xy - vec2(0.27, 0.31)))) * step(0.0, d.z);
        col += vec3(0.55) * (1.0 - smoothstep(0.05, 0.085, length(d.xy - vec2(-0.25, -0.22)))) * step(0.0, d.z);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function tube(points, radius, material, segments = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 5, false), material);
}

export class CatModel {
  constructor(maxFurLayers = 10) {
    this.root = new THREE.Group();
    this.shared = {
      uBase: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, uLight: { value: new THREE.Color() },
      uPink: { value: new THREE.Color('#d98b86') }, uPattern: { value: 0 }, uPuff: { value: 0 },
      uRim: { value: new THREE.Color('#5d79c4') },
    };
    this.eyeUniforms = { uIris: { value: new THREE.Color() }, uPupil: { value: 0.3 }, uGlow: { value: 0.12 } };

    // Skeleton.
    this.bones = {};
    const boneList = [];
    for (const [name, parent, p] of JOINTS) {
      const bone = new THREE.Bone();
      bone.name = name;
      if (parent) {
        bone.position.set(...p).sub(jointPos[parent]);
        this.bones[parent].add(bone);
      } else bone.position.set(...p);
      this.bones[name] = bone;
      boneList.push(bone);
    }
    this.root.add(this.bones.root);
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(boneList);

    const geometry = skinGeometry();
    this.layers = [];
    for (let i = 0; i <= maxFurLayers; i++) {
      const mesh = new THREE.SkinnedMesh(geometry, this.shellMaterial(i / maxFurLayers));
      mesh.frustumCulled = false;
      mesh.castShadow = i === 0;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      mesh.bind(this.skeleton, new THREE.Matrix4());
      this.layers.push(mesh);
    }
    this.maxFurLayers = maxFurLayers;
    this.lidMaterial = makeCoatMaterial(this.shared, 0);
    this.lidMaterial.customProgramCacheKey = () => 'cat-coat-rigid';
    this.buildFace();
    this.accessory = null;
    this.setCoat('ginger');
  }

  buildFace() {
    const head = this.bones.head;
    const origin = jointPos.head;
    const local = (x, y, z) => new THREE.Vector3(x, y, z).sub(origin);
    const eyeMat = eyeMaterial(this.eyeUniforms);
    const lash = new THREE.MeshBasicMaterial({ color: '#1c1210' });
    this.eyes = [];
    this.lids = [];
    this.sockets = [];
    for (const s of [1, -1]) {
      // Eye and lid share a socket, so they can be flattened together.
      const socket = new THREE.Group();
      socket.position.copy(local(EYE.x * s, EYE.y, EYE.z));
      socket.rotation.y = 0.2 * s;
      head.add(socket);
      this.sockets.push(socket);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(EYE.r, 24, 18), eyeMat);
      socket.add(eye);
      this.eyes.push(eye);
      const lid = new THREE.Group();
      const cap = coatPatch(new THREE.SphereGeometry(EYE.r * 1.07, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), this.lidMaterial, [EYE.x * s, EYE.y, EYE.z]);
      const line = new THREE.Mesh(new THREE.TorusGeometry(EYE.r * 1.07, 0.0017, 4, 20, Math.PI), lash);
      line.rotation.x = Math.PI / 2;
      lid.add(cap, line);
      socket.add(lid);
      this.lids.push(lid);
    }

    this.noseMaterial = new THREE.MeshLambertMaterial({ color: '#e58a86', emissive: '#2a0f0e' });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.009, 14, 10), this.noseMaterial);
    nose.scale.set(1.15, 0.72, 0.62);
    nose.position.copy(local(0, 0.3195, 0.2765));
    head.add(nose);

    const dark = new THREE.MeshBasicMaterial({ color: '#3a201c' });
    const rel = (p) => local(...p).toArray();
    head.add(tube([rel([0, 0.315, 0.2785]), rel([0, 0.3075, 0.2785])], 0.001, dark, 3));
    for (const s of [1, -1]) {
      head.add(tube([rel([0, 0.3075, 0.2785]), rel([0.006 * s, 0.3032, 0.2775]), rel([0.0135 * s, 0.3048, 0.2735])], 0.0009, dark, 10));
    }

    this.mouth = new THREE.Group();
    this.mouth.position.copy(local(0, 0.3, 0.2685));
    const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 14, 10), new THREE.MeshBasicMaterial({ color: '#4a1420' }));
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshLambertMaterial({ color: '#e46d7c', emissive: '#40101a' }));
    tongue.scale.set(1, 0.4, 1);
    tongue.position.set(0, -0.006, 0.004);
    const fangGeo = new THREE.ConeGeometry(0.0022, 0.0065, 6);
    const fangMat = new THREE.MeshBasicMaterial({ color: '#fff8ee' });
    this.mouth.add(cavity, tongue);
    for (const s of [1, -1]) {
      const fang = new THREE.Mesh(fangGeo, fangMat);
      fang.rotation.x = Math.PI;
      fang.position.set(0.0062 * s, 0.0045, 0.0092);
      this.mouth.add(fang);
    }
    this.mouth.visible = false;
    head.add(this.mouth);

    const whisker = [];
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++) {
        const y0 = 0.3125 - i * 0.0055;
        const pts = [
          local(0.022 * s, y0, 0.2715),
          local(0.058 * s, y0 + 0.006 - i * 0.006, 0.269),
          local(0.092 * s, y0 + 0.006 - i * 0.013, 0.255),
          local(0.118 * s, y0 - 0.002 - i * 0.017, 0.236),
        ];
        for (let k = 0; k < pts.length - 1; k++) whisker.push(pts[k], pts[k + 1]);
      }
      for (let i = 0; i < 2; i++) {
        whisker.push(local(0.022 * s, 0.37, 0.256), local((0.038 + i * 0.018) * s, 0.394 - i * 0.006, 0.262));
      }
    }
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(whisker), new THREE.LineBasicMaterial({ color: '#f6f1e6', transparent: true, opacity: 0.65 }));
    head.add(lines);

    this.mouthPoint = new THREE.Object3D();
    this.mouthPoint.position.copy(local(0, 0.292, 0.285));
    head.add(this.mouthPoint);
    this.setEyes(1);
  }

  /** open: 0 shut, 1 wide. */
  setEyes(open) {
    // A closing eye sinks back into its socket instead of bulging.
    const depth = 0.42 + 0.58 * Math.min(1, Math.max(0, open) / 0.9);
    for (const socket of this.sockets) socket.scale.z = depth;
    for (const lid of this.lids) lid.rotation.x = 1.52 + (-1.12 - 1.52) * open;
    for (const eye of this.eyes) eye.visible = open > 0.12;
  }

  setMouth(open) {
    this.mouth.visible = open > 0.03;
    this.mouth.scale.set(0.8 + open * 0.3, Math.max(0.05, open), 0.85);
    this.mouth.position.y = 0.3 - jointPos.head.y - open * 0.006;
  }

  setCoat(id) {
    const coat = COATS.find((c) => c.id === id) || COATS[0];
    this.coatId = coat.id;
    this.shared.uBase.value.set(coat.base);
    this.shared.uDark.value.set(coat.dark);
    this.shared.uLight.value.set(coat.light);
    this.shared.uPattern.value = coat.pattern;
    this.shared.uRim.value.set(coat.pattern === 3 ? '#7f97ff' : '#56699f');
    this.noseMaterial.color.set(coat.nose);
    this.eyeUniforms.uIris.value.set(coat.iris);
  }

  setFurLayers(count) {
    const n = Math.max(0, Math.min(this.maxFurLayers, count));
    for (let i = 1; i <= this.maxFurLayers; i++) {
      const mesh = this.layers[i];
      mesh.visible = i <= n;
      // Spread the visible layers over the full fur length.
      if (mesh.visible) mesh.material = this.shellMaterial(i / n);
    }
  }

  shellMaterial(shell) {
    this.shellCache ||= new Map();
    const key = shell.toFixed(4);
    if (!this.shellCache.has(key)) this.shellCache.set(key, makeCoatMaterial(this.shared, shell));
    return this.shellCache.get(key);
  }

  setAccessory(id) {
    if (this.accessory) this.accessory.parent.remove(this.accessory);
    this.accessory = null;
    if (!id || id === 'none') return;
    const g = new THREE.Group();
    const mat = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
    const mesh = (geo, material, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    let bone = this.bones.head;
    if (id === 'bowtie') {
      bone = this.bones.neck;
      const red = mat('#d5334a', { emissive: '#3a0910' });
      for (const s of [1, -1]) {
        const wing = mesh(new THREE.ConeGeometry(0.026, 0.045, 4), red, 0.027 * s, 0, 0);
        wing.rotation.z = (Math.PI / 2) * s;
        wing.scale.z = 0.4;
      }
      mesh(new THREE.SphereGeometry(0.01, 10, 8), red);
      g.position.set(0, -0.016, 0.09);
      g.rotation.x = 0.35;
    } else if (id === 'nightcap') {
      const blue = mat('#4a69b8');
      const cap = mesh(new THREE.ConeGeometry(0.046, 0.12, 16, 6), blue, 0, 0.05, 0);
      const p = cap.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = Math.max(0, p.getY(i) / 0.06);
        p.setX(i, p.getX(i) + t * t * 0.05);
        p.setY(i, p.getY(i) - t * t * 0.028);
      }
      cap.geometry.computeVertexNormals();
      mesh(new THREE.SphereGeometry(0.018, 10, 8), mat('#f4f1ea'), 0.054, 0.082, 0);
      const brim = mesh(new THREE.TorusGeometry(0.044, 0.01, 8, 20), mat('#f4f1ea'), 0, -0.008, 0);
      brim.rotation.x = Math.PI / 2;
      g.position.set(0, 0.075, 0.018);
      g.rotation.set(-0.15, 0, -0.18);
    } else if (id === 'party') {
      mesh(new THREE.ConeGeometry(0.032, 0.085, 18), mat('#ff5d8f', { emissive: '#4a1225' }), 0, 0.042, 0);
      for (let i = 0; i < 3; i++) {
        const ring = mesh(new THREE.TorusGeometry(0.027 - i * 0.008, 0.0035, 6, 18), mat('#ffe066'), 0, 0.014 + i * 0.022, 0);
        ring.rotation.x = Math.PI / 2;
      }
      mesh(new THREE.SphereGeometry(0.012, 8, 6), mat('#6fe3ff'), 0, 0.09, 0);
      g.position.set(0, 0.076, 0.02);
      g.rotation.z = 0.22;
    } else if (id === 'crown') {
      const gold = mat('#f2bd34', { emissive: '#5a3a00' });
      mesh(new THREE.CylinderGeometry(0.033, 0.03, 0.022, 20, 1, true), mat('#f2bd34', { emissive: '#5a3a00', side: THREE.DoubleSide }), 0, 0.01, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        mesh(new THREE.ConeGeometry(0.008, 0.024, 6), gold, Math.cos(a) * 0.031, 0.032, Math.sin(a) * 0.031);
        mesh(new THREE.SphereGeometry(0.0045, 6, 5), mat(i % 2 ? '#e8435a' : '#4fc3f7', { emissive: '#333333' }), Math.cos(a) * 0.033, 0.009, Math.sin(a) * 0.033);
      }
      g.position.set(0, 0.074, 0.02);
      g.rotation.set(-0.1, 0, 0.12);
    } else if (id === 'shades') {
      const black = mat('#0e0d14', { emissive: '#05050a' });
      const shine = new THREE.MeshBasicMaterial({ color: '#9fb6ff' });
      for (const s of [1, -1]) {
        const lens = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 20), black, 0.032 * s, 0, 0);
        lens.rotation.x = Math.PI / 2;
        lens.scale.z = 0.82;
        const glint = mesh(new THREE.BoxGeometry(0.012, 0.003, 0.001), shine, 0.028 * s, 0.006, 0.0038);
        glint.rotation.z = 0.6;
        const arm = mesh(new THREE.BoxGeometry(0.004, 0.004, 0.07), black, 0.058 * s, 0.002, -0.03);
        arm.rotation.y = -0.2 * s;
      }
      mesh(new THREE.BoxGeometry(0.022, 0.004, 0.004), black, 0, 0.008, 0);
      g.position.set(0, 0.033, 0.1);
    }
    bone.add(g);
    this.accessory = g;
  }
}
