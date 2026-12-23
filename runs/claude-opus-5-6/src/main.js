// Boot, input, the frame loop, and keeping it smooth.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { Sky } from './sky.js';
import { Cat, breadGeometry } from './cat.js';
import { COATS } from './catmesh.js';
import { Player, Camera } from './player.js';
import { Fx } from './fx.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { Game, loadSave } from './game.js';
import { DISTRICTS, at } from './island.js';
import { clamp, damp, lerp } from './util.js';
import { U } from './mats.js';
import { mergeVertices } from '../../../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), DEBUG = Q.has('debug'), MANUAL = Q.has('manual');
const SET = 'butter-side-down/settings'; let settings = { music: 0.7, sfx: 0.8, look: 1, inv: false, q: 'auto' };
try { settings = { ...settings, ...JSON.parse(localStorage.getItem(SET) || '{}') }; } catch { /* defaults are fine */ }
const keep = () => { try { localStorage.setItem(SET, JSON.stringify(settings)); } catch { /* private window */ } };

const ui = new UI(), canvas = $('#c'), paint = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); });
const say = async (t) => { $('#loadT').textContent = t; await paint(); };

const soften = (g) => { g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); return g; };

boot().catch((e) => { $('#loadT').textContent = 'This game needs WebGL 2, and could not get it.'; console.warn(e); });

async function boot() {
  let eager = false; const early = (e) => { if (e.type === 'pointerdown' || e.code === 'Enter' || e.code === 'NumpadEnter') eager = true; }; addEventListener('keydown', early); addEventListener('pointerdown', early);
  const T0 = performance.now(), marks = [], mark = (n) => marks.push(`${n} ${Math.round(performance.now() - T0)}`);
  await say('Buttering the toast');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.12, 1800);
  await say('Baking the island'); const world = buildWorld(scene), sky = new Sky(scene, renderer);
  mark('world'); await say('Fluffing the cat'); const cat = new Cat({ coat: 'crumpet', cell: 0.0165, fur: true, toast: true, seed: 1 }); scene.add(cat.group);
  mark('cat'); await say('Annoying the gulls'); const audio = new Audio(), fx = new Fx(scene), cam = new Camera(camera, world); let game;
  const player = new Player(world, cat, (t, d) => game.on(t, d)); game = new Game({ scene, world, sky, player, cam, fx, audio, ui, camera });
  ui.getSave = () => game.save; audio.vol.music = settings.music; audio.vol.sfx = settings.sfx;

  // --- quality ------------------------------------------------------------------
  let level = 0, scale = 1, shadowTick = 0; const LEVELS = [{ dpr: 1.5, sh: 2048, det: 1, fur: true, every: 1 }, { dpr: 1.15, sh: 2048, det: 0.85, fur: true, every: 2 }, { dpr: 0.9, sh: 1024, det: 0.65, fur: true, every: 2 }, { dpr: 0.7, sh: 1024, det: 0.45, fur: false, every: 3 }, { dpr: 0.6, sh: 1024, det: 0.35, fur: false, every: 8 }];
  const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LEVELS[level].dpr) * scale); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  const setLevel = (l) => { level = clamp(l, 0, 4); const L = LEVELS[level], s = sky.sun.shadow; if (s.mapSize.x !== L.sh) { s.mapSize.set(L.sh, L.sh); s.map?.dispose(); s.map = null; } sky.setShadowSpan(level > 1 ? 26 : 34); game.state.detail = L.det; cat.setFur(L.fur); resize(); };
  const applyQ = () => setLevel({ auto: level, high: 0, medium: 1, low: 3 }[settings.q]);
  addEventListener('resize', resize);
  const perf = { t: 0, n: 0, slow: 0, wait: 1 }; const watch = (ms) => { if (settings.q !== 'auto' || document.hidden) return; perf.t += Math.min(ms, 900); perf.n++; if (perf.t < 1600) return; const avg = perf.t / perf.n; perf.t = perf.n = 0; if (perf.wait > 0) { perf.wait--; return; } if (avg > 21.5 && level < (avg > 120 ? 4 : 3)) { if (++perf.slow >= 2 || avg > 34) { perf.slow = 0; setLevel(level + (avg > 65 ? 2 : 1)); perf.wait = 1; } } else perf.slow = 0; };

  // --- input ----------------------------------------------------------------------
  const keys = new Set(), inp = { x: 0, y: 0, jump: false, jumpEdge: false, dash: false, dashEdge: false, meow: false, use: false }; let mode = 'title', drag = false, refused = false, lastPause = -1e4, muted = false, loose = 0;
  const locked = () => document.pointerLockElement === canvas;
  // Chrome turns the lock down just after Escape, or when Escape itself asked for it. Only a refused click means it is not coming.
  const grab = (click = false) => { if (locked()) return; if (!canvas.requestPointerLock) { refused = true; return; } const no = () => { if (click && performance.now() - lastPause > 2500) refused = true; }; try { canvas.requestPointerLock()?.catch?.(no); } catch { no(); } };
  document.addEventListener('pointerlockchange', () => { cam.locked = locked(); if (locked()) { refused = false; if (mode !== 'play') document.exitPointerLock(); } if (!locked() && mode === 'play' && !game.cine) pause(true); });
  document.addEventListener('pointerlockerror', () => { cam.locked = false; });
  const release = () => { keys.clear(); if (locked()) document.exitPointerLock(); };

  const blend = { t: 1, p: new THREE.Vector3(), q: new THREE.Quaternion(), f: 40 };
  const START = new THREE.Vector3(78, 0.1, -22.5);
  // On the title screen the cat waits on a passing slice of toast, with the whole island behind.
  const PERCH = new THREE.Vector3(146, 15, -62), raft = new THREE.Mesh(soften(breadGeometry('toast', 0)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); raft.scale.setScalar(5.2); raft.position.copy(PERCH).y -= 0.45; raft.receiveShadow = raft.castShadow = true; raft.rotation.y = 0.5; scene.add(raft);
  const play = () => {
    if (mode !== 'title') return; mode = 'play'; audio.start(); grab(); ui.title(false); blend.t = 0; blend.p.copy(camera.position); blend.q.copy(camera.quaternion); blend.f = camera.fov;
    const s = game.save, n = game.litCount; let p = START, yaw = 0; if (s.done) { p = new THREE.Vector3(15, 33.5, 0); yaw = Math.PI / 2; } else if (n) { const d = DISTRICTS[s.last ?? 0]; p = at(d.T + 0.03, 0.5, 0.4); yaw = -d.T * Math.PI * 2; }
    player.place(p, yaw); raft.visible = false; player.forcePose = null; player.idle = 0; player.stretch = 0.8; cam.snap(player); cam.pitch = 0.22; ui.crumbs(s.crumbs, 0); audio.meow(1, 'trill', 0.45); cat.meow(0.3);
    if (!s.tut && !n) setTimeout(() => { if (mode === 'play') ui.banner('The power is out', 'Somebody has tied toast to your back. This may help.', 4.2); }, 900);
    canvas.focus({ preventScroll: true });
  };
  const toTitle = () => { mode = 'title'; release(); for (const p of ['#pause', '#shop', '#end']) ui.show(p, false); const s = loadSave(); ui.title(true, s); player.place(PERCH, 0.15); raft.visible = true; player.grounded = true; player.mode = 'ground'; ui.coats(game.save.coat, setCoat); game.run = null; game.talk = null; };
  const pause = (on) => { if (on && mode !== 'play') return; if (!on && mode !== 'pause') return; mode = on ? 'pause' : 'play'; ui.show('#pause', on); if (on) { lastPause = performance.now(); release(); ui.sofar(game.save, game.crumbs.length); ui.coats(game.save.coat, setCoat); game.store(); audio.play('ui', { f: 440 }); $('#resume').focus({ preventScroll: true }); } else { grab(); audio.play('ui'); canvas.focus({ preventScroll: true }); } };
  const setCoat = (c) => { game.setCoat(c); audio.play('ui', { f: 760 }); };
  const closeShop = () => { if (mode !== 'shop') return; mode = 'play'; lastPause = performance.now(); ui.show('#shop', false); game.store(); grab(); canvas.focus({ preventScroll: true }); };
  ui.onShop = () => { mode = 'shop'; release(); }; ui.onBuy = (it) => { const r = game.buy(it); audio.play(r === 'ok' ? 'buy' : 'no'); if (r === 'poor') $('#quip').textContent = 'Come back with more crumbs. They are literally on the ground.'; if (r === 'max') $('#quip').textContent = 'Any more and it is a structural issue.'; if (r === 'ok') $('#quip').textContent = ['Suits you.', 'No refunds. No reading either.', 'Lovely. Next.', 'I made that lying down.'][Math.floor(Math.random() * 4)]; ui.stock(); };
  ui.onEnding = () => { mode = 'end'; release(); }; const seconds = () => { if (mode !== 'end') return; mode = 'play'; ui.show('#end', false); grab(); canvas.focus({ preventScroll: true }); ui.note('The town is yours', 'Bagel runs, boops and crumbs remain'); };
  const wipe = () => { game.reset(); toTitle(); };
  let coatI = 0; const cycle = (d) => { const ids = Object.keys(COATS); coatI = (ids.indexOf(game.save.coat) + d + ids.length) % ids.length; audio.start(); setCoat(ids[coatI]); $('#coatName').textContent = COATS[ids[coatI]].label; cat.meow(0.3); audio.meow(1, 'trill', 0.3); };
  $('#play').onclick = play; $('#coatL').onclick = () => cycle(-1); $('#coatR').onclick = () => cycle(1); $('#resume').onclick = () => pause(false); $('#shopX').onclick = closeShop; $('#more').onclick = seconds; $('#toTitle').onclick = () => { game.store(); toTitle(); };
  for (const id of ['#wipe', '#fresh']) { const b = $(id); let arm = 0; b.onclick = () => { if (performance.now() - arm < 3000) { arm = 0; b.textContent = 'Start over'; wipe(); } else { arm = performance.now(); b.textContent = 'Really? Click again'; setTimeout(() => { b.textContent = 'Start over'; }, 3000); } }; }
  const bind = (id, k, f) => { const e = $(id); if (e.type === 'checkbox') e.checked = settings[k]; else e.value = settings[k]; e.oninput = () => { settings[k] = e.type === 'checkbox' ? e.checked : e.type === 'range' ? Number(e.value) : e.value; f?.(settings[k]); keep(); }; };
  bind('#sMusic', 'music', (v) => audio.setVol('music', v)); bind('#sSfx', 'sfx', (v) => { audio.setVol('sfx', v); audio.play('crumb'); }); bind('#sLook', 'look'); bind('#sInv', 'inv'); bind('#sQ', 'q', applyQ);

  const nav = (root, e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.code]; if (!d || e.target.type === 'range' || e.target.tagName === 'SELECT') return; const b = [...document.querySelectorAll(`${root} button, ${root} input, ${root} select`)].filter((x) => x.offsetParent), i = b.indexOf(document.activeElement); b[(i + d + b.length) % b.length]?.focus(); e.preventDefault(); };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code;
    if (c === 'KeyM' && !e.repeat) { muted = !muted; audio.setVol('music', muted ? 0 : settings.music); audio.setVol('sfx', muted ? 0 : settings.sfx); ui.note(muted ? 'Muted' : 'Sound on'); return; }
    if (mode === 'title') { if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { if (e.target.closest?.('#coatL, #coatR, #fresh')) return; e.preventDefault(); play(); } else if (c === 'ArrowLeft') cycle(-1); else if (c === 'ArrowRight') cycle(1); return; }
    if (mode === 'pause') { if ((c === 'Escape' || c === 'KeyP') && !e.repeat && e.timeStamp - lastPause > 150) { e.preventDefault(); pause(false); } else nav('#pause', e); return; }
    if (mode === 'shop') { if ((c === 'Escape' || c === 'KeyE') && !e.repeat) { e.preventDefault(); closeShop(); } else nav('#shop', e); return; }
    if (mode === 'end') { if (c === 'Enter' && e.target.id !== 'more') seconds(); return; }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c)) e.preventDefault(); if (e.repeat) return;
    if (c === 'Escape' || c === 'KeyP') { if (!game.cine) pause(true); return; }
    keys.add(c); if (c === 'Space') inp.jumpEdge = true; if (c === 'ShiftLeft' || c === 'ShiftRight') inp.dashEdge = true; if (c === 'KeyQ') inp.meow = true; if (c === 'KeyE' || c === 'Enter') inp.use = true;
    if (c === 'KeyR' && !player.locked) { player.pos.copy(player.safe).y += 0.5; player.vel.set(0, 0, 0); player.setMode('air'); cam.snap(player); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (mode === 'play' && !DEBUG && !game.cine && !document.hasFocus()) pause(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play' && !game.cine) pause(true); game.store(); audio.ctx?.suspend().catch(() => {}); } else audio.ctx?.resume().catch(() => {}); });
  addEventListener('pagehide', () => { if (mode !== 'title') game.store(); });
  canvas.addEventListener('pointerdown', (e) => { if (mode === 'title') return play(); if (mode !== 'play') return; audio.start(); if (e.button === 0) { if (locked() || refused) inp.meow = true; if (!locked()) grab(true); } drag = true; });
  $('#title').addEventListener('pointerdown', (e) => { if (e.target.id === 'title') play(); }); $('#title').style.pointerEvents = 'auto';
  addEventListener('pointerup', () => { drag = false; }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousemove', (e) => { if (mode !== 'play' || game.cine || !(locked() || drag)) return; const mx = clamp(e.movementX, -180, 180), my = clamp(e.movementY, -180, 180); cam.turn(mx * 0.0023 * settings.look, my * 0.002 * settings.look * (settings.inv ? -1 : 1)); });
  addEventListener('wheel', (e) => { if (mode === 'play') cam.want = clamp(cam.want + Math.sign(e.deltaY) * 0.6, 3.6, 10); }, { passive: true });

  // --- guidance ---------------------------------------------------------------------
  const from = new THREE.Vector3(), teach = () => { const s = game.save; if (s.tut >= 5 || game.cine) { if (!ui.extra) ui.step(-1); return; } let ok = false; const p = player; if (s.tut === 0) { if (!teach.on) { teach.on = 1; from.copy(p.pos); } ok = p.pos.distanceTo(from) > 6; } else if (s.tut === 1) ok = p.airT > 0.15 && p.vel.y > 0; else if (s.tut === 2) ok = p.mode === 'hover' && p.hoverT > 0.7; else if (s.tut === 3) ok = game.didSlide || (p.mode === 'slide'); else ok = game.litCount > 0; if (game.litCount > 0) { s.tut = 5; return; } if (ok) { s.tut++; game.didSlide = false; audio.play('ui', { f: 880 }); } ui.step(s.tut); };

  // --- frame --------------------------------------------------------------------------
  const tCam = { a: 0 }, look = new THREE.Vector3(); let last = performance.now();
  const step = (dt) => {
    inp.x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0); inp.y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0); inp.jump = keys.has('Space'); inp.dash = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (mode === 'play') { game.update(dt, inp); if (!game.cine) cam.update(dt, player); teach(); } else if (mode === 'title') { tCam.a += dt; player.pos.copy(PERCH).y += Math.sin(tCam.a * 0.9) * 0.05; raft.position.y = player.pos.y - 0.45; player.grounded = true; player.mode = 'ground'; player.vel.set(0, 0, 0); player.normal.set(0, 1, 0); const t = tCam.a % 19; player.forcePose = t < 8 ? 'sit' : t < 11.5 ? 'groom' : t < 16 ? 'sit' : 'stand'; player.yaw = 2.02; cat.look.ty = Math.sin(tCam.a * 0.5) * 0.4 - 0.15; cat.look.tp = -0.08; player._animate(dt, 0, 0); game.frame = (game.frame || 0) + 1; game.time += dt; game._tickGulls(dt, false); game._tickFx(dt); fx.update(dt); game._tickDynamos(dt); game.fakeWorld(dt); U.uTime.value += dt; audio.tick(dt, { speed: 0, hover: false, rpm: 0, charge: 0, slide: false, draft: 0, dive: false, purr: 0.25, night: 0, high: 0.2 }); } else { fx.update(dt); U.uTime.value += dt; audio.tick(dt, { speed: 0, hover: false, rpm: 0, charge: 0, slide: false, draft: 0, dive: false, purr: 0, night: 0, high: 0, paused: true }); if (mode === 'shop' || mode === 'end') { player.idle = 0; player._animate(dt, 0, 0); } }
    inp.jumpEdge = inp.dashEdge = inp.meow = inp.use = false;
  };
  const draw = (dt) => {
    if (mode === 'title') { const a = tCam.a, wide = camera.aspect > 1.2; camera.position.set(PERCH.x + 3.75 + Math.sin(a * 0.13) * 0.25, PERCH.y + 1.02 + Math.sin(a * 0.19) * 0.1, PERCH.z - 2.0 + Math.cos(a * 0.11) * 0.25); look.set(PERCH.x - 10, PERCH.y + 0.72, PERCH.z + (wide ? 1.0 : 5)); camera.lookAt(look); if (camera.fov !== 42) { camera.fov = 42; camera.updateProjectionMatrix(); } }
    if (blend.t < 1 && mode === 'play' && !game.cine) { blend.t = Math.min(1, blend.t + dt / 1.5); const k = blend.t * blend.t * (3 - 2 * blend.t); camera.position.lerpVectors(blend.p, camera.position.clone(), k); camera.quaternion.copy(blend.q.clone().slerp(camera.quaternion, k)); camera.fov = lerp(blend.f, cam.fov, k); camera.updateProjectionMatrix(); if (k === 1) cam.fov += 0.02; }
    sky.update(dt, game.cine ? look.copy(camera.position).lerp(player.pos, 0.5) : player.pos); sky.dome.position.copy(camera.position); if (mode === 'play') { ui.lamps(game.save.lit); const o = game.objective(); ui.mark(o, camera, player.pos); ui.todo(game.save.done ? '' : o ? (o.i === 5 ? 'Wake the Great Toaster' : `Wind the dynamo: ${o.name}`) : ''); ui.butter(player.butter, player.butter < 0.995 || player.mode === 'hover' || game.save.tut < 3); ui.tickWarn(camera); loose = locked() || drag || game.cine ? 0 : loose + dt; ui.show('#cap', loose > 1.6 && !refused && blend.t === 1 && !MANUAL); }
    renderer.shadowMap.autoUpdate = false; if (shadowTick++ % LEVELS[level].every === 0) renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera);
  };
  game.fakeWorld = (dt) => { cat.eyeGoal.open = 1; game.tickScenery(dt); };
  // Do not let frames pile up on the GPU: six at most, or one on a machine without a real one. If it is behind, the game still ticks and that picture is skipped.
  const gl = renderer.getContext(), fences = []; let owed = 0;
  const behind = () => { while (fences.length && gl.getSyncParameter(fences[0], gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(fences.shift()); return fences.length >= (level > 3 ? 1 : 6) && owed < 8; };
  const loop = (now) => { requestAnimationFrame(loop); const ms = now - last; last = now; if (MANUAL) return; if (mode !== 'play' && locked()) document.exitPointerLock(); const dt = clamp(ms / 1000, 0.001, 0.1), n = Math.ceil(dt / 0.035); for (let i = 0; i < n; i++) step(dt / n); owed += dt; if (behind()) return; draw(Math.min(owed, 0.25)); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (f) fences.push(f); gl.flush(); watch(shown ? now - shown : 16); shown = now; owed = 0; }; let shown = 0;
  // Time one finished frame before anybody is playing, so that a machine without a real GPU starts out on the light settings.
  const done = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (const t = performance.now(); performance.now() - t < 8000;) { await new Promise((r) => { setTimeout(r, 4); }); if (gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED) break; } gl.deleteSync(f); };
  const probe = async () => { draw(0.016); await done(); const t = performance.now(); draw(0.016); await done(); const ms = performance.now() - t; mark(`probe ${Math.round(ms)}ms`); if (settings.q === 'auto') { if (ms > 220) setLevel(4); else if (ms > 80) setLevel(2); } };

  mark('game'); applyQ(); toTitle(); step(0.016); renderer.compile(scene, camera); mark('compile'); await probe(); await paint(); mark('draw'); removeEventListener('keydown', early); removeEventListener('pointerdown', early); if (eager) play(); ui.show('#load', false); requestAnimationFrame((t) => { last = t; loop(t); });
  if (DEBUG) window.__game = { marks, game, player, cam, camera, sky, world, scene, renderer, audio, ui, U, THREE, keys, inp, at, DISTRICTS, setLevel, play, step: (s, dt = 1 / 60) => { for (let t = 0; t < s - 1e-6; t += dt) step(dt); }, draw: (d = 0.016) => draw(d), get mode() { return mode; } };
}
