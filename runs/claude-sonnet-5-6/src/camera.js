// A third-person camera that stays at a comfortable distance (walls dissolve
// rather than pushing it in), plus scripted shots for dramatic moments.
import * as THREE from 'three';
import { clamp, damp, angleDiff } from './util.js';

// Just inside the outer walls of the flat.
const WALL_X = 5.86, WALL_Z = 4.86;

export class CameraRig {
  constructor(aspect) {
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.04, 130);
    this.yaw = 0;
    this.pitch = 0.4;
    this.dist = 1.75;
    this.wantDist = 1.75;
    this.focus = new THREE.Vector3();
    this.shot = null;
    this.blend = 0;
    this.shotPos = new THREE.Vector3();
    this.shotLook = new THREE.Vector3();
    this.pos = new THREE.Vector3();
    this.lookAt = new THREE.Vector3();
    this.shake = 0;
    this.fov = 52;
    this.settings = { sensitivity: 1, invertY: false };
  }

  /** Jump straight behind the cat. */
  snap(cat, yaw = cat.yaw) {
    this.yaw = yaw;
    this.pitch = 0.4;
    this.hold = -1;
    this.focus.set(cat.pos.x, cat.pos.y + 0.26, cat.pos.z);
  }

  /** Override with a scripted view until `clear` is called. */
  setShot(pos, look, rate = 5) {
    this.shot = { pos, look, rate };
    this.shotPos.copy(pos);
    this.shotLook.copy(look);
  }

  clearShot() {
    this.shot = null;
  }

  update(dt, cat, input) {
    const s = this.settings;
    if (input) {
      const k = 0.0027 * s.sensitivity;
      this.yaw -= input.lookX * k;
      this.pitch += input.lookY * k * (s.invertY ? -1 : 1);
      const turn = (input.down('ArrowLeft') ? 1 : 0) - (input.down('ArrowRight') ? 1 : 0);
      const tilt = (input.down('ArrowUp') ? 1 : 0) - (input.down('ArrowDown') ? 1 : 0);
      if (turn || tilt) input.lastLook = performance.now();
      this.yaw += turn * dt * 2.3;
      this.pitch += tilt * dt * 1.5;
      this.wantDist = clamp(this.wantDist + input.wheel * 0.18, 0.9, 3.2);
      if (input.pressed('KeyR')) {
        this.yaw = cat.yaw;
        this.pitch = 0.4;
      }
    }
    this.pitch = clamp(this.pitch, -0.12, 1.32);
    // Peer down into the box.
    if (cat.state === 'box' && this.pitch < 0.85) this.pitch = damp(this.pitch, 0.85, 3, dt);

    // Drift round behind a travelling cat when the mouse has been still.
    if (input && performance.now() - input.lastLook > 1800 && cat.grounded && cat.speed > 0.5 && cat.state === 'free') {
      const diff = angleDiff(this.yaw, cat.yaw);
      // Mostly when heading forwards, so that strafing does not run in circles.
      const ahead = Math.max(0, Math.cos(diff));
      this.yaw += diff * ahead * Math.min(1, dt * 1.1 * Math.min(1, cat.speed));
    }

    // A held camera waits where it is, e.g. while the cat hops in from the sill.
    if (this.hold > 0) this.hold -= dt;
    else {
      const catchUp = this.hold > -0.6 ? 5 : 14;
      this.hold = Math.max(-1, this.hold - dt);
      this.focus.x = damp(this.focus.x, cat.pos.x, catchUp, dt);
      this.focus.y = damp(this.focus.y, cat.pos.y + 0.26, cat.grounded ? 8 : 5, dt);
      this.focus.z = damp(this.focus.z, cat.pos.z, catchUp, dt);
    }
    this.dist = damp(this.dist, this.wantDist * (cat.crouched ? 0.72 : 1), 5, dt);

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.pos.set(
      this.focus.x - Math.sin(this.yaw) * cp * this.dist,
      Math.max(0.09, this.focus.y + sp * this.dist),
      this.focus.z - Math.cos(this.yaw) * cp * this.dist,
    );
    this.keepIndoors();
    // Look a touch ahead of the cat so there is room to see where it is going.
    this.lookAt.copy(this.focus);
    this.lookAt.x += Math.sin(this.yaw) * 0.16;
    this.lookAt.z += Math.cos(this.yaw) * 0.16;
    this.lookAt.y += 0.02;

    if (this.shot) {
      const r = this.shot.rate;
      this.blend = damp(this.blend, 1, r, dt);
      this.shotPos.lerp(this.shot.pos, 1 - Math.exp(-r * dt));
      this.shotLook.lerp(this.shot.look, 1 - Math.exp(-r * dt));
    } else {
      this.blend = damp(this.blend, 0, 4.5, dt);
    }
    const c = this.camera;
    c.position.copy(this.pos).lerp(this.shotPos, this.blend);
    const look = (this.tmp ||= new THREE.Vector3()).copy(this.lookAt).lerp(this.shotLook, this.blend);
    if (this.shake > 0.001) {
      this.shake = damp(this.shake, 0, 7, dt);
      c.position.x += (Math.random() - 0.5) * this.shake * 0.08;
      c.position.y += (Math.random() - 0.5) * this.shake * 0.08;
    }
    c.lookAt(look);
    const fov = 52 + (cat.zooming ? 9 : 0);
    this.fov = damp(this.fov, fov, 5, dt);
    // Keep the view wide enough on tall windows.
    const vertical = c.aspect < 1.4 ? (2 * Math.atan(Math.tan((this.fov * Math.PI) / 360) * (1.4 / c.aspect)) * 180) / Math.PI : this.fov;
    const next = Math.min(vertical, 80);
    if (Math.abs(c.fov - next) > 0.01) {
      c.fov = next;
      c.updateProjectionMatrix();
    }
  }

  /** Stay inside the outer walls: with your back to one, rise instead. */
  keepIndoors() {
    const dx = this.pos.x - this.focus.x, dz = this.pos.z - this.focus.z;
    let k = 1;
    if (this.focus.x + dx > WALL_X) k = Math.min(k, (WALL_X - this.focus.x) / dx);
    if (this.focus.x + dx < -WALL_X) k = Math.min(k, (-WALL_X - this.focus.x) / dx);
    if (this.focus.z + dz > WALL_Z) k = Math.min(k, (WALL_Z - this.focus.z) / dz);
    if (this.focus.z + dz < -WALL_Z) k = Math.min(k, (-WALL_Z - this.focus.z) / dz);
    if (k >= 1) return;
    const flat = Math.hypot(dx, dz);
    // Never quite straight down, even hard against a wall.
    const reach = Math.max(flat * Math.max(0, k), this.dist * 0.34);
    const scale = flat > 0.001 ? reach / flat : 0;
    this.pos.x = this.focus.x + dx * scale;
    this.pos.z = this.focus.z + dz * scale;
    const rise = Math.sqrt(Math.max(0, this.dist * this.dist - reach * reach));
    this.pos.y = Math.max(this.pos.y, this.focus.y + rise * 0.9);
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}
