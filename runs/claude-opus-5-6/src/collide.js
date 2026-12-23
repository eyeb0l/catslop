// Triangle soup in a 2D grid. Enough for one cat and one camera.
export const TAG = { stone: 0, grass: 1, wood: 2, awning: 3, hay: 4, roof: 5, metal: 6 };
const CELL = 3, HALF = 114, N = Math.ceil((HALF * 2) / CELL);
const cl = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CELL)));

export class Collider {
  constructor() { this.t = []; this.tag = []; this.cells = null; this.hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, tag: 0, t: 0 }; }
  add(ax, ay, az, bx, by, bz, cx, cy, cz, tag = 0) {
    this.t.push(ax, ay, az, bx, by, bz, cx, cy, cz); this.tag.push(tag);
  }
  build() {
    const n = this.tag.length, lists = Array.from({ length: N * N }, () => []);
    this.T = new Float32Array(this.t); this.t = null;
    this.nrm = new Float32Array(n * 3); this.lo = new Float32Array(n); this.hi = new Float32Array(n);
    const T = this.T;
    for (let i = 0; i < n; i++) {
      const o = i * 9, ux = T[o + 3] - T[o], uy = T[o + 4] - T[o + 1], uz = T[o + 5] - T[o + 2], vx = T[o + 6] - T[o], vy = T[o + 7] - T[o + 1], vz = T[o + 8] - T[o + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z);
      if (l < 1e-9) continue;
      this.nrm.set([x / l, y / l, z / l], i * 3);
      this.lo[i] = Math.min(T[o + 1], T[o + 4], T[o + 7]); this.hi[i] = Math.max(T[o + 1], T[o + 4], T[o + 7]);
      const x0 = cl(Math.min(T[o], T[o + 3], T[o + 6])), x1 = cl(Math.max(T[o], T[o + 3], T[o + 6]));
      const z0 = cl(Math.min(T[o + 2], T[o + 5], T[o + 8])), z1 = cl(Math.max(T[o + 2], T[o + 5], T[o + 8]));
      for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) lists[a + b * N].push(i);
    }
    this.cells = lists.map((l) => Int32Array.from(l));
    this.stamp = new Int32Array(n); this.mark = 0;
  }
  /**
   * Push a sphere out of the world. `c` is {x,y,z}, moved in place.
   * Calls touch(nx, ny, nz, depth, tag) for every contact.
   */
  sphere(c, r, touch) {
    const T = this.T;
    for (let pass = 0; pass < 2; pass++) {
      let any = false; const mark = ++this.mark;
      const x0 = cl(c.x - r), x1 = cl(c.x + r), z0 = cl(c.z - r), z1 = cl(c.z + r);
      for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) for (const i of this.cells[a + b * N]) {
        if (this.stamp[i] === mark) continue; this.stamp[i] = mark;
        if (this.lo[i] > c.y + r || this.hi[i] < c.y - r) continue;
        const o = i * 9;
        // closest point on triangle (Ericson)
        const ax = T[o], ay = T[o + 1], az = T[o + 2], abx = T[o + 3] - ax, aby = T[o + 4] - ay, abz = T[o + 5] - az, acx = T[o + 6] - ax, acy = T[o + 7] - ay, acz = T[o + 8] - az;
        const apx = c.x - ax, apy = c.y - ay, apz = c.z - az;
        const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
        let v = 0, w = 0;
        if (!(d1 <= 0 && d2 <= 0)) {
          const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
          const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
          const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
          if (d3 >= 0 && d4 <= d3) v = 1;
          else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3);
          else if (d6 >= 0 && d5 <= d6) w = 1;
          else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6);
          else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + (d5 - d6)); v = 1 - w; } else { const q = 1 / (va + vb + vc); v = vb * q; w = vc * q; }
        }
        let dx = c.x - (ax + abx * v + acx * w), dy = c.y - (ay + aby * v + acy * w), dz = c.z - (az + abz * v + acz * w);
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d >= r) continue;
        if (d < 1e-5) { dx = this.nrm[i * 3]; dy = this.nrm[i * 3 + 1]; dz = this.nrm[i * 3 + 2]; } else { dx /= d; dy /= d; dz /= d; }
        const push = r - d;
        c.x += dx * push; c.y += dy * push; c.z += dz * push;
        any = true;
        if (touch) touch(dx, dy, dz, push, this.tag[i]);
      }
      if (!any) break;
    }
  }
  /** First hit along a segment, or null. Direction must be normalised. */
  ray(ox, oy, oz, dx, dy, dz, max) {
    const T = this.T, mark = ++this.mark, ex = ox + dx * max, ez = oz + dz * max, ylo = Math.min(oy, oy + dy * max), yhi = Math.max(oy, oy + dy * max);
    let best = max, bi = -1;
    const x0 = cl(Math.min(ox, ex)), x1 = cl(Math.max(ox, ex)), z0 = cl(Math.min(oz, ez)), z1 = cl(Math.max(oz, ez));
    for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) for (const i of this.cells[a + b * N]) {
      if (this.stamp[i] === mark) continue; this.stamp[i] = mark;
      if (this.lo[i] > yhi || this.hi[i] < ylo) continue;
      const o = i * 9, e1x = T[o + 3] - T[o], e1y = T[o + 4] - T[o + 1], e1z = T[o + 5] - T[o + 2], e2x = T[o + 6] - T[o], e2y = T[o + 7] - T[o + 1], e2z = T[o + 8] - T[o + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-9) continue;
      const inv = 1 / det, sx = ox - T[o], sy = oy - T[o + 1], sz = oz - T[o + 2], u = (sx * px + sy * py + sz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
      if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (t > 0.001 && t < best) { best = t; bi = i; }
    }
    if (bi < 0) return null;
    const h = this.hit, s = this.nrm[bi * 3] * dx + this.nrm[bi * 3 + 1] * dy + this.nrm[bi * 3 + 2] * dz > 0 ? -1 : 1;
    h.t = best; h.x = ox + dx * best; h.y = oy + dy * best; h.z = oz + dz * best; h.tag = this.tag[bi];
    h.nx = this.nrm[bi * 3] * s; h.ny = this.nrm[bi * 3 + 1] * s; h.nz = this.nrm[bi * 3 + 2] * s;
    return h;
  }
  /** Height of the first surface below (x, y, z), or null. */
  below(x, y, z, max = 60) { const h = this.ray(x, y, z, 0, -1, 0, max); return h ? h.y : null; }
}
