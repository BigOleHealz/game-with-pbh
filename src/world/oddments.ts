// The shapes of the things to throw that any arena can have. world/things.ts puts them together and moves them.
import { SphereGeometry, TorusGeometry } from 'three';
import { severed } from './butchery.ts';
import { rand as r, v3 } from './materials.ts';
import { both, copy, grit, join, rod, rope, skull, slab, turned, tusk } from './relics.ts';
import { ball, bar, cord, sculpt, type Look } from './sculpt.ts';
import { of } from './stuff.ts';

const PATINA = '#4d6a55';
export const BRONZE = '#77683a',
  STONE = '#7d7480';

/** A temple bell, green with age, with somebody's blood run down it. y = 0 is its middle. */
export const bellShape = () =>
  join([
    turned(
      [
        [40, -54],
        [50, -56],
        [51, -48],
        [47, -43],
        [46, -20],
        [48, -17],
        [48, -11],
        [45, -8],
        [42, 14],
        [44, 17],
        [44, 21],
        [40, 24],
        [35, 38],
        [22, 47],
        [0, 50],
      ],
      'iron',
      BRONZE,
      0.16,
      40,
    ),
    // the dark inside
    turned(
      [
        [0, 30],
        [30, 26],
        [39, 0],
        [40, -54],
      ],
      'iron',
      '#17130e',
      0.3,
      28,
    ),
    // rows of studs, and where the beam strikes it
    ...[26, 32].flatMap((y, row) =>
      Array.from({ length: 18 }, (_, i) => {
        const a = ((i + row / 2) / 18) * Math.PI * 2,
          d = row ? 37.5 : 39.8;
        return of(
          new SphereGeometry(2.9, 8, 6).translate(Math.cos(a) * d, y, Math.sin(a) * d),
          'iron',
          PATINA,
        );
      }),
    ),
    ...[0, 1, 2, 3].map((i) =>
      rod(9, 10, 5, 'iron', PATINA, 0.1, 16)
        .rotateX(Math.PI / 2)
        .translate(0, -14, 47)
        .rotateY((i * Math.PI) / 2),
    ),
    // ribs down its sides
    ...Array.from({ length: 4 }, (_, i) =>
      slab(4, 50, 4, 'iron', PATINA, 0, 1.5)
        .rotateX(-0.09)
        .translate(0, 3, 44)
        .rotateY((i * Math.PI) / 2 + Math.PI / 4),
    ),
    of(new TorusGeometry(10, 4.2, 10, 18).translate(0, 54, 0), 'iron', BRONZE),
  ]);

/** A stake with an iron point, and what is left of the last one who was on it. It points up. */
export const poleShape = () =>
  join([
    sculpt({
      lumps: [
        ...cord(
          Array.from({ length: 9 }, (_, i): [number, number, number, number] => [
            (r(i) - 0.5) * 3.4,
            -124 + i * 25,
            (r(i + 20) - 0.5) * 3.4,
            7.4 + r(i + 40) * 1.8,
          ]),
          { color: '#a87a50', kind: 'wood', blood: 0.18 },
        ),
        // knots
        ball([5, -40, 3], [5, 8, 5], { color: '#4a2d1c', kind: 'wood' }),
        ball([-4, 30, 4], [5, 7, 5], { color: '#4a2d1c', kind: 'wood' }),
      ],
      from: [-13, -134, -13],
      to: [13, 88, 13],
      cell: 2.9,
      melt: 4,
      rough: 0.7,
      bumps: (x, y, z) => Math.sin(y * 0.09 + Math.atan2(z, x) * 5) * 0.6,
    }),
    turned(
      [
        [9, 70],
        [9.5, 80],
        [12.5, 84],
        [8, 102],
        [0, 128],
      ],
      'steel',
      '#c6cad2',
      0.4,
      4,
    ),
    rod(9.6, 9.6, 9, 'iron', '#3d3538', 0.2, 14).translate(0, 72, 0),
    rope(
      Array.from({ length: 13 }, (_, i) => {
        const a = i * 1.35;
        return v3(Math.cos(a) * 9.5, 44 + i * 1.5, Math.sin(a) * 9.5);
      }),
      2.6,
      5,
    ),
    // tied on by the hair
    copy(skull(5.4), 2, 40, 20, [0.5, 0.5, 0.5], 0.25, 0.12),
    tusk([v3(-9, 60, 5), v3(-15, 40, 9), v3(-12, 18, 10)], 2.4, 7, '#b59a74', 0.4),
  ]);

/** A garden lantern of hewn stone, lit from inside. */
export const lanternShape = () => {
  const six = (p: [number, number][], blood = 0) => turned(p, 'stone', STONE, blood, 6),
    roof = sculpt({
      lumps: [
        ...Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6,
            [x, z] = [Math.cos(a), Math.sin(a)];
          // its corners curl up
          return cord(
            [
              [x * 5, 50, z * 5, 8],
              [x * 22, 39, z * 22, 6],
              [x * 36, 36, z * 36, 5],
              [x * 43, 43, z * 43, 3.4],
            ],
            { color: '#6a636e', kind: 'stone' },
          );
        }).flat(),
        ball([0, 40, 0], [33, 9, 33], { color: '#6a636e', kind: 'stone' }),
        ball([0, 62, 0], [7, 8, 7], { color: STONE, kind: 'stone' }),
        ball([0, 71, 0], [3.4, 6, 3.4], { color: STONE, kind: 'stone' }),
      ],
      from: [-49, 28, -49],
      to: [49, 78, 49],
      cell: 3.6,
      melt: 7,
      rough: 0.8,
      bumps: (x, y, z) => grit(x, y, z, 0.16) * 0.8,
    });
  return join([
    six([
      [0, -60],
      [36, -62],
      [38, -75],
      [38, -76],
    ]),
    six(
      [
        [15, -58],
        [13, -30],
        [13, -16],
        [17, -12],
      ],
      0.2,
    ),
    six([
      [0, -2],
      [33, -2],
      [33, -8],
      [17, -14],
    ]),
    // posts round the light, with a gap for it to get out of on each side
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return slab(8, 34, 8, 'stone', STONE, 0, 2)
        .rotateY(-a)
        .translate(Math.cos(a) * 24, 15, Math.sin(a) * 24);
    }),
    roof,
  ]);
};

/** Somebody's head: a hog's, still surprised about it. */
export const headShape = () => severed(4.4).scale(0.56, 0.56, 0.56);

const SCALE: Look = { color: '#4c6b62', kind: 'hide' },
  BELLY: Look = { color: '#b9a88f', kind: 'hide', blood: 0.2 },
  FIN: Look = { color: '#8c2f38', kind: 'hide', blood: 0.15 },
  GUM: Look = { color: '#8f2a35', kind: 'meat', blood: 0.35 },
  GULLET: Look = { color: '#2a0508', kind: 'meat', blood: 0.4, cut: true };
/** Teeth along a jaw that opens towards +x. */
const fangs = (y: number, up: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / (n - 1) - 0.5) * 2.5,
      x = 26 + Math.cos(a) * 26,
      z = Math.sin(a) * 19,
      h = (8 + r(i + n) * 8) * up;
    return tusk(
      [v3(x, y, z), v3(x + 2, y + h * 0.6, z * 1.02), v3(x - 1, y + h, z * 0.94)],
      2,
      5,
      '#e3d9bb',
      0.25,
    );
  });

/** All mouth. It faces +x, with its jaw hinged at 0. */
export const fishShape = () =>
  join([
    sculpt({
      lumps: [
        ball([-8, 6, 0], [42, 25, 21], SCALE),
        ball([20, 12, 0], [33, 19, 23], SCALE),
        ball([-12, -7, 0], [34, 15, 17], BELLY),
        bar([-38, 5, 0], [-60, 7, 0], 13, 6, SCALE),
        // a brow like a shelf over each eye, drawn down in the middle: it is furious
        ...both((q) => [
          bar([18, 32, q * 15], [44, 21, q * 11], 5, 6, SCALE),
          ball([31, 20, q * 20], [8, 7.5, 6], { ...GULLET, color: '#1c1210' }),
          // gills
          ...[0, 7, 14].map((x) =>
            bar([-4 - x, 14, q * 22], [-9 - x, -8, q * 20], 1.4, 1, { ...GULLET, color: '#5e1119' }),
          ),
          ball([-14, -8, q * 23], [13, 3.5, 9], FIN),
        ]),
        bar([46, 5, -12], [46, 5, 12], 5, 5, GUM),
        // spines down its back
        ...[-34, -22, -10, 3].map((x, i) =>
          bar([x, 24, 0], [x - 9, 43 - Math.abs(i - 1.6) * 4, 0], 4.5, 1.2, FIN),
        ),
        ball([34, -3, 0], [25, 9.5, 17], GULLET),
      ],
      from: [-70, -26, -36],
      to: [60, 50, 36],
      cell: 3.2,
      melt: 6,
      rough: 0.9,
      bumps: (x, y, z) =>
        Math.sin(x * 0.75 + (Math.round(y * 0.25) % 2) * 2) * Math.sin(y * 0.8 + z * 0.2) * 0.55,
    }),
    ...fangs(2, -1, 11),
    ...both((q) => [
      of(new SphereGeometry(7, 14, 10).translate(31, 19, q * 19), 'paint', '#e9d23a'),
      of(new SphereGeometry(3, 10, 8).translate(35, 18.5, q * 24), 'paint', '#0c0807'),
    ]),
  ]);
export const jawShape = () =>
  join([
    sculpt({
      lumps: [
        bar([0, -9, 0], [42, -8, 0], 11, 9, BELLY),
        ball([28, -8, 0], [27, 9, 20], BELLY),
        ball([28, 1, 0], [21, 7.5, 14], { ...GULLET, color: '#7c1c26' }),
        bar([14, -5, 0], [40, -2, 0], 4.5, 3.4, GUM),
      ],
      from: [-14, -24, -24],
      to: [60, 6, 24],
      cell: 3.2,
      melt: 5,
    }),
    ...fangs(-6, 1, 9),
  ]);
export const tailShape = () =>
  sculpt({
    lumps: [
      bar([4, 0, 0], [-14, 0, 0], 6, 4.5, SCALE),
      ...[24, 12, 0, -12, -22].map((y) =>
        bar([-8, y * 0.2, 0], [-38 - Math.abs(y) * 0.3, y * 1.15, 0], 4.4, 1.8, FIN),
      ),
    ],
    from: [-52, -34, -8],
    to: [12, 34, 8],
    cell: 3,
    melt: 5,
  });
