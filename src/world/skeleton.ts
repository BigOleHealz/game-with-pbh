// The bones of a 3D fighter, for the view inside. They are made to fit the rig and the skin, and are broken from the
// start: every splinter is a closed shape of its own. In place they look whole, and inside.ts makes them fly apart.
//
// Units are the model's: 1.9 tall, y up from the hips, x to the model's left, z out of the chest.
import { Vector3 } from 'three';
import { backOf, bonesOf, spineOf, type Rest } from './anatomy.ts';
import { net } from './nets.ts';

export interface Frame {
  rest: Rest;
  joints: readonly string[];
  position: ArrayLike<number>;
  brow: number;
  chin: number;
}
export interface Splinters {
  position: Float32Array;
  normal: Float32Array;
  /** The middle of the splinter that a corner is on, and how much it is a broken face, from 0 to 1. */
  hub: Float32Array;
  /** The joint of the rig that it goes along with. */
  on: Uint16Array;
  index: Uint32Array;
}

type P3 = [number, number, number];
/** Distance to a surface, below 0 inside. */
type Dist = (x: number, y: number, z: number) => number;

const rand = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const wobble = (x: number, y: number, z: number) =>
  Math.sin(x + Math.sin(y * 1.3) * 1.7) * Math.sin(y * 1.1 + z * 0.9 + 1) + 0.5 * Math.sin(z * 2.1 + x * 1.7);
const ball =
  (c: P3, r: P3): Dist =>
  (x, y, z) =>
    (Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * Math.min(...r);
const bar = (a: P3, b: P3, ra: number, rb = ra): Dist => {
  const u = b.map((v, i) => v - a[i]),
    ll = u[0] ** 2 + u[1] ** 2 + u[2] ** 2 || 1;
  return (x, y, z) => {
    const p = [x - a[0], y - a[1], z - a[2]],
      t = Math.max(0, Math.min(1, (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / ll));
    return Math.hypot(p[0] - u[0] * t, p[1] - u[1] * t, p[2] - u[2] * t) - (ra + (rb - ra) * t);
  };
};
/** The same on both sides of the body. */
const both = (make: (s: 1 | -1) => Dist[]) => [...make(1), ...make(-1)];
/** Shapes that melt into each other, less what is cut out of them. */
const lump =
  (add: Dist[], cut: Dist[], melt: number): Dist =>
  (x, y, z) => {
    let d = 1e9;
    for (const f of add) {
      const e = f(x, y, z),
        h = Math.max(0, melt - Math.abs(d - e)) / melt;
      d = Math.min(d, e) - h * h * melt * 0.25;
    }
    for (const f of cut) d = Math.max(d, -f(x, y, z));
    return d;
  };

class Heap {
  position: number[] = [];
  normal: number[] = [];
  hub: number[] = [];
  on: number[] = [];
  index: number[] = [];
  private joints: readonly string[];
  constructor(joints: readonly string[]) {
    this.joints = joints;
  }
  /** One splinter. `broken` says how much each corner is on a broken face. */
  add(joint: string, position: number[], normal: number[], broken: number[], index: number[]) {
    const from = this.position.length / 3,
      n = position.length / 3,
      mid = [0, 0, 0];
    if (!n) return;
    for (let i = 0; i < position.length; i++) mid[i % 3] += position[i] / n;
    for (const v of position) this.position.push(v);
    for (const v of normal) this.normal.push(v);
    const j = this.joints.indexOf(joint);
    for (let i = 0; i < n; i++) {
      this.hub.push(mid[0], mid[1], mid[2], broken[i]);
      this.on.push(j);
    }
    for (const i of index) this.index.push(from + i);
  }
  done(): Splinters {
    return {
      position: Float32Array.from(this.position),
      normal: Float32Array.from(this.normal),
      hub: Float32Array.from(this.hub),
      on: Uint16Array.from(this.on),
      index: Uint32Array.from(this.index),
    };
  }
}

/** A shape in a box, broken into pieces around some places. */
function shatter(
  heap: Heap,
  joint: string,
  shape: Dist,
  low: P3,
  high: P3,
  cell: number,
  seeds: P3[],
  jag = 0.004,
) {
  const n = low.map((v, i) => Math.ceil((high[i] - v) / cell) + 3) as P3,
    from = low.map((v) => v - cell) as P3,
    size = n[0] * n[1] * n[2],
    whole = new Float32Array(size),
    // which seed is nearest, how far it is, and how far the next one is
    first = new Uint8Array(size),
    d1 = new Float32Array(size).fill(9),
    d2 = new Float32Array(size).fill(9),
    range = (p: P3, k: number) => {
      const [x, y, z] = p,
        w = jag * wobble(x * 160 + k * 9, y * 160, z * 160 + k * 5);
      return Math.hypot(x - seeds[k][0], y - seeds[k][1], z - seeds[k][2]) + w;
    };
  let i = 0;
  for (let z = 0; z < n[2]; z++)
    for (let y = 0; y < n[1]; y++)
      for (let x = 0; x < n[0]; x++, i++) {
        const p: P3 = [from[0] + x * cell, from[1] + y * cell, from[2] + z * cell];
        whole[i] = shape(...p);
        if (whole[i] > cell * 3) continue;
        for (let k = 0; k < seeds.length; k++) {
          const d = range(p, k);
          if (d < d1[i]) {
            d2[i] = d1[i];
            d1[i] = d;
            first[i] = k;
          } else if (d < d2[i]) d2[i] = d;
        }
      }
  const own = new Float32Array(size),
    /** The distance between the places in the grid. */
    f = (x: number, y: number, z: number) => {
      const q = [(x - from[0]) / cell, (y - from[1]) / cell, (z - from[2]) / cell],
        [i, j, k] = q.map((w, m) => Math.max(0, Math.min(n[m] - 2, Math.floor(w)))),
        [u, v, w] = [q[0] - i, q[1] - j, q[2] - k],
        o = i + n[0] * (j + n[1] * k),
        row = (e: number) => own[e] + (own[e + 1] - own[e]) * u,
        slab = (e: number) => row(e) + (row(e + n[0]) - row(e)) * v,
        l = slab(o);
      return l + (slab(o + n[0] * n[1]) - l) * w;
    };
  for (let k = 0; k < seeds.length; k++) {
    let any = false;
    for (i = 0; i < size; i++) {
      if (whole[i] > cell * 3) {
        own[i] = whole[i];
        continue;
      }
      // the nearest seed is known, and for the others this is close enough
      const s = first[i] === k ? (d1[i] - d2[i]) / 2 : (range(place(i), k) - d1[i]) / 2;
      own[i] = Math.max(whole[i], s);
      any ||= own[i] < 0;
    }
    if (!any) continue;
    const { position, index } = net(own, n, from, cell),
      normal: number[] = [],
      broken: number[] = [],
      E = cell * 0.5;
    for (let q = 0; q < position.length; q += 3) {
      const [x, y, z] = [position[q], position[q + 1], position[q + 2]],
        g = [
          f(x + E, y, z) - f(x - E, y, z),
          f(x, y + E, z) - f(x, y - E, z),
          f(x, y, z + E) - f(x, y, z - E),
        ],
        l = Math.hypot(...g) || 1;
      normal.push(g[0] / l, g[1] / l, g[2] / l);
      broken.push(shape(x, y, z) < -cell * 0.45 ? 1 : 0);
    }
    heap.add(joint, position, normal, broken, index);
  }
  function place(at: number): P3 {
    const x = at % n[0],
      y = Math.floor(at / n[0]) % n[1],
      z = Math.floor(at / (n[0] * n[1]));
    return [from[0] + x * cell, from[1] + y * cell, from[2] + z * cell];
  }
}

/** A long bone, or a rib: rings along a line, snapped at some places from 0 to 1. `thick` gives how wide and how deep
 *  it is there. */
function snap(
  heap: Heap,
  joint: string,
  line: Vector3[],
  thick: (t: number) => [number, number],
  breaks: number[],
  seed: number,
  round = 10,
  wide = new Vector3(0, 1, 0),
) {
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + line[i].distanceTo(line[i - 1]));
  const all = far.at(-1)!,
    at = (t: number) => {
      const d = Math.max(0, Math.min(1, t)) * all;
      let i = 1;
      while (i < line.length - 1 && far[i] < d) i++;
      return line[i - 1].clone().lerp(line[i], (d - far[i - 1]) / (far[i] - far[i - 1] || 1));
    },
    ends = [0, ...breaks, 1];
  for (let k = 1; k < ends.length; k++) {
    const [a, b] = [ends[k - 1], ends[k]],
      rings = Math.max(3, Math.ceil(((b - a) * all) / 0.011) + 1),
      pos: number[] = [],
      nor: number[] = [],
      broken: number[] = [],
      index: number[] = [],
      /** The same break has the same teeth on both sides. */
      tooth = (e: number, i: number) =>
        e === 0 || e === ends.length - 1
          ? 0
          : ((rand(seed * 3.7 + e * 17 + i * 5.3) - 0.5) * 0.026 +
              Math.sin((i / round) * 6.28 + rand(seed + e) * 6) * 0.009) /
            all;
    for (let r = 0; r < rings; r++) {
      const s = r / (rings - 1);
      for (let i = 0; i < round; i++) {
        const t = a + tooth(k - 1, i) + (b + tooth(k, i) - a - tooth(k - 1, i)) * s,
          p = at(t),
          way = at(t + 0.02)
            .sub(at(t - 0.02))
            .normalize(),
          u = wide.clone().addScaledVector(way, -wide.dot(way)).normalize(),
          v = way.clone().cross(u),
          [w, d] = thick(Math.max(0, Math.min(1, t))),
          angle = (i / round) * Math.PI * 2,
          [c, q] = [Math.cos(angle), Math.sin(angle)];
        p.addScaledVector(u, c * w).addScaledVector(v, q * d);
        pos.push(p.x, p.y, p.z);
        const n = u
          .multiplyScalar(c / w)
          .addScaledVector(v, q / d)
          .normalize();
        nor.push(n.x, n.y, n.z);
        broken.push(0);
        if (r) {
          const [o, m] = [(r - 1) * round, r * round],
            j = (i + 1) % round;
          index.push(o + i, o + j, m + i, o + j, m + j, m + i);
        }
      }
    }
    // both ends are closed, and hollow a little way in
    for (const [ring, t, s] of [
      [0, a, 1],
      [rings - 1, b, -1],
    ] as const) {
      const snapped = t > 0 && t < 1 ? 1 : 0,
        mid = at(t + (s * snapped * 0.007) / all),
        way = at(t + 0.02)
          .sub(at(t - 0.02))
          .normalize()
          .multiplyScalar(-s),
        from = pos.length / 3;
      for (let i = 0; i < round; i++) {
        const j = (ring * round + i) * 3;
        pos.push(pos[j], pos[j + 1], pos[j + 2]);
        nor.push(way.x, way.y, way.z);
        broken.push(snapped * 0.6);
      }
      pos.push(mid.x, mid.y, mid.z);
      nor.push(way.x, way.y, way.z);
      broken.push(snapped);
      for (let i = 0; i < round; i++) {
        const j = (i + 1) % round;
        index.push(...(s > 0 ? [from + round, from + j, from + i] : [from + round, from + i, from + j]));
      }
    }
    heap.add(joint, pos, nor, broken, index);
  }
}

/** How far the skin is to the front near the middle, at a height. */
function front(position: ArrayLike<number>, y: number) {
  let z = -9;
  for (let i = 0; i < position.length; i += 3)
    if (Math.abs(position[i + 1] - y) < 0.012 && Math.abs(position[i]) < 0.02)
      z = Math.max(z, position[i + 2]);
  return z;
}

export function splinters({ rest, joints, position, brow, chin }: Frame): Splinters {
  const heap = new Heap(joints),
    back = backOf(position),
    v = (x: number, y: number, z: number) => new Vector3(x, y, z);

  // the head
  {
    const k = (brow - chin) / 0.15,
      z0 = front(position, brow) - 0.014,
      into =
        (f: Dist): Dist =>
        (x, y, z) =>
          f(x / k, (y - brow) / k, (z - z0) / k) * k,
      out = (p: P3): P3 => [p[0] * k, brow + p[1] * k, z0 + p[2] * k],
      teeth = (y: number, z: number, n: number) =>
        Array.from({ length: n }, (_, i) => {
          const x = ((i - (n - 1) / 2) / (n - 1)) * 0.056;
          return ball([x, y, z - x * x * 22], [0.0029, 0.0105, 0.0052]);
        }),
      cranium: P3 = [0, 0.018, -0.09],
      skull = lump(
        [
          ball(cranium, [0.071, 0.077, 0.088]),
          bar([-0.034, 0.001, -0.013], [0.034, 0.001, -0.013], 0.0115),
          ...both((s) => [
            bar([s * 0.03, -0.047, -0.014], [s * 0.057, -0.041, -0.045], 0.0105, 0.009),
            bar([s * 0.057, -0.041, -0.045], [s * 0.066, -0.033, -0.095], 0.007, 0.006),
            bar([s * 0.056, -0.008, -0.03], [s * 0.056, -0.038, -0.04], 0.007),
          ]),
          ball([0, -0.066, -0.03], [0.031, 0.024, 0.032]),
          bar([0, -0.008, -0.01], [0, -0.03, 0.004], 0.0075, 0.006),
        ],
        [
          ...both((s) => [
            ball([s * 0.0325, -0.0255, -0.002], [0.0232, 0.0212, 0.036]),
            ball([s * 0.088, -0.012, -0.035], [0.024, 0.03, 0.032]),
          ]),
          ball([0, -0.053, 0.002], [0.0125, 0.0185, 0.026]),
          ball(cranium, [0.061, 0.067, 0.078]),
          ball([0, -0.05, -0.085], [0.03, 0.035, 0.04]),
        ],
        0.012,
      ),
      upper = teeth(-0.092, 0.0, 10),
      face: Dist = (x, y, z) => Math.min(skull(x, y, z), ...(y < -0.072 ? upper.map((t) => t(x, y, z)) : [])),
      round = (n: number, seed: number): P3[] =>
        Array.from({ length: n }, (_, i) => {
          // spread evenly over the whole of it, and then shaken up
          const h = 1 - (2 * (i + 0.5)) / n,
            a = i * 2.4 + rand(seed + i) * 0.9,
            r = Math.sqrt(1 - h * h);
          return out([r * Math.cos(a) * 0.068, 0.018 + h * 0.072, -0.09 + r * Math.sin(a) * 0.085]);
        });
    shatter(heap, 'head', into(face), out([-0.082, -0.112, -0.184]), out([0.082, 0.1, 0.014]), 0.0041 * k, [
      ...round(18, 3),
      ...(
        [
          [-0.04, -0.05, -0.02],
          [0.04, -0.05, -0.02],
          [-0.014, -0.075, -0.01],
          [0.016, -0.08, -0.01],
          [0.002, -0.02, 0],
          [-0.034, 0.012, -0.008],
          [0.028, 0.016, -0.008],
        ] as P3[]
      ).map(out),
    ]);
    const jaw = lump(
        both((s) => [
          bar([s * 0.061, -0.046, -0.088], [s * 0.055, -0.103, -0.072], 0.008, 0.01),
          bar([s * 0.055, -0.103, -0.072], [s * 0.027, -0.13, -0.014], 0.01, 0.0105),
          bar([s * 0.027, -0.13, -0.014], [0, -0.133, -0.002], 0.0105, 0.012),
        ]),
        [],
        0.008,
      ),
      lower = teeth(-0.113, -0.003, 10);
    shatter(
      heap,
      'jaw',
      into((x, y, z) => Math.min(jaw(x, y, z), ...lower.map((t) => t(x, y, z)))),
      out([-0.074, -0.15, -0.1]),
      out([0.074, -0.034, 0.014]),
      0.0041 * k,
      (
        [
          [-0.058, -0.07, -0.08],
          [0.058, -0.07, -0.08],
          [-0.036, -0.12, -0.035],
          [0.006, -0.125, -0.01],
          [0.04, -0.12, -0.04],
        ] as P3[]
      ).map(out),
    );
  }

  // the spine
  const spine = spineOf(rest, back),
    count = 24;
  {
    const one = lump(
        [
          ball([0, 0, 0.002], [0.02, 0.0135, 0.0165]),
          bar([0, 0, -0.012], [0, -0.011, -0.041], 0.0055, 0.0045),
          ...both((s) => [bar([s * 0.008, 0, -0.012], [s * 0.031, 0.002, -0.02], 0.0055, 0.004)]),
        ],
        [ball([0, 0, -0.0165], [0.005, 0.03, 0.004])],
        0.007,
      ),
      cell = 0.0056,
      low: P3 = [-0.042, -0.024, -0.052],
      n: P3 = [16, 10, 14],
      grid = new Float32Array(n[0] * n[1] * n[2]);
    for (let i = 0; i < grid.length; i++)
      grid[i] = one(
        low[0] + (i % n[0]) * cell,
        low[1] + (Math.floor(i / n[0]) % n[1]) * cell,
        low[2] + Math.floor(i / (n[0] * n[1])) * cell,
      );
    const { position: p, index } = net(grid, n, low, cell),
      nor: number[] = [],
      E = 0.0015;
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = [p[i], p[i + 1], p[i + 2]],
        g = [
          one(x + E, y, z) - one(x - E, y, z),
          one(x, y + E, z) - one(x, y - E, z),
          one(x, y, z + E) - one(x, y, z - E),
        ],
        l = Math.hypot(...g) || 1;
      nor.push(g[0] / l, g[1] / l, g[2] / l);
    }
    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * (spine.length - 1.6) + 0.5,
        a = Math.min(spine.length - 2, Math.floor(t)),
        at = spine[a].clone().lerp(spine[a + 1], t - a),
        s = 1.12 - (i / count) * 0.36,
        on = t < 1.6 ? 'pelvis' : t < 3.6 ? 'spine' : t < 6.6 ? 'chest' : 'neck';
      heap.add(
        on,
        p.map((q, j) => q * s + at.getComponent(j % 3)),
        nor,
        Array.from({ length: p.length / 3 }, () => 0),
        index,
      );
    }
  }

  // the chest
  const top = rest.neck.y - 0.035,
    low = rest.spine.y + 0.085,
    /** The bones keep away from a belly or a thick jacket. */
    ahead = (y: number) => Math.min(front(position, y) - 0.035, back(y) + 0.255),
    breast = [top - 0.015, top - 0.075, top - 0.15].map((y) => v(0, y, ahead(y)));
  for (let i = 0; i < 11; i++) {
    const k = i / 10,
      y = top + (low - top) * k,
      behind = back(y) + 0.045,
      w = 0.062 + 0.078 * Math.sin(Math.min(1, k * 1.25 + 0.12) * Math.PI * 0.62),
      loose = i > 8,
      last = loose ? 0.52 : 0.9,
      drop = 0.055 + 0.05 * k,
      z = ahead(Math.max(low + 0.03, y - drop * 0.7));
    for (const s of [1, -1]) {
      const line = Array.from({ length: 15 }, (_, j) => {
        const a = (j / 14) * last * Math.PI,
          m = (1 - Math.cos(a)) / 2;
        return v(
          s * (0.012 + (w - 0.012) * Math.sin(Math.min(a * 0.94 + 0.1, Math.PI * 0.95)) ** 0.85),
          y - drop * m + (i > 5 && !loose ? 0.05 * Math.max(0, m - 0.7) * (i - 5) * 0.6 : 0),
          behind + (z - behind) * m,
        );
      });
      snap(
        heap,
        'chest',
        line,
        (t) => [0.0082 - 0.002 * t, 0.0048],
        [0.2, 0.42, 0.6, 0.8].map((b, j) => b + (rand(i * 5 + j + s) - 0.5) * 0.12),
        i * 9 + s,
        8,
      );
    }
  }
  snap(
    heap,
    'chest',
    [...breast, v(0, breast[2].y - 0.03, breast[2].z - 0.004)],
    (t) => [0.017 - 0.006 * Math.abs(t - 0.2), 0.0065],
    [0.3, 0.62],
    77,
    10,
    v(1, 0, 0),
  );

  // shoulder blades
  for (const s of [1, -1] as const) {
    const y = rest.uarmL.y - 0.075,
      z = back(y) + 0.036,
      x = s * 0.105;
    shatter(
      heap,
      'chest',
      lump(
        [
          ball([x, y, z], [0.038, 0.06, 0.0055]),
          bar([x - s * 0.03, y + 0.022, z - 0.004], [x + s * 0.05, y + 0.05, z + 0.012], 0.005, 0.007),
        ],
        [],
        0.006,
      ),
      [x - 0.062, y - 0.064, z - 0.014],
      [x + 0.062, y + 0.066, z + 0.024],
      0.0045,
      [
        [x, y + 0.04, z],
        [x + s * 0.01, y - 0.005, z],
        [x - s * 0.01, y - 0.045, z],
      ],
    );
  }

  // the hips
  {
    const { y } = rest.pelvis,
      z = back(y) + 0.115,
      at = (p: P3): P3 => [p[0], p[1] + y, p[2] + z],
      bowl = ball(at([0, 0.03, 0]), [0.122, 0.095, 0.082]),
      hollow = ball(at([0, 0.034, 0.004]), [0.112, 0.088, 0.073]),
      wings: Dist = (px, py, pz) =>
        Math.max(bowl(px, py, pz), -hollow(px, py, pz), py - y - 0.07 + Math.abs(pz - z) * 0.3),
      hips = lump(
        [
          wings,
          ball(at([0, 0.02, -0.078]), [0.034, 0.055, 0.014]),
          ...both((s) => [
            bar(at([s * 0.095, -0.035, 0.012]), at([s * 0.006, -0.05, 0.062]), 0.013, 0.011),
            bar(at([s * 0.095, -0.035, 0.005]), at([s * 0.05, -0.095, -0.012]), 0.015, 0.011),
            bar(at([s * 0.05, -0.095, -0.012]), at([s * 0.01, -0.058, 0.056]), 0.0095),
            ball([s * Math.abs(rest.thighL.x), rest.thighL.y, z + 0.004], [0.027, 0.027, 0.027]),
          ]),
        ],
        [ball(at([0, 0.075, 0.1]), [0.088, 0.1, 0.085]), ball(at([0, -0.06, 0.01]), [0.036, 0.055, 0.045])],
        0.012,
      );
    shatter(
      heap,
      'pelvis',
      hips,
      at([-0.14, -0.112, -0.096]),
      at([0.14, 0.09, 0.09]),
      0.0068,
      (
        [
          [0, 0.03, -0.08],
          [0.004, -0.02, -0.07],
          [0.07, 0.06, -0.05],
          [-0.075, 0.055, -0.045],
          [0.115, 0.04, 0.0],
          [-0.115, 0.045, 0.01],
          [0.1, -0.03, 0.01],
          [-0.1, -0.03, 0.0],
          [0.045, -0.05, 0.045],
          [-0.03, -0.055, 0.05],
          [0.05, -0.09, -0.01],
          [-0.05, -0.09, -0.01],
        ] as P3[]
      ).map(at),
    );
  }

  // everything long
  bonesOf(rest, back).forEach(({ a, b, ra, rb, on, spongy }, i) => {
    if (/^(spine|neck|pelvis)$/.test(on)) return;
    const small = /^(hand|foot)/.test(on) || on === 'chest',
      thigh = on.startsWith('thigh'),
      r = (t: number): [number, number] => {
        // thin in the middle, with a knob at both ends
        const knob = Math.exp(-((t / 0.09) ** 2)) + Math.exp(-(((1 - t) / 0.09) ** 2)),
          w = (ra + (rb - ra) * t) * (0.78 + 0.62 * knob);
        return [w, w * (0.95 - 0.12 * knob)];
      };
    snap(
      heap,
      on,
      [v(...a), v(...b)],
      spongy ? (t) => [ra + (rb - ra) * t, (ra + (rb - ra) * t) * 0.8] : r,
      small ? [0.5] : [0.24, 0.38, 0.5, 0.6, 0.77].map((t, j) => t + (rand(i * 3 + j) - 0.5) * 0.07),
      i + 200,
      thigh ? 14 : 10,
      v(1, 0, 0),
    );
  });
  // fingers and thumbs
  for (const n of ['L', 'R'])
    for (const f of ['thumb', 'index', 'middle', 'ring', 'little']) {
      const some = [1, 2, 3].map((k) => rest[f + k + n]).filter(Boolean);
      some.forEach((p, i) => {
        const next =
          some[i + 1] ??
          p
            .clone()
            .multiplyScalar(2)
            .sub(some[i - 1] ?? rest['hand' + n])
            .lerp(p, 0.35);
        snap(
          heap,
          f + (i + 1) + n,
          [p, next],
          (t) => {
            const w = 0.0046 * (1 + 0.45 * Math.abs(t - 0.5) * 2);
            return [w, w];
          },
          [],
          i,
          6,
        );
      });
    }
  return heap.done();
}
