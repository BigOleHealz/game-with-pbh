// The boss's congregation. Thrown at people, rained on people, and generally not consulted.
import type { Placed } from './world/props.ts';

/** Where the legs and wings are fixed, from the middle of the body. */
const HIPS = [
    [-20, -13, 11],
    [-20, -13, -11],
    [17, -12, 10],
    [17, -12, -10],
  ],
  WINGS = [-3, 17, 10];
/** How high the middle of the body is when it stands. */
const TALL = 37;

export interface Pig {
  /** Where its feet are. y is down, as in the fight rules. */
  x: number;
  y: number;
  z?: number;
  size: number;
  /** 1 to the right, -1 to the left. */
  dir: number;
  /** Frames, for its legs. */
  t: number;
  /** On its way down, wings out. */
  falling?: boolean;
}
/** One piglet, running for its life or falling out of the sky. */
export function piglet({ x, y, z = 0, size, dir, t, falling }: Pig): Placed[] {
  // it gallops: both ends of it go up and down by turns
  const stride = t * 0.62,
    tilt = falling ? Math.sin(t * 0.3) * 0.55 : Math.sin(stride) * 0.17,
    hop = falling ? 0 : Math.max(0, Math.sin(stride + 0.9)) * 10,
    mid = { x, y: y - (TALL + hop) * size, z },
    c = Math.cos(tilt),
    s = Math.sin(tilt),
    out = (id: Placed['id'], [px, py, pz]: number[], rz: number, rx = 0, flip = 1): Placed => ({
      id,
      x: mid.x + dir * size * (px * c - py * s),
      y: mid.y - size * (px * s + py * c),
      z: mid.z + pz * size,
      // the other way round is a mirror image, which nobody can tell from a turn
      ry: dir > 0 ? 0 : Math.PI,
      rz,
      rx,
      s: [size, size, size * flip * dir],
    });
  const flap = Math.sin(t * (falling ? 1.4 : 0.9)) * (falling ? 0.75 : 0.35);
  return [
    out('pig', [0, 0, 0], tilt),
    ...HIPS.map((at, i) => {
      const back = i < 2,
        swing = falling
          ? Math.sin(t * 0.9 + i * 1.7) * 0.8
          : Math.sin(stride + (back ? 0 : 2.3) + (i % 2) * 0.45) * 0.95;
      return out('pigLeg', at, tilt + swing);
    }),
    ...[1, -1].map((side) =>
      out('pigWing', [WINGS[0], WINGS[1], WINGS[2] * side], tilt, -side * (0.55 + flap), side),
    ),
  ];
}
