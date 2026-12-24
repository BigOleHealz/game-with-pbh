// The solid parts of whatever turns up uninvited in a fight. antics.ts moves them. They face +x, and stand on or
// hang from their own 0.
import { ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { ball, BONE, disc, pill, slab, tube, v } from './clay.ts';
import { at, dye } from './shapes.ts';

const cone = (r: number, h: number, col: string) => dye(new ConeGeometry(r, h, 12), col);
/** Part of a ball, from the top down to `deep` radians. */
const cap = (r: number, deep: number, col: string) =>
  dye(new SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, deep), col);

const FEATHER = '#1d1a2c',
  SHEEN = '#38345c',
  DEAD = '#8fa07a',
  RAW = '#b3122a',
  NAIL = '#3c4632',
  FUR = '#93858f',
  PINK = '#e59a98';

/** A forearm that has parted with its owner, stump down. `up` fingers are straight. */
function arm(up: number[]): BufferGeometry[] {
  return [
    ball(17, RAW, 0, 5, 0, 1, 0.5, 1),
    dye(new CylinderGeometry(6, 6, 22, 10).translate(-3, -8, 0), BONE),
    dye(new CylinderGeometry(5, 5, 16, 10).translate(8, -5, 0), BONE),
    dye(new CylinderGeometry(14, 19, 92, 18).translate(0, 52, 0), DEAD),
    ball(15, DEAD, 0, 98, 0),
    // what is left of a sleeve
    dye(new CylinderGeometry(22, 24, 24, 14, 1, true).translate(0, 24, 0), '#3b2f6b'),
    // the palm, and four fingers that curl towards +x
    dye(slab(24, 42, 48, 10).translate(0, 124, 0), DEAD),
    ...[0, 1, 2, 3].flatMap((i) => {
      const z = 18 - i * 12;
      if (up.includes(i))
        return [at(pill(7, 44, DEAD), 1, 164, z), dye(slab(3, 10, 8, 1.4).translate(-6, 184, z), NAIL)];
      return [
        at(pill(7, 14, DEAD), 7, 146, z, 0, 0, Math.PI / 2 - 0.3),
        at(pill(7, 15, DEAD), 19, 134, z),
        ball(6, RAW, 1, 151, z, 0.9, 0.5, 0.9),
      ];
    }),
    // the thumb lies across them
    at(pill(7.5, 26, DEAD), 21, 119, 10, Math.PI / 2 - 0.35),
  ];
}

/** A row of teeth in its gums, standing on the hinge side at x = 0. */
const gums = () => [
  dye(at(new TorusGeometry(25, 8, 8, 22, Math.PI), 12, 0, 0, Math.PI / 2, Math.PI / 2), '#e0506a'),
  dye(slab(28, 9, 46, 4).translate(8, -4, 0), '#c23a56'),
  ...Array.from({ length: 11 }, (_, i) => {
    const a = ((i - 5) / 5) * 1.42;
    return dye(
      at(slab(9, 15, 7.4, 2), 12 + Math.cos(a) * 25, 11, Math.sin(a) * 25, 0, -a),
      i === 7 ? '#ffd23a' : '#fffbea',
    );
  }),
];

export const CRITTERS = {
  // a crow, and one of its wings, which reaches along z
  crow: () => [
    ball(24, FEATHER, 0, 0, 0, 1.55, 0.92, 0.85),
    ball(16, SHEEN, 14, 5, 0, 1.2, 1, 1.05),
    ball(16, FEATHER, 38, 21, 0, 1.1, 1, 0.95),
    dye(at(new ConeGeometry(7, 34, 10), 65, 18, 0, 0, 0, -Math.PI / 2 - 0.12), '#d8922a'),
    dye(slab(46, 5, 26, 2).rotateZ(0.16).translate(-50, -4, 0), FEATHER),
    dye(slab(38, 4, 15, 2).rotateZ(0.26).translate(-56, -8, 0), SHEEN),
    ...[1, -1].flatMap((s) => [
      ball(5.6, '#fff3a0', 45, 25, s * 11),
      ball(2.8, '#120008', 48, 25, s * 14.6),
      tube([v(2, -18, s * 9), v(-2, -32, s * 9), v(4, -44, s * 9)], 2.2, '#d8922a', 8),
      tube([v(-8, -44, s * 9), v(4, -44, s * 9), v(17, -45, s * 11)], 2, '#d8922a', 8),
    ]),
  ],
  wing: () => [
    dye(slab(42, 7, 46, 3).translate(2, 0, 21), SHEEN),
    ...[0, 1, 2, 3, 4].map((i) =>
      dye(at(slab(13, 4, 62 - i * 5, 2), 16 - i * 11, -i * 0.5, 62 - i * 6, 0, -0.1 - i * 0.13), FEATHER),
    ),
  ],
  fist: () => arm([]),
  finger: () => arm([1]),
  // a heart with somewhere to be
  heart: () => [
    ball(25, '#c2182f', 0, 2, 0, 1, 1.12, 0.85),
    ball(16, '#9b1226', -11, 21, 4),
    ball(16, '#9b1226', 12, 20, -2),
    ball(15, '#b0142a', 4, -18, 0),
    tube([v(2, 24, 0), v(0, 44, 0), v(14, 53, 0), v(26, 44, 0)], 6.5, '#e0464a', 16),
    tube([v(-11, 28, 2), v(-15, 46, 2), v(-24, 50, 2)], 5, '#5a66b0', 12),
    tube([v(-20, 8, 13), v(-4, 4, 21), v(16, 10, 17)], 2, '#ffd98a', 12),
    tube([v(-3, 4, 21), v(2, -10, 19), v(6, -24, 11)], 1.8, '#ffd98a', 12),
    ...[1, -1].flatMap((s) => [ball(7.5, '#ffffff', 19, 9, s * 9), ball(3.6, '#0a0410', 25, 9, s * 10)]),
  ],
  // one leg in a sock and a sports shoe, from the hip down
  leg: () => [
    dye(new CylinderGeometry(3.4, 3.4, 26, 8).translate(0, -13, 0), '#c2182f'),
    dye(new CylinderGeometry(5, 5, 10, 10).translate(0, -25, 0), '#ffffff'),
    dye(slab(26, 11, 14, 5).translate(5, -33, 0), '#ff3b2f'),
    dye(slab(28, 5, 15, 2).translate(5, -39, 0), '#ffffff'),
  ],
  // wind-up teeth, half of them
  gums,
  // the night shift
  cage: () => [
    tube([v(0, 0, 0), v(-7, 28, 0), v(-3, 62, 0), v(3, 92, 0)], 6.5, BONE, 20),
    ball(17, BONE, 0, 0, 0, 0.8, 0.7, 1.3),
    ...[0, 1, 2, 3, 4].map((i) =>
      dye(
        at(new TorusGeometry(21 - Math.abs(i - 2) * 2.4, 3.4, 7, 18), 6, 38 + i * 11, 0, Math.PI / 2 - 0.1),
        BONE,
      ),
    ),
    at(pill(5, 52, BONE), 2, 90, 0, Math.PI / 2),
    // a tie, since it is a job
    dye(slab(3, 46, 9, 1).translate(28, 62, 0), '#d8002b'),
  ],
  cap: () => [
    cap(29, 1.35, '#2f6bd8'),
    dye(slab(34, 5, 40, 2).translate(28, 6, 0), '#2456b4'),
    dye(slab(3, 10, 18, 1).translate(26, 14, 0), '#fff6d8'),
  ],
  mop: () => [
    dye(new CylinderGeometry(4, 4, 200, 10).translate(0, 112, 0), '#c98f52'),
    disc(14, 12, '#d8d8e4').translate(0, 14, 0),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return tube(
        [
          v(Math.cos(a) * 8, 14, Math.sin(a) * 8),
          v(Math.cos(a) * 19, 8, Math.sin(a) * 19),
          v(Math.cos(a) * 27, 1, Math.sin(a) * 27),
        ],
        4.6,
        i % 3 ? '#a3122a' : '#e8d8cc',
        6,
      );
    }),
  ],
  rat: () => [
    ball(18, FUR, 0, 17, 0, 1.65, 0.95, 0.9),
    ball(12, FUR, 28, 20, 0, 1.25, 0.95, 0.95),
    dye(at(new ConeGeometry(8, 18, 10), 45, 17, 0, 0, 0, -Math.PI / 2), FUR),
    ball(3.6, PINK, 54, 17),
    dye(slab(5, 7, 5, 1).translate(48, 10, 0), '#fffbea'),
    tube([v(-26, 13, 0), v(-48, 7, 6), v(-66, 12, -5), v(-86, 18, 2)], 2.8, PINK, 18),
    ...[1, -1].flatMap((s) => [
      ball(8, FUR, 21, 33, s * 9, 0.4, 1, 1),
      ball(5.5, PINK, 23.6, 33, s * 9, 0.3, 1, 1),
      ball(2.8, '#ff2a2a', 37, 24, s * 8),
      ball(5, PINK, 15, 3, s * 10, 1.6, 0.6, 1),
      ball(6, PINK, -15, 3, s * 12, 1.8, 0.6, 1),
    ]),
  ],
  duck: () => [
    ball(38, '#ffd21f', 0, 20, 0, 1.4, 0.8, 1),
    ball(27, '#ffd21f', 28, 62, 0),
    dye(at(cone(17, 32, '#ffd21f'), -52, 38, 0, 0, 0, 0.9), '#ffd21f'),
    ball(12, '#ff7a1f', 56, 57, 0, 1.4, 0.42, 1.2),
    ...[1, -1].flatMap((s) => [
      ball(6.4, '#0a0410', 46, 71, s * 14),
      ball(2, '#ffffff', 50, 74, s * 17),
      ball(21, '#f2b90f', -6, 27, s * 31, 1.4, 0.7, 0.4),
    ]),
  ],
  // what holds up an eye that wants to see better
  stalk: () => [
    tube(
      Array.from({ length: 6 }, (_, i) => v(Math.sin(i * 1.5) * 4, i * 20, Math.cos(i * 1.7) * 3)),
      6.5,
      '#e0626a',
      24,
    ),
  ],
} satisfies Record<string, () => BufferGeometry[]>;
