// Coat markings and shell fur. Markings are computed per pixel from each
// vertex's position in the rest pose, so they stay put while the cat moves.
import * as THREE from 'three';

export const COATS = [
  { id: 'ginger', name: 'Marmalade', base: '#d9822f', dark: '#9c4a14', light: '#f7e3c2', nose: '#e58a86', iris: '#b8c93a', pattern: 0 },
  { id: 'tabby', name: 'Mackerel', base: '#8d8175', dark: '#3f362f', light: '#e8dfd2', nose: '#c9766f', iris: '#93bf4a', pattern: 0 },
  { id: 'tuxedo', name: 'Black Tie', base: '#2b2a31', dark: '#2b2a31', light: '#f2eee6', nose: '#d98a8a', iris: '#e3b52e', pattern: 1 },
  { id: 'calico', name: 'Patchwork', base: '#f3ead9', dark: '#33291f', light: '#d97e2c', nose: '#e79a94', iris: '#7fb567', pattern: 2 },
  { id: 'void', name: 'The Void', base: '#1a171f', dark: '#141118', light: '#242029', nose: '#3a2b33', iris: '#f4c22b', pattern: 3 },
  { id: 'siamese', name: 'Point Taken', base: '#eadcc4', dark: '#4a352b', light: '#f6eee0', nose: '#7b5550', iris: '#54a7e8', pattern: 4 },
];

const GLSL = /* glsl */`
uniform vec3 uBase;
uniform vec3 uDark;
uniform vec3 uLight;
uniform vec3 uPink;
uniform float uPattern;
uniform float uShell;
uniform vec3 uRim;
varying vec3 vRest;
varying float vRegion;

float catHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float catNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(catHash(i), catHash(i + vec3(1,0,0)), f.x), mix(catHash(i + vec3(0,1,0)), catHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(catHash(i + vec3(0,0,1)), catHash(i + vec3(1,0,1)), f.x), mix(catHash(i + vec3(0,1,1)), catHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}

vec3 catCoat(vec3 p) {
  float ax = abs(p.x);
  float n = catNoise(p * 38.0);
  float muzzle = 1.0 - smoothstep(0.030, 0.042, length((p - vec3(0.0, 0.303, 0.272)) * vec3(0.85, 1.25, 0.9)) + (n - 0.5) * 0.008);
  float chin = 1.0 - smoothstep(0.018, 0.028, length(p - vec3(0.0, 0.29, 0.245)));
  float bib = 1.0 - smoothstep(0.052, 0.07, length((p - vec3(0.0, 0.212, 0.152)) * vec3(1.45, 0.72, 0.9)) + (n - 0.5) * 0.016);
  float socks = 1.0 - smoothstep(0.052, 0.062, p.y + (n - 0.5) * 0.012);
  float tailDist = length(p - vec3(0.0, 0.47, -0.316));
  float tailTip = 1.0 - smoothstep(0.038, 0.05, tailDist + (n - 0.5) * 0.012);
  float belly = (1.0 - smoothstep(0.158, 0.185, p.y)) * (1.0 - smoothstep(0.035, 0.055, ax)) * step(-0.09, p.z) * step(p.z, 0.09);
  float onTail = step(p.z, -0.185) * step(0.2, p.y);
  float onHead = smoothstep(0.125, 0.165, p.z) * smoothstep(0.27, 0.29, p.y);
  float onLeg = 1.0 - smoothstep(0.15, 0.175, p.y);

  vec3 col = uBase;
  if (uPattern < 0.5) {
    // Mackerel tabby: broken vertical stripes, leg rings, tail rings, forehead M.
    float wob = catNoise(p * 24.0);
    float body = smoothstep(0.15, 0.7, sin(p.z * 112.0 + wob * 4.2 + ax * 26.0)) * smoothstep(0.17, 0.235, p.y);
    float spine = (1.0 - smoothstep(0.008, 0.022, ax)) * smoothstep(0.27, 0.31, p.y) * step(p.z, 0.1) * (1.0 - onTail);
    float legs = smoothstep(0.35, 0.8, sin(p.y * 165.0 + wob * 2.5)) * onLeg * step(0.06, p.y);
    float tail = smoothstep(-0.1, 0.45, sin((p.y - p.z) * 135.0 + wob * 1.5));
    float brow = smoothstep(0.5, 0.85, sin(p.x * 205.0 + 1.5708 + sin(p.y * 90.0) * 0.6)) * smoothstep(0.358, 0.376, p.y) * (1.0 - smoothstep(0.038, 0.05, ax));
    float cheek = smoothstep(0.55, 0.85, sin((p.y + ax * 0.35) * 310.0)) * smoothstep(0.044, 0.056, ax) * step(p.y, 0.355);
    float headStripes = max(brow, cheek);
    float stripes = mix(max(body, legs), headStripes, onHead);
    stripes = mix(stripes, tail, onTail);
    stripes = max(stripes, spine);
    col = mix(uBase, uDark, stripes * 0.92);
    col = mix(col, uBase * 1.18, smoothstep(0.55, 0.9, catNoise(p * 16.0)) * 0.3);
    col = mix(col, uLight, max(max(muzzle, chin), max(max(bib, belly), max(socks, tailTip))));
  } else if (uPattern < 1.5) {
    float blaze = (1.0 - smoothstep(0.006, 0.02, ax + max(0.0, p.y - 0.34) * 0.45)) * onHead * step(0.24, p.z);
    col = mix(uBase, uLight, max(max(muzzle, chin), max(max(bib, belly), max(socks, max(tailTip, blaze)))));
  } else if (uPattern < 2.5) {
    float a = catNoise(p * 13.0 + vec3(3.1, 1.7, 9.2));
    float b = catNoise(p * 15.0 + vec3(7.4, 5.9, 2.3));
    col = mix(col, uLight, smoothstep(0.52, 0.56, a));
    col = mix(col, uDark, smoothstep(0.57, 0.61, b));
    col = mix(col, uBase, max(max(muzzle, chin), max(bib, max(belly, socks))));
  } else if (uPattern < 3.5) {
    col = mix(uBase, uLight, catNoise(p * 30.0) * 0.6);
  } else {
    float mask = 1.0 - smoothstep(0.045, 0.085, length((p - vec3(0.0, 0.318, 0.282)) * vec3(1.0, 0.9, 0.8)));
    float ears = smoothstep(0.378, 0.398, p.y) * step(0.14, p.z);
    float paws = 1.0 - smoothstep(0.075, 0.13, p.y);
    float tail = onTail * smoothstep(0.24, 0.3, p.y - p.z * 0.35);
    float points = clamp(max(mask, max(ears, max(paws, tail))), 0.0, 1.0);
    col = mix(uBase, uDark, points);
  }
  if (vRegion > 0.5) col = mix(col, uPink, clamp(vRegion - 0.5, 0.0, 0.5) * 1.6);
  return col;
}
`;

/**
 * One material per fur layer. They share every uniform except the layer
 * height, so changing the coat or puffing the tail updates all of them.
 */
export function makeCoatMaterial(shared, shell) {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const shellUniform = { value: shell };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, { uShell: shellUniform });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aFur;
attribute float aTail;
attribute float aRegion;
attribute vec3 aRest;
uniform float uShell;
uniform float uPuff;
varying vec3 vRest;
varying float vRegion;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = aRest;
vRegion = aRegion;
float furLen = aFur * (1.0 + uPuff * (aTail * 1.8 + 0.4));
transformed += normal * furLen * uShell;
transformed.y -= furLen * uShell * uShell * 0.4;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uShell > 0.0) {
  vec3 q = vRest * 430.0;
  vec3 f = fract(q) - 0.5;
  float h = catHash(floor(q));
  if (h < uShell * 0.82 || dot(f, f) > 0.52 * (1.0 - uShell * 0.55)) discard;
}
diffuseColor.rgb = catCoat(vRest) * mix(0.88, 1.16, uShell);`)
      .replace('#include <opaque_fragment>', `float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.4);
outgoingLight += uRim * rim * (0.28 + diffuseColor.rgb * 0.9);
outgoingLight += diffuseColor.rgb * 0.13;
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'cat-coat';
  return material;
}
