// Where a blow meets a body. The rules only know boxes: they say that somebody was hit, and about how high up. This finds
// the skin at that height, so that a fist can stop on it and blood can come out of it. Nothing here affects the rules.
import { clamp, type Joints, type Pt } from './rig.ts';

/** From the middle of the body to the skin, for somebody as tall as most. */
const SKIN = { head: 25, chest: 34, hip: 28, knee: 17, foot: 13 };

/** The middle of a body at a height, and how thick it is there. Below the hips that is the leg nearest to `from`. */
export function trunk(j: Joints, y: number, from: number, size = 1): Pt & { r: number } {
  const near =
      Math.abs(j.k1.x - from) + Math.abs(j.f1.x - from) < Math.abs(j.k2.x - from) + Math.abs(j.f2.x - from),
    line: (Pt & { r: number })[] = [
      { ...j.head, r: SKIN.head * size },
      { ...j.chest, r: SKIN.chest * size },
      { ...j.hip, r: SKIN.hip * size },
      { ...(near ? j.k1 : j.k2), r: SKIN.knee * size },
      { ...(near ? j.f1 : j.f2), r: SKIN.foot * size },
    ];
  let best = line[0],
    off = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]],
      // folded over, a part of the body can be level
      k = Math.abs(b.y - a.y) < 1 ? 0.5 : clamp((y - a.y) / (b.y - a.y)),
      at = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, r: a.r + (b.r - a.r) * k },
      far = Math.abs(at.y - y) + Math.abs(at.x - from) * 0.05;
    if (far < off) [best, off] = [at, far];
  }
  return best;
}

/** The place on the skin that something reaches first when it comes from `from` going `dir`, at a height. */
export function skin(j: Joints, y: number, from: number, dir: number, size = 1): Pt {
  const { x, y: at, r } = trunk(j, y, from, size);
  return { x: x - dir * r, y: at };
}

/** How the distance between a fist and the skin it should be on is made up: the attacker's hips move by `own`, the
 *  victim's by `theirs`, and the arm or leg bends for whatever is left. Above 0, `over` is how far it is inside. */
export function share(over: number) {
  return over > 0
    ? { own: -Math.min(34, over * 0.4), theirs: Math.min(26, over * 0.3) }
    : { own: Math.min(26, Math.abs(over) * 0.5), theirs: 0 };
}
