// The cat's body is described as a smooth union of simple signed-distance
// shapes, one or more per bone, then turned into a mesh with "surface nets".
// Knowing which shape is nearest to each vertex also gives the skin weights.

const hypot3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

export function ellipsoid(c, r, bone, k = 0.022) {
  const [cx, cy, cz] = c;
  const [rx, ry, rz] = r;
  return {
    bone, k,
    min: [cx - rx, cy - ry, cz - rz], max: [cx + rx, cy + ry, cz + rz],
    d(x, y, z) {
      const px = x - cx, py = y - cy, pz = z - cz;
      const k0 = hypot3(px / rx, py / ry, pz / rz);
      const k1 = hypot3(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
      return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
    },
  };
}

/** A capsule whose radius changes from one end to the other. */
export function cone(a, b, r1, r2, bone, k = 0.016) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const rmax = Math.max(r1, r2);
  return {
    bone, k,
    min: [Math.min(a[0], b[0]) - rmax, Math.min(a[1], b[1]) - rmax, Math.min(a[2], b[2]) - rmax],
    max: [Math.max(a[0], b[0]) + rmax, Math.max(a[1], b[1]) + rmax, Math.max(a[2], b[2]) + rmax],
    d(x, y, z) {
      const pax = x - a[0], pay = y - a[1], paz = z - a[2];
      const yy = pax * bax + pay * bay + paz * baz;
      const zz = yy - l2;
      const qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy;
      const x2 = qx * qx + qy * qy + qz * qz;
      const y2 = yy * yy * l2;
      const z2 = zz * zz * l2;
      const k = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
      if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
    },
  };
}

function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * h * k * (1 / 6);
}

/** Combined distance. `near` limits the work to shapes that can matter here. */
function field(prims, carve, x, y, z) {
  let d = 1;
  for (let i = 0; i < prims.length; i++) {
    const p = prims[i];
    const m = 0.05;
    if (x < p.min[0] - m || x > p.max[0] + m || y < p.min[1] - m || y > p.max[1] + m || z < p.min[2] - m || z > p.max[2] + m) continue;
    d = smin(d, p.d(x, y, z), p.k);
  }
  for (let i = 0; i < carve.length; i++) {
    const c = carve[i];
    const s = hypot3(x - c[0], y - c[1], z - c[2]) - c[3];
    d = -smin(-d, s, 0.008);
  }
  return d;
}

/**
 * Polygonise the field. Returns positions, normals, indices and four skin
 * weights per vertex.
 */
export function buildSurface(prims, carve, cell, boneCount) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of prims) {
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], p.min[a]);
      max[a] = Math.max(max[a], p.max[a]);
    }
  }
  for (let a = 0; a < 3; a++) { min[a] -= cell * 2; max[a] += cell * 2; }
  const n = [0, 1, 2].map((a) => Math.ceil((max[a] - min[a]) / cell) + 1);
  const [nx, ny, nz] = n;
  const values = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) {
    const z = min[2] + k * cell;
    for (let j = 0; j < ny; j++) {
      const y = min[1] + j * cell;
      for (let i = 0; i < nx; i++) values[i + nx * (j + ny * k)] = field(prims, carve, min[0] + i * cell, y, z);
    }
  }

  const cellIndex = new Int32Array(nx * ny * nz).fill(-1);
  const positions = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Array(8);
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const [a, b, d] = corners[c];
          v[c] = values[i + a + nx * (j + b + ny * (k + d))];
          if (v[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, count = 0;
        for (const [e0, e1] of edges) {
          if ((v[e0] < 0) === (v[e1] < 0)) continue;
          const t = v[e0] / (v[e0] - v[e1]);
          sx += corners[e0][0] + (corners[e1][0] - corners[e0][0]) * t;
          sy += corners[e0][1] + (corners[e1][1] - corners[e0][1]) * t;
          sz += corners[e0][2] + (corners[e1][2] - corners[e0][2]) * t;
          count++;
        }
        cellIndex[i + nx * (j + ny * k)] = positions.length / 3;
        positions.push(min[0] + (i + sx / count) * cell, min[1] + (j + sy / count) * cell, min[2] + (k + sz / count) * cell);
      }
    }
  }

  const indices = [];
  const at = (i, j, k) => cellIndex[i + nx * (j + ny * k)];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) indices.push(a, c, b, a, d, c);
    else indices.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const s = values[i + nx * (j + ny * k)] < 0;
        if (s !== values[i + 1 + nx * (j + ny * k)] < 0) quad(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), !s);
        if (s !== values[i + nx * (j + 1 + ny * k)] < 0) quad(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), !s);
        if (s !== values[i + nx * (j + ny * (k + 1))] < 0) quad(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), !s);
      }
    }
  }

  // Smooth normals from the field gradient, snapping vertices to the surface.
  const count = positions.length / 3;
  const normals = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const e = cell * 0.5;
  const boneW = new Float32Array(boneCount);
  const dist = new Float32Array(prims.length);
  for (let vi = 0; vi < count; vi++) {
    let x = positions[vi * 3], y = positions[vi * 3 + 1], z = positions[vi * 3 + 2];
    let gx = field(prims, carve, x + e, y, z) - field(prims, carve, x - e, y, z);
    let gy = field(prims, carve, x, y + e, z) - field(prims, carve, x, y - e, z);
    let gz = field(prims, carve, x, y, z + e) - field(prims, carve, x, y, z - e);
    const len = hypot3(gx, gy, gz) || 1;
    gx /= len; gy /= len; gz /= len;
    const d = field(prims, carve, x, y, z);
    x -= gx * d; y -= gy * d; z -= gz * d;
    positions[vi * 3] = x; positions[vi * 3 + 1] = y; positions[vi * 3 + 2] = z;
    normals[vi * 3] = gx; normals[vi * 3 + 1] = gy; normals[vi * 3 + 2] = gz;

    let dmin = Infinity;
    for (let i = 0; i < prims.length; i++) {
      dist[i] = prims[i].d(x, y, z);
      if (dist[i] < dmin) dmin = dist[i];
    }
    boneW.fill(0);
    for (let i = 0; i < prims.length; i++) {
      const w = Math.exp(-(dist[i] - dmin) / 0.009);
      if (w > 0.02) boneW[prims[i].bone] = Math.max(boneW[prims[i].bone], w);
    }
    let total = 0;
    for (let s = 0; s < 4; s++) {
      let best = -1, bw = 0;
      for (let b = 0; b < boneCount; b++) if (boneW[b] > bw) { bw = boneW[b]; best = b; }
      if (best >= 0) boneW[best] = 0;
      skinIndex[vi * 4 + s] = Math.max(best, 0);
      skinWeight[vi * 4 + s] = bw;
      total += bw;
    }
    for (let s = 0; s < 4; s++) skinWeight[vi * 4 + s] /= total || 1;
  }

  return { positions: new Float32Array(positions), normals, indices, skinIndex, skinWeight };
}
