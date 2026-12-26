// Keyboard and mouse. Pointer lock is used when the browser grants it; without
// it, holding a mouse button and dragging turns the camera instead.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.edges = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.wheel = 0;
    this.locked = false;
    this.lockRefused = false;
    this.drag = null;
    this.enabled = false;
    this.lastLook = 0;
    this.onLockLost = null;

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.enabled && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.edges.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.drag = null; });

    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.button > 2) return;
      this.drag = { x: e.clientX, y: e.clientY, moved: 0, button: e.button, t: performance.now() };
      this.keys.add(`Mouse${e.button}`);
      if (this.locked) this.edges.add(`Mouse${e.button}`);
      else this.requestLock();
    });
    window.addEventListener('mouseup', (e) => {
      this.keys.delete(`Mouse${e.button}`);
      // Without pointer lock, a click that did not drag is a paw swipe.
      if (this.drag && !this.locked && this.drag.button === e.button && this.drag.moved < 6) this.edges.add(`Click${e.button}`);
      this.drag = null;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked) this.look(e.movementX, e.movementY);
      else if (this.drag) {
        const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
        this.drag.x = e.clientX;
        this.drag.y = e.clientY;
        this.drag.moved += Math.abs(dx) + Math.abs(dy);
        this.look(dx * 1.6, dy * 1.6);
      }
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.wheel += Math.sign(e.deltaY);
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === this.canvas;
      if (was && !this.locked) this.onLockLost?.();
    });
    document.addEventListener('pointerlockerror', () => { this.lockRefused = true; });
  }

  look(x, y) {
    // Some browsers report an enormous jump on the first locked event.
    if (Math.abs(x) > 250 || Math.abs(y) > 250) return;
    this.lookX += x;
    this.lookY += y;
    this.lastLook = performance.now();
  }

  requestLock() {
    if (this.locked || !this.canvas.requestPointerLock) return;
    try {
      const result = this.canvas.requestPointerLock();
      result?.catch?.(() => { this.lockRefused = true; });
    } catch {
      this.lockRefused = true;
    }
  }

  releaseLock() {
    if (document.pointerLockElement) {
      this.locked = false;
      document.exitPointerLock();
    }
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  pressed(...codes) {
    return codes.some((c) => this.edges.has(c));
  }

  /** Call once per frame after everything has read the input. */
  flush() {
    this.edges.clear();
    this.lookX = 0;
    this.lookY = 0;
    this.wheel = 0;
  }

  clear() {
    this.keys.clear();
    this.drag = null;
    this.flush();
  }
}
