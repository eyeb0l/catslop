// Shared materials. Everything in the scene goes through `patch`, which adds
// the game's lighting trick: a top-down map of lamp light, ground occlusion and
// terrain height, plus six expanding circles that say which parts of town have
// power. One texture fetch replaces a couple of hundred point lights.
import * as THREE from 'three';

export const MAP_HALF = 104; // world units covered by the light map, each way from the centre
export const HEIGHT_RANGE = 48;

const blank = new THREE.DataTexture(new Uint8Array([0, 255, 0, 255]), 1, 1);
blank.needsUpdate = true;

export const U = {
  uTime: { value: 0 },
  uDist: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -10, 0)) }, // x, z, radius, wavefront flash
  uMap: { value: blank },
  uLamp: { value: 0.5 },   // lamp brightness for the time of day
  uDim: { value: 0.3 },    // how drained the unpowered parts look
  uWind: { value: 1 },
  uPlayer: { value: new THREE.Vector3() },
};

export const LIT_GLSL = /* glsl */`
uniform vec4 uDist[6];
float litAt(vec2 p) {
  float l = 0.;
  for (int i = 0; i < 6; i++) l = max(l, 1. - smoothstep(uDist[i].z - 6., uDist[i].z, distance(p, uDist[i].xy)));
  return l;
}
float waveAt(vec2 p) {
  float l = 0.;
  for (int i = 0; i < 6; i++) { float d = distance(p, uDist[i].xy) - uDist[i].z; l += uDist[i].w * exp(-d * d * .12); }
  return l;
}`;

/**
 * opts.rim     fuzzy fresnel light, for fur and foliage
 * opts.glow    geometry has an `aGlow` attribute (windows, lanterns)
 * opts.vivid   never drained of colour, for cats and what they carry
 * opts.sway    vertices bend in the wind by their height (grass, wheat)
 */
export function patch(mat, opts = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uDist: U.uDist, uMap: U.uMap, uLamp: U.uLamp, uDim: U.uDim, uWind: U.uWind, uPlayer: U.uPlayer });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform float uTime; uniform float uWind; uniform vec3 uPlayer;
        ${opts.glow ? 'attribute float aGlow; varying float vGlow;' : ''}`)
      .replace('#include <project_vertex>', `
        ${opts.glow ? 'vGlow = aGlow;' : ''}
        ${opts.sway ? `
        vec3 ip = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
        float bend = transformed.y * transformed.y * ${opts.sway.toFixed(3)};
        float gust = sin(uTime * 1.7 + ip.x * .22 + ip.z * .17) * .6 + sin(uTime * 3.1 + ip.x * .7 - ip.z * .5) * .3 + .35;
        vec3 away = ip - uPlayer; float ad = length(away.xz);
        float push = (1. - smoothstep(.3, 1.6, ad)) * step(abs(away.y), 1.6);
        vec2 off = vec2(gust, gust * .5) * uWind * bend + (ad > .001 ? away.xz / ad : vec2(0.)) * push * transformed.y * .8;
        // stalks between the camera and the cat duck out of the way
        vec2 cp = uPlayer.xz - cameraPosition.xz, ci = ip.xz - cameraPosition.xz; float cl = dot(cp, cp);
        float duck = (1. - smoothstep(.5, 1.7, length(ci - cp * clamp(dot(ci, cp) / max(cl, .01), 0., 1.)))) * step(cl, 200.) * step(abs(away.y), 4.);` : ''}
        vec4 mvPosition = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        ${opts.sway ? 'mvPosition.xz += off; mvPosition.y -= max(push * .35, duck * .74) * transformed.y;' : ''}
        vec4 wp4 = modelMatrix * mvPosition; vWP = wp4.xyz;
        mvPosition = viewMatrix * wp4;
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform sampler2D uMap; uniform float uLamp; uniform float uDim; uniform float uTime;
        ${opts.glow ? 'varying float vGlow;' : ''}
        ${LIT_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 mp = texture2D(uMap, vWP.xz / ${(MAP_HALF * 2).toFixed(1)} + .5).rgb;
        float lit = litAt(vWP.xz);
        float above = max(0., vWP.y - mp.b * ${HEIGHT_RANGE.toFixed(1)});
        diffuseColor.rgb *= mix(1., mp.g, exp(-above * .9));
        float grey = dot(diffuseColor.rgb, vec3(.3, .5, .2));
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(grey) * vec3(.92, .96, 1.12), uDim * ${opts.vivid ? '.0' : '1.'}), diffuseColor.rgb, lit);`)
      .replace('#include <normal_fragment_begin>', opts.sway ? 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;' : '#include <normal_fragment_begin>')
      .replace('#include <opaque_fragment>', `
        outgoingLight += diffuseColor.rgb * mix(vec3(1., .5, .16), vec3(1., .74, .42), mp.r) * mp.r * lit * uLamp * 1.25 * exp(-above * .2);
        outgoingLight += vec3(1., .8, .4) * waveAt(vWP.xz) * .9 * (diffuseColor.rgb + .15);
        ${opts.glow ? 'outgoingLight = mix(outgoingLight, vec3(1.15, .47, .07) * (.5 + uLamp * .5) * (.75 + .35 * vGlow), clamp(vGlow * 1.4, 0., 1.) * lit);' : ''}
        ${opts.rim ? `{ float f = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.6);
          outgoingLight += f * ${opts.rim.toFixed(2)} * (diffuseColor.rgb * .7 + .3) * (reflectedLight.indirectDiffuse + reflectedLight.directDiffuse * .35) / max(diffuseColor.rgb, vec3(.25)); }` : ''}
        #include <opaque_fragment>`);
    if (opts.extra) opts.extra(sh);
  };
  mat.customProgramCacheKey = () => JSON.stringify({ ...opts, extra: opts.extra ? String(opts.key || 'x') : 0 });
  return mat;
}
