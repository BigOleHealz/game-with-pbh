// Where the bones are inside a 3D fighter. Worked out from the joints of the skeleton and the shape of the skin, so
// it fits every fighter. Cuts show these bones, broken ends are made of them, and the inside view draws them.
//
// Units are the model's: 1.9 tall, y up from the hips, x to the model's left, z out of the chest.
import { Vector3 } from 'three';

export type Rest = Record<string, Vector3>;
export type Triple = [x: number, y: number, z: number];
export interface BodyBone {
  a: Triple;
  b: Triple;
  /** How thick it is at both ends. */
  ra: number;
  rb: number;
  /** The joint of the rig that it moves with. */
  on: string;
  /** Solid and spongy, where long bones are tubes full of marrow. */
  spongy?: boolean;
}
/** The most bones that a cut face can know about. */
export const MAX_BONES = 40;

/** How far back the skin goes at a height, near the middle of the body. */
export type Back = (y: number) => number;

export function backOf(position: ArrayLike<number>): Back {
  const STEP = 0.02,
    far = new Map<number, number>(),
    front = new Map<number, number>();
  for (let i = 0; i < position.length; i += 3) {
    if (Math.abs(position[i]) > 0.03) continue;
    const k = Math.round(position[i + 1] / STEP);
    far.set(k, Math.min(far.get(k) ?? 0, position[i + 2]));
    front.set(k, Math.max(front.get(k) ?? 0, position[i + 2]));
  }
  return (y) => {
    const k = Math.round(y / STEP),
      // hair and collars stick out, so the middle of a few heights around it
      middle = (of: Map<number, number>) => {
        const some = [-2, -1, 0, 1, 2]
          .map((d) => of.get(k + d))
          .filter((z) => z !== undefined)
          .sort((p, q) => p - q);
        return some[some.length >> 1];
      };
    // nobody is much deeper behind their joints than in front. That is long hair, a hood or a tail
    return Math.max(middle(far) ?? -0.1, -1.25 * Math.max(0.08, middle(front) ?? 0.15));
  };
}

/** Heights of the joints of the spine, from the tailbone to the skull. */
const SPINE = [-0.05, 0.03, 0.12, 0.22, 0.32, 0.42, 0.52, 0.6, 0.68];
/** The line of the spine, near the back. */
export function spineOf(rest: Rest, back: Back): Vector3[] {
  const [low, high] = [rest.pelvis.y, rest.head.y];
  return SPINE.map((y) => {
    const k = Math.max(0, Math.min(1, (y - 0.5) / 0.12)),
      at = low + ((y - SPINE[1]) / (SPINE[8] - SPINE[1])) * (high - low);
    // deep in the small of the back, and in the middle of the neck
    const z = back(at) + 0.052 + k * 0.012 + 0.012 * Math.sin((y / 0.6) * Math.PI);
    // whatever is wrapped round the neck, it can't be far from its joint
    return new Vector3(0, at, k === 1 ? Math.max(z, rest.neck.z - 0.045) : z);
  });
}

export function bonesOf(rest: Rest, back: Back): BodyBone[] {
  const all: BodyBone[] = [],
    v = (x: number, y: number, z: number) => new Vector3(x, y, z),
    add = (on: string, a: Vector3, b: Vector3, ra: number, rb = ra, spongy = false) =>
      all.push({ a: a.toArray(), b: b.toArray(), ra, rb, on, spongy });
  const spine = spineOf(rest, back);
  spine.slice(1).forEach((b, i) => {
    const on = i < 2 ? 'pelvis' : i < 4 ? 'spine' : i < 7 ? 'chest' : 'neck',
      r = i < 5 ? 0.026 : i < 6 ? 0.023 : 0.019;
    add(on, spine[i], b, r, r, true);
  });
  for (const [n, s] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const j = (name: string) => rest[name + n],
      /** Two bones side by side. `apart` points from one to the other. */
      pair = (on: string, a: Vector3, b: Vector3, apart: Vector3, r: [number, number]) => {
        add(on, a.clone().add(apart), b.clone().addScaledVector(apart, 0.8), r[0] * 1.15, r[0] * 0.85);
        add(on, a.clone().sub(apart), b.clone().addScaledVector(apart, -0.8), r[1], r[1]);
      };
    add('uarm' + n, j('uarm'), j('farm'), 0.0165, 0.0135);
    pair('farm' + n, j('farm'), j('hand'), v(0, 0.004, 0.0125), [0.0088, 0.0078]);
    add('thigh' + n, j('thigh'), j('shin'), 0.021, 0.0185);
    pair('shin' + n, j('shin'), j('foot'), v(-s * 0.013, 0, 0.006), [0.0175, 0.0075]);
    // the hip bone, and the collar bone
    const hip = rest.pelvis;
    add(
      'pelvis',
      v(s * 0.035, hip.y + 0.0, back(0) + 0.06),
      v(s * 0.115, hip.y + 0.075, 0.01),
      0.018,
      0.012,
      true,
    );
    add(
      'pelvis',
      v(s * 0.02, hip.y - 0.055, 0.03),
      j('thigh')
        .clone()
        .setY(hip.y - 0.03),
      0.014,
      0.02,
      true,
    );
    add(
      'chest',
      v(s * 0.02, j('uarm').y + 0.03, 0.05),
      j('uarm')
        .clone()
        .add(v(-s * 0.02, 0.03, 0)),
      0.0085,
    );
    for (const f of ['index', 'middle', 'ring', 'little'])
      add(
        'hand' + n,
        j('hand')
          .clone()
          .lerp(j(f + 1), 0.12),
        j(f + 1),
        0.0058,
        0.0052,
      );
    add(
      'foot' + n,
      j('foot')
        .clone()
        .add(v(0, -0.02, -0.01)),
      j('foot')
        .clone()
        .add(v(s * 0.02, -0.055, 0.12)),
      0.018,
      0.012,
      true,
    );
  }
  return all.slice(0, MAX_BONES);
}
