// The better part of what a finisher brings along (see props.ts): bones, tools and furniture that the camera gets
// close to, made of the same worn and bloody materials as the arenas.
import { handOf } from './pit.ts';
import {
  Color,
  LatheGeometry,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  TubeGeometry,
  CatmullRomCurve3,
  type BufferGeometry,
} from 'three';
import { front, grit, join, plate, rod, skull, slab, turned } from './relics.ts';
import { at } from './shapes.ts';
import { ball, bar, block, cord, sculpt, type Look, type Lump, type P3 } from './sculpt.ts';
import { of } from './stuff.ts';
import { tube } from './clay.ts';
import { bag, baseball, bat, clock, flag, glove, iron, line, noose, stick, tab, zip } from './kit.ts';
import { bun, candy, frank, mustard, parsley, stump, tag, tray } from './snacks.ts';
import { steer } from './steer.ts';
import { banger, crank, grinder, mince } from './grinder.ts';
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

/** A rack of ribs, 124 wide: six of them, hanging from a strip of the backbone. */
const rack = () =>
  bony(
    [
      ...[-50, -30, -10, 10, 30, 50].flatMap((x, i) => {
        const long = 34 + 6 * Math.sin(i * 0.63) - (i === 5 ? 9 : 0);
        return [
          ...cord(
            [
              [x, 33, -3, 4.6],
              [x + 1, 16, 5, 3.8],
              [x + 2, -6, 8, 3.9],
              [x + 1, -long, 2, 4.3],
            ],
            FRESH,
          ),
          ball([x + 1, -long - 2, 1.5], [5, 4.6, 5], END),
          // the backbone, sawn through
          ball([x, 38, -4], [10.6, 7.6, 7], END),
          ball([x, 41, 2.4], [4, 3.4, 3], MARROW),
        ];
      }),
      ...[-40, 0, 40].map((x) => ball([x, 30, 0], [9, 4, 3], SINEW)),
      ball([-31, 4, 9], [3.4, 7, 2.6], SCRAP),
      ball([12, -20, 9], [3, 6, 2.4], SCRAP),
    ],
    [-66, -50, -14],
    [66, 50, 16],
    2.25,
  );
/** What is between two of them, until somebody has been at it. */
const ribMeat = () =>
  bony(
    [
      bar([0, 25, 1], [1, -25, 5], 10.5, 8.6, SCRAP),
      ball([1, -2, 9], [7.4, 17, 4.4], { color: '#b5463f', kind: 'meat', blood: 0.5 }),
      ...cord(
        [
          [-4, 20, 10, 2.4],
          [-2, 4, 13, 2.2],
          [-3, -20, 11, 1.6],
        ],
        SINEW,
      ),
      ...cord(
        [
          [3, -24, 7, 4],
          [5, -36, 8, 2.8],
          [3, -46, 8, 1],
        ],
        SCRAP,
      ),
    ],
    [-15, -52, -13],
    [17, 39, 19],
    1.6,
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

/** Thread pulled tight and dirt between the patches of the quilt, which are 41 wide. */
function seamed(g: BufferGeometry) {
  const { position: p, color: c } = g.attributes,
    off = (v: number) => Math.abs((((v % 41) + 41) % 41) - 20.5);
  for (let i = 0; i < p.count; i++) {
    const near = Math.max(off(p.getX(i) + 98.5), Math.abs(p.getZ(i)) < 118 ? off(p.getZ(i) + 20.5) : 0),
      k = 1 - 0.65 * Math.max(0, (near - 14.5) / 6);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return g;
}

/** A bed from the attic: turned posts, boards with a brass moon, a mattress that has seen things, and a patchwork quilt.
 *  Its head is at -x, and whoever sleeps in it lies at a height of 142. */
const SPLASHED: [x: number, y: number, z: number, r: number][] = [
  [-60, 128, 124, 78],
  [-186, 100, 120, 50],
  [96, 104, 130, 62],
  [150, 140, 60, 44],
  [-30, 140, -70, 60],
  [205, 118, 128, 40],
  [-150, 158, 90, 30],
];
/** Blood that has landed in some places and spread from there. */
function soaked(g: BufferGeometry, spots: typeof SPLASHED) {
  const { position: p, mat } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    let most = 0;
    for (const [x, y, z, r] of spots)
      most = Math.max(most, 1 - Math.hypot(p.getX(i) - x, (p.getY(i) - y) * 0.7, p.getZ(i) - z) / r);
    mat.setZ(i, most * 0.95);
  }
  return g;
}
function bed() {
  const OAK = '#7d4a29',
    rail = (x: number, y: number, h: number, d = 236) =>
      at(slab(17, h, d, 'plank', '#6b3c20', 0.1, 5), x, y, 0),
    post = (x: number, z: number, top: number) =>
      at(
        turned(
          [
            [0, 0],
            [7, 0],
            [10, 10],
            [8, 22],
            [13, 30],
            [13.5, 84],
            [9, 92],
            [12.5, 101],
            [11, top * 0.62],
            [8, top - 24],
            [12, top - 17],
            [8.5, top - 9],
            [8.5, top],
          ],
          'wood',
          OAK,
          0.12,
          20,
        ),
        x,
        0,
        z,
      ),
    end = (x: number, top: number) => [
      ...[-1, 1].flatMap((z) => [
        post(x, z * 121, top),
        at(
          turned(
            [
              [0, -2],
              [8, 0],
              [6, 4],
              [15, 11],
              [17, 20],
              [13, 30],
              [5, 35],
              [0, 36],
            ],
            'steel',
            '#d8a548',
            0.05,
            20,
          ),
          x,
          top,
          z * 121,
        ),
      ]),
      rail(x, 44, 26),
      rail(x, top - 34, 20),
      // boards that no longer quite meet
      ...[-2, -1, 0, 1, 2].map((i) =>
        at(
          slab(9, top - 90, 42.6, 'wood', ['#8a5631', '#7a4826', '#935d36'][(i + 3) % 3], 0.14, 2.5),
          x + (i % 2),
          (top + 10) / 2,
          i * 43.6,
        ),
      ),
    ],
    sheet: Look = { color: '#e9e0d2', kind: 'linen', blood: 0 },
    patch = ['#6e4fe0', '#3a2690', '#a08af4', '#2b2066', '#cbbcea'],
    // what shows where the patches meet
    patches: Lump[] = [block([64, 122, 0], [166, 12, 126], 8, { color: '#2a1c66', kind: 'linen', blood: 0 })];
  for (let i = 0; i < 8; i++) {
    const x = -78 + i * 41;
    for (let j = 0; j < 6; j++)
      patches.push(
        block([x, 131 + ((i * 5 + j * 3) % 3) * 0.7, (j - 2.5) * 41], [20.6, 10, 20.6], 9, {
          color: patch[(i * 2 + j * 3) % 5],
          kind: 'linen',
          blood: 0,
        }),
      );
    // it hangs down at both sides, further in some places
    for (const s of [-1, 1])
      patches.push(
        block([x, 112 - ((i * 7) % 5) * 1.6, s * (127 + ((i * 3) % 4))], [20.6, 25, 7], 6.5, {
          color: patch[(i * 2 + s + 6) % 5],
          kind: 'linen',
          blood: 0,
        }),
      );
  }
  const moon = new Shape().absarc(0, 0, 26, 0.9, -0.9 + Math.PI * 2, false);
  moon.quadraticCurveTo(-9, 0, Math.cos(0.9) * 26, Math.sin(0.9) * 26);
  return join([
    ...end(-240, 226),
    ...end(240, 146),
    ...[-1, 1].map((z) => at(slab(470, 34, 14, 'plank', OAK, 0.16, 4), 0, 60, z * 119)),
    at(plate(moon, 4, 'steel', '#d8a548', 0.1, 1.2), -230, 158, 0, 0, Math.PI / 2),
    ...[
      // the mattress sags, and is buttoned along its side
      front(
        sculpt({
          lumps: [
            block([0, 103, 0], [227, 27, 118], 16, sheet),
            ...[-1, 1].flatMap((z) => [
              bar([-214, 126, z * 113], [214, 126, z * 113], 4, 4, { ...sheet, color: '#b9a88e' }),
              bar([-214, 82, z * 113], [214, 82, z * 113], 4, 4, { ...sheet, color: '#b9a88e' }),
              ...Array.from({ length: 9 }, (_, i) =>
                ball([-196 + i * 49, 104, z * 121], [6, 6, 7], { ...sheet, color: '#a8967c', cut: true }),
              ),
            ]),
          ],
          from: [-234, 70, -126],
          to: [234, 136, 126],
          cell: 9,
          melt: 5,
          rough: 1.6,
          bumps: (x, y, z) => grit(x, y, z, 0.06) * 1.4,
        }),
        (p, n) => n.y < 0.5 || p.x < -76,
      ),
      seamed(
        front(
          sculpt({
            lumps: patches,
            from: [-106, 80, -142],
            to: [234, 150, 142],
            cell: 6.4,
            melt: 5,
            rough: 1.4,
            bumps: (x, y, z) => grit(x, y, z, 0.12) * 1.1,
          }),
          (p, n) => n.y > -0.3 && (p.y > 124 || Math.abs(p.z) > 122),
        ),
      ),
      // the top sheet is folded back over it, and two pillows have been slept on for years
      front(
        sculpt({
          lumps: [
            ...cord(
              Array.from({ length: 9 }, (_, i) => [
                -101 + (i % 2) * 2.5,
                i % 8 ? 135 : 108,
                -128 + i * 32,
                i % 8 ? 9 : 7,
              ]),
              { ...sheet, color: '#f2ebdf' },
            ),
            ...[-1, 1].flatMap((z): Lump[] => [
              block([-172 - z * 3, 142, z * 57], [42, 15, 51], 14, { ...sheet, color: '#f4eee4' }),
              ball([-170 - z * 3, 160, z * 55], [27, 7, 31], { ...sheet, color: '#e6dccb', cut: true }),
            ]),
          ],
          from: [-222, 92, -140],
          to: [-84, 166, 140],
          cell: 6,
          melt: 9,
          rough: 2,
          bumps: (x, y, z) => grit(x, y, z, 0.1) * 1.5,
        }),
        (p, n) => n.y > -0.5 && p.y > 104,
      ),
    ].map((g) => soaked(g, SPLASHED)),
  ]);
}

/** Cooked rice between `low` and `high`: grains that lie every way around a lump of `[w, d]`, or on top of a round one. */
function rice(w: number, d: number, low: number, high: number, many: number, top = false) {
  const g: BufferGeometry[] = [];
  for (let i = 0; i < many; i++) {
    const a = i * 2.39996,
      k = top ? Math.sqrt((i + 0.5) / many) : 1,
      grain = new SphereGeometry(2.6, 6, 5)
        .scale(1, 1.9, 1)
        .rotateX(i * 1.9)
        .rotateZ(i * 1.13);
    if (top) grain.scale(1, 0.6, 1);
    g.push(
      of(
        grain.translate(
          // the sides of a pressed lump are flatter than an oval's
          Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * w * k,
          top ? high : low + ((i * 0.618) % 1) * (high - low),
          Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7 * d * k,
        ),
        'bone',
        i % 7 ? '#fffaf0' : '#f3c9c4',
        i % 11 ? 0 : 0.5,
      ),
    );
  }
  return g;
}
const NORI = '#15291f';
/** A sheet of seaweed round something, a little crumpled. */
function wrap(r: number, h: number) {
  const g = turned(
      [
        [r - 2, h - 1],
        [r - 2, h],
        [r, h + 0.6],
        [r + 1.4, h - 1],
        [r + 1.2, h * 0.75],
        [r + 1.2, h * 0.5],
        [r + 1.2, h * 0.25],
        [r + 1.4, 0],
        [r - 2, 0],
      ].reverse() as [number, number][],
      'hide',
      NORI,
      0,
      40,
    ),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 1 + (grit(x, y * 0.4, z, 0.3) * 0.9) / r;
    p.setXYZ(i, x * k, y + (y > h / 2 ? grit(x, 0, z, 0.2) : 0), z * k);
  }
  g.computeVertexNormals();
  return g;
}
const packed = (r: number, h: number) => at(rod(r, r, h, 'bone', '#efe3d2', 0, 24), 0, h / 2, 0);

/** A slice of whoever it was, laid over rice and tied down with seaweed. */
function nigiri() {
  const cut = (x: number): P3 => [x, 37 - (x / 40) ** 2 * 7, 0];
  return join([
    at(slab(70, 28, 38, 'bone', '#efe3d2', 0, 12), 0, 15, 0),
    ...rice(35, 19, 4, 27, 90),
    sculpt({
      lumps: [
        ...[-34, -17, 0, 17, 34].map((x) =>
          ball(cut(x), [17, 8.4, 25], { color: '#c93a35', kind: 'meat', blood: 0.1 }),
        ),
        // fat runs across it aslant
        ...[-33, -20, -7, 6, 19, 32]
          .map((x) => {
            const [, y] = cut(x);
            return cord(
              [
                [x - 7, y - 1, -23, 2.2],
                [x - 1, y + 7.6, -8, 2.2],
                [x + 3, y + 7.6, 8, 2],
                [x + 8, y - 1, 23, 1.8],
              ],
              { color: '#f0c0ac', kind: 'meat' },
            );
          })
          .flat(),
      ],
      from: [-54, 16, -28],
      to: [54, 50, 28],
      cell: 2.5,
      melt: 3,
    }),
    at(slab(15, 37, 47, 'hide', NORI, 0, 5), 0, 29.5, 0),
  ]);
}
/** A roll with a marrowbone in the middle, and meat round that. */
const maki = () =>
  join([
    wrap(31, 40),
    packed(29.5, 38.5),
    ...rice(27.5, 27.5, 0, 39, 110, true),
    sculpt({
      lumps: [
        ball([0, 38, 0], [15, 5.5, 14], { color: '#b3262e', kind: 'meat', blood: 0.2 }),
        ball([-8, 39, 7], [7, 5, 6], { color: '#c94a44', kind: 'meat', blood: 0.1 }),
        ball([3, 41, 1], [7.4, 4, 7], { color: '#ecd9b8', kind: 'bone' }),
        ball([3, 45, 1], [3.6, 4.4, 3.4], { color: '#6d1118', kind: 'meat', blood: 0.6, cut: true }),
      ],
      from: [-20, 30, -18],
      to: [20, 48, 18],
      cell: 1.9,
      melt: 2.5,
    }),
  ]);

/** Wet, bloodshot, and looking up at whoever is about to eat it. */
function eyeball(r: number, way: Vector3) {
  // rings round the pupil, close together where one colour ends
  const rings = [0, 0.12, 0.23, 0.25, 0.33, 0.42, 0.53, 0.56, 0.62, 0.66, 0.76],
    N = 60;
  while (rings.at(-1)! < 2.7) rings.push(rings.at(-1)! + 0.13);
  const g = turned(
      rings
        .map((a): [number, number] => {
          // the clear part stands out a little
          const k = r * (1 + 0.07 * Math.max(0, 1 - (a / 0.66) ** 2));
          return [Math.sin(a) * k, Math.cos(a) * k];
        })
        .reverse(),
      'paint',
      '#f4ece2',
      0,
      N,
    ),
    { position: p, color: c, mat } = g.attributes,
    q = new Vector3(),
    ink = new Color();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    const off = Math.atan2(Math.hypot(q.x, q.z), q.y),
      a = Math.atan2(q.x, q.z);
    if (off < 0.24) ink.set('#050308');
    else if (off < 0.545) ink.set(Math.sin(a * 19 + Math.sin(a * 7) * 2) > 0 ? '#58b2ee' : '#2a6fc0');
    else if (off < 0.64) ink.set('#12305c');
    else {
      const vein = Math.abs(Math.sin(a * 4 + Math.sin(off * 7 + a * 2) * 0.8)) < 0.2 * (off - 0.7);
      ink.set('#f4ece2').lerp(new Color('#b3242a'), vein ? 0.75 : Math.max(0, off - 1.1) * 0.5);
    }
    c.setXYZ(i, ink.r, ink.g, ink.b);
    mat.setZ(i, off > 1.9 ? 0.6 : 0);
  }
  return g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way));
}
const gunkan = () =>
  join([
    wrap(33, 39),
    packed(31.5, 34),
    ...rice(29, 29, 0, 35, 100, true),
    at(eyeball(21, new Vector3(0.1, 0.82, 0.56).normalize()), 0, 49, 0),
    // what it hung by
    sculpt({
      lumps: cord(
        [
          [-12, 40, -10, 4.4],
          [-25, 42, -14, 3.6],
          [-34, 34, -19, 3],
          [-37, 22, -22, 2.4],
          [-39, 12, -21, 1.4],
        ],
        { color: '#a62a30', kind: 'meat', blood: 0.3 },
      ),
      from: [-46, 6, -32],
      to: [-4, 50, 0],
      cell: 2,
      melt: 3,
      rough: 0.6,
      bumps: (x, y, z) => grit(x, y, z, 0.5) * 0.5,
    }),
  ]);
/** Two lumps, pressed with a thumb. */
const wasabi = () =>
  sculpt({
    lumps: [
      ball([0, 11, 0], [24, 14, 20], { color: '#86b83a', kind: 'hide' }),
      ball([4, 23, 1], [14, 11, 13], { color: '#97c94a', kind: 'hide' }),
      ball([9, 35, 6], [9, 6, 8], { color: '#79a832', kind: 'hide', cut: true }),
    ],
    from: [-28, -4, -24],
    to: [28, 38, 24],
    cell: 1.8,
    melt: 6,
    rough: 1.6,
    bumps: (x, y, z) => grit(x, y, z, 0.32) * 1.5,
  });

/** Someone's, looking along +x. */
const head = () =>
  skull(2)
    .scale(0.92, 0.92, 0.92)
    .rotateY(Math.PI / 2);

/** A white vase with a blue wave round it, for flowers. Its rim is 96 high. */
const vase = () => {
  const side = [
      [0, 0],
      [34, 0],
      [38, 5],
      [50, 22],
      [58, 42],
      [55, 60],
      [42, 76],
      [33, 84],
      [35, 91],
      [44, 96],
      [40, 97],
      [30, 88],
      [30, 80],
      [0, 78],
    ].map(([x, y]) => new Vector2(x, y)),
    wave = (y: number, r: number, by: number, w: number) =>
      tube(
        Array.from({ length: 49 }, (_, i) => {
          const a = (i / 48) * Math.PI * 2;
          return new Vector3(Math.cos(a) * r, y + Math.sin(a * 8) * by, Math.sin(a) * r);
        }),
        w,
        '#1c3f9c',
        110,
      );
  return join([
    of(new LatheGeometry(side, 40), 'paint', '#eef0f4'),
    ...[wave(42, 56.6, 5, 2.4), wave(30, 53, 0, 1.6), wave(56, 55.2, 0, 1.6)].map((g) =>
      of(g, 'paint', '#1c3f9c'),
    ),
  ]);
};

/** A white chrysanthemum, for the dead, on a short stem. */
const mum = () =>
  join([
    at(rod(1.8, 1.4, 26, 'paint', '#4d7a35', 0, 8), 0, -10, 0),
    ...[0, 1, 2, 3].flatMap((ring) =>
      Array.from({ length: 16 - ring * 3 }, (_, i) =>
        of(new SphereGeometry(1, 8, 6), 'linen', ring === 3 ? '#fff0b8' : '#ffffff')
          .scale(3, 9.4 - ring * 1.3, 1.3)
          .translate(0, 11 - ring * 1.6, 0)
          .rotateX(1.35 - ring * 0.4)
          .rotateY(((i + ring * 0.5) / (16 - ring * 3)) * Math.PI * 2)
          .translate(0, 6 + ring * 1.5, 0),
      ),
    ),
  ]);

/** A corner post for a ring: somebody's backbone, 268 high. */
const spine = () => {
  const at = (y: number): P3 => [Math.sin(y * 0.021) * 5, y, Math.sin(y * 0.033 + 1) * 4];
  return bony(
    Array.from({ length: 13 }, (_, i) => {
      const [x, y, z] = at(10 + i * 21),
        k = 1.45 - i * 0.035;
      return [
        ball([x, y, z], [11 * k, 7.6 * k, 10 * k], i % 4 ? FRESH : END),
        ball([x, y + 10.5, z], [8 * k, 4.6, 7 * k], i % 3 ? SCRAP : MARROW),
        ...[-1, 1].map((s) => bar([x + s * 6, y, z], [x + s * 23 * k, y - 4, z - 3], 4.4, 2.2, FRESH)),
        bar([x, y, z + 6], [x, y - 7, z + 19 * k], 4.2, 2, END),
      ];
    }).flat(),
    [-44, -8, -26],
    [44, 278, 40],
    3.4,
  );
};
/** What is left of something huge, 400 long: its ribs stand out of the ground, and lean this way and that. */
const cage = () => {
  const old: Look = { color: '#d9c49a', kind: 'bone', blood: 0.12 };
  return sculpt({
    lumps: [
      ...[0, 1, 2, 3, 4, 5].flatMap((i) =>
        [-1, 1].flatMap((s) => {
          const x = -165 + i * 66,
            h = 205 - Math.abs(i - 2) * 26 - (s > 0 ? 18 : 0),
            lean = Math.sin(i * 2.3 + s) * 12,
            // one has snapped
            up = i === 3 && s > 0 ? 3 : 5;
          return cord(
            (
              [
                [x, -14, s * 74, 9],
                [x + 4, h * 0.35, s * 96, 9.5],
                [x + 8 + lean * 0.5, h * 0.7, s * 84, 8.5],
                [x + 12 + lean, h * 0.94, s * 48, 6.5],
                [x + 14 + lean, h, s * 14, 3.4],
              ] as [number, number, number, number][]
            ).slice(0, up),
            old,
          );
        }),
      ),
      // and its back
      ...Array.from({ length: 11 }, (_, i) => ball([-190 + i * 38, 2, 0], [17, 20, 22], old)),
    ],
    from: [-222, -18, -112],
    to: [222, 216, 112],
    cell: 7.6,
    melt: 6,
    rough: 1.4,
    bumps: (x, y, z) => grit(x, y * 0.3, z, 0.22) * 1.6,
  });
};
/** A ring rope, 480 long and hanging a little: a length of gut, full in some places and pinched in others. */
const entrail = () => {
  const c = new CatmullRomCurve3(
      Array.from({ length: 9 }, (_, i) => {
        const k = i / 4 - 1;
        return new Vector3(k * 240, -17 * (1 - k * k) + Math.sin(i * 2.3) * 2.5, Math.sin(i * 1.7) * 4);
      }),
    ),
    N = 120,
    g = new TubeGeometry(c, N, 7.4, 12),
    p = g.attributes.position,
    mid = new Vector3(),
    q = new Vector3();
  for (let i = 0; i <= N; i++) {
    c.getPointAt(i / N, mid);
    const fat = 0.82 + 0.3 * Math.abs(Math.sin(i * 0.47 + Math.sin(i * 0.13) * 2));
    for (let j = 0; j < 13; j++) {
      const o = i * 13 + j;
      q.fromBufferAttribute(p, o).sub(mid).multiplyScalar(fat).add(mid);
      p.setXYZ(o, q.x, q.y, q.z);
    }
  }
  g.computeVertexNormals();
  return of(g, 'meat', '#c9706c', 0.3);
};

export const BROUGHT = {
  spine,
  entrail,
  cage,
  mum,
  vase,
  bone: thigh,
  rack,
  ribMeat,
  grinder,
  crank,
  mince,
  banger,
  pitReach: () => handOf('reach'),
  pitGrab: () => handOf('grab'),
  pitFist: () => handOf('fist'),
  pitThumb: () => handOf('thumb'),
  wishbone,
  wishLong,
  wishShort,
  skull: head,
  saw,
  board,
  sticks,
  card,
  bed,
  nigiri,
  maki,
  gunkan,
  wasabi,
  steerA: () => steer(1),
  steerB: () => steer(-1),
  bun,
  frank,
  stump,
  mustard,
  candy,
  tray,
  parsley,
  tag,
  bat,
  ball: baseball,
  stick,
  glove,
  clock,
  flag,
  iron,
  rope: () => line(60),
  ropes: () => line(900),
  loop: noose,
  zip,
  tab,
  bag,
} satisfies Record<string, () => BufferGeometry>;
