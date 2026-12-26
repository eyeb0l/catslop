// Geometry helpers: furniture is assembled from simple solids, painted with
// vertex colours and merged so that each piece costs one draw call.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from '../util.js';

/**
 * A material whose mesh can turn see-through when it hides the cat. Materials
 * made with the same `shared` value fade together.
 */
export function fadeMaterial(params = {}, shared = null) {
  const material = new THREE.MeshLambertMaterial(params);
  material.userData.fade = shared || { value: 1 };
  material.userData.base = { opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite };
  return material;
}

/** Show a faded material at `value` of its own opacity. */
export function applyFade(material, value) {
  const base = material.userData.base;
  const faded = value < 0.995;
  const transparent = base.transparent || faded;
  if (material.transparent !== transparent) {
    material.transparent = transparent;
    material.needsUpdate = true;
  }
  material.depthWrite = faded ? false : base.depthWrite;
  material.opacity = base.opacity * (faded ? value : 1);
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const _p = new THREE.Vector3();
const _c = new THREE.Color();

export class Piece {
  constructor() {
    this.parts = [];
  }

  /** Add any geometry at a position with a flat colour. */
  add(geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s));
    _c.set(color);
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    const pos = g.attributes.position;
    for (let i = 0; i < n; i++) {
      // A cheap ambient occlusion: darker close to the floor.
      const shade = 0.7 + 0.3 * Math.min(1, Math.max(0, pos.getY(i) / 0.4));
      colors[i * 3] = _c.r * shade;
      colors[i * 3 + 1] = _c.g * shade;
      colors[i * 3 + 2] = _c.b * shade;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  /** Box given by its extents. `r` rounds the corners. */
  box(x0, x1, y0, y1, z0, z1, color, r = 0) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const radius = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
    const g = radius > 0.002 ? new RoundedBoxGeometry(w, h, d, 3, radius) : new THREE.BoxGeometry(w, h, d);
    return this.add(g, color, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  }

  cyl(x, y0, y1, z, rBottom, color, rTop = rBottom, seg = 20, open = false) {
    return this.add(new THREE.CylinderGeometry(rTop, rBottom, y1 - y0, seg, 1, open), color, x, (y0 + y1) / 2, z);
  }

  ball(x, y, z, r, color, sx = 1, sy = 1, sz = 1) {
    const g = new THREE.SphereGeometry(r, 18, 12);
    g.scale(sx, sy, sz);
    return this.add(g, color, x, y, z);
  }

  mesh(material = fadeMaterial({ vertexColors: true })) {
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.parts = [];
    return mesh;
  }
}

export function canvasTexture(width, height, draw, { repeat, filter } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  draw(g, width, height, seeded(width * 31 + height));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  if (filter) texture.magFilter = filter;
  texture.userData.canvas = canvas;
  texture.userData.context = g;
  return texture;
}

export const TEXTURES = {
  planks: () => canvasTexture(512, 512, (g, w, h, r) => {
    const rows = 8;
    for (let i = 0; i < rows; i++) {
      let x = -r() * 200;
      while (x < w) {
        const len = 180 + r() * 220;
        const l = 33 + r() * 9;
        g.fillStyle = `hsl(${24 + r() * 7} ${38 + r() * 10}% ${l}%)`;
        g.fillRect(x, i * (h / rows), len, h / rows);
        g.strokeStyle = `hsla(20, 40%, ${l - 10}%, 0.35)`;
        g.lineWidth = 1;
        for (let k = 0; k < 9; k++) {
          const y = i * (h / rows) + r() * (h / rows);
          g.beginPath();
          g.moveTo(x, y);
          g.bezierCurveTo(x + len * 0.3, y + (r() - 0.5) * 8, x + len * 0.6, y + (r() - 0.5) * 8, x + len, y);
          g.stroke();
        }
        g.fillStyle = 'rgba(30, 14, 6, 0.55)';
        g.fillRect(x, i * (h / rows), 2, h / rows);
        x += len;
      }
      g.fillStyle = 'rgba(30, 14, 6, 0.6)';
      g.fillRect(0, i * (h / rows), w, 2);
    }
  }),
  tiles: (a, b) => canvasTexture(256, 256, (g, w, h, r) => {
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        g.fillStyle = (x + y) % 2 ? a : b;
        g.fillRect(x * 64, y * 64, 64, 64);
        g.fillStyle = `rgba(255,255,255,${r() * 0.05})`;
        g.fillRect(x * 64, y * 64, 64, 64);
      }
    }
    g.strokeStyle = 'rgba(20,20,30,0.25)';
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo(i * 64, 0); g.lineTo(i * 64, h);
      g.moveTo(0, i * 64); g.lineTo(w, i * 64);
      g.stroke();
    }
  }),
  carpet: (base) => canvasTexture(256, 256, (g, w, h, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
      g.fillRect(r() * w, r() * h, 2, 2);
    }
  }),
  rug: (bg, border, accent) => canvasTexture(512, 384, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = border;
    g.lineWidth = 26;
    g.strokeRect(22, 22, w - 44, h - 44);
    g.strokeStyle = accent;
    g.lineWidth = 6;
    g.strokeRect(52, 52, w - 104, h - 104);
    // A border of little fish.
    g.fillStyle = accent;
    const fish = (x, y, s) => {
      g.beginPath();
      g.ellipse(x, y, 13 * s, 7 * s, 0, 0, Math.PI * 2);
      g.moveTo(x - 11 * s, y);
      g.lineTo(x - 22 * s, y - 8 * s);
      g.lineTo(x - 22 * s, y + 8 * s);
      g.fill();
    };
    for (let x = 100; x < w - 80; x += 62) { fish(x, 84, 1); fish(x, h - 84, 1); }
    g.save();
    g.translate(w / 2, h / 2);
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      g.beginPath();
      g.ellipse(0, -48, 14, 42, 0, 0, Math.PI * 2);
      g.fillStyle = i % 2 ? border : accent;
      g.fill();
    }
    g.beginPath();
    g.arc(0, 0, 20, 0, Math.PI * 2);
    g.fillStyle = bg;
    g.fill();
    g.restore();
    for (let y = 0; y < h; y += 8) {
      g.fillStyle = 'rgba(0,0,0,0.08)';
      g.fillRect(0, y, w, 3);
    }
  }),
  /** Framed pictures: cats in oil, naturally. */
  painting: (kind) => canvasTexture(256, 320, (g, w, h, r) => {
    const skies = ['#24365e', '#d9a441', '#7a3b52', '#2f6b66'];
    g.fillStyle = skies[kind % 4];
    g.fillRect(0, 0, w, h);
    if (kind === 1) {
      // Still life: one fish on a plate.
      g.fillStyle = '#f4ead8';
      g.beginPath(); g.ellipse(128, 210, 100, 34, 0, 0, 7); g.fill();
      g.fillStyle = '#5b7f9e';
      g.beginPath(); g.ellipse(118, 196, 62, 24, -0.1, 0, 7); g.fill();
      g.beginPath(); g.moveTo(170, 190); g.lineTo(212, 164); g.lineTo(206, 214); g.fill();
      g.fillStyle = '#111';
      g.beginPath(); g.arc(82, 192, 5, 0, 7); g.fill();
    } else {
      // Portrait of an ancestor.
      const fur = ['#d9822f', '#8d8175', '#f3ead9', '#26232b'][kind % 4];
      g.fillStyle = fur;
      g.beginPath(); g.ellipse(128, 300, 92, 120, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(128, 140, 66, 0, 7); g.fill();
      for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(128 + s * 62, 120); g.lineTo(128 + s * 58, 42); g.lineTo(128 + s * 14, 82); g.fill();
      }
      g.fillStyle = '#f5e9cf';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 27, 134, 15, 17, 0, 0, 7); g.fill(); }
      g.fillStyle = '#161016';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 27, 134, 5, 13, 0, 0, 7); g.fill(); }
      g.fillStyle = '#e58a86';
      g.beginPath(); g.moveTo(118, 162); g.lineTo(138, 162); g.lineTo(128, 174); g.fill();
      // A ruff, because this one was important.
      g.fillStyle = '#efe6d8';
      for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(70 + i * 14.5, 212 + Math.sin(i) * 3, 15, 0, 7); g.fill(); }
    }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(255,240,200,${r() * 0.07})`;
      g.fillRect(r() * w, r() * h, 8 + r() * 14, 2);
    }
  }),
};
