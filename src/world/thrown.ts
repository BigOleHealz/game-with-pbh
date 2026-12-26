// What the fighters throw: solid, worn things about as big as they are in the hand, or a little more so that they can
// be seen coming. They fly towards +x. What they do is in ../fighters.
import {
  CatmullRomCurve3,
  CylinderGeometry,
  IcosahedronGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Euler,
} from 'three';
import { rand as r, v3 } from './materials.ts';
import { grit, join, plate, slab } from './relics.ts';
import { ball, bar, cord, sculpt, type Look } from './sculpt.ts';
import { at } from './shapes.ts';
import { of, type Kind } from './stuff.ts';

export type ThrownId = 'horseshoe' | 'baseball' | 'slipper' | 'card' | 'hairball';
/** What it leaves in the air: `burns` is fire that trails off it, `light` a thin glow, and `spit` falls off it. */
type Wake = 'burns' | 'light' | 'spit';
export interface Thrown {
  shape(): BufferGeometry;
  /** How it is turned after `t` frames in the air. */
  spin(t: number, e: Euler): void;
  wake: Wake;
  /** How long and wide its wake is. */
  tail: [long: number, wide: number];
  /** Red-hot, in the colour of whoever threw it. */
  hot?: true;
  /** How far apart several of them fly: along, up and towards the viewer. */
  flock?: [number, number, number][];
  /** How far its middle is from the floor when it lies there. */
  lies: number;
}

const string = (
  points: Vector3[],
  thick: number,
  kind: Kind,
  color: string,
  n = 20,
  blood = 0,
  closed = false,
) => of(new TubeGeometry(new CatmullRomCurve3(points, closed), n, thick, 6, closed), kind, color, blood);

/** Forged, with a groove round it for the nails, of which some are left. */
function horseshoe() {
  const q = new Shape(),
    way = (R: number, k: number) => {
      const a = -0.62 + k * (Math.PI + 1.24),
        // the heels run on, nearly straight
        heel = Math.max(0, -Math.sin(a));
      return [Math.cos(a) * R * (0.9 + heel * 0.12), Math.sin(a) * R * (1 + heel * 0.75) + 1] as const;
    },
    n = 26;
  for (let i = 0; i <= n; i++) q[i ? 'lineTo' : 'moveTo'](...way(28, i / n));
  for (let i = n; i >= 0; i--) q.lineTo(...way(15.5, i / n));
  q.closePath();
  return join([
    plate(q, 9, 'iron', '#8d8590', 0, 2),
    ...[1, -1].flatMap((side) => {
      const groove = Array.from({ length: 13 }, (_, i) => {
        const [x, y] = way(22, 0.1 + (i / 12) * 0.8);
        return v3(x, y, side * 4.3);
      });
      return string(groove, 1.3, 'iron', '#2a2228', 24);
    }),
    // the calkins, which bite
    ...[0.025, 0.975].map((k) => {
      const [x, y] = way(21.5, k);
      return at(slab(12, 7, 14, 'iron', '#7d757f', 0, 2), x, y, 2);
    }),
    ...[0.16, 0.28, 0.4, 0.6, 0.72, 0.84].map((k, i) => {
      const [x, y] = way(22, k);
      return at(slab(4.4, 4.4, i % 3 ? 13 : 19, 'steel', '#b9b2ae', 0, 1), x, y, i % 3 ? 0 : -3);
    }),
  ]);
}

/** The seam of a ball, which is one line that goes round it twice. */
const seam = (t: number, R: number) => {
  const a = 0.42,
    up = Math.PI / 2 - (Math.PI / 2 - a) * Math.cos(t),
    round = t / 2 + a * Math.sin(2 * t);
  return v3(Math.sin(up) * Math.cos(round), Math.sin(up) * Math.sin(round), Math.cos(up)).multiplyScalar(R);
};
function baseball() {
  const R = 18,
    N = 58,
    stitches = Array.from({ length: N }, (_, i) => {
      const t = (i / N) * Math.PI * 4,
        p = seam(t, R),
        along = seam(t + 0.02, R)
          .sub(p)
          .normalize(),
        across = p.clone().normalize().cross(along);
      // little arrows
      return [1, -1].map((s) =>
        string(
          [
            p.clone().multiplyScalar(1.012),
            p
              .clone()
              .addScaledVector(across, s * 1.7)
              .addScaledVector(along, -1)
              .setLength(R * 1.035),
            p
              .clone()
              .addScaledVector(across, s * 3.4)
              .addScaledVector(along, -2)
              .setLength(R * 0.995),
          ],
          0.62,
          'cloth',
          '#c01a26',
          3,
        ),
      );
    }).flat();
  return join([
    of(new IcosahedronGeometry(R, 12), 'bone', '#efe7d6'),
    string(
      Array.from({ length: 80 }, (_, i) => seam((i / 80) * Math.PI * 4, R * 0.99)),
      0.55,
      'cloth',
      '#7d6f60',
      160,
      0,
      true,
    ),
    ...stitches,
  ]);
}

/** An old felt slipper, trodden down at the heel. Its sole is down and its toe points along x. */
function slipper() {
  const FELT: Look = { color: '#8277a6', kind: 'cloth' },
    WOOL: Look = { color: '#efe0c0', kind: 'cloth' };
  return join([
    sculpt({
      lumps: [
        // sole
        ...cord(
          [
            [-34, -10, 0, 13],
            [-8, -10, 1, 13],
            [22, -9, 0, 16],
          ],
          { color: '#4a3428', kind: 'wood' },
        ).map((l) => ({
          ...l,
          d: (x: number, y: number, z: number) => Math.max(l.d(x, y, z), y + 7, -14 - y),
        })),
        ball([18, -2, 0], [25, 15, 19], FELT),
        ball([-2, -4, 0], [22, 13, 17], FELT),
        ball([-32, -4, 0], [15, 13, 15], FELT),
        ball([-14, -2, 0], [24, 12, 17], FELT),
        // the lining spills out all round the hole
        ...cord(
          Array.from({ length: 15 }, (_, i): [number, number, number, number] => {
            const a = (i / 14) * Math.PI * 2;
            return [-19 + Math.cos(a) * 21, 6 + Math.cos(a) * 4, Math.sin(a) * 13, 4.6];
          }),
          WOOL,
        ),
        ball([-20, 10, 0], [18, 15, 9.5], { color: '#a08c6c', kind: 'cloth', cut: true }),
      ],
      from: [-52, -18, -24],
      to: [48, 18, 24],
      cell: 1.9,
      melt: 4,
      rough: 1,
      bumps: (x, y, z) => grit(x, y, z, 0.22) * 0.8,
    }),
    string(
      Array.from({ length: 9 }, (_, i) =>
        v3(8 + Math.sin(i * 2) * 1.2, 11.5 - Math.abs(i - 4) * 1.4, (i - 4) * 3.4),
      ),
      1.5,
      'cloth',
      '#8a2f3c',
      24,
    ),
  ]);
}

/** Stiff, with edges of steel. */
export function card() {
  const q = new Shape(),
    [w, h, c] = [15, 22, 4];
  q.moveTo(-w + c, -h);
  for (const [x, y, sx, sy] of [
    [w, -h, 1, -1],
    [w, h, 1, 1],
    [-w, h, -1, 1],
    [-w, -h, -1, -1],
  ]) {
    const first = sx * sy < 0;
    q.lineTo(x - (first ? sx * c : 0), y - (first ? 0 : sy * c));
    q.quadraticCurveTo(x, y, x - (first ? 0 : sx * c), y - (first ? sy * c : 0));
  }
  const gem = (s: number) =>
    new Shape()
      .moveTo(0, -s * 1.35)
      .lineTo(s, 0)
      .lineTo(0, s * 1.35)
      .lineTo(-s, 0);
  return join([
    plate(q, 1.6, 'steel', '#cfd2dc', 0, 0.6),
    slab(27.5, 41, 2.3, 'bone', '#fff6e4', 0, 1),
    ...[0, 1, 2].map((i) =>
      at(
        plate(gem(i ? 3 : 7.5), 1.2, 'paint', '#c4122e', 0, 0.3),
        i ? (i - 1.5) * 17 : 0,
        i ? (i - 1.5) * 29 : 0,
        1.2,
      ),
    ),
    at(slab(23, 36, 1, 'paint', '#157a5c', 0, 0.4), 0, 0, -1.2),
    ...[-1, 0, 1].map((i) => at(plate(gem(4.6), 1, 'steel', '#d9a93f', 0, 0.3), 0, i * 11.5, -1.7)),
  ]);
}

/** Hair, and what else went down that day. */
function hairball() {
  const GUNK: Look = { color: '#7a5c44', kind: 'cloth' };
  return join([
    sculpt({
      lumps: Array.from({ length: 9 }, (_, i) => {
        const a = i * 2.4,
          k = (i / 8) * 2 - 1,
          q = Math.sqrt(1 - k * k);
        return ball([Math.cos(a) * q * 11, k * 11, Math.sin(a) * q * 11], 12 + r(i) * 5, GUNK);
      }),
      from: [-32, -32, -32],
      to: [32, 32, 32],
      cell: 2.4,
      melt: 7,
      rough: 1.8,
      bumps: (x, y, z) => grit(x, y, z, 0.32) * 1.7,
    }),
    // wound round and round, with loose ends
    ...Array.from({ length: 110 }, (_, i) => {
      const a = i * 2.4,
        k = (i / 109) * 2 - 1,
        q = Math.sqrt(1 - k * k),
        out = v3(Math.cos(a) * q, k, Math.sin(a) * q),
        side = v3(r(i) - 0.5, r(i + 50) - 0.5, r(i + 90) - 0.5)
          .cross(out)
          .normalize(),
        over = side.clone().cross(out),
        loose = i % 4 ? 0 : 6 + r(i + 7) * 11,
        n = 7;
      return string(
        Array.from({ length: n + 1 }, (_, j) => {
          const t = j / n - 0.5;
          return out
            .clone()
            .addScaledVector(side, t * 2.1)
            .addScaledVector(over, Math.sin(t * 5 + i) * 0.28)
            .setLength(23.4 + Math.sin(j * 2 + i) * 1.1 + loose * Math.max(0, t * 2) ** 2);
        }),
        0.55 + r(i + 3) * 0.5,
        'cloth',
        ['#a07c5a', '#4a342a', '#c8a47c', '#6a4c3a'][i % 4],
        12,
      );
    }),
    // a finger, an eye, a tooth, and somebody's ring
    ...[bone([12, 14, 12], [25, 26, 20], 4.4), bone([25, 26, 20], [30, 40, 18], 3.6)],
    at(of(new SphereGeometry(9, 18, 14), 'bone', '#f6efe0'), 20, -7, 15),
    at(of(new SphereGeometry(4.6, 12, 10), 'steel', '#3a8a5a'), 24.5, -8.5, 19.5),
    at(of(new SphereGeometry(2.5, 10, 8), 'hide', '#0a0408'), 27, -9.3, 21.6),
    string(
      [v3(13, -4, 10), v3(4, -14, 22), v3(-9, -13, 23), v3(-14, -24, 20)],
      1.7,
      'meat',
      '#b3202c',
      14,
      0.6,
    ),
    at(of(new CylinderGeometry(4.4, 2, 11, 8), 'bone', '#e8dcb8'), -14, 18, 14, 0.4, 0, 0.7),
    at(of(new TorusGeometry(5.4, 1.5, 8, 18), 'steel', '#e0b04a'), -20, -2, 17, 0.3, -0.6),
  ]);
}
const bone = (a: [number, number, number], b: [number, number, number], w: number) => {
  const LOOK: Look = { color: '#e9dcc0', kind: 'bone', blood: 0.25 },
    low = a.map((v, i) => Math.min(v, b[i]) - w * 2) as typeof a,
    high = a.map((v, i) => Math.max(v, b[i]) + w * 2) as typeof a;
  return sculpt({
    lumps: [bar(a, b, w * 0.7, w * 0.62, LOOK), ball(a, w, LOOK), ball(b, w, LOOK)],
    from: low,
    to: high,
    cell: 1.6,
    melt: 3,
  });
};

export const THROWN: Record<ThrownId, Thrown> = {
  horseshoe: {
    shape: horseshoe,
    spin: (t, e) => e.set(Math.sin(t * 0.21) * 0.5, 0.45 + Math.sin(t * 0.13) * 0.35, -t * 0.35),
    wake: 'burns',
    tail: [150, 30],
    hot: true,
    lies: 6,
  },
  baseball: {
    shape: baseball,
    spin: (t, e) => e.set(t * 0.08, 0.5, -t * 0.5),
    wake: 'burns',
    tail: [200, 24],
    lies: 18,
  },
  slipper: {
    shape: slipper,
    spin: (t, e) => e.set(Math.sin(t * 0.17) * 0.6, 0.35 + Math.sin(t * 0.11) * 0.5, -t * 0.28),
    wake: 'light',
    tail: [105, 17],
    lies: 13,
  },
  card: {
    shape: card,
    spin: (t, e) => e.set(-0.5 + Math.sin(t * 0.2) * 0.25, 0.3, -t * 0.6),
    wake: 'light',
    tail: [150, 7],
    flock: [
      [6, 0, 8],
      [-10, 17, -10],
      [-14, -16, 2],
    ],
    lies: 2,
  },
  hairball: {
    shape: hairball,
    spin: (t, e) => e.set(t * 0.07, t * 0.05, -t * 0.26),
    wake: 'spit',
    tail: [70, 18],
    lies: 24,
  },
};
