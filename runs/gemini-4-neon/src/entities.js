import * as THREE from 'three';
import { CatRig } from './cat.js';

export class ParticlePool {
  constructor(scene, softTex, maxCount = 260) {
    this.scene = scene;
    this.particles = [];
    this.maxCount = maxCount;

    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.group = new THREE.Group();
    scene.add(this.group);

    for (let i = 0; i < maxCount; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        mat,
        active: false,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0,
        gravity: 9.8,
        life: 0,
        maxLife: 1,
        scale0: 1,
        scale1: 0.1,
      });
    }
    this.cursor = 0;
  }

  spawn(opts) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxCount;
    p.active = true;
    p.mesh.visible = true;
    p.mesh.position.set(opts.x, opts.y, opts.z);
    p.vx = opts.vx || 0;
    p.vy = opts.vy || 0;
    p.vz = opts.vz || 0;
    p.rx = (Math.random() - 0.5) * 9;
    p.ry = (Math.random() - 0.5) * 9;
    p.gravity = opts.gravity !== undefined ? opts.gravity : 9.8;
    p.life = opts.life || 0.7;
    p.maxLife = p.life;
    p.scale0 = opts.scale || 1.0;
    p.scale1 = opts.endScale !== undefined ? opts.endScale : 0.1;
    p.mat.color.setHex(opts.color !== undefined ? opts.color : 0xfff0c2);
    p.mat.opacity = 1;
    p.mesh.scale.setScalar(p.scale0);
  }

  burst(x, y, z, count, color, speed = 3.5, gravity = 9.5, scale = 1.0, life = 0.65) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      this.spawn({
        x: x + (Math.random() - 0.5) * 0.25,
        y: y + Math.random() * 0.2,
        z: z + (Math.random() - 0.5) * 0.25,
        vx: Math.cos(a) * spd,
        vy: (0.45 + Math.random() * 0.85) * speed,
        vz: Math.sin(a) * spd,
        gravity,
        color: Array.isArray(color) ? color[i % color.length] : color,
        scale: scale * (0.7 + Math.random() * 0.6),
        life: life * (0.75 + Math.random() * 0.5),
      });
    }
  }

  update(dt) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      const t = 1 - p.life / p.maxLife;
      const s = p.scale0 + (p.scale1 - p.scale0) * t;
      p.mesh.scale.setScalar(Math.max(0.01, s));
      p.mat.opacity = 1 - t * t;
    }
  }
}

export function buildEntities(scene, world, textures, savedState) {
  const group = new THREE.Group();
  scene.add(group);

  const particles = new ParticlePool(scene, textures.softCircle, 280);

  // --- KNOCKABLE PROPS (Pottery, Teacups, Vases, Bottles, Potted Succulents) ---
  const knockables = [];
  const potteryPalette = [0xd46a3e, 0x3b86a8, 0xe8b948, 0xf2ead7, 0xc94a57, 0x5c9c6b];

  const makePropMesh = (kind, colorHex) => {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.48, metalness: 0.06 });
    if (kind === 'mug') {
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0xfbf5e8, roughness: 0.35 }));
      saucer.position.y = 0.02;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.24, 12), mat);
      cup.position.y = 0.14;
      cup.castShadow = true;
      const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), new THREE.MeshBasicMaterial({ color: 0x452816 }));
      coffee.rotation.x = -Math.PI / 2;
      coffee.position.y = 0.255;
      g.add(saucer, cup, coffee);
    } else if (kind === 'amphora') {
      const base = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat);
      base.scale.set(0.95, 1.3, 0.95);
      base.position.y = 0.27;
      base.castShadow = true;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.22, 10), mat);
      neck.position.y = 0.54;
      neck.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.025, 6, 14), new THREE.MeshStandardMaterial({ color: 0xf7e7c4, roughness: 0.6 }));
      stripe.rotation.x = Math.PI / 2;
      stripe.position.y = 0.3;
      g.add(base, neck, stripe);
    } else if (kind === 'succulent') {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.28, 10), new THREE.MeshStandardMaterial({ color: 0xc9643b, roughness: 0.78 }));
      pot.position.y = 0.14;
      pot.castShadow = true;
      const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), new THREE.MeshStandardMaterial({ color: 0x4f9956, roughness: 0.75 }));
      plant.position.y = 0.36;
      plant.castShadow = true;
      g.add(pot, plant);
    } else {
      // Olive oil / wine bottle
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.34, 10), mat);
      body.position.y = 0.17;
      body.castShadow = true;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.22, 8), mat);
      neck.position.y = 0.42;
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.07, 8), new THREE.MeshStandardMaterial({ color: 0xc99c62 }));
      cork.position.y = 0.55;
      g.add(body, neck, cork);
    }
    return g;
  };

  const propPlacements = [
    // Café Soleil table #1 (right in front of player at spawn!)
    { kind: 'mug', x: -4.75, y: 1.02, z: 6.95, col: 0x3b86a8 },
    { kind: 'mug', x: -5.55, y: 1.02, z: 6.5, col: 0xd94e3b },
    { kind: 'bottle', x: -5.1, y: 1.02, z: 7.25, col: 0x4b8048 },
    // Café table #2
    { kind: 'mug', x: -7.8, y: 1.02, z: 1.75, col: 0xe8b948 },
    { kind: 'succulent', x: -8.55, y: 1.02, z: 1.2, col: 0xc9643b },
    // Café table #3
    { kind: 'mug', x: -6.4, y: 1.02, z: -4.6, col: 0xc94a57 },
    { kind: 'bottle', x: -7.1, y: 1.02, z: -5.0, col: 0x3d7244 },
    // Potter's Workshop outdoor table #1 (East)
    { kind: 'amphora', x: 8.6, y: 1.0, z: 1.4, col: 0xd46a3e },
    { kind: 'amphora', x: 8.95, y: 1.0, z: 2.5, col: 0x3b86a8 },
    { kind: 'amphora', x: 8.6, y: 1.0, z: 3.6, col: 0xe8b948 },
    { kind: 'succulent', x: 9.0, y: 1.0, z: 4.7, col: 0xc9643b },
    // Potter's Workshop outdoor table #2
    { kind: 'amphora', x: 8.4, y: 1.0, z: -3.2, col: 0xc94a57 },
    { kind: 'amphora', x: 8.75, y: 1.0, z: -4.4, col: 0xf2ead7 },
    { kind: 'amphora', x: 8.45, y: 1.0, z: -5.6, col: 0x3b86a8 },
    // Sea-Wall Parapet Pillars (SO tempting to push into the bay!)
    { kind: 'succulent', x: 2.0, y: 1.35, z: 16.6, col: 0xc9643b },
    { kind: 'amphora', x: 8.2, y: 1.35, z: 16.6, col: 0x3b86a8 },
    { kind: 'succulent', x: 14.4, y: 1.35, z: 16.6, col: 0xc9643b },
    { kind: 'amphora', x: 5.0, y: 0.88, z: 16.6, col: 0xe8b948 },
    { kind: 'bottle', x: 11.4, y: 0.88, z: 16.6, col: 0x4b8048 },
    // Elevated balconies, stairs & rooftops
    { kind: 'amphora', x: 11.2, y: 2.95, z: 0.4, col: 0xd46a3e },
    { kind: 'succulent', x: -10.8, y: 3.3, z: -0.2, col: 0xc9643b },
    { kind: 'amphora', x: 13.4, y: 6.45, z: 2.5, col: 0x3b86a8 },
    { kind: 'amphora', x: 13.4, y: 6.45, z: 3.6, col: 0xe8b948 },
    { kind: 'amphora', x: 13.4, y: 6.45, z: 4.5, col: 0xc94a57 },
    { kind: 'succulent', x: -6.2, y: 5.42, z: -10.4, col: 0xc9643b },
    { kind: 'amphora', x: 6.2, y: 5.42, z: -10.4, col: 0xd46a3e },
  ];

  propPlacements.forEach((p, idx) => {
    const colHex = p.col || potteryPalette[idx % potteryPalette.length];
    const mesh = makePropMesh(p.kind, colHex);
    mesh.position.set(p.x, p.y, p.z);
    group.add(mesh);
    knockables.push({
      id: idx,
      kind: p.kind,
      color: colHex,
      mesh,
      x: p.x, y: p.y, z: p.z,
      homeX: p.x, homeY: p.y, homeZ: p.z,
      vx: 0, vy: 0, vz: 0,
      rvx: 0, rvz: 0,
      radius: 0.28,
      active: true,
      disturbed: false,
      broken: false,
      respawnTimer: 0,
    });
  });

  // --- 2 ROLLABLE GIANT YARN BALLS ---
  const yarnBalls = [];
  const addYarnBall = (x, y, z, color) => {
    const yg = new THREE.Group();
    const yMat = new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), yMat);
    core.castShadow = true;
    core.receiveShadow = true;
    yg.add(core);
    // Criss-crossing yarn strands
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.032, 6, 18), yMat);
      ring.rotation.set(i * 0.7, i * 1.1, i * 0.5);
      yg.add(ring);
    }
    yg.position.set(x, y, z);
    group.add(yg);
    yarnBalls.push({
      mesh: yg,
      x, y, z,
      vx: 0, vy: 0, vz: 0,
      radius: 0.42,
    });
  };
  addYarnBall(-2.2, 0.42, 6.2, 0xe05545);
  addYarnBall(4.5, 0.42, -3.5, 0xf2b830);

  // --- 5 WIND-UP CLOCKWORK MICE (Hunt Caper!) ---
  const mice = [];
  const mouseSpecs = [
    { id: 0, x: -3.2, y: 0.0, z: 3.5, patrolR: 3.2, tint: 0xc5bfb8 },
    { id: 1, x: 5.8, y: 0.0, z: 1.0, patrolR: 3.0, tint: 0xd9c2a3 },
    { id: 2, x: -1.5, y: 0.0, z: -6.8, patrolR: 3.6, tint: 0xaab5c2 },
    { id: 3, x: 5.2, y: 0.0, z: 13.0, patrolR: 3.4, tint: 0xe3b896 },
    { id: 4, x: -15.0, y: 5.56, z: -2.0, patrolR: 2.5, tint: 0xe8c758 }, // Golden rooftop clockwork mouse!
  ];
  const caughtSet = new Set(savedState.caughtMice || []);

  for (const ms of mouseSpecs) {
    const mg = new THREE.Group();
    const mMat = new THREE.MeshStandardMaterial({ color: ms.tint, roughness: 0.55, metalness: 0.15 });
    const earMat = new THREE.MeshStandardMaterial({ color: 0xf2a5b0, roughness: 0.6 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf0be3c, metalness: 0.75, roughness: 0.25 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mMat);
    body.scale.set(0.85, 0.75, 1.35);
    body.position.y = 0.16;
    body.castShadow = true;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), earMat);
    nose.position.set(0, 0.16, 0.31);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10), earMat);
      ear.rotation.x = Math.PI / 2;
      ear.position.set(side * 0.13, 0.28, 0.14);
      mg.add(ear);
    }
    // Spinning brass wind-up key!
    const keyPivot = new THREE.Group();
    keyPivot.position.set(0, 0.32, -0.02);
    const keyStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 6), brassMat);
    keyStem.position.y = 0.06;
    const keyLoopL = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 6, 10), brassMat);
    keyLoopL.position.set(-0.06, 0.14, 0);
    const keyLoopR = keyLoopL.clone();
    keyLoopR.position.x = 0.06;
    keyPivot.add(keyStem, keyLoopL, keyLoopR);

    // Coiled tail
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.36, 6), earMat);
    tail.rotation.x = Math.PI / 2 + 0.2;
    tail.position.set(0, 0.14, -0.42);

    // Subtle sparkle ring underneath so mice are easy to spot
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.42, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe478, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;

    mg.add(body, nose, keyPivot, tail, ring);
    mg.position.set(ms.x, ms.y, ms.z);
    group.add(mg);

    const alreadyCaught = caughtSet.has(ms.id);
    mg.visible = !alreadyCaught;

    mice.push({
      id: ms.id,
      mesh: mg,
      keyPivot,
      homeX: ms.x, homeY: ms.y, homeZ: ms.z,
      x: ms.x, y: ms.y, z: ms.z,
      patrolR: ms.patrolR,
      angle: Math.random() * Math.PI * 2,
      vx: 0, vz: 0,
      fleeTimer: 0,
      squeakCooldown: 0,
      caught: alreadyCaught,
    });
  }

  // --- 4 STRAY CHORUS CATS (Meow Caper!) ---
  // Each stray has an authentic waypoint route down balconies/stairs/awnings to the central fountain!
  const straySpecs = [
    {
      id: 0, name: 'Biscuit', coat: 'calico', pitch: 1.18,
      x: -11.3, y: 3.29, z: -2.5, rotY: Math.PI / 2, plazaX: -4.2, plazaZ: 1.8,
      route: [
        { x: -11.1, y: 3.29, z: 0.7, jump: false },
        { x: -10.8, y: 2.43, z: 4.5, jump: true, arc: 1.15 }, // Leaps onto Red Awning!
        { x: -8.6, y: 0.0, z: 4.6, jump: true, arc: 1.4 },    // Springs down to cobblestones
        { x: -4.2, y: 0.0, z: 1.8, jump: false },             // Trots to plaza spot
      ],
    },
    {
      id: 1, name: 'Duchess', coat: 'siamese', pitch: 0.92,
      x: 11.2, y: 2.95, z: 2.2, rotY: -Math.PI / 2, plazaX: 4.2, plazaZ: 1.8,
      route: [
        { x: 11.4, y: 2.8, z: 4.2, jump: false },             // Top of East stone stairs
        { x: 11.4, y: 1.6, z: 7.4, jump: false },             // Mid stairs
        { x: 11.4, y: 0.0, z: 11.3, jump: false },            // Bottom of stairs
        { x: 7.6, y: 0.0, z: 5.5, jump: false },              // Trots around stalls
        { x: 4.2, y: 0.0, z: 1.8, jump: false },              // Plaza spot
      ],
    },
    {
      id: 2, name: 'Inkwell', coat: 'void', pitch: 0.82,
      x: 3.6, y: 5.42, z: -11.5, rotY: 0, plazaX: -3.2, plazaZ: -3.4,
      route: [
        { x: 10.6, y: 5.42, z: -11.5, jump: false },          // Trots across archway bridge
        { x: 10.8, y: 2.68, z: -2.5, jump: true, arc: 1.3 },  // Leaps down to Blue Awning!
        { x: 6.4, y: 0.0, z: -5.2, jump: true, arc: 1.5 },    // Springs down to courtyard
        { x: -3.2, y: 0.0, z: -3.4, jump: false },            // Trots to cheering spot
      ],
    },
    {
      id: 3, name: 'Mochi', coat: 'tuxedo', pitch: 1.28,
      x: -8.5, y: 1.35, z: 16.5, rotY: Math.PI, plazaX: 3.2, plazaZ: -3.4,
      route: [
        { x: -6.4, y: 0.0, z: 14.2, jump: true, arc: 1.0 },   // Leaps off garden wall
        { x: -2.2, y: 0.0, z: 10.0, jump: false },            // Around pergola
        { x: 4.8, y: 0.0, z: 3.2, jump: false },              // Around central fountain
        { x: 3.2, y: 0.0, z: -3.4, jump: false },             // Cheering spot
      ],
    },
  ];
  const greetedSet = new Set(savedState.greetedStrays || []);
  const strays = [];

  for (const ss of straySpecs) {
    const rig = new CatRig({ coatId: ss.coat, scale: 0.96 });
    const greeted = greetedSet.has(ss.id);
    const sx = greeted ? ss.plazaX : ss.x;
    const sy = greeted ? 0 : ss.y;
    const sz = greeted ? ss.plazaZ : ss.z;
    rig.root.position.set(sx, sy, sz);
    rig.root.rotation.y = greeted ? Math.atan2(-sx, -sz) : ss.rotY;
    group.add(rig.root);

    // Friendly floating musical beacon ring above un-greeted stray cats
    const beacon = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.04, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.8 })
    );
    beacon.rotation.x = Math.PI / 2;
    beacon.position.set(ss.x, ss.y + 1.15, ss.z);
    beacon.visible = !greeted;
    group.add(beacon);

    strays.push({
      ...ss,
      rig,
      beacon,
      x: sx, y: sy, z: sz,
      yaw: greeted ? Math.atan2(-sx, -sz) : ss.rotY,
      greeted,
      hopTimer: 0,
      routeIndex: greeted ? ss.route.length : 0,
      segStart: null,
      segProgress: 0,
      segDuration: 0,
    });
  }

  // --- BARNABY THE WHISKER SHOPKEEPER CAT ---
  const barnabyRig = new CatRig({ coatId: 'tuxedo', hatId: 'sunhat', scale: 1.08, chubby: 1.24 });
  barnabyRig.root.position.set(5.4, 1.08, 7.8);
  barnabyRig.root.rotation.y = -2.4;
  group.add(barnabyRig.root);

  const barnabySignRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.08, 24),
    new THREE.MeshBasicMaterial({ color: 0xf7c948, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  barnabySignRing.rotation.x = -Math.PI / 2;
  barnabySignRing.position.set(5.4, 0.03, 9.2);
  group.add(barnabySignRing);

  // --- 3 GOLDEN HIGH SUNBEAMS (Platforming Caper!) + 1 Courtyard Recharge Sunbeam ---
  const sunbeamSpecs = [
    { id: 0, name: 'Bakery Roof Sunbeam', x: -15.4, y: 5.56, z: 2.5, required: true },
    { id: 1, name: 'Archway Bridge Sunbeam', x: -2.4, y: 5.43, z: -11.5, required: true },
    { id: 2, name: 'Olive Pergola Sunbeam', x: -7.5, y: 3.3, z: 13.5, required: true },
    { id: 3, name: 'Plaza Nap Spot', x: -4.2, y: 0.02, z: 11.4, required: false },
  ];
  const chargedSunbeamSet = new Set(savedState.chargedSunbeams || []);
  const sunbeams = [];

  const makeSunbeamShaderMat = (colorHex, intensity) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: intensity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        // Soft radial edge feathering + vertical fade at top & floor
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.75);
        float vFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float alpha = edge * vFade * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  for (const sb of sunbeamSpecs) {
    const charged = chargedSunbeamSet.has(sb.id);
    const beamGroup = new THREE.Group();
    beamGroup.position.set(sb.x, sb.y, sb.z);

    // Dreamy feathered golden god-ray shaft slanting from the sun
    const coneMat = makeSunbeamShaderMat(charged ? 0xffe88c : 0xffd56b, charged ? 0.34 : 0.24);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.65, 8.2, 20, 1, true), coneMat);
    cone.position.set(1.05, 4.0, 0.75);
    cone.rotation.z = -0.24;
    cone.rotation.x = 0.18;
    beamGroup.add(cone);

    // Warm sunlit pool on the floor
    const poolMat = new THREE.MeshBasicMaterial({
      map: textures.softCircle,
      color: charged ? 0xfff3ad : 0xffdf7a,
      transparent: true,
      opacity: charged ? 0.78 : 0.58,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.03;
    beamGroup.add(pool);

    // Progress ring around required sunbeams
    const ringMat = new THREE.MeshBasicMaterial({
      color: charged ? 0x8ef29b : 0xffd452,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: sb.required ? 0.85 : 0.38,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.32, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    beamGroup.add(ring);

    group.add(beamGroup);
    sunbeams.push({
      ...sb,
      group: beamGroup,
      coneMat,
      ringMat,
      ring,
      charge: charged ? 1 : 0,
      charged,
    });
  }

  // --- COLLECTIBLE FLOATING SHINY SARDINES (Visual trails guiding exploration!) ---
  const sardines = [];
  const fishBodyMat = new THREE.MeshStandardMaterial({
    color: 0xbfe7ff,
    emissive: 0x3b86b8,
    emissiveIntensity: 0.35,
    metalness: 0.78,
    roughness: 0.2,
  });
  const fishFinMat = new THREE.MeshStandardMaterial({ color: 0xf7c948, metalness: 0.6, roughness: 0.3 });

  const makeSardineMesh = () => {
    const fg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.24, 4, 8), fishBodyMat);
    body.rotation.x = Math.PI / 2;
    body.scale.set(0.62, 1.0, 1.0);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 3), fishFinMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.22;
    fg.add(body, tail);
    return fg;
  };

  const spawnSardine = (x, y, z, value = 2, dynamic = false, vx = 0, vy = 0, vz = 0) => {
    const mesh = makeSardineMesh();
    mesh.position.set(x, y, z);
    group.add(mesh);
    sardines.push({
      mesh,
      x, y, z,
      baseY: y,
      vx, vy, vz,
      dynamic,
      value,
      phase: Math.random() * Math.PI * 2,
      collected: false,
    });
  };

  // Curated sardine trails leading players onto chairs, awnings, stairs, pergola, roofs & tower!
  const staticSardines = [
    // Trail to Café & Awning #1
    [-10.4, 1.45, 7.6], [-11.4, 1.9, 6.9], [-10.8, 3.0, 4.5],
    // Bakery Roof trail
    [-14.5, 6.1, 5.5], [-14.5, 6.1, 0.5], [-14.5, 6.1, -5.5],
    // East Stairs & Awning #2 trail
    [11.4, 1.6, 8.6], [11.4, 2.8, 5.5], [11.2, 3.5, 1.8], [10.8, 3.2, -2.5],
    // Potter's Roof trail
    [14.5, 6.1, -5.5], [14.5, 6.1, 0.5], [14.5, 6.1, 5.5],
    // Archway Bridge & Bell Tower Belfry!
    [-6.5, 5.95, -11.5], [0, 5.95, -11.5], [6.5, 5.95, -11.5],
    [4.4, 6.3, -15.4], [0, 9.2, -16.2], [0, 9.2, -19.0],
    // Pergola & Sea-Wall trail
    [-4.2, 2.2, 11.0], [-6.5, 3.85, 13.5], [-8.8, 3.85, 13.5],
    [0, 1.9, 0], // Right atop the central koi fountain pedestal!
    [5.4, 3.55, 7.8], // Atop Barnaby's bouncy gold awning!
  ];
  staticSardines.forEach(([sx, sy, sz]) => spawnSardine(sx, sy, sz, 3, false));

  // --- PLUMP COURTYARD PIGEONS (Scatter when you sprint, pounce, or meow!) ---
  const pigeons = [];
  const pigeonBodyMat = new THREE.MeshStandardMaterial({ color: 0x8d97a3, roughness: 0.78 });
  const pigeonNeckMat = new THREE.MeshStandardMaterial({ color: 0x568c7d, roughness: 0.6 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xe6a23c, roughness: 0.5 });

  for (let i = 0; i < 6; i++) {
    const pg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), pigeonBodyMat);
    body.scale.set(0.85, 0.9, 1.25);
    body.position.y = 0.16;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), pigeonNeckMat);
    head.position.set(0, 0.3, 0.14);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 5), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.29, 0.23);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.18), pigeonBodyMat);
    wingL.position.set(-0.14, 0.18, 0);
    const wingR = wingL.clone();
    wingR.position.x = 0.14;
    pg.add(body, head, beak, wingL, wingR);

    const a = (i / 6) * Math.PI * 2 + 0.3;
    const r = 4.9 + (i % 2) * 1.6;
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    pg.position.set(px, 0, pz);
    group.add(pg);
    pigeons.push({
      mesh: pg, wingL, wingR,
      homeX: px, homeZ: pz,
      x: px, y: 0, z: pz,
      vx: 0, vy: 0, vz: 0,
      scaredTimer: 0,
      peckPhase: Math.random() * Math.PI * 2,
    });
  }

  // --- GOLDEN BUTTERFLIES ---
  const butterflies = [];
  const bfMat = new THREE.MeshBasicMaterial({ color: 0xffd95c, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const bg = new THREE.Group();
    const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), bfMat);
    wl.position.x = -0.08;
    const wr = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), bfMat);
    wr.position.x = 0.08;
    bg.add(wl, wr);
    group.add(bg);
    butterflies.push({
      mesh: bg, wl, wr,
      cx: (Math.random() - 0.5) * 20,
      cy: 1.5 + Math.random() * 2.5,
      cz: (Math.random() - 0.5) * 18,
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 0.6,
    });
  }

  // --- FLOATING SUNLIT DUST MOTES (Atmospheric depth!) ---
  const moteCount = 65;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 34;
    motePos[i * 3 + 1] = 0.8 + Math.random() * 11;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 32;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: textures.softCircle,
    color: 0xfff3c4,
    size: 0.24,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motesMesh = new THREE.Points(moteGeo, moteMat);
  group.add(motesMesh);

  // --- MEOW EXPANDING VISUAL RING ---
  const meowRingMat = new THREE.MeshBasicMaterial({
    color: 0xffe484,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const meowRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 24), meowRingMat);
  meowRing.rotation.x = -Math.PI / 2;
  group.add(meowRing);
  let meowRingLife = 0;

  function triggerMeowRing(x, y, z) {
    meowRing.position.set(x, y + 0.55, z);
    meowRing.scale.setScalar(0.5);
    meowRingLife = 0.55;
  }

  // --- POUNCE AIM TRAJECTORY DOTS (Visible while crouching!) ---
  const pounceDots = [];
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.85 });
  const dotGeo = new THREE.SphereGeometry(0.085, 8, 6);
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(dotGeo, dotMat);
    m.visible = false;
    group.add(m);
    pounceDots.push(m);
  }
  const pounceRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.45, 18),
    new THREE.MeshBasicMaterial({ color: 0xffe066, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
  );
  pounceRing.rotation.x = -Math.PI / 2;
  pounceRing.visible = false;
  group.add(pounceRing);

  // Helper: find ground height below (x, z) at max height y+0.35
  function sampleFloorY(x, z, fromY) {
    let best = -20;
    for (let i = 0; i < world.colliders.length; i++) {
      const c = world.colliders[i];
      if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
        if (c.maxY <= fromY + 0.35 && c.maxY > best) {
          best = c.maxY;
        }
      }
    }
    return best;
  }

  function updatePouncePreview(visible, px, py, pz, dirX, dirZ, jumpVy, fwdSpeed) {
    if (!visible) {
      for (const d of pounceDots) d.visible = false;
      pounceRing.visible = false;
      return;
    }
    const g = 24.0;
    let landX = px, landY = py, landZ = pz;
    for (let i = 0; i < pounceDots.length; i++) {
      const t = (i + 1) * 0.085;
      const dx = px + dirX * fwdSpeed * t;
      const dy = py + 0.25 + jumpVy * t - 0.5 * g * t * t;
      const dz = pz + dirZ * fwdSpeed * t;
      const fl = sampleFloorY(dx, dz, dy + 0.2);
      if (dy <= fl + 0.08) {
        pounceDots[i].visible = false;
        landX = dx;
        landY = Math.max(0.04, fl + 0.05);
        landZ = dz;
      } else {
        pounceDots[i].visible = true;
        pounceDots[i].position.set(dx, dy, dz);
        landX = dx;
        landY = Math.max(0.04, fl + 0.05);
        landZ = dz;
      }
    }
    pounceRing.visible = true;
    pounceRing.position.set(landX, landY, landZ);
  }

  // Trigger a paw-swat impulse on nearby knockables & yarn balls!
  function performSwat(px, py, pz, fwdX, fwdZ, powerMult, callbacks) {
    const reach = 1.95 * (powerMult > 1 ? 1.2 : 1.0);
    let hitAny = false;

    for (const k of knockables) {
      if (k.broken) continue;
      const dx = k.x - px;
      const dy = k.y - (py + 0.35);
      const dz = k.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < reach && Math.abs(dy) < 1.15) {
        const pushX = dist > 0.05 ? (dx / dist) * 0.5 + fwdX * 0.85 : fwdX;
        const pushZ = dist > 0.05 ? (dz / dist) * 0.5 + fwdZ * 0.85 : fwdZ;
        const len = Math.hypot(pushX, pushZ) || 1;
        const spd = (5.4 + Math.random() * 1.4) * powerMult;
        k.vx = (pushX / len) * spd;
        k.vy = 2.6 * powerMult;
        k.vz = (pushZ / len) * spd;
        k.rvx = (Math.random() - 0.5) * 14;
        k.rvz = (Math.random() - 0.5) * 14;
        k.disturbed = true;
        hitAny = true;
        particles.burst(k.x, k.y + 0.2, k.z, 5, 0xfff3cf, 2.5, 6, 0.7, 0.4);
      }
    }

    for (const yb of yarnBalls) {
      const dx = yb.x - px;
      const dz = yb.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < reach + 0.45 && Math.abs(yb.y - (py + 0.4)) < 1.2) {
        yb.vx += fwdX * 7.8 * powerMult;
        yb.vy += 2.8;
        yb.vz += fwdZ * 7.8 * powerMult;
        hitAny = true;
        particles.burst(yb.x, yb.y, yb.z, 6, 0xffd86b, 3.0, 6, 0.8, 0.45);
        if (callbacks.onYarnBat) callbacks.onYarnBat();
      }
    }

    // Check if near the Great Brass Bell!
    const bellDist = Math.hypot(px - world.bellRig.worldPos.x, pz - world.bellRig.worldPos.z);
    if (bellDist < 3.4 && Math.abs(py - 8.4) < 2.2) {
      if (callbacks.onBellRing) callbacks.onBellRing();
      hitAny = true;
    }

    return hitAny;
  }

  function handlePlayerMeow(px, py, pz, callbacks) {
    triggerMeowRing(px, py, pz);

    // Scare nearby pigeons playfully!
    for (const p of pigeons) {
      if (Math.hypot(p.x - px, p.z - pz) < 8.5 && p.scaredTimer <= 0) {
        p.scaredTimer = 3.2 + Math.random() * 2.0;
        const a = Math.atan2(p.z - pz, p.x - px) + (Math.random() - 0.5) * 0.8;
        p.vx = Math.cos(a) * 5.2;
        p.vy = 4.6 + Math.random() * 1.4;
        p.vz = Math.sin(a) * 5.2;
        particles.burst(p.x, p.y + 0.2, p.z, 4, 0xf2f0eb, 2.0, 3.0, 0.65, 0.55);
      }
    }

    // Greet Stray Chorus Cats!
    for (const st of strays) {
      const d = Math.hypot(st.x - px, st.z - pz);
      const dy = Math.abs(st.y - py);
      if (d < 6.2 && dy < 2.8) {
        st.rig.triggerMeow();
        st.hopTimer = 0.5;
        particles.burst(st.x, st.y + 0.75, st.z, 10, [0xff88a8, 0xffe478, 0x8ef2c6], 3.4, 3.2, 0.9, 0.8);
        if (!st.greeted) {
          st.greeted = true;
          st.beacon.visible = false;
          st.routeIndex = 0;
          st.segStart = null;
          st.segProgress = 0;
          if (callbacks.onStrayGreeted) callbacks.onStrayGreeted(st);
        } else if (callbacks.onStrayReply) {
          callbacks.onStrayReply(st);
        }
      }
    }

    // Barnaby meows back warmly if nearby!
    if (Math.hypot(5.4 - px, 7.8 - pz) < 6.0) {
      barnabyRig.triggerMeow();
      if (callbacks.onBarnabyReply) callbacks.onBarnabyReply();
    }
  }

  // Helper: resolve horizontal circle-vs-AABB bounce against walls/furniture
  function bounceBodyOffColliders(body, radius, height, restitution = 0.58) {
    let hitWall = false;
    for (let i = 0; i < world.colliders.length; i++) {
      const c = world.colliders[i];
      if (c.isAwning) continue;
      // Only collide horizontally with boxes overlapping this body's vertical span
      if (c.maxY <= body.y + 0.12 || c.minY >= body.y + height) continue;

      const closestX = Math.max(c.minX, Math.min(body.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(body.z, c.maxZ));
      const dx = body.x - closestX;
      const dz = body.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        let nx = 0, nz = 0, pen = 0;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          nx = dx / dist;
          nz = dz / dist;
          pen = radius - dist;
        } else {
          const ox = Math.min(Math.abs(body.x - c.minX), Math.abs(c.maxX - body.x));
          const oz = Math.min(Math.abs(body.z - c.minZ), Math.abs(c.maxZ - body.z));
          if (ox < oz) {
            nx = body.x < (c.minX + c.maxX) * 0.5 ? -1 : 1;
            pen = radius;
          } else {
            nz = body.z < (c.minZ + c.maxZ) * 0.5 ? -1 : 1;
            pen = radius;
          }
        }
        body.x += nx * pen;
        body.z += nz * pen;
        const vn = body.vx * nx + body.vz * nz;
        if (vn < 0) {
          body.vx -= (1 + restitution) * vn * nx;
          body.vz -= (1 + restitution) * vn * nz;
          hitWall = true;
        }
      }
    }
    return hitWall;
  }

  let simTime = 0;

  function update(dt, player, upgrades, callbacks) {
    simTime += dt;

    // 1. Update Meow Ring
    if (meowRingLife > 0) {
      meowRingLife = Math.max(0, meowRingLife - dt);
      const t = 1 - meowRingLife / 0.55;
      meowRing.scale.setScalar(0.5 + t * 5.2);
      meowRingMat.opacity = (1 - t) * 0.72;
    } else {
      meowRingMat.opacity = 0;
    }

    // 2. Update Knockable Pottery & Props
    for (const k of knockables) {
      if (k.broken) {
        // Respawn gently after 28s so endless sandbox never runs dry
        k.respawnTimer -= dt;
        if (k.respawnTimer <= 0) {
          k.broken = false;
          k.disturbed = false;
          k.x = k.homeX; k.y = k.homeY; k.z = k.homeZ;
          k.vx = k.vy = k.vz = 0;
          k.mesh.position.set(k.x, k.y, k.z);
          k.mesh.rotation.set(0, 0, 0);
          k.mesh.visible = true;
        }
        continue;
      }

      // Gentle bump if cat walks right into a prop on a table/ledge
      const dx = k.x - player.x;
      const dz = k.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.65 && Math.abs(k.y - (player.y + 0.25)) < 0.6 && player.speed > 0.4) {
        const nx = dist > 0.01 ? dx / dist : 1;
        const nz = dist > 0.01 ? dz / dist : 0;
        const push = Math.max(2.6, player.speed * 0.65);
        k.vx = nx * push;
        k.vy = Math.max(k.vy, 1.3);
        k.vz = nz * push;
        k.rvx = (Math.random() - 0.5) * 9;
        k.rvz = (Math.random() - 0.5) * 9;
        k.disturbed = true;
        if (callbacks.onPropBump) callbacks.onPropBump();
      }

      if (k.disturbed) {
        k.vy -= 19.5 * dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.z += k.vz * dt;
        k.vx *= Math.pow(0.35, dt);
        k.vz *= Math.pow(0.35, dt);
        k.mesh.rotation.x += k.rvx * dt;
        k.mesh.rotation.z += k.rvz * dt;

        // Prop-to-wall rigid bounce!
        const hitWall = bounceBodyOffColliders(k, k.radius, 0.5, 0.55);
        if (hitWall) {
          k.rvx += (Math.random() - 0.5) * 8;
          k.rvz += (Math.random() - 0.5) * 8;
          if (callbacks.onPropBump) callbacks.onPropBump();
          particles.burst(k.x, k.y + 0.18, k.z, 3, 0xfff3cf, 1.8, 6, 0.55, 0.3);
        }

        const floorY = sampleFloorY(k.x, k.z, k.y + 0.15);
        // Shatter if knocked off an elevated ledge onto the ground OR tossed into the sea!
        if (k.y <= floorY || k.y < -1.5) {
          const fellFar = (k.homeY - k.y) > 0.45 || Math.hypot(k.vx, k.vz) > 4.2 || k.y < -1.2;
          if (fellFar) {
            k.broken = true;
            k.mesh.visible = false;
            k.respawnTimer = 28;
            const sy = Math.max(0.15, floorY + 0.15);
            particles.burst(k.x, sy, k.z, 14, [k.color, 0xf7ecd5, 0xffe178], 4.6, 12.5, 1.0, 0.75);
            const rx = k.y < -1 ? player.x : k.x;
            const ry = k.y < -1 ? player.y + 0.6 : sy + 0.35;
            const rz = k.y < -1 ? player.z : k.z;
            spawnSardine(rx, ry, rz, 4, true, (Math.random() - 0.5) * 2.2, 4.5, (Math.random() - 0.5) * 2.2);
            if (callbacks.onPropBroken) callbacks.onPropBroken(k);
          } else {
            k.y = floorY;
            k.vy = 0;
            k.rvx *= 0.45;
            k.rvz *= 0.45;
            if (Math.hypot(k.vx, k.vz) < 0.08) k.disturbed = false;
          }
        }
        k.mesh.position.set(k.x, k.y, k.z);
      }
    }

    // 2b. Prop-to-prop elastic domino knockback (symmetric regardless of array order!)
    for (let i = 0; i < knockables.length; i++) {
      const a = knockables[i];
      if (a.broken) continue;
      for (let j = i + 1; j < knockables.length; j++) {
        const b = knockables[j];
        if (b.broken) continue;
        if (!a.disturbed && !b.disturbed) continue;
        if (Math.abs(a.y - b.y) > 0.52) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minDist = a.radius + b.radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          const overlap = (minDist - d) * 0.5;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;

          const relVx = a.vx - b.vx;
          const relVz = a.vz - b.vz;
          const sepVel = relVx * nx + relVz * nz;
          if (sepVel > 0) {
            const impulse = sepVel * 0.92;
            const kick = Math.max(impulse * 1.15, 2.4);
            const aWasStill = !a.disturbed;
            const bWasStill = !b.disturbed;

            a.vx -= nx * (aWasStill ? kick : impulse * 0.55);
            a.vz -= nz * (aWasStill ? kick : impulse * 0.55);
            b.vx += nx * (bWasStill ? kick : impulse * 0.55);
            b.vz += nz * (bWasStill ? kick : impulse * 0.55);

            if (aWasStill) {
              a.vy = Math.max(a.vy, 1.4);
              a.rvx = (Math.random() - 0.5) * 12;
              a.rvz = (Math.random() - 0.5) * 12;
              a.disturbed = true;
            }
            if (bWasStill) {
              b.vy = Math.max(b.vy, 1.4);
              b.rvx = (Math.random() - 0.5) * 12;
              b.rvz = (Math.random() - 0.5) * 12;
              b.disturbed = true;
            }
            if (callbacks.onPropBump) callbacks.onPropBump();
            particles.burst((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + 0.2, (a.z + b.z) * 0.5, 4, 0xfff3cf, 2.2, 7, 0.6, 0.35);
          }
          a.mesh.position.set(a.x, a.y, a.z);
          b.mesh.position.set(b.x, b.y, b.z);
        }
      }
    }

    // 3. Rollable Yarn Balls (now bounce off all walls/furniture & bowl over props!)
    for (const yb of yarnBalls) {
      const dx = yb.x - player.x;
      const dz = yb.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.92 && Math.abs(yb.y - (player.y + 0.4)) < 0.85) {
        const nx = dist > 0.01 ? dx / dist : 1;
        const nz = dist > 0.01 ? dz / dist : 0;
        const spd = Math.max(2.8, player.speed * 0.95);
        yb.vx = nx * spd;
        yb.vz = nz * spd;
      }
      yb.vy -= 18 * dt;
      yb.x += yb.vx * dt;
      yb.y += yb.vy * dt;
      yb.z += yb.vz * dt;
      yb.vx *= Math.pow(0.42, dt);
      yb.vz *= Math.pow(0.42, dt);

      const ybFloor = Math.max(0, sampleFloorY(yb.x, yb.z, yb.y));
      if (yb.y < ybFloor + yb.radius) {
        yb.y = ybFloor + yb.radius;
        if (yb.vy < -1.5) yb.vy = -yb.vy * 0.45;
        else yb.vy = 0;
      }

      // Bounce off courtyard walls, crates, stalls & tables
      const hitYarnWall = bounceBodyOffColliders(yb, yb.radius, yb.radius * 2, 0.72);
      if (hitYarnWall && Math.hypot(yb.vx, yb.vz) > 1.2 && callbacks.onPropBump) {
        callbacks.onPropBump();
      }
      // Keep inside outer courtyard perimeter
      if (yb.x < -11.5) { yb.x = -11.5; yb.vx = Math.abs(yb.vx) * 0.7; }
      if (yb.x > 11.5) { yb.x = 11.5; yb.vx = -Math.abs(yb.vx) * 0.7; }
      if (yb.z < -9.5) { yb.z = -9.5; yb.vz = Math.abs(yb.vz) * 0.7; }
      if (yb.z > 15.2) { yb.z = 15.2; yb.vz = -Math.abs(yb.vz) * 0.7; }
      // Bounce off central fountain rim
      const fd = Math.hypot(yb.x, yb.z);
      if (fd < 4.15 && fd > 0.01) {
        yb.x = (yb.x / fd) * 4.15;
        yb.z = (yb.z / fd) * 4.15;
        yb.vx = (yb.x / fd) * 2.2;
        yb.vz = (yb.z / fd) * 2.2;
      }

      // Yarn ball bowling into knockable pottery!
      const ybSpeed = Math.hypot(yb.vx, yb.vz);
      if (ybSpeed > 0.6) {
        for (const k of knockables) {
          if (k.broken) continue;
          if (Math.abs(yb.y - (k.y + 0.25)) > 0.65) continue;
          const kdx = k.x - yb.x;
          const kdz = k.z - yb.z;
          const kd = Math.hypot(kdx, kdz);
          if (kd < yb.radius + k.radius + 0.05 && kd > 0.001) {
            const nx = kdx / kd;
            const nz = kdz / kd;
            k.vx = nx * Math.max(ybSpeed * 1.15, 3.8);
            k.vz = nz * Math.max(ybSpeed * 1.15, 3.8);
            k.vy = 2.4;
            k.rvx = (Math.random() - 0.5) * 14;
            k.rvz = (Math.random() - 0.5) * 14;
            k.disturbed = true;
            if (callbacks.onPropBump) callbacks.onPropBump();
          }
        }
      }

      yb.mesh.position.set(yb.x, yb.y, yb.z);
      yb.mesh.rotation.x += yb.vz * dt * 2.2;
      yb.mesh.rotation.z -= yb.vx * dt * 2.2;
    }

    // 4. Wind-Up Clockwork Mice!
    for (const m of mice) {
      if (m.caught) continue;
      m.squeakCooldown = Math.max(0, m.squeakCooldown - dt);
      const dx = m.x - player.x;
      const dz = m.z - player.z;
      const dy = Math.abs(m.y - player.y);
      const dist = Math.hypot(dx, dz);

      // Stalking shrinks mouse awareness so sneaking + pouncing works like a charm!
      const detectDist = player.crouching ? 2.1 : 4.6;
      const catchDist = player.grounded ? 0.92 : 1.32; // Generous pounce catch!

      if (dist < catchDist && dy < 1.15) {
        m.caught = true;
        m.mesh.visible = false;
        particles.burst(m.x, m.y + 0.3, m.z, 18, [0xffe066, 0xff88a8, 0x7ae5c8], 4.8, 8.5, 1.0, 0.85);
        for (let k = 0; k < 3; k++) {
          spawnSardine(m.x, m.y + 0.45, m.z, 4, true, (Math.random() - 0.5) * 3.5, 4.8 + k * 0.6, (Math.random() - 0.5) * 3.5);
        }
        if (callbacks.onMouseCaught) callbacks.onMouseCaught(m);
        continue;
      }

      if (dist < detectDist && dy < 2.2) {
        if (m.squeakCooldown <= 0) {
          m.squeakCooldown = 1.9;
          if (callbacks.onMouseSqueak) callbacks.onMouseSqueak();
        }
        const awayA = Math.atan2(dz, dx) + Math.sin(simTime * 5 + m.id) * 0.45;
        m.vx = Math.cos(awayA) * 4.4;
        m.vz = Math.sin(awayA) * 4.4;
        m.keyPivot.rotation.y += dt * 18;
      } else {
        m.angle += dt * (1.2 + m.id * 0.15);
        const tx = m.homeX + Math.cos(m.angle) * m.patrolR;
        const tz = m.homeZ + Math.sin(m.angle * 1.3) * (m.patrolR * 0.72);
        const toX = tx - m.x;
        const toZ = tz - m.z;
        const len = Math.hypot(toX, toZ) || 1;
        m.vx = (toX / len) * 2.1;
        m.vz = (toZ / len) * 2.1;
        m.keyPivot.rotation.y += dt * 9;
      }

      m.x += m.vx * dt;
      m.z += m.vz * dt;
      // Keep tethered within patrol neighborhood & away from fountain pond
      const hdx = m.x - m.homeX;
      const hdz = m.z - m.homeZ;
      const hd = Math.hypot(hdx, hdz);
      if (hd > m.patrolR + 1.4) {
        m.x = m.homeX + (hdx / hd) * (m.patrolR + 1.4);
        m.z = m.homeZ + (hdz / hd) * (m.patrolR + 1.4);
      }
      if (m.homeY < 0.5) {
        const pd = Math.hypot(m.x, m.z);
        if (pd < 4.2 && pd > 0.01) {
          m.x = (m.x / pd) * 4.2;
          m.z = (m.z / pd) * 4.2;
        }
      }

      m.mesh.position.set(m.x, m.y, m.z);
      m.mesh.rotation.y = Math.atan2(m.vx, m.vz);
    }

    // 5. Stray Chorus Cats (Waypoint pathfinding + parabolic leaps!) + Barnaby
    for (const st of strays) {
      let animSpeed = 0;
      let animGrounded = true;
      let animVy = 0;

      if (st.hopTimer > 0) {
        st.hopTimer = Math.max(0, st.hopTimer - dt);
        const hopY = Math.sin((st.hopTimer / 0.5) * Math.PI) * 0.65;
        st.rig.root.position.set(st.x, st.y + hopY, st.z);
        animGrounded = false;
        animVy = st.hopTimer > 0.25 ? 4.0 : -3.5;
      } else if (st.greeted && st.routeIndex < st.route.length) {
        const wp = st.route[st.routeIndex];
        if (!st.segStart) {
          st.segStart = { x: st.x, y: st.y, z: st.z };
          st.segProgress = 0;
          const dist = Math.hypot(wp.x - st.x, wp.z - st.z);
          st.segDuration = Math.max(0.32, dist / (wp.jump ? 6.4 : 4.8));
        }

        st.segProgress += dt / st.segDuration;
        const t = Math.min(1, st.segProgress);
        const targetYaw = Math.atan2(wp.x - st.segStart.x, wp.z - st.segStart.z);
        let yd = targetYaw - st.yaw;
        while (yd > Math.PI) yd -= Math.PI * 2;
        while (yd < -Math.PI) yd += Math.PI * 2;
        st.yaw += yd * Math.min(1, dt * 12);

        st.x = st.segStart.x + (wp.x - st.segStart.x) * t;
        st.z = st.segStart.z + (wp.z - st.segStart.z) * t;
        const baseY = st.segStart.y + (wp.y - st.segStart.y) * t;

        if (wp.jump) {
          const arcH = wp.arc || 1.1;
          st.y = baseY + Math.sin(t * Math.PI) * arcH;
          animGrounded = false;
          animVy = Math.cos(t * Math.PI) * 6.5;
          animSpeed = 6.2;
        } else {
          st.y = baseY;
          animGrounded = true;
          animSpeed = 5.0;
        }

        st.rig.root.position.set(st.x, st.y, st.z);
        st.rig.root.rotation.y = st.yaw;

        if (t >= 1) {
          st.x = wp.x; st.y = wp.y; st.z = wp.z;
          st.rig.root.position.set(st.x, st.y, st.z);
          if (wp.jump) {
            st.rig.triggerLand(0.75);
            particles.burst(st.x, st.y + 0.08, st.z, 6, 0xe8dac2, 2.0, 6, 0.65, 0.38);
          }
          st.routeIndex++;
          st.segStart = null;
        }
      } else if (st.greeted) {
        // Arrived at fountain cheering spot: face player warmly & bounce in Festival!
        const targetYaw = Math.atan2(player.x - st.x, player.z - st.z);
        let yd = targetYaw - st.yaw;
        while (yd > Math.PI) yd -= Math.PI * 2;
        while (yd < -Math.PI) yd += Math.PI * 2;
        st.yaw += yd * Math.min(1, dt * 6);
        st.rig.root.rotation.y = st.yaw;
        const festBounce = callbacks.isFestival ? Math.abs(Math.sin(simTime * 5.2 + st.id * 1.3)) * 0.24 : 0;
        st.rig.root.position.set(st.x, st.y + festBounce, st.z);
      }

      const traveling = st.greeted && st.routeIndex < st.route.length;
      st.rig.update(dt, {
        speed: animSpeed,
        grounded: animGrounded,
        vy: animVy,
        forceSit: !traveling && st.hopTimer <= 0 && !callbacks.isFestival,
        idleTime: 5,
      });
      if (st.beacon.visible) {
        st.beacon.position.y = st.y + 1.15 + Math.sin(simTime * 3.2 + st.id) * 0.14;
        st.beacon.rotation.z = simTime * 1.4;
      }
    }

    barnabyRig.update(dt, { speed: 0, forceSit: true, idleTime: 5 });
    barnabySignRing.scale.setScalar(1 + Math.sin(simTime * 2.8) * 0.06);

    // 6. Golden Sunbeams!
    let inAnySunbeam = false;
    for (const sb of sunbeams) {
      const dist = Math.hypot(player.x - sb.x, player.z - sb.z);
      const inside = dist < 1.55 && Math.abs(player.y - sb.y) < 0.85;
      if (inside) inAnySunbeam = true;

      sb.ring.rotation.z += dt * (inside ? 1.8 : 0.45);
      if (inside && sb.required && !sb.charged) {
        sb.charge = Math.min(1, sb.charge + dt * 0.62);
        sb.ring.scale.setScalar(1.0 + sb.charge * 0.22);
        if (Math.random() < dt * 12) {
          particles.spawn({
            x: sb.x + (Math.random() - 0.5) * 1.4,
            y: sb.y + 0.2,
            z: sb.z + (Math.random() - 0.5) * 1.4,
            vx: 0, vy: 1.5 + Math.random(), vz: 0,
            gravity: -0.4,
            color: 0xffe88c,
            scale: 0.75,
            life: 0.9,
          });
        }
        if (sb.charge >= 1) {
          sb.charged = true;
          sb.ringMat.color.setHex(0x8ef29b);
          sb.coneMat.uniforms.uOpacity.value = 0.36;
          particles.burst(sb.x, sb.y + 0.5, sb.z, 22, [0xffe88c, 0xffffff, 0xffb85c], 4.6, 2.5, 1.1, 1.1);
          if (callbacks.onSunbeamCharged) callbacks.onSunbeamCharged(sb);
        }
      }
    }

    // 7. Collectible Floating Sardines
    const magnetRange = upgrades.magnet ? 4.8 : 1.75;
    for (const s of sardines) {
      if (s.collected) continue;
      if (s.dynamic) {
        s.vy -= 14.5 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        const fl = Math.max(0, sampleFloorY(s.x, s.z, s.y + 0.2));
        if (s.y < fl + 0.42) {
          s.y = fl + 0.42;
          s.baseY = s.y;
          s.vx *= 0.5;
          s.vz *= 0.5;
          if (Math.abs(s.vy) < 1.2) s.dynamic = false;
          else s.vy = -s.vy * 0.4;
        }
      }
      const dx = player.x - s.x;
      const dy = (player.y + 0.45) - s.y;
      const dz = player.z - s.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < magnetRange) {
        const pull = Math.min(1, dt * (upgrades.magnet ? 9.5 : 5.5));
        s.x += dx * pull;
        s.y += dy * pull;
        s.z += dz * pull;
        s.baseY = s.y;
      }
      if (dist < 0.85) {
        s.collected = true;
        s.mesh.visible = false;
        particles.burst(s.x, s.y, s.z, 8, [0x9be6ff, 0xffe478], 3.2, 4.5, 0.75, 0.55);
        if (callbacks.onSardineCollected) callbacks.onSardineCollected(s.value);
        continue;
      }
      const renderY = s.dynamic ? s.y : s.baseY + Math.sin(simTime * 3.4 + s.phase) * 0.12;
      s.mesh.position.set(s.x, renderY, s.z);
      s.mesh.rotation.y += dt * 2.4;
    }

    // 8. Plump Courtyard Pigeons
    for (const p of pigeons) {
      const dist = Math.hypot(p.x - player.x, p.z - player.z);
      if (p.scaredTimer <= 0 && dist < 2.8 && player.speed > 2.2) {
        p.scaredTimer = 3.2 + Math.random() * 1.5;
        const a = Math.atan2(p.z - player.z, p.x - player.x);
        p.vx = Math.cos(a) * 5.0;
        p.vy = 4.4;
        p.vz = Math.sin(a) * 5.0;
      }
      if (p.scaredTimer > 0) {
        p.scaredTimer -= dt;
        if (p.scaredTimer > 1.4) {
          p.x += p.vx * dt;
          p.y = Math.min(6.8, p.y + p.vy * dt);
          p.z += p.vz * dt;
          p.vy *= Math.pow(0.45, dt);
        } else {
          // Glide peacefully back to plaza
          p.x += (p.homeX - p.x) * dt * 1.6;
          p.z += (p.homeZ - p.z) * dt * 1.6;
          p.y = Math.max(0, p.y - dt * 3.2);
        }
        const flap = Math.sin(simTime * 28) * 0.75;
        p.wingL.rotation.z = flap;
        p.wingR.rotation.z = -flap;
        p.mesh.rotation.y = Math.atan2(p.vx, p.vz);
      } else {
        p.y = 0;
        p.wingL.rotation.z = 0;
        p.wingR.rotation.z = 0;
        p.peckPhase += dt * 3.2;
        p.mesh.rotation.x = Math.max(0, Math.sin(p.peckPhase)) * 0.35;
      }
      p.mesh.position.set(p.x, p.y, p.z);
    }

    // 9. Golden Butterflies
    for (const b of butterflies) {
      const t = simTime * b.speed + b.phase;
      b.mesh.position.set(
        b.cx + Math.sin(t) * 2.2,
        b.cy + Math.sin(t * 2.1) * 0.45,
        b.cz + Math.cos(t * 0.85) * 2.2
      );
      b.mesh.rotation.y = Math.atan2(Math.cos(t), -Math.sin(t * 0.85));
      const flap = Math.sin(simTime * 19 + b.phase) * 0.85;
      b.wl.rotation.y = flap;
      b.wr.rotation.y = -flap;
    }

    // 10. Floating Dust Motes
    const arr = moteGeo.attributes.position.array;
    for (let i = 0; i < moteCount; i++) {
      arr[i * 3 + 1] += dt * 0.16;
      arr[i * 3] += Math.sin(simTime * 0.5 + i) * dt * 0.12;
      if (arr[i * 3 + 1] > 12) arr[i * 3 + 1] = 0.6;
    }
    moteGeo.attributes.position.needsUpdate = true;

    // 11. Festival Confetti Rain!
    if (callbacks.isFestival && Math.random() < dt * 18) {
      particles.spawn({
        x: (Math.random() - 0.5) * 24,
        y: 11.5,
        z: (Math.random() - 0.5) * 22,
        vx: (Math.random() - 0.5) * 1.6,
        vy: -1.2,
        vz: (Math.random() - 0.5) * 1.6,
        gravity: 1.6,
        color: [0xffd859, 0xff6b8b, 0x74d8e8, 0xffffff, 0xff9e54][Math.floor(Math.random() * 5)],
        scale: 1.15,
        endScale: 0.7,
        life: 3.4,
      });
    }

    particles.update(dt);

    return {
      inSunbeam: inAnySunbeam,
      nearBarnaby: Math.hypot(player.x - 5.4, player.z - 7.8) < 3.6 && player.y < 2.2,
      nearBell: Math.hypot(player.x - world.bellRig.worldPos.x, player.z - world.bellRig.worldPos.z) < 3.5 && player.y > 7.6,
    };
  }

  return {
    particles,
    knockables,
    yarnBalls,
    mice,
    strays,
    sunbeams,
    sardines,
    barnabyRig,
    performSwat,
    handlePlayerMeow,
    updatePouncePreview,
    update,
  };
}
