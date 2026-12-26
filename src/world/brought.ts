// The better part of what a finisher brings along (see props.ts): bones, tools and furniture that the camera gets
// close to, made of the same worn and bloody materials as the arenas.
import { Shape, TorusGeometry, type BufferGeometry } from 'three';
import { grit, join, plate, rod, skull, slab } from './relics.ts';
import { at } from './shapes.ts';
import { ball, bar, block, cord, sculpt, type Look, type Lump, type P3 } from './sculpt.ts';
import { of } from './stuff.ts';
import { card } from './thrown.ts';

/** Picked clean not long ago, so it isn't brown yet, and what was missed. */
const FRESH: Look = { color: '#f3e4c6', kind: 'bone', blood: 0.2 },
  END: Look = { color: '#e6cfa6', kind: 'bone', blood: 0.42 },
  MARROW: Look = { color: '#5a1014', kind: 'meat', blood: 0.5, cut: true },
  SCRAP: Look = { color: '#8e2a2c', kind: 'meat', blood: 0.35 },
  SINEW: Look = { color: '#c9a99a', kind: 'meat', blood: 0.15 };

const bony = (lumps: Lump[], from: P3, to: P3, cell: number) =>
  sculpt({
    lumps,
    from,
    to,
    cell,
    melt: 3,
    rough: 0.5,
    bumps: (x, y, z) => grit(x, y, z, 0.5) * 0.28 + grit(x, y * 0.3, z, 1.1) * 0.12,
  });

/** A thigh bone, 72 long and upright: a ball on a neck at the top, and two knuckles at the bottom. */
const thigh = () =>
  bony(
    [
      ...cord(
        [
          [0, -25, 0, 6.6],
          [0.8, -12, 0.8, 4.6],
          [1, 6, 1, 4.4],
          [-1, 22, 0, 6],
        ],
        FRESH,
      ),
      bar([-1, 22, 0], [8, 29, 1], 4.6, 4.2, FRESH),
      ball([10, 31, 1], 7.2, END),
      ball([-6, 27, 0], [5.4, 7.6, 6], END),
      ball([-6.2, -29, 1.5], [6.4, 7.4, 8.6], END),
      ball([6.4, -28.6, 1.5], [6, 7, 8.2], END),
      ball([0, -33, 9], [2.8, 6, 6], { ...END, color: '#8d6a48', cut: true }),
      // gristle, and a shred that wouldn't come off
      ball([0, -22, 6], [5, 4, 2.2], SINEW),
      ...cord(
        [
          [-5, 21, 4, 2.6],
          [-6.5, 10, 5.5, 2],
          [-7.5, 1, 5, 0.8],
        ],
        SCRAP,
      ),
      ...cord(
        [
          [5, -23, 5, 2.2],
          [7, -15, 5.5, 1.5],
          [6, -9, 6.5, 0.6],
        ],
        SCRAP,
      ),
    ],
    [-15, -40, -10],
    [20, 41, 13],
    1.25,
  );

/** One arm of a wishbone, which is flat and narrows to where it was joined on. */
const arm = (p: [number, number, number, number][]) => [
  ...cord(p, FRESH),
  ball([p[0][0], p[0][1], p[0][2]], [6.2, 7.6, 4.4], END),
];
const wishbone = () =>
  bony(
    [
      ...[1, -1].flatMap((s) =>
        arm([
          [s * 31, -35, 0, 3.6],
          [s * 30, -18, 1.4, 3.2],
          [s * 24, 0, 2, 3.4],
          [s * 13, 18, 1, 3.8],
          [0, 30, 0, 4.4],
        ]),
      ),
      // the blade at the top
      ball([0, 36, 0], [6.4, 11, 3], END),
      ...cord(
        [
          [-3, 30, 3, 2.6],
          [-10, 19, 4, 2.2],
          [-14, 9, 5, 0.8],
        ],
        SCRAP,
      ),
      ball([28, -24, 2], [4, 6, 3], SINEW),
      ball([-29, -27, 1], [3.6, 5, 3.4], SCRAP),
    ],
    [-39, -45, -8],
    [39, 49, 9],
    1.2,
  );
/** Where it gave way: a slanting break with splinters, and marrow in the middle. */
const snapped = ([x, y, z]: P3, way: P3): Lump[] => [
  bar([x, y, z], [x + way[0] * 9, y + way[1] * 9 + 2, z + 1.4], 2.2, 0.4, FRESH),
  bar([x - 1.6, y, z - 1], [x - 1.6 + way[0] * 6, y + way[1] * 6 - 1, z - 2], 1.8, 0.3, FRESH),
  ball([x + way[0] * 2, y + way[1] * 2, z + 1], [2, 2, 2.6], MARROW),
];
const wishLong = () =>
  bony(
    [
      ...arm([
        [0, 0, 0, 3.6],
        [1, 16, 1.6, 3.2],
        [6, 32, 2, 3.4],
        [17, 51, 1, 3.8],
        [31, 64, 0, 4.4],
      ]),
      ball([31, 70, 0], [6.4, 11, 3], END),
      ...snapped([35, 60, 0], [0.8, -0.6, 0]),
      ...cord(
        [
          [28, 62, 3, 2.6],
          [20, 50, 4, 2.2],
          [15, 38, 5, 0.8],
        ],
        SCRAP,
      ),
    ],
    [-9, -11, -8],
    [48, 84, 9],
    1.2,
  );
const wishShort = () =>
  bony(
    [
      ...arm([
        [0, 0, 0, 3.6],
        [-1, 16, 1.6, 3.2],
        [-6, 32, 2, 3.4],
        [-14, 46, 1, 3.4],
      ]),
      ...snapped([-15, 47, 1], [-0.6, 0.8, 0]),
      ball([-1, 9, 2], [3.6, 5, 3.4], SCRAP),
    ],
    [-28, -11, -8],
    [9, 62, 9],
    1.2,
  );

/** A two-foot handsaw, held at the origin, with its teeth down. */
function saw() {
  const blade = new Shape().moveTo(17, 17),
    // the blade narrows towards its far end
    low = (x: number) => -19 + (x - 17) * 0.052;
  blade.lineTo(196, 12.5).quadraticCurveTo(231, 10, 233, 0).lineTo(233, low(233));
  for (let x = 233; x > 24; x -= 7) {
    // every tooth leans forward, and two are missing
    const gone = x === 128 || x === 58;
    blade.lineTo(x - 1, low(x) - (gone ? 1 : 7.5)).lineTo(x - 7, low(x - 7));
  }
  blade.lineTo(17, -19);
  const wood: Look = { color: '#8a4d28', kind: 'plank', blood: 0.3 };
  return join([
    plate(blade, 2.6, 'steel', '#d3dbe4', 0.3, 0.7, 6),
    sculpt({
      lumps: [
        ...cord(
          [
            [27, 15, 0, 6],
            [8, 21, 0, 6.4],
            [-10, 15, 0, 6.6],
            [-13, 0, 0, 7.6],
            [-12, -15, 0, 6.6],
            [2, -25, 0, 6.2],
            [24, -20, 0, 6],
          ],
          wood,
        ),
        block([21, -2, 0], [9, 19, 5.4], 3, wood),
        // horns, for the hand to sit between
        bar([-10, 15, 0], [-20, 22, 0], 5.6, 3, wood),
        bar([-12, -15, 0], [-21, -23, 0], 5.6, 3, wood),
      ],
      from: [-28, -36, -10],
      to: [36, 32, 10],
      cell: 1.7,
      melt: 4,
    }),
    ...[-12, 1, 11].map((y) => at(rod(3.2, 3.6, 13, 'steel', '#c79a3a', 0, 14), 21, y, 0, Math.PI / 2)),
  ]);
}

/** Five planks on two feet, 620 long, with its top at 58. */
const board = () =>
  join([
    ...[-100, -50, 0, 50, 100].map((z, i) =>
      at(
        slab(
          620 - (i % 3) * 5,
          22 - (i % 2) * 1.2,
          48.4,
          'plank',
          ['#b98a55', '#a97843', '#bf935f'][i % 3],
          0.24,
          3,
        ),
        (i % 2) * 3 - 1,
        45.6,
        z,
      ),
    ),
    ...[-210, 210].map((x) => at(slab(34, 36, 236, 'wood', '#7a4e2b', 0.12, 5), x, 18, 0)),
    ...[-210, 210].flatMap((x) =>
      [-100, -50, 0, 50, 100].map((z) => at(rod(4.2, 4.2, 2, 'iron', '#4a4444', 0, 10), x, 57, z)),
    ),
  ]);

/** Two lacquered chopsticks along x, which taper to the end that goes in the mouth. */
const sticks = () =>
  join(
    [-6, 6].flatMap((z) => [
      at(rod(4, 2, 190, 'beam', '#a3101f', 0.1, 10).rotateZ(Math.PI / 2), 0, 0, z, 0, z * -0.004),
      at(of(new TorusGeometry(3.4, 0.9, 6, 14), 'steel', '#d2a24a').rotateY(Math.PI / 2), 66, 0, z * 1.05),
    ]),
  );

/** Someone's, looking along +x. */
const head = () =>
  skull(2)
    .scale(0.92, 0.92, 0.92)
    .rotateY(Math.PI / 2);

export const BROUGHT = {
  bone: thigh,
  wishbone,
  wishLong,
  wishShort,
  skull: head,
  saw,
  board,
  sticks,
  card,
} satisfies Record<string, () => BufferGeometry>;
