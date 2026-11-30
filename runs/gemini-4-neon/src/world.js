import * as THREE from 'three';

/**
 * Builds the entire Sunbeam Terrace Mediterranean courtyard, buildings,
 * roofs, stairs, bouncy awnings, koi pond, pergola, archway bridge, bell tower,
 * sea overlook, lighting, sky dome, and exact collision data.
 */
export function buildWorld(scene, textures) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // Collision & gameplay structures
  // Each box collider: { minX, maxX, minY, maxY, minZ, maxZ, surface, isAwning, bounceVel, mesh }
  const colliders = [];
  const awnings = [];
  const waterZones = []; // { x, z, radius, surfaceY }
  const koiFish = [];
  const clouds = [];
  const festivalLanterns = [];
  const bellRig = { pivot: null, worldPos: new THREE.Vector3(0, 9.65, -17.8), swingVel: 0, swingAngle: 0 };

  const addBox = (w, h, d, x, y, z, mat, opts = {}) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = opts.receiveShadow !== false;
    if (opts.rotY) mesh.rotation.y = opts.rotY;
    worldGroup.add(mesh);

    if (opts.solid !== false && !opts.rotY) {
      colliders.push({
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minY: y - h * 0.5,
        maxY: y + h * 0.5,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
        surface: opts.surface || 'stone',
        isAwning: Boolean(opts.isAwning),
        bounceVel: opts.bounceVel || 0,
        mesh,
        baseY: y,
        bounceAnim: 0,
      });
    }
    return mesh;
  };

  // --- MATERIALS ---
  const cobbleMat = new THREE.MeshStandardMaterial({ map: textures.cobble, roughness: 0.88, metalness: 0.02 });
  const stuccoCream = new THREE.MeshStandardMaterial({ map: textures.stuccoCream, roughness: 0.86 });
  const stuccoOchre = new THREE.MeshStandardMaterial({ map: textures.stuccoOchre, roughness: 0.86 });
  const stuccoTerra = new THREE.MeshStandardMaterial({ map: textures.stuccoTerracotta, roughness: 0.86 });
  const stuccoBlush = new THREE.MeshStandardMaterial({ map: textures.stuccoBlush, roughness: 0.86 });
  const roofMat = new THREE.MeshStandardMaterial({ map: textures.roof, roughness: 0.78 });
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.wood, roughness: 0.82 });
  const woodLightMat = new THREE.MeshStandardMaterial({ map: textures.woodLight, roughness: 0.8 });
  const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xe6d7bc, roughness: 0.85 });
  const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0xbba88c, roughness: 0.9 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x2f6d96, roughness: 0.65 });
  const windowGlassMat = new THREE.MeshStandardMaterial({ color: 0x455a6e, roughness: 0.2, metalness: 0.25 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x363b42, roughness: 0.5, metalness: 0.55 });
  const awningRedMat = new THREE.MeshStandardMaterial({ map: textures.awningRed, roughness: 0.75 });
  const awningBlueMat = new THREE.MeshStandardMaterial({ map: textures.awningBlue, roughness: 0.75 });
  const awningGoldMat = new THREE.MeshStandardMaterial({ map: textures.awningGold, roughness: 0.72 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x457c47, roughness: 0.85 });
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0x2f6440, roughness: 0.88 });
  const bougMat = new THREE.MeshStandardMaterial({ color: 0xd94383, roughness: 0.72 });
  const terracottaPotMat = new THREE.MeshStandardMaterial({ color: 0xc9643b, roughness: 0.76 });

  // --- LIGHTING & SKY ---
  const hemiLight = new THREE.HemisphereLight(0xaad8ff, 0xe8b57e, 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.25);
  sunLight.position.set(22, 30, 16);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 85;
  const sBound = 28;
  sunLight.shadow.camera.left = -sBound;
  sunLight.shadow.camera.right = sBound;
  sunLight.shadow.camera.top = sBound;
  sunLight.shadow.camera.bottom = -sBound;
  sunLight.shadow.bias = -0.0006;
  scene.add(sunLight);

  const bounceLight = new THREE.DirectionalLight(0x7cb8e8, 0.45);
  bounceLight.position.set(-18, 12, -16);
  scene.add(bounceLight);

  scene.fog = new THREE.Fog(0xead9be, 46, 138);

  // Gradient Sky Dome
  const skyGeo = new THREE.SphereGeometry(145, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x4c93d6) },
      midColor: { value: new THREE.Color(0x9bd2e8) },
      horizonColor: { value: new THREE.Color(0xf8ddb5) },
      sunDir: { value: new THREE.Vector3(22, 30, 16).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.24, 0.85, h));
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += vec3(1.0, 0.92, 0.72) * pow(sunAmt, 24.0) * 0.55;
        col += vec3(1.0, 0.98, 0.9) * smoothstep(0.994, 0.9985, sunAmt) * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  // Fluffy low-poly drifting clouds
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.95 });
  const cloudSeeds = [
    [-42, 34, -48, 1.4], [18, 38, -56, 1.8], [58, 32, -28, 1.3],
    [-55, 36, 15, 1.5], [48, 35, 42, 1.6], [-10, 42, 58, 1.9],
  ];
  for (const [cx, cy, cz, cs] of cloudSeeds) {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(cs);
    const puffs = [[0, 0, 0, 3.6], [3.0, -0.4, 0.5, 2.8], [-3.1, -0.5, -0.4, 2.7], [1.2, 1.1, -0.3, 2.5]];
    for (const [px, py, pz, pr] of puffs) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(pr, 9, 7), cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(1.2, 0.65, 0.9);
      cg.add(m);
    }
    worldGroup.add(cg);
    clouds.push({ group: cg, speed: 0.45 + Math.random() * 0.35 });
  }

  // --- SPARKLING SEA & DISTANT COASTLINE (Below the terrace cliff) ---
  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x2f94b2,
    roughness: 0.24,
    metalness: 0.14,
  });
  const seaMesh = new THREE.Mesh(new THREE.PlaneGeometry(280, 280), seaMat);
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set(0, -6.5, 40);
  worldGroup.add(seaMesh);

  // Distant sunlit limestone islands & sailboats for depth
  const islandMat = new THREE.MeshStandardMaterial({ color: 0x8ea98c, roughness: 0.95 });
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0xcab08a, roughness: 0.92 });
  const islands = [
    [-46, -5.5, 68, 22, 10],
    [32, -5.5, 76, 28, 13],
    [68, -5.5, 44, 18, 9],
  ];
  for (const [ix, iy, iz, ir, ih] of islands) {
    const isle = new THREE.Mesh(new THREE.ConeGeometry(ir, ih, 9), islandMat);
    isle.position.set(ix, iy + ih * 0.35, iz);
    isle.scale.set(1.4, 0.8, 0.9);
    worldGroup.add(isle);
  }
  // Tiny sailboats on the bay
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.7 });
  for (const [bx, bz] of [[-12, 42], [22, 48], [6, 58]]) {
    const boat = new THREE.Group();
    boat.position.set(bx, -6.2, bz);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 2.4), woodMat);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.6, 3), sailMat);
    sail.position.set(0, 1.5, 0);
    boat.add(hull, sail);
    worldGroup.add(boat);
  }

  // --- MAIN COURTYARD TERRACE FLOOR & CLIFF FOUNDATION ---
  // Main stone plaza: x in [-20, 20], z in [-21, 17]
  addBox(40, 1.0, 38, 0, -0.5, -2, cobbleMat, { surface: 'stone', castShadow: false });
  // Limestone cliff base underneath terrace so sea overlook looks solid from above
  const cliffBase = new THREE.Mesh(new THREE.BoxGeometry(42, 7.5, 40), cliffMat);
  cliffBase.position.set(0, -4.5, -2);
  worldGroup.add(cliffBase);

  // Decorative terracotta plaza border inlays
  const tileRing = new THREE.Mesh(new THREE.RingGeometry(4.1, 4.75, 28), terracottaPotMat);
  tileRing.rotation.x = -Math.PI / 2;
  tileRing.position.set(0, 0.015, 0);
  tileRing.receiveShadow = true;
  worldGroup.add(tileRing);

  // --- CENTRAL KOI FOUNTAIN POND (x=0, z=0, radius 3.4) ---
  const pondX = 0;
  const pondZ = 0;
  const pondRadius = 3.25;
  const rimOuter = 3.75;

  // Octagonal low stone basin rim (solid colliders around perimeter so you can hop onto rim OR step in!)
  const rimMat = stoneTrimMat;
  const rimRing = new THREE.Mesh(new THREE.CylinderGeometry(rimOuter, rimOuter + 0.12, 0.42, 20, 1, true), rimMat);
  rimRing.position.set(pondX, 0.21, pondZ);
  rimRing.castShadow = true;
  rimRing.receiveShadow = true;
  worldGroup.add(rimRing);

  const rimTop = new THREE.Mesh(new THREE.TorusGeometry(3.48, 0.24, 8, 24), rimMat);
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.set(pondX, 0.36, pondZ);
  rimTop.castShadow = true;
  rimTop.receiveShadow = true;
  worldGroup.add(rimTop);

  // Turquoise shimmering pond water
  const pondWaterMat = new THREE.MeshStandardMaterial({
    map: textures.water,
    color: 0x62d4dc,
    roughness: 0.16,
    metalness: 0.12,
    transparent: true,
    opacity: 0.9,
  });
  const pondWater = new THREE.Mesh(new THREE.CircleGeometry(pondRadius, 24), pondWaterMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.set(pondX, 0.24, pondZ);
  pondWater.receiveShadow = true;
  worldGroup.add(pondWater);

  // Pond floor beneath water
  const pondFloor = new THREE.Mesh(
    new THREE.CircleGeometry(pondRadius, 20),
    new THREE.MeshStandardMaterial({ color: 0x2b7582, roughness: 0.9 })
  );
  pondFloor.rotation.x = -Math.PI / 2;
  pondFloor.position.set(pondX, 0.05, pondZ);
  worldGroup.add(pondFloor);

  // Central sculpted stone fountain pedestal (you can jump onto its top tier!)
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 1.35, 14), stoneTrimMat);
  pedestal.position.set(pondX, 0.68, pondZ);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  worldGroup.add(pedestal);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.55, 0.35, 14), stoneTrimMat);
  bowl.position.set(pondX, 1.35, pondZ);
  bowl.castShadow = true;
  worldGroup.add(bowl);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), stoneTrimMat);
  finial.position.set(pondX, 1.65, pondZ);
  worldGroup.add(finial);

  // Collidable pedestal core
  colliders.push({
    minX: -0.95, maxX: 0.95, minY: 0, maxY: 1.55, minZ: -0.95, maxZ: 0.95,
    surface: 'stone', isAwning: false, bounceVel: 0,
  });

  // Lily pads
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x4ca657, roughness: 0.72 });
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf7b2c4, roughness: 0.6 });
  for (const [lx, lz, lr, hasFlower] of [[-1.9, 1.2, 0.42, true], [2.1, -0.9, 0.48, false], [-1.3, -2.0, 0.38, true], [1.4, 1.9, 0.44, false]]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr, 0.04, 12, 1, false, 0, Math.PI * 1.82), lilyMat);
    pad.position.set(lx, 0.255, lz);
    pad.rotation.y = lx * 2;
    worldGroup.add(pad);
    if (hasFlower) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 6), lotusMat);
      fl.position.set(lx, 0.34, lz);
      fl.rotation.x = Math.PI;
      worldGroup.add(fl);
    }
  }

  // Swimming Koi Fish!
  const koiColors = [0xf2642a, 0xfbf4e6, 0xf6a92a, 0xe84d30];
  for (let i = 0; i < 4; i++) {
    const kg = new THREE.Group();
    const kMat = new THREE.MeshStandardMaterial({ color: koiColors[i], roughness: 0.35 });
    const kBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.24, 4, 8), kMat);
    kBody.rotation.x = Math.PI / 2;
    const kTail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 3), kMat);
    kTail.rotation.x = -Math.PI / 2;
    kTail.position.z = -0.2;
    kg.add(kBody, kTail);
    worldGroup.add(kg);
    koiFish.push({
      group: kg,
      tail: kTail,
      orbitR: 1.55 + (i % 2) * 0.75,
      angle: (i / 4) * Math.PI * 2,
      speed: 0.48 + i * 0.08,
    });
  }

  waterZones.push({ x: pondX, z: pondZ, radius: pondRadius - 0.15, surfaceY: 0.24 });

  // Helper for Mediterranean decorative windows with cobalt shutters
  const addWindow = (x, y, z, rotY = 0) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 0.14), stoneTrimMat);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.28, 0.16), windowGlassMat);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.34), stoneTrimMat);
    sill.position.set(0, -0.78, 0.1);
    const shL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.42, 0.08), shutterMat);
    shL.position.set(-0.78, 0, 0.09);
    shL.rotation.y = 0.25;
    const shR = shL.clone();
    shR.position.set(0.78, 0, 0.09);
    shR.rotation.y = -0.25;
    wg.add(frame, glass, sill, shL, shR);
    worldGroup.add(wg);
  };

  // Helper for bouncy striped awnings!
  const addBouncyAwning = (w, d, x, y, z, mat, bounceVel = 12.2) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const canvas = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), mat);
    canvas.castShadow = true;
    canvas.receiveShadow = true;
    group.add(canvas);

    // Scalloped front valance trim
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.08), mat);
    trim.position.set(0, -0.14, d * 0.48);
    group.add(trim);

    // Wrought-iron support brackets
    for (const side of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, d * 0.85), ironMat);
      bar.position.set(side * (w * 0.44), -0.18, 0);
      group.add(bar);
    }

    worldGroup.add(group);
    const col = {
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minY: y - 0.25,
      maxY: y + 0.18,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      surface: 'awning',
      isAwning: true,
      bounceVel,
      mesh: group,
      baseY: y,
      bounceAnim: 0,
    };
    colliders.push(col);
    awnings.push(col);
    return col;
  };

  // =====================================================================
  // WEST WING: CAFÉ SOLEIL & BAKERY (x = -19..-12.5, z = -10..11)
  // =====================================================================
  addBox(6.5, 5.2, 18.0, -15.75, 2.6, 0.5, stuccoCream, { surface: 'stone' });
  // Flat walkable Mediterranean roof terrace with terracotta border!
  addBox(7.2, 0.36, 18.8, -15.75, 5.38, 0.5, roofMat, { surface: 'roof' });
  // Decorative low terracotta gable parapet along outer west edge
  addBox(0.55, 0.85, 18.6, -19.05, 5.95, 0.5, stuccoOchre, { surface: 'stone' });

  // Bakery Balcony at y = 3.2 (east side of bakery facing courtyard)
  addBox(2.4, 0.28, 7.2, -11.3, 3.15, -2.5, stoneTrimMat, { surface: 'stone' });
  // Balcony iron railing posts (visual, open on awning side so cat hops easily!)
  for (let rz = -5.8; rz <= 0.8; rz += 1.1) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), ironMat);
    post.position.set(-10.18, 3.62, rz);
    worldGroup.add(post);
  }
  const railBarW = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 6.8), ironMat);
  railBarW.position.set(-10.18, 3.96, -2.5);
  worldGroup.add(railBarW);

  // Windows on Bakery facade
  addWindow(-12.45, 4.15, 5.5, Math.PI / 2);
  addWindow(-12.45, 4.15, -6.5, Math.PI / 2);
  addWindow(-12.45, 1.85, -3.0, Math.PI / 2);
  // Warm Café wooden doorway
  addBox(0.25, 2.5, 1.8, -12.48, 1.25, 4.5, woodMat, { solid: false });

  // BOUNCY RED AWNING #1 (outside Café Soleil -> launches right up to Bakery Balcony & Roof!)
  addBouncyAwning(3.4, 3.8, -10.8, 2.25, 4.5, awningRedMat, 12.6);

  // Stepping Café Crates & Baker's Bench near Awning #1 so even a regular jump reaches it effortlessly
  addBox(1.5, 0.9, 1.5, -10.4, 0.45, 7.6, woodMat, { surface: 'wood' });
  addBox(1.2, 1.35, 1.2, -11.4, 0.675, 6.9, woodLightMat, { surface: 'wood' });

  // Outdoor Café Soleil Tables (solid tops for knocking teacups off!)
  const addCafeTable = (x, z) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.92, 8), ironMat);
    leg.position.set(x, 0.46, z);
    leg.castShadow = true;
    worldGroup.add(leg);
    addBox(1.55, 0.12, 1.55, x, 0.96, z, woodLightMat, { surface: 'wood' });
    // Two cute bistro chairs beside the table (easy stepping stones!)
    for (const side of [-1, 1]) {
      addBox(0.62, 0.52, 0.62, x + side * 1.15, 0.26, z, woodMat, { surface: 'wood' });
    }
  };
  addCafeTable(-5.2, 6.8);
  addCafeTable(-8.2, 1.5);
  addCafeTable(-6.8, -4.8);

  // =====================================================================
  // EAST WING: POTTER'S WORKSHOP & CERAMIC STALLS (x = 12.5..19, z = -10..11)
  // =====================================================================
  addBox(6.5, 5.2, 18.0, 15.75, 2.6, 0.5, stuccoBlush, { surface: 'stone' });
  addBox(7.2, 0.36, 18.8, 15.75, 5.38, 0.5, roofMat, { surface: 'roof' });
  addBox(0.55, 0.85, 18.6, 19.05, 5.95, 0.5, stuccoTerra, { surface: 'stone' });

  // Windows on Potter's facade
  addWindow(12.45, 4.15, 5.0, -Math.PI / 2);
  addWindow(12.45, 4.15, -5.5, -Math.PI / 2);
  addWindow(12.45, 1.85, -5.5, -Math.PI / 2);

  // Stone exterior staircase rising along East wall (z = 11 -> 3, y = 0 -> 2.8)
  for (let s = 0; s < 7; s++) {
    const sh = (s + 1) * 0.4;
    addBox(2.2, sh, 1.15, 11.4, sh * 0.5, 10.6 - s * 1.05, stoneTrimMat, { surface: 'stone' });
  }
  // Mid-level Potter's Landing Terrace (y = 2.8)
  addBox(2.8, 0.3, 4.2, 11.2, 2.8, 1.8, stoneTrimMat, { surface: 'stone' });

  // BOUNCY BLUE AWNING #2 (beside Potter's landing -> launches up to Potter's Roof & Archway!)
  addBouncyAwning(3.4, 3.8, 10.8, 2.5, -2.5, awningBlueMat, 12.6);

  // Potter's Outdoor Display Tables & Shelves (packed with knockable pottery!)
  addBox(1.5, 1.0, 4.6, 8.8, 0.5, 3.0, woodMat, { surface: 'wood' });
  addBox(1.4, 1.0, 3.8, 8.6, 0.5, -4.5, woodMat, { surface: 'wood' });
  // Upper shelf on Potter's roof
  addBox(1.2, 0.9, 3.2, 13.4, 6.0, 3.5, woodLightMat, { surface: 'wood' });

  // --- BARNABY'S WHISKER SHOP STALL (x = 5.4, z = 7.8) ---
  addBox(3.4, 0.95, 1.6, 5.4, 0.475, 7.8, woodMat, { surface: 'wood' });
  // Four corner poles
  for (const sx of [-1.5, 1.5]) {
    for (const sz of [-0.65, 0.65]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), woodMat);
      pole.position.set(5.4 + sx, 1.45, 7.8 + sz);
      pole.castShadow = true;
      worldGroup.add(pole);
    }
  }
  // Barnaby's bouncy gold-striped canopy!
  addBouncyAwning(3.9, 2.3, 5.4, 2.75, 7.8, awningGoldMat, 11.4);
  // Plush velvet cushion on counter for Barnaby
  const cushion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.62, 0.16, 14),
    new THREE.MeshStandardMaterial({ color: 0xb83842, roughness: 0.85 })
  );
  cushion.position.set(5.4, 1.02, 7.8);
  worldGroup.add(cushion);

  // =====================================================================
  // NORTH ARCHWAY BRIDGE & SUNBEAM BELL TOWER (z = -12..-20)
  // =====================================================================
  // Stone Archway Bridge connecting Bakery Roof (x=-12.5) and Potter's Roof (x=12.5) at y=5.2!
  addBox(26.0, 0.45, 3.2, 0, 5.2, -11.5, stoneTrimMat, { surface: 'stone' });
  // Massive stone archway pillars framing the northern promenade
  addBox(3.2, 5.2, 3.4, -10.8, 2.6, -11.5, stuccoOchre, { surface: 'stone' });
  addBox(3.2, 5.2, 3.4, 10.8, 2.6, -11.5, stuccoOchre, { surface: 'stone' });
  addBox(2.4, 5.2, 3.0, -4.6, 2.6, -11.5, stuccoCream, { surface: 'stone' });
  addBox(2.4, 5.2, 3.0, 4.6, 2.6, -11.5, stuccoCream, { surface: 'stone' });
  // Low stone bridge parapets on back side (leaving front open for clean jumping)
  addBox(24.0, 0.65, 0.4, 0, 5.72, -13.0, stoneTrimMat, { surface: 'stone' });

  // North Perimeter Wall behind the courtyard
  addBox(40.0, 5.4, 1.4, 0, 2.7, -20.6, stuccoOchre, { surface: 'stone' });

  // --- THE GRAND SUNBEAM BELL TOWER (x = 0, z = -17.6) ---
  // Tower base & middle shaft
  addBox(5.4, 5.2, 5.2, 0, 2.6, -17.6, stuccoCream, { surface: 'stone' });
  // Mid walkway connecting Archway Bridge to Tower base ledge!
  addBox(3.6, 0.4, 4.4, 0, 5.2, -14.8, stoneTrimMat, { surface: 'stone' });

  // Tower upper belfry floor at y = 8.4 (also add a thin solid core behind clock face so camera never clips clock!)
  addBox(5.2, 3.2, 5.2, 0, 6.8, -17.6, stuccoCream, { surface: 'stone', solid: true });
  addBox(5.8, 0.45, 5.8, 0, 8.4, -17.6, stoneTrimMat, { surface: 'stone' });
  // Four corner belfry stone columns (open arches so you can see the golden bell!)
  for (const sx of [-2.2, 2.2]) {
    for (const sz of [-2.2, 2.2]) {
      addBox(0.85, 3.2, 0.85, sx, 6.8, -17.6 + sz, stuccoOchre, { surface: 'stone' });
      addBox(0.7, 2.8, 0.7, sx, 10.0, -17.6 + sz, stuccoCream, { surface: 'stone' });
    }
  }
  // Terracotta pyramid cupola roof atop Bell Tower
  const cupola = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.9, 4), roofMat);
  cupola.position.set(0, 12.85, -17.6);
  cupola.rotation.y = Math.PI / 4;
  cupola.castShadow = true;
  worldGroup.add(cupola);
  // Golden weathervane finial
  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 1.4, 8),
    new THREE.MeshStandardMaterial({ color: 0xf5c842, metalness: 0.75, roughness: 0.25 })
  );
  spire.position.set(0, 14.8, -17.6);
  worldGroup.add(spire);

  // Clock face on the south facade of the Bell Tower!
  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.15, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0xfff8e8, roughness: 0.6 })
  );
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 7.0, -14.95);
  worldGroup.add(clockFace);
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.1, 8, 24), ironMat);
  clockRim.position.set(0, 7.0, -14.92);
  worldGroup.add(clockRim);
  const handH = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.06), ironMat);
  handH.position.set(0.22, 7.18, -14.86);
  handH.rotation.z = -0.9;
  const handM = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.92, 0.06), ironMat);
  handM.position.set(-0.18, 7.32, -14.85);
  handM.rotation.z = 0.45;
  worldGroup.add(handH, handM);

  // THE GREAT BRASS BELL hanging inside the Belfry (y = 8.4..11.2)!
  const bellBeam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 0.28), woodMat);
  bellBeam.position.set(0, 11.05, -17.6);
  worldGroup.add(bellBeam);

  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 11.0, -17.6);
  worldGroup.add(bellPivot);

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xe6b43c,
    roughness: 0.28,
    metalness: 0.82,
    emissive: 0x5c3c08,
    emissiveIntensity: 0.15,
  });
  const bellCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.58, 0.72, 16), bronzeMat);
  bellCrown.position.y = -0.65;
  bellCrown.castShadow = true;
  const bellFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.96, 0.62, 16), bronzeMat);
  bellFlare.position.y = -1.28;
  bellFlare.castShadow = true;
  const bellClapper = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bronzeMat);
  bellClapper.position.y = -1.62;
  bellPivot.add(bellCrown, bellFlare, bellClapper);
  bellRig.pivot = bellPivot;
  bellRig.worldPos.set(0, 9.6, -17.6);

  // GOLDEN AWNING #3 on the Archway East Ledge -> bounces cleanly up to the Bell Tower Belfry!
  addBouncyAwning(3.4, 3.2, 4.4, 5.55, -15.4, awningGoldMat, 12.0);
  // Stepping stone balcony ledge on West side of tower too as alternate climb route
  addBox(2.2, 0.35, 2.2, -4.0, 6.75, -16.6, stoneTrimMat, { surface: 'stone' });

  // =====================================================================
  // SOUTH-WEST OLIVE PERGOLA & SOUTH-EAST SEA PARAPET OVERLOOK
  // =====================================================================
  // Garden Pergola (x = -11..-4, z = 11.5..15.5, top deck at y = 3.15)
  for (const px of [-10.5, -4.5]) {
    for (const pz of [11.8, 15.2]) {
      addBox(0.45, 3.1, 0.45, px, 1.55, pz, stoneTrimMat, { surface: 'stone' });
    }
  }
  // Walkable wooden pergola deck beams
  addBox(6.8, 0.28, 4.2, -7.5, 3.15, 13.5, woodMat, { surface: 'wood' });
  // Stepping wine crates & garden bench to hop onto the pergola
  addBox(2.4, 0.72, 0.9, -3.2, 0.36, 13.4, stoneTrimMat, { surface: 'stone' });
  addBox(1.5, 1.55, 1.5, -4.2, 0.775, 11.0, woodMat, { surface: 'wood' });

  // South-West garden stone wall
  addBox(14.0, 1.35, 0.8, -12.5, 0.675, 16.6, stuccoCream, { surface: 'stone' });

  // South-East Scenic Sea-Wall Parapet (low enough to jump onto & peek over the sparkling bay!)
  addBox(24.0, 0.88, 0.75, 7.5, 0.44, 16.6, stoneTrimMat, { surface: 'stone' });
  // Decorative stone pillars along the sea overlook
  for (const px of [-4.2, 2.0, 8.2, 14.4, 19.2]) {
    addBox(1.05, 1.35, 1.05, px, 0.675, 16.6, stoneTrimMat, { surface: 'stone' });
  }
  // East & West south perimeter walls
  addBox(0.9, 2.2, 6.8, -19.5, 1.1, 13.5, stuccoCream, { surface: 'stone' });
  addBox(0.9, 2.2, 6.8, 19.5, 1.1, 13.5, stuccoBlush, { surface: 'stone' });

  // =====================================================================
  // VEGETATION, BOUGAINVILLEA, CYPRESS TREES & FESTIVAL LANTERNS
  // =====================================================================
  // Cypress trees framing the outer walls
  const addCypress = (x, y, z, h = 6.5) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.4, 7), woodMat);
    trunk.position.set(x, y + 0.7, z);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.95, h, 8), cypressMat);
    crown.position.set(x, y + 1.2 + h * 0.45, z);
    crown.castShadow = true;
    worldGroup.add(trunk, crown);
  };
  addCypress(-17.8, 0, 14.5, 7.2);
  addCypress(17.8, 0, 14.2, 6.8);
  addCypress(-15.5, 0, -16.2, 7.8);
  addCypress(15.5, 0, -16.2, 7.4);
  addCypress(-8.5, 0, -18.2, 6.6);
  addCypress(8.5, 0, -18.2, 6.9);

  // Potted lemon/olive trees in courtyard corners
  const addPottedTree = (x, z) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.38, 0.75, 10), terracottaPotMat);
    pot.position.set(x, 0.375, z);
    pot.castShadow = true;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.2, 7), woodMat);
    tr.position.set(x, 1.25, z);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 1), foliageMat);
    bush.position.set(x, 2.15, z);
    bush.castShadow = true;
    worldGroup.add(pot, tr, bush);
    colliders.push({
      minX: x - 0.55, maxX: x + 0.55, minY: 0, maxY: 0.78, minZ: z - 0.55, maxZ: z + 0.55,
      surface: 'stone', isAwning: false, bounceVel: 0,
    });
  };
  addPottedTree(-11.2, -8.5);
  addPottedTree(11.2, -8.5);
  addPottedTree(-14.2, 13.8);
  addPottedTree(15.6, 13.8);

  // Instanced magenta bougainvillea clusters draping over pergola, archway, and balconies!
  const bougPositions = [
    // Archway drapes
    [-8.5, 5.4, -10.0], [-7.6, 4.9, -9.9], [-6.8, 5.5, -10.0],
    [6.6, 5.4, -10.0], [7.5, 4.8, -9.9], [8.3, 5.5, -10.0],
    [-1.4, 5.5, -10.0], [1.4, 5.4, -10.0],
    // Pergola vines
    [-10.4, 3.4, 11.7], [-9.4, 3.5, 11.6], [-8.2, 3.4, 11.7], [-6.4, 3.5, 11.6],
    [-5.0, 3.4, 11.8], [-10.5, 3.4, 15.1], [-8.6, 3.5, 15.2], [-6.0, 3.4, 15.1],
    [-10.5, 2.5, 11.8], [-4.5, 2.4, 15.1],
    // Bakery balcony
    [-10.2, 3.5, -5.6], [-10.2, 3.8, -4.8], [-10.2, 3.5, 0.6],
    // Potter's wall
    [12.3, 4.7, 2.2], [12.3, 4.3, 2.8], [12.3, 4.8, -2.5],
  ];
  const bougLeafGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const bougMesh = new THREE.InstancedMesh(bougLeafGeo, bougMat, bougPositions.length);
  const foliageAccentMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.46, 0), foliageMat, bougPositions.length);
  const dummy = new THREE.Object3D();
  bougPositions.forEach(([bx, by, bz], idx) => {
    dummy.position.set(bx, by, bz);
    dummy.scale.set(1.1, 0.8, 1.1);
    dummy.rotation.set(idx * 0.7, idx * 1.1, 0);
    dummy.updateMatrix();
    bougMesh.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(bx + 0.18, by - 0.16, bz - 0.12);
    dummy.scale.set(1.0, 0.75, 1.0);
    dummy.updateMatrix();
    foliageAccentMesh.setMatrixAt(idx, dummy.matrix);
  });
  bougMesh.castShadow = false;
  worldGroup.add(bougMesh, foliageAccentMesh);

  // Overhead festival string lights across the plaza (glow warmly at Sunset Festival!)
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x3b3532 });
  const addLanternString = (pA, pB, count = 7) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const p = new THREE.Vector3().lerpVectors(pA, pB, t);
      p.y -= Math.sin(t * Math.PI) * 1.35;
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.02, 4, false), wireMat);
    worldGroup.add(tube);

    const lanternPalette = [0xffcf56, 0xff8a5b, 0xfff0b3, 0xff6b8b];
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const pos = curve.getPoint(t);
      const lMat = new THREE.MeshStandardMaterial({
        color: lanternPalette[i % lanternPalette.length],
        emissive: lanternPalette[i % lanternPalette.length],
        emissiveIntensity: 0.35,
        roughness: 0.4,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lMat);
      bulb.position.set(pos.x, pos.y - 0.18, pos.z);
      worldGroup.add(bulb);
      festivalLanterns.push(lMat);
    }
  };
  addLanternString(new THREE.Vector3(-12.4, 5.1, 4.5), new THREE.Vector3(12.4, 5.1, 4.5), 9);
  addLanternString(new THREE.Vector3(-12.4, 5.1, -3.5), new THREE.Vector3(12.4, 5.1, -3.5), 9);
  addLanternString(new THREE.Vector3(-12.4, 5.1, -9.5), new THREE.Vector3(0, 6.2, -14.8), 6);
  addLanternString(new THREE.Vector3(12.4, 5.1, -9.5), new THREE.Vector3(0, 6.2, -14.8), 6);

  // Warm festival point light (intensifies during Golden Sunset Festival)
  const festivalLight = new THREE.PointLight(0xffb454, 0.0, 32, 1.5);
  festivalLight.position.set(0, 6.5, 0);
  scene.add(festivalLight);

  // Safe respawn anchors (for "9 Lives!" sea-cliff rescue)
  const safePoints = [
    new THREE.Vector3(0, 0.1, 9.5),
    new THREE.Vector3(5.5, 0.1, 14.0),
    new THREE.Vector3(-5.5, 0.1, 10.5),
    new THREE.Vector3(0, 5.5, -11.5),
  ];

  // Festival sunset blend state (0 = bright golden afternoon, 1 = glowing sunset festival)
  let festivalBlend = 0;

  function update(dt, isFestival = false) {
    // Scroll water caustics gently
    textures.water.offset.x += dt * 0.035;
    textures.water.offset.y += dt * 0.022;

    // Swim koi fish in graceful circles
    for (const k of koiFish) {
      k.angle += dt * k.speed;
      const x = Math.cos(k.angle) * k.orbitR;
      const z = Math.sin(k.angle) * k.orbitR;
      k.group.position.set(x, 0.18, z);
      k.group.rotation.y = -k.angle;
      k.tail.rotation.y = Math.sin(k.angle * 12) * 0.45;
    }

    // Drift clouds gently across sky
    for (const c of clouds) {
      c.group.position.x += dt * c.speed;
      if (c.group.position.x > 85) c.group.position.x = -85;
    }

    // Spring-animate bounced awnings
    for (const a of awnings) {
      if (a.bounceAnim > 0) {
        a.bounceAnim = Math.max(0, a.bounceAnim - dt * 4.2);
        const s = Math.sin(a.bounceAnim * Math.PI * 3) * a.bounceAnim * 0.18;
        a.mesh.position.y = a.baseY - s;
        a.mesh.scale.set(1 + s * 0.35, 1 - s * 0.6, 1 + s * 0.35);
      } else {
        a.mesh.position.y = a.baseY;
        a.mesh.scale.set(1, 1, 1);
      }
    }

    // Swing the Great Brass Bell with damped pendulum physics
    if (bellRig.pivot) {
      const accel = -14.0 * bellRig.swingAngle - 1.3 * bellRig.swingVel;
      bellRig.swingVel += accel * dt;
      bellRig.swingAngle += bellRig.swingVel * dt;
      bellRig.pivot.rotation.x = bellRig.swingAngle;
    }

    // Sunset Festival atmospheric glow transition!
    const targetFest = isFestival ? 1 : 0;
    if (Math.abs(targetFest - festivalBlend) > 0.001) {
      festivalBlend += (targetFest - festivalBlend) * Math.min(1, dt * 1.4);
      skyMat.uniforms.topColor.value.setHex(0x4c93d6).lerp(new THREE.Color(0x3a2f6e), festivalBlend);
      skyMat.uniforms.midColor.value.setHex(0x9bd2e8).lerp(new THREE.Color(0xe67e66), festivalBlend);
      skyMat.uniforms.horizonColor.value.setHex(0xf8ddb5).lerp(new THREE.Color(0xffb562), festivalBlend);
      sunLight.color.setHex(0xfff1d6).lerp(new THREE.Color(0xffa458), festivalBlend);
      scene.fog.color.setHex(0xead9be).lerp(new THREE.Color(0xe89b72), festivalBlend);
      festivalLight.intensity = festivalBlend * 3.8;
      for (const lm of festivalLanterns) {
        lm.emissiveIntensity = 0.35 + festivalBlend * 1.9;
      }
    }
  }

  return {
    worldGroup,
    colliders,
    awnings,
    waterZones,
    safePoints,
    bellRig,
    sunLight,
    update,
  };
}
