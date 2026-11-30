import * as THREE from 'three';

export class CatCamera {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.yaw = Math.PI; // Facing North (-Z) behind spawn cat
    this.pitch = 0.28;
    this.distance = 5.4;
    this.currentDist = 5.4;

    this.sensitivity = 1.0;
    this.invertY = false;
    this.hoverLook = false;
    this.isPointerLocked = false;
    this.isDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.hasHoverAnchor = false;

    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.titleAngle = 0.35;

    // Reusable scratch vectors (zero per-frame allocations)
    this._target = new THREE.Vector3(0, 1.0, 9.5);
    this._desiredTarget = new THREE.Vector3();
    this._camPos = new THREE.Vector3();
    this._probe = new THREE.Vector3();

    this._bindEvents();
  }

  _bindEvents() {
    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.domElement;
    });
    document.addEventListener('pointerlockerror', () => {
      // Headless browsers and some environments refuse pointer lock — stay completely silent
      this.isPointerLocked = false;
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 2) {
        this.isDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });
    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this._allowLook) {
        this.hasHoverAnchor = false;
        return;
      }
      if (this.isPointerLocked) {
        this._applyDelta(e.movementX || 0, e.movementY || 0);
      } else if (this.isDragging) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this._applyDelta(dx * 1.4, dy * 1.4);
      } else if (this.hoverLook) {
        if (!this.hasHoverAnchor) {
          this.lastMouseX = e.clientX;
          this.lastMouseY = e.clientY;
          this.hasHoverAnchor = true;
          return;
        }
        const dx = Math.max(-60, Math.min(60, e.clientX - this.lastMouseX));
        const dy = Math.max(-60, Math.min(60, e.clientY - this.lastMouseY));
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this._applyDelta(dx * 1.15, dy * 1.15);
      }
    });
    this.domElement.addEventListener('wheel', (e) => {
      if (!this._allowLook) return;
      this.distance = Math.max(3.2, Math.min(8.5, this.distance + e.deltaY * 0.003));
    }, { passive: true });
  }

  setLookEnabled(enabled) {
    this._allowLook = enabled;
    if (!enabled) this.isDragging = false;
  }

  tryRequestPointerLock() {
    if (this.isPointerLocked || !this.domElement.requestPointerLock) return;
    try {
      const res = this.domElement.requestPointerLock();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {
          this.isPointerLocked = false;
        });
      }
    } catch {
      this.isPointerLocked = false;
    }
  }

  releasePointerLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore
      }
    }
    this.isPointerLocked = false;
  }

  _applyDelta(dx, dy) {
    const sens = 0.0028 * this.sensitivity;
    this.yaw -= dx * sens;
    const yDir = this.invertY ? -1 : 1;
    this.pitch = Math.max(-0.18, Math.min(1.08, this.pitch + dy * sens * yDir));
  }

  addShake(amp = 0.14, duration = 0.22) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  _pointInsideAnyCollider(p, colliders) {
    const pad = 0.48;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.isAwning) continue;
      if (
        p.x > c.minX - pad && p.x < c.maxX + pad &&
        p.y > c.minY - pad && p.y < c.maxY + pad &&
        p.z > c.minZ - pad && p.z < c.maxZ + pad
      ) {
        return true;
      }
    }
    return false;
  }

  update(dt, mode, player, colliders, keyOrbit = 0) {
    if (mode === 'title') {
      // Warm picturesque framing: Marmalade prominent on right-center foreground,
      // Koi Fountain, Barnaby's Stall & Bell Tower sweeping cleanly behind!
      this.titleAngle += dt * 0.14;
      const sway = Math.sin(this.titleAngle) * 0.24;
      this.camera.position.set(
        player.x - 1.9 + sway * 1.4,
        player.y + 1.55,
        player.z + 3.25
      );
      this.camera.lookAt(player.x - 0.85, player.y + 0.92, player.z - 2.6);
      return;
    }

    // Optional keyboard camera turn (ArrowLeft / ArrowRight)
    if (keyOrbit !== 0) {
      this.yaw -= keyOrbit * dt * 2.1;
    }

    // Smoothly track cat focus point (no jitter even when running tight circles!)
    this._desiredTarget.set(player.x, player.y + (player.crouching ? 0.62 : 0.85), player.z);
    const followLerp = 1 - Math.exp(-12 * dt);
    this._target.lerp(this._desiredTarget, followLerp);

    const desiredDist = player.crouching ? Math.max(3.6, this.distance - 0.85) : this.distance;
    const horiz = Math.cos(this.pitch) * desiredDist;
    const vert = Math.sin(this.pitch) * desiredDist;
    const offX = -Math.sin(this.yaw) * horiz;
    const offY = vert + 0.35;
    const offZ = -Math.cos(this.yaw) * horiz;

    // Smooth collision sweep from target to desired camera position
    let safeFrac = 1.0;
    const steps = 10;
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      this._probe.set(
        this._target.x + offX * f,
        this._target.y + offY * f,
        this._target.z + offZ * f
      );
      if (this._probe.y < 0.35 || this._pointInsideAnyCollider(this._probe, colliders)) {
        safeFrac = Math.max(0.24, (s - 1) / steps);
        break;
      }
    }

    const targetActualDist = desiredDist * safeFrac;
    const distRate = targetActualDist < this.currentDist ? 18 : 6;
    this.currentDist += (targetActualDist - this.currentDist) * (1 - Math.exp(-distRate * dt));

    const actualFrac = this.currentDist / Math.max(0.01, desiredDist);
    this._camPos.set(
      this._target.x + offX * actualFrac,
      Math.max(0.4, this._target.y + offY * actualFrac),
      this._target.z + offZ * actualFrac
    );

    // Apply subtle tactile camera shake
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const s = this.shakeAmp * (this.shakeTime / 0.25);
      this._camPos.x += (Math.random() - 0.5) * s;
      this._camPos.y += (Math.random() - 0.5) * s;
      if (this.shakeTime <= 0) this.shakeAmp = 0;
    }

    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._target.x, this._target.y + 0.15, this._target.z);
  }
}
