// What a god of pigs has in his kitchen: a meat grinder the size of a church bell, and what comes out of it.
import { Color, SphereGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { MOUTH, RIM, WIDE } from '../grinder.ts';
import { both, grit, join, rod, turned } from './relics.ts';
import { ball, bar, cord, sculpt, type Look, type Lump } from './sculpt.ts';
import { at } from './shapes.ts';
import { tint } from './snacks.ts';
import { of } from './stuff.ts';

const IRON = '#8d9298',
  BRIGHT = '#c4ccd4',
  BRASS = '#c08a34';

/** All of it but the crank. Meat comes out along +x. */
export function grinder(): BufferGeometry {
  const lay = (g: BufferGeometry) => g.rotateZ(-Math.PI / 2).translate(0, MOUTH.y, 0);
  return join([
    // the foot it stands on
    turned(
      [
        [0, 0],
        [92, 0],
        [94, 10],
        [70, 20],
        [38, 40],
        [30, 70],
        [36, 98],
        [0, 104],
      ],
      'iron',
      IRON,
      0.25,
      40,
    ),
    ...[0, 1, 2, 3, 4, 5].map((i) =>
      of(
        new SphereGeometry(6, 10, 6).translate(Math.cos(i * 1.047) * 80, 15, Math.sin(i * 1.047) * 80),
        'steel',
        BRIGHT,
      ),
    ),
    // the barrel, lying down
    lay(
      turned(
        [
          [0, -84],
          [30, -84],
          [34, -70],
          [50, -56],
          [54, 40],
          [58, 62],
          [0, 64],
        ],
        'iron',
        IRON,
        0.3,
        40,
      ),
    ),
    // the ring that holds the plate on, with lugs to turn it by
    lay(
      turned(
        [
          [48, 62],
          [68, 62],
          [71, 70],
          [71, 92],
          [66, 98],
          [50, 98],
          [50, 90],
          [48, 62],
        ],
        'steel',
        BRIGHT,
        0.35,
        44,
      ),
    ),
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = i * 1.2566 + 0.3;
      return of(
        new SphereGeometry(9, 12, 8)
          .scale(1.5, 1, 1)
          .translate(80, MOUTH.y + Math.cos(a) * 72, Math.sin(a) * 72),
        'steel',
        BRIGHT,
      );
    }),
    // the plate, and the spout in front of it
    lay(
      turned(
        [
          [0, 90],
          [50, 90],
          [50, 84],
          [0, 84],
        ],
        'steel',
        '#9aa2aa',
        0.6,
        36,
      ),
    ),
    ...Array.from({ length: 14 }, (_, i) => {
      const a = i * 2.4,
        r = 28 + (i % 2) * 13;
      return at(
        rod(4.6, 4.6, 1.6, 'meat', '#3a060a', 0.6, 9),
        91,
        MOUTH.y + Math.cos(a) * r,
        Math.sin(a) * r,
        0,
        0,
        Math.PI / 2,
      );
    }),
    lay(
      turned(
        [
          [24, 88],
          [20, 100],
          [15, 124],
          [18, 126],
          [21, 122],
          [26, 100],
          [32, 88],
        ],
        'steel',
        BRIGHT,
        0.5,
        26,
      ),
    ),
    // the throat, and the hopper on top of that, which has walls as thick as a finger
    turned(
      [
        [40, 150],
        [40, 178],
        [50, 192],
        [78, 236],
        [WIDE, RIM - 6],
        [WIDE + 8, RIM - 5],
        [WIDE + 9, RIM + 2],
        [WIDE + 1, RIM + 4],
        [WIDE - 4, RIM - 4],
        [71, 238],
        [43, 196],
        [32, 180],
        [32, 160],
      ],
      'iron',
      IRON,
      0.42,
      52,
    ),
    // somebody made this with love
    ...both((s) => [
      of(
        new TorusGeometry(17, 2.6, 8, 28).scale(1.15, 1, 1).translate(0, MOUTH.y - 2, s * 53),
        'steel',
        BRASS,
      ),
      of(
        new SphereGeometry(16, 20, 10).scale(1.15, 1, 0.34).translate(0, MOUTH.y - 2, s * 52),
        'steel',
        BRASS,
      ),
      ...both((e) =>
        of(
          new SphereGeometry(4.2, 10, 8).scale(0.75, 1.2, 0.5).translate(e * 6.6, MOUTH.y - 2, s * 57),
          'iron',
          '#20140a',
        ),
      ),
    ]),
  ]);
}

/** Turns around x at its own middle, with the handle 70 out. */
export const crank = () =>
  join([
    at(rod(9, 9, 40, 'steel', BRIGHT, 0.2, 16), 8, 0, 0, 0, 0, Math.PI / 2),
    at(rod(17, 17, 13, 'iron', IRON, 0.2, 22), -10, 0, 0, 0, 0, Math.PI / 2),
    sculpt({
      lumps: [
        bar([-12, 0, 0], [-18, 36, 0], 9, 7, { color: IRON, kind: 'iron' }),
        bar([-18, 36, 0], [-14, 72, 0], 7, 8.5, { color: IRON, kind: 'iron' }),
      ],
      from: [-32, -14, -14],
      to: [4, 86, 14],
      cell: 2.4,
      melt: 3,
    }),
    at(
      turned(
        [
          [0, 0],
          [7, 0],
          [11, 10],
          [9, 26],
          [11.5, 44],
          [8, 54],
          [0, 56],
        ],
        'wood',
        '#7c4a26',
        0.35,
        20,
      ),
      -20,
      72,
      0,
      0,
      0,
      Math.PI / 2,
    ),
  ]);

const RAW: Look = { color: '#b23238', kind: 'meat', blood: 0.45 },
  FAT: Look = { color: '#e2ab98', kind: 'meat', blood: 0.2 },
  DEEP: Look = { color: '#6d1016', kind: 'meat', blood: 0.6 };
/** What the hopper is full of. It fills a circle 66 wide each way, with its top at y = 0. */
export const mince = () =>
  sculpt({
    lumps: [
      ball([0, -14, 0], [66, 14, 66], DEEP),
      ...Array.from({ length: 30 }, (_, i): Lump[] => {
        const a = i * 2.4,
          r = 10 + Math.sqrt(i / 30) * 50,
          [x, z] = [Math.cos(a) * r, Math.sin(a) * r],
          b = a + 1.2 + (i % 5) * 0.5;
        return cord(
          [
            [x - Math.cos(b) * 13, -6, z - Math.sin(b) * 13, 5],
            [x, 1 + (i % 4) * 2.2, z, 6.4],
            [x + Math.cos(b) * 13, -5, z + Math.sin(b) * 13, 4.6],
          ],
          i % 4 === 1 ? FAT : i % 3 ? RAW : DEEP,
        );
      }).flat(),
    ],
    from: [-72, -30, -72],
    to: [72, 16, 72],
    cell: 3.8,
    melt: 2.4,
    rough: 1,
  });

const PALE = new Color('#f0c4b0'),
  DARK = new Color('#7a1a20');
/** One raw sausage along x, 72 from knot to knot. */
export const banger = () => {
  const g = turned(
      Array.from({ length: 25 }, (_, i): [number, number] => {
        const x = (i / 24) * 2 - 1;
        return [Math.max(2.6, 16.5 * Math.pow(Math.max(0, 1 - x ** 4), 0.55)), x * 32];
      }),
      'hide',
      '#d0706a',
      0.22,
      22,
    ).rotateZ(-Math.PI / 2),
    { position: p } = g.attributes;
  // a little bent, and full of things that show through
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 1 + grit(x, y, z, 0.2) * 0.07;
    p.setXYZ(i, x, y * k + 3 - (x / 32) ** 2 * 4, z * k);
  }
  g.computeVertexNormals();
  tint(g, (x, y, z, c) => {
    const n = grit(x, y, z, 0.24);
    if (n > 0.35) c.lerp(PALE, Math.min(0.75, (n - 0.35) * 2.4));
    if (n < -0.35) c.lerp(DARK, Math.min(0.8, (-n - 0.35) * 2.2));
  });
  return join([
    g,
    ...both((s) => at(rod(4.4, 2.4, 9, 'hide', '#a8443f', 0.3, 9), s * 34, -1, 0, 0, 0, (-s * Math.PI) / 2)),
  ]);
};
