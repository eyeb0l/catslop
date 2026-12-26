// The apartment: rooms, walls, doors, windows, furniture, lights and the view
// outside. North is -Z. Everything that can be stood on or bumped into is also
// listed in `colliders` as a box.
import * as THREE from 'three';
import { Piece, fadeMaterial, applyFade, canvasTexture, TEXTURES } from './build.js';
import { seeded, damp } from '../util.js';

const WALL_H = 2.15;

const C = {
  walnut: '#7a4a2e', walnutDark: '#54321f', oak: '#b98355', cream: '#f1e4cc', white: '#e9e6de',
  mustard: '#d9992f', coral: '#d8695c', teal: '#2f8a86', sage: '#7fa38a', navy: '#2d3d66',
  steel: '#aeb8c6', slate: '#4a5066', black: '#1d1b24', sisal: '#c9a66b', felt: '#8793b5',
};

export class World {
  constructor() {
    this.group = new THREE.Group();
    this.colliders = [];
    this.occluders = [];
    this.interactables = [];
    this.doors = {};
    this.lamps = {};
    this.spawns = [];
    this.animated = [];
    this.floors();
    this.walls();
    this.livingRoom();
    this.kitchen();
    this.study();
    this.bedroom();
    this.outside();
    this.lights();
  }

  solid(x0, x1, y0, y1, z0, z1, extra) {
    const c = { min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1), ...extra };
    this.colliders.push(c);
    return c;
  }

  /** Register a mesh (and friends) that should dissolve when it hides the cat. */
  occluder(objects, fade, box) {
    const group = new THREE.Group();
    for (const o of objects) group.add(o);
    this.group.add(group);
    const bounds = box || new THREE.Box3().setFromObject(group);
    const entry = { group, box: bounds, fade, target: 1 };
    this.occluders.push(entry);
    return entry;
  }

  /** Build a furniture piece that can fade. */
  furniture(build) {
    const piece = new Piece();
    build(piece);
    const mesh = piece.mesh();
    return this.occluder([mesh], mesh.material.userData.fade);
  }

  plane(w, d, texture, x, y, z, extra = {}) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: texture, ...extra }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  floors() {
    const planks = (rx, ry) => { const t = TEXTURES.planks(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
    this.plane(7.5, 5.5, planks(3, 2.2), -2.25, 0, 2.25);
    const tiles = TEXTURES.tiles('#cfc3a8', '#8fae9a');
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
    tiles.repeat.set(2.8, 3.4);
    this.plane(4.5, 5.5, tiles, 3.75, 0, 2.25);
    this.plane(5.5, 4.5, planks(2.2, 1.8), -3.25, 0, -2.75, { color: '#b9a796' });
    const carpet = TEXTURES.carpet('#6d5578');
    carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping;
    carpet.repeat.set(5, 3.5);
    this.plane(6.5, 4.5, carpet, 2.75, 0, -2.75);
    const bath = TEXTURES.tiles('#dce8ee', '#5f86a8');
    bath.wrapS = bath.wrapT = THREE.RepeatWrapping;
    bath.repeat.set(1.5, 1.5);
    this.plane(2.0, 1.95, bath, -4.95, 0.003, -3.98);
    // Plinth under the whole flat, so it reads as a building from outside.
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.5, 10.3), new THREE.MeshLambertMaterial({ color: '#232742' }));
    plinth.position.y = -0.26;
    this.group.add(plinth);
  }

  /**
   * A wall along the X axis (at z = `at`) or the Z axis (at x = `at`), with a
   * different paint colour on each side and optional openings.
   */
  wall(axis, at, from, to, negColor, posColor, openings = [], decorate = []) {
    const cuts = [from, to];
    for (const o of openings) cuts.push(o.from, o.to);
    for (let v = from + 2.2; v < to - 0.6; v += 2.2) cuts.push(v);
    cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1];
      if (b - a < 0.02) continue;
      const mid = (a + b) / 2;
      const opening = openings.find((o) => mid > o.from && mid < o.to);
      const spans = opening ? [[0, opening.y0], [opening.y1, WALL_H]] : [[0, WALL_H]];
      const piece = new Piece();
      for (const [y0, y1] of spans) {
        if (y1 - y0 < 0.02) continue;
        for (const [side, color] of [[-1, negColor], [1, posColor]]) {
          const t0 = Math.min(at, at + 0.06 * side), t1 = Math.max(at, at + 0.06 * side);
          if (axis === 'x') piece.box(a, b, y0, y1, t0, t1, color);
          else piece.box(t0, t1, y0, y1, a, b, color);
          if (y0 === 0) {
            const s0 = Math.min(at + 0.06 * side, at + 0.078 * side), s1 = Math.max(at + 0.06 * side, at + 0.078 * side);
            if (axis === 'x') piece.box(a, b, 0, 0.09, s0, s1, C.cream);
            else piece.box(s0, s1, 0, 0.09, a, b, C.cream);
          }
          if (y1 === WALL_H) {
            const s0 = Math.min(at, at + 0.075 * side), s1 = Math.max(at, at + 0.075 * side);
            if (axis === 'x') piece.box(a, b, WALL_H, WALL_H + 0.05, s0, s1, C.cream);
            else piece.box(s0, s1, WALL_H, WALL_H + 0.05, a, b, C.cream);
          }
        }
        if (axis === 'x') this.solid(a, b, y0, y1, at - 0.06, at + 0.06, { noPerch: true, wall: true });
        else this.solid(at - 0.06, at + 0.06, y0, y1, a, b, { noPerch: true, wall: true });
      }
      const mesh = piece.parts.length ? piece.mesh() : null;
      const fade = mesh ? mesh.material.userData.fade : { value: 1 };
      const extras = [];
      for (const d of decorate) {
        if (d.at >= a && d.at < b) extras.push(...d.make(fade));
      }
      const box = axis === 'x'
        ? new THREE.Box3(new THREE.Vector3(a, 0, at - 0.08), new THREE.Vector3(b, WALL_H, at + 0.08))
        : new THREE.Box3(new THREE.Vector3(at - 0.08, 0, a), new THREE.Vector3(at + 0.08, WALL_H, b));
      this.occluder(mesh ? [mesh, ...extras] : extras, fade, box).wall = true;
    }
  }

  /** A window frame with a pale sill, drawn in the wall's fade group. */
  windowDecor(z, x0, x1, y0, y1, curtain, inward) {
    return {
      at: (x0 + x1) / 2,
      make: (fade) => {
        const p = new Piece();
        const t = 0.045;
        p.box(x0 - t, x0, y0 - t, y1 + t, z - 0.09, z + 0.09, C.white);
        p.box(x1, x1 + t, y0 - t, y1 + t, z - 0.09, z + 0.09, C.white);
        p.box(x0, x1, y1, y1 + t, z - 0.09, z + 0.09, C.white);
        p.box(x0, x1, y0 - t, y0, z - 0.09, z + 0.09, C.white);
        p.box((x0 + x1) / 2 - 0.012, (x0 + x1) / 2 + 0.012, y0, y1, z - 0.012, z + 0.012, C.white);
        p.box(x0, x1, (y0 + y1) / 2 - 0.012, (y0 + y1) / 2 + 0.012, z - 0.012, z + 0.012, C.white);
        if (curtain) {
          const cz = z + inward * 0.11;
          for (const [cx, dir] of [[x0 - 0.2, 1], [x1 + 0.2, -1]]) {
            for (let i = -2; i <= 2; i++) p.cyl(cx + i * 0.052, Math.max(0.1, y0 - 0.55), y1 + 0.14, cz, 0.038, curtain, 0.03, 8);
            p.box(cx - 0.15, cx + 0.15, y0 + 0.06, y0 + 0.11, cz - 0.045, cz + 0.045, dir > 0 ? C.mustard : C.mustard);
          }
          p.box(x0 - 0.42, x1 + 0.42, y1 + 0.14, y1 + 0.17, cz - 0.015, cz + 0.015, C.walnutDark);
        }
        const mesh = p.mesh(fadeMaterial({ vertexColors: true }, fade));
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ color: '#9fc0ff', transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide }));
        glass.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
        return [mesh, glass];
      },
    };
  }

  painting(axis, at, along, y, w, h, kind, facing) {
    return {
      at: along,
      make: (fade) => {
        const frame = new Piece();
        const off = 0.065 * facing;
        const depth = 0.014;
        if (axis === 'x') frame.box(along - w / 2 - 0.035, along + w / 2 + 0.035, y - h / 2 - 0.035, y + h / 2 + 0.035, at + off - depth, at + off + depth, C.walnutDark, 0.01);
        else frame.box(at + off - depth, at + off + depth, y - h / 2 - 0.035, y + h / 2 + 0.035, along - w / 2 - 0.035, along + w / 2 + 0.035, C.walnutDark, 0.01);
        const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fadeMaterial({ map: TEXTURES.painting(kind), emissive: '#222222' }, fade));
        const front = at + off + (depth + 0.002) * facing;
        if (axis === 'x') { art.position.set(along, y, front); art.rotation.y = facing > 0 ? 0 : Math.PI; }
        else { art.position.set(front, y, along); art.rotation.y = facing > 0 ? Math.PI / 2 : -Math.PI / 2; }
        return [frame.mesh(fadeMaterial({ vertexColors: true }, fade)), art];
      },
    };
  }

  door(name, hinge, dirX, dirZ, openAngle, color) {
    const len = 1.2 + (name === 'kitchen' ? 0.2 : 0);
    const piece = new Piece();
    const box = (a, b, y0, y1, t, col) => {
      if (dirX) piece.box(Math.min(a * dirX, b * dirX), Math.max(a * dirX, b * dirX), y0, y1, -t, t, col, 0.006);
      else piece.box(-t, t, y0, y1, Math.min(a * dirZ, b * dirZ), Math.max(a * dirZ, b * dirZ), col, 0.006);
    };
    box(0.02, len - 0.02, 0.01, 1.93, 0.022, color);
    for (const [y0, y1] of [[0.16, 0.86], [1.02, 1.76]]) box(0.16, len - 0.16, y0, y1, 0.028, C.oak);
    box(len - 0.14, len - 0.08, 0.9, 0.95, 0.05, '#e7c558');
    const mesh = piece.mesh();
    const pivot = new THREE.Group();
    pivot.position.set(hinge[0], 0, hinge[1]);
    pivot.add(mesh);
    const x0 = Math.min(hinge[0], hinge[0] + dirX * len) - (dirX ? 0 : 0.06), x1 = Math.max(hinge[0], hinge[0] + dirX * len) + (dirX ? 0 : 0.06);
    const z0 = Math.min(hinge[1], hinge[1] + dirZ * len) - (dirZ ? 0 : 0.06), z1 = Math.max(hinge[1], hinge[1] + dirZ * len) + (dirZ ? 0 : 0.06);
    const collider = this.solid(x0, x1, 0, 1.95, z0, z1, { noPerch: true, wall: true });
    const shut = new THREE.Box3(collider.min.clone(), collider.max.clone());
    const occ = this.occluder([pivot], mesh.material.userData.fade, shut);
    occ.wall = true;
    // Where the leaf ends up when open, so it can still get out of the camera's way.
    pivot.rotation.y = openAngle;
    pivot.updateMatrixWorld(true);
    const swung = new THREE.Box3().setFromObject(pivot);
    pivot.rotation.y = 0;
    this.doors[name] = { pivot, collider, occ, shut, swung, openAngle, open: false, angle: 0 };
  }

  setDoor(name, open, instant = false) {
    const d = this.doors[name];
    d.open = open;
    d.collider.off = open;
    d.occ.box = open ? d.swung : d.shut;
    if (instant) d.pivot.rotation.y = d.angle = open ? d.openAngle : 0;
  }

  walls() {
    const living = '#4b648f', kitchen = '#5f8a78', study = '#8a6a4e', bedroom = '#77527f', out = '#343a5c';
    // South.
    this.wall('x', 5, -6, 1.5, living, out, [{ from: -3.4, to: -1.4, y0: 0.75, y1: 1.85 }], [this.windowDecor(5, -3.4, -1.4, 0.75, 1.85, C.coral, -1)]);
    this.wall('x', 5, 1.5, 6, kitchen, out, [{ from: 3.3, to: 4.7, y0: 1.15, y1: 1.85 }], [this.windowDecor(5, 3.3, 4.7, 1.15, 1.85, null, -1)]);
    // North.
    this.wall('x', -5, -6, -0.5, out, study, [{ from: -4.1, to: -2.9, y0: 1.05, y1: 1.85 }], [this.windowDecor(-5, -4.1, -2.9, 1.05, 1.85, C.sage, 1), this.mirror()]);
    this.wall('x', -5, -0.5, 6, out, bedroom, [{ from: 3.35, to: 4.85, y0: 0.95, y1: 1.85 }], [this.windowDecor(-5, 3.35, 4.85, 0.95, 1.85, C.mustard, 1)]);
    // West and east.
    this.wall('z', -6, -0.5, 5, out, living, [], [this.painting('z', -6, 2.3, 1.45, 0.55, 0.69, 0, 1), this.painting('z', -6, 0.55, 1.5, 0.34, 0.42, 1, 1)]);
    this.wall('z', -6, -5, -0.5, out, study, [], []);
    this.wall('z', 6, -0.5, 5, kitchen, out, [], []);
    this.wall('z', 6, -5, -0.5, bedroom, out, [], [this.painting('z', 6, -2.9, 1.5, 0.75, 0.55, 2, -1)]);
    // Between the north and south halves.
    this.wall('x', -0.5, -6, -0.5, study, living, [{ from: -3.7, to: -2.5, y0: 0, y1: 1.95 }], [this.painting('x', -0.5, -1.32, 1.5, 0.42, 0.52, 3, 1)]);
    this.wall('x', -0.5, -0.5, 1.5, bedroom, living, [{ from: 0.1, to: 1.3, y0: 0, y1: 1.95 }]);
    this.wall('x', -0.5, 1.5, 6, bedroom, kitchen, [], [this.painting('x', -0.5, 3.2, 1.45, 0.5, 0.62, 1, 1)]);
    // Living room / kitchen and study / bedroom.
    this.wall('z', 1.5, -0.5, 5, living, kitchen, [{ from: 1.5, to: 2.9, y0: 0, y1: 1.95 }], [this.painting('z', 1.5, 0.6, 1.45, 0.4, 0.5, 2, -1)]);
    this.wall('z', -0.5, -5, -0.5, study, bedroom, [], [this.painting('z', -0.5, -2.2, 1.45, 0.45, 0.56, 3, -1)]);
    this.door('kitchen', [1.5, 2.9], 0, -1, -Math.PI * 0.52, C.walnut);
    this.door('study', [-3.7, -0.5], 1, 0, Math.PI * 0.52, C.walnut);
    this.door('bedroom', [1.3, -0.5], -1, 0, -Math.PI * 0.52, C.walnut);
  }

  mirror() {
    return {
      at: -3.7,
      make: (fade) => {
        const p = new Piece();
        p.box(-4.14, -3.4, 0.98, 1.72, -4.945, -4.925, C.white, 0.01);
        const tex = canvasTexture(128, 128, (g) => {
          const grad = g.createLinearGradient(0, 0, 128, 128);
          grad.addColorStop(0, '#7f9fc8');
          grad.addColorStop(0.45, '#c8dcf4');
          grad.addColorStop(0.55, '#8faad0');
          grad.addColorStop(1, '#53698f');
          g.fillStyle = grad;
          g.fillRect(0, 0, 128, 128);
        });
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), fadeMaterial({ map: tex, emissive: '#141c2c' }, fade));
        glass.position.set(-3.77, 1.35, -4.922);
        return [p.mesh(fadeMaterial({ vertexColors: true }, fade)), glass];
      },
    };
  }

  spawn(type, x, y, z, extra = {}) {
    this.spawns.push({ type, x, y, z, ...extra });
  }

  livingRoom() {
    // Sofa.
    this.furniture((p) => {
      for (const x of [-5.86, -5.16]) for (const z of [1.33, 3.27]) p.cyl(x, 0, 0.2, z, 0.022, C.walnutDark, 0.032, 8);
      p.box(-5.94, -5.08, 0.2, 0.39, 1.25, 3.35, C.mustard, 0.04);
      p.box(-5.72, -5.09, 0.37, 0.47, 1.45, 2.29, '#e4a63b', 0.045);
      p.box(-5.72, -5.09, 0.37, 0.47, 2.31, 3.15, '#e4a63b', 0.045);
      p.box(-5.94, -5.68, 0.36, 0.88, 1.27, 3.33, C.mustard, 0.1);
      p.box(-5.94, -5.08, 0.3, 0.64, 1.25, 1.46, C.mustard, 0.08);
      p.box(-5.94, -5.08, 0.3, 0.64, 3.14, 3.35, C.mustard, 0.08);
      p.add(new THREE.SphereGeometry(0.17, 14, 10).scale(0.45, 1, 1), C.coral, -5.62, 0.62, 1.66, 0, 0, 0.3);
      p.add(new THREE.SphereGeometry(0.17, 14, 10).scale(0.45, 1, 1), C.teal, -5.62, 0.62, 2.96, 0, 0, 0.3);
    });
    this.solid(-5.94, -5.08, 0.2, 0.47, 1.25, 3.35, { hide: true });
    this.solid(-5.94, -5.68, 0.47, 0.88, 1.27, 3.33);
    this.solid(-5.94, -5.08, 0.47, 0.64, 1.25, 1.46);
    this.solid(-5.94, -5.08, 0.47, 0.64, 3.14, 3.35);
    this.interactables.push({ type: 'scratch', x: -5.3, y: 0, z: 1.13, r: 0.4, face: [0, 1] });

    this.plane(2.6, 2.75, TEXTURES.rug('#a34b4f', '#f0d9a8', '#f0d9a8'), -3.95, 0.006, 2.35).rotation.z = Math.PI / 2;

    // Coffee table.
    this.furniture((p) => {
      p.box(-4.5, -3.72, 0.37, 0.42, 1.65, 2.95, C.walnut, 0.02);
      for (const x of [-4.43, -3.79]) for (const z of [1.73, 2.87]) p.cyl(x, 0, 0.37, z, 0.018, C.walnutDark, 0.028, 8);
    });
    this.solid(-4.5, -3.72, 0.37, 0.42, 1.65, 2.95, { hide: true });
    this.spawn('mug', -3.86, 0.42, 1.85, { color: '#e0584f' });
    this.spawn('remote', -4.22, 0.42, 2.72, { rot: 0.5 });
    this.spawn('magazine', -4.12, 0.42, 2.15, { rot: -0.3 });
    this.spawn('candle', -3.84, 0.42, 2.6, { color: '#f1e2c0' });
    this.spawn('glass', -4.34, 0.42, 1.82);

    // Side table with the lamp.
    this.furniture((p) => {
      p.box(-5.93, -5.45, 0.5, 0.55, 3.5, 3.98, C.walnut, 0.015);
      for (const x of [-5.88, -5.5]) for (const z of [3.55, 3.93]) p.cyl(x, 0, 0.5, z, 0.016, C.walnutDark, 0.02, 8);
    });
    this.solid(-5.93, -5.45, 0.5, 0.55, 3.5, 3.98);
    this.spawn('lamp', -5.7, 0.55, 3.74, { color: C.coral, light: 'living' });

    // Window seat: a footstool and the sill.
    this.furniture((p) => {
      p.box(-3.5, -2.98, 0.3, 0.42, 4.26, 4.76, C.teal, 0.05);
      for (const x of [-3.43, -3.05]) for (const z of [4.33, 4.69]) p.cyl(x, 0, 0.3, z, 0.018, C.walnutDark, 0.025, 8);
    });
    this.solid(-3.5, -2.98, 0.1, 0.42, 4.26, 4.76);
    this.furniture((p) => {
      p.box(-3.45, -1.35, 0.7, 0.75, 4.68, 5.0, C.white, 0.012);
    });
    this.solid(-3.45, -1.35, 0.7, 0.75, 4.68, 5.0);
    this.spawn('smallPlant', -3.28, 0.75, 4.84, { color: '#c2643d' });
    this.spawn('snowglobe', -1.58, 0.75, 4.84);

    // Bookshelf.
    this.furniture((p) => {
      p.box(-5.93, -5.89, 0, 1.85, -0.44, -0.08, C.walnut);
      p.box(-4.69, -4.65, 0, 1.85, -0.44, -0.08, C.walnut);
      p.box(-5.89, -4.69, 0, 1.85, -0.445, -0.425, C.walnutDark);
      for (const top of [0.08, 0.5, 0.95, 1.4]) p.box(-5.89, -4.69, top - 0.035, top, -0.43, -0.08, C.walnut);
      p.box(-5.93, -4.65, 1.81, 1.85, -0.44, -0.07, C.walnut, 0.008);
      const r = seeded(11);
      const spines = [C.coral, C.teal, C.navy, C.mustard, C.sage, C.cream, '#8c4668'];
      for (const [top, x0, x1] of [[0.08, -5.86, -4.75], [0.5, -5.86, -5.4], [0.95, -5.12, -4.74], [1.4, -5.86, -5.48]]) {
        let x = x0;
        while (x < x1) {
          const w = 0.025 + r() * 0.03, h = 0.22 + r() * 0.12;
          p.box(x, x + w, top, top + h, -0.41, -0.2 - r() * 0.04, spines[(r() * spines.length) | 0], 0.004);
          x += w + 0.003;
        }
      }
    });
    this.solid(-5.93, -5.89, 0, 1.81, -0.44, -0.08, { noPerch: true });
    this.solid(-4.69, -4.65, 0, 1.81, -0.44, -0.08, { noPerch: true });
    for (const top of [0.08, 0.5, 0.95, 1.4]) this.solid(-5.89, -4.69, top - 0.035, top, -0.43, -0.08);
    this.solid(-5.93, -4.65, 1.81, 1.85, -0.44, -0.07);
    this.spawn('trophy', -5.05, 0.5, -0.17);
    this.spawn('vase', -5.62, 0.95, -0.19, { color: '#3f6fb5' });
    this.spawn('dogFigurine', -5.3, 0.95, -0.17);
    this.spawn('frame', -5.2, 1.4, -0.2);
    this.spawn('jar', -4.86, 1.4, -0.18, { color: '#6fb7a8' });
    this.spawn('vase', -5.45, 1.85, -0.22, { color: '#d8695c' });
    this.spawn('snowglobe', -4.92, 1.85, -0.2);

    // Cat tree.
    this.furniture((p) => {
      p.box(-4.5, -3.72, 0, 0.05, -0.44, 0.34, C.felt, 0.015);
      p.cyl(-4.08, 0.05, 1.3, -0.3, 0.05, C.sisal, 0.05, 12);
      p.cyl(-3.86, 0.05, 0.41, 0.16, 0.045, C.sisal, 0.045, 12);
      p.cyl(-4.4, 0.05, 0.86, -0.28, 0.045, C.sisal, 0.045, 12);
      for (const y of [0.2, 0.4, 0.6, 0.8, 1.0, 1.2]) p.add(new THREE.TorusGeometry(0.052, 0.006, 5, 14), '#a8854f', -4.08, y, -0.3, Math.PI / 2);
      p.box(-4.04, -3.6, 0.4, 0.45, -0.08, 0.38, C.felt, 0.022);
      p.box(-4.56, -4.14, 0.85, 0.9, -0.44, -0.02, C.felt, 0.022);
      p.box(-4.14, -3.68, 1.3, 1.35, -0.44, 0.02, C.felt, 0.022);
      p.cyl(-3.68, 0.3, 0.4, 0.34, 0.001, C.coral, 0.001, 4);
      p.ball(-3.68, 0.27, 0.34, 0.03, C.coral);
    });
    this.solid(-4.04, -3.6, 0.4, 0.45, -0.08, 0.38);
    this.solid(-4.56, -4.14, 0.85, 0.9, -0.44, -0.02);
    this.solid(-4.14, -3.68, 1.3, 1.35, -0.44, 0.02);
    this.solid(-4.13, -4.03, 0, 1.3, -0.35, -0.25, { noPerch: true });

    // TV stand and television.
    this.furniture((p) => {
      p.box(-2.28, -0.38, 0.07, 0.5, -0.44, 0.02, C.oak, 0.015);
      for (const x of [-2.2, -0.46]) for (const z of [-0.39, -0.03]) p.cyl(x, 0, 0.07, z, 0.018, C.walnutDark, 0.025, 8);
      for (const x0 of [-2.23, -1.6, -0.97]) {
        p.box(x0, x0 + 0.54, 0.13, 0.44, 0.012, 0.028, C.walnut, 0.008);
        p.box(x0 + 0.21, x0 + 0.33, 0.36, 0.39, 0.025, 0.045, '#e7c558', 0.005);
      }
      p.box(-1.46, -1.18, 0.5, 0.515, -0.38, -0.2, C.black, 0.004);
      p.box(-1.36, -1.28, 0.5, 0.6, -0.36, -0.33, C.black);
      p.box(-1.72, -0.92, 0.57, 1.06, -0.39, -0.33, C.black, 0.012);
    });
    this.solid(-2.28, -0.38, 0.07, 0.5, -0.44, 0.02);
    this.solid(-1.72, -0.92, 0.5, 1.06, -0.39, -0.33, { noPerch: true });
    // Late-night fish television.
    const tv = canvasTexture(192, 112, () => {});
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.43), new THREE.MeshBasicMaterial({ map: tv }));
    screen.position.set(-1.32, 0.815, -0.327);
    this.group.add(screen);
    let next = 0;
    this.animated.push((t) => {
      if (t < next) return;
      next = t + 0.12;
      const g = tv.userData.context;
      const grad = g.createLinearGradient(0, 0, 0, 112);
      grad.addColorStop(0, '#2a7fb8');
      grad.addColorStop(1, '#0d3a63');
      g.fillStyle = grad;
      g.fillRect(0, 0, 192, 112);
      for (let i = 0; i < 3; i++) {
        const dir = i % 2 ? -1 : 1;
        const x = ((((t * (22 + i * 9) * dir + i * 83) % 240) + 240) % 240) - 24;
        const y = 26 + i * 30 + Math.sin(t * 2 + i) * 6;
        g.fillStyle = ['#ffb347', '#ff6f7d', '#ffe66d'][i];
        g.beginPath();
        g.ellipse(x, y, 13, 7, 0, 0, 7);
        g.moveTo(x - 10 * dir, y);
        g.lineTo(x - 22 * dir, y - 8);
        g.lineTo(x - 22 * dir, y + 8);
        g.fill();
        g.fillStyle = '#10131c';
        g.fillRect(x + 6 * dir, y - 3, 2, 2);
      }
      tv.needsUpdate = true;
    });
    this.fishbowl(-2.02, 0.5, -0.19);
    this.spawn('remote', -1.3, 0.5, -0.07, { rot: 1.7 });
    this.spawn('dogFigurine', -0.82, 0.5, -0.14);
    this.spawn('smallPlant', -0.54, 0.5, -0.22, { color: '#5b7fa8' });

    // Scratching post.
    this.furniture((p) => {
      p.box(0.78, 1.14, 0, 0.04, 0.16, 0.52, C.felt, 0.012);
      p.cyl(0.96, 0.04, 0.55, 0.34, 0.06, C.sisal, 0.06, 14);
      for (let y = 0.09; y < 0.54; y += 0.035) p.add(new THREE.TorusGeometry(0.062, 0.005, 5, 16), '#a8854f', 0.96, y, 0.34, Math.PI / 2);
      p.cyl(0.96, 0.55, 0.6, 0.34, 0.2, C.felt, 0.2, 20);
    });
    this.solid(0.9, 1.02, 0, 0.55, 0.28, 0.4, { noPerch: true });
    this.solid(0.79, 1.13, 0.55, 0.6, 0.17, 0.51);
    this.interactables.push({ type: 'scratch', x: 0.96, y: 0, z: 0.34, r: 0.42, post: true });

    // Cardboard delivery box.
    const carton = this.furniture((p) => {
      const card = '#b98a56';
      p.box(-1.2, -0.6, 0.0, 0.012, 3.4, 4.0, '#a37746');
      p.box(-1.2, -0.6, 0, 0.2, 3.4, 3.42, card);
      p.box(-1.2, -0.6, 0, 0.2, 3.98, 4.0, card);
      p.box(-1.2, -1.18, 0, 0.2, 3.42, 3.98, card);
      p.box(-0.62, -0.6, 0, 0.2, 3.42, 3.98, card);
      p.add(new THREE.BoxGeometry(0.6, 0.012, 0.18), '#c79a66', -0.9, 0.225, 4.075, 0.5);
      p.add(new THREE.BoxGeometry(0.18, 0.012, 0.6), '#c79a66', -1.275, 0.215, 3.7, 0, 0, 0.45);
      p.box(-1.0, -0.8, 0.05, 0.13, 4.001, 4.004, C.cream);
      p.box(-0.599, -0.596, 0.09, 0.14, 3.5, 3.9, '#d8c9a4');
    });
    // You are meant to be seen in the box, so it never dissolves.
    carton.off = true;
    this.solid(-1.2, -0.6, 0, 0.19, 3.4, 3.43, { noPerch: true });
    this.solid(-1.2, -0.6, 0, 0.19, 3.97, 4.0, { noPerch: true });
    this.solid(-1.2, -1.17, 0, 0.19, 3.43, 3.97, { noPerch: true });
    this.solid(-0.63, -0.6, 0, 0.19, 3.43, 3.97, { noPerch: true });
    this.interactables.push({ type: 'box', x: -0.9, y: 0, z: 3.7, r: 0.62 });

    // Cat bed.
    this.furniture((p) => {
      p.cyl(0.75, 0, 0.035, 4.42, 0.3, C.navy, 0.3, 28);
      p.add(new THREE.TorusGeometry(0.265, 0.065, 10, 28), '#3f5590', 0.75, 0.05, 4.42, Math.PI / 2);
      p.cyl(0.75, 0.03, 0.05, 4.42, 0.21, C.cream, 0.2, 24);
    });
    this.interactables.push({ type: 'catbed', x: 0.75, y: 0, z: 4.42, r: 0.45 });

    // Things that live on the floor.
    this.spawn('yarn', -2.3, 0, 2.0, { color: '#e0574d' });
    this.spawn('toyMouse', -0.35, 0, 4.1, { rot: 2.2 });
    this.spawn('ball', -3.1, 0, 3.6, { color: '#5ad1c4' });

    // A big plant that is decorative on purpose.
    this.furniture((p) => {
      p.cyl(-5.55, 0, 0.34, 4.55, 0.16, '#b85c38', 0.22, 18);
      const r = seeded(5);
      for (let i = 0; i < 16; i++) {
        const a = r() * 6.28, tilt = 0.3 + r() * 0.7, len = 0.25 + r() * 0.3;
        const x = -5.55 + Math.sin(a) * Math.sin(tilt) * len, z = 4.55 + Math.cos(a) * Math.sin(tilt) * len, y = 0.38 + Math.cos(tilt) * len * 1.5;
        p.add(new THREE.SphereGeometry(0.11, 10, 6).scale(0.5, 0.12, 1), i % 2 ? '#3f8a62' : '#2f7254', x, y, z, tilt * 0.6, a, 0);
        p.add(new THREE.CylinderGeometry(0.006, 0.008, y - 0.3, 4), '#2f7254', (x - 5.55) / 2, (y + 0.3) / 2, (z + 4.55) / 2);
      }
    });
    this.solid(-5.77, -5.33, 0, 0.34, 4.33, 4.77, { noPerch: true });
  }

  /** Too heavy to shift, but the resident minds being tapped. */
  fishbowl(x, y, z) {
    const p = new Piece();
    p.cyl(x, y, y + 0.014, z, 0.075, C.walnutDark, 0.075, 24);
    p.cyl(x, y + 0.016, y + 0.03, z, 0.07, '#d9c48f', 0.07, 24);
    p.add(new THREE.ConeGeometry(0.018, 0.07, 6), '#3f9a68', x - 0.04, y + 0.065, z - 0.02);
    p.add(new THREE.TorusGeometry(0.066, 0.006, 6, 28), '#cfeaff', x, y + 0.172, z, Math.PI / 2);
    this.group.add(p.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
    const water = new THREE.Mesh(new THREE.SphereGeometry(0.099, 28, 20, 0, Math.PI * 2, 0.55, Math.PI - 0.95), new THREE.MeshLambertMaterial({ color: '#9fd4f5', transparent: true, opacity: 0.34, emissive: '#16405c', depthWrite: false }));
    water.position.set(x, y + 0.092, z);
    this.group.add(water);
    const fish = new THREE.Group();
    const orange = new THREE.MeshBasicMaterial({ color: '#ff9436' });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 8), orange);
    body.scale.set(0.65, 0.8, 1.35);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.022, 4), orange);
    tail.rotation.x = Math.PI / 2;
    tail.scale.x = 0.3;
    tail.position.z = -0.028;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: '#111111' }));
    eye.position.set(0.01, 0.003, 0.014);
    fish.add(body, tail, eye);
    this.group.add(fish);
    this.fishPanic = 0;
    let angle = 0, last = 0;
    this.animated.push((t) => {
      const dt = Math.min(0.1, Math.max(0, t - last));
      last = t;
      this.fishPanic = Math.max(0, this.fishPanic - dt);
      angle += dt * (this.fishPanic > 0 ? 9 : 0.8);
      fish.position.set(x + Math.sin(angle) * 0.045, y + 0.09 + Math.sin(t * 1.3) * 0.015, z + Math.cos(angle) * 0.045);
      fish.rotation.y = angle + Math.PI / 2;
      tail.rotation.z = Math.sin(t * (this.fishPanic > 0 ? 40 : 7)) * 0.5;
    });
    this.solid(x - 0.08, x + 0.08, y, y + 0.18, z - 0.08, z + 0.08, { noPerch: true });
    this.interactables.push({ type: 'fishbowl', x, y, z, r: 0.45 });
  }

  kitchen() {
    const cab = '#e7dcc3', top = '#5d4a52';
    this.furniture((p) => {
      p.box(5.37, 5.94, 0, 0.86, 0.66, 4.94, cab, 0.012);
      p.box(5.31, 5.94, 0.86, 0.9, 0.62, 4.94, top, 0.012);
      for (let z = 0.72; z < 4.3; z += 0.6) {
        p.box(5.355, 5.37, 0.1, 0.6, z, z + 0.54, '#d8cbac', 0.008);
        p.box(5.355, 5.37, 0.65, 0.81, z, z + 0.54, '#d8cbac', 0.008);
        p.box(5.335, 5.355, 0.72, 0.745, z + 0.19, z + 0.35, C.steel, 0.006);
        p.box(5.335, 5.355, 0.5, 0.525, z + 0.19, z + 0.35, C.steel, 0.006);
      }
    });
    this.solid(5.33, 5.94, 0, 0.9, 0.62, 4.94);
    this.furniture((p) => {
      p.box(3.0, 5.35, 0, 0.86, 4.4, 4.94, cab, 0.012);
      p.box(2.96, 5.32, 0.86, 0.9, 4.35, 4.94, top, 0.012);
      for (let x = 3.06; x < 5.1; x += 0.56) {
        p.box(x, x + 0.5, 0.1, 0.8, 4.385, 4.4, '#d8cbac', 0.008);
        p.box(x + 0.17, x + 0.33, 0.7, 0.725, 4.365, 4.385, C.steel, 0.006);
      }
      p.box(3.78, 4.32, 0.9, 0.903, 4.48, 4.84, '#8b93a3');
      p.cyl(4.05, 0.9, 1.06, 4.88, 0.018, C.steel, 0.018, 10);
      p.add(new THREE.TorusGeometry(0.05, 0.014, 8, 14, Math.PI), C.steel, 4.05, 1.06, 4.83, 0, Math.PI / 2);
    });
    this.solid(2.98, 5.33, 0, 0.9, 4.37, 4.94);
    this.furniture((p) => {
      p.box(5.66, 5.94, 1.5, 2.1, 2.3, 3.9, C.sage, 0.02);
      p.box(5.645, 5.66, 1.54, 2.06, 2.34, 3.08, '#94b79c', 0.006);
      p.box(5.645, 5.66, 1.54, 2.06, 3.12, 3.86, '#94b79c', 0.006);
      for (const z of [3.02, 3.18]) p.box(5.63, 5.645, 1.6, 1.74, z, z + 0.02, C.steel);
    });
    this.solid(5.66, 5.94, 1.5, 2.1, 2.3, 3.9, { noPerch: true });
    // Fridge.
    this.furniture((p) => {
      p.box(5.24, 5.94, 0.02, 1.75, -0.42, 0.48, '#d7e2e8', 0.05);
      p.box(5.232, 5.244, 1.14, 1.155, -0.4, 0.46, '#9aa9b4');
      p.box(5.2, 5.235, 1.22, 1.6, 0.34, 0.37, C.steel, 0.008);
      p.box(5.2, 5.235, 0.55, 1.05, 0.34, 0.37, C.steel, 0.008);
      for (const [y, z, c] of [[1.45, -0.18, C.coral], [1.35, 0.06, C.mustard], [0.9, -0.1, C.teal]]) {
        p.add(new THREE.SphereGeometry(0.035, 10, 6).scale(0.25, 0.6, 1.2), c, 5.232, y, z);
      }
      p.box(5.234, 5.237, 0.62, 0.86, -0.3, -0.12, C.cream);
    });
    this.solid(5.22, 5.94, 0, 1.75, -0.42, 0.48);
    // Microwave.
    this.furniture((p) => {
      p.box(5.46, 5.94, 0.9, 1.22, 0.66, 1.24, C.slate, 0.02);
      p.box(5.448, 5.46, 0.94, 1.18, 0.7, 1.06, '#141824', 0.004);
      p.box(5.448, 5.46, 1.12, 1.16, 1.1, 1.2, '#6effa8');
      p.cyl(5.45, 0.97, 1.01, 1.15, 0.02, C.steel, 0.02, 10);
    });
    this.solid(5.46, 5.94, 0.9, 1.22, 0.66, 1.24);
    // Stool.
    this.furniture((p) => {
      p.cyl(4.93, 0.46, 0.52, 1.9, 0.21, C.coral, 0.21, 22);
      for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) p.cyl(4.93 + dx, 0, 0.46, 1.9 + dz, 0.018, C.walnutDark, 0.018, 8);
      p.add(new THREE.TorusGeometry(0.17, 0.012, 6, 20), C.steel, 4.93, 0.18, 1.9, Math.PI / 2);
    });
    this.solid(4.74, 5.12, 0.45, 0.52, 1.71, 2.09);
    // Dining table and chairs.
    this.furniture((p) => {
      p.box(2.55, 3.95, 0.7, 0.75, 1.65, 2.85, C.oak, 0.018);
      for (const x of [2.63, 3.87]) for (const z of [1.73, 2.77]) p.cyl(x, 0, 0.7, z, 0.025, C.walnut, 0.04, 10);
    });
    this.solid(2.55, 3.95, 0.7, 0.75, 1.65, 2.85, { hide: true });
    for (const [x0, backX] of [[2.05, 2.05], [4.05, 4.41]]) {
      this.furniture((p) => {
        p.box(x0, x0 + 0.4, 0.42, 0.47, 2.02, 2.46, C.teal, 0.02);
        for (const x of [x0 + 0.04, x0 + 0.36]) for (const z of [2.06, 2.42]) p.cyl(x, 0, 0.42, z, 0.018, C.walnutDark, 0.022, 8);
        for (const z of [2.05, 2.43]) p.box(backX, backX + 0.035, 0.47, 0.92, z - 0.02, z + 0.02, C.walnutDark, 0.006);
        p.box(backX, backX + 0.035, 0.76, 0.91, 2.03, 2.45, C.walnut, 0.012);
      });
      this.solid(x0, x0 + 0.4, 0.42, 0.47, 2.02, 2.46);
      this.solid(backX, backX + 0.035, 0.47, 0.92, 2.03, 2.45, { noPerch: true });
    }
    // Pendant light over the table.
    this.furniture((p) => {
      p.cyl(3.25, 1.72, WALL_H + 0.4, 2.25, 0.004, C.black, 0.004, 5);
      p.cyl(3.25, 1.55, 1.72, 2.25, 0.19, C.coral, 0.05, 22, true);
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe6b0' }));
    bulb.position.set(3.25, 1.57, 2.25);
    this.group.add(bulb);
    this.glow(3.25, 1.55, 2.25, 0.5, '#ffb866', 0.35);

    this.spawn('toaster', 5.66, 0.9, 2.25);
    this.spawn('glass', 5.45, 0.9, 1.65, { kitchen: true });
    this.spawn('mug', 5.5, 0.9, 2.65, { color: '#3f6fb5' });
    this.spawn('plate', 5.56, 0.9, 3.1);
    this.spawn('fish', 5.56, 0.915, 3.1, { rot: 1.3 });
    this.spawn('jar', 5.68, 0.9, 3.65, { color: '#e2a14a' });
    this.spawn('cereal', 5.7, 0.9, 1.43, { rot: -1.4 });
    this.spawn('can', 5.45, 0.9, 4.1, { color: '#d94f4f' });
    this.spawn('glass', 3.2, 0.9, 4.48, { kitchen: true });
    this.spawn('fruitBowl', 3.55, 0.9, 4.68);
    this.spawn('bottle', 4.62, 0.9, 4.66, { color: '#3d8f68' });
    this.spawn('jar', 5.02, 0.9, 4.6, { color: '#c9566b' });
    this.spawn('wineGlass', 2.72, 0.75, 2.68);
    this.spawn('pepperMill', 3.12, 0.75, 2.3);
    this.spawn('candle', 3.36, 0.75, 1.84, { color: '#e8c6d0' });
    this.spawn('vase', 3.68, 0.75, 2.2, { color: '#e9e4d8', flowers: true });
    this.spawn('mug', 2.75, 0.75, 1.88, { color: '#f0c44c' });
    this.spawn('plate', 3.55, 0.75, 2.62);
    this.spawn('can', 4.93, 0.52, 1.82, { color: '#4f86d9' });

    // Bowls.
    const bowls = new Piece();
    for (const [x, water] of [[2.05, false], [2.42, true]]) {
      bowls.cyl(x, 0, 0.06, 4.62, 0.12, water ? C.teal : C.coral, 0.095, 22);
      bowls.cyl(x, 0.058, 0.062, 4.62, 0.078, water ? '#8fd0f5' : '#3b2a26', 0.078, 20);
    }
    bowls.box(1.84, 2.64, 0, 0.006, 4.44, 4.82, C.navy, 0.002);
    this.group.add(bowls.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.interactables.push({ type: 'foodbowl', x: 2.05, y: 0, z: 4.62, r: 0.45 });
  }

  study() {
    // Desk, chair and laptop.
    this.furniture((p) => {
      p.box(-2.98, -1.22, 0.71, 0.75, -4.94, -4.16, C.oak, 0.014);
      p.box(-2.94, -2.9, 0, 0.71, -4.9, -4.22, C.walnut);
      p.box(-1.66, -1.26, 0.06, 0.71, -4.9, -4.22, C.walnut, 0.012);
      for (const y of [0.16, 0.38, 0.6]) p.box(-1.56, -1.36, y, y + 0.022, -4.22, -4.195, '#e7c558', 0.004);
    });
    this.solid(-2.98, -1.22, 0.71, 0.75, -4.94, -4.16, { hide: true });
    this.solid(-1.66, -1.26, 0, 0.71, -4.9, -4.22);
    this.furniture((p) => {
      p.box(-2.38, -1.9, 0.43, 0.49, -4.02, -3.56, C.navy, 0.025);
      p.cyl(-2.14, 0.07, 0.43, -3.79, 0.024, C.steel, 0.024, 8);
      for (let i = 0; i < 5; i++) p.add(new THREE.BoxGeometry(0.26, 0.03, 0.04), C.slate, -2.14 + Math.sin(i * 1.256) * 0.11, 0.055, -3.79 + Math.cos(i * 1.256) * 0.11, 0, i * 1.256 + Math.PI / 2, 0);
      p.box(-2.19, -2.09, 0.48, 0.62, -3.575, -3.55, C.steel);
      p.box(-2.36, -1.92, 0.58, 0.98, -3.58, -3.53, C.navy, 0.025);
    });
    this.solid(-2.38, -1.9, 0.43, 0.49, -4.02, -3.56);
    this.solid(-2.36, -1.92, 0.49, 0.98, -3.58, -3.53, { noPerch: true });
    this.furniture((p) => {
      p.box(-2.34, -1.86, 0.75, 0.766, -4.6, -4.28, C.steel, 0.006);
      for (let row = 0; row < 4; row++) for (let i = 0; i < 11; i++) p.box(-2.315 + i * 0.04, -2.283 + i * 0.04, 0.766, 0.769, -4.575 + row * 0.042, -4.545 + row * 0.042, C.black);
      p.box(-2.17, -2.03, 0.766, 0.768, -4.385, -4.31, '#8b95a6');
      p.add(new THREE.BoxGeometry(0.48, 0.3, 0.012), C.steel, -2.1, 0.905, -4.66, -0.22);
    });
    this.solid(-2.34, -1.86, 0.75, 0.768, -4.6, -4.28, { keyboard: true });
    this.solid(-2.34, -1.86, 0.768, 1.04, -4.72, -4.62, { noPerch: true });
    this.laptopTexture = canvasTexture(256, 160, () => {});
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.27), new THREE.MeshBasicMaterial({ map: this.laptopTexture }));
    screen.position.set(-2.1, 0.9065, -4.652);
    screen.rotation.x = -0.22;
    this.group.add(screen);
    this.drawLaptop('', false);

    this.spawn('lamp', -2.78, 0.75, -4.68, { color: C.teal, light: 'study', small: true });
    this.spawn('mug', -1.68, 0.75, -4.34, { color: '#6c5ca8' });
    this.spawn('pencilCup', -1.45, 0.75, -4.72);
    this.spawn('papers', -2.62, 0.75, -4.34, { rot: 0.25 });
    this.spawn('trophy', -1.38, 0.75, -4.34);

    // Filing cabinet and high shelf.
    this.furniture((p) => {
      p.box(-5.94, -5.44, 0, 0.75, -2.24, -1.68, C.slate, 0.016);
      for (const y of [0.05, 0.29, 0.53]) {
        p.box(-5.44, -5.425, y, y + 0.19, -2.21, -1.71, '#59607a', 0.005);
        p.box(-5.425, -5.41, y + 0.12, y + 0.15, -2.03, -1.89, C.steel, 0.004);
      }
    });
    this.solid(-5.94, -5.42, 0, 0.75, -2.24, -1.68);
    this.furniture((p) => {
      p.box(-5.94, -5.62, 1.24, 1.28, -3.1, -1.86, C.walnut, 0.008);
      for (const z of [-2.95, -2.05]) p.box(-5.94, -5.74, 1.08, 1.24, z - 0.012, z + 0.012, C.walnutDark);
    });
    this.solid(-5.94, -5.62, 1.24, 1.28, -3.1, -1.86);
    this.spawn('trophy', -5.77, 1.28, -2.8);
    this.spawn('globe', -5.77, 1.28, -2.46);
    this.spawn('frame', -5.78, 1.28, -2.1, { rot: Math.PI / 2 });
    this.spawn('smallPlant', -5.65, 0.75, -1.9, { color: '#d8695c' });

    this.spawn('monstera', -0.98, 0, -4.45);
    this.spawn('bookTower', -3.25, 0, -3.1);
    this.spawn('ball', -1.6, 0, -2.2, { color: '#c77ddb' });
    this.plane(1.9, 1.5, TEXTURES.rug('#2f5d62', '#d9b36a', '#e8d6a8'), -2.3, 0.006, -2.5);

    // Bathroom corner: toilet, loo roll, bath and basin.
    this.furniture((p) => {
      p.box(-5.94, -5.74, 0.34, 0.82, -4.86, -4.36, C.white, 0.03);
      p.cyl(-5.56, 0, 0.3, -4.61, 0.11, C.white, 0.16, 20);
      p.cyl(-5.56, 0.3, 0.38, -4.61, 0.18, C.white, 0.19, 22);
      p.add(new THREE.TorusGeometry(0.15, 0.028, 8, 22), C.cream, -5.56, 0.385, -4.61, Math.PI / 2);
      p.box(-5.83, -5.78, 0.7, 0.73, -4.45, -4.4, C.steel);
      p.box(-5.94, -5.87, 0.6, 0.64, -4.1, -4.08, C.steel);
      p.box(-5.94, -5.87, 0.6, 0.64, -3.8, -3.78, C.steel);
    });
    this.solid(-5.94, -5.38, 0, 0.39, -4.82, -4.42);
    this.solid(-5.94, -5.73, 0.39, 0.82, -4.86, -4.36);
    this.furniture((p) => {
      p.box(-5.34, -4.22, 0.06, 0.12, -4.94, -4.28, C.white, 0.02);
      p.box(-5.34, -4.22, 0.06, 0.5, -4.34, -4.26, C.white, 0.035);
      p.box(-5.34, -4.22, 0.06, 0.5, -4.94, -4.88, C.white, 0.025);
      p.box(-5.34, -5.26, 0.06, 0.5, -4.9, -4.3, C.white, 0.025);
      p.box(-4.3, -4.22, 0.06, 0.5, -4.9, -4.3, C.white, 0.025);
      for (const x of [-5.25, -4.3]) for (const z of [-4.85, -4.35]) p.ball(x, 0.045, z, 0.045, '#e7c558');
    });
    for (const [x0, x1, z0, z1] of [[-5.34, -4.22, -4.34, -4.26], [-5.34, -4.22, -4.94, -4.88], [-5.34, -5.26, -4.88, -4.34], [-4.3, -4.22, -4.88, -4.34]]) this.solid(x0, x1, 0, 0.5, z0, z1);
    this.solid(-5.26, -4.3, 0, 0.12, -4.88, -4.34);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.54), new THREE.MeshLambertMaterial({ color: '#79c4ee', transparent: true, opacity: 0.78, emissive: '#10324a' }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(-4.78, 0.36, -4.61);
    this.group.add(water);
    this.animated.push((t) => { water.position.y = 0.36 + Math.sin(t * 1.7) * 0.004; });
    this.interactables.push({ type: 'water', x: -4.78, y: 0.12, z: -4.61, hx: 0.46, hz: 0.25, top: 0.34 });
    this.spawn('duck', -4.26, 0.5, -4.4, { rot: 2.4 });

    this.furniture((p) => {
      p.box(-4.08, -3.38, 0, 0.77, -4.94, -4.52, C.teal, 0.016);
      p.box(-4.12, -3.34, 0.76, 0.8, -4.94, -4.48, C.white, 0.014);
      p.add(new THREE.TorusGeometry(0.11, 0.018, 8, 20), C.cream, -3.73, 0.8, -4.7, Math.PI / 2);
      p.cyl(-3.73, 0.8, 0.9, -4.89, 0.016, C.steel, 0.016, 8);
      p.box(-3.745, -3.715, 0.885, 0.9, -4.89, -4.77, C.steel);
      for (const x of [-3.9, -3.56]) p.ball(x, 0.42, -4.505, 0.018, '#e7c558');
    });
    this.solid(-4.12, -3.34, 0, 0.8, -4.94, -4.48);
    this.spawn('pencilCup', -4.0, 0.8, -4.62, { toothbrush: true });
    this.spawn('bottle', -3.45, 0.8, -4.66, { color: '#e78fb3', small: true });
    this.plane(0.62, 0.42, TEXTURES.carpet('#e58a86'), -4.75, 0.008, -3.9);
  }

  bedroom() {
    this.furniture((p) => {
      p.box(5.82, 5.94, 0, 1.08, -3.92, -1.88, C.walnut, 0.03);
      p.box(3.62, 5.82, 0.2, 0.34, -3.82, -1.98, C.walnut, 0.02);
      for (const x of [3.7, 5.74]) for (const z of [-3.74, -2.06]) p.cyl(x, 0, 0.2, z, 0.03, C.walnutDark, 0.036, 8);
      p.box(3.66, 5.8, 0.32, 0.48, -3.78, -2.02, C.cream, 0.05);
    });
    this.solid(3.62, 5.82, 0.2, 0.48, -3.82, -1.98, { hide: true });
    this.solid(5.82, 5.94, 0, 1.08, -3.92, -1.88, { noPerch: true });
    // The duvet, pillow and sleeper are owned by the human.
    this.furniture((p) => {
      p.box(5.42, 5.92, 0.5, 0.55, -4.48, -3.94, C.walnut, 0.012);
      p.box(5.46, 5.88, 0.06, 0.5, -4.44, -3.98, C.walnutDark, 0.012);
      p.box(5.445, 5.46, 0.3, 0.34, -4.27, -4.15, '#e7c558', 0.004);
    });
    this.solid(5.42, 5.92, 0, 0.55, -4.48, -3.94);
    this.spawn('alarmClock', 5.56, 0.55, -4.34, { rot: -0.9 });
    this.spawn('waterGlass', 5.5, 0.55, -4.05);
    this.spawn('lamp', 5.78, 0.55, -4.2, { color: C.mustard, light: 'bedroom', small: true });

    this.furniture((p) => {
      p.box(0.12, 1.42, 0.06, 0.9, -4.94, -4.45, C.oak, 0.02);
      p.box(0.1, 1.44, 0.87, 0.9, -4.94, -4.43, C.walnut, 0.01);
      for (const y of [0.14, 0.4, 0.66]) {
        p.box(0.18, 1.36, y, y + 0.2, -4.45, -4.435, C.walnut, 0.008);
        for (const x of [0.45, 1.09]) p.ball(x, y + 0.1, -4.425, 0.018, '#e7c558');
      }
    });
    this.solid(0.1, 1.44, 0, 0.9, -4.94, -4.43);
    this.spawn('bottle', 0.34, 0.9, -4.68, { color: '#e78fb3', small: true });
    this.spawn('jewelBox', 0.68, 0.9, -4.66);
    this.spawn('vase', 1.02, 0.9, -4.7, { color: '#8c6bb8' });
    this.spawn('frame', 1.28, 0.9, -4.68, { rot: -0.3 });

    this.furniture((p) => {
      p.cyl(1.75, 0.08, 0.45, -4.45, 0.2, C.coral, 0.21, 24);
      p.cyl(1.75, 0, 0.08, -4.45, 0.16, C.walnutDark, 0.16, 16);
    });
    this.solid(1.55, 1.95, 0, 0.45, -4.65, -4.25);

    this.furniture((p) => {
      p.box(2.08, 3.0, 0.02, 1.98, -4.94, -4.36, C.navy, 0.025);
      for (const x0 of [2.11, 2.56]) p.box(x0, x0 + 0.41, 0.12, 1.9, -4.36, -4.345, '#3b4f80', 0.006);
      for (const x of [2.49, 2.57]) p.box(x, x + 0.015, 0.9, 1.1, -4.345, -4.32, '#e7c558', 0.004);
    });
    this.solid(2.08, 3.0, 0, 1.98, -4.94, -4.36);

    this.plane(2.2, 1.6, TEXTURES.rug('#38456e', '#d8a657', '#f0d9a8'), 2.6, 0.006, -2.4);
    this.spawn('slipper', 3.4, 0, -1.6, { rot: 1.3, color: '#e58a86' });
    this.spawn('slipper', 3.5, 0, -1.38, { rot: 1.8, color: '#e58a86' });
    this.spawn('ball', 0.8, 0, -2.6, { color: '#f0c44c' });
  }

  glow(x, y, z, size, color, opacity) {
    this.glowTexture ||= canvasTexture(128, 128, (g) => {
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTexture, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.scale.set(size, size, 1);
    sprite.position.set(x, y, z);
    this.group.add(sprite);
    return sprite;
  }

  outside() {
    // Night sky.
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(60, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { uDawn: { value: 0 } },
        vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */`
          uniform float uDawn;
          varying vec3 vD;
          float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          void main() {
            float y = vD.y;
            vec3 night = mix(vec3(0.085, 0.09, 0.19), vec3(0.008, 0.012, 0.045), smoothstep(-0.05, 0.6, y));
            vec3 dawn = mix(vec3(0.95, 0.42, 0.24), vec3(0.16, 0.22, 0.45), smoothstep(-0.02, 0.45, y));
            vec3 col = mix(night, dawn, uDawn);
            vec3 cell = floor(vD * 190.0);
            float s = step(0.9965, h(cell));
            col += s * (0.35 + 0.65 * h(cell + 1.0)) * smoothstep(0.0, 0.2, y) * (1.0 - uDawn);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    sky.renderOrder = -10;
    this.group.add(sky);
    this.sky = sky.material.uniforms.uDawn;

    const moonTex = canvasTexture(256, 256, (g, w, h, r) => {
      const grad = g.createRadialGradient(128, 128, 50, 128, 128, 128);
      grad.addColorStop(0, 'rgba(255,244,214,0.55)');
      grad.addColorStop(1, 'rgba(255,244,214,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff3d4';
      g.beginPath(); g.arc(128, 128, 56, 0, 7); g.fill();
      g.fillStyle = 'rgba(205,190,160,0.5)';
      for (const [x, y, rr] of [[108, 108, 13], [148, 140, 18], [116, 154, 8], [152, 104, 7]]) { g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); }
      void r;
    });
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false }));
    moon.scale.set(5.2, 5.2, 1);
    moon.position.set(-0.4, 4.2, 24);
    this.group.add(moon);
    this.moon = moon;

    // A sleeping city on two sides.
    const skyline = (seed) => canvasTexture(1024, 256, (g, w, h, r) => {
      let x = 0;
      while (x < w) {
        const bw = 40 + r() * 70, bh = 60 + r() * 150;
        g.fillStyle = `rgb(${14 + r() * 10}, ${16 + r() * 12}, ${38 + r() * 20})`;
        g.fillRect(x, h - bh, bw, bh);
        for (let wy = h - bh + 10; wy < h - 8; wy += 16) {
          for (let wx = x + 7; wx < x + bw - 10; wx += 13) {
            if (r() < 0.13) {
              g.fillStyle = r() < 0.75 ? 'rgba(255,206,120,0.9)' : 'rgba(150,200,255,0.8)';
              g.fillRect(wx, wy, 6, 8);
            }
          }
        }
        x += bw + 2 + seed;
      }
    });
    for (const [z, ry, seed] of [[19, Math.PI, 0], [-19, 0, 3]]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 11), new THREE.MeshBasicMaterial({ map: skyline(seed), transparent: true, depthWrite: false }));
      wall.position.set(0, -3.4, z);
      wall.rotation.y = ry;
      this.group.add(wall);
    }
  }

  /** A soft window-shaped patch of moonlight on the floor, with a faint shaft. */
  moonPatch(x0, x1, y0, y1, wallZ, inward) {
    this.patchTexture ||= canvasTexture(128, 128, (g) => {
      g.filter = 'blur(5px)';
      g.fillStyle = '#ffffff';
      for (const [x, y] of [[14, 14], [68, 14], [14, 68], [68, 68]]) g.fillRect(x, y, 46, 46);
    });
    const skew = 0.45;
    const near = wallZ + inward * (0.25 + y0 * 0.75), far = wallZ + inward * (0.25 + y1 * 1.35);
    const patch = new THREE.BufferGeometry();
    patch.setAttribute('position', new THREE.Float32BufferAttribute([x0, 0.012, near, x1, 0.012, near, x1 + skew, 0.012, far, x0 + skew, 0.012, far], 3));
    patch.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    patch.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new THREE.MeshBasicMaterial({ map: this.patchTexture, color: '#7d9bff', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.group.add(new THREE.Mesh(patch, mat));

    const shaft = new THREE.BufferGeometry();
    const w = wallZ + inward * 0.07;
    shaft.setAttribute('position', new THREE.Float32BufferAttribute([
      x0, y1, w, x1, y1, w, x1 + skew, 0.012, far, x0 + skew, 0.012, far,
      x0, y0, w, x1, y0, w, x1 + skew, 0.012, near, x0 + skew, 0.012, near,
    ], 3));
    shaft.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0, 0, 0, 0, 0, 0], 3));
    shaft.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    this.group.add(new THREE.Mesh(shaft, new THREE.MeshBasicMaterial({ color: '#6e86e8', vertexColors: true, transparent: true, opacity: 0.085, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
    this.dustBoxes.push({ x0, x1: x1 + skew, y1, z0: Math.min(w, far), z1: Math.max(w, far) });
  }

  lights() {
    this.tmpColor = new THREE.Color();
    this.hemi = new THREE.HemisphereLight('#a9b6ff', '#5a3c2c', 1.35);
    this.group.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#c3d1ff', 1.25);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 9 });
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.012;
    this.group.add(this.sun, this.sun.target);

    const lamp = (name, x, y, z, color, intensity, distance) => {
      const light = new THREE.PointLight(color, intensity, distance, 1.6);
      light.position.set(x, y, z);
      this.group.add(light);
      const glow = this.glow(x, y, z, 0.75, color, 0.32);
      this.lamps[name] = { light, glow, base: intensity, on: true };
    };
    lamp('living', -5.55, 0.93, 3.74, '#ffae55', 3.4, 6);
    lamp('study', -2.7, 1.05, -4.45, '#9fd4ff', 1.6, 4);
    lamp('bedroom', 5.55, 0.88, -4.15, '#ff9560', 1.3, 4);
    lamp('kitchen', 4.3, 1.55, 2.3, '#ffca85', 3.2, 5.5);
    this.lamps.kitchen.glow.visible = false;

    this.dustBoxes = [];
    this.moonPatch(-3.35, -1.45, 0.75, 1.85, 5, -1);
    this.moonPatch(3.35, 4.65, 1.15, 1.85, 5, -1);
    this.moonPatch(-4.05, -2.95, 1.05, 1.85, -5, 1);
    this.moonPatch(3.4, 4.8, 0.95, 1.85, -5, 1);

    // Dust drifting through the moonbeams.
    const count = 260;
    const base = new Float32Array(count * 3);
    const r = seeded(99);
    for (let i = 0; i < count; i++) {
      const b = this.dustBoxes[i % this.dustBoxes.length];
      base[i * 3] = b.x0 + r() * (b.x1 - b.x0);
      base[i * 3 + 1] = 0.05 + r() * b.y1;
      base[i * 3 + 2] = b.z0 + r() * (b.z1 - b.z0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#c9d6ff', size: 0.008, transparent: true, opacity: 0.55, depthWrite: false }));
    dust.frustumCulled = false;
    this.group.add(dust);
    this.animated.push((t) => {
      const p = geo.attributes.position;
      for (let i = 0; i < count; i++) {
        p.setXYZ(i, base[i * 3] + Math.sin(t * 0.21 + i) * 0.09, base[i * 3 + 1] + Math.sin(t * 0.13 + i * 2.7) * 0.11, base[i * 3 + 2] + Math.cos(t * 0.17 + i * 1.3) * 0.09);
      }
      p.needsUpdate = true;
    });
  }

  drawLaptop(text, sent) {
    const g = this.laptopTexture.userData.context;
    g.fillStyle = '#eef2fb';
    g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#4560a8';
    g.fillRect(0, 0, 256, 24);
    g.fillStyle = '#ffffff';
    g.font = 'bold 13px sans-serif';
    g.fillText(sent ? 'Message sent' : 'New message', 10, 17);
    g.fillStyle = '#23283a';
    g.font = '13px sans-serif';
    g.fillText('To: Everyone at work', 10, 44);
    g.fillText('Subject: Q3 figures', 10, 62);
    g.strokeStyle = '#b8c0d8';
    g.beginPath(); g.moveTo(8, 70); g.lineTo(248, 70); g.stroke();
    g.font = '15px monospace';
    for (let i = 0; i * 26 < text.length + 1; i++) g.fillText(text.slice(i * 26, (i + 1) * 26) + (i * 26 + 26 > text.length && !sent ? '|' : ''), 10, 90 + i * 18);
    if (sent) {
      g.fillStyle = '#2f9e62';
      g.fillRect(160, 132, 84, 20);
      g.fillStyle = '#fff';
      g.font = 'bold 13px sans-serif';
      g.fillText('SENT  :)', 176, 147);
    }
    this.laptopTexture.needsUpdate = true;
  }

  /** Dissolve whatever stands between the camera and the cat. */
  updateOcclusion(dt, camera, focus, solid = false) {
    const ray = (this.ray ||= new THREE.Ray());
    const hit = (this.hit ||= new THREE.Vector3());
    const box = (this.tmpBox ||= new THREE.Box3());
    const side = (this.side ||= new THREE.Vector3()).subVectors(focus, camera).cross(THREE.Object3D.DEFAULT_UP).normalize();
    const targets = (this.targets ||= [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
    targets[0].copy(focus);
    for (const o of this.occluders) {
      if (o.off) continue;
      let blocking = false;
      box.copy(o.box).expandByScalar(0.02);
      // Walls and doors get a wider berth than furniture, and vanish outright.
      const spread = o.wall ? 0.42 : 0.2;
      targets[1].copy(focus).addScaledVector(side, spread);
      targets[2].copy(focus).addScaledVector(side, -spread);
      if (box.distanceToPoint(camera) < (o.wall ? 0.4 : 0.3)) blocking = true;
      for (let i = 0; i < 3 && !blocking; i++) {
        const t = targets[i];
        const len = camera.distanceTo(t);
        ray.origin.copy(camera);
        ray.direction.subVectors(t, camera).divideScalar(len || 1);
        if (ray.intersectBox(box, hit) && camera.distanceTo(hit) < len - 0.12) blocking = true;
      }
      o.fade.value = damp(o.fade.value, blocking && !solid ? (o.wall ? 0 : 0.18) : 1, 14, dt);
      if (!o.materials) {
        o.materials = [];
        o.group.traverse((m) => { if (m.material?.userData.fade === o.fade) o.materials.push(m.material); });
      }
      if (o.shown !== o.fade.value) {
        o.shown = o.fade.value;
        for (const material of o.materials) applyFade(material, o.shown);
      }
    }
  }

  update(dt, t, focus) {
    for (const fn of this.animated) fn(t);
    // Morning creeps in through the lights as well as the sky.
    const dawn = this.sky.value;
    this.hemi.color.set('#a9b6ff').lerp(this.tmpColor.set('#f4dde6'), dawn);
    this.hemi.intensity = 1.35 + dawn * 0.5;
    this.sun.color.set('#c3d1ff').lerp(this.tmpColor.set('#ffc9a0'), dawn);
    this.sun.intensity = 1.25 + dawn * 0.6;
    for (const name in this.doors) {
      const d = this.doors[name];
      d.angle = damp(d.angle, d.open ? d.openAngle : 0, 5, dt);
      d.pivot.rotation.y = d.angle;
    }
    this.sun.position.set(focus.x - 1.6, 4.4, focus.z + 2.3);
    this.sun.target.position.set(focus.x, 0, focus.z);
  }

  setLamp(name, on) {
    const l = this.lamps[name];
    if (!l) return;
    l.on = on;
    l.light.intensity = on ? l.base : 0;
    l.glow.visible = on && name !== 'kitchen';
  }
}
