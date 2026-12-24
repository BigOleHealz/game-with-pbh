// Shapes the scenery out of soft lumps that melt into each other and can be carved into: skulls, hogs, hewn stone.
// Done once, when an arena is first shown, so nothing has to be downloaded.
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { STUFF, type Kind } from './stuff.ts';

export type P3 = [number, number, number];
export interface Lump {
  /** Distance to its surface, below 0 inside. May be too small, never too big. */
  d(x: number, y: number, z: number): number;
  color: string;
  kind: Kind;
  /** 0 is clean, 1 is covered in blood. */
  blood: number;
  /** Carved out instead of added. What it leaves has its colour. */
  cut?: boolean;
}
export interface Look {
  color: string;
  kind: Kind;
  blood?: number;
  cut?: boolean;
}

const lump = (d: Lump['d'], { color, kind, blood = 0, cut }: Look): Lump => ({ d, color, kind, blood, cut });
export const ball = (c: P3, r: number | P3, look: Look) => {
  const [a, b, e] = typeof r === 'number' ? [r, r, r] : r,
    least = Math.min(a, b, e);
  return lump((x, y, z) => {
    const i = (x - c[0]) / a,
      j = (y - c[1]) / b,
      k = (z - c[2]) / e;
    return (Math.sqrt(i * i + j * j + k * k) - 1) * least;
  }, look);
};
/** A round bar from a to b, whose ends may differ in thickness. */
export const bar = (a: P3, b: P3, ra: number, rb: number, look: Look) => {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    ll = ux * ux + uy * uy + uz * uz || 1;
  return lump((x, y, z) => {
    const px = x - a[0],
      py = y - a[1],
      pz = z - a[2],
      t = Math.max(0, Math.min(1, (px * ux + py * uy + pz * uz) / ll)),
      i = px - ux * t,
      j = py - uy * t,
      k = pz - uz * t;
    return Math.sqrt(i * i + j * j + k * k) - (ra + (rb - ra) * t);
  }, look);
};
/** Bars end to end. Each point is x, y, z and thickness. */
export const cord = (p: [number, number, number, number][], look: Look) =>
  p.slice(1).map((q, i) => bar([p[i][0], p[i][1], p[i][2]], [q[0], q[1], q[2]], p[i][3], q[3], look));
/** A block with rounded edges. */
export const block = (c: P3, half: P3, round: number, look: Look) =>
  lump((x, y, z) => {
    const a = Math.abs(x - c[0]) - half[0] + round,
      b = Math.abs(y - c[1]) - half[1] + round,
      e = Math.abs(z - c[2]) - half[2] + round;
    return (
      Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(e, 0)) + Math.min(Math.max(a, b, e), 0) - round
    );
  }, look);

export interface Form {
  lumps: Lump[];
  /** The corners of the box it fits in. */
  from: P3;
  to: P3;
  /** Size of the details that survive. */
  cell: number;
  /** How far neighbouring lumps melt together. */
  melt: number;
  /** Pushes the surface in and out, by up to `rough`. */
  bumps?(x: number, y: number, z: number): number;
  rough?: number;
}

const BLOCK = 6,
  FAR = 1e4;

/** One corner in every cell that the surface passes through ("surface nets"). */
export function sculpt({ lumps, from, to, cell, melt, bumps, rough = 0 }: Form): BufferGeometry {
  const dist = (some: Lump[], x: number, y: number, z: number) => {
    let d = FAR;
    for (const l of some) {
      if (l.cut) continue;
      const e = l.d(x, y, z),
        h = Math.max(0, melt - Math.abs(d - e)) / melt;
      d = Math.min(d, e) - h * h * melt * 0.25;
    }
    if (bumps && Math.abs(d) < rough * 3 + cell * 2) d += bumps(x, y, z);
    for (const l of some) if (l.cut) d = Math.max(d, -l.d(x, y, z));
    return d;
  };
  const [nx, ny, nz] = [0, 1, 2].map((k) => Math.ceil((to[k] - from[k]) / cell) + 3),
    at = (i: number, k: number) => from[k] + (i - 1) * cell,
    id = (x: number, y: number, z: number) => x + nx * (y + ny * z),
    grid = new Float32Array(nx * ny * nz).fill(FAR),
    // half the diagonal of a block, and a little more
    reach = (BLOCK * cell * Math.sqrt(3)) / 2 + cell + rough + melt;
  // Most of the box is empty or solid. Only the blocks near the surface are worked out, and in each only the
  // lumps that are near it.
  const near = new Map<number, Lump[]>(),
    blocks = [nx, ny, nz].map((n) => Math.ceil(n / BLOCK));
  const blockOf = (x: number, y: number, z: number) =>
    Math.floor(x / BLOCK) + blocks[0] * (Math.floor(y / BLOCK) + blocks[1] * Math.floor(z / BLOCK));
  for (let k = 0; k < nz; k += BLOCK)
    for (let j = 0; j < ny; j += BLOCK)
      for (let i = 0; i < nx; i += BLOCK) {
        const mid = (BLOCK - 1) / 2,
          [cx, cy, cz] = [at(i + mid, 0), at(j + mid, 1), at(k + mid, 2)],
          d = dist(lumps, cx, cy, cz),
          far = Math.abs(d) > reach,
          some = far ? [] : lumps.filter((l) => l.d(cx, cy, cz) < reach * 2 + Math.max(0, d));
        if (!far) near.set(blockOf(i, j, k), some);
        for (let z = k; z < Math.min(nz, k + BLOCK); z++)
          for (let y = j; y < Math.min(ny, j + BLOCK); y++)
            for (let x = i; x < Math.min(nx, i + BLOCK); x++)
              grid[id(x, y, z)] = far ? Math.sign(d) * FAR : dist(some, at(x, 0), at(y, 1), at(z, 2));
      }

  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    mat: number[] = [],
    index: number[] = [],
    corner = new Int32Array(grid.length).fill(-1),
    tints = new Map(lumps.map((l) => [l, new Color(l.color)]));
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0; x < nx - 1; x++) {
        const o = id(x, y, z),
          first = grid[o] < 0;
        if (
          first === grid[o + 1] < 0 &&
          first === grid[o + nx] < 0 &&
          first === grid[o + nx + 1] < 0 &&
          first === grid[o + nx * ny] < 0 &&
          first === grid[o + nx * ny + 1] < 0 &&
          first === grid[o + nx * ny + nx] < 0 &&
          first === grid[o + nx * ny + nx + 1] < 0
        )
          continue;
        // the middle of all the places where the surface crosses an edge of this cell
        const p = [0, 0, 0];
        let hits = 0;
        for (let axis = 0; axis < 3; axis++)
          for (let e = 0; e < 4; e++) {
            const a = [0, 0, 0];
            a[(axis + 1) % 3] = e & 1;
            a[(axis + 2) % 3] = e >> 1;
            const da = grid[id(x + a[0], y + a[1], z + a[2])];
            a[axis] = 1;
            const db = grid[id(x + a[0], y + a[1], z + a[2])];
            if (da < 0 === db < 0) continue;
            a[axis] = da / (da - db);
            for (let k = 0; k < 3; k++) p[k] += a[k];
            hits++;
          }
        const [X, Y, Z] = p.map((v, k) => at([x, y, z][k] + v / hits, k)),
          some = near.get(blockOf(x, y, z)) ?? lumps,
          E = cell * 0.45,
          f = (i: number, j: number, k: number) => dist(some, X + i, Y + j, Z + k);
        const n = [f(E, 0, 0) - f(-E, 0, 0), f(0, E, 0) - f(0, -E, 0), f(0, 0, E) - f(0, 0, -E)],
          l = Math.hypot(...n) || 1;
        corner[o] = pos.length / 3;
        pos.push(X, Y, Z);
        nor.push(n[0] / l, n[1] / l, n[2] / l);
        // how closed in it is: whether there is more surface where the way out should be
        let shut = 0;
        for (const [q, w] of [
          [2, 0.9],
          [4.5, 0.6],
          [9, 0.35],
        ]) {
          const out = q * cell * 0.7;
          shut +=
            w *
            Math.max(
              0,
              1 - dist(some, X + (n[0] / l) * out, Y + (n[1] / l) * out, Z + (n[2] / l) * out) / out,
            );
        }
        // the nearest lumps colour it, and the nearest one says what it is made of
        let r = 0,
          g = 0,
          b = 0,
          sum = 0,
          blood = 0,
          best = FAR,
          kind: Kind = lumps[0].kind;
        for (const q of some) {
          const d = q.cut ? Math.abs(q.d(X, Y, Z)) - cell * 0.6 : q.d(X, Y, Z);
          if (q.cut && d > 0) continue;
          const w = Math.exp((-Math.max(0, d) * 3) / cell) * (q.cut ? 30 : 1) + 1e-6,
            t = tints.get(q)!;
          sum += w;
          r += t.r * w;
          g += t.g * w;
          b += t.b * w;
          blood += q.blood * w;
          if (d - (q.cut ? cell : 0) < best) [best, kind] = [d - (q.cut ? cell : 0), q.kind];
        }
        col.push(r / sum, g / sum, b / sum);
        mat.push(STUFF.indexOf(kind), Math.max(0.12, 1 - shut * 0.62), blood / sum);
      }
  // two triangles across every edge of the grid that the surface crosses
  const face = (a: number, b: number, c: number, d: number, flip: boolean) =>
    flip ? index.push(d, b, a, c, d, a) : index.push(a, b, d, a, d, c);
  for (let z = 1; z < nz - 1; z++)
    for (let y = 1; y < ny - 1; y++)
      for (let x = 1; x < nx - 1; x++) {
        const inside = grid[id(x, y, z)] < 0,
          q = (i: number, j: number, k: number) => corner[id(x - i, y - j, z - k)];
        if (inside !== grid[id(x + 1, y, z)] < 0)
          face(q(0, 1, 1), q(0, 0, 1), q(0, 1, 0), q(0, 0, 0), !inside);
        if (inside !== grid[id(x, y + 1, z)] < 0)
          face(q(1, 0, 1), q(1, 0, 0), q(0, 0, 1), q(0, 0, 0), !inside);
        if (inside !== grid[id(x, y, z + 1)] < 0)
          face(q(1, 1, 0), q(0, 1, 0), q(1, 0, 0), q(0, 0, 0), !inside);
      }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setAttribute('mat', new Float32BufferAttribute(mat, 3));
  g.setIndex(index);
  return g;
}
