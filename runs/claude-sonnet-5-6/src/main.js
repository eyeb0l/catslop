// Boot, the frame loop, graphics quality and the menu wiring.
//
// Debugging: add ?debug to expose window.__game. With ?debug&manual the
// simulation only advances when __game.step(seconds) is called. ?quality=high
// (or medium, low) pins the graphics level.
import * as THREE from 'three';
import { CatModel } from './cat/model.js';
import { CatAnimator } from './cat/anim.js';
import { CatController } from './cat/controller.js';
import { COATS } from './cat/coat.js';
import { World } from './world/house.js';
import { PropSystem } from './world/props.js';
import { Human, Vacuum, LooRoll } from './world/actors.js';
import { Fx } from './fx.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { CameraRig } from './camera.js';
import { AudioEngine } from './audio/engine.js';
import { Music } from './audio/music.js';
import { Game } from './game/game.js';
import { Events } from './util.js';

const query = new URLSearchParams(location.search);
const debug = query.has('debug');
const manual = debug && query.has('manual');

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#161a33');

const events = new Events();
const audio = new AudioEngine();
const music = new Music(audio);
const world = new World();
const props = new PropSystem(world, events);
const human = new Human(world, audio, events);
const vacuum = new Vacuum(world, audio, events);
const roll = new LooRoll();
const cat = new CatModel(10);
const anim = new CatAnimator(cat);
const controller = new CatController(world, events);
const rig = new CameraRig(innerWidth / innerHeight);
const fx = new Fx(document.getElementById('floaters'));
const ui = new UI();
const input = new Input(canvas);
scene.add(world.group, props.group, human.group, vacuum.group, roll.group, cat.root, fx.group);

anim.stepCallback = (paw, speed) => {
  const p = controller.pos;
  const surface = p.y > 0.05 || p.z < -0.5 && p.x > -0.5 ? 'soft' : p.x > 1.5 && p.z > -0.5 ? 'tile' : 'wood';
  if (paw === 0 || paw === 3 || speed < 1.8) audio.step(surface, speed);
};

// ---- Graphics quality ----

const LEVELS = [
  { name: 'potato', ratio: 0.6, fur: 0, shadow: 0 },
  { name: 'low', ratio: 0.75, fur: 4, shadow: 1024 },
  { name: 'medium', ratio: 1, fur: 7, shadow: 1024 },
  { name: 'high', ratio: 1.5, fur: 10, shadow: 2048 },
];
const quality = { level: 3, auto: true, frames: 0, sum: 0, calm: 0, drops: 0 };

// A CPU standing in for a GPU starts low rather than finding out the slow way.
const softwareGL = (() => {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
})();

function applyLevel(level) {
  quality.level = level;
  const q = LEVELS[level];
  // Never render more than about 2.4 megapixels, however big the window.
  const cap = Math.sqrt(2.4e6 / (innerWidth * innerHeight));
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.ratio, Math.max(0.6, cap)));
  renderer.setSize(innerWidth, innerHeight, false);
  cat.setFurLayers(q.fur);
  const sun = world.sun;
  sun.castShadow = q.shadow > 0;
  if (q.shadow && sun.shadow.mapSize.x !== q.shadow) {
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
}

function setQuality(name) {
  const pinned = query.get('quality') || name;
  const index = LEVELS.findIndex((l) => l.name === pinned);
  quality.auto = index < 0;
  quality.frames = quality.sum = quality.calm = quality.drops = 0;
  applyLevel(index >= 0 ? index : softwareGL ? 1 : 3);
}

/** Drop a level when frames are slow; creep back up when there is room. */
function autoQuality(frameSeconds) {
  if (!quality.auto || document.hidden) return;
  quality.frames++;
  quality.sum += Math.min(frameSeconds, 0.5);
  // Judge by time rather than frame count, so a struggling machine is helped at
  // once instead of after half a minute of slideshow.
  if (quality.sum < 1.5 || quality.frames < 4) return;
  const average = quality.sum / quality.frames;
  quality.frames = quality.sum = 0;
  if (average > 1 / 45 && quality.level > 0) {
    quality.drops++;
    quality.calm = 0;
    applyLevel(average > 1 / 12 ? 0 : Math.max(0, quality.level - (average > 1 / 24 ? 2 : 1)));
  } else if (average < 1 / 57 && quality.level < 3 && quality.drops < 3) {
    if (++quality.calm >= 4) {
      quality.calm = 0;
      applyLevel(quality.level + 1);
    }
  } else quality.calm = 0;
}

const game = new Game({ world, props, human, vacuum, roll, cat, controller, anim, rig, ui, audio, music, fx, input, events });
game.onQuality = setQuality;
setQuality(game.save.settings.quality);

// ---- Menus ----

const $ = (id) => document.getElementById(id);

ui.coats(COATS, game.save.coat, (id) => {
  game.save.coat = id;
  cat.setCoat(id);
  game.persist();
  audio.unlock();
  audio.meow('mrrp');
});

$('title').addEventListener('click', (e) => {
  if (e.target.closest('button, fieldset, nav')) return;
  game.begin();
});
$('btn-new').addEventListener('click', () => {
  game.newGame();
  game.begin();
});

const settingsInputs = { music: $('set-music'), sfx: $('set-sfx'), sens: $('set-sens'), invert: $('set-invert'), quality: $('set-quality') };
function openSettings() {
  const s = game.save.settings;
  for (const [key, el] of Object.entries(settingsInputs)) {
    if (el.type === 'checkbox') el.checked = s[key];
    else el.value = s[key];
  }
  ui.openSettings();
}
for (const [key, el] of Object.entries(settingsInputs)) {
  el.addEventListener('input', () => {
    const s = game.save.settings;
    s[key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
    audio.setVolumes(s.music, s.sfx);
    rig.settings.sensitivity = s.sens;
    rig.settings.invertY = s.invert;
    if (key === 'quality') setQuality(s.quality);
    if (key === 'sfx') audio.blip(true);
    game.persist();
  });
}
$('btn-settings').addEventListener('click', () => { audio.unlock(); openSettings(); });
$('btn-settings-done').addEventListener('click', () => ui.closeSettings());
ui.settingsDialog.addEventListener('close', () => {
  // Likewise here: the dialog hands focus back to the button that opened it.
  if (game.state === 'title') requestAnimationFrame(() => document.activeElement?.blur?.());
});
$('btn-pause-settings').addEventListener('click', openSettings);
$('btn-resume').addEventListener('click', () => game.resume());
$('btn-restart').addEventListener('click', () => {
  game.resume();
  game.startShift(game.number);
});
$('btn-quit').addEventListener('click', () => {
  ui.closePause();
  game.toTitle();
});
// Escape closes the pause dialog by itself: treat that as going back to work.
ui.pauseDialog.addEventListener('close', () => {
  if (game.paused && !ui.settingsDialog.open) game.resume();
});

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (game.state === 'title' && !ui.settingsDialog.open) {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      // Let a focused button do its own job.
      if (e.target.closest?.('button')) return;
      e.preventDefault();
      game.begin();
    }
  }
});

input.onLockLost = () => {
  if (game.state === 'play') game.pause();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    game.pause();
    audio.suspend();
  } else if (!game.paused) audio.unlock();
});
addEventListener('pointerdown', () => { if (game.state !== 'title') audio.unlock(); });

addEventListener('resize', () => {
  rig.resize(innerWidth / innerHeight);
  applyLevel(quality.level);
});
rig.resize(innerWidth / innerHeight);

// ---- The loop ----

const headAt = new THREE.Vector3();
let visualTime = 0;
let jumpTarget = null;
let ledgeTimer = 0;

function simulate(dt, realDt) {
  visualTime += dt;
  game.update(dt, realDt);
  game.updateEnding(dt);

  const c = controller;
  cat.root.position.copy(c.pos);
  cat.root.rotation.y = c.yaw;
  anim.update(dt, {
    speed: c.speed,
    omega: c.omega,
    vy: c.vel.y,
    grounded: c.grounded,
    action: c.action,
    actionT: c.actionT,
    progress: c.data?.progress || 0,
    lookTarget: game.lookTarget,
  });

  // Where would Space take us?
  ledgeTimer -= dt;
  if (ledgeTimer <= 0) {
    ledgeTimer = 0.08;
    jumpTarget = null;
    if (game.state === 'play' && c.grounded && c.state === 'free' && !c.locked) {
      const dir = c.moveDir || c.forward;
      const len = Math.hypot(dir.x, dir.z) || 1;
      const ledge = c.findLedge(dir.x / len, dir.z / len);
      if (ledge) jumpTarget = { x: ledge.to.x, y: ledge.to.y, z: ledge.to.z, yaw: c.yaw + Math.PI };
    }
  }

  rig.update(dt, c, game.state === 'play' && !game.paused ? input : null);
  world.update(dt, visualTime, c.pos);
  const focus = (simulate.focus ||= new THREE.Vector3()).set(c.pos.x, c.pos.y + 0.22, c.pos.z);
  world.updateOcclusion(dt, rig.camera.position, focus, game.state === 'title');
  cat.bones.head.getWorldPosition(headAt);
  fx.update(dt, visualTime, rig.camera, {
    haloOn: game.state === 'play' && (c.state === 'loaf' || c.state === 'box') && (human.up || game.time - game.mischiefAt < 14) && !game.onFace,
    headAt,
    jumpTarget,
    width: innerWidth,
    height: innerHeight,
  });
  const cam = rig.camera;
  cam.updateMatrixWorld();
  fx.beacons(game.beacons(), cam, innerWidth, innerHeight);
  cam.getWorldDirection(focus);
  const flat = Math.hypot(focus.x, focus.z) || 1;
  Object.assign(audio.listener, { x: c.pos.x, z: c.pos.z, fx: focus.x / flat, fz: focus.z / flat });
}

/** Advance by a frame's worth of time, in steps small enough to stay stable. */
function advance(frameSeconds) {
  const real = Math.min(frameSeconds, 0.13);
  let scale = 1;
  if (game.slowFor > 0) {
    game.slowFor -= real;
    scale = 0.33;
  }
  if (game.paused) return;
  const total = real * scale;
  const steps = Math.max(1, Math.ceil(total / (1 / 45)));
  for (let i = 0; i < steps; i++) {
    simulate(total / steps, real / steps);
    // Key presses belong to the first step of the frame only.
    input.flush();
  }
}

const render = () => renderer.render(scene, rig.camera);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.max(0, (now - last) / 1000);
  last = now;
  if (!manual) {
    advance(elapsed);
    autoQuality(elapsed);
    render();
  }
}

// Settle the first frame before showing it.
simulate(1 / 60, 1 / 60);
for (let i = 0; i < 40; i++) simulate(1 / 30, 1 / 30);
renderer.compile(scene, rig.camera);
render();
ui.loaded();
requestAnimationFrame(frame);

if (debug) {
  window.__game = {
    game, controller, world, props, human, vacuum, roll, rig, input, cat, anim, renderer, quality, audio, music,
    /** Advance the simulation by fixed steps, then draw once. */
    step(seconds, keys = []) {
      for (const k of keys) input.keys.add(k);
      const n = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < n; i++) {
        const scale = game.slowFor > 0 ? ((game.slowFor -= 1 / 60), 0.33) : 1;
        if (!game.paused) simulate(scale / 60, 1 / 60);
        input.flush();
      }
      for (const k of keys) input.keys.delete(k);
      render();
    },
    press(code) { input.edges.add(code); input.keys.add(code); this.step(1 / 60); input.keys.delete(code); },
    teleport(x, y, z, yaw = controller.yaw, camYaw = yaw) {
      controller.pos.set(x, y, z);
      controller.yaw = yaw;
      controller.speed = 0;
      controller.vel.set(0, 0, 0);
      controller.setState('free');
      controller.grounded = true;
      controller.airFrom = y;
      rig.snap(controller, camYaw);
    },
  };
}
