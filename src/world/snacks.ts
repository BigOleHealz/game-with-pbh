// What finishers serve people in, on or as, besides the sushi: hot dogs, sweets, and meat on a tray.
import { CatmullRomCurve3, Color, SphereGeometry, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import { both, front, grit, join, rod, slab, turned } from './relics.ts';
import { ball, bar, block, cord, sculpt, type Look, type P3 } from './sculpt.ts';
import { at } from './shapes.ts';
import { of } from './stuff.ts';

const flesh: Look = { color: '#9c1f28', kind: 'meat', blood: 0.35 };
/** Change the colour of each corner. `how` gets where it is and its colour. */
export function tint(g: BufferGeometry, how: (x: number, y: number, z: number, c: Color) => void) {
  const { position: p, color } = g.attributes,
    c = new Color();
  for (let i = 0; i < p.count; i++) {
    c.fromBufferAttribute(color, i);
    how(p.getX(i), p.getY(i), p.getZ(i), c);
    color.setXYZ(i, c.r, c.g, c.b);
  }
  return g;
}
const TOAST = new Color('#5e2c10'),
  CHAR = new Color('#1c0a08'),
  FAT = new Color('#e58a72');

/** Half a bun, 454 long, whose soft side looks along +z with a hollow for what goes in. */
export function bun() {
  const crust: Look = { color: '#c98338', kind: 'bone', blood: 0.12 },
    crumb: Look = { color: '#f6e2b4', kind: 'bone', blood: 0, cut: true },
    g = sculpt({
      lumps: [
        ...cord(
          [
            [-172, 0, 0, 50],
            [-90, 2, 0, 58],
            [0, -1, 0, 60],
            [90, 2, 0, 58],
            [172, 0, 0, 50],
          ],
          crust,
        ),
        block([0, 0, 82], [260, 90, 46], 4, crumb),
        bar([-205, 0, 62], [205, 0, 62], 40, 40, crumb),
      ],
      from: [-232, -64, -64],
      to: [232, 66, 42],
      cell: 8.6,
      melt: 10,
      rough: 2,
      bumps: (x, y, z) => grit(x, y, z, 0.05) * 1.6 + grit(x, y, z, 0.17) * 0.5,
    });
  // darker where it touched the oven
  tint(g, (x, y, z, c) => {
    if (z < 26) c.lerp(TOAST, Math.max(0, Math.min(0.75, (-z - 8) / 60 + 0.2 * grit(x, y, z, 0.04))));
  });
  const seeds = Array.from({ length: 46 }, (_, i) => {
    const x = -190 + ((i * 61.8) % 380),
      a = 0.5 + ((i * 0.618) % 1) * 2.1,
      r = 58 - (Math.abs(x) > 150 ? 6 : 0);
    return of(new SphereGeometry(1, 6, 5).scale(5.4, 2, 3), 'bone', '#f7e6bd')
      .rotateY(i * 1.7)
      .rotateX(a - Math.PI)
      .translate(x, Math.sin(a - Math.PI / 2 + Math.PI) * -r * 0.98, -Math.sin(a) * r * 0.99);
  });
  return join([g, ...seeds]);
}

/** The skin of a sausage along x, from one end to the other, off the grill. */
function skin(from: number, to: number, open: boolean) {
  const R = 42,
    steps = Math.round((to - from) / 5.2),
    long = to - from,
    p = Array.from({ length: steps + 1 }, (_, i): [number, number] => {
      const x = (i / steps) * long,
        end = (d: number) => (d < R ? Math.sqrt(Math.max(0, 1 - (1 - d / R) ** 2)) : 1),
        k = end(x) * (open ? 1 : end(long - x));
      return [k * (R + Math.sin(x * 0.045) * 1.3), x];
    }),
    g = turned(p, 'hide', '#a8321f', 0.1, 26)
      .rotateZ(-Math.PI / 2)
      .translate(from, 0, 0),
    { position: q } = g.attributes;
  for (let i = 0; i < q.count; i++) {
    const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)],
      k = 1 + grit(x * 0.6, y, z, 0.12) * 0.025;
    q.setXYZ(i, x, y * k, z * k);
  }
  g.computeVertexNormals();
  return tint(g, (x, y, z, c) => {
    const a = Math.atan2(z, y),
      // it lay on bars, at a slant
      bars = Math.abs(((((x + a * 16) % 58) + 58) % 58) - 29),
      split = Math.abs(a - 1.1 - grit(x, 0, 0, 0.06) * 0.12) * R;
    c.lerp(CHAR, Math.max(0, Math.min(0.9, 1.5 - bars / 6)));
    if (Math.abs(x + 30) < 104) c.lerp(FAT, Math.max(0, 1 - split / (9 - Math.abs(x + 30) * 0.07)));
    c.multiplyScalar(0.86 + 0.24 * grit(x, y, z, 0.07));
  });
}
/** The casing is tied off at both ends. */
const knot = (x: number, s: number) => [
  at(rod(3.4, 9, 9, 'hide', '#7c2417', 0.2, 8), x, 0, 0, 0, 0, (-s * Math.PI) / 2),
  at(rod(7, 3, 9, 'hide', '#8c2c1c', 0.2, 8), x + s * 8, 0, 0, 0, 0, (-s * Math.PI) / 2),
];
export const frank = () => join([skin(-207, 207, false), ...knot(-209, -1), ...knot(209, 1)]);
/** The same with a bite out of the end, which shows whom it was made of. */
export const stump = () =>
  join([
    skin(-227, 58, true),
    ...knot(-229, -1),
    sculpt({
      lumps: [
        ball([52, 0, 0], [20, 39.5, 39.5], flesh),
        ...Array.from({ length: 11 }, (_, i) => {
          const a = i * 2.4,
            r = 9 + (i % 4) * 7;
          return ball([62 + (i % 3) * 5, Math.cos(a) * r, Math.sin(a) * r], 9 + (i % 3) * 3, {
            ...flesh,
            color: ['#b8363c', '#7a1520', '#e0a48e'][i % 3],
          });
        }),
        // teeth went in here
        ...[-26, -9, 9, 26].map((y) =>
          ball([88, y, 30 - Math.abs(y) * 0.5], [14, 10, 13], { ...flesh, color: '#5c0f18', cut: true }),
        ),
        ...cord(
          [
            [40, 3, 0, 9.5],
            [92, 3, 0, 7.4],
            [112, 3, 0, 9],
          ],
          { color: '#eadbb8', kind: 'bone', blood: 0.35 },
        ),
        ball([121, 11, 1], [10, 9.5, 11], { color: '#e2cda0', kind: 'bone', blood: 0.3 }),
        ball([121, -5, -1], [9.6, 9, 10], { color: '#e2cda0', kind: 'bone', blood: 0.3 }),
      ],
      from: [40, -44, -44],
      to: [134, 44, 44],
      cell: 4.2,
      melt: 4,
      rough: 1.6,
      bumps: (x, y, z) => grit(x, y, z, 0.2) * 1.5,
    }),
  ]);
/** Squeezed out in one go, 352 long. */
export function mustard() {
  const g = of(
      new TubeGeometry(
        new CatmullRomCurve3(
          Array.from(
            { length: 89 },
            (_, i) => new Vector3(-176 + i * 4, 0, Math.sin((i * Math.PI) / 4) * 17),
          ),
        ),
        220,
        8,
        9,
      ),
      'paint',
      '#e8b414',
    ),
    p = g.attributes.position;
  // it came in spurts
  for (let i = 0; i < p.count; i++)
    p.setY(i, p.getY(i) * (0.95 + 0.25 * grit(p.getX(i), 0, p.getZ(i), 0.13)));
  g.computeVertexNormals();
  const ends = [-176, 176].map((x) => of(new SphereGeometry(8, 9, 6), 'paint', '#e8b414').translate(x, 0, 0));
  return join([g, ...ends]);
}

/** Boiled, striped, and in a twist of waxed paper. */
export const candy = () =>
  join([
    tint(
      of(new SphereGeometry(13, 60, 20).rotateZ(Math.PI / 2).scale(1.25, 1, 1), 'paint', '#ffffff'),
      (x, y, z, c) => {
        const k = Math.sin(Math.atan2(z, y) * 5 + x * 0.16);
        c.set(k > 0.25 ? '#e0207c' : k > 0.05 ? '#8c1450' : '#fff2ea');
      },
    ),
    ...both((s) => {
      // gathered at the neck, and fanned out in pleats
      const g = turned(
          [
            [2.6, 13],
            [2.2, 17],
            [6, 22],
            [12, 31],
            [11.4, 31],
            [5, 22],
            [1, 17],
          ],
          'paint',
          '#f2bf2c',
          0.1,
          28,
        ),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i)),
          k = 1 + 0.24 * Math.sin(a * 7) * Math.min(1, (p.getY(i) - 13) / 10);
        p.setXYZ(i, p.getX(i) * k, p.getY(i) + Math.sin(a * 14) * 0.9, p.getZ(i) * k * 0.72);
      }
      g.computeVertexNormals();
      return g.rotateZ((-s * Math.PI) / 2);
    }),
  ]);

/** White foam, 344 wide, with a pad that has soaked up all it can. */
export function tray() {
  const foam: Look = { color: '#eee8dc', kind: 'bone', blood: 0.12 },
    g = sculpt({
      lumps: [
        block([0, 11, 0], [172, 16, 95], 14, foam),
        block([0, 26, 0], [158, 21, 81], 14, { ...foam, blood: 0.5, cut: true }),
      ],
      from: [-176, -7, -99],
      to: [176, 30, 99],
      cell: 7.6,
      melt: 6,
      rough: 0.6,
      bumps: (x, y, z) => grit(x, y, z, 0.3) * 0.6,
    }),
    pad = slab(292, 5, 140, 'linen', '#c78684', 0.62, 2.4);
  // the lip turns out
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const up = Math.max(0, p.getY(i) - 6) / 21;
    p.setXYZ(i, p.getX(i) * (1 + up * 0.03), p.getY(i), p.getZ(i) * (1 + up * 0.05));
  }
  g.computeVertexNormals();
  return join([front(g, (_, n) => n.y > -0.75), at(pad, 0, 7.5, 0)]);
}

/** Curly, and quite fresh. */
export function parsley() {
  const leaves = Array.from({ length: 34 }, (_, i) => {
    const a = i * 2.4,
      r = 4 + (i % 7) * 2,
      size = 6.4 + (i % 4) * 1.3,
      // a frilled disc, thick enough to have two sides
      g = turned(
        [
          [0, -0.7],
          [size * 0.55, -0.7],
          [size, 0],
          [size * 0.55, 0.7],
          [0, 0.7],
        ],
        'hide',
        ['#2f7d2e', '#44a03c', '#236626', '#6cbb4c'][i % 4],
        0,
        14,
      ),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const [x, y, z] = [p.getX(j), p.getY(j), p.getZ(j)],
        q = Math.hypot(x, z) / size,
        turn = Math.atan2(z, x),
        k = 1 + 0.2 * q * Math.cos(turn * 5);
      p.setXYZ(j, x * k, y + q * q * size * (0.2 + 0.36 * Math.sin(turn * 7 + i)), z * k);
    }
    g.computeVertexNormals();
    return at(
      g,
      Math.cos(a) * r + ((i % 3) - 1) * 21,
      38 + Math.sin(a) * r * 0.8,
      Math.sin(i * 1.7) * 10,
      Math.sin(i * 2.1) * 0.9 + 0.5,
      i,
      Math.cos(i * 1.3) * 0.8,
    );
  });
  return join([
    ...[-0.5, 0, 0.5].flatMap((a) => {
      const stem = (p: P3[], r: number) =>
        of(
          new TubeGeometry(new CatmullRomCurve3(p.map((q) => new Vector3(...q))), 8, r, 6),
          'hide',
          '#5e9a42',
        );
      return [
        stem(
          [
            [0, 0, 0],
            [a * 14, 16, 0],
            [a * 44, 38, a * 8],
          ],
          2,
        ),
        stem(
          [
            [a * 16, 18, 0],
            [a * 24 + 8, 28, 5],
            [a * 36 + 14, 40, 8],
          ],
          1.3,
        ),
        stem(
          [
            [a * 16, 18, 0],
            [a * 24 - 7, 28, -5],
            [a * 36 - 12, 40, -7],
          ],
          1.3,
        ),
      ];
    }),
    ...leaves,
  ]);
}

/** The pig from the sign, on a price tag: enamel on tin, chipped at the corners. */
export const tag = () => {
  const pig: Look = { color: '#ec6fa6', kind: 'paint', blood: 0.16 },
    dark: Look = { color: '#3a0e22', kind: 'paint', cut: true };
  return join([
    slab(112, 74, 3, 'paint', '#efc92c', 0.16, 1.4),
    at(slab(112.6, 15, 3.8, 'paint', '#b8182a', 0.2, 1.4), 0, -30, 0),
    ...both((s) => at(rod(3, 3, 5, 'steel', '#cfd4da', 0, 10), s * 50, 31, 0, Math.PI / 2)),
    sculpt({
      lumps: [
        ball([-26, 6, 1], [25, 22.5, 6.5], pig),
        ...both((q) => [
          ball([-26 + q * 18, 21, 4], [6.6, 10, 3.4], { ...pig, color: '#d65590' }),
          ball([-26 + q * 13, -1, 4], [8, 7, 4.4], { ...pig, color: '#f78fb9' }),
          ball([-26 + q * 9, 12.5, 7], [3.1, 3.8, 3], dark),
        ]),
        ball([-26, 1, 6], [11.5, 8.4, 4.6], { ...pig, color: '#ffb0cd' }),
        ...both((q) => ball([-26 + q * 4.2, 1.5, 11], [2.1, 3.2, 3], dark)),
        // it has no idea
        ...cord(
          [
            [-36, -7, 7.4, 1.1],
            [-26, -11.5, 7.6, 1.1],
            [-16, -7, 7.4, 1.1],
          ],
          dark,
        ),
      ],
      from: [-56, -20, -1],
      to: [4, 38, 13],
      cell: 1.8,
      melt: 2,
    }),
    ...[0, 6, 10, 18, 22, 29, 36, 40].map((x, i) =>
      at(slab(i % 3 ? 2.4 : 4.4, 34, 1, 'paint', '#1a0d10', 0, 0.4), 9 + x, 8, 1.7),
    ),
  ]);
};
