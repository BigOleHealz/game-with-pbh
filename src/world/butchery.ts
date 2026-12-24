// What hangs, lies and rusts in a slaughterhouse: hogs, their heads and insides, hooks and chains.
import { SphereGeometry, TorusGeometry } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rand as r, v3 } from './materials.ts';
import { both, grit, join, slab, tusk } from './relics.ts';
import { ball, bar, cord, sculpt, type Look, type Lump } from './sculpt.ts';
import { horn } from './shapes.ts';
import { of } from './stuff.ts';

const SKIN: Look = { color: '#b9796b', kind: 'hide', blood: 0.1 },
  PALE: Look = { color: '#c99482', kind: 'hide', blood: 0.05 },
  SNOUT: Look = { color: '#a85c56', kind: 'hide', blood: 0.24 },
  HOOF: Look = { color: '#33231d', kind: 'bone' },
  FAT: Look = { color: '#d8b094', kind: 'meat', blood: 0.18 },
  RAW: Look = { color: '#8a1a1e', kind: 'meat', blood: 0.3 },
  HOLE: Look = { color: '#2a0507', kind: 'meat', blood: 0.3, cut: true };

/** A hog's head, looking along +x with its middle at x = 60. */
const headLumps = (): Lump[] => [
  ball([58, 11, 0], [24, 24, 22], SKIN),
  ball([68, 0, 0], [17, 15, 17], SKIN),
  // the snout, wrinkled where it meets the face
  bar([70, 5, 0], [93, 0, 0], 14.5, 11, SKIN),
  ...[78, 84, 89].map((x, i) => bar([x, 14 - i * 2.4, -7], [x, 14 - i * 2.4, 7], 1.7, 1.7, PALE)),
  ball([97, 0, 0], [5, 12.5, 13], SNOUT),
  ...both((q) => [
    ball([103, 1, q * 5], [5.5, 4.2, 2.9], { ...HOLE, color: '#1d0608' }),
    // jowls and brow
    ball([58, -8, q * 14], [16, 13, 9], SKIN),
    bar([72, 23, q * 8], [77, 17, q * 17], 4.6, 3.2, PALE),
    // an eye that has clouded over
    ball([78, 12, q * 17.5], [6, 4.4, 5], { ...HOLE, color: '#3c0c10' }),
    // ears, hanging forward and torn
    ...cord(
      [
        [50, 28, q * 14, 5],
        [55, 42, q * 21, 6.5],
        [66, 48, q * 27, 5],
        [78, 41, q * 30, 1.6],
      ],
      SKIN,
    ),
    ball([64, 38, q * 30], [11, 9, 5], { ...SNOUT, cut: true }),
    // the mouth, which hangs open
    bar([97, -11, q * 5], [70, -9, q * 17], 1.9, 2.6, HOLE),
  ]),
  bar([68, -10, 0], [90, -15, 0], 11, 6.5, SKIN),
];
/** What a head has that is too small or too hard to be sculpted with it. */
const headBits = () => [
  ...both((q) => [
    of(new SphereGeometry(4.6, 12, 8).translate(76, 12, q * 15.5), 'steel', '#b9b4a4'),
    tusk([v3(83, -13, q * 9), v3(87, -8, q * 13), v3(86, 0, q * 14)], 2.6, 6, '#d6c49c', 0.3),
    tusk([v3(76, -12, q * 12), v3(78, -8, q * 15.5), v3(77, -2, q * 16.5)], 1.9, 5, '#d6c49c', 0.3),
  ]),
];
const wrinkles = (x: number, y: number, z: number) =>
  grit(x, y, z, 0.12) * 0.9 + Math.sin(x * 0.42 + grit(x, y, z, 0.06) * 3) * 0.35;

/** A pig, on its side as seen from above: tail at x = -80, snout at 100, opened up along the side that faces the
 *  viewer. `cell` is the size of the smallest detail. */
export function hog(cell: number) {
  const body = sculpt({
    lumps: [
      ball([-6, 0, 0], [54, 38, 35], SKIN),
      ball([30, 4, 0], [30, 36, 33], SKIN),
      ball([-44, 4, 0], [33, 35, 32], SKIN),
      ball([47, 9, 0], [22, 28, 26], SKIN),
      ...headLumps(),
      ...both((q) => [
        ...cord(
          [
            [32, -12, q * 16, 15],
            [34, -36, q * 18, 9.5],
            [31, -50, q * 18, 6.6],
            [32, -60, q * 18, 7],
          ],
          SKIN,
        ),
        ...cord(
          [
            [-48, -6, q * 16, 20],
            [-54, -32, q * 19, 11],
            [-46, -48, q * 19, 6.8],
            [-46, -60, q * 19, 7.2],
          ],
          SKIN,
        ),
        // two toes each
        ...both((e) => [
          bar([33, -59, q * 18 + e * 3.4], [37, -66, q * 18 + e * 4], 4.6, 3.6, HOOF),
          bar([-45, -59, q * 19 + e * 3.4], [-41, -66, q * 19 + e * 4], 4.8, 3.6, HOOF),
        ]),
      ]),
      ...cord(
        [
          [-74, 14, 0, 4],
          [-84, 20, 4, 3.2],
          [-88, 12, 8, 2.8],
          [-82, 6, 4, 2.4],
          [-80, 13, -2, 1.8],
        ],
        SNOUT,
      ),
      // the cut: skin, a rim of fat, and nothing inside
      ...cord(
        Array.from({ length: 13 }, (_, i): [number, number, number, number] => {
          const a = (i / 12) * Math.PI * 2,
            x = Math.cos(a) * 42;
          return [
            x - 5,
            Math.sin(a) * 19 - 6,
            33 - (x / 42) ** 2 * 5 - Math.abs(Math.sin(a)) * 3,
            4.6 + r(i) * 1.6,
          ];
        }),
        FAT,
      ),
      ball([-5, -6, 26], [39, 17, 27], { ...HOLE, color: '#5a0a10' }),
    ],
    from: [-94, -72, -40],
    to: [108, 56, 42],
    cell,
    melt: 7,
    rough: 1.6,
    bumps: wrinkles,
  });
  return join([
    body,
    ...headBits(),
    ...[-32, -20, -8, 4, 16, 26].map((x, i) =>
      tusk(
        [
          v3(x, 14, 5),
          v3(x + 1, 9, 21),
          v3(x + 2, -5, 27.5),
          v3(x + 1, -17, 23),
          v3(x - 1 + r(i) * 3, -23, 9),
        ],
        3,
        9,
        '#cdb48c',
        0.4,
      ),
    ),
  ]);
}

/** What still hangs out of one that is on a hook, head down. */
export const entrails = (cell: number) =>
  sculpt({
    lumps: [
      ...[0, 1].flatMap((k) =>
        cord(
          Array.from({ length: 11 }, (_, i): [number, number, number, number] => {
            const q = i / 10;
            return [
              -8 + q * (76 + k * 34),
              -4 + k * 5 + Math.sin(i * 1.5 + k * 2) * (9 - 3 * q),
              24 + Math.sin(q * 3.14) * 16 + Math.cos(i * 1.7 + k) * 4,
              5.4 - q * 1.6 + r(i + k * 9) * 1.2,
            ];
          }),
          { color: k ? '#a35a58' : '#b87468', kind: 'meat', blood: 0.3 },
        ),
      ),
      ball([2, 0, 24], [15, 11, 9], { color: '#4e1016', kind: 'meat', blood: 0.35 }),
    ],
    from: [-26, -22, 8],
    to: [112, 22, 54],
    cell,
    melt: 2.4,
  });

/** A head on a stump of neck, about 100 units across, looking along -x. */
export const severed = (cell: number) =>
  join([
    sculpt({
      lumps: [
        ...headLumps(),
        ball([44, 6, 0], [17, 22, 21], SKIN),
        bar([46, 0, 0], [48, -24, 0], 19, 22, SKIN),
        ball([48, -31, 0], [24, 7, 23], RAW),
        ...cord(
          Array.from({ length: 9 }, (_, i): [number, number, number, number] => {
            const a = (i / 8) * Math.PI * 2;
            return [48 + Math.cos(a) * 22, -28 + r(i) * 3, Math.sin(a) * 21, 3.4];
          }),
          FAT,
        ),
      ],
      from: [18, -42, -36],
      to: [108, 56, 36],
      cell,
      melt: 6,
      rough: 1.6,
      bumps: wrinkles,
    }),
    ...headBits(),
  ])
    .translate(-58, -8, 0)
    .rotateY(Math.PI)
    .scale(1.7, 1.7, 1.7);

/** What is in the drum: loops of gut, and everything else that nobody ordered. Its rim is at y = 46. */
export function offal() {
  const gut = (seed: number, color: string): Lump[] =>
    cord(
      Array.from({ length: 13 }, (_, i): [number, number, number, number] => {
        const a = seed + i * (0.72 + r(seed) * 0.3),
          d = 9 + r(i + seed * 3) * 26;
        return [
          Math.cos(a) * d,
          50 + r(i * 3 + seed) * 17 - d * 0.16,
          Math.sin(a) * d,
          6.2 + r(i + seed) * 1.6,
        ];
      }),
      { color, kind: 'meat', blood: 0.22 },
    );
  const spilt = (x: number, down: number, thick: number, look: Look) => {
    const z = Math.sqrt(47 * 47 - x * x);
    return cord(
      [
        [x * 0.7, 53, z * 0.7, thick],
        [x, 51, z + 1, thick],
        [x + 2, 36, z + 5, thick * 0.9],
        [x - 1, 46 - down, z + 5, thick * 0.75],
      ],
      look,
    );
  };
  return join([
    sculpt({
      lumps: [
        ball([0, 42, 0], [43, 9, 43], RAW),
        ...gut(1, '#b06a62'),
        ...gut(4, '#8f3f44'),
        ...gut(7, '#c0887a'),
        ball([-20, 60, 14], [15, 9, 12], { color: '#4e1016', kind: 'meat', blood: 0.3 }),
        ...spilt(-16, 42, 5.6, { color: '#b06a62', kind: 'meat', blood: 0.35 }),
        ...spilt(24, 26, 4.6, RAW),
        // trotters, sticking out
        ...both((q) => [
          bar([q * 20 - 6, 44, -16], [q * 27 - 4, 84, -22], 9, 6.2, SKIN),
          ...both((e) => bar([q * 27 - 4 + e * 3, 84, -22], [q * 28 - 3 + e * 4, 93, -20], 4.4, 3.2, HOOF)),
        ]),
      ],
      from: [-52, 0, -48],
      to: [52, 98, 58],
      cell: 2.7,
      melt: 2.6,
    }),
    of(new SphereGeometry(8.5, 18, 12).translate(17, 67, 25), 'steel', '#d9cfc0', 0.12),
    of(new SphereGeometry(4.4, 12, 8).scale(1, 1, 0.5).translate(18.6, 68.4, 32), 'steel', '#1a1012'),
  ]);
}

const LINK = 17;
/** A chain hanging down `long` from y = 0. */
export const chain = (long: number, blood = 0) =>
  join(
    Array.from({ length: Math.ceil(long / LINK) }, (_, i) =>
      of(
        new TorusGeometry(6.2, 2.1, 6, 10)
          .scale(1, 1.6, 1)
          .rotateY((i % 2 ? Math.PI / 2 : 0) + (r(i) - 0.5) * 0.5)
          .translate(0, -9 - i * LINK, 0),
        'iron',
        '#737a84',
        blood,
      ),
    ),
  );
/** A butcher's hook. The lowest point of its bend is y = 0. */
export const hook = (k = 1) =>
  join([
    mergeVertices(
      of(
        horn(
          [
            v3(18, 82, 0),
            v3(18, 30, 0),
            v3(12, 9, 0),
            v3(-1, 4, 0),
            v3(-15, 11, 0),
            v3(-20, 26, 0),
            v3(-15, 43, 0),
          ],
          5.2,
          34,
        ),
        'steel',
        '#aeb8c4',
        0.42,
      ),
    ),
    of(new TorusGeometry(8, 3, 8, 18).translate(18, 88, 0), 'steel', '#8d97a4'),
    slab(16, 14, 14, 'iron', '#4a4f58').translate(18, 74, 0),
  ]).scale(k, k, k);
