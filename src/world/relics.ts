// Stone, bone, rope and iron for the arenas to be built from. Each shape is made the first time it is asked for.
import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Vector2,
  Vector3,
  type Shape,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rand as r } from './materials.ts';
import { ball, bar, block, cord, sculpt, type Look, type Lump, type P3 } from './sculpt.ts';
import { horn } from './shapes.ts';
import { of, type Kind } from './stuff.ts';

export const both = <T>(f: (side: number) => T | T[]) => [-1, 1].flatMap(f) as T[];
/** Put shapes that have been given what they are made of together. Corners stay shared between triangles, which the
 *  graphics card draws several times faster. */
export const join = (g: BufferGeometry[]) => {
  const q = mergeGeometries(
    g.map((p) =>
      p.index ? p : p.setIndex(Array.from({ length: p.attributes.position.count }, (_, i) => i)),
    ),
  );
  if (!q) throw new Error('shapes that differ in what they have can’t be joined');
  return q;
};
/** A copy that differs from the one it is made from in place, turn and size. */
export const copy = (
  g: BufferGeometry,
  x: number,
  y: number,
  z: number,
  s: P3 = [1, 1, 1],
  ry = 0,
  rz = 0,
  rx = 0,
) =>
  g
    .clone()
    .scale(...s)
    .rotateX(rx)
    .rotateY(ry)
    .rotateZ(rz)
    .translate(x, y, z);

/** Uneven, about -1 to 1. `k` is how fine it is. */
export const grit = (x: number, y: number, z: number, k: number) =>
  (Math.sin(x * k + Math.sin(y * k * 0.73) * 2.1) * Math.sin(y * k * 1.13 + z * k * 0.9 + 1.7) +
    Math.sin(z * k * 1.21 + Math.sin(x * k * 0.61 + 4) * 1.9) * Math.cos(y * k * 0.83)) *
  0.5;

/** A box with its edges taken off. */
export const slab = (w: number, h: number, d: number, kind: Kind, color: string, blood = 0, round = 3) =>
  of(new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.1, h / 2.1, d / 2.1)), kind, color, blood);
export const rod = (r1: number, r2: number, h: number, kind: Kind, color: string, blood = 0, n = 20) =>
  of(new CylinderGeometry(r1, r2, h, n), kind, color, blood);
/** Turned on a lathe. Points are how far out, and how high. */
export const turned = (p: [number, number][], kind: Kind, color: string, blood = 0, n = 32) =>
  of(
    new LatheGeometry(
      p.map(([a, b]) => new Vector2(a, b)),
      n,
    ),
    kind,
    color,
    blood,
  );
/** Cut out of a plate, with its edges taken off. The middle of its thickness is z = 0. */
export const plate = (
  q: Shape,
  deep: number,
  kind: Kind,
  color: string,
  blood = 0,
  edge = 2.5,
  curveSegments = 14,
) =>
  of(
    new ExtrudeGeometry(q, {
      depth: deep - edge * 2,
      bevelThickness: edge,
      bevelSize: edge,
      bevelOffset: -edge,
      bevelSegments: 1,
      curveSegments,
    }).translate(0, 0, -deep / 2 + edge),
    kind,
    color,
    blood,
  );

/** Three strands twisted round each other. */
export function rope(points: Vector3[], thick: number, step = 11, color = '#a8854c', closed = false) {
  const c = new CatmullRomCurve3(points, closed),
    n = Math.max(8, Math.round(c.getLength() / step)),
    { normals, binormals } = c.computeFrenetFrames(n, closed),
    N = 9,
    pos: number[] = [],
    shade: number[] = [],
    ix: number[] = [],
    // a whole number of turns, so that the ends of a closed one meet
    turn = (Math.max(1, Math.round((c.getLength() / (thick * 7.5)) * 3)) / 3) * Math.PI * 2;
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n);
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * Math.PI * 2,
        round = Math.abs(Math.cos(1.5 * (a - (turn * i) / n))),
        k = thick * (0.68 + 0.36 * Math.sqrt(round));
      p.clone()
        .addScaledVector(normals[i], Math.cos(a) * k)
        .addScaledVector(binormals[i], Math.sin(a) * k)
        .toArray(pos, pos.length);
      shade.push(0.25 + 0.75 * round);
      if (i === n || j === N) continue;
      const o = i * (N + 1) + j;
      ix.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  of(g, 'cloth', color);
  shade.forEach((v, i) => g.attributes.mat.setY(i, v));
  return g;
}

/** A tusk or a rib: grooved along its length, old and dark at the root, and worn pale at the tip. */
export function tusk(points: Vector3[], thick: number, seg = 26, color = '#b59a74', blood = 0) {
  const g = mergeVertices(of(horn(points, thick, seg), 'bone', color, blood, true)),
    { uv, color: c, mat } = g.attributes;
  for (let i = 0; i < uv.count; i++) {
    const k = uv.getY(i) / 4,
      q = (0.42 + 0.75 * Math.min(1, k * 1.6)) * (0.9 + 0.1 * Math.sin(uv.getX(i) * Math.PI * 12));
    c.setXYZ(i, c.getX(i) * q, c.getY(i) * q, c.getZ(i) * q);
    mat.setY(i, 0.4 + 0.6 * Math.min(1, k * 5));
    mat.setZ(i, blood * (1.2 - k));
  }
  g.deleteAttribute('uv');
  return g;
}

/** A skull about 60 units across, looking along +z. */
export function skull(cell: number) {
  const bone: Look = { color: '#c2a981', kind: 'bone', blood: 0.24 },
    old: Look = { color: '#a5865c', kind: 'bone', blood: 0.3 },
    hole: Look = { color: '#0d0604', kind: 'bone', blood: 0, cut: true },
    tooth: Look = { color: '#cdb98e', kind: 'bone', blood: 0.34 };
  // teeth stand along a curve, a few of them gone
  const teeth = (y: number, h: number, n: number, z: number, gone: number[]) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / (n - 1) - 0.5) * 2.3,
        x = Math.sin(a) * 10.4,
        q = z + Math.cos(a) * 9.6;
      return gone.includes(i) ? [] : bar([x, y, q - 0.8], [x * 0.98, y + h, q], 1.75, 1.35, tooth);
    }).flat();
  const lumps: Lump[] = [
    ball([0, 7, -5], [23, 22, 28], bone),
    ball([0, 12, 8], [18, 15, 16], bone),
    ...both((q) => [
      // brow, cheekbone and the arch back to the ear
      bar([q * 3, 3.5, 23], [q * 17, 3, 16], 3.8, 3.4, bone),
      ...cord(
        [
          [q * 8, -11, 22, 3.6],
          [q * 16, -11, 17, 3.8],
          [q * 21.5, -7, 7, 2.6],
          [q * 21.5, -5, -7, 2.6],
        ],
        old,
      ),
      bar([q * 18.5, 3, 15], [q * 18.5, -10, 14], 2.5, 2.7, bone),
      // jaw
      ...cord(
        [
          [q * 19, -8, -5, 3],
          [q * 18.5, -25, -1, 4],
          [q * 13, -34, 12, 4.2],
          [0, -38, 21.5, 4.8],
        ],
        old,
      ),
    ]),
    ball([0, -15, 14], [11, 9.5, 11], bone),
    bar([0, 2, 24], [0, -7, 28], 2.4, 1.8, bone),
    ...teeth(-21.5, -5.6, 10, 11.5, [2]),
    ...teeth(-34, 5.2, 9, 10.5, [6]),
    // eyes, nose, temples, and the gap behind the teeth
    ...both((q) => [
      ball([q * 10.2, -3.6, 26], [7.6, 6.7, 14], hole),
      ball([q * 29, -1, 6], [8, 12, 11], { ...old, color: '#6b5034', cut: true }),
      ball([q * 2.3, -14, 28], [2.3, 4.6, 7], hole),
    ]),
    ball([0, -29, 6], [15, 5.5, 13], hole),
    // whatever ended it
    ball([13, 25, 13], [5.5, 5, 7], hole),
    bar([12, 24, 14], [3, 29, 6], 0.7, 0.4, hole),
    bar([14, 22, 14], [20, 12, 14], 0.7, 0.3, hole),
  ];
  return sculpt({
    lumps,
    from: [-28, -46, -36],
    to: [28, 34, 36],
    cell,
    melt: 3.2,
    rough: 0.5,
    bumps: (x, y, z) => grit(x, y, z, 0.33) * 0.35 + grit(x, y, z, 0.12) * 0.4,
  });
}

/** Leave out the triangles that nobody can see from where they can stand. */
export function front(g: BufferGeometry, seen: (at: Vector3, normal: Vector3) => boolean) {
  const { position, normal } = g.attributes,
    a = new Vector3(),
    n = new Vector3(),
    shows = Array.from({ length: position.count }, (_, i) =>
      seen(a.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i)),
    ),
    ix = g.index!,
    // and the corners that only they use
    moved = new Map<number, number>(),
    keep: number[] = [];
  for (let i = 0; i < ix.count; i += 3) {
    const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    if (!t.some((v) => shows[v])) continue;
    for (const v of t) {
      if (!moved.has(v)) moved.set(v, moved.size);
      keep.push(moved.get(v)!);
    }
  }
  const q = new BufferGeometry();
  for (const [name, from] of Object.entries(g.attributes)) {
    const k = from.itemSize,
      to = new Float32Array(moved.size * k);
    for (const [v, at] of moved) for (let c = 0; c < k; c++) to[at * k + c] = from.array[v * k + c];
    q.setAttribute(name, new Float32BufferAttribute(to, k));
  }
  return q.setIndex(keep);
}

/** The end of a long bone, pointing along +z. */
export const knuckle = (cell = 2.2) => {
  const look: Look = { color: '#b39a70', kind: 'bone', blood: 0.2 };
  return sculpt({
    lumps: [
      bar([0, 0, -26], [0, 0, 0], 6.5, 7.5, look),
      ball([-6.5, 0, 6], [8.4, 9, 8.5], look),
      ball([6.5, 1, 5], [8.2, 8.4, 8.2], look),
      ball([0, 7, 10], [2.6, 6, 6], { ...look, color: '#7d6440', cut: true }),
    ],
    from: [-17, -11, -28],
    to: [17, 12, 17],
    cell,
    melt: 4,
    rough: 0.4,
    bumps: (x, y, z) => grit(x, y, z, 0.4) * 0.35,
  });
};

/** A hewn stone, 100 units each way, with corners knocked off. */
export const hewn = (seed: number, color = '#7a7078', cell = 5, blood = 0) => {
  const look: Look = { color, kind: 'stone', blood };
  return sculpt({
    lumps: [
      block([0, 0, 0], [49, 49, 49], 6, look),
      ...Array.from({ length: 5 }, (_, i) => {
        const q = (k: number) => (r(seed * 7 + i * 3 + k) > 0.5 ? 1 : -1),
          a = 40 + r(seed + i * 5) * 22;
        return ball([q(0) * a, q(1) * 58, q(2) * a], 13 + r(seed + i) * 14, { ...look, cut: true });
      }),
    ],
    from: [-52, -52, -52],
    to: [52, 52, 52],
    cell,
    melt: 4,
    rough: 3,
    bumps: (x, y, z) => grit(x + seed * 31, y, z, 0.055) * 2.2 + grit(x, y + seed * 17, z, 0.17) * 0.8,
  });
};

/** The sacred stone: hacked into shape, with a socket for its eye. */
export function boulderShape() {
  const look: Look = { color: '#847688', kind: 'stone' },
    // flat faces all round
    faces = Array.from({ length: 26 }, (_, j) => {
      const y = 1 - (j + 0.5) / 13,
        e = Math.sqrt(1 - y * y);
      return [Math.cos(j * 2.4) * e, y, Math.sin(j * 2.4) * e, 54 + r(j + 2) * 8];
    });
  const body: Lump = {
    ...look,
    blood: 0,
    d(x, y, z) {
      let d = -1e3;
      for (const [a, b, c, k] of faces) {
        const e = x * a + y * b + z * c - k,
          h = Math.max(0, 3 - Math.abs(d - e)) / 3;
        d = Math.max(d, e) + h * h * 0.75;
      }
      return d;
    },
  };
  // the way the eye looks, as boulder() in lake.ts places it
  const out = new Vector3(0, Math.sin(0.35), Math.cos(0.35)),
    up = new Vector3(0, Math.cos(0.35), -Math.sin(0.35)),
    mid = new Vector3(2, 26, 42).addScaledVector(out, 7);
  return sculpt({
    lumps: [
      body,
      // a heavy rim round the socket
      ...cord(
        Array.from({ length: 17 }, (_, i): [number, number, number, number] => {
          const a = (i / 16) * Math.PI * 2,
            p = mid.clone().addScaledVector(up, Math.sin(a) * 19);
          return [p.x + Math.cos(a) * 28, p.y, p.z - Math.abs(Math.cos(a)) * 9, 5.5 + 1.8 * Math.sin(a)];
        }),
        look,
      ),
      ball([2, 26, 42], [26.5, 25, 25], { ...look, color: '#3c2a35', cut: true }),
      // a crack out of its corner
      ...cord(
        [
          [30, 24, 46, 1.6],
          [44, 10, 36, 1.8],
          [50, -14, 26, 1.4],
          [42, -36, 26, 0.7],
        ],
        { ...look, color: '#1c1218', cut: true },
      ),
    ],
    from: [-68, -68, -68],
    to: [68, 68, 72],
    cell: 4.3,
    melt: 4,
    rough: 1.6,
    bumps: (x, y, z) => grit(x, y, z, 0.07) * 1.1 + grit(x, y, z, 0.24) * 0.5,
  });
}
/** How far the surface of that stone is from its upright axis, at a height and an angle, so a rope can go round it. */
export function girth(g: BufferGeometry, y: number, turns: number) {
  const far = new Float32Array(turns),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getY(i) - y) > 6) continue;
    const a = Math.atan2(p.getZ(i), p.getX(i)) / (Math.PI * 2),
      k = Math.round((a + 1) * turns) % turns;
    far[k] = Math.max(far[k], Math.hypot(p.getX(i), p.getZ(i)));
  }
  return far;
}
