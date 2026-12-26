// Tools and toys that finishers bring along: what a ballplayer, a cowboy, a jester and a sleeper would carry.
import {
  BoxGeometry,
  CatmullRomCurve3,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { both, front, grit, join, plate, rod, slab, turned } from './relics.ts';
import { ball, bar, block, cord, sculpt, type Look, type Lump, type P3 } from './sculpt.ts';
import { at } from './shapes.ts';
import { tint } from './snacks.ts';
import { of, type Kind } from './stuff.ts';

/** A plain box, for things too small to have round edges. */
const chip = (w: number, h: number, d: number, kind: Kind, color: string, blood = 0) =>
  of(new BoxGeometry(w, h, d), kind, color, blood);
const BRASS = '#d2a24a';
const vec = (p: P3) => new Vector3(...p);
const pipe = (p: P3[], r: number, steps: number, kind: Kind, color: string, blood = 0, n = 7) =>
  of(new TubeGeometry(new CatmullRomCurve3(p.map(vec)), steps, r, n), kind, color, blood);
/** A turned shape that lies along x. */
const along = (p: [x: number, r: number][], kind: Kind, color: string, blood = 0, n = 26) =>
  turned(
    p.map(([x, r]) => [r, x]),
    kind,
    color,
    blood,
    n,
  ).rotateZ(-Math.PI / 2);

/** 172 long, from the knob to the end of the barrel, and used before. */
export const bat = () =>
  join([
    along(
      [
        [-12, 0],
        [-12.4, 7],
        [-11, 10.4],
        [-7, 11],
        [-3, 6.8],
        [0, 6],
      ],
      'plank',
      '#8f5d33',
    ),
    // tape, wound on with a lap at every turn
    along(
      Array.from({ length: 29 }, (_, i): [number, number] => [i * 1.72, i % 2 ? 6.9 : 6]),
      'hide',
      '#2a211f',
      0.15,
      18,
    ),
    along(
      [
        [48, 6],
        [60, 6.6],
        [74, 8],
        [87, 9.8],
        [100, 12],
        [113, 14],
        [126, 15.6],
        [138, 16.5],
        [148, 16.4],
        [155, 15],
        [159, 11.6],
        [158, 6],
        [156.6, 0],
      ],
      'plank',
      '#c79358',
      0.42,
      30,
    ),
    // burnt in
    ...[72, 112].map((x, i) =>
      at(of(new TorusGeometry([7.85, 13.9][i], 0.55, 5, 30), 'plank', '#3c1d0c'), x, 0, 0, 0, Math.PI / 2),
    ),
    // a nail that someone thought would help
    ...[
      [136, 0.7],
      [146, 2.4],
      [128, 4.1],
    ].map(([x, a]) =>
      at(
        join([
          rod(0.9, 0.2, 13, 'iron', '#6d6260', 0.5, 6),
          rod(2.3, 2.3, 1.2, 'iron', '#6d6260', 0.3, 8).translate(0, -5.6, 0),
        ]).translate(0, 19, 0),
        x,
        0,
        0,
        a,
      ),
    ),
  ]);

/** Cowhide, with a seam of red thread. */
export function baseball() {
  const seam = (t: number) =>
      new Vector3(
        Math.cos(t) * 0.68 + Math.cos(3 * t) * 0.32,
        Math.sin(t) * 0.68 - Math.sin(3 * t) * 0.32,
        0.93 * Math.sin(2 * t),
      ).setLength(15.05),
    g = [of(new SphereGeometry(15, 30, 20), 'hide', '#efe6d4', 0.3)],
    N = 46;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2,
      p = seam(t),
      on = seam(t + 0.05)
        .sub(p)
        .normalize(),
      side = p.clone().normalize().cross(on);
    for (const s of [-1, 1]) {
      const way = p
        .clone()
        .addScaledVector(side, s * 2.1)
        .addScaledVector(on, 1.2)
        .setLength(15.1)
        .sub(p);
      g.push(
        rod(0.36, 0.36, way.length(), 'linen', '#a81826', 0, 4)
          .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize()))
          .translate(p.x + way.x / 2, p.y + way.y / 2, p.z + way.z / 2),
      );
    }
  }
  return join(g);
}

/** A flat strip that bends along with `p`, with a front and a back. */
function ribbon(p: P3[], wide: number, color: string, steps = 12) {
  const c = new CatmullRomCurve3(p.map(vec)),
    g = pipe(p, wide / 2, steps, 'linen', color, 0, 4),
    q = g.attributes.position,
    at = new Vector3();
  // squashed towards the line it follows
  for (let i = 0; i < q.count; i++) {
    const on = c.getPointAt(Math.min(1, Math.floor(i / 5) / steps));
    at.fromBufferAttribute(q, i).sub(on);
    q.setXYZ(i, on.x + at.x, on.y + at.y * 0.18, on.z + at.z);
  }
  g.computeVertexNormals();
  return g;
}
const PAPER = ['#d23a86', '#2592a6', '#e0b52e', '#4c9a3c'];
/** For a party game: a broom handle in frills of crepe paper, along x from the hand. */
export const stick = () =>
  join([
    along(
      [
        [-27, 0],
        [-27, 5],
        [-24, 7],
        [175, 7],
        [178, 5],
        [178, 0],
      ],
      'plank',
      '#b5803c',
      0.2,
      14,
    ),
    ...Array.from({ length: 13 }, (_, i) => {
      // cut into a fringe, which stands off the stick
      const g = turned(
          [
            [7, 17],
            [8.4, 13],
            [10.6, 5],
            [12.6, -3],
            [11.8, -3],
            [7.4, 4],
          ],
          'linen',
          PAPER[i % 4],
          0.1,
          36,
        ),
        p = g.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const low = Math.max(0, (13 - p.getY(j)) / 16),
          ring = Math.floor(j / 6),
          k = 1 + (ring % 2 ? 0.22 : -0.1) * low;
        p.setXYZ(j, p.getX(j) * k, p.getY(j) - low * (ring % 3) * 1.6, p.getZ(j) * k);
      }
      g.computeVertexNormals();
      return g.rotateZ(-Math.PI / 2).translate(-6 + i * 14, 0, 0);
    }),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = i * 2.4;
      return ribbon(
        [
          [174, 0, 0],
          [190, Math.cos(a) * 12, Math.sin(a) * 12],
          [200 + (i % 3) * 8, Math.cos(a) * 26 - 8, Math.sin(a) * 24],
          [196 + (i % 4) * 9, Math.cos(a) * 30 - 26, Math.sin(a) * 30],
        ],
        6.4,
        PAPER[i % 4],
      );
    }),
  ]);

/** A jester's hand, open, along x from inside the sleeve. */
export function glove() {
  const white: Look = { color: '#e6ddd0', kind: 'linen', blood: 0.16 },
    fingers: Lump[] = [
      [0.62, 38],
      [0.22, 45],
      [-0.16, 43],
      [-0.54, 34],
    ].flatMap(([a, len]) => {
      const x = 30 + Math.cos(a) * 12,
        y = Math.sin(a) * 24,
        // each bends a little at its joints
        way = (k: number, r: number): [number, number, number, number] => [
          x + Math.cos(a) * len * k,
          y + Math.sin(a) * len * k,
          4 * Math.sin(k * 3),
          r,
        ];
      return [
        ...cord([way(-0.1, 6.6), way(0.36, 5.6), way(0.68, 5.2), way(0.95, 4.9)], white),
        ball(way(0.36, 0).slice(0, 3) as P3, 6.3, white),
        ball(way(0.68, 0).slice(0, 3) as P3, 5.8, white),
      ];
    });
  return join([
    // the end of the sleeve, and a pleated ruff with bells on
    along(
      [
        [-16, 0],
        [-16, 11],
        [-6, 13.4],
        [2, 13],
        [2, 0],
      ],
      'linen',
      '#23593c',
      0.2,
      22,
    ),
    (() => {
      const g = turned(
          [
            [10, -3],
            [17, -3.6],
            [23, -1],
            [23, 1],
            [17, 3.6],
            [10, 3],
          ],
          'linen',
          '#d9b43a',
          0.16,
          48,
        ),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i)),
          out = Math.max(0, Math.hypot(p.getX(i), p.getZ(i)) - 10) / 13;
        p.setY(i, p.getY(i) + Math.sin(a * 12) * out * 4.4);
      }
      g.computeVertexNormals();
      return tint(g.rotateZ(-Math.PI / 2).translate(3, 0, 0), (_, y, z, c) => {
        if (Math.sin(Math.atan2(z, y) * 6) > 0) c.set('#52267c');
      });
    })(),
    ...[0, 1, 2, 3, 4].map((i) =>
      of(new SphereGeometry(3.6, 10, 8), 'steel', BRASS).translate(
        6,
        Math.cos(i * 1.257) * 23,
        Math.sin(i * 1.257) * 23,
      ),
    ),
    sculpt({
      lumps: [
        ball([25, 0, 0], [20, 18.5, 9.4], white),
        bar([4, 0, 0], [20, 0, 0], 11.6, 11, white),
        ...cord(
          [
            [14, 11, 3, 7.4],
            [21, 27, 7, 6.6],
            [33, 40, 8.5, 5.6],
          ],
          white,
        ),
        ...fingers,
        // three darts sewn into the back
        ...[-0.42, 0, 0.42].map((a) =>
          bar([16, a * 14, 11], [36, a * 30, 10.6], 1.2, 0.9, { ...white, color: '#5b4f4a', cut: true }),
        ),
      ],
      from: [0, -42, -13],
      to: [88, 50, 18],
      cell: 2.5,
      melt: 4,
      rough: 0.8,
      bumps: (x, y, z) => grit(x, y, z, 0.3) * 0.7,
    }),
  ]);
}

/** An old alarm clock, 100 across, with a face that looks along z. Enamel over tin, with bells of brass. */
export function clock() {
  const flat = (p: [number, number][], kind: Kind, color: string, blood = 0, n = 44) =>
      turned(p, kind, color, blood, n).rotateX(Math.PI / 2),
    hand = (long: number, wide: number, z: number, a: number) =>
      at(
        plate(
          new Shape()
            .moveTo(-wide, -9)
            .lineTo(wide, -9)
            .lineTo(wide * 1.5, long * 0.55)
            .lineTo(0, long)
            .lineTo(-wide * 1.5, long * 0.55)
            .closePath(),
          1.6,
          'iron',
          '#1d1517',
          0,
          0.4,
          2,
        ),
        0,
        0,
        z,
        0,
        0,
        a,
      );
  return join([
    flat(
      [
        [0, -22],
        [38, -22],
        [47, -18],
        [50, -11],
        [50, 14],
        [47, 18],
      ],
      'paint',
      '#9a1a26',
      0.2,
    ),
    flat(
      [
        [49, 12],
        [52, 13],
        [53, 18],
        [51, 21.6],
        [47, 21],
        [44, 17],
      ],
      'steel',
      BRASS,
      0.14,
    ),
    // enamel, gone yellow towards the edge
    tint(
      flat(
        [
          [45, 18.6],
          [38, 19.2],
          [30, 19.4],
          [20, 19.6],
          [10, 19.7],
          [0, 19.8],
        ],
        'bone',
        '#efe4c8',
        0.2,
      ),
      (x, y, _, c) => c.multiplyScalar(1.05 - 0.4 * Math.max(0, Math.hypot(x, y) / 45 - 0.55)),
    ),
    ...Array.from({ length: 60 }, (_, i) => {
      const a = (i / 60) * Math.PI * 2,
        main = i % 5 === 0,
        four = i % 15 === 0,
        [w, h] = four ? [4.4, 11] : main ? [2.6, 8] : [0.8, 3.4];
      return at(chip(w, h, 1, 'iron', '#1c1418').translate(0, 42 - h / 2, 0), 0, 0, 19.6, 0, 0, a);
    }),
    // a small dial of its own for the hour to be woken at
    at(of(new TorusGeometry(7.4, 0.7, 5, 24), 'iron', '#3a2c28'), 0, -18, 20),
    at(chip(1, 6, 0.8, 'iron', '#a01c22').translate(0, 3, 0), 0, -18, 20.4, 0, 0, 2.1),
    hand(23, 1.9, 21.4, -0.9),
    hand(37, 1.4, 23, 0.5),
    at(of(new SphereGeometry(3.4, 12, 8), 'steel', BRASS), 0, 0, 23.6),
    // the glass has a crack in it
    ...(
      [
        [-30, 24, -14, 9],
        [-14, 9, -20, -10],
        [-14, 9, 6, 12],
        [6, 12, 20, 30],
      ] as const
    ).map(([a, b, c, d]) =>
      at(
        chip(Math.hypot(c - a, d - b), 0.5, 0.4, 'steel', '#f6fbff'),
        (a + c) / 2,
        (b + d) / 2,
        24.6,
        0,
        0,
        Math.atan2(d - b, c - a),
      ),
    ),
    ...both((s) => [
      at(
        turned(
          [
            [0, 18],
            [18, 9],
            [22, 0],
            [24, 0],
            [22.6, 2],
            [20.5, 10],
            [15.5, 17.4],
            [8, 22],
            [0, 23],
          ],
          'steel',
          BRASS,
          0.16,
          28,
        ),
        s * 27,
        54,
        0,
        0,
        0,
        -s * 0.5,
      ),
      at(rod(1.6, 4, 6, 'steel', '#8d6f3a', 0, 10), s * 39, 76, 0, 0, 0, -s * 0.5),
      at(rod(3, 3, 16, 'iron', '#6e5a40', 0, 10), s * 25, 49, 0, 0, 0, -s * 0.5),
      at(
        turned(
          [
            [0, -13],
            [4.6, -12],
            [5.6, -8],
            [3.4, -2],
            [6.4, 8],
            [6.4, 13],
          ],
          'steel',
          BRASS,
          0.2,
          14,
        ),
        s * 32,
        -50,
        0,
        0,
        0,
        s * 0.45,
      ),
    ]),
    // the hammer, and the handle that it hangs from
    rod(1.7, 1.7, 26, 'iron', '#6e5a40', 0, 8).translate(0, 60, 0),
    at(rod(5.4, 5.4, 11, 'steel', '#b9a274', 0, 14), 0, 74, 0, 0, 0, Math.PI / 2),
    pipe(
      [
        [-27, 77, 0],
        [-20, 94, 0],
        [0, 101, 0],
        [20, 94, 0],
        [27, 77, 0],
      ],
      2.2,
      18,
      'steel',
      '#b9a274',
    ),
    // wound from behind
    ...both((s) => at(slab(13, 8, 2.4, 'steel', BRASS, 0, 1), s * 18, 4, -27)),
    ...both((s) => at(rod(1.6, 1.6, 8, 'steel', BRASS, 0, 8), s * 18, 4, -24, Math.PI / 2)),
  ]);
}

/** Three pieces of a stone floor that has been broken up. */
export function flag() {
  const chunk = (x: number, y: number, z: number, s: number, seed: number, color: string) => {
    const stone: Look = { color, kind: 'stone', blood: 0.1 },
      sides = 5 + (seed % 3);
    return sculpt({
      lumps: [
        {
          ...stone,
          blood: 0.1,
          d(a, b, c) {
            const [u, v, w] = [(a - x) / 1.25, b - y, (c - z) / 0.9];
            let d = Math.abs(v) - 7.5;
            for (let i = 0; i < sides; i++) {
              const q = (i / sides) * Math.PI * 2 + seed * 1.3 + Math.sin(i * 5 + seed) * 0.3;
              // broken edges lean outwards further down
              d = Math.max(
                d,
                u * Math.cos(q) +
                  w * Math.sin(q) +
                  v * 0.18 -
                  33 * s * (0.88 + 0.12 * Math.sin(i * 3 + seed)),
              );
            }
            return d * 0.88;
          },
        },
      ],
      from: [x - 52 * s - 4, y - 12, z - 38 * s - 4],
      to: [x + 52 * s + 4, y + 12, z + 38 * s + 4],
      cell: 4.4,
      melt: 1,
      rough: 2.4,
      bumps: (a, b, c) => grit(a + seed * 9, b, c, 0.09) * 1.5 + grit(a, b + seed, c, 0.26) * 0.9,
    });
  };
  return join([
    chunk(0, 0, 0, 1, 1, '#6d6474'),
    chunk(26, 3, 7, 0.62, 2, '#574f5e'),
    chunk(-20, 6, 13, 0.5, 3, '#7a7080'),
  ]);
}

/** A branding iron, whose hot end is a shape of its own. */
export const iron = () =>
  join([
    along(
      [
        [-9, 3.4],
        [20, 3.2],
        [60, 3.6],
        [84, 4.4],
        [88, 4.4],
        [89, 0],
      ],
      'iron',
      '#564c4c',
      0.1,
      12,
    ),
    along(
      [
        [-23, 0],
        [-23, 5],
        [-19, 6.6],
        [-8, 5.4],
        [2, 6.2],
        [10, 6.4],
        [14, 4.4],
        [14, 0],
      ],
      'plank',
      '#7b4a26',
      0.3,
      14,
    ),
    ...[-14, 9].map((x) =>
      at(of(new TorusGeometry(6.2, 0.9, 6, 16), 'iron', '#4c4242'), x, 0, 0, 0, Math.PI / 2),
    ),
    at(of(new TorusGeometry(6, 1.6, 7, 18), 'iron', '#564c4c'), -29, 0, 0),
  ]);

/** Three strands wound round a line. `way` gives the point at `a`, from 0 to 1, that is `up` and `out` from it. */
const twist = (
  turns: number,
  r: number,
  steps: number,
  way: (a: number, up: number, out: number) => Vector3,
  closed = false,
  n = 6,
) =>
  [0, 1, 2].map((s) =>
    of(
      new TubeGeometry(
        new CatmullRomCurve3(
          Array.from({ length: turns * 6 + (closed ? 0 : 1) }, (_, i) => {
            const a = (i / 6 + s / 3) * Math.PI * 2;
            return way(i / (turns * 6), Math.cos(a) * r, Math.sin(a) * r);
          }),
          closed,
        ),
        steps,
        r * 1.02,
        n,
        closed,
      ),
      'linen',
      ['#a07c48', '#b8935a', '#8c6a3a'][s],
      0.12,
    ),
  );
/** Rope along x: a short length, and one that is longer than it is ever seen. */
export const line = (long: number) =>
  join(
    twist(
      Math.round(long / 20),
      2.7,
      Math.round(long / 3.4),
      (a, up, out) => new Vector3((a - 0.5) * long, up, out),
      false,
      long > 400 ? 5 : 7,
    ),
  );
/** A loop of it, 40 wide, with the knot at +x. */
export const noose = () =>
  join([
    ...twist(
      12,
      2.7,
      108,
      (a, up, out) =>
        new Vector3(Math.cos(a * Math.PI * 2) * (40 + out), up, Math.sin(a * Math.PI * 2) * (40 + out)),
      true,
    ),
    // wound round itself
    ...[-8, -2.7, 2.7, 8].flatMap((z) =>
      twist(
        3,
        1.5,
        26,
        (a, up, out) =>
          new Vector3(
            40 + Math.cos(a * Math.PI * 2) * (6.6 + out),
            Math.sin(a * Math.PI * 2) * (6.6 + out),
            z + up,
          ),
        true,
        5,
      ),
    ),
  ]);

/** Half a zip, 100 long, and the tab that closes it. */
export const zip = () =>
  join([
    slab(100, 7, 2, 'linen', '#45161a', 0.5, 0.8).translate(50, -1.5, 0),
    pipe(
      [
        [0, 2, 0],
        [50, 2, 0],
        [100, 2, 0],
      ],
      1.5,
      4,
      'linen',
      '#2c0d10',
      0.3,
    ),
    ...Array.from({ length: 22 }, (_, i) =>
      join([
        chip(2.4, 7, 4.6, 'steel', '#c9a04a', 0.14),
        // what the other half grips
        of(new SphereGeometry(1.7, 7, 5), 'steel', '#c9a04a', 0.14).translate(0, 3.6, 0),
      ]).translate(2.4 + i * 4.53, 4, 0),
    ),
  ]);
export const tab = () => {
  const pull = new Shape()
    .moveTo(0, -3)
    .lineTo(20, -6)
    .quadraticCurveTo(27, -6, 27, 0)
    .quadraticCurveTo(27, 6, 20, 6)
    .lineTo(0, 3)
    .closePath();
  pull.holes.push(new Shape().absarc(20, 0, 2.6, 0, Math.PI * 2, true));
  return join([
    sculpt({
      lumps: [
        block([0, 0, 0], [9, 8, 4.8], 3, { color: BRASS, kind: 'steel', blood: 0.2 }),
        ball([-9, 0, 0], [5, 6, 4.6], { color: BRASS, kind: 'steel', blood: 0.2 }),
        block([4, 0, 0], [12, 3.4, 1.5], 0.6, { color: '#4a3416', kind: 'steel', blood: 0.3, cut: true }),
        ...cord(
          [
            [-5, 0, 4, 1.7],
            [-2, 0, 8, 1.7],
            [6, 0, 8, 1.7],
            [8, 0, 4, 1.7],
          ],
          { color: BRASS, kind: 'steel' },
        ),
      ],
      from: [-16, -10, -7],
      to: [12, 10, 12],
      cell: 1.3,
      melt: 2,
    }),
    at(of(new TorusGeometry(4.2, 1.2, 7, 18), 'steel', BRASS), 9.6, 0, 8, Math.PI / 2 - 0.5),
    at(plate(pull, 2.4, 'steel', BRASS, 0.1, 0.6, 8), 13, 0, 9, 0, -0.3),
  ]);
};

/** Someone, as a cover: skin outside, meat inside, 100 long from the turned-down edge to the feet. */
export function bag() {
  const skin = (i: number): Look => ({ color: i % 2 ? '#bd8064' : '#a96c54', kind: 'hide', blood: 0.1 }),
    wide = (i: number) => 46 - i * 1.9 + (i % 2) * 1.2,
    lumps: Lump[] = [];
  for (let i = 0; i < 10; i++) {
    const x = 9 + i * 9.9,
      w = wide(i);
    // quilted in tubes, and hanging down at both sides
    lumps.push(
      ...cord(
        [
          [x + 1, -27 + (i % 3) * 2, w + 3, 5.4],
          [x, -8, w + 2, 6.6],
          [x, 6, w - 6, 7.4],
          [x - 0.6, 10 - i * 0.5 + Math.sin(i * 2.1) * 1.4, w * 0.4, 7.6],
          [x + 0.4, 10 - i * 0.5 + Math.cos(i * 1.7) * 1.4, -w * 0.4, 7.6],
          [x, 6, -w + 6, 7.4],
          [x, -8, -w - 2, 6.6],
          [x + 1, -26 + (i % 2) * 3, -w - 3, 5.4],
        ],
        skin(i),
      ),
    );
  }
  // whoever it was had a navel, and an old scar
  lumps.push(
    ball([58, 17, 10], [4.6, 5, 3.6], { color: '#5a2a22', kind: 'hide', cut: true }),
    bar([28, 18, 26], [44, 18, 15], 1.4, 1.2, { color: '#e0a890', kind: 'hide', blood: 0 }),
  );
  const shell = front(
      sculpt({
        lumps,
        from: [-4, -36, -60],
        to: [110, 24, 60],
        cell: 4.9,
        melt: 3.4,
        rough: 0.9,
        bumps: (x, y, z) => grit(x, y, z, 0.2) * 0.8,
      }),
      (p, n) => n.y > -0.2 || Math.abs(p.z) > 44,
    ),
    // turned down at the top: the wet side, with a rim of fat
    edge = (r: number, x: number, k: number, kind: Kind, color: string, blood: number) =>
      sculpt({
        lumps: cord(
          (
            [
              [x + 3, -26, 50 * k],
              [x + 1, 4, 49 * k],
              [x, 17, 28 * k],
              [x - 1, 20, 0],
              [x, 17, -28 * k],
              [x + 1, 4, -49 * k],
              [x + 3, -26, -50 * k],
            ] as P3[]
          ).map((q): [number, number, number, number] => [...q, r]),
          { color, kind, blood },
        ),
        from: [x - 14, -38, -62],
        to: [x + 14, 32, 62],
        cell: 4.2,
        melt: 4,
        rough: 1.5,
        bumps: (a, b, c) => grit(a, b, c, 0.22) * 1.4,
      });
  return join([
    shell,
    edge(7.6, 0, 1, 'meat', '#8c1a26', 0.3),
    edge(4.4, -7.6, 0.94, 'meat', '#dcb274', 0.1),
    // stitched by hand, and the zip down the side that shows
    ...Array.from({ length: 9 }, (_, i) =>
      at(
        rod(0.8, 0.8, 8, 'linen', '#2a1614', 0, 5),
        14 + i * 9.9,
        15.6 - i * 0.5,
        22 * Math.sin(i * 1.3),
        0,
        0,
        Math.PI / 2 + 0.3,
      ),
    ),
    ...Array.from({ length: 19 }, (_, i) =>
      at(chip(2.6, 5, 4, 'steel', '#c9a04a', 0.1), 8 + i * 4.9, 4, 47.5 - i * 1.05),
    ),
  ]);
}
