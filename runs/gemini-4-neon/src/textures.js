import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper for crisp reproducible textures
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createCobblestoneTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rng = mulberry32(101);

  // Warm limestone mortar base
  ctx.fillStyle = '#c4ae8c';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;
  const palette = ['#e6d5b8', '#dfcaa8', '#d9be98', '#ebdcb9', '#d4b58f', '#e2cfb0'];

  for (let r = 0; r < rows; r++) {
    const cols = 6;
    const colW = 512 / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x = k * colW + offset + 3;
      const y = r * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;
      const rad = 10;

      ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rad);
      ctx.fill();

      // Subtle sun top highlight
      ctx.fillStyle = 'rgba(255,248,230,0.28)';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, w - 6, h * 0.35, 6);
      ctx.fill();

      // Subtle bottom shadow
      ctx.fillStyle = 'rgba(130,96,62,0.16)';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + h * 0.72, w - 6, h * 0.24, 5);
      ctx.fill();
    }
  }

  // Fine sandy grain
  for (let i = 0; i < 2400; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,235,0.14)' : 'rgba(120,90,60,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  return finalizeTexture(c, 10, 10, true);
}

export function createStuccoTexture(baseHex = '#f5e7cf', tintHex = '#e4cba6') {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = mulberry32(baseHex.charCodeAt(1) * 31 + 17);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Soft painterly plaster mottling
  for (let i = 0; i < 70; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 18 + rng() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, tintHex + '38');
    g.addColorStop(1, tintHex + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,240,0.12)' : 'rgba(145,105,68,0.08)';
    ctx.fillRect(rng() * 256, rng() * 256, 2, 2);
  }

  return finalizeTexture(c, 2, 2, true);
}

export function createTerracottaTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = mulberry32(404);

  ctx.fillStyle = '#a8472a';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 8;
  const rw = 256 / cols;
  const rh = 256 / rows;
  const tones = ['#cb5f38', '#bf532e', '#d66c42', '#b84c29', '#cf643b'];

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * rw;
      const y = r * rh;
      ctx.fillStyle = tones[Math.floor(rng() * tones.length)];
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, rw - 2, rh + 6, [0, 0, 12, 12]);
      ctx.fill();

      // Curved ridge highlight
      const g = ctx.createLinearGradient(x, y, x + rw, y);
      g.addColorStop(0, 'rgba(65,20,10,0.32)');
      g.addColorStop(0.45, 'rgba(255,190,130,0.22)');
      g.addColorStop(1, 'rgba(65,20,10,0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, rw - 2, rh - 1);

      // Overlap shadow
      ctx.fillStyle = 'rgba(55,18,8,0.28)';
      ctx.fillRect(x, y + rh - 3, rw, 3);
    }
  }

  return finalizeTexture(c, 3, 2, true);
}

export function createWoodTexture(base = '#9a6840', dark = '#6e4526') {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = mulberry32(77);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  const planks = 6;
  const ph = 256 / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,225,180,0.08)' : 'rgba(55,28,10,0.09)';
    ctx.fillRect(0, y, 256, ph);
    ctx.fillStyle = dark;
    ctx.fillRect(0, y, 256, 2);

    // Grain streaks
    for (let s = 0; s < 14; s++) {
      ctx.strokeStyle = rng() > 0.4 ? 'rgba(70,38,16,0.18)' : 'rgba(255,220,175,0.10)';
      ctx.lineWidth = 1 + rng() * 1.5;
      ctx.beginPath();
      const gy = y + 4 + rng() * (ph - 8);
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + (rng() - 0.5) * 6, 170, gy + (rng() - 0.5) * 6, 256, gy);
      ctx.stroke();
    }
  }

  return finalizeTexture(c, 2, 2, true);
}

export function createAwningTexture(colorA = '#d94d3a', colorB = '#fbf3e2') {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const stripes = 8;
  const sw = 256 / stripes;

  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * sw, 0, sw + 1, 256);
  }

  // Subtle woven fabric texture
  ctx.fillStyle = 'rgba(0,0,0,0.04)';
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 0; x < 256; x += 6) {
    ctx.fillRect(x, 0, 1, 256);
  }

  return finalizeTexture(c, 1, 1, true);
}

export function createWaterTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = mulberry32(909);

  ctx.fillStyle = '#38a6b4';
  ctx.fillRect(0, 0, 256, 256);

  // Soft sunlit caustic rings
  for (let i = 0; i < 38; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 10 + rng() * 26;
    ctx.strokeStyle = 'rgba(205,252,255,0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.65, rng() * Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 4 + rng() * 12;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(230,255,255,0.45)');
    g.addColorStop(1, 'rgba(230,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(c, 2, 2, true);
}

export function createSoftCircleTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const COAT_PALETTES = {
  ginger: {
    name: 'Marmalade Tabby',
    price: 0,
    base: '#e48332',
    stripe: '#b85018',
    belly: '#fae5c3',
    earInner: '#f2a2a8',
    nose: '#e67c8a',
    eye: '#68b84c',
    collar: '#2c8299',
  },
  tuxedo: {
    name: 'Dapper Tuxedo',
    price: 15,
    base: '#282a34',
    stripe: '#191b22',
    belly: '#f8f5ef',
    earInner: '#e89ba5',
    nose: '#3a353c',
    eye: '#e8b93c',
    collar: '#d9483b',
  },
  calico: {
    name: 'Sunlit Calico',
    price: 20,
    base: '#faf2e4',
    stripe: '#de782c',
    patch2: '#3b302b',
    belly: '#fff9ef',
    earInner: '#f4a4ad',
    nose: '#e68492',
    eye: '#59a973',
    collar: '#d6782a',
  },
  void: {
    name: 'Midnight Void',
    price: 25,
    base: '#1e1f29',
    stripe: '#12131a',
    belly: '#262836',
    earInner: '#8a6672',
    nose: '#2d2830',
    eye: '#f7b731',
    collar: '#9b59b6',
  },
  siamese: {
    name: 'Cream Siamese',
    price: 30,
    base: '#f1e4cd',
    stripe: '#5b4336',
    belly: '#fbf4e6',
    earInner: '#cfa0a4',
    nose: '#4a352c',
    eye: '#4ea8de',
    collar: '#c94c4c',
  },
};

export function createCatFurTexture(coatId = 'ginger') {
  const pal = COAT_PALETTES[coatId] || COAT_PALETTES.ginger;
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = mulberry32(coatId.length * 131 + coatId.charCodeAt(0));

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, 256, 256);

  if (coatId === 'ginger') {
    // Classic warm tabby stripes
    ctx.strokeStyle = pal.stripe;
    ctx.lineCap = 'round';
    for (let y = 16; y < 256; y += 26) {
      ctx.lineWidth = 8 + rng() * 5;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + 10, 170, y - 10, 256, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (coatId === 'calico') {
    // Organic ginger & dark espresso patches
    const patches = [
      { x: 52, y: 60, rx: 48, ry: 38, col: pal.stripe },
      { x: 190, y: 74, rx: 42, ry: 35, col: pal.patch2 },
      { x: 120, y: 175, rx: 52, ry: 40, col: pal.stripe },
      { x: 215, y: 200, rx: 44, ry: 36, col: pal.patch2 },
      { x: 35, y: 205, rx: 36, ry: 32, col: pal.patch2 },
    ];
    for (const p of patches) {
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, rng() * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (coatId === 'siamese') {
    // Soft toasted gradient
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#f5ebd8');
    g.addColorStop(0.65, '#e8d7bc');
    g.addColorStop(1, '#c8ae8d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  } else if (coatId === 'tuxedo' || coatId === 'void') {
    // Subtle velvety sheen bands
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.0)');
    g.addColorStop(1, 'rgba(130,150,210,0.08)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }

  // Fine fur brush strokes for tactile warmth
  for (let i = 0; i < 1600; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(255,245,230,0.11)' : 'rgba(25,15,10,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 4, y + 5 + rng() * 5);
    ctx.stroke();
  }

  return finalizeTexture(c, 1, 1, true);
}

export function createTexturePack() {
  return {
    cobble: createCobblestoneTexture(),
    stuccoCream: createStuccoTexture('#f6ead5', '#e2c9a2'),
    stuccoOchre: createStuccoTexture('#efc98f', '#d79e59'),
    stuccoTerracotta: createStuccoTexture('#e6a37d', '#c77854'),
    stuccoBlush: createStuccoTexture('#f3d5c3', '#d9a48d'),
    roof: createTerracottaTexture(),
    wood: createWoodTexture('#9c6b41', '#6e4526'),
    woodLight: createWoodTexture('#bf9062', '#8e623a'),
    awningRed: createAwningTexture('#d84e3c', '#fbf3e2'),
    awningBlue: createAwningTexture('#2c789c', '#fbf3e2'),
    awningGold: createAwningTexture('#df9a2c', '#fbf3e2'),
    water: createWaterTexture(),
    softCircle: createSoftCircleTexture(),
  };
}
