// What is lying about in a giant's operating theatre: a patient as big as a hill who is not asleep, the hands that are
// working on them, and what gets left inside.
import {
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  LatheGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { range } from './fairground.ts';
import { rand as r, v3 } from './materials.ts';
import { both, front, grit, join, plate, rod, slab, turned, tusk } from './relics.ts';
import { ball, bar, block, cord, sculpt, type Look, type P3 } from './sculpt.ts';
import { horn } from './shapes.ts';
import { of, type Kind } from './stuff.ts';

type P4 = [number, number, number, number];
const TAU = Math.PI * 2;

export const CHROME = '#aebfc0',
  DARK = '#5a6a6c',
  DRAPE = '#2c7d73',
  SKIN = '#e2bca4',
  LATEX = '#a9d8c8';
const cloth: Look = { color: DRAPE, kind: 'linen', blood: 0.02 },
  skin: Look = { color: SKIN, kind: 'hide', blood: 0.05 },
  fat: Look = { color: '#e0b352', kind: 'meat', blood: 0.16 },
  raw: Look = { color: '#8e1a20', kind: 'meat', blood: 0.2 },
  latex: Look = { color: LATEX, kind: 'paint', blood: 0.05 };

/** Where the patient has been opened: the middle of the hole, half its size, and how far forward its edge is. */
export const HOLE = { x: 0, y: 196, half: 640, high: 186, z: -790 } as const;
/** A place on its edge. `k` is how far out from it, 1 on it. */
const edge = (a: number, k = 1, dz = 0): P3 => [
  HOLE.x + Math.cos(a) * HOLE.half * k,
  HOLE.y + Math.sin(a) * HOLE.high * k,
  HOLE.z + dz - 90 * Math.cos(a) ** 2,
];
/** The hill that everybody can see: a side in a green sheet with a window cut in it. */
export function patient(cell: number) {
  const ring = (k: number, dz: number, thick: number, look: Look, n = 40) =>
      cord(
        range(n + 1, (i): P4 => {
          const a = (i / n) * TAU;
          return [...edge(a, k, dz), thick * (0.86 + 0.28 * r(i % n))];
        }),
        look,
      ),
    { x, y, half, high } = HOLE;
  return front(
    sculpt({
      lumps: [
        // chest, belly, hips and legs under the sheet
        bar([-1050, 150, -1130], [560, 160, -1130], 270, 300, cloth),
        bar([500, 150, -1130], [1080, 110, -1120], 280, 190, cloth),
        ...both((q) => bar([900, 110, -1130 + q * 110], [2350, 50, -1110 + q * 130], 165, 110, cloth)),
        ball([1500, 170, -1010], [150, 150, 150], cloth),
        ball([x, y, -1010], [820, 268, 236], skin),
        ...ring(1.1, -22, 34, skin),
        ...ring(1.0, 6, 26, fat),
        ball([x, y, -760], [half * 0.98, high * 0.96, 250], { ...raw, cut: true }),
      ],
      from: [-1500, -40, -1160],
      to: [2500, 520, -690],
      cell,
      melt: 34,
      rough: 16,
      bumps: (px, py, pz) => {
        // folds in the sheet, none in the skin
        const d = Math.hypot((px - x) / 860, (py - y) / 300),
          k = Math.min(1, Math.max(0, (d - 0.9) * 5));
        return (
          k * (Math.sin(px * 0.021 + Math.sin(py * 0.013) * 1.9) * 9 + grit(px, py, pz, 0.016) * 11) +
          grit(px, py, pz, 0.05) * 2
        );
      },
    }),
    (at, n) => at.y > -30 && at.z > -1140 && (n.z > -0.25 || n.y > 0.2),
  );
}
/** The ribs that are in the way, with their ends sawn off, and the spine at the back. */
export const ribs = () =>
  join([
    ...range(6, (i) => {
      const x = -545 + i * 92,
        k = 1 - Math.abs(i - 2.4) * 0.09;
      return [
        tusk(
          [
            v3(x - 20, 376, -930),
            v3(x - 6, 400 * k + 8, -770),
            v3(x + 6, 300, -676),
            v3(x + 16, 214 + (i % 3) * 16, -668),
          ],
          25,
          20,
          '#dcc8a2',
          0.3,
        ),
        tusk(
          [v3(x - 14, 20, -900), v3(x, 14, -760), v3(x + 8, 62, -690), v3(x + 14, 104 - (i % 2) * 20, -684)],
          22,
          14,
          '#d2bb92',
          0.35,
        ),
      ];
    }).flat(),
    ...range(15, (i) =>
      of(
        new SphereGeometry(44, 12, 9)
          .scale(0.82, 1, 0.8)
          .translate(-590 + i * 84, 130 + Math.sin(i) * 7, -985),
        'bone',
        '#c8ae84',
        0.35,
      ),
    ),
  ]);

const HEART: Look = { color: '#b01c2c', kind: 'meat', blood: 0.05 },
  VEIN: Look = { color: '#4a5a9a', kind: 'meat' },
  ARTERY: Look = { color: '#d8433c', kind: 'meat' };
/** 240 high, with its middle at 0. */
export const heart = (cell: number) =>
  sculpt({
    lumps: [
      ball([4, -8, 0], [92, 88, 74], HEART),
      bar([0, -30, 6], [30, -112, 14], 62, 26, HEART),
      ball([-62, 50, 12], [48, 44, 42], { ...HEART, color: '#8d1826' }),
      ball([60, 46, 0], [50, 46, 44], { ...HEART, color: '#8d1826' }),
      ...cord(
        [
          [-6, 56, 0, 31],
          [0, 116, 0, 28],
          [40, 144, -6, 26],
          [82, 122, -12, 24],
        ],
        ARTERY,
      ),
      ...cord(
        [
          [-52, 60, 6, 22],
          [-56, 146, 6, 21],
        ],
        VEIN,
      ),
      ...cord(
        [
          [14, 66, 34, 16],
          [-28, 100, 40, 15],
          [-86, 100, 34, 14],
        ],
        VEIN,
      ),
      ...cord(
        [
          [-50, 24, 56, 4],
          [12, 16, 70, 5],
          [74, 22, 46, 4],
        ],
        fat,
      ),
      ...cord(
        [
          [10, 10, 72, 8],
          [18, -50, 70, 7],
          [32, -104, 38, 4],
        ],
        ARTERY,
      ),
      ...cord(
        [
          [16, -20, 74, 6],
          [-34, -48, 58, 4],
          [-50, -70, 38, 3],
        ],
        VEIN,
      ),
    ],
    from: [-122, -146, -84],
    to: [120, 178, 96],
    cell,
    melt: 12,
    rough: 2,
    bumps: (x, y, z) => grit(x, y, z, 0.05) * 1.6,
  });
/** One side of a chest, 250 high. */
export const lung = (cell: number) =>
  sculpt({
    lumps: [
      ball([0, -30, 0], [84, 104, 60], { color: '#d88a86', kind: 'meat', blood: 0.08 }),
      ball([14, 60, 0], [56, 78, 48], { color: '#dc9690', kind: 'meat', blood: 0.05 }),
      bar([-80, 34, 62], [70, -26, 70], 7, 7, { ...raw, cut: true }),
      ...cord(
        [
          [70, 60, 0, 17],
          [98, 90, 0, 16],
          [104, 134, 0, 16],
        ],
        { color: '#cfc2b0', kind: 'bone' },
      ),
    ],
    from: [-98, -146, -70],
    to: [124, 152, 76],
    cell,
    melt: 16,
    rough: 5,
    bumps: (x, y, z) => grit(x, y, z, 0.06) * 3 + grit(x, y, z, 0.16) * 1.6,
  });
/** Liver, stomach, and something that should have been taken out years ago. */
export const plumbing = (cell: number) =>
  sculpt({
    lumps: [
      ball([-70, 46, -10], [124, 74, 60], { color: '#7a1f26', kind: 'meat', blood: 0.04 }),
      ball([30, 62, 0], [90, 48, 44], { color: '#872530', kind: 'meat', blood: 0.04 }),
      ball([-50, -20, 34], [26, 46, 24], { color: '#6d8a34', kind: 'meat' }),
      ...cord(
        [
          [96, 40, 20, 34],
          [138, -4, 28, 56],
          [120, -62, 30, 50],
          [62, -84, 30, 30],
          [16, -76, 26, 20],
        ],
        { color: '#e0a08c', kind: 'meat', blood: 0.04 },
      ),
    ],
    from: [-206, -146, -78],
    to: [206, 132, 92],
    cell,
    melt: 14,
    rough: 4,
    bumps: (x, y, z) => grit(x, y, z, 0.05) * 3,
  });
/** A heap of gut `wide` and `high`, all one piece. */
export function coils(seed: number, wide: number, high: number, thick: number) {
  const n = 26,
    way = new CatmullRomCurve3(
      range(n, (i) => {
        const k = i / (n - 1),
          row = Math.floor(k * 4),
          q = (k * 4) % 1;
        return v3(
          (row % 2 ? 1 - q : q) * wide - wide / 2 + Math.sin(i * 2.3 + seed) * thick,
          high / 2 - k * high + Math.sin(i * 1.7 + seed * 2) * thick * 1.1,
          Math.sin(i * 1.13 + seed) * thick * 1.2 + k * thick * 1.6,
        );
      }),
    ),
    g = mergeVertices(of(new TubeGeometry(way, 190, thick, 9), 'meat', '#e0968c', 0.05)),
    { position: p, mat, color: c } = g.attributes;
  // it bulges, and is darker in the creases between
  for (let i = 0; i < p.count; i++) {
    const near = way.getPoint(Math.floor(i / 9) / Math.ceil(p.count / 9)),
      k = 0.5 + 0.5 * Math.sin(Math.floor(i / 9) * 0.95 + seed);
    p.setXYZ(
      i,
      near.x + (p.getX(i) - near.x) * (0.84 + k * 0.24),
      near.y + (p.getY(i) - near.y) * (0.84 + k * 0.24),
      near.z + (p.getZ(i) - near.z) * (0.84 + k * 0.24),
    );
    mat.setY(i, 0.45 + 0.55 * k);
    c.setXYZ(i, c.getX(i) * (0.78 + k * 0.3), c.getY(i) * (0.6 + k * 0.4), c.getZ(i) * (0.6 + k * 0.4));
  }
  g.computeVertexNormals();
  return g;
}

/** The patient's face, 520 high, looking along +z. Wide awake under the mask. Its eyes are made apart. */
export const EYES = { x: 88, y: 78, z: 176, r: 56 } as const;
export const face = (cell: number) =>
  front(
    sculpt({
      lumps: [
        ball([0, 40, 0], [204, 236, 196], skin),
        ball([0, -96, 22], [160, 134, 168], skin),
        ...both((q) => [
          ball([q * 206, 16, -10], [30, 62, 40], skin),
          ball([q * 212, 16, 16], [14, 36, 26], { ...skin, color: '#a8685c', cut: true }),
          // brows up as far as they go
          ...cord(
            [
              [q * 34, 172, 178, 13],
              [q * 90, 196, 164, 16],
              [q * 146, 164, 132, 10],
            ],
            { color: '#5a3a2c', kind: 'cloth' },
          ),
          ball([q * EYES.x, EYES.y, 158], [78, 72, 48], { ...skin, color: '#c08a80' }),
          ball([q * EYES.x, EYES.y, 206], [58, 56, 60], { ...raw, color: '#5a1418', cut: true }),
          // veins that stand out
          ...cord(
            [
              [q * 150, 240, 88, 5],
              [q * 172, 176, 98, 6],
              [q * 160, 120, 132, 4],
            ],
            { ...skin, color: '#8a86a0' },
          ),
        ]),
        ball([0, 6, 200], [32, 40, 36], skin),
        // a cap, a mask and what it runs on
        ball([0, 176, -24], [214, 132, 206], { color: '#7fb8ac', kind: 'linen', blood: 0.04 }),
        ball([0, -92, 168], [108, 92, 74], { color: '#5d8a86', kind: 'paint' }),
        ball([0, -92, 226], [58, 50, 34], { color: '#2c3a40', kind: 'paint' }),
        ...both((q) =>
          bar([q * 88, -80, 170], [q * 214, -30, 0], 13, 13, { color: '#1c272b', kind: 'paint' }),
        ),
      ],
      from: [-250, -240, -40],
      to: [250, 316, 270],
      cell,
      melt: 20,
      rough: 3,
      bumps: (x, y, z) => grit(x, y, z, 0.05) * 1.4 + (y > 130 ? Math.sin(x * 0.07) * 3 : 0),
    }),
    (at, n) => at.z > -30 && n.z > -0.3,
  );
/** One of its eyes, looking along +z. */
export const eyeball = () =>
  join([
    of(new SphereGeometry(EYES.r, 26, 18), 'paint', '#f0e6da', 0.03),
    of(
      new SphereGeometry(EYES.r, 20, 8, 0, TAU, 0, 0.52).rotateX(Math.PI / 2).translate(0, 0, 1.4),
      'paint',
      '#3aa0a8',
    ),
    of(
      new SphereGeometry(EYES.r, 16, 6, 0, TAU, 0, 0.24).rotateX(Math.PI / 2).translate(0, 0, 2.6),
      'paint',
      '#06090a',
    ),
  ]);
/** The sole of a foot, 330 high, with its toes up. */
export const foot = (cell: number) =>
  front(
    sculpt({
      lumps: [
        ball([0, -110, 0], [66, 72, 60], skin),
        bar([0, -80, -6], [6, 50, 4], 58, 70, skin),
        ball([-34, 74, 26], [44, 40, 30], { ...skin, color: '#d99a86' }),
        ball([36, 60, 20], [36, 36, 26], { ...skin, color: '#d99a86' }),
        ...range(5, (i) =>
          ball([-50 + i * 27, 142 - i * i * 3.4 - (i ? 6 : 0), 10], i ? 17 - i * 1.2 : 29, {
            ...skin,
            color: '#dc9c88',
          }),
        ),
        // the leg goes off under the sheet
        ball([0, -60, -120], [100, 100, 100], cloth),
      ],
      from: [-104, -188, -120],
      to: [104, 184, 72],
      cell,
      melt: 14,
      rough: 2,
      bumps: (x, y, z) => grit(x, y, z, 0.06) * 1.5 + Math.sin(y * 0.16 + Math.sin(x * 0.05) * 2) * 0.9,
    }),
    (at, n) => at.z > -110 && n.z > -0.4,
  );
/** Tied to a toe. The string is at 0. */
export const toeTag = () => {
  const card = new Shape()
    .moveTo(-34, -20)
    .lineTo(34, -20)
    .lineTo(34, -118)
    .lineTo(-34, -118)
    .lineTo(-34, -20);
  return join([
    plate(card, 4, 'paint', '#e8d9b0', 0.12, 1),
    ...range(4, (i) =>
      slab(44 - (i % 2) * 14, 5, 2, 'paint', '#3a3a44', 0, 1).translate(-(i % 2) * 7, -52 - i * 16, 3),
    ),
    rod(1.6, 1.6, 26, 'cloth', '#c8b890', 0, 5).translate(0, -9, 0),
    of(new TorusGeometry(30, 2.4, 6, 20).rotateX(Math.PI / 2 - 0.2).translate(0, 4, -26), 'cloth', '#c8b890'),
  ]);
};

/** A gloved hand that comes in from the upper right with its fingertips at 0. Flip it for the other. */
export const hand = (cell: number) => {
  const finger = (p: P4[]) => cord(p, latex);
  return sculpt({
    lumps: [
      // sleeve, wrist, back of the hand
      bar([330, 430, -60], [560, 760, -90], 104, 150, cloth),
      bar([300, 392, -56], [352, 462, -62], 92, 100, latex),
      bar([200, 236, -36], [310, 400, -56], 84, 78, latex),
      ball([176, 220, -26], [92, 84, 62], latex),
      ...finger([
        [128, 246, 14, 37],
        [36, 226, 34, 31],
        [-20, 130, 26, 27],
        [-4, 14, 8, 20],
      ]),
      ...finger([
        [150, 190, 44, 38],
        [78, 132, 72, 31],
        [16, 26, 24, 21],
      ]),
      ...finger([
        [150, 230, -26, 36],
        [58, 196, -22, 31],
        [18, 92, -18, 26],
        [34, 12, -12, 20],
      ]),
      ...finger([
        [196, 176, -44, 34],
        [116, 110, -56, 29],
        [92, 30, -42, 24],
        [132, 2, -30, 19],
      ]),
      ...finger([
        [226, 156, -60, 30],
        [168, 86, -76, 25],
        [150, 30, -62, 20],
        [184, 22, -48, 16],
      ]),
      // where the glove is rolled
      ...cord(
        range(13, (i): P4 => {
          const a = (i / 12) * TAU;
          return [
            316 + Math.cos(a) * 78 + Math.sin(a) * 0,
            410 - Math.cos(a) * 56,
            -57 + Math.sin(a) * 92,
            13,
          ];
        }),
        { ...latex, color: '#c4e8da' },
      ),
    ],
    from: [-60, -26, -170],
    to: [520, 640, 108],
    cell,
    melt: 15,
    rough: 4,
    bumps: (x, y, z) => grit(x, y, z, 0.045) * 2.4,
  });
};

/** A scalpel standing on its point, 100 high to the top of a handle that is as long as it is asked to be. */
export function scalpel(long: number, k = 1, blood = 0.3) {
  const blade = new Shape()
    .moveTo(-7, 74)
    .lineTo(-9, 58)
    .bezierCurveTo(-13, 34, -8, 12, 2, 0)
    .bezierCurveTo(5, 18, 8, 40, 8, 58)
    .lineTo(7, 74);
  return join([
    plate(blade, 3.4, 'steel', '#dfe9e8', blood, 1),
    slab(12, 26, 8, 'steel', CHROME, blood * 0.6, 2).translate(0, 80, 0),
    slab(17, long, 11, 'steel', CHROME, 0.04, 4).translate(0, 90 + long / 2, 0),
    ...range(7, (i) => slab(19, 3, 13, 'iron', DARK, 0, 1).translate(0, 104 + i * 8, 0)),
  ]).scale(k, k, k);
}
/** One half of a pair of locking forceps, hinged at 0, with its jaw below and a ring for a finger above. */
export function clampArm(low: number, high: number, thick: number, side: number) {
  const q = side;
  return join([
    mergeVertices(
      of(
        horn(
          [v3(0, 6, 0), v3(q * thick * 0.7, -low * 0.4, 0), v3(q * thick * 0.35, -low, 0)],
          thick * 0.62,
          12,
        ),
        'steel',
        CHROME,
        0.28,
      ),
    ),
    // teeth
    ...range(6, (i) =>
      slab(thick * 0.6, thick * 0.2, thick * 0.8, 'steel', DARK, 0.3, 1).translate(
        q * thick * 0.1,
        -low * (0.52 + i * 0.085),
        0,
      ),
    ),
    of(
      new TubeGeometry(
        new CatmullRomCurve3([
          v3(0, -6, 0),
          v3(-q * thick * 0.7, high * 0.4, 0),
          v3(-q * thick * 1.5, high, 0),
        ]),
        14,
        thick * 0.42,
        9,
      ),
      'steel',
      CHROME,
      0.05,
    ),
    of(
      new TorusGeometry(thick * 1.7, thick * 0.42, 9, 22).translate(-q * thick * 2.3, high + thick * 1.5, 0),
      'steel',
      CHROME,
    ),
    rod(thick * 0.62, thick * 0.62, thick * 1.5, 'iron', DARK, 0, 14).rotateX(Math.PI / 2),
  ]);
}
/** The barrel of a syringe with its needle, whose point is at 0. */
export const NEEDLE = 210;
export const barrel = () =>
  join([
    of(
      new ConeGeometry(5.4, NEEDLE, 10).rotateX(Math.PI).translate(0, NEEDLE / 2, 0),
      'steel',
      '#dfe9e8',
      0.2,
    ),
    rod(20, 11, 34, 'steel', CHROME, 0.1, 18).translate(0, NEEDLE + 12, 0),
    ...both((q) =>
      of(
        new TorusGeometry(47, 5, 8, 30).rotateX(Math.PI / 2).translate(0, NEEDLE + 170 + q * 140, 0),
        'steel',
        CHROME,
      ),
    ),
    ...range(3, (i) =>
      slab(9, 280, 7, 'steel', CHROME, 0, 2)
        .translate(0, NEEDLE + 170, 47)
        .rotateY((i / 3) * TAU + 0.5),
    ),
    ...both((q) => of(new TorusGeometry(26, 7, 8, 20).translate(q * 78, NEEDLE + 316, 0), 'steel', CHROME)),
    slab(116, 12, 26, 'steel', CHROME, 0, 4).translate(0, NEEDLE + 316, 0),
  ]);
/** What pushes it down. Its lower end is at 0. */
export const plunger = () =>
  join([
    rod(39, 39, 22, 'paint', '#20282a', 0, 22).translate(0, 11, 0),
    rod(9, 9, 330, 'steel', CHROME, 0, 10).translate(0, 186, 0),
    rod(46, 46, 14, 'steel', CHROME, 0, 24).translate(0, 356, 0),
  ]);

/** A bottle of gas, 150 high with its middle at 0. */
export const tank = () =>
  join([
    turned(
      [
        [0, -76],
        [38, -76],
        [44, -70],
        [44, 30],
        [42, 42],
        [32, 56],
        [15, 63],
        [13, 70],
        [0, 70],
      ],
      'paint',
      '#2f9e78',
      0.03,
      30,
    ),
    turned(
      [
        [44.8, 6],
        [45, 28],
        [43, 42],
        [33, 56.5],
        [16, 63.5],
      ],
      'paint',
      '#ece6d6',
      0.03,
      30,
    ),
    // a warning that nobody has read
    ...range(10, (i) =>
      of(
        new CylinderGeometry(45.4, 45.4, 13, 4, 1, true, (i / 10) * TAU, TAU / 10),
        'paint',
        i % 2 ? '#1c2022' : '#e8b020',
      ).translate(0, -34, 0),
    ),
    rod(8, 8, 20, 'steel', '#c9a24a', 0, 12).translate(0, 78, 0),
    rod(15, 15, 7, 'paint', '#b8202a', 0, 8).translate(0, 91, 0),
    rod(6, 6, 24, 'steel', '#c9a24a', 0, 10)
      .rotateZ(Math.PI / 2)
      .translate(13, 78, 0),
    // a dial
    rod(13, 13, 7, 'steel', CHROME, 0, 20)
      .rotateX(Math.PI / 2)
      .translate(28, 82, 0),
    rod(11, 11, 1, 'paint', '#f0ead8', 0, 20)
      .rotateX(Math.PI / 2)
      .translate(28, 82, 4),
    slab(2, 10, 1, 'paint', '#b8202a', 0, 0.4).rotateZ(-0.9).translate(31, 84, 5),
    of(new TorusGeometry(46, 3, 7, 30).rotateX(Math.PI / 2).translate(0, -64, 0), 'iron', DARK),
  ]);

/** The lid and foot of a specimen jar, 124 high with its middle at 0. */
export const jarEnds = () =>
  join([
    turned(
      [
        [0, 62],
        [16, 62],
        [20, 58],
        [42, 56],
        [45, 52],
        [45, 43],
        [40, 42],
      ],
      'steel',
      CHROME,
      0.04,
      30,
    ),
    of(new SphereGeometry(9, 14, 10).translate(0, 68, 0), 'steel', CHROME),
    turned(
      [
        [0, -62],
        [46, -62],
        [48, -57],
        [44, -53],
        [0, -53],
      ],
      'steel',
      CHROME,
      0.1,
      30,
    ),
    // a label
    of(new CylinderGeometry(46.4, 46.4, 24, 8, 1, true, -0.55, 1.1), 'paint', '#e8d9b0', 0.1).translate(
      0,
      -34,
      0,
    ),
  ]);
const GLASS = [
  [40, 46],
  [44, 40],
  [46, 28],
  [46, -46],
  [42, -54],
];
const blown = (line: number[][]) =>
  new LatheGeometry(
    line.map(([a, b]) => new Vector2(a, b)),
    30,
  );
/** The far side of the glass, seen from within. */
export const jarGlass = () => blown(GLASS);
/** The outside of it, for blood to land on, in rows low enough for a drop not to need all of its height. */
export const jarSkin = () =>
  blown(
    [...GLASS.slice(3), ...[-31, -16, -1, 14].map((y) => [46, y]), ...GLASS.slice(0, 3)].sort(
      (a, b) => a[1] - b[1],
    ),
  );
/** Who is in it: small, unborn, and not pleased. Its middle is at 0. */
export const specimen = (cell: number) => {
  const pale: Look = { color: '#d9a99c', kind: 'hide' };
  return sculpt({
    lumps: [
      ball([2, 16, 0], [23, 22, 21], pale),
      ball([-3, -14, -2], [16, 19, 14], pale),
      // two faces, since one was not enough
      ...both((q) => [
        ball([q * 13 + 3, 21, 17], [7.4, 8, 7], { color: '#f2eee0', kind: 'paint' }),
        ball([q * 12 + 3, 21, 25], [2.6, 3, 1.4], { color: '#0a0c10', kind: 'paint' }),
      ]),
      ball([3, 32, 17], [6, 6.6, 6], { color: '#f2eee0', kind: 'paint' }),
      ball([3, 33, 24], [2.2, 2.6, 1.2], { color: '#0a0c10', kind: 'paint' }),
      bar([-7, 6, 20], [13, 6, 20], 3, 3, { color: '#3a060c', kind: 'meat', cut: true }),
      ...both((q) => [
        ...cord(
          [
            [q * 12, -6, 4, 5],
            [q * 21, -12, 11, 4],
            [q * 12, -4, 19, 3.6],
          ],
          pale,
        ),
        ...cord(
          [
            [q * 9, -26, 0, 7],
            [q * 19, -30, 12, 5],
            [q * 13, -40, 10, 4],
          ],
          pale,
        ),
      ]),
      // the cord
      ...cord(
        [
          [-2, -18, 12, 3],
          [8, -34, 18, 2.8],
          [-14, -43, 8, 2.6],
          [-24, -20, -8, 2.4],
          [-26, 8, -6, 2],
        ],
        { color: '#a8505c', kind: 'meat' },
      ),
    ],
    from: [-32, -48, -24],
    to: [32, 42, 28],
    cell,
    melt: 4,
    rough: 0.6,
    bumps: (x, y, z) => grit(x, y, z, 0.2) * 0.4,
  });
};

/** What stands in the rack along the edge of the tray, each about 300 high. */
export const TOOLS: (() => BufferGeometry)[] = [
  () => scalpel(210, 1),
  // scissors
  () => join(both((q) => clampArm(150, 120, 11, q).rotateZ(q * 0.05)).map((g) => g.translate(0, 158, 0))),
  // a mirror for looking round corners
  () =>
    join([
      rod(6, 5, 230, 'steel', CHROME, 0, 10).translate(0, 115, 0),
      rod(34, 34, 6, 'steel', CHROME, 0, 26)
        .rotateX(Math.PI / 2 - 0.25)
        .translate(0, 258, 0),
      rod(29, 29, 1, 'steel', '#eef8f6', 0, 26)
        .rotateX(Math.PI / 2 - 0.25)
        .translate(0, 259, 4),
    ]),
  // a saw for bones
  () => {
    const s = new Shape().moveTo(-28, 0);
    s.lineTo(-28, 170).lineTo(26, 190);
    for (let i = 0; i < 19; i++) s.lineTo(i % 2 ? 26 : 34, 184 - i * 10);
    s.lineTo(-28, 0);
    return join([
      plate(s, 4, 'steel', '#cfdcda', 0.4, 0.8, 4),
      slab(40, 76, 18, 'steel', CHROME, 0.1, 7).translate(-4, 218, 0),
      of(new TorusGeometry(24, 7, 8, 20).translate(-4, 270, 0), 'steel', CHROME),
    ]);
  },
  // a hook to hold things open
  () =>
    join([
      slab(16, 210, 9, 'steel', CHROME, 0.04, 3).translate(0, 105, 0),
      ...range(3, (i) =>
        mergeVertices(
          of(
            horn(
              [
                v3((i - 1) * 8, 200, 0),
                v3((i - 1) * 20, 244, 4),
                v3((i - 1) * 24, 272, 16),
                v3((i - 1) * 25, 262, 34),
              ],
              6,
              10,
            ),
            'steel',
            CHROME,
            0.4,
          ),
        ),
      ),
    ]),
];

/** A stand with a bag of someone on it. y = 0 is the floor. */
export const drip = (high: number) =>
  join([
    rod(9, 9, high, 'steel', CHROME, 0, 10).translate(0, high / 2, 0),
    ...range(5, (i) =>
      slab(150, 12, 20, 'iron', DARK, 0, 4)
        .translate(75, 10, 0)
        .rotateY((i / 5) * TAU),
    ),
    ...both((q) =>
      mergeVertices(
        of(
          horn(
            [v3(0, high, 0), v3(q * 50, high + 16, 0), v3(q * 76, high - 4, 0), v3(q * 84, high + 20, 0)],
            8,
            12,
          ),
          'steel',
          CHROME,
        ),
      ),
    ),
  ]);
/** Full of it. It hangs from 0. */
export const bag = (color: string) =>
  join([
    sculpt({
      lumps: [
        block([0, -120, 0], [56, 90, 24], 20, { color, kind: 'steel' }),
        bar([0, -210, 0], [0, -232, 0], 9, 7, { color: '#d8d2c0', kind: 'paint' }),
        block([0, -20, 0], [44, 10, 8], 5, { color: '#d8d2c0', kind: 'paint' }),
      ],
      from: [-66, -244, -36],
      to: [66, 0, 36],
      cell: 8,
      melt: 12,
      rough: 3,
      bumps: (x, y, z) => grit(x, y, z, 0.04) * 3,
    }),
    slab(66, 50, 3, 'paint', '#efe8d6', 0.05, 1).translate(0, -112, 25),
    slab(34, 11, 3, 'paint', '#c0202c', 0, 1).translate(0, -112, 27),
    slab(11, 34, 3, 'paint', '#c0202c', 0, 1).translate(0, -112, 27),
  ]);

/** The box round a screen 460 by 300, and what it stands on. */
export const monitor = () =>
  join([
    slab(540, 390, 180, 'paint', '#b9c9bd', 0.02, 30).translate(0, 0, -96),
    ...both((q) => [
      slab(510, 34, 26, 'paint', '#8aa096', 0, 8).translate(0, q * 168 + 4, 0),
      slab(34, 370, 26, 'paint', '#8aa096', 0, 8).translate(q * 247, 0, 0),
    ]),
    ...range(4, (i) =>
      rod(14, 14, 18, 'steel', CHROME, 0, 14)
        .rotateX(Math.PI / 2)
        .translate(-180 + i * 52, -178, 12),
    ),
    of(new SphereGeometry(13, 12, 8).translate(190, -178, 12), 'paint', '#d02a2a'),
    rod(24, 24, 700, 'steel', CHROME, 0, 12).translate(0, -540, -100),
  ]);

/** A lamp with seven eyes, looking along +z. */
export const LAMPS7: P3[] = [
  [0, 0, 0],
  ...range(6, (i): P3 => [Math.cos((i / 6) * TAU) * 128, Math.sin((i / 6) * TAU) * 128, 0]),
];
export const lampHead = () =>
  join([
    turned(
      [
        [0, -64],
        [90, -56],
        [190, -16],
        [206, 10],
        [198, 20],
        [186, 6],
        [0, 2],
      ],
      'paint',
      '#cfdcd2',
      0,
      34,
    ).rotateX(Math.PI / 2),
    ...LAMPS7.map(([x, y]) => of(new TorusGeometry(47, 8, 8, 22).translate(x, y, 8), 'steel', CHROME)),
    rod(22, 22, 190, 'steel', CHROME, 0, 12)
      .rotateX(Math.PI / 2)
      .translate(0, 0, -130),
    rod(24, 24, 900, 'steel', CHROME, 0, 12).translate(0, 420, -220),
  ]);

/** A dish like a kidney, 230 long. Its floor is at 0. */
export const dish = () => {
  // inside and out, with a rolled edge
  const side = [
      [1, 2],
      [70, 2],
      [88, 8],
      [98, 22],
      [104, 40],
      [109, 45],
      [115, 43],
      [115, 37],
      [109, 36],
      [103, 18],
      [92, 2],
      [70, -2],
    ].map(([x, y]) => new Vector2(x, y)),
    g = new LatheGeometry(side, 56).scale(1, 1, 0.48),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (p.getX(i) / 112) ** 2 * 30 - 14);
  g.computeVertexNormals();
  return join([of(g, 'steel', '#d5e2df', 0.15)]);
};
/** A round saw on a motor, edge on to the viewer when it turns about x. The lowest tooth is at 0. */
export const SAW = 96;
export const sawDisc = () => {
  const s = new Shape(),
    n = 34;
  for (let i = 0; i < n * 2; i++) {
    const a = ((i + (i % 2) * 0.55) / (n * 2)) * TAU,
      d = i % 2 ? SAW : SAW - 13;
    if (i) s.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else s.moveTo(d, 0);
  }
  return join([
    plate(s, 4, 'steel', '#dbe6e4', 0.34, 1, 3),
    ...range(6, (i) =>
      rod(9, 9, 5, 'iron', '#1c2426', 0, 12)
        .rotateX(Math.PI / 2)
        .translate(Math.cos((i / 6) * TAU) * 52, Math.sin((i / 6) * TAU) * 52, 0),
    ),
    rod(22, 22, 12, 'steel', CHROME, 0, 18).rotateX(Math.PI / 2),
  ]);
};
export const sawBody = () =>
  join([
    // a guard, an arm and a motor
    of(new TorusGeometry(SAW + 12, 9, 8, 26, Math.PI), 'paint', '#cfdcd2', 0.2),
    slab(26, 150, 30, 'steel', CHROME, 0.05, 8).translate(0, 150, 26),
    rod(15, 15, 60, 'steel', CHROME, 0, 14)
      .rotateX(Math.PI / 2)
      .translate(0, 0, 20),
    slab(26, 130, 20, 'steel', CHROME, 0.1, 6).translate(0, 60, 42),
    rod(44, 44, 150, 'paint', '#2f9e78', 0.04, 26).translate(0, 290, 26),
    ...range(5, (i) => rod(46, 46, 6, 'iron', DARK, 0, 26).translate(0, 240 + i * 24, 26)),
    rod(26, 34, 900, 'steel', CHROME, 0, 16).translate(0, 810, 26),
  ]);
/** One side of what holds a chest open: a bent plate on a bar. Its edge is at 0, and pulls towards `side`. */
export const retractor = (side: number) =>
  join([
    ...range(3, (i) =>
      mergeVertices(
        of(
          horn(
            [
              v3(side * 46, (i - 1) * 32, 40),
              v3(side * 14, (i - 1) * 32, 40),
              v3(-side * 2, (i - 1) * 32, 26),
              v3(0, (i - 1) * 32, -6),
            ],
            7,
            12,
          ),
          'steel',
          CHROME,
          0.35,
        ),
      ),
    ),
    slab(15, 104, 14, 'steel', CHROME, 0.2, 4).translate(side * 48, 0, 40),
    slab(230, 17, 13, 'steel', CHROME, 0.05, 4).translate(side * 166, 0, 40),
  ]);
/** A plaster for something the size of a door: 260 by 90, flat, with its middle at 0. */
export const plaster = () =>
  join([
    slab(260, 6, 88, 'cloth', '#e0a884', 0, 3),
    slab(88, 8, 74, 'linen', '#efe4d4', 0.1, 3).translate(0, 0.5, 0),
    // it says well done
    ...both((q) =>
      of(new SphereGeometry(6, 10, 8).scale(1, 0.4, 1).translate(q * 15, 5, -12), 'paint', '#20282a'),
    ),
    of(new TorusGeometry(24, 4, 6, 18, Math.PI).rotateX(Math.PI / 2).translate(0, 5, 0), 'paint', '#20282a'),
    ...both((q) =>
      range(8, (i) =>
        rod(3, 3, 1, 'paint', '#a86a50', 0, 7).translate(q * (66 + (i % 4) * 16), 3.2, i < 4 ? -16 : 16),
      ),
    ),
  ]);

/** The way out: a cabinet with an X-ray in front of a lamp. Its glass is made apart. The front is at x = 0 and faces -x. */
export const lightbox = (kind: Kind = 'paint') =>
  join([
    ...both((q) => slab(46, 470, 26, kind, '#c4d2c8', 0.05, 8).translate(20, 236, q * 180)),
    slab(46, 34, 380, kind, '#c4d2c8', 0.05, 8).translate(20, 462, 0),
    slab(60, 60, 396, 'steel', CHROME, 0.12, 8).translate(24, 26, 0),
    slab(40, 440, 350, 'iron', DARK, 0, 4).translate(44, 236, 0),
    // clips that hold it
    ...range(4, (i) => slab(20, 30, 26, 'steel', CHROME, 0.04, 4).translate(-6, 446, -120 + i * 80)),
    ...both((q) => rod(9, 9, 420, 'steel', CHROME, 0, 10).translate(-8, 236, q * 206)),
  ]);
