// What stands about at a fair that should have been shut down: its horses, its regulars, its prizes and its clowns.
import {
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rand as r, v3 } from './materials.ts';
import { both, grit, join, rod, slab, tusk, turned } from './relics.ts';
import { ball, bar, block, cord, sculpt, type Look, type Lump, type P3 } from './sculpt.ts';
import { box, horn } from './shapes.ts';
import { of, type Kind } from './stuff.ts';

type P4 = [number, number, number, number];
const TAU = Math.PI * 2;
export const range = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

const GREASE: Look = { color: '#e6d9c8', kind: 'hide', blood: 0.06 },
  ROUGE: Look = { color: '#c2202c', kind: 'hide', blood: 0.05 },
  HOLE: Look = { color: '#12040a', kind: 'cloth', blood: 0.2, cut: true },
  RAW: Look = { color: '#8a1a1e', kind: 'meat', blood: 0.3 },
  FAT: Look = { color: '#d8b094', kind: 'meat', blood: 0.15 };

/** Turned on a lathe, in stripes of these colours from top to bottom. */
export const striped = (p: [number, number][], kind: Kind, colors: string[], n: number, blood = 0, seg = 3) =>
  join(
    range(n, (i) =>
      of(
        new LatheGeometry(
          p.map(([a, b]) => new Vector2(a, b)),
          seg,
          (i / n) * TAU,
          TAU / n,
        ),
        kind,
        colors[i % colors.length],
        blood,
      ),
    ),
  );
/** A pole up y from 0, with stripes that wind round it. */
export const candy = (high: number, thick: number, a: string, b: string) => {
  const N = 10,
    turns = high / (thick * 9),
    wind = (at: number) =>
      new TubeGeometry(
        new CatmullRomCurve3(
          range(Math.ceil(turns * 8) + 1, (i) => {
            const k = i / Math.ceil(turns * 8),
              q = k * turns * TAU + at;
            return v3(Math.cos(q) * thick * 0.7, k * high, Math.sin(q) * thick * 0.7);
          }),
        ),
        Math.ceil(turns * 9),
        thick * 0.55,
        6,
      );
  return join([
    of(new CylinderGeometry(thick * 0.95, thick * 0.95, high, N).translate(0, high / 2, 0), 'paint', a),
    of(wind(0), 'paint', b),
  ]);
};

/** A horse from a carousel, leaping along +x with its middle at 0 and its hooves about 60 below. Somebody has begun to
 *  skin it, and it was not made of wood after all. */
export function horse(cell: number, coat = '#d9cdb8', trim = '#b3202c') {
  const COAT: Look = { color: coat, kind: 'paint', blood: 0.04 },
    MANE: Look = { color: '#d98a1c', kind: 'paint', blood: 0.04 },
    TACK: Look = { color: trim, kind: 'paint' },
    HOOF: Look = { color: '#2a1a14', kind: 'bone' },
    leg = (p: P4[]) => [
      ...cord(p, COAT),
      ball([p.at(-1)![0], p.at(-1)![1], p.at(-1)![2]], [6.4, 6, 6], HOOF),
    ];
  const body = sculpt({
    lumps: [
      ball([-8, 0, 0], [46, 23, 20], COAT),
      ball([26, 4, 0], [24, 25, 19], COAT),
      ball([-40, 4, 0], [25, 25, 20], COAT),
      ...cord(
        [
          [32, 10, 0, 19],
          [48, 32, 0, 14],
          [57, 50, 0, 12],
        ],
        COAT,
      ),
      bar([56, 54, 0], [84, 38, 0], 13, 8.4, COAT),
      ball([87, 35, 0], [9, 8.5, 7.4], COAT),
      ...both((q) => [
        ball([94, 38, q * 4], [3, 2.2, 1.8], HOLE),
        bar([92, 31, q * 3], [78, 33, q * 8], 1.4, 1.8, HOLE),
        ball([67, 54, q * 10.5], [5.4, 4.6, 4], { ...HOLE, color: '#2c0508' }),
        bar([52, 62, q * 6], [50, 76, q * 8], 4, 1.4, COAT),
        // bridle
        bar([76, 52, q * 5], [78, 34, q * 9], 1.8, 1.8, TACK),
      ]),
      // mane and tail, blown back
      ...range(7, (i) => {
        const k = i / 6,
          x = 54 - k * 26,
          y = 68 - k * 38;
        return bar([x, y, 0], [x - 20, y + 4 - 9 * k, (i % 2 ? 1 : -1) * 5], 6.4, 2, MANE);
      }),
      ...cord(
        [
          [-60, 14, 0, 7],
          [-76, 20, 0, 8],
          [-90, 8, 3, 6.4],
          [-98, -14, 2, 2.4],
        ],
        MANE,
      ),
      ...both((q) => [
        ...leg([
          [32, -8, q * 10, 12],
          [50, -22, q * 11, 7.6],
          [q > 0 ? 58 : 42, -40, q * 11, 5.4],
          [q > 0 ? 44 : 30, -50, q * 11, 5],
        ]),
        ...leg([
          [-46, -4, q * 11, 14],
          [-56, -24, q * 12, 8],
          [-50 - q * 6, -42, q * 12, 5.6],
          [-62 - q * 8, -58, q * 12, 5],
        ]),
      ]),
      // saddle
      ball([-8, 20, 0], [21, 9, 20], TACK),
      bar([-26, 26, -9], [-26, 26, 9], 5, 5, { ...TACK, color: '#d9a62a' }),
      bar([8, 26, -6], [8, 26, 6], 4.4, 4.4, { ...TACK, color: '#d9a62a' }),
      // where the paint and everything under it has been peeled off
      ...cord(
        range(11, (i): P4 => {
          const a = (i / 10) * TAU;
          return [-10 + Math.cos(a) * 31, -3 + Math.sin(a) * 15, 17.5 - Math.abs(Math.cos(a)) * 1.5, 3.4];
        }),
        FAT,
      ),
      ball([-10, -4, 19], [27, 12, 15], { ...HOLE, color: '#5a0a10' }),
    ],
    from: [-106, -70, -28],
    to: [102, 84, 32],
    cell,
    melt: 5,
    rough: 0.8,
    bumps: (x, y, z) => grit(x, y, z, 0.1) * 0.5,
  });
  return join([
    body,
    ...both((q) => of(new SphereGeometry(4, 10, 8).translate(67.5, 54.5, q * 11), 'steel', '#e8dcc0', 0.1)),
    ...[-30, -20, -10, 0, 10].map((x, i) =>
      tusk(
        [v3(x, 9, 6), v3(x + 1, 5, 18), v3(x + 2, -6, 21), v3(x, -15, 16)],
        2.4,
        7,
        '#d8c39a',
        0.3 + r(i) * 0.2,
      ),
    ),
  ]);
}
/** What it is impaled on. */
export const brass = (low: number, high: number) =>
  join([
    rod(4.4, 4.4, high - low, 'steel', '#c99a3a', 0.1, 10).translate(-8, (high + low) / 2, 0),
    ...range(Math.floor((high - low) / 16), (i) =>
      of(
        new TorusGeometry(4.6, 1.5, 5, 10).rotateX(Math.PI / 2 + 0.5).translate(-8, low + 8 + i * 16, 0),
        'steel',
        '#e0b95a',
      ),
    ),
  ]);

const cap = (color: string, dot: string) => [
  of(new ConeGeometry(12, 32, 14).rotateZ(-0.2).translate(5, 63, -2), 'paint', color),
  of(new SphereGeometry(4.6, 10, 8).translate(8.5, 80, -2), 'cloth', dot),
];
/** What they have on their necks, which is at y = 0. None of it is fastened. */
export const HEADS: ((cell: number) => BufferGeometry)[] = [
  // a clown who is having the time of his life
  (cell) =>
    join([
      sculpt({
        lumps: [
          ball([0, 24, 0], [23, 25, 22], GREASE),
          bar([0, -2, -1], [0, 8, -1], 7, 8, RAW),
          ...both((q) => [
            ball([q * 11, 16, 15], [8, 7, 8], ROUGE),
            ball([q * 9, 31, 20], [5.4, 7.4, 6], { ...HOLE, color: '#101a3a' }),
            ...range(5, (i) =>
              ball([q * (22 + (i % 2) * 5), 24 + i * 5.4, -4 + (i % 3) * 4], 7.4, {
                color: '#1fa37a',
                kind: 'cloth',
              } as Look),
            ),
          ]),
          ball([0, 11, 21], [13, 7, 9], { ...HOLE, color: '#4a060c' }),
          ball([0, 23, 23], 6.6, { color: '#e0121c', kind: 'paint' }),
        ],
        from: [-38, -10, -28],
        to: [38, 54, 34],
        cell,
        melt: 3,
      }),
      ...both((q) => of(new SphereGeometry(4, 8, 6).translate(q * 9, 31, 17.5), 'steel', '#fff6d8')),
      ...[-7.5, -2.5, 2.5, 7.5].map((x) =>
        slab(4.4, 5.4, 3, 'bone', '#f3e6bd', 0, 1).translate(x, 14.4, 20 - Math.abs(x) * 0.3),
      ),
    ]),
  // somebody's birthday, a long time ago
  (cell) =>
    join([
      sculpt({
        lumps: [
          ball([0, 28, -2], [20, 19, 21], { color: '#d8c59a', kind: 'bone' }),
          ball([0, 13, 8], [11.5, 11, 11], { color: '#cbb585', kind: 'bone' }),
          bar([0, -3, -3], [0, 12, -3], 4.4, 4.4, RAW),
          ...both((q) => [
            ball([q * 8.6, 25, 18], [6, 6.2, 7], HOLE),
            ball([q * 2, 15, 20], [2, 3.6, 5], HOLE),
          ]),
          bar([-9, 7.5, 15], [9, 7.5, 15], 1.3, 1.3, HOLE),
          ...[-6, -2, 2, 6].map((x) => bar([x, 3, 19], [x, 12, 19], 0.7, 0.7, HOLE)),
        ],
        from: [-26, -10, -28],
        to: [26, 52, 26],
        cell: cell * 0.68,
        melt: 3,
      }),
      ...cap('#e58a1a', '#17b0a0'),
    ]),
  // a prize that nobody ever won
  (cell) =>
    join([
      sculpt({
        lumps: [
          ball([0, 23, 0], [24, 22, 21], { color: '#a8662e', kind: 'cloth' }),
          ball([0, 15, 17], [11, 9, 9], { color: '#d9ad74', kind: 'cloth' }),
          bar([0, -3, 0], [0, 6, 0], 6, 8, { ...RAW, color: '#a8222a' }),
          ...both((q) => [
            ball([q * 19, 42, 0], [9.4, 9.4, 5], { color: '#a8662e', kind: 'cloth' }),
            ball([q * 19, 42, 5], [5, 5, 3], { color: '#d9ad74', kind: 'cloth' }),
          ]),
          bar([-8, 11, 25], [8, 11, 25], 1.4, 1.4, HOLE),
          // stuffing, and not the kind it was sold with
          ball([10, 36, 15], [6, 5, 6], { ...HOLE, color: '#7a0f16' }),
          ...cord(
            [
              [10, 35, 13, 2.8],
              [14, 29, 21, 2.6],
              [15, 19, 22, 2.4],
              [18, 11, 20, 2],
            ],
            { color: '#c46a64', kind: 'meat' } as Look,
          ),
        ],
        from: [-34, -10, -25],
        to: [34, 56, 32],
        cell,
        melt: 2.4,
      }),
      of(new SphereGeometry(4.6, 10, 8).scale(1, 1, 0.5).translate(-9, 27, 20), 'paint', '#17120f'),
      of(new SphereGeometry(4.6, 10, 8).scale(1, 1, 0.5).translate(10, 27, 20), 'paint', '#17120f'),
      of(new SphereGeometry(4.4, 10, 8).translate(0, 20, 26), 'paint', '#17120f'),
    ]),
];

/** A ball that has been squashed, for what has to have a clean edge. */
const bead = (at: P3, size: P3, color: string, kind: Kind = 'paint', fine = 9, blood = 0) =>
  of(new SphereGeometry(1, fine, Math.ceil(fine * 0.7)).scale(...size).translate(...at), kind, color, blood);
/** An eye that sits at some height, looking along +z, a little cross. */
const gaze = ([x, y, z]: P3, size: number, iris: string, squint = 1) => {
  const q = -Math.sign(x) * size * 0.12;
  return [
    bead([x, y, z], [size, size * squint, size * 0.8], '#f6eedc', 'paint', 10),
    bead([x + q, y, z + size * 0.55], [size * 0.46, size * 0.46, size * 0.34], iris, 'paint', 8),
    bead([x + q, y, z + size * 0.74], [size * 0.22, size * 0.26, size * 0.2], '#080406', 'paint', 7),
  ];
};
/** A plain block. There are too many teeth in the stands for each to have rounded edges. */
const chip = (w: number, h: number, d: number, kind: Kind, color: string, blood = 0) =>
  of(box(w, h, d), kind, color, blood);
/** An open mouth: lips, the dark, and two rows of teeth. */
const yell = ([x, y, z]: P3, w: number, h: number, lips: string, tooth = '#ead9a4') => [
  of(new TorusGeometry(1, 0.2, 5, 14).scale(w, h, 5).translate(x, y, z), 'paint', lips, 0.05),
  bead([x, y, z - 2.4], [w * 0.98, h * 0.98, 3.2], '#1c0206', 'paint', 11),
  bead([x, y - h * 0.5, z - 0.6], [w * 0.5, h * 0.4, 2.4], '#b8323c', 'paint', 7),
  ...both((q) =>
    range(5, (i) => {
      const k = (i - 2) / 2.7;
      return chip((w * 1.5) / 5, h * 0.42, 2.4, 'bone', tooth, 0).translate(
        x + k * w,
        y + q * h * Math.sqrt(1 - k * k) * 0.72,
        z + 0.6,
      );
    }),
  ),
];
const stump = (y = 0) => [of(new CylinderGeometry(7, 9, 12, 10).translate(0, y, -1), 'meat', '#8a1a1e', 0.3)];
/** The regulars again, as they look from the ring: made of few triangles, with faces that can be read from there.
 *  Their necks are at y = 0. */
export const FACES: (() => BufferGeometry)[] = [
  // a clown who is having the time of his life
  () =>
    join([
      bead([0, 25, 0], [22, 25, 21], '#f2e8dc', 'hide', 15, 0.04),
      ...stump(),
      ...both((q) => [
        bead([q * 9, 33, 14.5], [6.4, 12, 5], '#2470a8'),
        ...gaze([q * 8.6, 32, 18], 6.2, '#d8a020'),
        bead([q * 14, 18, 13], [6, 5, 5], '#e0404a'),
        ...range(4, (i) =>
          bead([q * (22 + (i % 2) * 4), 22 + i * 7, -3 + (i % 3) * 3], [8, 8, 8], '#22b088', 'cloth', 7),
        ),
        chip(10, 2.6, 3, 'paint', '#241018', 0)
          .rotateZ(q * 0.4)
          .translate(q * 9, 43, 15.5),
      ]),
      ...yell([0, 12, 18.6], 11.5, 7.6, '#d81824'),
      bead([0, 24, 22], [6, 6, 6], '#ee1a22', 'paint', 10),
    ]),
  // somebody's birthday, a long time ago
  () =>
    join([
      bead([0, 30, -2], [20, 19, 21], '#e6d6ac', 'bone', 15, 0.05),
      bead([0, 14, 6], [12.5, 11, 11.5], '#d6c294', 'bone', 11, 0.08),
      ...stump(-1),
      ...both((q) => [
        bead([q * 8.4, 27, 14.5], [6.4, 7, 5], '#14040a'),
        bead([q * 12.5, 18.5, 11.5], [5, 3.4, 5], '#e6d6ac', 'bone', 7),
        bead([q * 1.9, 18.6, 16.6], [1.7, 3.2, 2], '#14040a', 'paint', 6),
      ]),
      // one of its eyes is still there
      ...gaze([8.2, 27, 17.6], 4.6, '#58b0c8'),
      bead([0, 9.5, 14.4], [10, 5.6, 3.6], '#1a0408', 'paint', 10),
      ...range(6, (i) =>
        chip(2.7, 5.2, 2.6, 'bone', '#f4e8c4', 0).translate(
          (i - 2.5) * 3,
          12.2,
          17.6 - (i - 2.5) ** 2 * 0.24,
        ),
      ),
      ...range(5, (i) =>
        chip(2.7, 4.2, 2.4, 'bone', '#e2d2a0', 0).translate((i - 2) * 3, 6, 16.4 - (i - 2) ** 2 * 0.24),
      ),
      ...cap('#f0941e', '#1cc4b0'),
      of(
        new TorusGeometry(12, 1.4, 5, 16)
          .rotateX(Math.PI / 2)
          .rotateZ(-0.2)
          .translate(2, 48, -2),
        'cloth',
        '#1cc4b0',
      ),
    ]),
  // a prize that nobody ever won
  () =>
    join([
      bead([0, 24, 0], [24, 22, 21], '#c07a3c', 'cloth', 15, 0.05),
      bead([0, 14, 15], [13, 10, 9], '#ecc48c', 'cloth', 11),
      ...stump(),
      ...both((q) => [
        bead([q * 19, 43, 0], [9.6, 9.6, 5], '#c07a3c', 'cloth', 10),
        bead([q * 19, 43, 3.4], [5.6, 5.6, 3], '#ecc48c', 'cloth', 8),
      ]),
      // a button, and what came out from behind the other one
      bead([-9, 29, 18.4], [5.6, 5.6, 2.6], '#0e0a0c'),
      bead([-10.6, 31, 20.6], [1.4, 1.4, 0.9], '#fff6e0', 'paint', 6),
      bead([10, 30, 16.4], [6.4, 6, 4], '#7a0f16', 'meat', 8, 0.5),
      ...gaze([14, 14, 21], 4.8, '#6a9a3a'),
      of(
        new TubeGeometry(new CatmullRomCurve3([v3(10, 30, 19), v3(13, 25, 23), v3(14, 17, 21)]), 6, 1.3, 5),
        'meat',
        '#c8545a',
      ),
      bead([0, 20, 23.4], [4.6, 3.6, 3], '#0e0a0c', 'paint', 8),
      ...yell([0, 10, 22.6], 7.6, 4.6, '#7a3a1c', '#fff2cc'),
    ]),
  // a dummy, whose hand is still in there somewhere
  () =>
    join([
      bead([0, 27, 0], [19, 25, 19], '#e0a878', 'paint', 15, 0.03),
      ...stump(),
      // hair, parted with a ruler
      bead([0, 36, -3], [20, 18, 19.4], '#1a1014', 'paint', 12),
      ...both((q) => [
        ...gaze([q * 7.6, 30, 15.4], 5.4, '#4a90d0'),
        bead([q * 11.5, 19, 13], [4.4, 4, 4], '#d85a50', 'paint', 7),
        chip(9, 2.2, 3, 'paint', '#1a1014', 0)
          .rotateZ(q * -0.35)
          .translate(q * 8, 39, 15),
        // where its jaw comes down
        chip(1.4, 17, 3, 'paint', '#3a1810', 0).translate(q * 8.6, 9, 13.4),
        bead([q * 19, 27, 0], [3.4, 6, 4.4], '#d0966a', 'paint', 7),
      ]),
      chip(16, 9, 8, 'paint', '#e0a878', 0).translate(0, 4, 12.4),
      bead([0, 12, 14.4], [8, 4.4, 3.4], '#1c0206', 'paint', 10),
      chip(12.6, 3.2, 2.6, 'bone', '#fff8e4', 0).translate(0, 14.6, 17),
      bead([0, 23.5, 19], [3, 3.6, 4], '#e8b488', 'paint', 7),
      ...both((q) =>
        of(
          new ConeGeometry(6.4, 12, 8).rotateZ(q * Math.PI * 0.5).translate(q * 6.4, -4, 12),
          'cloth',
          '#d01c28',
        ),
      ),
    ]),
  // the one who came to see
  () =>
    join([
      bead([0, 26, 0], [22, 22, 22], '#f4e8d8', 'paint', 15, 0.02),
      ...stump(1),
      bead([0, 26, 13], [12.4, 12.4, 12.2], '#123c44', 'paint', 15),
      bead([0, 26, 14], [10.8, 10.8, 11.6], '#2fb0a4', 'paint', 15),
      bead([0, 26, 15.4], [5.4, 8, 11], '#060306', 'paint', 12),
      bead([-4.4, 31, 24.4], [2.4, 2.4, 1.4], '#ffffff', 'paint', 7),
      ...range(9, (i) => {
        const a = (i / 9) * TAU + 0.3,
          on = (f: number, w: number) =>
            v3(
              Math.cos(a + w) * Math.sin(f) * 22.1,
              26 + Math.sin(a + w) * Math.sin(f) * 22.1,
              Math.cos(f) * 22.1,
            );
        return of(
          new TubeGeometry(
            new CatmullRomCurve3([on(0.72, 0), on(1, 0.12), on(1.25, -0.06), on(1.55, 0.05)]),
            7,
            0.7,
            4,
          ),
          'meat',
          '#c41c28',
        );
      }),
      // lids
      of(
        new SphereGeometry(24, 16, 6, 0, TAU, 0, 0.95).rotateX(-0.12).translate(0, 26, 0),
        'hide',
        '#c4707a',
        0.1,
      ),
      of(new SphereGeometry(24, 16, 4, 0, TAU, 2.5, 0.7).translate(0, 26, 0), 'hide', '#c4707a', 0.1),
      // a hat, to be polite
      of(new CylinderGeometry(21, 21, 2, 18).rotateZ(-0.16).translate(3, 47, -2), 'cloth', '#2a1c30'),
      bead([4.4, 50, -2], [13.4, 14, 13.4], '#2a1c30', 'cloth', 10),
      of(new CylinderGeometry(13.8, 13.8, 4, 14).rotateZ(-0.16).translate(3.8, 50, -2), 'cloth', '#d01c28'),
    ]),
];
/** What they wear, from the hips to the neck at y = 62. White, to be dyed. */
export const suit = () =>
  join([
    ...range(5, (i) => {
      const y = [-8, 6, 20, 34, 48],
        w = [21, 24, 23, 21, 15];
      return of(
        new CylinderGeometry([24, 23, 21, 15, 7][i], w[i], 14.2, 14, 1, true)
          .scale(1, 1, 0.8)
          .translate(0, y[i], 0),
        'cloth',
        i % 2 ? '#8a7f86' : '#f4ecdf',
        0.05,
      );
    }),
    ...both((q) => bead([q * 19, 41, 0], [9.6, 9, 9.6], '#f4ecdf', 'cloth', 10)),
    of(new CylinderGeometry(6.6, 8, 12, 9).translate(0, 57, 0), 'meat', '#a8222a', 0.3),
    // a ruff
    ...range(12, (i) => {
      const a = (i / 12) * TAU;
      return bead(
        [Math.cos(a) * 15, 53 + (i % 2) * 3, Math.sin(a) * 13],
        [5.4, 3, 5.4],
        i % 2 ? '#fffaf0' : '#d8ccc0',
        'cloth',
        6,
      );
    }),
    ...[34, 20, 6].map((y, i) => bead([0, y, 17.4 + (i ? 1 : -1)], [4, 4, 3], '#ffd040', 'paint', 8)),
  ]);
/** Their arms, straight up from shoulders at y = 0, in gloves. */
export const sleeves = () =>
  join(
    both((q) => [
      of(
        new TubeGeometry(
          new CatmullRomCurve3([v3(q * 21, -2, 0), v3(q * 27, 14, 3), v3(q * 28, 28, 4), v3(q * 25, 45, 3)]),
          7,
          6.2,
          8,
        ),
        'cloth',
        '#f4ecdf',
      ),
      of(new TorusGeometry(6, 2.2, 5, 10).rotateX(Math.PI / 2).translate(q * 25, 45, 3), 'cloth', '#fffaf0'),
      bead([q * 24.5, 53, 4], [7.6, 8, 4.6], '#fffaf0', 'cloth', 10),
      ...[-1, 0, 1].map((f) =>
        of(
          new CylinderGeometry(2.3, 2.7, 12, 6)
            .rotateZ(-f * 0.26)
            .translate(q * 24.5 + f * 5.6, 63 - Math.abs(f), 4),
          'cloth',
          '#fffaf0',
        ),
      ),
      of(new CylinderGeometry(2.3, 2.7, 9, 6).rotateZ(q * 1.05).translate(q * 16, 54, 4), 'cloth', '#fffaf0'),
    ]),
  );

/** A balloon dog, made from what was at hand. It looks along +x and stands about 90 high. */
export function gutDog(cell = 3.2) {
  const GUT = (i: number): Look => ({
    color: ['#c97f74', '#b55f5c', '#d59a86', '#a84a4e'][i % 4],
    kind: 'meat',
    blood: 0.12,
  });
  /** One bubble, pinched at both ends. */
  const bubble = (a: P3, b: P3, thick: number, i: number) => {
    const m = a.map((v, k) => (v + b[k]) / 2) as P3;
    return [bar(a, m, thick * 0.6, thick, GUT(i)), bar(m, b, thick, thick * 0.6, GUT(i))];
  };
  return sculpt({
    lumps: [
      ...bubble([-30, 44, 0], [26, 46, 0], 11, 0),
      ...both((q) => [
        ...bubble([28, 42, q * 8], [30, 6, q * 12], 9, q + 2),
        ...bubble([-32, 40, q * 8], [-34, 6, q * 12], 9, q + 1),
        ...bubble([32, 74, q * 5], [20, 98, q * 11], 7.4, 3),
      ]),
      ...bubble([30, 50, 0], [34, 70, 0], 8.4, 2),
      ...bubble([36, 74, 0], [66, 70, 0], 9, 1),
      ball([70, 69, 0], 3.6, GUT(3)),
      ...bubble([-36, 50, 0], [-50, 80, 0], 6.4, 3),
      ...cord(
        [
          [-50, 82, 0, 3],
          [-55, 90, 2, 4],
          [-58, 86, 5, 1.6],
        ],
        GUT(1),
      ),
    ],
    from: [-64, -4, -26],
    to: [78, 108, 26],
    cell,
    melt: 2.2,
    rough: 0.8,
    bumps: (x, y, z) => grit(x, y, z, 0.2) * 0.6,
  });
}

/** What a tub of popcorn has in it here. Its rim is at y = 60. */
export function popcorn() {
  const N = 46,
    puffs = range(N, (i) => {
      const a = i * 2.4,
        d = Math.sqrt((i + 0.5) / N) * 50,
        y = 62 + (1 - (d / 50) ** 2) * 22 + r(i) * 6;
      return [Math.cos(a) * d, y, Math.sin(a) * d] as P3;
    });
  const eyes = [4, 13, 22, 31, 40, 35, 26],
    corn = (i: number): Look => ({
      color: i % 5 ? '#e8d6a0' : '#d9b05a',
      kind: 'bone',
      blood: i % 3 ? 0.08 : 0.42,
    });
  return join([
    sculpt({
      lumps: [
        ball([0, 56, 0], [48, 14, 48], RAW),
        ...puffs.flatMap((p, i) =>
          eyes.includes(i)
            ? []
            : range(3, (k) =>
                ball(
                  [p[0] + (r(i + k * 7) - 0.5) * 9, p[1] + r(i * 3 + k) * 5, p[2] + (r(i * 5 + k) - 0.5) * 9],
                  4.4 + r(i + k) * 2.4,
                  corn(i),
                ),
              ),
        ),
        // butter
        ...cord(
          [
            [20, 74, 38, 5],
            [24, 64, 53, 4.4],
            [23, 42, 53, 4],
            [25, 22, 49, 3],
          ],
          RAW,
        ),
        ...cord(
          [
            [-26, 70, 34, 5],
            [-31, 62, 47, 4],
            [-30, 48, 47, 3],
          ],
          RAW,
        ),
        // somebody was still eating
        ...range(3, (i) =>
          bar([-16 + i * 9, 76, 14 - i * 3], [-19 + i * 10, 104 - Math.abs(i - 1) * 7, 18], 4.4, 3.6, {
            color: '#c08a72',
            kind: 'hide',
            blood: 0.25,
          } as Look),
        ),
      ],
      from: [-60, 14, -58],
      to: [60, 114, 62],
      cell: 3.2,
      melt: 1.4,
    }),
    ...eyes.flatMap((i) => {
      const [x, y, z] = puffs[i],
        look = v3(x * 0.5, 30, 60).normalize();
      return [
        of(new SphereGeometry(8.6, 14, 10).translate(x, y + 4, z), 'steel', '#e8dccb', 0.1),
        of(
          new SphereGeometry(4.6, 10, 8).translate(x + look.x * 5.6, y + 4 + look.y * 5.6, z + look.z * 5.6),
          'steel',
          ['#1d6fa8', '#3c7a2a', '#5a3418'][i % 3],
        ),
        of(
          new SphereGeometry(2.4, 8, 6).translate(x + look.x * 8.6, y + 4 + look.y * 8.6, z + look.z * 8.6),
          'steel',
          '#0a0506',
        ),
      ];
    }),
  ]);
}
/** The tub, 120 high with its foot at y = -60. */
export const tub = () =>
  join([
    striped(
      [
        [0, -60],
        [38, -60],
        [39, -57],
        [52, 58],
        [54, 62],
        [51, 63],
        [48, 56],
      ],
      'paint',
      ['#e9dfc8', '#b81a24'],
      16,
      0.1,
    ),
    of(new TorusGeometry(52.5, 2.6, 8, 40).rotateX(Math.PI / 2).translate(0, 61, 0), 'paint', '#e9dfc8', 0.3),
  ]);

/** The head on the spring, looking along +z, about 110 across. Its neck is at y = 0. */
export const jackHead = (cell: number) => {
  const teeth = (y: number, dy: number, n: number) =>
    range(n, (i) => {
      const a = (i / (n - 1) - 0.5) * 1.75;
      return tusk(
        [
          v3(Math.sin(a) * 30, y, 18 + Math.cos(a) * 24),
          v3(Math.sin(a) * 30, y + dy * 0.6, 21 + Math.cos(a) * 24),
          v3(Math.sin(a) * 28, y + dy, 19 + Math.cos(a) * 24),
        ],
        4,
        6,
        '#e8d9ae',
        0.3,
      );
    });
  return join([
    sculpt({
      lumps: [
        ball([0, 54, 0], [46, 48, 42], GREASE),
        ball([0, 22, 8], [36, 22, 34], GREASE),
        ...both((q) => [
          ball([q * 25, 46, 32], [15, 12, 12], ROUGE),
          bar([q * 8, 82, 36], [q * 30, 90, 26], 4.4, 3, { color: '#241018', kind: 'cloth' }),
          ball([q * 17, 68, 42], [11, 13, 11], { ...HOLE, color: '#101a3a' }),
          // the fool's hat, in two horns
          ...cord(
            [
              [q * 14, 92, -4, 24],
              [q * 44, 116, -6, 17],
              [q * 72, 108, -4, 10],
              [q * 86, 82, 0, 4],
            ],
            { color: q > 0 ? '#e08a14' : '#14907f', kind: 'cloth' } as Look,
          ),
        ]),
        // lips, and what they can't cover
        ...cord(
          range(15, (i): P4 => {
            const a = (i / 14) * TAU;
            return [Math.cos(a) * 35, 27 + Math.sin(a) * 19, 41 - Math.abs(Math.cos(a)) * 17, 4.6];
          }),
          { color: '#a80f1c', kind: 'meat', blood: 0.2 } as Look,
        ),
        ball([0, 27, 40], [32, 16, 26], { ...HOLE, color: '#3a0408' }),
      ],
      from: [-94, -6, -50],
      to: [94, 146, 60],
      cell,
      melt: 6,
      rough: 0.8,
      bumps: (x, y, z) => grit(x, y, z, 0.09) * 0.7,
    }),
    of(new SphereGeometry(13, 18, 14).translate(0, 54, 50), 'paint', '#e01420'),
    ...both((q) => [
      of(new SphereGeometry(9, 14, 10).translate(q * 17, 68, 35), 'steel', '#f4e6b0'),
      of(new SphereGeometry(4, 10, 8).translate(q * 15.6, 67, 42.4), 'steel', '#c01010'),
      of(new SphereGeometry(8, 12, 10).translate(q * 87, 76, 0), 'steel', '#d9a62a'),
    ]),
    ...teeth(43, -15, 9),
    ...teeth(12, 13, 8),
    ...range(12, (i) => {
      const a = (i / 12) * TAU;
      return of(
        new ConeGeometry(14, 34, 6)
          .rotateX(Math.PI / 2)
          .scale(1, 0.4, 1)
          .translate(0, 0, 34)
          .rotateY(a)
          .translate(0, 2 - (i % 2) * 5, 0),
        'cloth',
        i % 2 ? '#e9dfc8' : '#b81a24',
        0.15,
      );
    }),
  ]);
};
/** A bedspring, `high` tall. */
export const spring = (high: number, wide: number, turns: number, thick = 5) =>
  of(
    new TubeGeometry(
      new CatmullRomCurve3(
        range(turns * 10 + 1, (i) => {
          const a = (i / 10) * TAU;
          return v3(Math.cos(a) * wide, (i / (turns * 10)) * high, Math.sin(a) * wide);
        }),
      ),
      turns * 14,
      thick,
      7,
    ),
    'steel',
    '#b9c0c4',
    0.12,
  );

/** A white glove the size of a car, shut round something that runs along z. */
export const glove = (cell: number) => {
  const CLOTH: Look = { color: '#efe7d8', kind: 'cloth', blood: 0.1 };
  return sculpt({
    lumps: [
      ball([0, -2, -4], [50, 44, 58], CLOTH),
      ...range(4, (i) => {
        const z = 40 - i * 29;
        return cord(
          [
            [44, 8, z, 17],
            [30, 42, z, 18],
            [-8, 52, z, 17],
            [-36, 36, z, 15],
          ],
          CLOTH,
        );
      }).flat(),
      ...cord(
        [
          [-40, -12, 30, 18],
          [-50, 16, 44, 17],
          [-34, 44, 52, 15],
        ],
        CLOTH,
      ),
      // three seams on its back, a cuff, and what is left of a wrist
      ...[-24, 0, 24].map((z) => bar([49, -18, z], [52, 6, z], 3, 3, { color: '#2a2430', kind: 'cloth' })),
      bar([10, -40, -10], [14, -66, -14], 36, 40, CLOTH),
      ...range(12, (i) => {
        const a = (i / 12) * TAU;
        return ball([14 + Math.cos(a) * 38, -76 + (i % 2) * 5, -14 + Math.sin(a) * 38], 13, CLOTH);
      }),
      bar([14, -74, -14], [18, -150, -20], 27, 23, { color: '#c08a72', kind: 'hide', blood: 0.3 }),
    ],
    from: [-74, -160, -72],
    to: [74, 76, 78],
    cell,
    melt: 9,
    rough: 1.5,
    bumps: (x, y, z) => grit(x, y, z, 0.05) * 1.3,
  });
};
/** What the glove is holding: a mallet `long` from hand to head, along +z, whose head is centred on y = 0. */
export const mallet = (long: number, R: number, high: number) => {
  const band = (y: number) =>
    turned(
      [
        [R - 2, y - 11],
        [R + 6, y - 9],
        [R + 6, y + 9],
        [R - 2, y + 11],
      ],
      'steel',
      '#c99a3a',
      0.2,
      36,
    );
  return join([
    candy(long, 17, '#e9dfc8', '#b81a24')
      .translate(0, -0, 0)
      .rotateX(Math.PI / 2),
    striped(
      [
        [0, -high / 2],
        [R - 8, -high / 2],
        [R, -high / 2 + 8],
        [R, high / 2 - 8],
        [R - 8, high / 2],
        [0, high / 2],
      ],
      'lacquer',
      ['#e08a14', '#14907f'],
      12,
      0.3,
      4,
    ).translate(0, 0, long),
    band(high / 2 - 26).translate(0, 0, long),
    band(26 - high / 2).translate(0, 0, long),
    // it has been used today
    sculpt({
      lumps: range(9, (i) => {
        const a = i * 2.2,
          d = 20 + r(i) * (R - 40);
        return ball([Math.cos(a) * d, 0, Math.sin(a) * d], [16 + r(i + 4) * 14, 7, 14 + r(i + 9) * 12], RAW);
      }),
      from: [-R, -12, -R],
      to: [R, 12, R],
      cell: 6,
      melt: 6,
    }).translate(0, -high / 2, long),
  ]);
};

/** The face that fighters get thrown into: 400 across, looking along +z, chin at y = 0. Its nose and eyes are apart
 *  from it, since they move. */
export function bigFace(cell: number) {
  const SKIN: Look = { color: '#e9dcc4', kind: 'paint', blood: 0.1 },
    BLUE: Look = { color: '#1a7f8c', kind: 'paint' },
    LIP: Look = { color: '#b81420', kind: 'paint', blood: 0.15 },
    lumps: Lump[] = [
      ball([0, 230, -40], [186, 218, 62], SKIN),
      ball([0, 96, -30], [140, 88, 62], SKIN),
      ...both((q) => [
        ball([q * 112, 178, 2], [48, 42, 30], { ...ROUGE, kind: 'paint', color: '#d8606a' }),
        // blue up and down through each eye
        block([q * 66, 292, 14], [17, 74, 12], 10, BLUE),
        ball([q * 66, 290, 26], [36, 40, 34], { ...HOLE, color: '#1a0a14' }),
        bar([q * 34, 356, 16], [q * 112, 372, 0], 10, 6, { color: '#20141c', kind: 'paint' }),
      ]),
      ...cord(
        range(21, (i): P4 => {
          const a = (i / 20) * TAU,
            up = Math.sin(a);
          return [
            Math.cos(a) * 118,
            108 + up * 46 + Math.cos(a) ** 2 * 34,
            24 - Math.abs(Math.cos(a)) ** 3 * 22,
            13 + up * 2,
          ];
        }),
        LIP,
      ),
      ball([0, 112, 20], [104, 42, 44], { ...HOLE, color: '#2a0408' }),
    ];
  const teeth = (y: number, h: number, n: number, gone: number[]) =>
    range(n, (i) => {
      const x = (i - (n - 1) / 2) * 25;
      return gone.includes(i)
        ? []
        : slab(23, h, 20, 'bone', i % 3 ? '#dcc893' : '#c9ae70', 0.25 + r(i + y) * 0.3, 6)
            .rotateZ((r(i + 3) - 0.5) * 0.12)
            .translate(x, y + (x / 100) ** 2 * 26, 12 - (x / 100) ** 2 * 18);
    }).flat();
  return join([
    sculpt({
      lumps,
      from: [-200, 0, -60],
      to: [200, 460, 70],
      cell,
      melt: 14,
      rough: 2.5,
      bumps: (x, y, z) => grit(x, y, z, 0.03) * 1.6,
    }),
    ...teeth(134, 40, 8, [5]),
    ...teeth(80, 34, 7, [1]),
    // hair: a storm of ringlets on either side
    sculpt({
      lumps: both((q) =>
        range(40, (i): Lump => {
          const a = -0.55 + (i / 39) * 2.45,
            d = 178 + (i % 4) * 19;
          return ball(
            [q * Math.cos(a) * d, 262 + Math.sin(a) * d * 0.95, -44 + (i % 3) * 21],
            20 + r(i) * 11,
            { color: ['#d9641a', '#b9480c', '#ea8a2a'][i % 3], kind: 'hide', blood: 0.08 },
          );
        }),
      ),
      from: [-275, 90, -90],
      to: [275, 545, 45],
      cell: 7.5,
      melt: 5,
      rough: 5,
      bumps: (x, y, z) => grit(x, y, z, 0.16) * 4.5,
    }),
  ]);
}

/** One finger of the claw. It hangs from its joint at 0, bows out along +x and comes back in to a point. */
export const talon = (k = 1) =>
  join([
    mergeVertices(
      of(
        horn(
          [v3(0, 6, 0), v3(38, -22, 0), v3(64, -78, 0), v3(58, -138, 0), v3(22, -178, 0), v3(-16, -190, 0)],
          12,
          26,
        ),
        'steel',
        '#ccd4d8',
        0.3,
      ),
    ),
    rod(11, 11, 30, 'iron', '#59626f', 0, 14).rotateX(Math.PI / 2),
    slab(30, 9, 13, 'steel', '#c99a3a', 0, 3).rotateZ(-0.64).translate(22, -6, 0),
  ]).scale(k, k, k);
/** What the fingers hang from, with its lowest point at y = 0. */
export const winch = () =>
  join([
    striped(
      [
        [0, 0],
        [30, 2],
        [44, 16],
        [44, 34],
        [34, 40],
        [31, 66],
        [20, 74],
        [15, 92],
        [0, 94],
      ],
      'paint',
      ['#b81a24', '#e9dfc8'],
      12,
      0.12,
    ),
    turned(
      [
        [43, 16],
        [50, 18],
        [50, 32],
        [43, 34],
      ],
      'steel',
      '#c99a3a',
      0.1,
      28,
    ),
    // three cables, twisted
    ...range(3, (i) => {
      const a = (i / 3) * TAU;
      return rod(3.6, 3.6, 1500, 'steel', '#7c868c', 0, 7).translate(Math.cos(a) * 6, 840, Math.sin(a) * 6);
    }),
  ]);
