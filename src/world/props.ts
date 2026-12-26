// Solid things that a finisher brings along. A finisher's `set` lists what is where on each frame. Each shape is
// made the first time it is needed, and all of them share two materials.
import {
  BackSide,
  CapsuleGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  LatheGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import { ball, BONE, disc, pill, slab, tube, v } from './clay.ts';
import { part } from './ahead.ts';
import { CRITTERS } from './critters.ts';
import { NOISE, withNoise } from '../noise.ts';
import { at, dye, horn, merge } from './shapes.ts';

export interface Placed {
  id: PropId;
  /** World units, with y down and the floor at 0, as in the fight rules. z is towards the viewer. */
  x: number;
  y: number;
  z?: number;
  /** One size, or one for each way. */
  s?: number | [number, number, number];
  /** Radians. */
  rx?: number;
  ry?: number;
  rz?: number;
}

/** Grains of rice, packed into a pillow. */
const rice = (w: number, h: number, d: number) => [
  dye(slab(w, h, d, h * 0.45), '#fff6ea'),
  ...Array.from({ length: 46 }, (_, i) => {
    const a = i * 2.4,
      k = (i % 9) / 9;
    return dye(
      at(
        new CapsuleGeometry(2.6, 5, 3, 6),
        Math.cos(a) * w * 0.47,
        (k - 0.5) * h * 0.8,
        Math.sin(a) * d * 0.47,
        i,
        i * 1.7,
        i * 0.6,
      ),
      i % 6 ? '#fffdf6' : '#ffc2c8',
    );
  }),
];
const RED = '#c4122e',
  DARK = '#5e0a1e';

/** Longhorns, a long time dead. The two are halves of a gallop. */
function steer(stride: number) {
  const HIDE = '#5a3626',
    DRY = '#7a1d1d',
    knob = (x: number, y: number, z: number, r: number) => ball(r, BONE, x, y, z, 1.1, 0.9, 1),
    spine = [v(-124, 170, 0), v(-60, 186, 0), v(20, 180, 0), v(80, 200, 0), v(128, 232, 0)],
    along = new CatmullRomCurve3(spine),
    g: BufferGeometry[] = [
      tube(spine, 6.5, BONE),
      tube(
        [v(-120, 168, 0), v(-160, 172, 0), v(-190, 138 + stride * 24, 6), v(-204, 104 + stride * 30, 0)],
        3,
        BONE,
      ),
      ball(9, HIDE, -205, 98 + stride * 30, 0, 0.8, 1.7, 0.8),
      // every knuckle of the back, each with a spur
      ...Array.from({ length: 19 }, (_, i) => {
        const p = along.getPoint(i / 18);
        return dye(
          at(new ConeGeometry(5.5, 24 + 12 * Math.sin((i / 18) * 5), 6), p.x, p.y + 9, 0, 0, 0, 0.35),
          BONE,
        );
      }),
      ...Array.from({ length: 19 }, (_, i) => {
        const p = along.getPoint(i / 18);
        return ball(9.5, BONE, p.x, p.y, 0, 0.62, 1, 1);
      }),
      // skull, long and narrow, with a jaw that hangs and eyes on fire
      dye(at(new CylinderGeometry(9, 21, 84, 14), 182, 214, 0, 0, 0, -2.0).scale(1, 1, 0.82), BONE),
      ball(24, BONE, 144, 236, 0, 1, 0.88, 0.95),
      ball(11, BONE, 218, 198, 0, 1, 0.8, 1.15),
      ...[1, -1].map((s) =>
        tube([v(150, 214, s * 13), v(176, 194, s * 11), v(210, 178, s * 5)], 4, '#d9c09a', 14),
      ),
      ...Array.from({ length: 7 }, (_, i) =>
        dye(at(slab(5, 9, 20, 1.5), 172 + i * 6, 196 - i * 2.4, 0, 0, 0, -0.44), '#e9dcc0'),
      ),
      ...[1, -1].flatMap((s) => [
        ball(10, '#140408', 156, 238, s * 17, 1.15, 0.9, 0.6),
        ball(4.6, '#ff7a1f', 158, 239, s * 20),
        ball(4.5, '#140408', 222, 201, s * 7, 1.3, 0.8, 0.8),
        dye(
          horn([v(138, 250, s * 14), v(130, 262, s * 78), v(156, 284, s * 126), v(200, 326, s * 140)], 12.5),
          '#cbb27e',
        ),
      ]),
      // a ribcage with what is left of its contents
      ball(34, DARK, 0, 142, 0, 1.7, 0.75, 0.75),
      ball(20, DRY, 34, 128, 12, 1.3, 0.8, 0.9),
      tube([v(-40, 120, 18), v(-20, 104, 24), v(2, 112, 26), v(16, 92, 20), v(24, 66, 22)], 6.5, DRY, 26),
      ...Array.from({ length: 11 }, (_, i) => {
        const k = Math.sin(((i + 1.5) / 13) * Math.PI);
        return [1, -1].map((s) =>
          tube(
            [
              v(-74 + i * 15, 182, s * 5),
              v(-80 + i * 15, 170, s * 32 * (0.7 + 0.3 * k)),
              v(-84 + i * 15, 134, s * 44 * (0.65 + 0.35 * k)),
              v(-78 + i * 15, 104 + (1 - k) * 18, s * 30 * k),
              v(-70 + i * 15, 96 + (1 - k) * 24, s * 7),
            ],
            3.4,
            BONE,
            16,
          ),
        );
      }).flat(),
      // hide that has dried on
      ball(40, HIDE, 62, 172, 0, 1.1, 0.6, 0.86),
      ball(34, HIDE, -100, 158, 4, 1, 0.7, 0.9),
      ...Array.from({ length: 9 }, (_, i) =>
        dye(
          at(
            new ConeGeometry(7, 40 + (i % 3) * 16, 5),
            -110 + i * 23,
            118 - (i % 2) * 12,
            (i % 2 ? 1 : -1) * 30,
            Math.PI,
          ),
          HIDE,
        ),
      ),
      ball(22, BONE, -112, 162, 0, 1.3, 0.8, 1.3),
    ];
  for (const [x, z, k] of [
    [78, 24, 1],
    [70, -24, 0.5],
    [-104, 22, -1],
    [-112, -22, -0.6],
  ]) {
    const swing = k * stride * 62,
      hip = [x, 150, z] as const,
      knee = [x + swing * 0.55 + 6, 84, z] as const,
      hock = [x + swing * 0.75 - 12, 38, z] as const,
      hoof = [x + swing, 9, z] as const;
    [
      [hip, knee, 8],
      [knee, hock, 6],
      [hock, hoof, 5],
    ].forEach(([a, b, r]) => {
      const [p, q] = [a, b] as unknown as [number[], number[]];
      g.push(
        tube(
          [v(p[0], p[1], p[2]), v((p[0] + q[0]) / 2 + 2, (p[1] + q[1]) / 2, p[2]), v(q[0], q[1], q[2])],
          r as number,
          BONE,
          8,
        ),
      );
    });
    g.push(
      knob(...hip, 13),
      knob(...knee, 11),
      knob(...hock, 9),
      ball(17, DRY, x + swing * 0.2, 128, z, 0.75, 1.5, 0.7),
    );
    for (const s of [-1, 1]) g.push(ball(8, '#1d1316', hoof[0] + 4, 8, z + s * 5, 1.5, 0.95, 0.7));
  }
  return g;
}

/** Three strands wound round each other, along x. */
const strands = (len: number, turns: number, r: number) =>
  [0, 1, 2].map((s) =>
    tube(
      Array.from({ length: turns * 6 + 1 }, (_, i) => {
        const a = (i / 6 + s / 3) * Math.PI * 2;
        return v((i / (turns * 6) - 0.5) * len, Math.cos(a) * r, Math.sin(a) * r);
      }),
      r * 0.95,
      s ? '#b08a50' : '#8e6a38',
      turns * 9,
    ),
  );
/** Something turned on a lathe, from [along x, radius] pairs. */
const turned = (profile: [number, number][], col: string, n = 22) =>
  dye(
    new LatheGeometry(
      profile.map(([x, r]) => new Vector2(r, x)),
      n,
    ).rotateZ(-Math.PI / 2),
    col,
  );

const SHAPES = {
  // what comes off a sleeper: soft and fat, 30 high
  zed: () =>
    [
      [v(-12, 13, 0), v(12, 13, 0)],
      [v(12, 13, 0), v(-12, -13, 0)],
      [v(-12, -13, 0), v(12, -13, 0)],
    ].map(([a, b]) => {
      const long = a.distanceTo(b),
        m = a.clone().add(b).multiplyScalar(0.5);
      return dye(
        at(
          new CapsuleGeometry(5.2, long, 5, 12),
          m.x,
          m.y,
          0,
          0,
          0,
          Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2,
        ),
        '#cdb2ff',
      );
    }),
  // one length of rope, 60 long, and a loop 40 wide
  rope: () => strands(60, 3, 2.7),
  ropes: () => strands(900, 45, 2.7),
  loop: () => [
    ...[0, 1, 2].map((s) =>
      tube(
        Array.from({ length: 73 }, (_, i) => {
          const a = (i / 72) * Math.PI * 2,
            b = a * 12 + (s / 3) * Math.PI * 2,
            r = 40 + Math.cos(b) * 2.7;
          return v(Math.cos(a) * r, Math.sin(b) * 2.7, Math.sin(a) * r);
        }),
        2.6,
        s ? '#b08a50' : '#8e6a38',
        150,
      ),
    ),
    ...[-4, 2, 8].map((y) => dye(at(new TorusGeometry(6.5, 2.7, 7, 14), 40, y, 0, Math.PI / 2), '#a07a44')),
  ],
  // a branding iron: the shoe is red hot, see HOT
  iron: () => [
    dye(at(new CylinderGeometry(3.6, 3.6, 96, 10), 40, 0, 0, 0, 0, Math.PI / 2), '#3a3338'),
    dye(at(new CylinderGeometry(6, 5, 34, 12), -4, 0, 0, 0, 0, Math.PI / 2), '#6b3d1f'),
  ],
  shoe: () => [
    tube(
      [v(0, 17, -15), v(0, 3, -24), v(0, -16, -20), v(0, -25, 0), v(0, -16, 20), v(0, 3, 24), v(0, 17, 15)],
      5.4,
      '#ff6a2a',
      40,
    ),
  ],
  // the ballpark: 172 long, from the knob to the end of the barrel
  bat: () => [
    turned(
      [
        [-12, 0],
        [-12, 10],
        [-7, 11],
        [-3, 6.5],
      ],
      '#8a5a30',
    ),
    turned(
      [
        [-3, 6.5],
        [4, 5.8],
        [48, 6.2],
      ],
      '#241a18',
    ),
    turned(
      [
        [48, 6],
        [74, 8],
        [100, 12],
        [126, 15.5],
        [146, 16.5],
        [156, 14.5],
        [160, 9],
        [160, 0],
      ],
      '#b9824a',
    ),
    ...[52, 90, 138].map((x, i) =>
      dye(at(new TorusGeometry([6.4, 10.4, 16.4][i], 0.7, 6, 22), x, 0, 0, 0, Math.PI / 2), '#5a3418'),
    ),
    ...Array.from({ length: 9 }, (_, i) =>
      dye(at(new TorusGeometry(6.3, 0.9, 5, 16), 1 + i * 5.2, 0, 0, 0.12, Math.PI / 2), '#3a2c28'),
    ),
  ],
  ball: () => [
    ball(15, '#efe8da'),
    ...[1, -1].map((s) =>
      tube(
        Array.from({ length: 25 }, (_, i) => {
          const a = (i / 24 - 0.5) * 4.2;
          return v(s * (7.6 + Math.cos(a) * 3.4), Math.sin(a) * 11.6, Math.cos(a) * 11).setLength(15.1);
        }),
        0.95,
        '#b3202c',
        60,
      ),
    ),
  ],
  // party games. Along x from the hand
  stick: () => [
    turned(
      [
        [-26, 0],
        [-26, 7],
        [178, 7.5],
        [178, 0],
      ],
      '#d8a93c',
    ),
    ...Array.from({ length: 10 }, (_, i) =>
      dye(
        at(new CylinderGeometry(9.6, 7.8, 17, 14, 1), -16 + i * 20, 0, 0, 0, 0, Math.PI / 2),
        ['#d23a86', '#2fa8b8', '#e8c23a', '#5fae45'][i % 4],
      ),
    ),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = i * 2.4;
      return tube(
        [
          v(176, 0, 0),
          v(192, Math.cos(a) * 12, Math.sin(a) * 12),
          v(200 + (i % 3) * 8, Math.cos(a) * 26 - 8, Math.sin(a) * 24),
          v(196 + (i % 4) * 9, Math.cos(a) * 30 - 26, Math.sin(a) * 30),
        ],
        2.2,
        ['#d23a86', '#2fa8b8', '#5fae45'][i % 3],
        12,
      );
    }),
  ],
  // a jester's hand, open, along x from inside the sleeve
  glove: () => [
    tube([v(-14, -1, 0), v(-6, 0, 0), v(2, 0, 0)], 12, '#2c6a4a', 8),
    ...Array.from({ length: 11 }, (_, i) => {
      const a = (i / 11) * Math.PI * 2;
      return ball(7, i % 2 ? '#e8c23a' : '#5a2a86', 2, Math.cos(a) * 14, Math.sin(a) * 14, 0.9, 1, 1);
    }),
    ball(18, '#ece4da', 24, 0, 0, 1.1, 1, 0.55),
    ...[
      [0.62, 38],
      [0.22, 45],
      [-0.16, 43],
      [-0.54, 34],
    ].flatMap(([a, len]) => {
      const [x, y] = [30 + Math.cos(a) * 12, Math.sin(a) * 24],
        way = (k: number) => v(x + Math.cos(a) * len * k, y + Math.sin(a) * len * k, 3 * Math.sin(k * 3));
      return [
        tube([way(0), way(0.5), way(0.9)], 5.8, '#ece4da', 10),
        ball(6.2, '#ece4da', ...way(0.9).toArray()),
      ];
    }),
    tube([v(14, 12, 3), v(20, 28, 7), v(32, 40, 8)], 6.2, '#ece4da', 10),
    ball(6.6, '#ece4da', 32, 40, 8),
  ],
  // an old alarm clock, 100 across, with a face that looks along z
  clock: () => [
    dye(at(new CylinderGeometry(50, 50, 40, 36), 0, 0, 0, Math.PI / 2), '#9a1f2a'),
    dye(at(new TorusGeometry(48, 5, 10, 40), 0, 0, 20), '#c9b98a'),
    dye(at(new CylinderGeometry(45, 45, 2, 36), 0, 0, 20.5, Math.PI / 2), '#f0e8d2'),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return dye(
        at(slab(i % 3 ? 3 : 5, i % 3 ? 8 : 12, 2, 0.8).translate(0, 36, 0), 0, 0, 22, 0, 0, a),
        '#1c1418',
      );
    }),
    dye(at(slab(5, 26, 2, 1).translate(0, 11, 0), 0, 0, 23, 0, 0, -0.9), '#1c1418'),
    dye(at(slab(3.4, 36, 2, 1).translate(0, 16, 0), 0, 0, 24, 0, 0, 0.5), '#1c1418'),
    ball(4, '#c9b98a', 0, 0, 24),
    ...[-1, 1].flatMap((s) => [
      dye(
        at(new SphereGeometry(23, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), s * 27, 54, 0, 0, 0, -s * 0.5),
        '#c9a24a',
      ),
      ball(4, '#7a6230', s * 38.5, 75, 0),
      dye(at(new CylinderGeometry(3, 3, 16, 8), s * 25, 49, 0, 0, 0, -s * 0.5), '#6e5a30'),
      dye(at(new CylinderGeometry(6, 4, 24, 10), s * 32, -50, 0, 0, 0, s * 0.45), '#c9a24a'),
    ]),
    dye(at(new CylinderGeometry(2, 2, 26, 8), 0, 60, 0), '#6e5a30'),
    ball(7, '#c9b98a', 0, 74, 0),
  ],
  bone: () => [
    pill(6, 44, BONE),
    ...[-1, 1].flatMap((s) => [ball(9, BONE, -6, s * 27), ball(9, BONE, 6, s * 27)]),
  ],
  /** A piece of a stone floor that has been broken up, and what burns underneath: a hole with cracks running from it. */
  flag: () => [
    ...[
      [0, 0, 1],
      [26, 7, 0.62],
      [-20, 13, 0.5],
    ].map(([x, z, s], i) => {
      const g = new CylinderGeometry(34 * s, 37 * s, 15, 5 + i, 1);
      g.rotateY(i * 1.3 + 0.4);
      return dye(
        g
          .toNonIndexed()
          .scale(1.25, 1, 0.9)
          .translate(x, i * 3, z),
        ['#4b4552', '#3d3844', '#565060'][i],
      );
    }),
  ],
  crack: () => {
    const s = new Shape(),
      n = 44;
    for (let i = 0; i < n; i++) {
      const long = i % 4 === 0 ? 74 + 46 * Math.abs(Math.sin(i * 2.7)) : 17 + 9 * Math.abs(Math.sin(i * 5.1)),
        a = ((i + 0.35 * Math.sin(i * 9.1)) / n) * Math.PI * 2;
      if (i) s.lineTo(Math.cos(a) * long, Math.sin(a) * long);
      else s.moveTo(long, 0);
    }
    return [dye(new ShapeGeometry(s).rotateX(-Math.PI / 2).scale(1, 1, 0.6), '#ff5a14')];
  },
  /** The ends are what gets pulled. Then what each of the two is left with, from the hand up. */
  wishbone: () => [
    ...[1, -1].flatMap((s) => [
      tube([v(s * 31, -34, 0), v(s * 27, -8, 2), v(s * 13, 18, 1), v(0, 30, 0)], 4.2, BONE),
      ball(6.4, BONE, s * 31, -35, 0),
    ]),
    ball(8, BONE, 0, 33, 0, 0.8, 1.3, 0.6),
  ],
  wishLong: () => [
    tube([v(0, 0, 0), v(4, 26, 2), v(18, 52, 1), v(31, 64, 0)], 4.2, BONE),
    ball(6.4, BONE, 0, -1, 0),
    ball(8, BONE, 31, 67, 0, 0.8, 1.3, 0.6),
    ball(3.4, '#8a1020', 36, 62, 0),
  ],
  wishShort: () => [
    tube([v(0, 0, 0), v(-4, 26, 2), v(-14, 46, 1)], 4.2, BONE),
    ball(6.4, BONE, 0, -1, 0),
    ball(3.6, '#8a1020', -14, 46, 1),
  ],
  skull: () => [
    ball(26, BONE, 0, 8, 0, 1, 1, 0.95),
    dye(at(slab(30, 20, 26, 7), 5, -16, 0), BONE),
    ...[1, -1].map((s) => ball(8.5, '#1a0510', 14, 5, s * 11)),
    ...[-2, -1, 0, 1, 2].map((i) => dye(at(slab(3, 8, 4, 1), 21, -22, i * 5), '#fffdf0')),
  ],
  // sushi
  board: () => [
    dye(at(slab(620, 22, 250, 6), 0, 45, 0), '#c98f52'),
    ...[-80, 0, 80].map((z) => dye(at(slab(612, 2, 3, 1), 0, 57, z), '#8a5426')),
    ...[-210, 210].map((x) => dye(at(slab(34, 36, 236, 5), x, 18, 0), '#a06a36')),
  ],
  nigiri: () => [
    ...rice(74, 30, 42).map((g) => g.translate(0, 17, 0)),
    dye(at(new CapsuleGeometry(24, 52, 8, 16), 0, 38, 0, 0, 0, Math.PI / 2).scale(1, 0.62, 1), '#d3203c'),
    ...[-26, -9, 8, 25].map((x) =>
      dye(at(new TorusGeometry(22, 1.8, 5, 14, Math.PI), x, 25, 0, 0, Math.PI / 2 + 0.3), '#ffb6b4'),
    ),
    dye(at(slab(15, 42, 50, 5), 0, 24, 0), '#123026'),
  ],
  maki: () => [
    disc(31, 40, '#123026').translate(0, 20, 0),
    disc(27, 42, '#fff6ea').translate(0, 20, 0),
    disc(14, 43, RED).translate(0, 20, 0),
    disc(7, 44, '#ffb0b0').translate(3, 20, 2),
  ],
  // an eye on a bed of rice, wrapped in seaweed
  gunkan: () => [
    disc(33, 38, '#123026').translate(0, 19, 0),
    disc(29, 40, '#fff6ea').translate(0, 19, 0),
    ball(21, '#fffaf2', 0, 48),
    ball(10.5, '#36a0ff', 0, 60, 8, 1, 0.8, 1),
    ball(5.6, '#0a0410', 0, 66, 11, 1, 0.7, 1),
    tube([v(-12, 42, -10), v(-26, 40, -14), v(-32, 26, -20)], 3, RED, 8),
  ],
  wasabi: () => [ball(20, '#8ccf3a', 0, 12, 0, 1.2, 0.8, 1), ball(12, '#a6e04a', 4, 25, 0)],
  sticks: () =>
    [-6, 6].map((z) =>
      dye(at(new CylinderGeometry(3.4, 2, 190, 8), 0, 0, z, 0, 0, Math.PI / 2 + z * 0.004), '#d8002b'),
    ),
  // the ballpark
  bun: () => [
    dye(at(new CapsuleGeometry(62, 330, 10, 22), 0, 0, 0, 0, 0, Math.PI / 2).scale(1, 0.95, 0.72), '#e2a052'),
    dye(at(new CapsuleGeometry(56, 326, 8, 18), 0, 2, 9, 0, 0, Math.PI / 2).scale(1, 0.92, 0.72), '#ffe9bd'),
    ...Array.from({ length: 22 }, (_, i) =>
      ball(
        3.4,
        '#fff3cf',
        -190 + i * 18,
        30 + Math.sin(i * 2.7) * 18,
        -40 + Math.cos(i * 1.9) * 10,
        1.6,
        1,
        1,
      ),
    ),
  ],
  frank: () => [
    dye(at(new CapsuleGeometry(42, 330, 10, 20), 0, 0, 0, 0, 0, Math.PI / 2), '#b03a26'),
    ...[-120, -60, 0, 60, 120].map((x) =>
      dye(at(new TorusGeometry(40, 4, 6, 20, 2.4), x, 0, 0, 0, Math.PI / 2 + 0.35, 0), '#6e1a14'),
    ),
  ],
  // the same, with a bite out of the end
  stump: () => [
    dye(at(new CylinderGeometry(42, 42, 250, 20), -60, 0, 0, 0, 0, Math.PI / 2), '#b03a26'),
    ball(42, '#b03a26', -185),
    ball(41, RED, 62, 0, 0, 0.45),
    ...Array.from({ length: 9 }, (_, i) =>
      ball(13, i % 2 ? '#ff6a78' : DARK, 72 + (i % 3) * 6, Math.cos(i * 2.2) * 24, Math.sin(i * 2.2) * 24),
    ),
    dye(at(new CylinderGeometry(8, 8, 60, 10), 90, 4, 0, 0, 0, Math.PI / 2), BONE),
    ball(12, BONE, 120, 10),
    ball(12, BONE, 120, -4),
  ],
  mustard: () => [
    tube(
      Array.from({ length: 23 }, (_, i) => v(-176 + i * 16, 0, i % 2 ? 17 : -17)),
      8,
      '#ffd21f',
      150,
    ),
  ],
  // bedtime
  bed: () => [
    dye(at(slab(470, 44, 250, 10), 0, 60, 0), '#7a4526'),
    dye(at(slab(456, 56, 238, 24), 0, 104, 0), '#f4eee6'),
    dye(at(slab(330, 40, 252, 18), 62, 122, 0), '#6a4ad8'),
    ...[-60, 20, 100, 180].map((x) => dye(at(slab(18, 42, 254, 8), x, 122, 0), '#9a7aff')),
    dye(at(slab(92, 34, 176, 16), -174, 140, 0, 0, 0, 0.12), '#ffffff'),
    dye(at(slab(26, 210, 262, 12), -240, 130, 0), '#5e3018'),
    dye(at(slab(24, 130, 262, 12), 240, 92, 0), '#5e3018'),
    ...[-1, 1].flatMap((x) =>
      [-1, 1].flatMap((z) => [
        dye(at(new CylinderGeometry(13, 9, 60, 12), x * 226, 28, z * 112), '#5e3018'),
        ball(18, '#d9a050', x * 240, x < 0 ? 244 : 164, z * 122),
      ]),
    ),
  ],
  // half a zip, 100 long, and the tab that closes it
  zip: () => [
    dye(slab(100, 5, 3, 1).translate(50, 0, 0), '#3a1216'),
    ...Array.from({ length: 13 }, (_, i) => dye(at(slab(4.4, 9, 6, 1.2), 4 + i * 7.6, 3, 0), '#c49a3c')),
  ],
  tab: () => [
    dye(at(slab(17, 15, 9, 3), 0, 0, 0), '#d2a843'),
    dye(at(new TorusGeometry(7, 2, 8, 18), 13, 0, 5, 0.5), '#e0bb5c'),
    dye(at(slab(24, 10, 3, 2), 28, 0, 9, 0, -0.3), '#d2a843'),
  ],
  // someone, as a cover: skin outside, meat inside, 100 long from the turned-down edge to the feet
  bag: () => [
    ...Array.from({ length: 8 }, (_, i) => {
      const w = 92 - i * 4.5 + (i % 2) * 3,
        x = 11 + i * 12.4;
      // quilted, and hanging down at both sides
      return [
        dye(at(slab(14.5, 17, w, 7.5), x, 9 - i * 0.7 + Math.sin(i * 2.1), 0), i % 2 ? '#a3604e' : '#8f4c3e'),
        ...[1, -1].map((s) =>
          dye(at(slab(14, 40, 12, 5.6), x, -8, s * w * 0.48, s * -0.22), i % 2 ? '#96543f' : '#844335'),
        ),
      ];
    }).flat(),
    // turned down at the top, with the lining showing
    tube(
      [v(2, -26, 50), v(0, 4, 49), v(-1, 17, 28), v(-2, 20, 0), v(-1, 17, -28), v(0, 4, -49), v(2, -26, -50)],
      7.5,
      '#7a1220',
      60,
    ),
    tube(
      [v(-5, -22, 47), v(-7, 4, 45), v(-8, 14, 25), v(-9, 17, 0), v(-8, 14, -25), v(-7, 4, -45)],
      5,
      '#c9a06a',
      60,
    ),
    // and the zip, down the side you can see
    ...Array.from({ length: 13 }, (_, i) =>
      dye(at(slab(3.4, 5, 5, 1), 8 + i * 7.2, 9, 47 - i * 2.4), '#c49a3c'),
    ),
  ],
  // what is inside a piñata
  candy: () => [
    ball(13, '#ff3fa0', 0, 0, 0, 1.25, 1, 1),
    dye(at(new TorusGeometry(13, 2.6, 6, 18), 0, 0, 0, 0, Math.PI / 2), '#ffffff'),
    ...[-1, 1].map((s) =>
      dye(
        at(new CylinderGeometry(s > 0 ? 11 : 1, s > 0 ? 1 : 11, 15, 8), s * 23, 0, 0, 0, 0, Math.PI / 2),
        '#ffd23a',
      ),
    ),
  ],
  // a playing card. The other side says who wins
  card: () => [
    dye(slab(30, 44, 1.6, 0.8), '#f6efdf'),
    dye(at(slab(25, 39, 0.8, 0.4), 0, 0, -0.9), '#157a5c'),
    ...[-1, 0, 1].map((i) => dye(at(slab(9, 9, 0.8, 0.4), 0, i * 12, -1.5, 0, 0, Math.PI / 4), '#d9a93f')),
    dye(at(slab(13, 13, 0.8, 0.4), 0, 0, 1, 0, 0, Math.PI / 4), '#c4122e'),
    ...[-1, 1].map((s) => dye(at(slab(5, 5, 0.8, 0.4), s * 9.5, s * 16, 1, 0, 0, Math.PI / 4), '#c4122e')),
  ],
  // a two-foot handsaw, held at the origin, with its teeth down
  saw: () => [
    dye(at(slab(214, 30, 2.4, 1), 126, 0, 0, 0, 0, 0.035), '#b9c2cc'),
    dye(at(slab(190, 20, 2.8, 1), 116, -10, 0), '#a4aebb'),
    ...Array.from({ length: 24 }, (_, i) =>
      dye(
        at(new ConeGeometry(5.4, 13, 4), 26 + i * 8.6, -25, 0, 0, 0, Math.PI),
        i % 5 ? '#d5dce4' : '#7a1220',
      ),
    ),
    tube(
      [v(20, 14, 0), v(4, 20, 0), v(-12, 10, 0), v(-14, -12, 0), v(0, -24, 0), v(20, -18, 0)],
      7,
      '#5e3018',
      40,
    ),
    dye(at(slab(22, 34, 9, 3), 20, -2, 0), '#6e3a1e'),
    ...[-9, 7].map((y) => ball(3.4, '#d9a93f', 21, y, 4.6)),
  ],
  // what the butcher sells it on: white foam with a pad to soak up the rest
  tray: () => [
    dye(slab(330, 9, 176, 4), '#f1ece2'),
    dye(at(slab(296, 4, 142, 2), 0, 6, 0), '#b9505f'),
    ...[-1, 1].flatMap((q) => [
      dye(at(slab(344, 30, 9, 4), 0, 13, q * 91, q * 0.35), '#fbf8f0'),
      dye(at(slab(9, 30, 190, 4), q * 168, 13, 0, 0, 0, -q * 0.35), '#fbf8f0'),
    ]),
  ],
  parsley: () => [
    ...[-0.5, 0, 0.5].map((a) =>
      tube([v(0, 0, 0), v(a * 14, 16, 0), v(a * 44, 34, a * 8)], 2.4, '#3f8f3a', 10),
    ),
    ...Array.from({ length: 21 }, (_, i) => {
      const a = i * 2.4,
        r = 5 + (i % 7) * 1.7;
      return ball(
        5.5 + (i % 3) * 1.6,
        i % 4 ? '#3fae46' : '#7fd65c',
        Math.cos(a) * r + ((i % 3) - 1) * 21,
        38 + Math.sin(a) * r * 0.7,
        Math.sin(i) * 9,
      );
    }),
  ],
  // the pig from the sign, on a price tag
  tag: () => [
    dye(slab(112, 74, 3, 1.4), '#ffe23a'),
    dye(at(slab(112, 15, 3.4, 1.4), 0, -30, 0.4), '#e0142e'),
    ball(23, '#ff5cab', -26, 6, 2, 1.1, 1, 0.14),
    ...[-1, 1].flatMap((q) => [
      dye(at(new ConeGeometry(8, 15, 4), -26 + q * 17, 26, 2, 0, 0, -q * 0.5), '#ff5cab'),
      ball(3, '#1a0410', -26 + q * 9, 12, 5.4, 1, 1, 0.4),
      ball(2.4, '#7a0f45', -26 + q * 4, 1, 8, 1, 1.3, 0.4),
    ]),
    ball(10, '#ffa6d2', -26, 1, 5, 1.2, 0.8, 0.25),
    // a barcode
    ...[0, 6, 10, 18, 22, 29, 36, 40].map((x, i) =>
      dye(at(slab(i % 3 ? 2.4 : 4.4, 34, 1.6, 0.5), 9 + x, 8, 1.6), '#1a0410'),
    ),
  ],
  steerA: () => steer(1),
  steerB: () => steer(-1),
  ...CRITTERS,
  pig: () => [part('pig')],
  pigLeg: () => [part('pigLeg')],
  pigWing: () => [part('pigWing')],
} satisfies Record<string, () => BufferGeometry[]>;
export type PropId = keyof typeof SHAPES;

const METAL = new Set<PropId>(['clock', 'zip', 'tab', 'saw']);

/** Nothing anyone brings to a killing is new: colours fade in patches, dirt settles in, and old blood stays. */
function worn(m: MeshStandardMaterial) {
  m.onBeforeCompile = (s) => {
    withNoise(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOwn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOwn; float age;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        age = noise(vOwn * .045) * .6 + noise(vOwn * .19 + 4.) * .4;
        float grit = noise(vOwn * vec3(.5, 1.7, 1.7));
        diffuseColor.rgb *= .62 + .42 * age + .2 * grit;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .008, .008), smoothstep(.62, .7, noise(vOwn * .06 + 11.) * .75 + grit * .25) * .8);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (.5 - age) * .5, .16, .95);',
      );
  };
}

export class Props {
  readonly root = new Group();
  private made = new Map<PropId, { shape: BufferGeometry; all: Mesh[] }>();
  private skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  private steel = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.55 });
  private hot = new MeshStandardMaterial({ color: '#30100a', emissive: '#ff3c0c', emissiveIntensity: 1.15 });
  private soft = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    emissive: '#6a45c8',
    emissiveIntensity: 0.55,
  });
  private ink = new MeshBasicMaterial({ color: '#0b0412', side: BackSide });

  constructor() {
    for (const m of [this.skin, this.steel]) worn(m);
    // the same dark edge as the fighters have
    this.ink.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed += normalize(normal) * 1.1;',
      );
    };
  }

  private one(id: PropId, n: number) {
    let kind = this.made.get(id);
    if (!kind) this.made.set(id, (kind = { shape: merge(SHAPES[id]()), all: [] }));
    if (!kind.all[n]) {
      const m = new Mesh(
        kind.shape,
        METAL.has(id)
          ? this.steel
          : id === 'zed'
            ? this.soft
            : id === 'shoe' || id === 'crack'
              ? this.hot
              : this.skin,
      );
      m.castShadow = m.receiveShadow = true;
      // what is made of sleep has no edges
      if (id !== 'zed') m.add(new Mesh(kind.shape, this.ink));
      for (const q of [m, ...m.children]) q.frustumCulled = false;
      this.root.add((kind.all[n] = m));
    }
    return kind.all[n];
  }

  /** Show exactly these. */
  set(placed: Placed[]) {
    this.root.visible = placed.length > 0;
    for (const { all } of this.made.values()) for (const m of all) m.visible = false;
    const used: Partial<Record<PropId, number>> = {};
    for (const p of placed) {
      const n = used[p.id] ?? 0,
        m = this.one(p.id, n);
      used[p.id] = n + 1;
      m.visible = true;
      m.position.set(p.x, -p.y, p.z ?? 0);
      m.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
      if (Array.isArray(p.s)) m.scale.set(...p.s);
      else m.scale.setScalar(p.s ?? 1);
    }
  }
}
