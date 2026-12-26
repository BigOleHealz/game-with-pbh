// What still hangs out of flesh that was torn: strips of muscle, sinews and vessels that swing as the piece moves.
import { Vector3 } from 'three';

/** Muscle, a sinew, a vessel, and muscle with fat on it. */
export const SHREDS = 4;
export const NODES = 5;
export interface Shred {
  /** Which of the kinds it is, from 0. */
  kind: number;
  p: Vector3[];
  /** Where each was a tick ago. */
  o: Vector3[];
  /** How far apart they are, and how thick it is. */
  seg: number;
  r: number;
  /** Ticks without movement. */
  still: number;
}
/** Ticks without movement after which one is left alone. */
export const SLACK = 30;

const luck = (i: number) => {
    const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
    return s - Math.floor(s);
  },
  D = new Vector3();

/** One that sticks out of a place, along `n`. `wide` is how wide the wound is. */
export function shred(at: Vector3, n: Vector3, wide: number, seed: number): Shred {
  const kind = Math.floor(luck(seed) * SHREDS),
    long =
      (7 + Math.min(24, wide) * 0.75) *
      (0.55 + 0.75 * luck(seed + 0.3)) *
      (kind === 1 || kind === 2 ? 1.25 : 1),
    seg = long / (NODES - 1),
    p = Array.from({ length: NODES }, (_, i) => at.clone().addScaledVector(n, i * seg));
  return {
    kind,
    p,
    o: p.map((q) => q.clone()),
    seg,
    r: [1.9, 0.75, 0.95, 1.6][kind] * (0.6 + Math.min(1, wide / 26) * 0.7) * (0.75 + 0.5 * luck(seed + 0.6)),
    still: 0,
  };
}

/** Move one by a tick. It is held at `at`, where it leaves the flesh along `n`. Up is y, and the floor is at 0. */
export function dangle(s: Shred, at: Vector3, n: Vector3) {
  const { p, o, seg } = s,
    far = D.copy(at).sub(p[0]).length();
  if (s.still > SLACK && far < 0.05) return;
  if (far > 60) for (const q of [...p, ...o]) q.add(D); // it was put somewhere else
  let moved = far;
  for (let i = 2; i < NODES; i++) {
    D.copy(p[i]).sub(o[i]);
    const down = p[i].y <= s.r + 0.3;
    D.multiplyScalar(down ? 0.55 : 0.95).clampLength(0, 16);
    o[i].copy(p[i]);
    p[i].add(D);
    p[i].y -= 0.55;
  }
  p[0].copy(at);
  p[1].copy(at).addScaledVector(n, seg);
  for (let k = 0; k < 3; k++)
    for (let i = 2; i < NODES; i++) {
      D.copy(p[i]).sub(p[i - 1]);
      const d = D.length() || 1;
      p[i].addScaledVector(D, (seg / d - 1) * (i === 2 ? 1 : 0.6));
      if (i > 2) p[i - 1].addScaledVector(D, (1 - seg / d) * 0.4);
    }
  for (let i = 2; i < NODES; i++) {
    p[i].y = Math.max(p[i].y, s.r);
    moved = Math.max(moved, p[i].distanceTo(o[i]));
  }
  s.still = moved < 0.25 ? s.still + 1 : 0;
}
