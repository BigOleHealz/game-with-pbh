// Who lives in the ninth pit: an arm of burnt stone as thick as a tree, with fire in its cracks. It stands on the middle
// of its cut end, with the palm towards +x, and there is one shape for each thing it does.
import { Matrix4, Vector3, type BufferGeometry } from 'three';
import { tube } from './clay.ts';
import { grit } from './relics.ts';
import { ball, bar, sculpt, type Look, type Lump, type P3 } from './sculpt.ts';

/** How long the arm is up to the wrist, and up to the middle of the palm. */
export const WRIST = 230,
  PALM = 285;

interface Hand {
  /** How far the wrist bends towards the palm, and how far it turns about its own length. */
  bend: number;
  roll?: number;
  /** How far each finger bends at each of its three joints. */
  curl: [number, number, number][];
  /** How far they are apart. */
  spread: number;
  /** Which way the thumb points, seen from the hand: towards the palm, along the fingers, and out. */
  thumb: P3[];
}
const HANDS = {
  /** Reaching up out of there. */
  reach: {
    bend: 0.1,
    curl: [
      [0.1, 0.35, 0.5],
      [-0.05, 0.3, 0.45],
      [0, 0.35, 0.5],
      [0.2, 0.45, 0.5],
    ],
    spread: 0.2,
    thumb: [
      [0.2, 0.55, 0.8],
      [0.35, 0.8, 0.4],
    ],
  },
  /** Coming down on something. */
  grab: {
    bend: 0.95,
    curl: [
      [0.5, 0.6, 0.6],
      [0.4, 0.6, 0.6],
      [0.45, 0.6, 0.6],
      [0.6, 0.65, 0.6],
    ],
    spread: 0.16,
    thumb: [
      [0.7, 0.35, 0.6],
      [0.9, 0.4, -0.1],
    ],
  },
  /** Closed, with the knuckles at the end. */
  fist: {
    bend: 0,
    curl: [
      [1.45, 1.6, 1.1],
      [1.45, 1.6, 1.1],
      [1.45, 1.6, 1.1],
      [1.5, 1.6, 1.1],
    ],
    spread: 0,
    thumb: [
      [0.75, 0.65, 0.35],
      [0.25, 0.25, -0.95],
    ],
  },
  /** Well done. */
  thumb: {
    bend: 1.25,
    roll: -Math.PI / 2,
    curl: [
      [1.45, 1.6, 1.1],
      [1.45, 1.6, 1.1],
      [1.45, 1.6, 1.1],
      [1.5, 1.6, 1.1],
    ],
    spread: 0,
    thumb: [
      [0.1, 0.25, 1],
      [-0.12, -0.1, 1],
    ],
  },
} satisfies Record<string, Hand>;
export type HandId = keyof typeof HANDS;

const ASH: Look = { color: '#453a40', kind: 'stone', blood: 0.12 },
  DARK: Look = { color: '#2b2226', kind: 'stone', blood: 0.2 },
  CLAW: Look = { color: '#8a6b48', kind: 'bone', blood: 0.45 };

/** Where its joints are: the chain of every finger, thumb last, and how thick each is. */
function bones({ bend, roll = 0, curl, spread, thumb }: Hand) {
  const hand = new Matrix4()
      .makeTranslation(0, WRIST, 0)
      .multiply(new Matrix4().makeRotationZ(-bend))
      .multiply(new Matrix4().makeRotationY(roll)),
    put = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(hand),
    long = [50, 38, 30, 26];
  const fingers = curl.map((c, i) => {
    const z = 36 - i * 24,
      out = (1.5 - i) * spread,
      size = [0.96, 1.08, 1, 0.82][i],
      p = new Vector3(0, [92, 97, 93, 84][i], z),
      chain = [put(p.x, p.y, p.z)];
    let a = 0;
    [...c, 0.25].forEach((by, k) => {
      a += by;
      const l = long[k] * size;
      p.add(
        new Vector3(
          Math.sin(a) * l,
          Math.cos(a) * l * Math.cos(out),
          Math.sin(out) * l * Math.max(0, Math.cos(a)),
        ),
      );
      chain.push(put(p.x, p.y, p.z));
    });
    return { chain, r: [17, 15, 13, 11.5, 2.4].map((r) => r * size) };
  });
  const p = new Vector3(4, 26, 36),
    chain = [put(p.x, p.y, p.z)];
  [thumb[0], thumb[1], thumb[1]].forEach((way, k) => {
    p.addScaledVector(new Vector3(...way).normalize(), [52, 40, 26][k]);
    chain.push(put(p.x, p.y, p.z));
  });
  return { put, all: [...fingers, { chain, r: [20, 17, 14, 2.6] }] };
}
const p3 = (v: Vector3): P3 => [v.x, v.y, v.z];

export function handOf(id: HandId): BufferGeometry {
  const { put, all } = bones(HANDS[id]),
    lumps: Lump[] = [
      bar([0, -10, 0], [0, 120, 0], 50, 47, ASH),
      bar([0, 120, 0], [0, WRIST - 6, 0], 47, 33, ASH),
      // muscle and the two bones of it
      ball([10, 80, 0], [48, 90, 44], ASH),
      bar([-22, 60, 20], [-12, WRIST, 20], 24, 17, DARK),
      bar([-14, 60, -24], [-8, WRIST, -20], 24, 16, DARK),
      // the palm, and the balls of it
      ...[-32, -11, 11, 32].map((z) =>
        bar(p3(put(0, 4, z * 0.72)), p3(put(0, 88, z * 1.08)), 23, 20, z === 11 ? DARK : ASH),
      ),
      ball(p3(put(16, 34, 28)), 22, ASH),
      ball(p3(put(14, 32, -24)), 20, ASH),
      ...all.flatMap(({ chain, r }) =>
        chain
          .slice(1)
          .flatMap((to, k) => [
            bar(p3(chain[k]), p3(to), r[k], r[k + 1], k === chain.length - 2 ? CLAW : k % 2 ? DARK : ASH),
            ...(k && k < chain.length - 1 ? [ball(p3(chain[k]), r[k] * 1.14, ASH)] : []),
          ]),
      ),
    ],
    box = [...all.flatMap(({ chain }) => chain), put(0, 0, 60), put(0, 90, -60)],
    lo = (k: 'x' | 'y' | 'z') => Math.min(-60, ...box.map((q) => q[k] - 28)),
    hi = (k: 'x' | 'y' | 'z') => Math.max(60, ...box.map((q) => q[k] + 28));
  return sculpt({
    lumps,
    from: [lo('x'), 0, lo('z')],
    to: [hi('x'), hi('y'), hi('z')],
    cell: 6.4,
    melt: 9,
    rough: 5,
    // broken into plates
    bumps: (x, y, z) => {
      const crack = Math.abs(grit(x, y, z, 0.021) - 0.5);
      return (crack < 0.05 ? (0.05 - crack) * 90 : 0) - grit(x + 40, y, z, 0.07) * 2.4;
    },
  });
}

/** What burns inside it, for the glowing material: rings at the joints, and lightning up the arm. */
export function heatOf(id: HandId): BufferGeometry[] {
  const { all } = bones(HANDS[id]),
    fiery = '#ff6a1a';
  return [
    ...all.flatMap(({ chain, r }) =>
      chain.slice(1, -2).map((at, k) => {
        const along = chain[k + 2].clone().sub(chain[k]).normalize(),
          side = new Vector3(0.3, 0.2, 1).cross(along).normalize(),
          other = along.clone().cross(side);
        return tube(
          Array.from({ length: 9 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2,
              far = r[k + 1] * 1.1;
            return at
              .clone()
              .addScaledVector(side, Math.cos(a) * far)
              .addScaledVector(other, Math.sin(a) * far)
              .addScaledVector(along, Math.sin(i * 2.4) * 3);
          }),
          2.4,
          fiery,
          18,
        );
      }),
    ),
    // mostly under the crust, and out where that has split
    ...Array.from({ length: 9 }, (_, i) =>
      tube(
        Array.from({ length: 12 }, (_, k) => {
          const a = i * 0.7 + Math.sin(k * 2.6 + i * 1.7) * 0.2 + Math.sin(k * 0.9 + i) * 0.22,
            y = 4 + k * 19 + Math.sin(k * 5.1 + i) * 6,
            r = (y < 120 ? 50 : 50 - (y - 120) * 0.13) - 1.5 + Math.sin(k * 1.9 + i * 2.3) * 2;
          return new Vector3(Math.cos(a) * r + 1, y, Math.sin(a) * r);
        }),
        2.6,
        fiery,
        40,
      ),
    ),
  ];
}
