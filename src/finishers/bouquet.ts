// Flower arranging. The parts of somebody who has been cut into petals hang in the air, whirl about, and then go into
// a vase one after another, cut end first.
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Piece } from '../gore.ts';
import { ramp } from './kit.ts';

/** How high the rim of the vase is. */
export const RIM = 96;

/** Where a part goes: its name begins with this, then the way it points out of the vase, how far it is turned about
 *  that, and how deep it is in there. In the order they arrive. */
const PLACES: [name: string, way: [number, number, number], twist: number, deep: number][] = [
  ['legL', [-0.42, 1, -0.2], 0, 6],
  ['legR', [0.95, 0.8, 0.1], 0, -14],
  ['armL', [-1, 0.5, 0.15], 0, 0],
  ['armR', [1, 0.35, 0.8], 0, -16],
  ['footR', [-0.5, 0.35, 0.9], 0, -4],
  ['head', [0.05, 1, 0.25], 0, -8],
];
export const STEMS = PLACES.length;

interface Stem {
  p: Piece;
  /** Its place in the vase, or -1 for what is left on the floor. */
  slot: number;
  /** Where each limb of it, all of it, and the cut were when it was cut. */
  was: Vector3[];
  mid: Vector3;
  cut: Vector3;
  /** How it is turned to go into the vase. */
  turn: Quaternion;
  way: Vector3;
}

export class Bouquet {
  readonly x: number;
  private stems: Stem[];

  private constructor(stems: Stem[], x: number) {
    this.stems = stems;
    this.x = x;
  }

  /** Take hold of somebody who has just been cut into petals. Drawn fighters can't be held. */
  static of(pieces: Piece[], x: number): Bouquet | null {
    const free = new Set(PLACES.map((_, i) => i)),
      stems = pieces.flatMap((p): Stem[] => {
        if (!p.part || p.gone) return [];
        const { limp, mouths, remains, index } = p.part,
          name = remains.names[index],
          slot = PLACES.findIndex(([n], i) => free.has(i) && name.startsWith(n));
        // of a leg, the thigh goes in the vase
        const cut = [...mouths].sort((a, b) => (slot < 0 ? 0 : b.r - a.r))[0];
        if (!cut) return [];
        free.delete(slot);
        const [, way, twist] = PLACES[slot] ?? PLACES[0],
          to = new Vector3(...way).normalize();
        return [
          {
            p,
            slot,
            was: limp.solids.map((s) => s.at.clone()),
            mid: limp.middle(new Vector3()),
            cut: cut.at.clone(),
            way: to,
            turn: new Quaternion()
              .setFromUnitVectors(limp.middle(new Vector3()).sub(cut.at).normalize(), to)
              .premultiply(new Quaternion().setFromAxisAngle(to, twist)),
          },
        ];
      });
    if (!stems.some((s) => s.slot === STEMS - 1)) return null;
    stems.forEach(({ p, slot }, i) => {
      if (slot >= 0) p.held = true;
      // the trunk makes room for the vase
      else Object.assign(p, { wait: 15, vx: (i % 2 ? 1 : -1) * 10, vy: -9, vz: -6 });
    });
    return new Bouquet(stems, x);
  }

  /** Put every part where it is on this frame: up in the air from `up`, and in the vase from its own time on.
   *  `nudge` turns the arm in front, which was not quite right. */
  pose(n: number, up: number, lands: (slot: number) => number, nudge: number) {
    for (const s of this.stems) {
      if (s.slot < 0) continue;
      const { p, slot, was, mid } = s,
        at = lands(slot),
        rise = ramp(n, up, up + 16),
        dive = ramp(n, at - 9, at),
        a = slot * ((Math.PI * 2) / STEMS) + (n - up) * 0.05,
        // it turns over slowly all the while
        tumble = Q.setFromAxisAngle(
          V.set(Math.sin(slot * 2), 0.6, Math.cos(slot * 3)).normalize(),
          (n - up) * 0.07 * rise,
        );
      TURN.copy(tumble).slerp(s.turn, ramp(n, at - 22, at - 5));
      // quivering, just after it has gone in
      const since = n - at;
      if (since > 0)
        TURN.premultiply(Q.setFromAxisAngle(FRONT, Math.sin(since * 0.9) * 0.16 * Math.exp(-since * 0.16)));
      if (slot === 3 && nudge) TURN.premultiply(Q.setFromAxisAngle(FRONT, nudge));
      SKY.set(this.x + Math.cos(a) * 190, 400 + Math.sin(a * 2) * 46, Math.sin(a) * 70);
      GOAL.copy(mid).lerp(SKY, rise * (2 - rise));
      if (dive > 0) {
        // the cut goes in at the rim
        const [, , , deep] = PLACES[slot];
        IN.copy(mid).sub(s.cut).applyQuaternion(TURN);
        IN.add(V.set(this.x, RIM, 10)).addScaledVector(s.way, -deep);
        GOAL.lerp(IN, dive * dive);
      }
      const { limp } = p.part!;
      MOVE.makeRotationFromQuaternion(TURN)
        .setPosition(GOAL)
        .multiply(BACK.makeTranslation(-mid.x, -mid.y, -mid.z));
      limp.solids.forEach((q, i) => {
        q.at.copy(was[i]).applyMatrix4(MOVE);
        q.turn.copy(TURN);
      });
      p.x = GOAL.x;
      p.y = -GOAL.y;
      p.z = GOAL.z;
      p.rest = false;
    }
  }
}
const V = new Vector3(),
  SKY = new Vector3(),
  GOAL = new Vector3(),
  IN = new Vector3(),
  FRONT = new Vector3(0, 0, 1),
  Q = new Quaternion(),
  TURN = new Quaternion(),
  MOVE = new Matrix4(),
  BACK = new Matrix4();
