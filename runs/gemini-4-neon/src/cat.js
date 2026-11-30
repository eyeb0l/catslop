import * as THREE from 'three';
import { COAT_PALETTES, createCatFurTexture } from './textures.js';

export const HAT_CATALOG = {
  none: { name: 'No Hat', price: 0, desc: 'Pure au naturel feline elegance.' },
  sunhat: { name: 'Riviera Sunhat', price: 20, desc: 'Woven straw brim with a coral ribbon.' },
  fishbeanie: { name: 'Sardine Beanie', price: 35, desc: 'A knit cap shaped like a prized fish.' },
  crown: { name: 'Sunbeam Crown', price: 45, desc: 'Golden regalia for the Courtyard Monarch.' },
  wizard: { name: 'Catnip Wizard Hat', price: 55, desc: 'Starry cobalt point for arcane zoomies.' },
};

const coatTextureCache = new Map();

function getCoatTexture(coatId) {
  if (!coatTextureCache.has(coatId)) {
    coatTextureCache.set(coatId, createCatFurTexture(coatId));
  }
  return coatTextureCache.get(coatId);
}

function makeCapsule(r, len, mat, radial = 10) {
  const g = new THREE.CapsuleGeometry(r, len, 5, radial);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export class CatRig {
  constructor(options = {}) {
    this.coatId = options.coatId || 'ginger';
    this.hatId = options.hatId || 'none';
    this.scale = options.scale || 1.0;
    this.chubby = options.chubby || 1.0;

    this.root = new THREE.Group();
    this.root.scale.setScalar(this.scale);

    // Materials (mutated cleanly when coat changes)
    this.furMat = new THREE.MeshStandardMaterial({
      map: getCoatTexture(this.coatId),
      roughness: 0.78,
      metalness: 0.02,
    });
    this.bellyMat = new THREE.MeshStandardMaterial({
      color: 0xfae5c3,
      roughness: 0.85,
      metalness: 0.0,
    });
    this.pointMat = new THREE.MeshStandardMaterial({
      color: 0xe48332,
      roughness: 0.8,
      metalness: 0.02,
    });
    this.earInnerMat = new THREE.MeshStandardMaterial({
      color: 0xf2a2a8,
      roughness: 0.72,
    });
    this.noseMat = new THREE.MeshStandardMaterial({
      color: 0xe67c8a,
      roughness: 0.45,
    });
    this.eyeMat = new THREE.MeshStandardMaterial({
      color: 0x68b84c,
      roughness: 0.18,
      metalness: 0.08,
      emissive: 0x223818,
      emissiveIntensity: 0.25,
    });
    this.pupilMat = new THREE.MeshStandardMaterial({
      color: 0x111217,
      roughness: 0.12,
    });
    this.collarMat = new THREE.MeshStandardMaterial({
      color: 0x2c8299,
      roughness: 0.55,
    });
    this.bellMat = new THREE.MeshStandardMaterial({
      color: 0xf6c744,
      roughness: 0.24,
      metalness: 0.78,
    });
    this.whiskerMat = new THREE.MeshBasicMaterial({ color: 0xfef8ef });
    this.pawPadMat = new THREE.MeshStandardMaterial({ color: 0xd98a92, roughness: 0.65 });

    this._buildBody();
    this.setCoat(this.coatId);
    this.setHat(this.hatId);

    // Procedural animation internal state
    this.phase = Math.random() * Math.PI * 2;
    this.time = Math.random() * 10;
    this.blinkTimer = 2.0 + Math.random() * 2.5;
    this.blinkAmount = 0;
    this.earTwitchTimer = 1.8 + Math.random() * 2.8;
    this.earTwitchSide = 1;
    this.earTwitchProgress = 0;
    this.sitBlend = 0;
    this.groomBlend = 0;
    this.napBlend = 0;
    this.crouchBlend = 0;
    this.swatTimer = 0;
    this.swatSide = 1;
    this.meowTimer = 0;
    this.wetShakeTimer = 0;
    this.landSquash = 0;
    this.turnLean = 0;
    this.bellSwingX = 0;
    this.bellSwingZ = 0;
    this.tailWavePhase = Math.random() * Math.PI * 2;
    this.headYaw = 0;
    this.headPitch = 0;
    this.idleLookTimer = 1.5;
    this.idleLookTargetYaw = 0;
    this.idleLookTargetPitch = 0;
    this.lastStepSign = 1;
  }

  _buildBody() {
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.y = 0.45;
    this.root.add(this.bodyPivot);

    // Pelvis / Rear haunches
    this.pelvisGroup = new THREE.Group();
    this.pelvisGroup.position.set(0, 0, -0.22);
    this.bodyPivot.add(this.pelvisGroup);

    const rumpGeo = new THREE.SphereGeometry(0.185 * this.chubby, 14, 12);
    rumpGeo.scale(0.95, 0.96, 1.18);
    const rumpMesh = new THREE.Mesh(rumpGeo, this.furMat);
    rumpMesh.castShadow = true;
    rumpMesh.receiveShadow = true;
    this.pelvisGroup.add(rumpMesh);

    // Flexible mid-spine + torso
    this.spineGroup = new THREE.Group();
    this.spineGroup.position.set(0, 0.01, 0.14);
    this.pelvisGroup.add(this.spineGroup);

    const torsoGeo = new THREE.CapsuleGeometry(0.168 * this.chubby, 0.34, 6, 14);
    torsoGeo.rotateX(Math.PI / 2);
    torsoGeo.scale(0.94, 1.0, 1.0);
    const torsoMesh = new THREE.Mesh(torsoGeo, this.furMat);
    torsoMesh.position.set(0, 0.0, 0.1);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.spineGroup.add(torsoMesh);

    // Soft belly underside
    const bellyGeo = new THREE.SphereGeometry(0.155 * this.chubby, 12, 10);
    bellyGeo.scale(0.84, 0.72, 1.75);
    const bellyMesh = new THREE.Mesh(bellyGeo, this.bellyMat);
    bellyMesh.position.set(0, -0.055, 0.1);
    this.spineGroup.add(bellyMesh);

    // Chest & shoulders
    this.chestGroup = new THREE.Group();
    this.chestGroup.position.set(0, 0.02, 0.27);
    this.spineGroup.add(this.chestGroup);

    const chestGeo = new THREE.SphereGeometry(0.178 * this.chubby, 14, 12);
    chestGeo.scale(0.92, 1.02, 1.06);
    const chestMesh = new THREE.Mesh(chestGeo, this.furMat);
    chestMesh.castShadow = true;
    chestMesh.receiveShadow = true;
    this.chestGroup.add(chestMesh);

    // Fluffy chest bib
    const bibGeo = new THREE.SphereGeometry(0.125 * this.chubby, 12, 10);
    bibGeo.scale(0.85, 1.08, 0.78);
    const bibMesh = new THREE.Mesh(bibGeo, this.bellyMat);
    bibMesh.position.set(0, -0.04, 0.105);
    this.chestGroup.add(bibMesh);

    // Collar + brass bell
    this.collarGroup = new THREE.Group();
    this.collarGroup.position.set(0, 0.08, 0.1);
    this.collarGroup.rotation.x = 0.52;
    this.chestGroup.add(this.collarGroup);

    const collarTorus = new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.021, 8, 20),
      this.collarMat
    );
    collarTorus.rotation.x = Math.PI / 2;
    this.collarGroup.add(collarTorus);

    this.bellPivot = new THREE.Group();
    this.bellPivot.position.set(0, -0.02, 0.128);
    this.collarGroup.add(this.bellPivot);
    const bellMesh = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), this.bellMat);
    bellMesh.position.y = -0.034;
    bellMesh.castShadow = true;
    this.bellPivot.add(bellMesh);

    // Neck & Sculpted Feline Head
    this.neckGroup = new THREE.Group();
    this.neckGroup.position.set(0, 0.11, 0.09);
    this.chestGroup.add(this.neckGroup);

    const neckMesh = makeCapsule(0.092, 0.09, this.furMat, 10);
    neckMesh.position.set(0, 0.05, 0.03);
    neckMesh.rotation.x = 0.35;
    this.neckGroup.add(neckMesh);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.145, 0.075);
    this.neckGroup.add(this.headGroup);

    // Cranium (slightly wider across cheeks for unmistakable feline silhouette)
    const craniumGeo = new THREE.SphereGeometry(0.155, 16, 14);
    craniumGeo.scale(1.08, 0.94, 0.98);
    const cranium = new THREE.Mesh(craniumGeo, this.furMat);
    cranium.castShadow = true;
    cranium.receiveShadow = true;
    this.headGroup.add(cranium);

    // Cheek tufts (left & right)
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.11, 7), this.furMat);
      cheek.position.set(side * 0.142, -0.025, 0.015);
      cheek.rotation.z = -side * 1.32;
      cheek.rotation.y = side * 0.2;
      this.headGroup.add(cheek);
    }

    // Muzzle / whisker pads
    const muzzleLeft = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), this.bellyMat);
    muzzleLeft.scale.set(1.05, 0.84, 1.0);
    muzzleLeft.position.set(-0.038, -0.035, 0.132);
    this.headGroup.add(muzzleLeft);

    const muzzleRight = muzzleLeft.clone();
    muzzleRight.position.x = 0.038;
    this.headGroup.add(muzzleRight);

    // Cute pink triangular nose
    const noseGeo = new THREE.ConeGeometry(0.028, 0.026, 3);
    noseGeo.rotateX(Math.PI * 0.5);
    noseGeo.rotateZ(Math.PI);
    const nose = new THREE.Mesh(noseGeo, this.noseMat);
    nose.position.set(0, -0.012, 0.168);
    this.headGroup.add(nose);

    // Articulated lower jaw (opens on meow!)
    this.jawGroup = new THREE.Group();
    this.jawGroup.position.set(0, -0.056, 0.105);
    this.headGroup.add(this.jawGroup);
    const chinMesh = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), this.bellyMat);
    chinMesh.scale.set(1.05, 0.65, 1.1);
    chinMesh.position.set(0, -0.008, 0.028);
    this.jawGroup.add(chinMesh);
    const mouthInner = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xc95a6c })
    );
    mouthInner.scale.set(1.0, 0.45, 0.9);
    mouthInner.position.set(0, 0.004, 0.024);
    this.jawGroup.add(mouthInner);

    // Expressive almond eyes with slit pupils, specular shine, and eyelids
    this.eyes = [];
    this.pupils = [];
    this.eyelids = [];
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.072, 0.028, 0.126);
      eyeGroup.rotation.y = side * 0.24;
      eyeGroup.rotation.z = -side * 0.12;
      this.headGroup.add(eyeGroup);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.037, 12, 10), this.eyeMat);
      iris.scale.set(1.12, 0.98, 0.65);
      eyeGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), this.pupilMat);
      pupil.scale.set(0.42, 1.12, 0.55);
      pupil.position.set(0, 0, 0.017);
      eyeGroup.add(pupil);

      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), shineMat);
      shine.position.set(side * 0.011, 0.012, 0.026);
      eyeGroup.add(shine);

      // Blink eyelid dome
      const lidGeo = new THREE.SphereGeometry(0.041, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
      const lid = new THREE.Mesh(lidGeo, this.furMat);
      lid.scale.set(1.14, 1.0, 0.72);
      lid.rotation.x = -Math.PI * 0.42; // open by default
      eyeGroup.add(lid);

      this.eyes.push(eyeGroup);
      this.pupils.push(pupil);
      this.eyelids.push(lid);
    }

    // Articulated triangular feline ears with pink inner pinnae
    this.ears = [];
    for (const side of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.095, 0.11, 0.01);
      earPivot.rotation.z = -side * 0.28;
      earPivot.rotation.y = side * 0.25;
      earPivot.rotation.x = 0.08;
      this.headGroup.add(earPivot);

      const outerEarGeo = new THREE.ConeGeometry(0.068, 0.155, 4);
      outerEarGeo.rotateY(Math.PI * 0.25);
      outerEarGeo.scale(1.0, 1.0, 0.58);
      const outerEar = new THREE.Mesh(outerEarGeo, this.pointMat);
      outerEar.position.y = 0.065;
      outerEar.castShadow = true;
      earPivot.add(outerEar);

      const innerEarGeo = new THREE.ConeGeometry(0.044, 0.115, 4);
      innerEarGeo.rotateY(Math.PI * 0.25);
      innerEarGeo.scale(1.0, 1.0, 0.42);
      const innerEar = new THREE.Mesh(innerEarGeo, this.earInnerMat);
      innerEar.position.set(0, 0.056, 0.018);
      earPivot.add(innerEar);

      this.ears.push(earPivot);
    }

    // Whiskers (3 per side)
    const whiskerGeo = new THREE.CylinderGeometry(0.0022, 0.001, 0.16, 4);
    whiskerGeo.rotateZ(Math.PI / 2);
    for (const side of [-1, 1]) {
      for (let w = 0; w < 3; w++) {
        const wh = new THREE.Mesh(whiskerGeo, this.whiskerMat);
        wh.position.set(side * 0.11, -0.025 - w * 0.014, 0.135 - w * 0.006);
        wh.rotation.z = -side * (0.14 - w * 0.15);
        wh.rotation.y = -side * 0.22;
        this.headGroup.add(wh);
      }
    }

    // Hat mount between the ears
    this.hatMount = new THREE.Group();
    this.hatMount.position.set(0, 0.145, 0.01);
    this.headGroup.add(this.hatMount);

    // 4 Articulated multi-segment legs (upper, lower, paw)
    this.legs = {
      fl: this._buildLeg(-0.105, -0.075, 0.04, true),
      fr: this._buildLeg(0.105, -0.075, 0.04, true),
      rl: this._buildLeg(-0.11, -0.06, -0.02, false),
      rr: this._buildLeg(0.11, -0.06, -0.02, false),
    };
    this.chestGroup.add(this.legs.fl.hip);
    this.chestGroup.add(this.legs.fr.hip);
    this.pelvisGroup.add(this.legs.rl.hip);
    this.pelvisGroup.add(this.legs.rr.hip);

    // 7-segment articulated spline-like tail
    this.tailJoints = [];
    let parent = this.pelvisGroup;
    const segCount = 7;
    for (let i = 0; i < segCount; i++) {
      const joint = new THREE.Group();
      if (i === 0) {
        joint.position.set(0, 0.085, -0.17);
      } else {
        joint.position.set(0, 0, -0.112);
      }
      parent.add(joint);

      const t = i / (segCount - 1);
      const r = 0.048 * (1 - t * 0.42);
      const segMat = i >= segCount - 2 ? this.pointMat : this.furMat;
      const segMesh = makeCapsule(r, 0.09, segMat, 8);
      segMesh.rotation.x = Math.PI / 2;
      segMesh.position.set(0, 0, -0.056);
      joint.add(segMesh);

      this.tailJoints.push(joint);
      parent = joint;
    }
  }

  _buildLeg(x, y, z, isFront) {
    const hip = new THREE.Group();
    hip.position.set(x, y, z);

    const upperLen = isFront ? 0.165 : 0.175;
    const upperR = isFront ? 0.052 : 0.064;
    const upper = makeCapsule(upperR, upperLen * 0.65, this.furMat, 9);
    upper.position.y = -upperLen * 0.5;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.set(0, -upperLen, 0);
    hip.add(knee);

    const lowerLen = isFront ? 0.165 : 0.175;
    const lower = makeCapsule(0.038, lowerLen * 0.72, this.pointMat, 8);
    lower.position.y = -lowerLen * 0.5;
    knee.add(lower);

    const pawGroup = new THREE.Group();
    pawGroup.position.set(0, -lowerLen, 0.025);
    knee.add(pawGroup);

    const pawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), this.pawMat || this.bellyMat);
    pawMesh.scale.set(0.95, 0.65, 1.25);
    pawMesh.castShadow = true;
    pawGroup.add(pawMesh);

    return { hip, knee, pawGroup, pawMesh, upper, lower };
  }

  setCoat(coatId) {
    const pal = COAT_PALETTES[coatId] || COAT_PALETTES.ginger;
    this.coatId = coatId;
    this.furMat.map = getCoatTexture(coatId);
    this.furMat.color.setHex(0xffffff);
    this.furMat.needsUpdate = true;

    this.bellyMat.color.set(pal.belly);
    this.earInnerMat.color.set(pal.earInner);
    this.noseMat.color.set(pal.nose);
    this.eyeMat.color.set(pal.eye);
    this.eyeMat.emissive.set(pal.eye);
    this.eyeMat.emissiveIntensity = coatId === 'void' ? 0.45 : 0.18;
    this.collarMat.color.set(pal.collar);

    // Point coloring (ears, tail tip, lower legs)
    if (coatId === 'siamese') {
      this.pointMat.color.set(pal.stripe);
      this.pointMat.map = null;
    } else if (coatId === 'tuxedo') {
      this.pointMat.color.set(pal.base);
      this.pointMat.map = null;
    } else {
      // Avoid multiplying texture by base color (which darkened shins/tail tip)
      this.pointMat.color.setHex(0xffffff);
      this.pointMat.map = this.furMat.map;
    }
    this.pointMat.needsUpdate = true;

    // Paws: white mittens for tuxedo/calico/ginger, chocolate for siamese, obsidian for void
    const pawCol =
      coatId === 'tuxedo' || coatId === 'calico' ? '#fbf6ec' :
      coatId === 'siamese' ? pal.stripe :
      coatId === 'void' ? '#1c1d27' : '#fbe8ca';
    for (const k of Object.keys(this.legs)) {
      this.legs[k].pawMesh.material = new THREE.MeshStandardMaterial({
        color: pawCol,
        roughness: 0.82,
      });
    }
  }

  setHat(hatId) {
    this.hatId = hatId || 'none';
    while (this.hatMount.children.length > 0) {
      this.hatMount.remove(this.hatMount.children[0]);
    }
    if (this.hatId === 'none') return;

    if (this.hatId === 'sunhat') {
      const strawMat = new THREE.MeshStandardMaterial({ color: 0xe9c97a, roughness: 0.88 });
      const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xd94e3b, roughness: 0.55 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.018, 18), strawMat);
      brim.position.y = 0.01;
      brim.castShadow = true;
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.12, 0.085, 16), strawMat);
      dome.position.y = 0.055;
      dome.castShadow = true;
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.118, 0.024, 16), ribbonMat);
      ribbon.position.y = 0.032;
      this.hatMount.add(brim, dome, ribbon);
    } else if (this.hatId === 'crown') {
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf7c948,
        roughness: 0.25,
        metalness: 0.72,
        emissive: 0x5c3c00,
        emissiveIntensity: 0.2,
      });
      const gemMat = new THREE.MeshStandardMaterial({ color: 0xd93848, roughness: 0.2 });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.082, 0.075, 12), goldMat);
      band.position.y = 0.04;
      band.castShadow = true;
      this.hatMount.add(band);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.068, 4), goldMat);
        spike.position.set(Math.cos(a) * 0.082, 0.096, Math.sin(a) * 0.082);
        this.hatMount.add(spike);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022), gemMat);
      gem.position.set(0, 0.045, 0.092);
      this.hatMount.add(gem);
    } else if (this.hatId === 'wizard') {
      const wizMat = new THREE.MeshStandardMaterial({ color: 0x2c4b9e, roughness: 0.68 });
      const starMat = new THREE.MeshStandardMaterial({ color: 0xfbe26b, emissive: 0x997010, emissiveIntensity: 0.4 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.018, 16), wizMat);
      brim.position.y = 0.01;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.3, 14), wizMat);
      cone.position.set(0, 0.155, -0.02);
      cone.rotation.x = -0.18;
      cone.castShadow = true;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.028), starMat);
      star.position.set(0, 0.12, 0.072);
      this.hatMount.add(brim, cone, star);
    } else if (this.hatId === 'fishbeanie') {
      const knitMat = new THREE.MeshStandardMaterial({ color: 0x4ca3b8, roughness: 0.92 });
      const finMat = new THREE.MeshStandardMaterial({ color: 0xf2a74b, roughness: 0.85 });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), knitMat);
      cap.scale.set(1.0, 0.92, 1.25);
      cap.position.y = -0.015;
      const tailFin = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.11, 3), finMat);
      tailFin.rotation.x = -Math.PI * 0.45;
      tailFin.position.set(0, 0.065, -0.12);
      const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 3), finMat);
      dorsal.position.set(0, 0.11, 0);
      this.hatMount.add(cap, tailFin, dorsal);
    }
  }

  triggerSwat() {
    this.swatTimer = 0.3;
    this.swatSide *= -1;
  }

  triggerMeow() {
    this.meowTimer = 0.42;
  }

  triggerLand(strength = 0.7) {
    this.landSquash = Math.min(1, Math.max(this.landSquash, strength));
  }

  triggerWetShake() {
    this.wetShakeTimer = 0.72;
  }

  /**
   * Update procedural animation every frame.
   * state = {
   *   speed, maxSpeed, vy, grounded, crouching, sprinting,
   *   turnRate, idleTime, inSunbeam, lookTargetWorld,
   *   onStep: fn(speed01), forceSit, forceNap
   * }
   */
  update(dt, state = {}) {
    this.time += dt;
    const speed = state.speed || 0;
    const vy = state.vy || 0;
    const grounded = state.grounded !== false;
    const crouching = Boolean(state.crouching);
    const sprinting = Boolean(state.sprinting);
    const turnRate = state.turnRate || 0;
    const idleTime = state.idleTime || 0;
    const inSunbeam = Boolean(state.inSunbeam);

    // Decay one-shot triggers
    if (this.swatTimer > 0) this.swatTimer = Math.max(0, this.swatTimer - dt);
    if (this.meowTimer > 0) this.meowTimer = Math.max(0, this.meowTimer - dt);
    if (this.wetShakeTimer > 0) this.wetShakeTimer = Math.max(0, this.wetShakeTimer - dt);
    if (this.landSquash > 0) this.landSquash = Math.max(0, this.landSquash - dt * 4.5);

    // Idle state blends: Stand -> Sit (3.2s) -> Groom (6.8s) -> Nap (10.8s)
    // In a warm sunbeam, sit & nap happen much sooner!
    const sitThreshold = inSunbeam ? 0.6 : 3.2;
    const groomThreshold = inSunbeam ? 999 : 6.8;
    const napThreshold = inSunbeam ? 2.6 : 10.8;

    const moving = speed > 0.25 || !grounded || crouching || this.swatTimer > 0 || this.wetShakeTimer > 0;
    const wantSit = Boolean(state.forceSit) || (!moving && idleTime >= sitThreshold && idleTime < napThreshold);
    const wantGroom = !state.forceSit && !state.forceNap && !moving && idleTime >= groomThreshold && idleTime < napThreshold;
    const wantNap = Boolean(state.forceNap) || (!moving && idleTime >= napThreshold);

    const blendRate = dt * 4.2;
    this.sitBlend += ((wantSit ? 1 : 0) - this.sitBlend) * Math.min(1, blendRate);
    this.groomBlend += ((wantGroom ? 1 : 0) - this.groomBlend) * Math.min(1, blendRate * 1.1);
    this.napBlend += ((wantNap ? 1 : 0) - this.napBlend) * Math.min(1, blendRate * 0.75);
    this.crouchBlend += ((crouching && grounded ? 1 : 0) - this.crouchBlend) * Math.min(1, dt * 9);
    this.turnLean += (Math.max(-1, Math.min(1, turnRate * 0.26)) - this.turnLean) * Math.min(1, dt * 8);

    // Blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.4 + Math.random() * 3.4;
    }
    const blinking = this.blinkTimer < 0.14;
    const targetBlink = this.napBlend > 0.5 ? 0.92 : blinking ? 1.0 : 0.0;
    this.blinkAmount += (targetBlink - this.blinkAmount) * Math.min(1, dt * 22);
    for (const lid of this.eyelids) {
      lid.rotation.x = -Math.PI * 0.42 + this.blinkAmount * Math.PI * 0.46;
    }

    // Pupil dilation (wide round cute pupils when stalking, pouncing, meowing, or excited!)
    const excited = crouching || !grounded || this.meowTimer > 0 || this.swatTimer > 0 || speed > 7.5;
    const targetPupilX = excited ? 0.95 : 0.42;
    for (const p of this.pupils) {
      p.scale.x += (targetPupilX - p.scale.x) * Math.min(1, dt * 8);
    }

    // Random ear twitches
    this.earTwitchTimer -= dt;
    if (this.earTwitchTimer <= 0) {
      this.earTwitchTimer = 2.2 + Math.random() * 4.0;
      this.earTwitchSide = Math.random() > 0.5 ? 1 : 0;
      this.earTwitchProgress = 1.0;
    }
    if (this.earTwitchProgress > 0) {
      this.earTwitchProgress = Math.max(0, this.earTwitchProgress - dt * 6.5);
    }

    // Gait phase advance
    const gallopWeight = grounded ? Math.max(0, Math.min(1, (speed - 5.6) / 2.8)) : 0;
    const moveWeight = grounded ? Math.min(1, speed / 1.4) : 0;
    const freq = crouching ? 6.5 : 6.2 + speed * 1.15;
    if (grounded && speed > 0.15) {
      this.phase += dt * freq;
      const stepSign = Math.sin(this.phase) >= 0 ? 1 : -1;
      if (stepSign !== this.lastStepSign) {
        this.lastStepSign = stepSign;
        if (state.onStep) state.onStep(Math.min(1, speed / 9.5));
      }
    }

    // Subtle ribcage breathing
    const breath = Math.sin(this.time * (this.napBlend > 0.5 ? 2.1 : 3.2)) * 0.018;

    // --- BODY PIVOT & SPINE ---
    const squatY = this.landSquash * 0.11;
    const crouchY = this.crouchBlend * 0.14;
    const sitY = this.sitBlend * 0.06;
    const napY = this.napBlend * 0.24;
    const gallopBounce = gallopWeight * Math.abs(Math.sin(this.phase)) * 0.095;
    const walkBob = moveWeight * (1 - gallopWeight) * Math.abs(Math.sin(this.phase * 2)) * 0.028;

    this.bodyPivot.position.y = 0.45 - crouchY - squatY - sitY - napY + gallopBounce + walkBob;
    this.bodyPivot.scale.set(
      1 + this.landSquash * 0.14 + breath * 0.4 + this.napBlend * 0.12,
      1 - this.landSquash * 0.18 + breath * 0.6 - this.napBlend * 0.16,
      1 + this.landSquash * 0.08 - this.napBlend * 0.14
    );

    // Banking into turns + wet-shake shimmy!
    const shakeRoll = this.wetShakeTimer > 0 ? Math.sin(this.wetShakeTimer * 52) * 0.35 * (this.wetShakeTimer / 0.72) : 0;
    this.bodyPivot.rotation.z = -this.turnLean * 0.22 * Math.min(1, speed / 4) + shakeRoll;

    // Pitch body in air, crouch, sit, or gallop
    let targetBodyPitch = 0;
    if (!grounded) {
      targetBodyPitch = Math.max(-0.55, Math.min(0.45, -vy * 0.055));
    } else if (this.sitBlend > 0.02) {
      targetBodyPitch = -0.46 * this.sitBlend;
    } else if (this.crouchBlend > 0.02) {
      targetBodyPitch = 0.09 * this.crouchBlend;
    } else if (gallopWeight > 0.05) {
      targetBodyPitch = Math.cos(this.phase) * 0.15 * gallopWeight;
    }
    this.bodyPivot.rotation.x += (targetBodyPitch - this.bodyPivot.rotation.x) * Math.min(1, dt * 14);

    // Spine flex: arches/extends in gallop, curves into turns, curls in nap
    const buttWiggle = this.crouchBlend > 0.6 && speed < 0.35 ? Math.sin(this.time * 18) * 0.1 : 0;
    this.pelvisGroup.rotation.y = buttWiggle;
    this.spineGroup.rotation.y = this.turnLean * 0.28 + this.napBlend * 0.42;
    this.spineGroup.rotation.x =
      (gallopWeight * -Math.sin(this.phase) * 0.24) +
      (this.sitBlend * 0.22) +
      (this.crouchBlend * -0.08);
    this.chestGroup.rotation.y = this.turnLean * 0.16 + this.napBlend * 0.28;

    // --- LEGS ---
    const setLeg = (leg, hipX, kneeX, hipZ = 0) => {
      leg.hip.rotation.x = hipX;
      leg.hip.rotation.z = hipZ;
      leg.knee.rotation.x = kneeX;
    };

    if (!grounded) {
      // Mid-air feline leap pose!
      const rise = Math.max(-1, Math.min(1, vy / 8));
      const frontHip = -0.85 * Math.max(0, rise) + 0.55 * Math.max(0, -rise) - 0.25;
      const frontKnee = 0.9 * Math.max(0, rise) + 0.15;
      const rearHip = 0.95 * Math.max(0, rise) - 0.45 * Math.max(0, -rise) + 0.15;
      const rearKnee = -0.55 * Math.max(0, rise) - 0.15;
      setLeg(this.legs.fl, frontHip, frontKnee, -0.06);
      setLeg(this.legs.fr, frontHip - 0.08, frontKnee, 0.06);
      setLeg(this.legs.rl, rearHip, rearKnee, -0.05);
      setLeg(this.legs.rr, rearHip + 0.08, rearKnee, 0.05);
    } else if (this.napBlend > 0.35) {
      // Cozy loaf tuck
      const b = this.napBlend;
      setLeg(this.legs.fl, -1.25 * b, 1.95 * b, 0.18 * b);
      setLeg(this.legs.fr, -1.25 * b, 1.95 * b, -0.18 * b);
      setLeg(this.legs.rl, 1.2 * b, -2.0 * b, 0.15 * b);
      setLeg(this.legs.rr, 1.2 * b, -2.0 * b, -0.15 * b);
    } else {
      // Blend walk/trot/gallop with sit & crouch
      const strideWalk = 0.52 * moveWeight * (1 - gallopWeight) * (1 - this.crouchBlend * 0.3);
      const strideGallop = 0.92 * gallopWeight;

      const pFL = this.phase;
      const pFR = this.phase + Math.PI * (1 - gallopWeight * 0.72);
      const pRL = this.phase + Math.PI * (1 - gallopWeight * 0.15);
      const pRR = this.phase + Math.PI * (0.0 + gallopWeight * 0.72);

      const calcHip = (p) => Math.sin(p) * (strideWalk + strideGallop);
      const calcKneeFront = (p) => Math.max(0, -Math.cos(p)) * (0.68 * moveWeight + 0.4 * gallopWeight) + this.crouchBlend * 0.65;
      const calcKneeRear = (p) => -Math.max(0, Math.cos(p)) * (0.55 * moveWeight + 0.45 * gallopWeight) - this.crouchBlend * 0.55;

      const sitF = this.sitBlend;
      const crF = this.crouchBlend;

      setLeg(
        this.legs.fl,
        calcHip(pFL) * (1 - sitF) + sitF * 0.34 - crF * 0.45,
        calcKneeFront(pFL) * (1 - sitF) + sitF * 0.08,
        -crF * 0.18
      );
      setLeg(
        this.legs.fr,
        calcHip(pFR) * (1 - sitF) + sitF * 0.34 - crF * 0.45,
        calcKneeFront(pFR) * (1 - sitF) + sitF * 0.08,
        crF * 0.18
      );
      setLeg(
        this.legs.rl,
        calcHip(pRL) * (1 - sitF) + sitF * 1.15 + crF * 0.42,
        calcKneeRear(pRL) * (1 - sitF) - sitF * 1.72,
        -crF * 0.12
      );
      setLeg(
        this.legs.rr,
        calcHip(pRR) * (1 - sitF) + sitF * 1.15 + crF * 0.42,
        calcKneeRear(pRR) * (1 - sitF) - sitF * 1.72,
        crF * 0.12
      );
    }

    // Grooming paw animation (lifts right front paw right up to cheek!)
    if (this.groomBlend > 0.05) {
      const lick = Math.sin(this.time * 7.5);
      const g = this.groomBlend;
      this.legs.fr.hip.rotation.x = this.legs.fr.hip.rotation.x * (1 - g) + (-1.75 + lick * 0.2) * g;
      this.legs.fr.hip.rotation.z = -0.45 * g;
      this.legs.fr.knee.rotation.x = (1.35 + lick * 0.25) * g;
    }

    // Wet paw flick!
    if (this.wetShakeTimer > 0) {
      const w = this.wetShakeTimer / 0.72;
      this.legs.fl.hip.rotation.x = -0.95 * w + Math.sin(this.time * 42) * 0.45 * w;
      this.legs.fl.knee.rotation.x = 0.6 * w;
    }

    // Paw Swat override!
    if (this.swatTimer > 0) {
      const t = 1 - this.swatTimer / 0.3; // 0 -> 1
      const swing = Math.sin(t * Math.PI);
      const swatLeg = this.swatSide > 0 ? this.legs.fr : this.legs.fl;
      swatLeg.hip.rotation.x = -1.65 * swing;
      swatLeg.hip.rotation.z = -this.swatSide * 0.55 * Math.cos(t * Math.PI);
      swatLeg.knee.rotation.x = 0.35 * (1 - swing);
      this.chestGroup.rotation.y += -this.swatSide * 0.28 * swing;
    }

    // --- HEAD, NECK, JAW, EARS ---
    // Idle curiosity look-around
    this.idleLookTimer -= dt;
    if (this.idleLookTimer <= 0) {
      this.idleLookTimer = 1.6 + Math.random() * 2.8;
      this.idleLookTargetYaw = (Math.random() - 0.5) * 0.85;
      this.idleLookTargetPitch = (Math.random() - 0.4) * 0.28;
    }

    let targetHeadYaw = moving ? this.turnLean * 0.42 : this.idleLookTargetYaw * (1 - this.napBlend);
    let targetHeadPitch = this.crouchBlend * -0.18 + this.sitBlend * 0.26 + this.napBlend * 0.48;
    if (this.groomBlend > 0.2) {
      targetHeadYaw = 0.28 * this.groomBlend;
      targetHeadPitch = 0.32 + Math.sin(this.time * 7.5) * 0.14 * this.groomBlend;
    }
    if (this.meowTimer > 0) {
      targetHeadPitch -= Math.sin((this.meowTimer / 0.42) * Math.PI) * 0.22;
    }
    this.headYaw += (targetHeadYaw - this.headYaw) * Math.min(1, dt * 7);
    this.headPitch += (targetHeadPitch - this.headPitch) * Math.min(1, dt * 7);
    this.headGroup.rotation.y = this.headYaw;
    this.headGroup.rotation.x = this.headPitch;

    this.neckGroup.rotation.x = this.crouchBlend * 0.36 + this.napBlend * 0.45 - this.sitBlend * 0.14;
    // Tuck collar neatly along the neck when curled up for a nap
    this.collarGroup.position.set(0, 0.08 - this.napBlend * 0.06, 0.1 + this.napBlend * 0.04);
    this.collarGroup.rotation.x = 0.52 + this.napBlend * 0.38;

    // Jaw opens smoothly when meowing
    const meowOpen = this.meowTimer > 0 ? Math.sin((this.meowTimer / 0.42) * Math.PI) : 0;
    this.jawGroup.rotation.x = meowOpen * 0.52;

    // Expressive ears: flatten slightly during sprint/startle, perk on meow, random twitch
    const earFlat = (sprinting ? 0.38 : 0) + (this.wetShakeTimer > 0 ? 0.55 : 0);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const twitch = (i === this.earTwitchSide && this.earTwitchProgress > 0)
        ? Math.sin(this.earTwitchProgress * Math.PI * 2) * 0.26
        : 0;
      this.ears[i].rotation.z = -side * (0.28 + earFlat * 0.48) + twitch;
      this.ears[i].rotation.x = 0.08 - earFlat * 0.42 + meowOpen * 0.14;
    }

    // Dangling bell physics
    const targetBellX = Math.min(0.6, speed * 0.06) + Math.sin(this.phase) * 0.14 * moveWeight;
    this.bellSwingX += (targetBellX - this.bellSwingX) * Math.min(1, dt * 12);
    this.bellSwingZ += (-this.turnLean * 0.4 - this.bellSwingZ) * Math.min(1, dt * 10);
    this.bellPivot.rotation.x = this.bellSwingX;
    this.bellPivot.rotation.z = this.bellSwingZ;

    // --- ARTICULATED 7-SEGMENT TAIL ---
    const tailSpeed = crouching ? 6.5 : 2.8 + speed * 0.38;
    this.tailWavePhase += dt * tailSpeed;

    for (let i = 0; i < this.tailJoints.length; i++) {
      const j = this.tailJoints[i];
      const frac = i / (this.tailJoints.length - 1);

      if (this.napBlend > 0.35 || this.sitBlend > 0.45) {
        // Wrap tail gracefully around the body
        const curl = Math.max(this.napBlend, this.sitBlend);
        const targetX = i === 0 ? -0.35 * curl : 0.08 * curl;
        const targetY = (i === 0 ? 0.48 : 0.34) * curl + Math.sin(this.time * 1.6 - i * 0.5) * 0.05;
        j.rotation.x += (targetX - j.rotation.x) * Math.min(1, dt * 6);
        j.rotation.y += (targetY - j.rotation.y) * Math.min(1, dt * 6);
      } else if (crouching) {
        // Low sneaky twitching predator tail
        const targetX = i === 0 ? -0.18 : 0.04;
        const swish = Math.sin(this.tailWavePhase - i * 0.62) * (0.14 + frac * 0.24);
        j.rotation.x += (targetX - j.rotation.x) * Math.min(1, dt * 10);
        j.rotation.y += (swish - j.rotation.y) * Math.min(1, dt * 10);
      } else if (!grounded) {
        // Counter-balance streaming tail in midair
        const targetX = i === 0 ? 0.25 : 0.05;
        const sway = Math.sin(this.time * 8 - i * 0.5) * 0.1;
        j.rotation.x += (targetX - j.rotation.x) * Math.min(1, dt * 10);
        j.rotation.y += (sway - j.rotation.y) * Math.min(1, dt * 10);
      } else {
        // Happy upright question-mark tail when trotting/idle, streaming back when galloping
        const upBase = 0.92 * (1 - gallopWeight * 0.65);
        const hook = i >= 4 ? -0.26 * (1 - gallopWeight * 0.5) : 0.14 * (1 - gallopWeight * 0.5);
        const targetX = i === 0 ? upBase : hook;
        const sway = Math.sin(this.tailWavePhase - i * 0.55) * (0.12 + frac * 0.14) - this.turnLean * 0.14;
        j.rotation.x += (targetX - j.rotation.x) * Math.min(1, dt * 8);
        j.rotation.y += (sway - j.rotation.y) * Math.min(1, dt * 8);
      }
    }
  }
}
