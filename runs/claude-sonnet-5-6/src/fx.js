// Small flourishes: hearts, Z's, dust puffs, the halo of pure innocence, the
// jump target, and floating text.
import * as THREE from 'three';
import { canvasTexture } from './world/build.js';
import { damp, rand } from './util.js';

function glyphTexture(draw) {
  return canvasTexture(96, 96, (g) => {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    draw(g);
  });
}

export class Fx {
  constructor(layer) {
    this.layer = layer;
    this.group = new THREE.Group();
    this.sprites = [];
    this.floats = [];
    this.textures = {
      heart: glyphTexture((g) => {
        g.fillStyle = '#ff7aa2';
        g.strokeStyle = '#fff';
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(48, 80);
        g.bezierCurveTo(4, 50, 10, 14, 32, 16);
        g.bezierCurveTo(42, 17, 47, 25, 48, 30);
        g.bezierCurveTo(49, 25, 54, 17, 64, 16);
        g.bezierCurveTo(86, 14, 92, 50, 48, 80);
        g.stroke();
        g.fill();
      }),
      zed: glyphTexture((g) => {
        g.strokeStyle = '#dbe4ff';
        g.lineWidth = 11;
        g.beginPath();
        g.moveTo(24, 26); g.lineTo(72, 26); g.lineTo(24, 72); g.lineTo(72, 72);
        g.stroke();
      }),
      bang: glyphTexture((g) => {
        g.fillStyle = '#ffd34d';
        g.strokeStyle = '#3a2410';
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(36, 8); g.lineTo(60, 8); g.lineTo(54, 60); g.lineTo(42, 60); g.closePath();
        g.stroke(); g.fill();
        g.beginPath(); g.arc(48, 78, 10, 0, 7); g.stroke(); g.fill();
      }),
      puff: glyphTexture((g) => {
        const grad = g.createRadialGradient(48, 48, 0, 48, 48, 46);
        grad.addColorStop(0, 'rgba(255,240,220,0.85)');
        grad.addColorStop(1, 'rgba(255,240,220,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 96, 96);
      }),
      spark: glyphTexture((g) => {
        g.fillStyle = '#ffe68a';
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 14 : 40, a = (i / 10) * Math.PI * 2 - Math.PI / 2;
          g.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r);
        }
        g.fill();
      }),
    };

    this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0 }));
    this.halo.rotation.x = Math.PI / 2;
    this.halo.visible = false;
    this.group.add(this.halo);

    const paw = canvasTexture(128, 128, (g) => {
      g.fillStyle = 'rgba(255,238,190,0.95)';
      g.beginPath(); g.ellipse(64, 78, 24, 19, 0, 0, 7); g.fill();
      for (const [x, y] of [[32, 54], [50, 38], [78, 38], [96, 54]]) { g.beginPath(); g.ellipse(x, y, 10, 12, 0, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(255,238,190,0.7)';
      g.lineWidth = 5;
      g.beginPath(); g.arc(64, 64, 57, 0, 7); g.stroke();
    });
    this.target = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: paw, transparent: true, opacity: 0, depthWrite: false }));
    this.target.rotation.order = 'YXZ';
    this.target.rotation.x = -Math.PI / 2;
    this.group.add(this.target);
  }

  sprite(kind, at, { size = 0.08, life = 1.2, vy = 0.22, vx = 0, vz = 0, grow = 0, opacity = 1, onTop = false } = {}) {
    const material = new THREE.SpriteMaterial({ map: this.textures[kind], transparent: true, depthWrite: false, depthTest: !onTop, opacity });
    const s = new THREE.Sprite(material);
    s.position.copy(at);
    s.scale.setScalar(size);
    this.group.add(s);
    this.sprites.push({ s, t: 0, life, vy, vx, vz, size, grow, opacity });
  }

  hearts(at, n = 1) {
    for (let i = 0; i < n; i++) this.sprite('heart', { x: at.x + rand(-0.1, 0.1), y: at.y + rand(0, 0.08), z: at.z + rand(-0.1, 0.1) }, { size: rand(0.05, 0.085), life: 1.4, vy: rand(0.14, 0.26) });
  }

  zed(at, size = 0.14) {
    this.sprite('zed', at, { size: size * 0.6, life: 2.6, vy: 0.14, vx: 0.05, grow: size * 0.3, opacity: 0.85 });
  }

  dust(at, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.sprite('puff', { x: at.x + Math.sin(a) * 0.08, y: at.y + 0.03, z: at.z + Math.cos(a) * 0.08 }, { size: 0.07, life: 0.4, vy: 0.08, vx: Math.sin(a) * 0.45, vz: Math.cos(a) * 0.45, grow: 0.2, opacity: 0.45 });
    }
  }

  sparkle(at, n = 8) {
    for (let i = 0; i < n; i++) this.sprite('spark', at, { size: rand(0.03, 0.06), life: rand(0.5, 0.9), vy: rand(0.1, 0.6), vx: rand(-0.45, 0.45), vz: rand(-0.45, 0.45) });
  }

  /** Labels pinned to places in the world, held at the screen edge when out of view. */
  beacons(list, camera, width, height) {
    this.pins ||= [];
    const v = (this.pinAt ||= new THREE.Vector3());
    for (let i = 0; i < Math.max(list.length, this.pins.length); i++) {
      const item = list[i];
      let el = this.pins[i];
      if (!item) { if (el) el.hidden = true; continue; }
      if (!el) {
        el = document.createElement('div');
        el.className = 'beacon';
        el.append(document.createElement('span'), document.createElement('b'));
        this.layer.appendChild(el);
        this.pins[i] = el;
      }
      el.hidden = false;
      if (el.lastChild.textContent !== item.label) el.lastChild.textContent = item.label;
      // Work in camera space so things behind us still point the right way.
      v.set(item.x, item.y, item.z).applyMatrix4(camera.matrixWorldInverse);
      const behind = v.z > -camera.near;
      let x, y;
      if (behind) {
        const len = Math.hypot(v.x, v.y) || 1;
        x = (v.x / len) * 3;
        y = v.x === 0 && v.y === 0 ? -3 : (v.y / len) * 3;
      } else {
        v.applyMatrix4(camera.projectionMatrix);
        x = v.x;
        y = v.y;
      }
      const edge = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.66);
      const off = behind || edge > 1;
      if (off) { x /= edge; y /= edge; }
      // Keep clear of the work order and the sleep meter in the top corners.
      if (Math.abs(x) > 0.45 && y > 0.3) y = 0.3;
      el.classList.toggle('off', off);
      el.firstChild.style.rotate = off ? `${Math.atan2(x * width, y * height)}rad` : '180deg';
      el.style.transform = `translate(-50%, -50%) translate(${(((x + 1) / 2) * width).toFixed(1)}px, ${(((1 - y) / 2) * height).toFixed(1)}px)`;
    }
  }

  /** Text that rises from a point in the world. */
  float(at, text, cls = '') {
    const el = document.createElement('div');
    el.className = `float ${cls}`;
    el.textContent = text;
    this.layer.appendChild(el);
    this.floats.push({ el, at: new THREE.Vector3(at.x, at.y, at.z), t: 0, life: cls.includes('big') ? 2 : 1.35 });
    if (this.floats.length > 14) this.floats.shift().el.remove();
  }

  clear() {
    for (const f of this.floats) f.el.remove();
    this.floats = [];
    for (const p of this.sprites) { this.group.remove(p.s); p.s.material.dispose(); }
    this.sprites = [];
  }

  update(dt, time, camera, { haloOn, headAt, jumpTarget, width, height }) {
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const p = this.sprites[i];
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) {
        this.group.remove(p.s);
        p.s.material.dispose();
        this.sprites.splice(i, 1);
        continue;
      }
      p.s.position.x += p.vx * dt;
      p.s.position.y += p.vy * dt;
      p.s.position.z += p.vz * dt;
      p.s.scale.setScalar(p.size + p.grow * k);
      p.s.material.opacity = p.opacity * Math.min(1, (1 - k) * 2.2);
    }

    const h = this.halo;
    h.material.opacity = damp(h.material.opacity, haloOn ? 0.95 : 0, 6, dt);
    h.visible = h.material.opacity > 0.02;
    if (h.visible) h.position.set(headAt.x, headAt.y + 0.13 + Math.sin(time * 2.4) * 0.008, headAt.z);

    const t = this.target;
    t.material.opacity = damp(t.material.opacity, jumpTarget ? 0.6 + Math.sin(time * 6) * 0.14 : 0, 16, dt);
    t.visible = t.material.opacity > 0.02;
    if (jumpTarget) {
      t.position.set(jumpTarget.x, jumpTarget.y + 0.006, jumpTarget.z);
      t.rotation.y = jumpTarget.yaw;
    }

    const v = (this.v ||= new THREE.Vector3());
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.t += dt;
      if (f.t >= f.life) {
        f.el.remove();
        this.floats.splice(i, 1);
        continue;
      }
      v.copy(f.at);
      v.y += 0.12 + f.t * 0.16;
      v.project(camera);
      if (v.z > 1) { f.el.style.opacity = 0; continue; }
      f.el.style.transform = `translate(-50%, -50%) translate(${(((v.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - v.y) / 2) * height).toFixed(1)}px)`;
      f.el.style.opacity = Math.min(1, (f.life - f.t) * 2.5, f.t * 12);
    }
  }
}
