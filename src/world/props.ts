// Solid things that a finisher brings along. A finisher's `set` lists what is where on each frame. Each shape is
// made the first time it is needed, and all of them share two materials.
import {
  BackSide,
  CapsuleGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const slab = (w: number, h: number, d: number, r = 6) => new RoundedBoxGeometry(w, h, d, 3, r);
const ball = (r: number, col: string, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) =>
  dye(new SphereGeometry(r, 18, 12).scale(sx, sy, sz).translate(x, y, z), col);
const pill = (r: number, l: number, col: string) => dye(new CapsuleGeometry(r, l, 6, 14), col);
const tube = (pts: Vector3[], r: number, col: string, n = 40) =>
  dye(new TubeGeometry(new CatmullRomCurve3(pts), n, r, 8), col);
const disc = (r: number, h: number, col: string, r2 = r) => dye(new CylinderGeometry(r2, r, h, 26), col);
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
const BONE = '#f3e2c4',
  RED = '#c4122e',
  DARK = '#5e0a1e';

/** Longhorns, a long time dead. The two are halves of a gallop. */
function steer(stride: number) {
  const g: BufferGeometry[] = [
    // spine and tail
    tube([v(-120, 168, 0), v(-60, 186, 0), v(20, 178, 0), v(84, 204, 0), v(124, 226, 0)], 11, BONE),
    tube([v(-120, 168, 0), v(-160, 176, 0), v(-196, 140 + stride * 24, 0)], 5, BONE),
    // skull, with a jaw and eyes on fire
    dye(at(slab(84, 44, 44, 16), 168, 226, 0, 0, 0, -0.4), BONE),
    dye(at(slab(62, 14, 32, 6), 172, 192, 0, 0, 0, -0.62), '#d9c09a'),
    ...[1, -1].flatMap((s) => [
      ball(10, '#1a0510', 150, 240, s * 20),
      ball(5.5, '#ff7a1f', 152, 240, s * 26),
      dye(
        horn([v(136, 250, s * 16), v(130, 268, s * 80), v(156, 290, s * 128), v(196, 326, s * 142)], 13),
        '#e8d6b0',
      ),
    ]),
    // a ribcage with what is left of its contents
    ball(40, DARK, 0, 140, 0, 1.6, 0.8, 0.8),
    ...Array.from({ length: 7 }, (_, i) =>
      dye(
        at(
          new TorusGeometry(48 - Math.abs(i - 3) * 3, 5.5, 7, 18),
          -66 + i * 23,
          136,
          0,
          0,
          Math.PI / 2,
          0.1,
        ),
        BONE,
      ),
    ),
    ball(24, BONE, -112, 162, 0, 1, 1, 1.3),
  ];
  for (const [x, z, k] of [
    [78, 26, 1],
    [70, -26, 0.5],
    [-104, 24, -1],
    [-112, -24, -0.6],
  ]) {
    const swing = k * stride * 62;
    g.push(
      tube(
        [v(x, 140, z), v(x + swing * 0.5, 78, z), v(x + swing * 0.75 - 14, 40, z), v(x + swing, 8, z)],
        9,
        BONE,
        12,
      ),
      ball(12, '#2a1a20', x + swing, 9, z, 1.2, 0.8, 1),
    );
  }
  return g;
}

const SHAPES = {
  bone: () => [
    pill(6, 44, BONE),
    ...[-1, 1].flatMap((s) => [ball(9, BONE, -6, s * 27), ball(9, BONE, 6, s * 27)]),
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
  steerA: () => steer(1),
  steerB: () => steer(-1),
} satisfies Record<string, () => BufferGeometry[]>;
export type PropId = keyof typeof SHAPES;

export class Props {
  readonly root = new Group();
  private made = new Map<PropId, { shape: BufferGeometry; all: Mesh[] }>();
  private skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
  private ink = new MeshBasicMaterial({ color: '#0b0412', side: BackSide });

  constructor() {
    // the same dark edge as the fighters have
    this.ink.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed += normalize(normal) * 1.9;',
      );
    };
  }

  private one(id: PropId, n: number) {
    let kind = this.made.get(id);
    if (!kind) this.made.set(id, (kind = { shape: merge(SHAPES[id]()), all: [] }));
    if (!kind.all[n]) {
      const m = new Mesh(kind.shape, this.skin);
      m.castShadow = m.receiveShadow = true;
      m.add(new Mesh(kind.shape, this.ink));
      m.frustumCulled = m.children[0].frustumCulled = false;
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
