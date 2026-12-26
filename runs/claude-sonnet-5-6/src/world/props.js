// Everything the cat can push around: models, and a small purpose-built physics
// that knows about sliding, falling off edges, toppling, breaking and dominoes.
import * as THREE from 'three';
import { Piece } from './build.js';
import { clamp, rand, seeded } from '../util.js';

const lathe = (points, seg = 20) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);

// r: footprint radius, h: height, value: points, sound, breaks, heavy (needs two
// swats), tall (tips over instead of sliding).
export const PROP_TYPES = {
  mug: { r: 0.045, h: 0.09, value: 30, sound: 'ceramic', breaks: true, name: 'mug', build: (p, c = '#e0584f') => {
    p.add(lathe([[0, 0], [0.036, 0], [0.04, 0.09], [0.033, 0.09], [0.03, 0.012], [0, 0.012]]), c);
    p.add(new THREE.TorusGeometry(0.024, 0.007, 8, 14, Math.PI), c, 0.038, 0.047, 0, 0, 0, -Math.PI / 2);
    p.cyl(0, 0.07, 0.072, 0, 0.031, '#4a2a1c', 0.031, 16);
  } },
  glass: { r: 0.032, h: 0.1, value: 40, sound: 'glass', breaks: true, clear: true, name: 'glass', build: (p) => {
    p.add(lathe([[0, 0], [0.024, 0], [0.033, 0.1], [0.029, 0.1], [0.022, 0.008], [0, 0.008]]), '#cfeaff');
  } },
  wineGlass: { r: 0.036, h: 0.17, value: 60, sound: 'glass', breaks: true, clear: true, name: 'good wine glass', build: (p) => {
    p.add(lathe([[0, 0], [0.033, 0], [0.03, 0.005], [0.004, 0.01], [0.004, 0.08], [0.03, 0.1], [0.036, 0.135], [0.03, 0.17], [0.027, 0.17], [0.032, 0.133], [0.026, 0.103], [0, 0.092]]), '#d8efff');
    p.cyl(0, 0.104, 0.125, 0, 0.025, '#8c1f45', 0.03, 16);
  } },
  vase: { r: 0.065, h: 0.22, value: 120, sound: 'ceramic', breaks: true, heavy: true, name: 'vase', build: (p, c = '#3f6fb5', o = {}) => {
    p.add(lathe([[0, 0], [0.04, 0], [0.065, 0.06], [0.06, 0.12], [0.028, 0.17], [0.038, 0.22], [0.03, 0.22], [0, 0.2]]), c);
    p.add(new THREE.TorusGeometry(0.061, 0.005, 6, 24), '#f4ead6', 0, 0.085, 0, Math.PI / 2);
    if (o.flowers) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        p.add(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 4), '#3f8a52', Math.cos(a) * 0.02, 0.26, Math.sin(a) * 0.02, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
        p.ball(Math.cos(a) * 0.045, 0.32 + (i % 2) * 0.02, Math.sin(a) * 0.045, 0.022, i % 2 ? '#ffcb45' : '#ff6f91', 1, 0.6, 1);
      }
    }
  } },
  candle: { r: 0.03, h: 0.09, value: 15, sound: 'wood', name: 'candle', build: (p, c = '#f1e2c0') => {
    p.cyl(0, 0, 0.085, 0, 0.03, c);
    p.cyl(0, 0.085, 0.098, 0, 0.002, '#222222', 0.002, 5);
  } },
  remote: { r: 0.06, h: 0.022, value: 10, sound: 'plastic', flat: true, name: 'remote', build: (p) => {
    p.box(-0.024, 0.024, 0, 0.02, -0.075, 0.075, '#2b2a33', 0.008);
    p.cyl(0, 0.02, 0.024, -0.052, 0.008, '#e04848');
    for (let i = 0; i < 9; i++) p.cyl(((i % 3) - 1) * 0.012, 0.02, 0.023, -0.02 + ((i / 3) | 0) * 0.02, 0.0045, '#c8ccd6', 0.0045, 8);
  } },
  magazine: { r: 0.09, h: 0.012, value: 8, sound: 'paper', flat: true, name: 'magazine', build: (p) => {
    p.box(-0.085, 0.085, 0, 0.01, -0.115, 0.115, '#f2efe6');
    p.box(-0.07, 0.07, 0.01, 0.012, -0.095, -0.03, '#2f8a86');
    p.box(-0.07, 0.07, 0.01, 0.012, 0.0, 0.09, '#d8695c');
  } },
  lamp: { r: 0.1, h: 0.36, value: 100, sound: 'ceramic', breaks: true, heavy: true, name: 'lamp', build: (p, c = '#d8695c') => {
    p.add(lathe([[0, 0], [0.065, 0], [0.075, 0.05], [0.055, 0.13], [0.012, 0.18], [0.008, 0.24], [0, 0.24]]), c);
    p.add(new THREE.CylinderGeometry(0.07, 0.115, 0.13, 22, 1, true), '#ffe2ad', 0, 0.295, 0);
    p.add(new THREE.CylinderGeometry(0.068, 0.113, 0.128, 22, 1, true).scale(-1, 1, 1), '#fff3d0', 0, 0.295, 0);
    p.ball(0, 0.27, 0, 0.028, '#fff8dd');
  } },
  smallPlant: { r: 0.058, h: 0.17, value: 50, sound: 'ceramic', breaks: true, soil: true, name: 'succulent', build: (p, c = '#c2643d') => {
    p.cyl(0, 0, 0.085, 0, 0.042, c, 0.058);
    p.cyl(0, 0.085, 0.09, 0, 0.05, '#4a3124');
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      p.add(new THREE.SphereGeometry(0.035, 8, 6).scale(0.42, 1.25, 0.25), i % 2 ? '#62b07a' : '#3f8a62', Math.sin(a) * 0.022, 0.125 + (i % 3) * 0.008, Math.cos(a) * 0.022, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
    }
  } },
  snowglobe: { r: 0.05, h: 0.12, value: 80, sound: 'glass', breaks: true, splash: '#bfe3ff', name: 'snow globe', build: (p) => {
    p.cyl(0, 0, 0.032, 0, 0.048, '#7a4a2e', 0.04);
    p.ball(0, 0.074, 0, 0.046, '#cdeaff');
    p.cyl(0, 0.04, 0.075, 0.044, 0.014, '#2f7254', 0.001, 8);
    p.ball(0.012, 0.055, 0.043, 0.01, '#ffffff');
  } },
  trophy: { r: 0.045, h: 0.16, value: 60, sound: 'metal', name: 'trophy', build: (p) => {
    p.box(-0.035, 0.035, 0, 0.035, -0.035, 0.035, '#54321f', 0.006);
    p.add(lathe([[0, 0.035], [0.02, 0.035], [0.006, 0.05], [0.006, 0.075], [0.028, 0.09], [0.042, 0.155], [0.036, 0.155], [0, 0.1]]), '#f2bd34');
    for (const s of [-1, 1]) p.add(new THREE.TorusGeometry(0.018, 0.004, 6, 12, Math.PI), '#f2bd34', 0.042 * s, 0.118, 0, 0, 0, -s * Math.PI / 2);
  } },
  dogFigurine: { r: 0.052, h: 0.12, value: 90, sound: 'ceramic', breaks: true, name: 'china dog', build: (p) => {
    const w = '#f3efe6', brown = '#a8693d';
    p.ball(0, 0.038, -0.008, 0.035, w, 1, 1.1, 1.15);
    p.ball(0, 0.087, 0.018, 0.027, w);
    p.ball(0, 0.079, 0.042, 0.014, w, 1, 0.8, 1.1);
    p.ball(0, 0.082, 0.056, 0.006, '#222222');
    for (const s of [-1, 1]) {
      p.ball(0.027 * s, 0.085, 0.012, 0.015, brown, 0.5, 1.4, 0.9);
      p.ball(0.01 * s, 0.097, 0.041, 0.0045, '#222222');
      p.cyl(0.018 * s, 0, 0.05, 0.024, 0.009, w, 0.008, 8);
    }
    p.ball(0.012, 0.045, -0.015, 0.026, brown, 1, 0.7, 1);
  } },
  frame: { r: 0.055, h: 0.15, value: 35, sound: 'glass', breaks: true, name: 'framed photo', build: (p) => {
    p.box(-0.062, 0.062, 0, 0.15, -0.01, 0.01, '#e7c558', 0.006);
    p.box(-0.047, 0.047, 0.016, 0.134, 0.008, 0.012, '#8fb6d8');
    p.ball(0, 0.052, 0.012, 0.026, '#d9822f', 1, 1.1, 0.15);
    p.ball(0, 0.088, 0.012, 0.019, '#d9822f', 1, 1, 0.15);
    for (const s of [-1, 1]) p.add(new THREE.ConeGeometry(0.008, 0.018, 4), '#d9822f', 0.012 * s, 0.108, 0.012);
  } },
  jar: { r: 0.05, h: 0.14, value: 45, sound: 'glass', breaks: true, name: 'treat jar', build: (p, c = '#6fb7a8') => {
    p.cyl(0, 0, 0.115, 0, 0.048, c);
    p.cyl(0, 0.115, 0.14, 0, 0.036, '#c9a66b');
    p.box(-0.028, 0.028, 0.035, 0.08, 0.044, 0.05, '#f4ead6', 0.002);
  } },
  toyMouse: { r: 0.045, h: 0.04, value: 5, sound: 'soft', carry: true, name: 'toy mouse', build: (p) => {
    p.ball(0, 0.022, 0, 0.026, '#9aa0b4', 0.85, 0.8, 1.45);
    p.ball(0, 0.022, 0.04, 0.006, '#e58a86');
    for (const s of [-1, 1]) {
      p.ball(0.016 * s, 0.042, 0.015, 0.012, '#e58a86', 1, 1, 0.35);
      p.ball(0.01 * s, 0.03, 0.03, 0.003, '#111111');
    }
    p.add(new THREE.TorusGeometry(0.03, 0.0025, 4, 16, Math.PI), '#e58a86', 0.03, 0.01, -0.037, Math.PI / 2);
  } },
  yarn: { r: 0.06, h: 0.12, value: 10, sound: 'soft', rolls: true, name: 'yarn', build: (p, c = '#e0574d') => {
    p.ball(0, 0.06, 0, 0.056, c);
    const r = seeded(3);
    for (let i = 0; i < 13; i++) p.add(new THREE.TorusGeometry(0.055, 0.0055, 5, 24), i % 3 ? c : '#f48a7f', 0, 0.06, 0, r() * 3, r() * 3, r() * 3);
  } },
  ball: { r: 0.045, h: 0.09, value: 10, sound: 'soft', rolls: true, bouncy: true, name: 'ball', build: (p, c = '#5ad1c4') => {
    p.ball(0, 0.045, 0, 0.045, c);
    p.add(new THREE.TorusGeometry(0.0445, 0.005, 6, 24), '#f4ead6', 0, 0.045, 0, 0.7);
  } },
  toaster: { r: 0.11, h: 0.16, value: 80, sound: 'metal', heavy: true, name: 'toaster', build: (p) => {
    p.box(-0.085, 0.085, 0.008, 0.155, -0.12, 0.12, '#aeb8c6', 0.04);
    for (const x of [-0.033, 0.033]) p.box(x - 0.014, x + 0.014, 0.15, 0.158, -0.085, 0.085, '#1d1b24');
    p.box(-0.02, 0.02, 0.07, 0.09, 0.12, 0.14, '#d8695c', 0.005);
  } },
  plate: { r: 0.1, h: 0.018, value: 25, sound: 'ceramic', breaks: true, flat: true, name: 'plate', build: (p) => {
    p.add(lathe([[0, 0], [0.07, 0], [0.1, 0.016], [0.094, 0.018], [0.065, 0.006], [0, 0.006]], 26), '#f4f1ea');
    p.add(new THREE.TorusGeometry(0.083, 0.003, 5, 30), '#4a69b8', 0, 0.012, 0, Math.PI / 2);
  } },
  fish: { r: 0.07, h: 0.035, value: 40, sound: 'soft', flat: true, carry: true, food: true, name: 'sardine', build: (p) => {
    p.ball(0, 0.018, 0.005, 0.026, '#8fa9c4', 0.6, 0.65, 2.3);
    p.ball(0, 0.012, 0.008, 0.022, '#d7e2ee', 0.55, 0.5, 2.2);
    p.add(new THREE.ConeGeometry(0.026, 0.045, 4).scale(0.3, 1, 1), '#6f8aa8', 0, 0.018, -0.07, Math.PI / 2);
    for (const s of [-1, 1]) p.ball(0.012 * s, 0.024, 0.048, 0.0045, '#14141c');
  } },
  cereal: { r: 0.075, h: 0.23, value: 25, sound: 'paper', spill: '#e8a945', name: 'cereal box', build: (p) => {
    p.box(-0.08, 0.08, 0, 0.23, -0.035, 0.035, '#e2a14a', 0.004);
    p.box(-0.06, 0.06, 0.14, 0.2, 0.035, 0.038, '#f4ead6');
    p.ball(0, 0.075, 0.036, 0.038, '#c94f3f', 1, 1, 0.1);
  } },
  can: { r: 0.033, h: 0.11, value: 20, sound: 'metal', name: 'can', build: (p, c = '#d94f4f') => {
    p.cyl(0, 0, 0.11, 0, 0.033, c);
    p.cyl(0, 0.11, 0.113, 0, 0.028, '#cdd4dd');
    p.cyl(0, 0.035, 0.07, 0, 0.0336, '#f4ead6');
  } },
  bottle: { r: 0.036, h: 0.22, value: 45, sound: 'glass', breaks: true, name: 'bottle', build: (p, c = '#3d8f68', o = {}) => {
    const k = o.small ? 0.72 : 1;
    p.add(lathe([[0, 0], [0.034 * k, 0], [0.036 * k, 0.13 * k], [0.013 * k, 0.17 * k], [0.012 * k, 0.215 * k], [0, 0.215 * k]]), c);
    p.cyl(0, 0.212 * k, 0.228 * k, 0, 0.014 * k, '#e7c558');
  } },
  fruitBowl: { r: 0.11, h: 0.1, value: 70, sound: 'ceramic', breaks: true, heavy: true, name: 'fruit bowl', build: (p) => {
    p.add(lathe([[0, 0], [0.055, 0], [0.11, 0.055], [0.1, 0.058], [0.05, 0.015], [0, 0.015]], 24), '#2f8a86');
    p.ball(0.035, 0.058, 0.01, 0.037, '#f59a2f');
    p.ball(-0.035, 0.055, -0.02, 0.035, '#d8433f');
    p.ball(-0.01, 0.06, 0.038, 0.033, '#9ec94a');
    p.add(new THREE.TorusGeometry(0.05, 0.015, 8, 14, 2), '#f4d03f', 0, 0.088, -0.015, Math.PI / 2, 0, 0.5);
  } },
  pepperMill: { r: 0.03, h: 0.18, value: 20, sound: 'wood', name: 'pepper mill', build: (p) => {
    p.add(lathe([[0, 0], [0.03, 0], [0.026, 0.05], [0.018, 0.09], [0.028, 0.135], [0.016, 0.158], [0, 0.158]]), '#54321f');
    p.ball(0, 0.168, 0, 0.012, '#aeb8c6');
  } },
  pencilCup: { r: 0.036, h: 0.13, value: 25, sound: 'plastic', name: 'pencil pot', build: (p, c, o = {}) => {
    p.cyl(0, 0, 0.085, 0, 0.034, o.toothbrush ? '#e7dcc3' : '#2d3d66', 0.036);
    const cols = o.toothbrush ? ['#4fc3f7', '#ff6f91'] : ['#f4c542', '#d8695c', '#4fa36b', '#4a69b8'];
    cols.forEach((col, i) => {
      const a = i * 1.7;
      p.add(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 6), col, Math.sin(a) * 0.016, 0.1, Math.cos(a) * 0.016, Math.cos(a) * 0.18, 0, -Math.sin(a) * 0.18);
    });
  } },
  papers: { r: 0.11, h: 0.016, value: 15, sound: 'paper', flat: true, flutter: true, name: 'tax return', build: (p) => {
    for (let i = 0; i < 4; i++) p.add(new THREE.BoxGeometry(0.17, 0.003, 0.23), i % 2 ? '#f6f3ea' : '#e9e5da', (i % 2) * 0.006, 0.002 + i * 0.0035, 0, 0, i * 0.06);
    for (let i = 0; i < 5; i++) p.box(-0.06, 0.05, 0.015, 0.016, -0.08 + i * 0.03, -0.072 + i * 0.03, '#7b8093');
  } },
  globe: { r: 0.07, h: 0.18, value: 70, sound: 'plastic', name: 'globe', build: (p) => {
    p.cyl(0, 0, 0.016, 0, 0.048, '#54321f');
    p.cyl(0, 0.016, 0.045, 0, 0.007, '#e7c558', 0.007, 8);
    p.ball(0, 0.108, 0, 0.066, '#4a8fd6');
    for (const [x, y, z, s] of [[0.04, 0.13, 0.04, 0.03], [-0.045, 0.1, 0.035, 0.026], [0.02, 0.085, -0.055, 0.028], [0.06, 0.1, -0.015, 0.02]]) p.ball(x, y, z, s, '#6fbf6a', 1, 0.8, 0.6);
    p.add(new THREE.TorusGeometry(0.072, 0.004, 5, 24, Math.PI), '#e7c558', 0, 0.108, 0, 0, 0, -Math.PI / 2);
  } },
  duck: { r: 0.045, h: 0.075, value: 15, sound: 'squeak', name: 'rubber duck', build: (p) => {
    p.ball(0, 0.027, -0.005, 0.034, '#ffd63a', 1, 0.82, 1.2);
    p.ball(0, 0.062, 0.018, 0.022, '#ffd63a');
    p.ball(0, 0.058, 0.042, 0.01, '#ff8a2a', 1.2, 0.55, 1.1);
    for (const s of [-1, 1]) p.ball(0.01 * s, 0.069, 0.036, 0.0038, '#151515');
    p.ball(0, 0.04, -0.045, 0.012, '#ffd63a', 1, 1.3, 1);
  } },
  alarmClock: { r: 0.056, h: 0.125, value: 90, sound: 'alarm', name: 'alarm clock', build: (p) => {
    p.add(new THREE.CylinderGeometry(0.047, 0.047, 0.038, 24), '#d8433f', 0, 0.062, 0, Math.PI / 2);
    p.add(new THREE.CylinderGeometry(0.038, 0.038, 0.004, 24), '#f6f1e2', 0, 0.062, 0.02, Math.PI / 2);
    p.box(-0.002, 0.002, 0.06, 0.09, 0.022, 0.024, '#222222');
    p.box(-0.002, 0.018, 0.06, 0.064, 0.022, 0.024, '#222222');
    for (const s of [-1, 1]) {
      p.add(new THREE.SphereGeometry(0.022, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#e7c558', 0.03 * s, 0.105, 0, 0, 0, -s * 0.55);
      p.cyl(0.028 * s, 0, 0.022, 0, 0.006, '#e7c558', 0.006, 8);
    }
  } },
  waterGlass: { r: 0.036, h: 0.125, value: 50, sound: 'glass', breaks: true, clear: true, splash: '#8fd0f5', name: 'glass of water', build: (p) => {
    p.add(lathe([[0, 0], [0.028, 0], [0.037, 0.125], [0.033, 0.125], [0.026, 0.008], [0, 0.008]]), '#cfeaff');
    p.cyl(0, 0.008, 0.085, 0, 0.026, '#7cc4f0', 0.031, 18);
  } },
  jewelBox: { r: 0.07, h: 0.075, value: 45, sound: 'wood', name: 'jewellery box', build: (p) => {
    p.box(-0.07, 0.07, 0, 0.055, -0.045, 0.045, '#8c4668', 0.01);
    p.box(-0.072, 0.072, 0.055, 0.075, -0.047, 0.047, '#a5567d', 0.008);
    p.ball(0, 0.05, 0.048, 0.008, '#e7c558');
  } },
  slipper: { r: 0.075, h: 0.055, value: 5, sound: 'soft', name: 'slipper', build: (p, c = '#e58a86') => {
    p.box(-0.045, 0.045, 0, 0.018, -0.1, 0.1, '#7a4a62', 0.008);
    p.ball(0, 0.02, 0.04, 0.048, c, 1, 0.75, 1.2);
    p.ball(0, 0.052, 0.035, 0.017, '#fbeee8');
  } },
  monstera: { r: 0.17, h: 0.78, value: 150, sound: 'ceramic', tall: 4, soil: true, name: 'monstera', build: (p) => {
    p.cyl(0, 0, 0.26, 0, 0.11, '#d9d3c4', 0.15, 22);
    p.cyl(0, 0.26, 0.268, 0, 0.138, '#4a3124');
    const r = seeded(21);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + r(), y = 0.42 + i * 0.032, reach = 0.08 + r() * 0.1;
      p.add(new THREE.CylinderGeometry(0.006, 0.008, y - 0.2, 5), '#2f7254', Math.sin(a) * reach * 0.45, (y + 0.24) / 2, Math.cos(a) * reach * 0.45, Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15);
      p.add(new THREE.SphereGeometry(0.095 + r() * 0.035, 12, 8).scale(0.85, 0.1, 1), i % 2 ? '#3f9a68' : '#2f7a54', Math.sin(a) * reach, y, Math.cos(a) * reach, 0.35 + r() * 0.35, a, 0);
    }
  } },
  bookTower: { r: 0.14, h: 0.56, value: 120, sound: 'wood', tall: 2, name: 'book tower', build: (p) => {
    const cols = ['#d8695c', '#2f8a86', '#2d3d66', '#d9992f', '#7fa38a', '#8c4668', '#4a69b8'];
    const r = seeded(8);
    let y = 0;
    for (let i = 0; i < 12 && y < 0.55; i++) {
      const h = 0.035 + r() * 0.022, w = 0.19 + r() * 0.07;
      p.add(new THREE.BoxGeometry(w, h, w * 0.74), cols[i % cols.length], (r() - 0.5) * 0.03, y + h / 2, (r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.7);
      p.add(new THREE.BoxGeometry(w * 0.96, h * 0.7, w * 0.76), '#f4ead6', (r() - 0.5) * 0.02, y + h / 2, 0.004, 0, 0);
      y += h;
    }
  } },
  cucumber: { r: 0.075, h: 0.06, value: 0, sound: 'soft', flat: true, name: 'cucumber', build: (p) => {
    p.add(new THREE.CapsuleGeometry(0.03, 0.17, 6, 14), '#3f8a3a', 0, 0.03, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 14; i++) p.ball(-0.08 + i * 0.012, 0.03 + Math.sin(i * 2.3) * 0.027, Math.cos(i * 2.3) * 0.027, 0.004, '#8fc46a');
  } },
};

const SHARDS = 280;
const UP = new THREE.Vector3(0, 1, 0);

export class PropSystem {
  constructor(world, events) {
    this.world = world;
    this.events = events;
    this.group = new THREE.Group();
    this.props = [];
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.clearMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.62, emissive: '#1c2a3c' });
    for (const s of world.spawns) this.add(s.type, s.x, s.y, s.z, s);
    this.initShards();
    this.puddles = [];
  }

  add(type, x, y, z, opts = {}) {
    const def = PROP_TYPES[type];
    const piece = new Piece();
    def.build(piece, opts.color, opts);
    const mesh = piece.mesh(def.clear ? this.clearMaterial : this.material);
    // The geometry is built from its base; rotate around the middle instead.
    mesh.geometry.translate(0, -def.h / 2, 0);
    mesh.castShadow = !def.clear;
    mesh.receiveShadow = false;
    const prop = {
      type, def, mesh, color: opts.color, opts,
      pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(),
      home: new THREE.Vector3(x, y, z), rot: opts.rot || 0,
      state: 'rest', hp: def.tall || (def.heavy ? 2 : 1), spin: new THREE.Vector3(), wobble: 0, wobbleDir: new THREE.Vector3(),
      fallFrom: y, scored: false, angle: 0,
    };
    this.group.add(mesh);
    this.props.push(prop);
    this.place(prop);
    return prop;
  }

  remove(prop) {
    this.group.remove(prop.mesh);
    prop.mesh.geometry.dispose();
    this.props.splice(this.props.indexOf(prop), 1);
  }

  place(prop) {
    prop.mesh.position.set(prop.pos.x, prop.pos.y + prop.def.h / 2, prop.pos.z);
    prop.mesh.quaternion.setFromAxisAngle(UP, prop.rot);
    prop.mesh.visible = true;
  }

  reset() {
    for (let i = this.props.length - 1; i >= 0; i--) {
      const p = this.props[i];
      if (p.temporary) { this.remove(p); continue; }
      p.pos.copy(p.home);
      p.vel.set(0, 0, 0);
      p.state = 'rest';
      p.hp = p.def.tall || (p.def.heavy ? 2 : 1);
      p.wobble = 0;
      p.angle = 0;
      p.scored = false;
      p.eyeContact = false;
      p.fallFrom = p.home.y;
      p.landedAt = null;
      this.place(p);
      if (p.opts.light) this.world.setLamp(p.opts.light, true);
    }
    for (const s of this.shards) s.alive = false;
    this.shardMesh.count = 0;
    for (const pud of this.puddles) this.group.remove(pud.mesh);
    this.puddles = [];
  }

  find(type) {
    return this.props.find((p) => p.type === type && p.state !== 'broken');
  }

  /** Highest surface beneath a point, no higher than `from`. */
  supportAt(x, z, from) {
    let best = 0, on = null;
    for (const c of this.world.colliders) {
      if (c.off || c.max.y <= best || c.max.y > from) continue;
      if (x < c.min.x || x > c.max.x || z < c.min.z || z > c.max.z) continue;
      best = c.max.y;
      on = c;
    }
    return { y: best, on };
  }

  wallAt(x, y0, y1, z, r) {
    for (const c of this.world.colliders) {
      if (c.off || c.max.y <= y0 || c.min.y >= y1) continue;
      if (x > c.min.x - r && x < c.max.x + r && z > c.min.z - r && z < c.max.z + r) return c;
    }
    return null;
  }

  /** The direction in which a prop on a ledge can be pushed off soonest. */
  edgeDirection(prop) {
    const { x, y, z } = prop.pos;
    const under = this.supportAt(x, z, y + 0.03).on;
    if (!under || y < 0.2) return null;
    const options = [
      [x - under.min.x, -1, 0], [under.max.x - x, 1, 0],
      [z - under.min.z, 0, -1], [under.max.z - z, 0, 1],
    ].sort((a, b) => a[0] - b[0]);
    for (const [dist, dx, dz] of options) {
      const ox = x + dx * (dist + 0.09), oz = z + dz * (dist + 0.09);
      if (this.wallAt(ox, y + 0.02, y + Math.min(prop.def.h, 0.12), oz, 0.01)) continue;
      if (this.supportAt(ox, oz, y + 0.03).y > y - 0.2) continue;
      return { dir: new THREE.Vector3(dx, 0, dz), dist };
    }
    return null;
  }

  /** The best thing for a paw to hit: close, in front and level with the cat. */
  target(pos, yaw, reach = 0.46) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let best = null, score = Infinity;
    for (const p of this.props) {
      if (p.state === 'broken' || p.state === 'carried' || p.state === 'tipping') continue;
      if (p.def.tall && p.state === 'down') continue;
      const dy = p.pos.y - pos.y;
      if (dy < -0.14 || dy > 0.42) continue;
      const dx = p.pos.x - pos.x, dz = p.pos.z - pos.z;
      const d = Math.hypot(dx, dz);
      const edge = d - p.def.r;
      if (edge > reach) continue;
      const facing = d > 0.001 ? (dx * fx + dz * fz) / d : 1;
      if (facing < 0.25 && d > 0.16) continue;
      const s = edge + (1 - facing) * 0.25 + Math.abs(dy) * 0.3;
      if (s < score) { score = s; best = p; }
    }
    return best;
  }

  /** Apply a paw (or a body) to a prop. */
  hit(prop, dir, power, by = 'paw') {
    if (prop.state === 'broken' || prop.state === 'carried' || prop.state === 'tipping') return;
    const d = prop.def;
    if (d.tall) {
      if (prop.state === 'down') return;
      prop.hp -= power;
      prop.wobble = 0.5;
      prop.wobbleDir.set(dir.x, 0, dir.z).normalize();
      this.events.emit('propHit', { prop, by });
      if (prop.hp <= 0) {
        prop.state = 'tipping';
        prop.angle = 0.06;
        prop.angleVel = 0.5;
      }
      return;
    }
    let speed = d.rolls ? 1.7 : d.flat ? 0.95 : 0.9;
    if (d.heavy && power < 2) {
      prop.hp -= power;
      if (prop.hp > 0) {
        speed = 0.32;
        prop.wobble = 0.35;
        prop.wobbleDir.set(dir.x, 0, dir.z);
      } else speed = 0.9;
    }
    speed *= 0.75 + power * 0.25;
    prop.vel.set(dir.x * speed, prop.vel.y, dir.z * speed);
    if (prop.state === 'down') prop.state = 'rest';
    if (by === 'paw') this.events.emit('propHit', { prop, by });
  }

  update(dt, cat) {
    for (const p of this.props) {
      if (p.state === 'broken' || p.state === 'carried') continue;
      if (p.state === 'tipping') { this.tip(p, dt); continue; }
      if (p.state === 'fall') this.fall(p, dt);
      else this.slide(p, dt);
      if (p.wobble > 0) {
        p.wobble = Math.max(0, p.wobble - dt * 0.9);
        const tilt = Math.sin(p.wobble * 34) * p.wobble * 0.35;
        const axis = (this.axis ||= new THREE.Vector3()).set(p.wobbleDir.z, 0, -p.wobbleDir.x);
        if (p.state !== 'down') p.mesh.quaternion.setFromAxisAngle(axis, tilt).multiply((this.q ||= new THREE.Quaternion()).setFromAxisAngle(UP, p.rot));
      }
    }
    if (cat) this.bump(cat);
    this.dominoes();
    this.updateShards(dt);
    for (const pud of this.puddles) {
      pud.t += dt;
      const s = Math.min(1, pud.t * 3);
      pud.mesh.scale.setScalar(pud.size * (0.3 + 0.7 * s));
    }
  }

  /** Walking into things nudges them, so tables are never safe. */
  bump(cat) {
    const speed = Math.hypot(cat.vel.x, cat.vel.z);
    if (speed < 0.3) return;
    const fx = Math.sin(cat.yaw), fz = Math.cos(cat.yaw);
    const nose = { x: cat.pos.x + fx * 0.14, z: cat.pos.z + fz * 0.14 };
    for (const p of this.props) {
      if (p.state === 'broken' || p.state === 'carried' || p.state === 'tipping' || p.state === 'fall') continue;
      const dy = p.pos.y - cat.pos.y;
      if (dy < -0.08 || dy > 0.2) continue;
      for (const c of [nose, cat.pos]) {
        const dx = p.pos.x - c.x, dz = p.pos.z - c.z;
        const d = Math.hypot(dx, dz);
        const min = p.def.r + 0.08;
        if (d >= min || d < 0.001) continue;
        const nx = dx / d, nz = dz / d;
        if (nx * cat.vel.x + nz * cat.vel.z <= 0) continue;
        if (p.def.tall) {
          if (cat.zooming && speed > 2) this.hit(p, { x: nx, z: nz }, p.def.tall, 'body');
          else if (p.wobble <= 0 && p.state !== 'down') { p.wobble = 0.22; p.wobbleDir.set(nx, 0, nz); }
          continue;
        }
        const push = speed * (p.def.heavy ? 0.22 : p.def.rolls ? 1.15 : 0.55);
        const current = p.vel.x * nx + p.vel.z * nz;
        if (current >= push) continue;
        p.vel.x += nx * (push - current);
        p.vel.z += nz * (push - current);
        if (p.state === 'down') p.state = 'rest';
        if (!p.touchCool || p.touchCool < performance.now()) {
          p.touchCool = performance.now() + 500;
          this.events.emit('propHit', { prop: p, by: 'body' });
        }
        break;
      }
    }
  }

  dominoes() {
    for (const a of this.props) {
      if (a.state !== 'rest' && a.state !== 'down') continue;
      const speed = Math.hypot(a.vel.x, a.vel.z);
      if (speed < 0.18) continue;
      for (const b of this.props) {
        if (a === b || (b.state !== 'rest' && b.state !== 'down') || b.def.tall || Math.abs(a.pos.y - b.pos.y) > 0.06) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        if (d >= a.def.r + b.def.r || d < 0.001) continue;
        const nx = dx / d, nz = dz / d;
        const approach = a.vel.x * nx + a.vel.z * nz - (b.vel.x * nx + b.vel.z * nz);
        if (approach <= 0) continue;
        b.vel.x += nx * approach * 0.85;
        b.vel.z += nz * approach * 0.85;
        a.vel.x -= nx * approach * 0.6;
        a.vel.z -= nz * approach * 0.6;
        if (a.eyeContact) b.eyeContact = true;
        this.events.emit('clink', { a, b });
      }
    }
  }

  slide(p, dt) {
    let speed = Math.hypot(p.vel.x, p.vel.z);
    if (speed < 0.012) { p.vel.set(0, 0, 0); return; }
    const d = p.def;
    const friction = d.rolls ? 0.55 : 1.7;
    const next = Math.max(0, speed - friction * dt);
    p.vel.x *= next / speed;
    p.vel.z *= next / speed;
    const nx = p.pos.x + p.vel.x * dt, nz = p.pos.z + p.vel.z * dt;
    const wall = this.wallAt(nx, p.pos.y + 0.015, p.pos.y + Math.max(0.03, d.h * 0.7), nz, d.r * 0.7);
    if (wall && !this.wallAt(p.pos.x, p.pos.y + 0.015, p.pos.y + Math.max(0.03, d.h * 0.7), p.pos.z, d.r * 0.7)) {
      p.vel.multiplyScalar(-0.45);
      return;
    }
    p.pos.x = nx;
    p.pos.z = nz;
    if (d.rolls) {
      const axis = (this.axis ||= new THREE.Vector3()).set(p.vel.z, 0, -p.vel.x).normalize();
      p.mesh.quaternion.premultiply((this.q ||= new THREE.Quaternion()).setFromAxisAngle(axis, (next * dt) / d.r));
    }
    p.mesh.position.x = nx;
    p.mesh.position.z = nz;
    // Over the edge?
    if (this.supportAt(nx, nz, p.pos.y + 0.03).y < p.pos.y - 0.025) {
      p.state = 'fall';
      p.fallFrom = p.pos.y;
      speed = Math.hypot(p.vel.x, p.vel.z);
      // A minimum speed carries it clear of the ledge.
      const k = Math.max(speed, 0.42) / (speed || 1);
      p.vel.x *= k;
      p.vel.z *= k;
      const len = Math.hypot(p.vel.x, p.vel.z) || 1;
      p.spin.set(p.vel.z / len, rand(-0.2, 0.2), -p.vel.x / len).multiplyScalar(rand(4, 8));
      this.events.emit('propFall', { prop: p });
    }
  }

  fall(p, dt) {
    const prevY = p.pos.y;
    p.vel.y -= 8.5 * dt;
    const nx = p.pos.x + p.vel.x * dt, nz = p.pos.z + p.vel.z * dt;
    if (this.wallAt(nx, p.pos.y + 0.03, p.pos.y + p.def.h * 0.6, nz, p.def.r * 0.4)) {
      p.vel.x *= -0.3;
      p.vel.z *= -0.3;
    } else {
      p.pos.x = nx;
      p.pos.z = nz;
    }
    p.pos.y += p.vel.y * dt;
    const rate = p.spin.length();
    if (rate > 0.01) p.mesh.quaternion.premultiply((this.q ||= new THREE.Quaternion()).setFromAxisAngle((this.axis ||= new THREE.Vector3()).copy(p.spin).divideScalar(rate), rate * dt));
    p.mesh.position.set(p.pos.x, p.pos.y + p.def.h / 2, p.pos.z);
    const ground = this.supportAt(p.pos.x, p.pos.z, prevY + 0.02);
    if (p.pos.y <= ground.y) this.land(p, ground);
  }

  land(p, ground) {
    const d = p.def;
    const impact = -p.vel.y;
    const drop = p.fallFrom - ground.y;
    p.pos.y = ground.y;
    const first = p.landedAt === null || p.landedAt === undefined;
    p.landedAt = ground.y;
    if (d.breaks && drop > 0.3) {
      p.state = 'broken';
      p.mesh.visible = false;
      this.shatter(p);
      if (p.opts.light) this.world.setLamp(p.opts.light, false);
      this.events.emit('propLanded', { prop: p, drop, broke: true, impact });
      return;
    }
    if (impact > 0.9 && (d.bouncy || drop > 0.3) && !p.bounced) {
      p.bounced = true;
      p.vel.y = impact * (d.bouncy ? 0.55 : 0.2);
      p.vel.x *= 0.7;
      p.vel.z *= 0.7;
      p.fallFrom = ground.y;
      this.events.emit('propLanded', { prop: p, drop, broke: false, impact, first });
      return;
    }
    p.bounced = false;
    p.vel.y = 0;
    p.vel.x *= 0.35;
    p.vel.z *= 0.35;
    p.state = 'rest';
    const q = (this.q ||= new THREE.Quaternion());
    if (!d.rolls) {
      if (d.flat || drop < 0.18) {
        p.mesh.quaternion.setFromAxisAngle(UP, p.rot);
        p.mesh.position.y = p.pos.y + d.h / 2;
      } else {
        // Come to rest on its side.
        p.rot = Math.atan2(p.spin.x, p.spin.z) || p.rot;
        p.mesh.quaternion.setFromAxisAngle(UP, p.rot).multiply(q.setFromAxisAngle((this.axis ||= new THREE.Vector3()).set(0, 0, 1), Math.PI / 2));
        p.mesh.position.y = p.pos.y + Math.min(d.r, d.h / 2);
        p.state = 'down';
      }
    } else p.mesh.position.y = p.pos.y + d.h / 2;
    p.fallFrom = ground.y;
    if (p.opts.light && drop > 0.3) this.world.setLamp(p.opts.light, false);
    if (drop > 0.08) this.events.emit('propLanded', { prop: p, drop, broke: false, impact, first });
  }

  tip(p, dt) {
    p.angleVel += Math.sin(p.angle) * 11 * dt;
    p.angle += p.angleVel * dt;
    const done = p.angle >= Math.PI / 2 - 0.08;
    if (done) p.angle = Math.PI / 2 - 0.08;
    const dir = p.wobbleDir;
    const axis = (this.axis ||= new THREE.Vector3()).set(dir.z, 0, -dir.x);
    const q = (this.q ||= new THREE.Quaternion()).setFromAxisAngle(axis, p.angle);
    // Pivot about the leading edge of the base.
    const pivot = (this.pivot ||= new THREE.Vector3()).set(p.pos.x + dir.x * p.def.r * 0.6, p.pos.y, p.pos.z + dir.z * p.def.r * 0.6);
    const centre = (this.centre ||= new THREE.Vector3()).set(p.pos.x, p.pos.y + p.def.h / 2, p.pos.z).sub(pivot).applyQuaternion(q).add(pivot);
    p.mesh.position.copy(centre);
    p.mesh.quaternion.copy(q);
    if (done) {
      p.state = 'down';
      p.wobble = 0;
      const tip = p.def.h * 0.75;
      const at = new THREE.Vector3(p.pos.x + dir.x * tip, p.pos.y, p.pos.z + dir.z * tip);
      if (p.def.soil) this.spill(at, '#4a3124', 0.24);
      this.burst(at.setY(0.08), p.type === 'monstera' ? '#3a2a1e' : '#d8695c', 26, 1.3, 0.022);
      this.events.emit('propLanded', { prop: p, drop: 0.6, broke: p.type === 'monstera', impact: 2.5, toppled: true, first: true });
    }
  }

  initShards() {
    this.shards = Array.from({ length: SHARDS }, () => ({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3(), size: 0.02 }));
    this.shardMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshLambertMaterial({ color: '#ffffff' }), SHARDS);
    this.shardMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SHARDS * 3).fill(1), 3);
    this.shardMesh.frustumCulled = false;
    this.shardMesh.castShadow = true;
    this.shardMesh.count = 0;
    this.group.add(this.shardMesh);
    this.nextShard = 0;
  }

  burst(at, color, count, speed = 1, size = 0.02) {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const idx = this.nextShard;
      this.nextShard = (this.nextShard + 1) % SHARDS;
      const s = this.shards[idx];
      s.alive = true;
      s.moving = true;
      s.placed = false;
      s.pos.copy(at).add({ x: rand(-0.02, 0.02), y: rand(0, 0.03), z: rand(-0.02, 0.02) });
      s.vel.set(rand(-1, 1), rand(0.4, 1.8), rand(-1, 1)).multiplyScalar(speed * 0.8);
      s.rot.set(rand(0, 6), rand(0, 6), rand(0, 6));
      s.spin.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
      s.size = size * rand(0.45, 1.25);
      this.shardMesh.setColorAt(idx, c);
      this.shardMesh.count = Math.max(this.shardMesh.count, idx + 1);
    }
    this.shardMesh.instanceColor.needsUpdate = true;
  }

  shatter(p) {
    const d = p.def;
    const at = p.pos.clone().setY(p.pos.y + 0.02);
    const color = d.clear ? '#d5eeff' : p.color || { plate: '#f4f1ea', dogFigurine: '#f3efe6', frame: '#e7c558', snowglobe: '#cdeaff', smallPlant: '#c2643d' }[p.type] || '#d8d4cc';
    this.burst(at, color, d.r > 0.06 ? 26 : 17, 1.05, Math.min(0.032, d.r * 0.42));
    if (d.splash) {
      this.spill(at, d.splash, 0.19, 0.55);
      this.events.emit('splash', { at });
    }
    if (d.soil) this.spill(at, '#4a3124', 0.13);
    if (p.type === 'snowglobe') this.burst(at, '#ffffff', 30, 0.9, 0.006);
    if (p.type === 'fruitBowl') for (const c of ['#f59a2f', '#d8433f', '#9ec94a']) this.burst(at, c, 3, 0.8, 0.035);
    if (p.opts.flowers) this.burst(at, '#ff6f91', 8, 0.9, 0.022);
  }

  spill(at, color, size, opacity = 0.85) {
    this.puddleGeo ||= (() => {
      const g = new THREE.CircleGeometry(1, 28);
      const p = g.attributes.position;
      for (let i = 1; i < p.count; i++) {
        const a = Math.atan2(p.getY(i), p.getX(i));
        const k = 0.8 + Math.sin(a * 3) * 0.13 + Math.sin(a * 7 + 1) * 0.08;
        p.setXY(i, p.getX(i) * k, p.getY(i) * k);
      }
      g.rotateX(-Math.PI / 2);
      return g;
    })();
    const mesh = new THREE.Mesh(this.puddleGeo, new THREE.MeshLambertMaterial({ color, transparent: true, opacity, depthWrite: false }));
    mesh.position.set(at.x, this.supportAt(at.x, at.z, at.y + 0.05).y + 0.012 + this.puddles.length * 0.0003, at.z);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.puddles.push({ mesh, size, t: 0 });
    if (this.puddles.length > 14) this.group.remove(this.puddles.shift().mesh);
  }

  updateShards(dt) {
    const m = (this.m ||= new THREE.Matrix4());
    const q = (this.sq ||= new THREE.Quaternion());
    const s = (this.ss ||= new THREE.Vector3());
    let dirty = false;
    for (let i = 0; i < this.shardMesh.count; i++) {
      const p = this.shards[i];
      if (!p.alive) continue;
      if (p.moving) {
        p.vel.y -= 8.5 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.rot.x += p.spin.x * dt;
        p.rot.y += p.spin.y * dt;
        p.rot.z += p.spin.z * dt;
        p.pos.x = clamp(p.pos.x, -5.9, 5.9);
        p.pos.z = clamp(p.pos.z, -4.9, 4.9);
        const ground = this.supportAt(p.pos.x, p.pos.z, p.pos.y - p.vel.y * dt + 0.02).y + p.size * 0.35;
        if (p.pos.y <= ground && p.vel.y < 0) {
          p.pos.y = ground;
          if (p.vel.y > -0.7) p.moving = false;
          p.vel.y *= -0.3;
          p.vel.x *= 0.55;
          p.vel.z *= 0.55;
          p.spin.multiplyScalar(0.5);
        }
        dirty = true;
      } else if (p.placed) continue;
      p.placed = !p.moving;
      this.shardMesh.setMatrixAt(i, m.compose(p.pos, q.setFromEuler(p.rot), s.setScalar(p.size)));
      dirty = true;
    }
    if (dirty) this.shardMesh.instanceMatrix.needsUpdate = true;
  }
}
