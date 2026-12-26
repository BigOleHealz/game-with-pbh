// The shapes of the innards. Each is described as a few soft blobs that melt into each other, and turned into a
// mesh once, when the game starts. They are flattest along z, which is how they come to lie on the floor.
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import type { PieceKind } from '../gore.ts';
import { TISSUE, type Tissue } from './flesh.ts';
import { rand } from './materials.ts';
import { net } from './nets.ts';

type P3 = [number, number, number];
type Tint = string | ((x: number, y: number, z: number) => string);
interface Blob {
  /** Distance to its surface, below 0 inside. */
  d(x: number, y: number, z: number): number;
  tint: Tint;
  /** Carved out instead of added. */
  cut?: boolean;
  /** Has an edge of its own, and doesn't melt into the others. */
  hard?: boolean;
}
interface Shape {
  blobs: Blob[];
  /** Half the size of the box it fits in. */
  box: P3;
  /** Size of the details that survive. */
  cell: number;
  /** How much larger they may be from far away, if not `ROUGH`. Thin shapes fall apart sooner. */
  rough?: number;
  /** How far neighbouring blobs melt together. */
  melt: number;
  /** 1 is wet flesh, 0 is bone. */
  soft: number;
  /** What kind of flesh it is. */
  of?: Tissue;
  /** Pushes the surface in and out. */
  bumps?(x: number, y: number, z: number): number;
}

const ball = (c: P3, r: P3, tint: Tint, cut = false): Blob => {
  const least = Math.min(...r);
  return {
    tint,
    cut,
    d: (x, y, z) => (Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * least,
  };
};
/** A round bar from a to b, whose ends may differ in thickness. */
const bar = (a: P3, b: P3, ra: number, rb: number, tint: Tint, cut = false): Blob => {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    ll = ux * ux + uy * uy + uz * uz || 1;
  return {
    tint,
    cut,
    d(x, y, z) {
      const px = x - a[0],
        py = y - a[1],
        pz = z - a[2],
        t = Math.max(0, Math.min(1, (px * ux + py * uy + pz * uz) / ll));
      return Math.hypot(px - ux * t, py - uy * t, pz - uz * t) - (ra + (rb - ra) * t);
    },
  };
};
/** Bars end to end. Each point is x, y, z and thickness. */
const tube = (p: [...P3, number][], tint: Tint, cut = false) =>
  p.slice(1).map((q, i) => bar([p[i][0], p[i][1], p[i][2]], [q[0], q[1], q[2]], p[i][3], q[3], tint, cut));

const BONE = '#dccba4',
  RAW = '#86161c',
  DARK = '#2a0408',
  FAT = '#dcb878',
  PINK = '#c08c78';
const wave = (x: number, y: number, z: number) =>
  Math.sin(x * 0.31 + Math.sin(y * 0.23) * 2) * Math.sin(y * 0.29 + z * 0.35 + 1) +
  Math.sin(z * 0.4 + x * 0.17);

/** Everything but the ones that are easier to make another way. */
const SHAPES: Record<Exclude<Organ, 'eye' | 'stone'>, Shape> = {
  heart: {
    box: [21, 30, 15],
    cell: 2.29,
    melt: 3,
    soft: 1,
    of: 'muscle',
    blobs: [
      ball([1, -1, 0], [15, 14, 11], '#74181c'),
      bar([0, -4, 1], [4, -18, 2], 10, 4.5, '#74181c'),
      ball([-10, 8, 2], [8, 7.5, 7], '#5e161c'),
      ball([10, 7, 0], [8.5, 8, 7.5], '#5e161c'),
      ...tube(
        [
          [-1, 9, 0, 5],
          [0, 19, 0, 4.6],
          [6, 24, -1, 4.4],
          [13, 20, -2, 4.2],
        ],
        '#c08a74',
      ),
      ...tube(
        [
          [-8, 9, 1, 3.6],
          [-9, 24, 1, 3.6],
        ],
        '#4e4458',
      ),
      ...tube(
        [
          [3, 10, 5, 4],
          [-4, 18, 6, 3.6],
          [-14, 19, 5, 3.4],
        ],
        '#5e5064',
      ),
      // yellow fat along the grooves
      ...tube(
        [
          [-8, 3, 9, 1.6],
          [2, 2, 11, 1.8],
          [12, 3, 7, 1.5],
        ],
        FAT,
      ),
      ...tube(
        [
          [1, 3, 11, 1.5],
          [2, -8, 11, 1.2],
          [4, -17, 7, 0.7],
        ],
        FAT,
      ),
      bar([12, 20.5, -2], [17, 18, -2], 2.7, 2.7, DARK, true),
      bar([-9, 22, 1], [-9, 30, 1], 2.3, 2.3, DARK, true),
      bar([-13, 19, 5], [-20, 19, 5], 2.2, 2.2, DARK, true),
    ],
    bumps: (x, y, z) => wave(x, y, z) * 0.35,
  },
  liver: {
    box: [32, 17, 12],
    cell: 2.56,
    melt: 5,
    soft: 1,
    blobs: [
      ball([-10, 1, 0], [19, 13, 8], '#4c1a14'),
      ball([14, 3, 0], [15, 8, 5.5], '#562018'),
      ball([4, -4, 1], [13, 7, 6], '#441510'),
      ...tube(
        [
          [-2, -6, 6, 3.4],
          [5, -12, 6, 4],
        ],
        '#5d6a2a',
      ),
      ...tube(
        [
          [3, 2, 6, 1.8],
          [8, -1, 8, 2],
          [13, -5, 8, 1.6],
        ],
        '#a87c60',
      ),
    ],
    bumps: (x, y, z) => wave(x * 0.8, y, z) * 0.6,
  },
  lung: {
    box: [19, 28, 13],
    cell: 2.43,
    melt: 4,
    soft: 1,
    of: 'lung',
    blobs: [
      ball([0, -5, 0], [14.5, 15, 9], '#b48480'),
      ball([-1, 6, 0], [10.5, 13, 7.5], '#be928a'),
      ...tube(
        [
          [-3, 8, 1, 3.6],
          [-7, 18, 1, 3.8],
          [-10, 26, 1, 3.8],
        ],
        (_x, y) => (y % 3 < 1.4 ? '#dccab0' : '#a8685e'),
      ),
      bar([-9.5, 23, 1], [-12, 32, 1], 2.5, 2.5, DARK, true),
    ],
    // the cleft between its lobes, and a spongy surface
    bumps: (x, y, z) => 1.9 * Math.exp(-(((y + 2 - x * 0.55) / 1.5) ** 2)) + wave(x * 2, y * 2, z * 2) * 0.35,
  },
  stomach: {
    box: [34, 26, 13],
    cell: 2.56,
    melt: 5,
    soft: 1,
    of: 'gut',
    blobs: [
      ...tube(
        [
          [-15, 24, 0, 3.8],
          [-13, 14, 0, 4.5],
          [-12, 5, 0, 10],
          [-5, -5, 0, 10.5],
          [8, -9, 0, 8],
          [20, -5, 0, 4.6],
          [27, 1, 0, 4],
        ],
        PINK,
      ),
      ...tube(
        [
          [-3, 7, 0, 2],
          [6, 1, 1, 2.4],
          [17, 0, 1, 1.4],
        ],
        FAT,
      ),
      bar([-15, 23, 0], [-15.5, 30, 0], 2.4, 2.4, DARK, true),
      bar([26.5, 1, 0], [32, 5, 0], 2.6, 2.6, DARK, true),
    ],
    bumps: (x, y, z) => Math.sin((x * 0.5 - y) * 0.75 + Math.sin(x * 0.2 + z * 0.2) * 1.5) * 0.45,
  },
  kidney: {
    box: [21, 17, 9],
    cell: 2.03,
    melt: 2.5,
    soft: 1,
    blobs: [
      ...tube(
        [
          [1, 8, 0, 6],
          [-5, 3, 0, 7],
          [-5, -3, 0, 7],
          [1, -8, 0, 6],
        ],
        '#551a18',
      ),
      ball([4, 0, 0], [5, 4.5, 4.5], FAT),
      ...tube(
        [
          [4, -1, 0, 2.4],
          [10, -5, 1, 1.9],
          [18, -7, 0, 1.6],
        ],
        '#d8b680',
      ),
      ...tube(
        [
          [4, 2, 1, 1.9],
          [14, 5, 0, 1.7],
        ],
        '#8c2426',
      ),
    ],
  },
  brain: {
    box: [23, 19, 16],
    cell: 2.03,
    melt: 2,
    soft: 0.8,
    of: 'brain',
    blobs: [
      ball([0, 7, 1], [20, 9, 12], '#c4a294'),
      ball([0, -7, 1], [20, 9, 12], '#c4a294'),
      ball([-15, 0, -7], [7, 9, 6], '#ae8474'),
      ...tube(
        [
          [-14, 0, -8, 3.6],
          [-20, 0, -12, 3],
        ],
        '#d8bca4',
      ),
    ],
    // deep, winding folds
    bumps: (x, y, z) =>
      1.5 *
      (1 -
        Math.min(
          1,
          Math.abs(Math.sin(x * 0.3 + Math.sin(y * 0.36 + z * 0.2) * 1.5 + Math.sin(z * 0.3) * 0.8)) * 1.5,
        )) **
        2,
  },
  meat: {
    box: [21, 17, 12],
    cell: 2.29,
    rough: 1,
    melt: 4,
    soft: 1,
    of: 'muscle',
    blobs: [
      ball([-4, 0, 0], [13, 11, 8], RAW),
      ball([7, 3, 1], [10, 8, 7], '#982226'),
      ball([6, -6, 0], [8, 6, 6], '#661216'),
      ball([-5, 5, 5], [11, 6, 3.5], FAT),
      bar([8, 0, 0], [19, -3, 1], 2.2, 1.4, BONE),
    ],
    bumps: (x, y, z) => wave(x * 1.6, y * 1.4, z * 1.6) * 1.2,
  },
  strip: {
    box: [32, 10, 7],
    cell: 2.03,
    rough: 1.5,
    melt: 3,
    soft: 1,
    of: 'muscle',
    blobs: [
      ...tube(
        [
          [-26, -2, 0, 1.4],
          [-15, 2, 0, 3.6],
          [-2, -2, 0, 4.4],
          [12, 2, 0, 3.6],
          [27, -1, 0, 1.2],
        ],
        '#8c1a1e',
      ),
      ...tube(
        [
          [-24, 1, 1, 1],
          [-10, 5, 0, 2.2],
          [6, 2, 1, 2.4],
          [22, 4, 0, 0.9],
        ],
        '#701418',
      ),
      ...tube(
        [
          [-30, -3, 0, 0.8],
          [-20, 0, 2, 1.3],
        ],
        '#dcc8b0',
      ),
      ...tube(
        [
          [19, 1, 2, 1.3],
          [30, -2, 0, 0.7],
        ],
        '#dcc8b0',
      ),
    ],
    bumps: (x, y, z) => Math.sin(y * 2.4 + z * 2 + Math.sin(x * 0.2)) * 0.4,
  },
  bone: {
    box: [30, 13, 8],
    cell: 1.89,
    melt: 3.5,
    soft: 0,
    blobs: [
      bar([-20, 0, 0], [17, 0, 0], 4.2, 3.9, (x) => (x > 12 ? '#9c5040' : BONE)),
      ball([-23, 5.5, 0], [6, 5.6, 5.6], '#e6d9ba'),
      ball([-23, -5.5, 0], [6, 5.6, 5.6], '#e6d9ba'),
      bar([10, 2, 0], [25, 3.5, 1], 2, 0.6, BONE),
      bar([10, -2, 1], [21, -4, 0], 2, 0.5, BONE),
      // shreds still holding on
      ball([-13, 2, 2], [6, 4, 4], RAW),
      ball([15, 0, 0], [5, 4.4, 4.4], '#661216'),
      bar([14, 0, 0], [26, 0, 0], 1.8, 2.4, DARK, true),
    ],
  },
  ribs: {
    box: [31, 27, 17],
    cell: 2.16,
    rough: 1,
    melt: 1.6,
    soft: 0,
    blobs: [
      ...tube(
        [
          [0, 22, 9, 3.6],
          [0, 4, 11, 3.2],
          [0, -14, 10, 3],
          [0, -23, 8, 1.6],
        ],
        '#d0bd94',
      ),
      ...[1, -1].flatMap((s) =>
        [0, 1, 2, 3].flatMap((i) => {
          const y = 18 - i * 10,
            w = (i === 0 ? 19 : 25) - (i === 3 ? 3 : 0),
            // some are snapped off short
            short = rand(i + s * 3 + 9) > 0.62;
          return tube(
            [
              [s * 2, y, 10, 2.1],
              [s * w * 0.55, y + 2, 11, 2.2],
              [s * w * 0.93, y - 1, 5, 2.3],
              [s * w, y - 5, -3, short ? 1 : 2.2],
              ...(short ? [] : [[s * w * 0.8, y - 9, -11, 1.4] as [...P3, number]]),
            ],
            BONE,
          );
        }),
      ),
      // flesh between them
      ...[1, -1].flatMap((s) => [
        ball([s * 11, 13.5, 9.5], [9, 5, 1.9], RAW),
        ball([s * 13, 3.5, 9], [11, 5, 2], '#661216'),
        ball([s * 11, -6.5, 8.5], [8, 4.6, 1.9], RAW),
        ball([s * 22, 4, 1.5], [2, 6, 6.5], '#661216'),
        ball([s * 21.5, -6, 0], [2, 5, 6], RAW),
      ]),
    ],
  },
  spine: {
    box: [39, 14, 12],
    cell: 2.03,
    rough: 1.5,
    melt: 1.4,
    soft: 0,
    blobs: [
      ...tube(
        [
          [-36, 2, 0, 1.6],
          [-12, 0, 0, 2.4],
          [12, 1, 0, 2.4],
          [37, -3, 0, 1.4],
        ],
        '#7c1c22',
      ),
      ...Array.from({ length: 7 }, (_, i) => {
        const x = -28 + i * 9.4,
          y = Math.sin(i * 0.8) * 1.6;
        return [
          ball([x, y, 0], [3.6, 5.2, 5.2], BONE),
          bar([x, y + 3, 0], [x - 2.5, y + 11, 0], 1.9, 1, BONE),
          bar([x, y, 3], [x - 1, y + 3, 9.5], 1.7, 1, BONE),
          bar([x, y, -3], [x - 1, y + 3, -9.5], 1.7, 1, BONE),
          ball([x + 4.7, y, 0], [1.6, 4.4, 4.4], '#a87468'),
        ];
      }).flat(),
    ],
  },
  jaw: {
    box: [24, 19, 9],
    cell: 1.62,
    melt: 1.8,
    soft: 0,
    blobs: [
      ...tube(
        [
          [-19, 15, 0, 2.8],
          [-18, 4, 0, 3.6],
          [-12, -8, 0, 3.8],
          [0, -13, 0, 4.2],
          [12, -8, 0, 3.8],
          [18, 4, 0, 3.6],
          [19, 15, 0, 2.8],
        ],
        BONE,
      ),
      ...tube(
        [
          [-15, 1, 3, 2.2],
          [-9, -8, 3, 2.3],
          [0, -11, 3, 2.4],
          [9, -8, 3, 2.3],
          [15, 1, 3, 2.2],
        ],
        '#98403e',
      ),
      ...Array.from({ length: 11 }, (_, i) => {
        const a = ((i - 5) / 5) * 1.32,
          x = Math.sin(a) * 15.5,
          y = 3 - Math.cos(a) * 14;
        const t = bar([x, y, 3], [x * 1.02, y * 1.02, i === 3 ? 4 : 8.6], 2, 1.75, '#ece2c4');
        return { ...t, hard: true };
      }),
      ball([-18, 11, 1], [4, 4, 3.6], RAW),
    ],
  },
  tongue: {
    box: [32, 13, 9],
    cell: 2.03,
    rough: 1.4,
    melt: 4,
    soft: 1,
    of: 'gut',
    blobs: [
      ball([12, 0, 0], [15, 9, 5], '#a85c54'),
      ball([-4, 0, 0], [13, 10, 6.5], '#9c4a46'),
      ball([-16, 1, -1], [10, 8, 6], RAW),
      ...tube(
        [
          [-20, 3, 0, 2.6],
          [-29, 6, 1, 1],
        ],
        '#661216',
      ),
      ...tube(
        [
          [-20, -3, 0, 2.2],
          [-28, -6, -1, 0.9],
        ],
        RAW,
      ),
      // the groove along its middle
      bar([-6, 0, 7.6], [22, 0, 6], 1.7, 1, '#7c3434', true),
    ],
    bumps: (x, y, z) => wave(x * 2.2, y * 2.2, z * 2) * 0.22,
  },
  windpipe: {
    box: [35, 13, 9],
    cell: 1.9,
    rough: 1.5,
    melt: 1.6,
    soft: 1,
    blobs: [
      // rings of gristle, and what holds them together
      ...tube(
        [
          [-24, 1, 0, 5],
          [0, -1, 0, 5],
          [18, 1, 0, 4.8],
        ],
        (x) => (Math.abs((((x + 60) % 6) - 3) / 3) > 0.42 ? '#d8cbb0' : '#8c4640'),
      ),
      ...tube(
        [
          [18, 1, 0, 3.8],
          [31, 9, 0, 3],
        ],
        (x) => (x > 30 ? DARK : '#a8706a'),
      ),
      ...tube(
        [
          [18, 1, 0, 3.8],
          [31, -7, 1, 2.8],
        ],
        (x) => (x > 30 ? DARK : '#a8706a'),
      ),
      ball([-26, 1, 1.5], [5, 6.6, 6], '#cdbd9c'),
      ...tube(
        [
          [-20, 5, -1, 1.8],
          [0, 5.4, -1, 1.5],
          [15, 6, 1, 0.8],
        ],
        RAW,
      ),
      bar([-36, 1, 1.5], [-22, 1, 1], 3, 2.2, DARK, true),
    ],
    bumps: (x) => (x < 16 ? Math.cos(((x + 60) / 6) * Math.PI * 2) * 0.35 : 0),
  },
  fat: {
    box: [22, 17, 10],
    cell: 2.29,
    rough: 1.4,
    melt: 1.4,
    soft: 1,
    blobs: [
      ...Array.from({ length: 11 }, (_, i) => {
        const a = i * 2.4,
          r = 4 + i * 1.05;
        return ball(
          [Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.85, (rand(i + 4) - 0.5) * 4],
          [5.4 + rand(i) * 2, 5 + rand(i + 20) * 1.6, 5],
          i % 3 ? '#d9b26c' : '#e0c48c',
        );
      }),
      ball([-3, -2, 4.6], [9, 5, 2.4], '#8c2a26'),
    ],
  },
  // one bone of a backbone that still hangs together
  vertebra: {
    box: [21, 10, 18],
    cell: 1.9,
    melt: 2.4,
    soft: 0,
    blobs: [
      ball([0, 0, 1], [9.5, 6, 8.5], BONE),
      ...[1, -1].map((s) => bar([s * 6, 0, -1], [s * 17, 1.5, -3], 3.2, 1.7, BONE)),
      bar([0, 0, -5], [0, -4, -13], 3.2, 1.6, BONE),
      ball([0, 5, 2], [7, 2.4, 6], RAW),
    ],
  },
  // looks a little to the right of the viewer
  skull: {
    box: [26, 34, 26],
    cell: 2.4,
    melt: 3,
    soft: 0,
    blobs: [
      ball([-1, 9, 0], [22, 20, 21], BONE),
      ball([7, -4, 5], [14, 12, 14], BONE),
      ball([6, -19, 6], [11, 5.5, 10], (_, y) => (y < -20 ? '#9c5040' : BONE)),
      ball([-12, -8, 4], [6, 10, 7], RAW),
      ball([1, 5, 20], [6.6, 6.4, 8], DARK, true),
      ball([17, 5, 14], [6, 6.4, 8], DARK, true),
      ball([11, -5, 20], [2.4, 4, 5], DARK, true),
      bar([0, -13.4, 19], [18, -13.4, 14], 1.1, 1.1, DARK, true),
    ],
  },
  tooth: {
    box: [6, 9, 5],
    cell: 1.22,
    rough: 1.5,
    melt: 1.4,
    soft: 0,
    blobs: [
      ball([0, 3, 0], [3.8, 3.6, 3], '#ece2c4'),
      bar([-1.8, 1, 0], [-2.6, -7, 0], 1.7, 0.7, '#e0b890'),
      bar([1.8, 1, 0], [2.4, -6, 0], 1.7, 0.7, '#d08a78'),
      ball([0, 7.4, 0], [2, 1.4, 1.4], '#cdb48a', true),
    ],
  },
};

/** Turn a shape into triangles. */
function mesh({ blobs, box, cell, melt, soft, of = 'organ', bumps }: Shape): BufferGeometry {
  const add = blobs.filter((b) => !b.cut),
    cut = blobs.filter((b) => b.cut);
  const dist = (x: number, y: number, z: number) => {
    let d = 1e9;
    for (const b of add) {
      const e = b.d(x, y, z),
        h = b.hard ? 0 : Math.max(0, melt - Math.abs(d - e)) / melt;
      d = Math.min(d, e) - h * h * melt * 0.25;
    }
    if (bumps && d < 4) d += bumps(x, y, z);
    for (const b of cut) d = Math.max(d, -b.d(x, y, z));
    return d;
  };
  const seen = new Map<string, Color>(),
    colour = (t: Tint, x: number, y: number, z: number) => {
      const s = typeof t === 'string' ? t : t(x, y, z);
      let c = seen.get(s);
      if (!c) seen.set(s, (c = new Color(s)));
      return c;
    };
  const [nx, ny, nz] = box.map((b) => Math.ceil((b * 2) / cell) + 3),
    at = (i: number, n: number) => (i - (n - 1) / 2) * cell,
    grid = new Float32Array(nx * ny * nz),
    id = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) grid[id(x, y, z)] = dist(at(x, nx), at(y, ny), at(z, nz));

  const { position: pos, index } = net(grid, [nx, ny, nz], [at(0, nx), at(0, ny), at(0, nz)], cell),
    nor: number[] = [],
    col: number[] = [],
    open: number[] = [],
    n = new Vector3(),
    c = new Color(),
    E = cell * 0.4;
  for (let i = 0; i < pos.length; i += 3) {
    const [X, Y, Z] = [pos[i], pos[i + 1], pos[i + 2]];
    n.set(
      dist(X + E, Y, Z) - dist(X - E, Y, Z),
      dist(X, Y + E, Z) - dist(X, Y - E, Z),
      dist(X, Y, Z + E) - dist(X, Y, Z - E),
    ).normalize();
    nor.push(n.x, n.y, n.z);
    // down in a fold, there is something else just outside
    open.push(
      [2.5, 6].reduce(
        (s, h) =>
          s + 0.5 * Math.min(1, Math.max(0, dist(X + n.x * h, Y + n.y * h, Z + n.z * h) / (h * 0.85))),
        0,
      ),
    );
    // the nearest blobs colour it
    c.setRGB(0, 0, 0);
    let sum = 0;
    for (const b of add) {
      const w = Math.exp(-Math.max(0, b.d(X, Y, Z)) * 1.7) + 1e-6,
        q = colour(b.tint, X, Y, Z);
      sum += w;
      c.r += q.r * w;
      c.g += q.g * w;
      c.b += q.b * w;
    }
    c.multiplyScalar(1 / sum);
    for (const b of cut) if (b.d(X, Y, Z) < cell * 0.5) c.copy(colour(b.tint, X, Y, Z));
    col.push(c.r, c.g, c.b);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setIndex(index);
  return finish(g, soft, of, open);
}

/** What the flesh material also wants to know: the place on the shape at rest, and what it is made of. */
function finish(g: BufferGeometry, soft: number, of: Tissue = 'organ', open?: number[]) {
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
  g.setAttribute('rest', g.attributes.position.clone());
  g.setAttribute(
    'made',
    new Float32BufferAttribute(
      Array.from({ length: n }, (_, i) => [soft, TISSUE[of], open?.[i] ?? 1]).flat(),
      3,
    ),
  );
  return g;
}

/** Colour every triangle by where its middle is, for edges that have to be sharp. */
function dyed(g: BufferGeometry, tint: (at: Vector3) => string) {
  const q = g.index ? g.toNonIndexed() : g,
    p = q.attributes.position,
    col: number[] = [],
    mid = new Vector3(),
    v = new Vector3(),
    c = new Color();
  for (let i = 0; i < p.count; i += 3) {
    mid.set(0, 0, 0);
    for (let k = 0; k < 3; k++) mid.add(v.fromBufferAttribute(p, i + k));
    c.set(tint(mid.divideScalar(3)));
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  }
  q.setAttribute('color', new Float32BufferAttribute(col, 3));
  return q;
}
function eye(rough: boolean) {
  const R = 9,
    g = new SphereGeometry(R, ...(rough ? ([14, 24] as const) : ([28, 30] as const))).rotateX(Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) / R;
    // the lens bulges, and the nerve trails off behind
    if (z > 0.86) p.setZ(i, p.getZ(i) + (z - 0.86) * 9);
    if (z < -0.9) {
      const k = (-z - 0.9) * 10;
      p.setXYZ(i, p.getX(i) + k * k * 5, p.getY(i) + Math.sin(k * 3) * 2, p.getZ(i) - k * 17);
    }
  }
  g.computeVertexNormals();
  return finish(
    dyed(g, (m) => {
      const a = Math.hypot(m.x, m.y) / R;
      if (m.z > 0) {
        if (a < 0.21) return '#050205';
        if (a < 0.505) return a < 0.31 ? '#d8a040' : '#3f7fa8';
        if (a < 0.59) return '#1a2c3a';
      }
      if (m.z < -R * 0.93) return '#c2283a';
      return m.z < -R * 0.55 ? '#d98f86' : '#f3e9dc';
    }),
    0.3,
  );
}
function stone() {
  const g = new IcosahedronGeometry(12, 1),
    p = g.attributes.position,
    v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.72 + rand(Math.round(v.x * 3) + Math.round(v.y * 5) * 7 + Math.round(v.z * 3) * 31) * 0.55;
    p.setXYZ(i, v.x * k * 1.2, v.y * k, v.z * k * 0.75);
  }
  g.computeVertexNormals();
  return finish(
    dyed(g, (m) => (rand(m.x + m.y * 3) > 0.5 ? '#7d6a92' : '#6a5a80')),
    -1,
  );
}

/** How much larger the triangles of rough shapes are. */
const ROUGH = 1.7;

export type Organ = Exclude<PieceKind, 'body'> | 'vertebra' | 'skull';
/** All shapes. `rough` ones have about a third of the triangles, for when they are small on the screen. */
export function organs(rough = false): Record<Organ, BufferGeometry> {
  const made = Object.entries(SHAPES).map(([k, s]) => [
    k,
    mesh(rough ? { ...s, cell: s.cell * (s.rough ?? ROUGH) } : s),
  ]);
  return { ...Object.fromEntries(made), eye: eye(rough), stone: stone() } as Record<Organ, BufferGeometry>;
}
