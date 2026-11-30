import * as THREE from 'three';
import { createTexturePack } from './textures.js';
import { SoundEngine } from './audio.js';
import { CatRig } from './cat.js';
import { buildWorld } from './world.js';
import { buildEntities } from './entities.js';
import { CatCamera } from './camera.js';
import { GameUI, loadSave, writeSave, clearSave, defaultSave } from './ui.js';

const params = new URLSearchParams(window.location.search);
const isDebug = params.has('debug');
const manualMode = params.has('manual');

// --- SAVE STATE ---
const loaded = loadSave();
let save = loaded.data;

// --- THREE.JS RENDERER & SCENE ---
const container = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.15, 220);

const textures = createTexturePack();
const sound = new SoundEngine();
const world = buildWorld(scene, textures);
const entities = buildEntities(scene, world, textures, save);
const catCam = new CatCamera(camera, renderer.domElement);

// --- PLAYER CAT RIG & CONTACT SHADOW ---
const playerCat = new CatRig({
  coatId: save.equippedCoat,
  hatId: save.equippedHat,
  scale: 1.0,
});
scene.add(playerCat.root);

const blobShadowMat = new THREE.MeshBasicMaterial({
  map: textures.softCircle,
  color: 0x2a1d12,
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
});
const blobShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), blobShadowMat);
blobShadow.rotation.x = -Math.PI / 2;
scene.add(blobShadow);

// --- PLAYER PHYSICS STATE ---
const player = {
  x: 0,
  y: 0.01,
  z: 9.5,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: Math.PI, // facing North toward the fountain & bell tower
  turnRate: 0,
  speed: 0,
  grounded: true,
  surface: 'stone',
  coyoteTimer: 0,
  jumpBuffer: 0,
  crouching: false,
  sprinting: false,
  pouncing: false,
  idleTime: 0,
  swatCooldown: 0,
  meowCooldown: 0,
  wetCooldown: 0,
  inSunbeam: false,
  sunZoomiesTimer: 0,
  napZzzTimer: 0,
};

let gameMode = 'title'; // title | play | pause | shop | victory
let comboCount = 0;
let comboTimer = 0;
let saveDirtyTimer = 0;

// Adaptive quality tracking
let currentQualityTier = 'high'; // high | medium | low
let fpsSamples = [];
let autoDegradeCooldown = 4.0;

function applyQuality(setting) {
  const tier = setting === 'auto' ? currentQualityTier : setting;
  const dpr = window.devicePixelRatio || 1;
  if (tier === 'low') {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    world.sunLight.castShadow = false;
  } else if (tier === 'medium') {
    renderer.setPixelRatio(Math.min(dpr, 1.25));
    renderer.shadowMap.enabled = true;
    world.sunLight.castShadow = true;
  } else {
    renderer.setPixelRatio(Math.min(dpr, 1.75));
    renderer.shadowMap.enabled = true;
    world.sunLight.castShadow = true;
  }
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function applySettings(newSettings) {
  save.settings = { ...save.settings, ...newSettings };
  sound.setVolumes(save.settings.musicVol, save.settings.sfxVol);
  catCam.sensitivity = save.settings.sensitivity;
  catCam.invertY = save.settings.invertY;
  catCam.hoverLook = Boolean(save.settings.hoverLook);
  applyQuality(save.settings.quality);
  writeSave(save);
}

// --- UI CONTROLLER ---
const ui = new GameUI({
  onStart: () => startGame(),
  onPause: () => setMode('pause'),
  onResume: () => setMode('play'),
  onOpenShop: () => setMode('shop'),
  onCloseShop: () => setMode('play'),
  onVictoryContinue: () => setMode('play'),
  onUiClick: () => sound.playUiClick(),
  onSettingsChange: (s) => applySettings(s),
  onBuyUpgrade: (id, price) => {
    if (save.upgrades[id] || save.sardines < price) return;
    save.sardines -= price;
    save.upgrades[id] = true;
    writeSave(save);
    sound.playPurchase();
    ui.renderShop(save);
    ui.updateHUD(save, comboCount, comboTimer);
    ui.showToast('Upgrade unlocked! Purr-fect!', 'green');
  },
  onSelectCoat: (id, price) => {
    const owned = save.ownedCoats.includes(id);
    if (!owned) {
      if (save.sardines < price) return;
      save.sardines -= price;
      save.ownedCoats.push(id);
      sound.playPurchase();
    } else {
      sound.playUiClick();
    }
    save.equippedCoat = id;
    playerCat.setCoat(id);
    writeSave(save);
    ui.renderShop(save);
    ui.updateHUD(save, comboCount, comboTimer);
  },
  onSelectHat: (id, price) => {
    const owned = save.ownedHats.includes(id);
    if (!owned) {
      if (save.sardines < price) return;
      save.sardines -= price;
      save.ownedHats.push(id);
      sound.playPurchase();
    } else {
      sound.playUiClick();
    }
    save.equippedHat = id;
    playerCat.setHat(id);
    writeSave(save);
    ui.renderShop(save);
    ui.updateHUD(save, comboCount, comboTimer);
  },
  onResetProgress: () => {
    clearSave();
    window.location.reload();
  },
});

ui.syncSettingsInputs(save.settings);
ui.setHasExistingSave(loaded.hasExisting);
applySettings(save.settings);
ui.updateHUD(save, 0, 0);
ui.setScreen('title', save);

function setMode(next) {
  gameMode = next;
  catCam.setLookEnabled(next === 'play');
  if (next !== 'play') {
    catCam.releasePointerLock();
  }
  ui.setScreen(next, save);
  if (next === 'play') {
    sound.unlock();
    sound.setMusicState(save.bellRung ? 'festival' : 'explore');
  } else if (next === 'title') {
    sound.setMusicState('title');
  }
}

function startGame() {
  if (gameMode !== 'title') return;
  sound.unlock();
  sound.playMeow('chirp', 1.05);
  playerCat.triggerMeow();
  player.yaw = Math.PI;
  catCam.yaw = Math.PI;
  player.idleTime = 0;
  setMode('play');
  ui.showToast('Welcome to Sunbeam Terrace! Swat pottery, chase mice & explore!', 'gold');
}

// --- INPUT HANDLING ---
const keys = Object.create(null);
let rmbDown = false;

window.addEventListener('keydown', (e) => {
  const code = e.code;

  if (gameMode === 'title') {
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      startGame();
    }
    return;
  }

  if (code === 'Escape') {
    e.preventDefault();
    if (gameMode === 'play') setMode('pause');
    else if (gameMode === 'pause' || gameMode === 'shop') setMode('play');
    return;
  }

  if (code === 'KeyP' && (gameMode === 'play' || gameMode === 'pause')) {
    e.preventDefault();
    setMode(gameMode === 'play' ? 'pause' : 'play');
    return;
  }

  if ((code === 'KeyB' || code === 'Tab') && (gameMode === 'play' || gameMode === 'shop' || gameMode === 'pause')) {
    e.preventDefault();
    sound.playUiClick();
    setMode(gameMode === 'shop' ? 'play' : 'shop');
    return;
  }

  if (gameMode !== 'play') return;

  sound.unlock();
  keys[code] = true;

  if (code === 'Space') {
    e.preventDefault();
    player.jumpBuffer = 0.15;
  } else if (code === 'KeyQ' || code === 'KeyF') {
    triggerPlayerMeow();
  } else if (code === 'KeyE') {
    handleInteractOrSwat();
  } else if (code === 'KeyH') {
    ui.toggleControlsStrip();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  // Variable jump height when releasing Space early (preserve full arc for super-pounces!)
  if (e.code === 'Space' && player.vy > 4.5 && !player.grounded && !player.pouncing) {
    player.vy *= 0.62;
  }
});

window.addEventListener('blur', () => {
  for (const k of Object.keys(keys)) keys[k] = false;
  rmbDown = false;
});

// Clicking canvas starts from title, requests optional pointer lock, or swats/pounces!
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

let pointerDownPos = { x: 0, y: 0 };
renderer.domElement.addEventListener('mousedown', (e) => {
  sound.unlock();
  if (gameMode === 'title') {
    startGame();
    return;
  }
  if (gameMode !== 'play') return;

  if (e.button === 2) {
    rmbDown = true;
  } else if (e.button === 0) {
    pointerDownPos = { x: e.clientX, y: e.clientY };
    catCam.tryRequestPointerLock();
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 2) rmbDown = false;
  if (e.button === 0 && gameMode === 'play') {
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved < 9 || catCam.isPointerLocked) {
      // Quick click swats (or super-pounces if crouching!)
      if (player.crouching && (player.grounded || player.coyoteTimer > 0)) {
        player.jumpBuffer = 0.15;
      } else {
        triggerPlayerSwat();
      }
    }
  }
});

// Also allow clicking anywhere on the title backdrop to enter play seamlessly
document.getElementById('title-overlay').addEventListener('click', (e) => {
  if (e.target.id === 'title-overlay' || e.target.closest('.title-card')) {
    startGame();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  applyQuality(save.settings.quality);
});

// --- PLAYER ACTIONS ---
const cheekyPotteryToasts = [
  'GRAVITY CHECK!',
  'ART CRITIC!',
  'OOPS! MY PAW SLIPPED!',
  'PURE CAT SCIENCE!',
  'FLOOR NEEDED DECOR!',
  'CERAMIC CATASTROPHE!',
];

let lastContextFlags = { inSunbeam: false, nearBarnaby: false, nearBell: false };

function allFourCapersComplete() {
  return (
    save.potteryBroken >= 12 &&
    save.caughtMice.length >= 5 &&
    save.greetedStrays.length >= 4 &&
    save.chargedSunbeams.length >= 3
  );
}

function handleInteractOrSwat() {
  if (lastContextFlags.nearBarnaby) {
    sound.playMeow('chirp', 0.92);
    setMode('shop');
    return;
  }
  triggerPlayerSwat();
}

function triggerPlayerSwat() {
  if (player.swatCooldown > 0) return;
  player.swatCooldown = 0.34;
  player.idleTime = 0;
  playerCat.triggerSwat();
  sound.playSwat();

  const fwdX = Math.sin(player.yaw);
  const fwdZ = Math.cos(player.yaw);
  const power = save.upgrades.mightySwat ? 1.75 : 1.0;

  const hit = entities.performSwat(player.x, player.y, player.z, fwdX, fwdZ, power, {
    onYarnBat: () => sound.playObjectBump(),
    onBellRing: () => tryRingBellTower(),
  });
  if (hit) {
    catCam.addShake(0.08, 0.12);
  }
}

function triggerPlayerMeow() {
  if (player.meowCooldown > 0) return;
  player.meowCooldown = 0.52;
  player.idleTime = 0;
  playerCat.triggerMeow();
  const style = player.crouching ? 'chirp' : Math.random() > 0.7 ? 'trill' : 'normal';
  sound.playMeow(style, 1.0);

  entities.handlePlayerMeow(player.x, player.y, player.z, {
    onStrayGreeted: (st) => {
      setTimeout(() => sound.playMeow('happy', st.pitch), 180);
      if (!save.greetedStrays.includes(st.id)) {
        save.greetedStrays.push(st.id);
        awardSardines(15);
        ui.showToast(`${st.name} meowed back & joined the Plaza Chorus! +15 Sardines`, 'green');
        if (save.greetedStrays.length === 4) {
          sound.playCaperComplete();
          ui.showToast('CAPER COMPLETE: The Stray Chorus!', 'gold');
        }
        checkFinaleUnlockToast();
        writeSave(save);
      }
    },
    onStrayReply: (st) => {
      setTimeout(() => sound.playMeow('chirp', st.pitch), 160);
      ui.showToast(`${st.name} purrs happily at you!`, 'gold');
    },
    onBarnabyReply: () => {
      setTimeout(() => sound.playMeow('chirp', 0.85), 160);
      ui.showToast('Barnaby: "Fine wares for shiny sardines! Press E or B!"', 'gold');
    },
  });
}

function awardSardines(amount) {
  save.sardines += amount;
  save.totalSardines += amount;
  saveDirtyTimer = 0.5;
  ui.updateHUD(save, comboCount, comboTimer);
}

function checkFinaleUnlockToast() {
  if (allFourCapersComplete() && !save.bellRung) {
    setTimeout(() => {
      ui.showToast('All 4 Capers done! Climb the Bell Tower & ring the Great Bell!', 'gold');
    }, 1400);
  }
}

function tryRingBellTower() {
  world.bellRig.swingVel = 5.5;
  sound.playBellTower();
  catCam.addShake(0.28, 0.45);
  entities.particles.burst(0, 9.5, -17.6, 36, [0xffe066, 0xff8a5b, 0xffffff, 0x7ae5c8], 6.5, 4.5, 1.25, 1.4);

  if (!allFourCapersComplete() && !save.bellRung) {
    ui.showToast('The Great Bell echoes! Finish all 4 Capers to start the Sunset Festival!', 'gold');
    return;
  }

  if (!save.bellRung) {
    save.bellRung = true;
    // Reward the Sunbeam Crown for free upon crowning!
    if (!save.ownedHats.includes('crown')) {
      save.ownedHats.push('crown');
    }
    save.equippedHat = 'crown';
    playerCat.setHat('crown');
    awardSardines(40);
    writeSave(save);
    sound.setMusicState('festival');
    ui.updateHUD(save, comboCount, comboTimer);
    setMode('victory');
  } else {
    ui.showToast('BOOOONG! Long live the Sovereign of Sunbeam Terrace!', 'gold');
  }
}

// --- COLLISION & PHYSICS STEP ---
const CAT_RADIUS = 0.36;
const CAT_HEIGHT = 0.82;
const STEP_UP_MAX = 0.46;

function resolveHorizontal(colliders) {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    // Ignore colliders clearly below our feet (or step-up stairs) or above head
    if (c.maxY <= player.y + STEP_UP_MAX || c.minY >= player.y + CAT_HEIGHT) continue;

    const closestX = Math.max(c.minX, Math.min(player.x, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(player.z, c.maxZ));
    const dx = player.x - closestX;
    const dz = player.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < CAT_RADIUS * CAT_RADIUS) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const pen = CAT_RADIUS - dist;
        player.x += (dx / dist) * pen;
        player.z += (dz / dist) * pen;
      } else {
        // Fallback push out of box center
        const ox = Math.min(Math.abs(player.x - c.minX), Math.abs(c.maxX - player.x));
        const oz = Math.min(Math.abs(player.z - c.minZ), Math.abs(c.maxZ - player.z));
        if (ox < oz) {
          player.x = player.x < (c.minX + c.maxX) * 0.5 ? c.minX - CAT_RADIUS : c.maxX + CAT_RADIUS;
        } else {
          player.z = player.z < (c.minZ + c.maxZ) * 0.5 ? c.minZ - CAT_RADIUS : c.maxZ + CAT_RADIUS;
        }
      }
    }
  }
}

function stepSimulation(dt) {
  if (gameMode === 'title') {
    // Cozy idle living cat on title screen, angled warmly toward camera in 3/4 view!
    player.idleTime += dt;
    playerCat.root.position.set(player.x, player.y, player.z);
    playerCat.root.rotation.y = -0.58;
    blobShadow.position.set(player.x, 0.02, player.z);
    playerCat.update(dt, { speed: 0, grounded: true, forceSit: true, idleTime: 4.5 });
    world.update(dt, save.bellRung);
    entities.update(dt, player, save.upgrades, { isFestival: save.bellRung });
    catCam.update(dt, 'title', player, world.colliders, 0);
    sound.update(dt, false);
    return;
  }

  if (gameMode !== 'play') {
    sound.update(dt, true);
    return;
  }

  save.playSeconds += dt;
  if (player.swatCooldown > 0) player.swatCooldown = Math.max(0, player.swatCooldown - dt);
  if (player.meowCooldown > 0) player.meowCooldown = Math.max(0, player.meowCooldown - dt);
  if (player.wetCooldown > 0) player.wetCooldown = Math.max(0, player.wetCooldown - dt);
  if (player.sunZoomiesTimer > 0) player.sunZoomiesTimer = Math.max(0, player.sunZoomiesTimer - dt);

  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) {
      comboCount = 0;
      ui.updateHUD(save, 0, 0);
    }
  }

  // Gather movement input relative to camera yaw
  const inFwd = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
  const inRight = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
  const keyOrbit = (keys['ArrowRight'] ? 1 : 0) - (keys['ArrowLeft'] ? 1 : 0);

  const wantCrouch = Boolean(keys['KeyC'] || keys['ControlLeft'] || keys['ControlRight'] || rmbDown);
  const wantSprint = Boolean(keys['ShiftLeft'] || keys['ShiftRight']) && !wantCrouch;
  player.crouching = wantCrouch;
  player.sprinting = wantSprint && (inFwd !== 0 || inRight !== 0);

  const zoomBoost = (save.upgrades.zoomies ? 1.2 : 1.0) * (player.sunZoomiesTimer > 0 ? 1.16 : 1.0);
  const targetMaxSpeed = wantCrouch ? 3.2 : wantSprint ? 9.6 * zoomBoost : 6.0 * zoomBoost;

  const camFwdX = Math.sin(catCam.yaw);
  const camFwdZ = Math.cos(catCam.yaw);
  const camRightX = -camFwdZ;
  const camRightZ = camFwdX;

  let moveX = camFwdX * inFwd + camRightX * inRight;
  let moveZ = camFwdZ * inFwd + camRightZ * inRight;
  const moveLen = Math.hypot(moveX, moveZ);
  if (moveLen > 0.001) {
    moveX /= moveLen;
    moveZ /= moveLen;
    player.idleTime = 0;
  } else {
    player.idleTime += dt;
  }

  if (player.pouncing && !player.grounded) {
    // Preserve super-pounce horizontal momentum so flight matches the aimed trajectory arc
    if (moveLen > 0.001) {
      const steerSpeed = Math.max(Math.hypot(player.vx, player.vz), targetMaxSpeed);
      player.vx += (moveX * steerSpeed - player.vx) * Math.min(1, 2.8 * dt);
      player.vz += (moveZ * steerSpeed - player.vz) * Math.min(1, 2.8 * dt);
    }
  } else {
    const accel = player.grounded ? (moveLen > 0 ? 34 : 26) : 13;
    const targetVx = moveX * targetMaxSpeed;
    const targetVz = moveZ * targetMaxSpeed;
    player.vx += (targetVx - player.vx) * Math.min(1, accel * dt);
    player.vz += (targetVz - player.vz) * Math.min(1, accel * dt);
  }

  player.speed = Math.hypot(player.vx, player.vz);

  // Smooth cat turning with angular velocity for banking/leaning
  let desiredYaw = player.yaw;
  if (moveLen > 0.05) {
    desiredYaw = Math.atan2(moveX, moveZ);
  } else if (wantCrouch) {
    // While crouching & aiming pounce, face camera direction!
    desiredYaw = catCam.yaw;
  }
  let diff = desiredYaw - player.yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turnStep = diff * Math.min(1, dt * 13);
  player.turnRate = dt > 0.0001 ? turnStep / dt : 0;
  player.yaw += turnStep;

  // Jump / Super-Pounce with coyote time & jump buffer
  if (player.grounded) player.coyoteTimer = 0.14;
  else player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  if (player.jumpBuffer > 0) player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);

  const jumpMult = save.upgrades.springPaws ? 1.16 : 1.0;
  const pounceVy = 11.4 * jumpMult;
  const pounceFwd = 9.2 * jumpMult;

  if (player.jumpBuffer > 0 && player.coyoteTimer > 0) {
    player.jumpBuffer = 0;
    player.coyoteTimer = 0;
    player.grounded = false;
    player.idleTime = 0;

    if (wantCrouch) {
      // SUPER POUNCE!
      player.vy = pounceVy;
      player.vx = Math.sin(player.yaw) * pounceFwd;
      player.vz = Math.cos(player.yaw) * pounceFwd;
      player.pouncing = true;
      sound.playJump(true);
      entities.particles.burst(player.x, player.y + 0.1, player.z, 10, [0xffe478, 0xf2e4cb], 3.2, 5.5, 0.85, 0.5);
    } else {
      player.vy = 9.2 * jumpMult;
      player.pouncing = false;
      sound.playJump(false);
      entities.particles.burst(player.x, player.y + 0.05, player.z, 5, 0xe8dac2, 2.0, 5, 0.65, 0.35);
    }
  }

  // Gravity & Integrate
  player.vy -= 24.0 * dt;
  const prevY = player.y;
  player.x += player.vx * dt;
  player.z += player.vz * dt;
  resolveHorizontal(world.colliders);
  player.y += player.vy * dt;

  // Vertical floor & ceiling resolution
  let bestFloorY = -999;
  let floorCollider = null;
  for (let i = 0; i < world.colliders.length; i++) {
    const c = world.colliders[i];
    if (
      player.x + CAT_RADIUS * 0.75 > c.minX &&
      player.x - CAT_RADIUS * 0.75 < c.maxX &&
      player.z + CAT_RADIUS * 0.75 > c.minZ &&
      player.z - CAT_RADIUS * 0.75 < c.maxZ
    ) {
      // Landing on top or stepping up stairs
      if (prevY >= c.maxY - STEP_UP_MAX && c.maxY > bestFloorY) {
        bestFloorY = c.maxY;
        floorCollider = c;
      }
      // Head bonk ceiling check
      if (player.vy > 0 && prevY + CAT_HEIGHT <= c.minY + 0.15 && player.y + CAT_HEIGHT > c.minY) {
        player.y = c.minY - CAT_HEIGHT;
        player.vy = 0;
      }
    }
  }

  const wasGrounded = player.grounded;
  if (floorCollider && player.y <= bestFloorY + 0.02 && player.vy <= 0.1) {
    const impact = Math.abs(player.vy);
    player.y = bestFloorY;
    player.surface = floorCollider.surface || 'stone';

    if (floorCollider.isAwning) {
      // BOUNCY STRIPED AWNING!
      const boost = save.upgrades.springPaws ? 1.15 : 1.0;
      player.vy = floorCollider.bounceVel * boost;
      player.grounded = false;
      player.pouncing = false;
      floorCollider.bounceAnim = 1.0;
      sound.playBoing();
      catCam.addShake(0.11, 0.18);
      entities.particles.burst(player.x, player.y + 0.15, player.z, 12, [0xffe066, 0xffffff, 0xff7a5c], 3.8, 7, 0.9, 0.6);
    } else {
      player.vy = 0;
      player.grounded = true;
      player.pouncing = false;
      if (!wasGrounded && impact > 3.2) {
        const s = Math.min(1, impact / 14);
        playerCat.triggerLand(s);
        sound.playLand(s);
        entities.particles.burst(player.x, player.y + 0.05, player.z, 6, 0xe8dac2, 2.2, 6, 0.7, 0.38);
      }
    }
  } else {
    player.grounded = false;
  }

  // --- WATER REACTION (Central Koi Fountain Pond!) ---
  const pond = world.waterZones[0];
  const distToPond = Math.hypot(player.x - pond.x, player.z - pond.z);
  sound.setFountainProximity(Math.max(0, 1 - distToPond / 16));

  if (distToPond < pond.radius && distToPond > 1.05 && player.y < pond.surfaceY + 0.18 && player.wetCooldown <= 0) {
    player.wetCooldown = 1.1;
    const outX = player.x / (distToPond || 1);
    const outZ = player.z / (distToPond || 1);
    player.vx = outX * 6.8;
    player.vz = outZ * 6.8;
    player.vy = 5.4;
    player.grounded = false;
    player.pouncing = false;
    playerCat.triggerWetShake();
    sound.playSplash();
    entities.particles.burst(player.x, pond.surfaceY + 0.1, player.z, 16, [0x9beeff, 0xffffff, 0x5ccbd9], 4.0, 11, 0.8, 0.65);
    ui.showToast('Wet paws! Brrpt!', 'blue');
  }

  // --- 9-LIVES SEA-CLIFF RESCUE (Walking off the map edge!) ---
  if (player.y < -1.8 || Math.abs(player.x) > 25 || player.z > 22 || player.z < -25) {
    let bestPt = world.safePoints[0];
    let bestD = Infinity;
    for (const sp of world.safePoints) {
      const d = Math.hypot(player.x - sp.x, player.z - sp.z);
      if (d < bestD) { bestD = d; bestPt = sp; }
    }
    player.x = bestPt.x;
    player.y = bestPt.y + 0.6;
    player.z = bestPt.z;
    player.vx = 0; player.vy = 1.8; player.vz = 0;
    player.pouncing = false;
    sound.playMeow('startle', 1.12);
    entities.particles.burst(player.x, player.y + 0.3, player.z, 18, [0xffe478, 0xffffff, 0xff9ec2], 4.0, 3.5, 1.0, 0.8);
    ui.showToast('9 Lives Rescue! Safe back on warm stone!', 'gold');
  }

  // --- ZOOMIES TRAIL PARTICLES ---
  if (player.grounded && (player.sprinting && save.upgrades.zoomies || player.sunZoomiesTimer > 0) && player.speed > 6.5) {
    if (Math.random() < dt * 24) {
      entities.particles.spawn({
        x: player.x + (Math.random() - 0.5) * 0.35,
        y: player.y + 0.12,
        z: player.z + (Math.random() - 0.5) * 0.35,
        vx: -player.vx * 0.12,
        vy: 0.7,
        vz: -player.vz * 0.12,
        gravity: 0.6,
        color: 0xffe478,
        scale: 0.65,
        life: 0.45,
      });
    }
  }

  // --- COZY NAP ZZZ SPARKLES ---
  if (playerCat.napBlend > 0.65) {
    player.napZzzTimer -= dt;
    if (player.napZzzTimer <= 0) {
      player.napZzzTimer = 0.85;
      entities.particles.spawn({
        x: player.x + Math.sin(player.yaw) * 0.35,
        y: player.y + 0.48,
        z: player.z + Math.cos(player.yaw) * 0.35,
        vx: 0.15,
        vy: 0.65,
        vz: 0.1,
        gravity: -0.25,
        color: 0xfff8dc,
        scale: 0.72,
        life: 1.4,
      });
    }
  }

  // --- UPDATE ENTITIES & GAMEPLAY EVENTS ---
  const ctxFlags = entities.update(dt, player, save.upgrades, {
    isFestival: save.bellRung,
    onPropBump: () => sound.playObjectBump(),
    onPropBroken: () => {
      comboCount++;
      comboTimer = 4.2;
      if (comboCount > save.bestCombo) save.bestCombo = comboCount;
      save.potteryBroken++;
      const bonus = save.upgrades.magnet && comboCount >= 3 ? 2 : 0;
      if (bonus > 0) awardSardines(bonus);
      sound.playCeramicBreak(comboCount);
      catCam.addShake(0.11, 0.16);
      const quip = cheekyPotteryToasts[save.potteryBroken % cheekyPotteryToasts.length];
      ui.showToast(`${quip}${comboCount >= 2 ? ` (x${comboCount}!)` : ''}`, 'gold');
      if (save.potteryBroken === 12) {
        sound.playCaperComplete();
        awardSardines(20);
        ui.showToast('CAPER COMPLETE: The Great Pottery Tumble! +20 Sardines', 'green');
        checkFinaleUnlockToast();
      }
      ui.updateHUD(save, comboCount, comboTimer);
      writeSave(save);
    },
    onMouseSqueak: () => sound.playSqueak(),
    onMouseCaught: (m) => {
      sound.playSqueak();
      sound.playSardine(4);
      if (!save.caughtMice.includes(m.id)) {
        save.caughtMice.push(m.id);
        ui.showToast(`Clockwork Mouse caught! (${save.caughtMice.length}/5)`, 'green');
        if (save.caughtMice.length === 5) {
          sound.playCaperComplete();
          awardSardines(20);
          ui.showToast('CAPER COMPLETE: Yarn & Fish Fiasco! +20 Sardines', 'green');
          checkFinaleUnlockToast();
        }
        ui.updateHUD(save, comboCount, comboTimer);
        writeSave(save);
      }
    },
    onSunbeamCharged: (sb) => {
      sound.playSunbeamChord(sb.id);
      player.sunZoomiesTimer = 14.0;
      if (!save.chargedSunbeams.includes(sb.id)) {
        save.chargedSunbeams.push(sb.id);
        awardSardines(15);
        ui.showToast(`${sb.name} charged! Sun-Zoomies +15 Sardines`, 'gold');
        if (save.chargedSunbeams.length === 3) {
          sound.playCaperComplete();
          ui.showToast('CAPER COMPLETE: Sunbeam Nap Circuit!', 'green');
          checkFinaleUnlockToast();
        }
        ui.updateHUD(save, comboCount, comboTimer);
        writeSave(save);
      }
    },
    onSardineCollected: (val) => {
      sound.playSardine(comboCount);
      awardSardines(val);
    },
  });
  lastContextFlags = ctxFlags;
  player.inSunbeam = ctxFlags.inSunbeam;

  // Context prompt bottom-center
  if (ctxFlags.nearBell) {
    ui.setPrompt(allFourCapersComplete() || save.bellRung
      ? '[E / Click] Ring the Great Brass Bell!'
      : '[E / Click] Ring Bell (Finish all 4 Capers for Sunset Festival!)');
  } else if (ctxFlags.nearBarnaby) {
    ui.setPrompt('[E / B] Open Barnaby\'s Whisker Shop & Wardrobe');
  } else if (ctxFlags.inSunbeam) {
    ui.setPrompt('Basking in a warm sunbeam... purrrr');
  } else if (player.crouching) {
    ui.setPrompt('Stalking — Press [Space] or [Left-Click] to Super-Pounce!');
  } else {
    ui.setPrompt('');
  }

  // Update Pounce Trajectory Dots while crouching
  entities.updatePouncePreview(
    player.crouching && player.grounded,
    player.x, player.y, player.z,
    Math.sin(player.yaw), Math.cos(player.yaw),
    pounceVy, pounceFwd
  );

  // Sync 3D Cat Rig + Contact Blob Shadow
  playerCat.root.position.set(player.x, player.y, player.z);
  playerCat.root.rotation.y = player.yaw;

  const shadowY = Math.max(0.02, bestFloorY > -10 ? bestFloorY + 0.025 : 0.02);
  const heightAbove = Math.max(0, player.y - shadowY);
  blobShadow.position.set(player.x, shadowY, player.z);
  const shadowScale = Math.max(0.35, 1.0 - heightAbove * 0.14);
  blobShadow.scale.setScalar(shadowScale);
  blobShadowMat.opacity = Math.max(0.08, 0.42 - heightAbove * 0.07);

  playerCat.update(dt, {
    speed: player.speed,
    vy: player.vy,
    grounded: player.grounded,
    crouching: player.crouching,
    sprinting: player.sprinting,
    turnRate: player.turnRate,
    idleTime: player.idleTime,
    inSunbeam: player.inSunbeam,
    onStep: (spd01) => sound.playStep(player.surface, spd01),
  });

  // Adaptive music & purring!
  const purrLevel = (playerCat.napBlend > 0.4 ? 0.9 : 0) + (player.inSunbeam && player.speed < 0.3 ? 0.85 : 0);
  sound.setPurr(Math.min(1, purrLevel));

  if (save.bellRung) {
    sound.setMusicState('festival');
  } else if (playerCat.napBlend > 0.55 || (player.inSunbeam && player.speed < 0.3)) {
    sound.setMusicState('nap');
  } else if (player.crouching) {
    sound.setMusicState('stalk');
  } else if (player.sprinting || player.sunZoomiesTimer > 0 || comboCount >= 3) {
    sound.setMusicState('zoomies');
  } else {
    sound.setMusicState('explore');
  }

  world.update(dt, save.bellRung);
  catCam.update(dt, 'play', player, world.colliders, keyOrbit);
  sound.update(dt, false);
  ui.updateToast(dt);

  // Periodic background save
  if (saveDirtyTimer > 0) {
    saveDirtyTimer -= dt;
    if (saveDirtyTimer <= 0) writeSave(save);
  }
}

// --- MAIN ANIMATION LOOP (Fixed-step safe + Adaptive Quality Governor) ---
let lastTime = performance.now();
let accumulator = 0;
const FIXED_DT = 1 / 60;

function renderFrame() {
  renderer.render(scene, camera);
}

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (!manualMode) {
    accumulator += rawDt;
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 4) {
      stepSimulation(FIXED_DT);
      accumulator -= FIXED_DT;
      steps++;
    }
    if (steps === 0) {
      stepSimulation(rawDt);
      accumulator = 0;
    }
  }

  // Adaptive performance governor for laptop iGPUs (only in 'auto' mode, never fights slow software GL below 10fps)
  if (save.settings.quality === 'auto' && gameMode === 'play') {
    autoDegradeCooldown -= rawDt;
    const fps = 1 / rawDt;
    if (fps > 10 && fps < 120) {
      fpsSamples.push(fps);
      if (fpsSamples.length > 45) fpsSamples.shift();
    }
    if (autoDegradeCooldown <= 0 && fpsSamples.length >= 30) {
      const avg = fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length;
      if (avg < 36 && currentQualityTier === 'high') {
        currentQualityTier = 'medium';
        applyQuality('auto');
        fpsSamples = [];
        autoDegradeCooldown = 6.0;
      } else if (avg < 26 && currentQualityTier === 'medium') {
        currentQualityTier = 'low';
        applyQuality('auto');
        fpsSamples = [];
        autoDegradeCooldown = 8.0;
      }
    }
  }

  renderFrame();
}

// Initial frame render right away so title screen never flashes blank
stepSimulation(0.016);
renderFrame();
requestAnimationFrame(animate);

// Optional debug & automated playtest hook (only active with ?debug query)
if (isDebug) {
  window.__game = {
    get state() {
      return {
        mode: gameMode,
        player: { ...player },
        catAnim: {
          sitBlend: playerCat.sitBlend,
          groomBlend: playerCat.groomBlend,
          napBlend: playerCat.napBlend,
          crouchBlend: playerCat.crouchBlend,
        },
        save,
        comboCount,
        camYaw: catCam.yaw,
        strays: entities.strays.map((s) => ({ name: s.name, x: s.x, y: s.y, z: s.z, routeIndex: s.routeIndex, greeted: s.greeted })),
        brokenCount: entities.knockables.filter((k) => k.broken).length,
        disturbedCount: entities.knockables.filter((k) => k.disturbed || k.broken).length,
        dynamicSardines: entities.sardines
          .filter((s) => s.dynamic && !s.collected)
          .map((s) => ({ y: s.y, meshY: s.mesh.position.y, baseY: s.baseY })),
      };
    },
    start: () => startGame(),
    setMode: (m) => setMode(m),
    teleport: (x, y, z, yaw = Math.PI) => {
      player.x = x; player.y = y; player.z = z;
      player.vx = 0; player.vy = 0; player.vz = 0;
      player.pouncing = false;
      player.yaw = yaw;
      catCam.yaw = yaw;
    },
    setCamera: (yaw, pitch, dist = 5.4) => {
      catCam.yaw = yaw;
      catCam.pitch = pitch;
      catCam.distance = dist;
    },
    meow: () => triggerPlayerMeow(),
    swat: () => triggerPlayerSwat(),
    grantSardines: (n) => awardSardines(n),
    completeCapers: () => {
      save.potteryBroken = 12;
      save.caughtMice = [0, 1, 2, 3, 4];
      save.greetedStrays = [0, 1, 2, 3];
      save.chargedSunbeams = [0, 1, 2];
      ui.updateHUD(save, comboCount, comboTimer);
      writeSave(save);
    },
    ringBell: () => tryRingBellTower(),
    step: (seconds) => {
      const steps = Math.max(1, Math.round(seconds / FIXED_DT));
      for (let i = 0; i < steps; i++) stepSimulation(FIXED_DT);
      renderFrame();
    },
  };
}
