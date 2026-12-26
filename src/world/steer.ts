// Longhorns, a long time dead, and what still hangs on them. Dusty's herd is made of these.
import {
  CatmullRomCurve3,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { both, grit, join, rod, tusk, turned } from './relics.ts';
import { ball, bar, cord, sculpt, type Look, type Lump, type P3 } from './sculpt.ts';
import { at } from './shapes.ts';
import { of, type Kind } from './stuff.ts';

const DRY = '#d8c39a',
  bone: Look = { color: DRY, kind: 'bone', blood: 0.16 },
  hole: Look = { color: '#1c0c0a', kind: 'bone', cut: true },
  pelt: Look = { color: '#5b3423', kind: 'hide', blood: 0.2 },
  flesh: Look = { color: '#8a1f24', kind: 'meat', blood: 0.35 },
  UP = new Vector3(0, 1, 0);

const pipe = (p: P3[], r: number, steps: number, kind: Kind, color: string, blood = 0, n = 6) =>
  of(
    new TubeGeometry(new CatmullRomCurve3(p.map((q) => new Vector3(...q))), steps, r, n),
    kind,
    color,
    blood,
  );
/** A long bone from a to b: knuckles at both ends, and thin in the middle. */
function shank(a: P3, b: P3, r: number) {
  const way = new Vector3(...b).sub(new Vector3(...a)),
    long = way.length();
  return turned(
    [
      [0, -r * 0.7],
      [r * 1.05, -r * 0.45],
      [r * 1.4, r * 0.2],
      [r * 1.15, r * 0.95],
      [r * 0.7, long * 0.25],
      [r * 0.62, long * 0.55],
      [r * 0.8, long * 0.8],
      [r * 1.3, long - r * 0.5],
      [r * 1.2, long + r * 0.3],
      [0, long + r * 0.6],
    ],
    'bone',
    DRY,
    0.2,
    9,
  )
    .applyQuaternion(new Quaternion().setFromUnitVectors(UP, way.normalize()))
    .translate(...a);
}

/** Long and narrow, with a jaw that hangs. It looks along +x. */
const skull = () =>
  sculpt({
    lumps: [
      ball([146, 236, 0], [21, 19, 20], bone),
      bar([136, 249, -17], [136, 249, 17], 9, 9, bone),
      bar([152, 233, 0], [208, 203, 0], 16.5, 9.5, bone),
      ball([215, 198, 0], [12, 7.5, 11], bone),
      ...both((s) => [
        // the ridge over each eye, and the cheekbone below it
        ...cord(
          [
            [150, 246, s * 14, 5],
            [163, 243, s * 20, 4.6],
            [174, 230, s * 17, 3.6],
          ],
          bone,
        ),
        ...cord(
          [
            [146, 222, s * 18, 4],
            [164, 217, s * 19, 4.6],
            [186, 209, s * 12, 3.4],
          ],
          bone,
        ),
        ball([159, 231, s * 21], [9.5, 8.5, 9], hole),
        ball([138, 226, s * 23], [9, 9, 7], hole),
        ball([214, 204, s * 4.6], [11, 5, 3.4], hole),
        ...cord(
          [
            [146, 216, s * 16, 5.4],
            [152, 196, s * 14, 5.6],
            [184, 184, s * 9, 4],
            [213, 173, s * 4, 3.6],
          ],
          bone,
        ),
      ]),
      // a gristly shred between the jaws
      ...cord(
        [
          [150, 214, 15, 3.2],
          [158, 201, 16, 2],
          [165, 190, 13, 1.4],
        ],
        flesh,
      ),
    ],
    from: [118, 166, -34],
    to: [232, 262, 34],
    cell: 5.4,
    melt: 5,
    rough: 0.8,
    bumps: (x, y, z) => grit(x, y, z, 0.25) * 0.8,
  });

/** What is left inside the ribs, and the hide that has dried on over them. */
const rest = () => {
  const lumps: Lump[] = [
    ball([-20, 146, 0], [42, 24, 25], { ...flesh, color: '#6a141c' }),
    ball([38, 138, 8], [26, 21, 20], flesh),
    ball([-62, 140, -4], [24, 20, 22], { ...flesh, color: '#77222a' }),
    // a length of gut has slipped out
    ...cord(
      [
        [-44, 126, 14, 8],
        [-26, 112, 24, 7.6],
        [-4, 116, 22, 7.4],
        [10, 98, 24, 7],
        [6, 78, 26, 6.6],
        [20, 64, 22, 5],
      ],
      { ...flesh, color: '#b3585a' },
    ),
    // over the shoulders and the rump
    ball([64, 180, 0], [40, 21, 33], pelt),
    ball([-104, 170, 0], [33, 23, 33], pelt),
    ball([70, 160, 0], [30, 24, 24], { ...flesh, cut: true }),
    ball([-102, 146, 0], [26, 26, 24], { ...flesh, cut: true }),
  ];
  for (let i = 0; i < 9; i++) {
    const x = -110 + i * 24,
      s = i % 2 ? 1 : -1,
      low = 104 - ((i * 7) % 5) * 7;
    lumps.push(
      bar([x, 172, s * 27], [x + 5, 138, s * 42], 8, 6, pelt),
      bar([x + 5, 138, s * 42], [x + 2, low, s * 36], 6, 1.6, pelt),
    );
  }
  return sculpt({
    lumps,
    from: [-144, 54, -54],
    to: [110, 206, 54],
    cell: 10,
    melt: 5,
    rough: 2.2,
    bumps: (x, y, z) => grit(x, y, z, 0.13) * 2,
  });
};

/** The two are halves of a gallop: `stride` is 1 or -1. */
export function steer(stride: number) {
  const along = new CatmullRomCurve3(
      [
        [-124, 170],
        [-60, 186],
        [20, 180],
        [80, 200],
        [128, 232],
      ].map(([x, y]) => new Vector3(x, y, 0)),
    ),
    g: BufferGeometry[] = [
      skull(),
      rest(),
      pipe(
        [
          [-120, 168, 0],
          [-160, 172, 0],
          [-190, 138 + stride * 24, 6],
          [-204, 104 + stride * 30, 0],
        ],
        3.2,
        14,
        'bone',
        DRY,
        0.2,
      ),
      // a few hairs left on the end of the tail
      ...[0, 1, 2, 3, 4].map((i) =>
        at(
          rod(3.4, 0.4, 34 + i * 4, 'hide', pelt.color, 0, 5),
          -205 + Math.cos(i * 2.5) * 4,
          92 + stride * 30,
          Math.sin(i * 2.5) * 4,
          Math.sin(i * 2.5) * -0.16,
          0,
          Math.cos(i * 2.5) * 0.16,
        ),
      ),
      ...both((s) => [
        tusk(
          [
            [138, 250, s * 14],
            [130, 262, s * 78],
            [156, 284, s * 126],
            [200, 326, s * 140],
          ].map((q) => new Vector3(...q)),
          13,
          22,
          '#b9a06c',
          0.25,
        ),
        // what still burns in there
        of(new SphereGeometry(4.8, 10, 8), 'paint', '#ff7a1f').translate(159, 231, s * 15.5),
        ...[0, 1, 2, 3, 4, 5].flatMap((i) => [
          at(rod(3, 2.4, 6.5, 'bone', '#e6d8b4', 0.2, 5), 172 + i * 6.4, 203 - i * 3, s * (10.5 - i * 0.7)),
          at(rod(2, 2.8, 6, 'bone', '#e6d8b4', 0.2, 5), 168 + i * 6.6, 193 - i * 2.7, s * (11 - i * 1.1)),
        ]),
      ]),
    ];
  // every knuckle of the back, with a spur on top and one to each side
  for (let i = 0; i < 20; i++) {
    const p = along.getPoint(i / 19),
      tall = 26 + 14 * Math.sin((i / 19) * 5);
    g.push(
      at(rod(8.6, 9.6, 10.5, 'bone', DRY, 0.22, 9), p.x, p.y, 0, 0, 0, Math.PI / 2 + 0.2),
      at(
        rod(0.5, 5, tall, 'bone', DRY, 0.1, 5).scale(1.1, 1, 0.5),
        p.x - tall * 0.16,
        p.y + tall * 0.5,
        0,
        0,
        0,
        0.35,
      ),
      at(rod(2, 2, 34, 'bone', DRY, 0.15, 5).scale(1.5, 1, 0.8), p.x, p.y + 3, 0, Math.PI / 2),
    );
  }
  for (let i = 0; i < 11; i++) {
    const k = Math.sin(((i + 1.5) / 13) * Math.PI),
      x = -74 + i * 15,
      // one is broken off on each side
      gone = (s: number) => i === (s > 0 ? 8 : 3);
    g.push(
      ...both((s) =>
        pipe(
          (
            [
              [x, 182, s * 5],
              [x - 6, 170, s * 32 * (0.7 + 0.3 * k)],
              [x - 10, 134, s * 44 * (0.65 + 0.35 * k)],
              [x - 4, 104 + (1 - k) * 18, s * 30 * k],
              [x + 4, 96 + (1 - k) * 24, s * 7],
            ] as P3[]
          ).slice(0, gone(s) ? 3 : 5),
          3.8,
          gone(s) ? 6 : 10,
          'bone',
          DRY,
          0.24,
        ),
      ),
    );
  }
  // the breastbone
  g.push(
    pipe(
      [
        [-68, 122, 0],
        [-30, 100, 0],
        [30, 98, 0],
        [84, 116, 0],
      ],
      5.4,
      10,
      'bone',
      DRY,
      0.3,
    ),
  );
  for (const [x, z, k] of [
    [78, 24, 1],
    [70, -24, 0.5],
    [-104, 22, -1],
    [-112, -22, -0.6],
  ]) {
    const swing = k * stride * 62,
      hip: P3 = [x, 150, z],
      knee: P3 = [x + swing * 0.55 + 6, 84, z],
      hock: P3 = [x + swing * 0.75 - 12, 38, z],
      hoof: P3 = [x + swing, 13, z];
    g.push(
      shank(hip, knee, 8.4),
      shank(knee, hock, 6.6),
      shank(hock, hoof, 5.6),
      // shoulder blade, or hip
      at(
        of(new SphereGeometry(1, 10, 8).scale(17, 31, 6), 'bone', DRY, 0.2),
        x - 5,
        164,
        z * 1.1,
        0,
        0,
        0.35,
      ),
      // and a muscle that still pulls
      pipe(
        [
          [x - 4, 160, z * 1.2],
          [x + swing * 0.2 - 8, 126, z * 1.25],
          [knee[0] - 3, 92, z * 1.08],
        ],
        6.5,
        8,
        'meat',
        flesh.color,
        0.35,
        7,
      ),
      ...both((s) =>
        at(
          rod(4.6, 7.4, 15, 'hide', '#2a1c1a', 0.3, 8).scale(1.35, 1, 0.85),
          hoof[0] + 4,
          7.5,
          z + s * 5.6,
          0,
          0,
          0.12,
        ),
      ),
    );
  }
  return join(g);
}
