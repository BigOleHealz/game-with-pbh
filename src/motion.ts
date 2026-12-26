// What a body does on the way from one pose to the next: how a blow travels through it, how it leaves the floor and
// comes back to it, and how it falls. Nothing here affects the rules of a fight.
import { spring, type Sway } from './acting.ts';
import type { Pose } from './poses.ts';
import { clamp, rad } from './rig.ts';

/** A push on a body, seen from whoever takes it. */
export interface Push {
  /** 1 pushes them forwards and -1 back, 1 pushes them up and -1 down. */
  ahead: number;
  up: number;
  /** How hard, from 0 to 1 and a little over. */
  force: number;
  /** Where it landed: 0 at the hips, 1 at the shoulders, -1 at the feet. */
  at: number;
}

/** Lean, head, two arms of two parts, two legs of two: how stiffly each hangs, and how long it goes on swinging. */
const JOINTS: [stiff: number, keep: number][] = [
  [0.13, 0.76],
  [0.2, 0.78],
  [0.09, 0.82],
  [0.07, 0.84],
  [0.09, 0.82],
  [0.07, 0.84],
  [0.18, 0.72],
  [0.14, 0.76],
  [0.18, 0.72],
  [0.14, 0.76],
];

/** What blows, landings and falls leave a body to deal with, on top of its pose. */
export class Recoil {
  private joints: Sway[] = JOINTS.map(() => ({ x: 0, v: 0 }));
  /** How far the hips have been pushed forwards, and how far they have sunk. In world units. */
  give: Sway = { x: 0, v: 0 };
  dip: Sway = { x: 0, v: 0 };

  clear() {
    for (const o of [...this.joints, this.give, this.dip]) o.x = o.v = 0;
  }
  /** Near and far have changed places. */
  swap() {
    const j = this.joints;
    this.joints = [j[0], j[1], j[4], j[5], j[2], j[3], j[8], j[9], j[6], j[7]];
  }
  /** A blow turns the body about its hips. What it hits goes with it, and everything further out is left behind. */
  push({ ahead, up, force, at }: Push) {
    const j = this.joints,
      by = ahead * force,
      high = clamp((at - 0.75) / 0.5),
      low = clamp(-at * 1.6);
    // pushed at the shoulders they fold back, and with their legs taken away the top falls the other way
    j[0].v += by * (low ? -7 * low : 5 + 9 * clamp(at));
    // the head goes with a punch to the face, and is left behind by one to the body
    j[1].v += (high ? by * 26 * high : -by * 16 * (1 - low)) - up * force * 24 * (0.4 + high * 0.6);
    for (const n of [2, 4]) {
      const lag = n === 2 ? 1 : 0.7;
      j[n].v += (-by * 15 * (1 - high * 1.7) + up * force * 9) * lag;
      j[n + 1].v += (-by * 22 * (1 - high * 1.7) + up * force * 15) * lag;
    }
    for (const n of [6, 8]) {
      j[n].v += by * 13 * low * (n === 6 ? 1 : 0.6);
      j[n + 1].v += by * 17 * low;
    }
    this.give.v += by * 6 * (1 - low * 0.6);
    this.dip.v += force * (1.5 + low * 3.5 - up * 4);
  }
  /** The part of a blow that shows at once: the hips are knocked back and the knees give. */
  jar({ ahead, force, at }: Push) {
    this.give.x += ahead * force * 16;
    this.dip.x += force * (at < -0.2 ? 30 : 10);
  }
  /** The floor stops the body, and the arms, legs and head carry on. */
  drop(speed: number) {
    const j = this.joints,
      by = clamp(speed / 16, 0.3, 1.3);
    j[1].v -= 13 * by;
    j[2].v -= 13 * by;
    j[3].v -= 20 * by;
    j[4].v += 11 * by;
    j[5].v += 17 * by;
    j[6].v += 9 * by;
    j[7].v += 12 * by;
    j[8].v += 7 * by;
    j[9].v += 15 * by;
  }
  step() {
    this.joints.forEach((o, i) => spring(o, 0, ...JOINTS[i]));
    spring(this.give, 0, 0.12, 0.74);
    spring(this.dip, 0, 0.13, 0.7);
  }
  /** The pose with all of that added. */
  on(p: Pose): Pose {
    return p.map((v, i) => (i < 10 ? v + clamp(this.joints[i].x, -75, 75) : v));
  }
}

/** Where a blow landed, and how: 'up' is one that comes from below, 'trip' one that takes their legs away. */
export type Struck = 'high' | 'up' | 'mid' | 'low' | 'trip' | 'behind';
/** The body at the moment a blow lands, as hard as they come. Lean, head and arms, then the legs where they matter. */
const STRUCK: Record<Struck, number[]> = {
  // the face goes first, and the arms are left behind
  high: [-38, -70, 44, 74, 10, 40],
  up: [-30, -84, -26, -4, -52, -20],
  // folded round a fist, with everything else thrown forwards over it
  mid: [58, 26, 84, 98, 70, 88],
  low: [40, 34, 52, 20, -30, 26],
  trip: [-30, 40, 110, 150, -96, -60, 104, 70, 60, -30],
  behind: [30, -58, -46, -14, -64, -28],
};
/** How somebody flies, by what knocked them off their feet. All twelve numbers of a pose but the weapon. */
const FLUNG: Partial<Record<Struck, number[]>> = {
  // over backwards, head first
  high: [-30, -52, -96, -124, 70, 96, 30, -34, 56, -22, -80],
  // lifted by the chin with everything else hanging from it
  up: [-32, -66, -44, -30, -88, -62, -16, -58, 14, -66, -48],
  // folded in half, hands and feet trailing after the belly
  mid: [58, 34, 74, 82, 62, 74, 84, 66, 68, 48, -26],
  // the feet go up where the head was
  trip: [2, 34, 118, 146, -104, -78, 74, 58, 46, 18, -92],
};
/** The pose of a body on its way through the air. It opens out again as it comes down, to land like everybody does. */
export function flung(p: Pose, how: Struck, vy: number): Pose {
  const to = FLUNG[how];
  if (!to) return p;
  const down = clamp((vy + 1) / 10);
  return p.map((v, i) => {
    if (i >= to.length) return v;
    // the arms go round the way that is shorter from where they will be
    const by = to[i] - v;
    return v + (i > 1 && i < 6 ? by - 360 * Math.round(by / 360) : by) * (1 - down);
  });
}
/** How far each strength of blow bends them, from the force that it has. */
export const bent = (force: number) => clamp(0.4 + force * 0.85, 0.4, 1.2);
/** A body that has just been struck. `rest` is how it stood. */
export function struck(rest: Pose, how: Struck, by: number): Pose {
  return rest.map((v, i) => (i in STRUCK[how] ? v + (STRUCK[how][i] - v) * by : v));
}

/** What goes on moving in the air, when it is rising: the trunk opens and folds, the arms float up as the body drops
 *  away from under them, and the legs pass each other. */
const DRIFT = [-9, -8, -26, -34, -20, -30, 20, 6, -18, 14];
/**
 * A jump from its middle, tucked pose. The legs push off long, fold on the way up and reach for the floor on the way
 * down, and the arms are thrown up and then held out for balance. `vy` is up when negative, `ahead` is 1 when jumping
 * forwards and -1 back.
 */
export function leap(tuck: Pose, t: number, vy: number, ahead: number): Pose {
  const off = clamp(1 - t / 6),
    fall = clamp((vy - 3) / 10),
    lean = ahead * (7 + 5 * off),
    // from 1 on the way up to -1 on the way down. It never waits, so neither do they
    rise = clamp(-vy / 16, -1, 1);
  return tuck.map((v, i) => {
    const push = [2, -8, 118, 150, 96, 138, -14 - ahead * 8, -30 - ahead * 6, 10 - ahead * 8, -16][i] ?? v,
      reach = [14, 14, 62, 104, -34, 22, 2, -34, 40, -12][i] ?? v;
    return v + (push - v) * off * 0.85 + (reach - v) * fall * 0.8 + (i ? 0 : lean) + (DRIFT[i] ?? 0) * rise;
  });
}

/** Knocked through the air: the body tips over as it goes, and the arms and legs trail behind it,
 *  as much as they are `slack`. */
export function tumble(p: Pose, vx: number, vy: number, face: number, slack = 1): Pose {
  const speed = Math.hypot(vx, vy),
    rot = p[10] - clamp(vy * 1.5, -24, 24),
    // the way they came from, as an angle on the body
    behind = Math.atan2(-vx * face, -vy) / rad + rot,
    drag = clamp(speed / 22) * 0.55 * slack;
  return p.map((v, i) => {
    if (i === 10) return rot;
    if (i < 2 || i > 9) return v;
    const near = i === 2 || i === 3 || i === 6 || i === 7,
      to = behind + (near ? -1 : 1) * (i < 6 ? 34 : 14),
      by = to - v;
    return v + (by - 360 * Math.round(by / 360)) * drag * (i < 6 ? 1 : 0.6);
  });
}

/** Flat on their back with less than `long` of floor behind them: propped up against whatever is in the way. */
export function prop(p: Pose, room: number, long: number): Pose {
  return room >= long ? p : sit(p, Math.acos(clamp(room / long, 0.12)) / rad);
}
/** On their back, with everything above the hips lifted this many degrees. */
export function sit(p: Pose, up: number): Pose {
  const q = [...p];
  q[0] += up;
  // the chin sinks on to the chest, and the arms hang down beside the body on to the floor
  q[1] += up * 0.35;
  [14, 40, 4, 26].forEach((hang, i) => {
    const by = hang + p[10] - q[i + 2];
    q[i + 2] += (by - 360 * Math.round(by / 360)) * clamp(up / 60);
  });
  return q;
}

/** How many degrees something that lies on the floor has to be lifted to rest on a thing or against it. It is `long`, the
 *  thing is `high`, and its near side is `gap` away from the end that stays down. */
export function drape(gap: number, high: number, long: number): number {
  if (gap >= long) return 0;
  const to = Math.max(gap, long * 0.35);
  return Math.min(Math.acos(to / long), Math.atan2(high, to)) / rad;
}
/** On their back, with their legs lifted this many degrees. If they hang over an edge, the shins lie down on it. */
export const legsUp = (p: Pose, up: number, over: boolean): Pose =>
  p.map((v, i) => (i === 6 || i === 8 ? v + up : i === 7 || i === 9 ? v + up * (over ? 0.2 : 1) : v));

/** Turn a limb that starts `y` above the floor up until neither of its joints is in the floor.
 *  `turned` is how far the whole body is. */
export function clear(
  a: number,
  b: number,
  y: number,
  long: [number, number],
  turned: number,
): [number, number] {
  const REST = 7,
    lay = (v: number, from: number, len: number): number => {
      const w = v - turned,
        // the lowest a part this long may point, from there
        low = Math.acos(clamp((from - REST) / len, -1, 1)) / rad,
        at = w - 360 * Math.round(w / 360);
      return Math.abs(at) < low ? v + (at < 0 ? -low : low) - at : v;
    },
    up = lay(a, y, long[0]);
  return [up, lay(b, y - Math.cos((up - turned) * rad) * long[0], long[1])];
}

/** How many degrees an arm can be bent the wrong way, which is a straight arm with some life in it. */
const STRAIGHT = 8;
/** No elbow bends backwards. One that would is straightened, and the hand stays on the line it was on. */
export function elbows(p: Pose): Pose {
  const q = [...p];
  for (const i of [2, 4]) {
    // from 100 the wrong way it is an arm folded right up, and not one that is broken
    const bent = ((((p[i + 1] - p[i] + 100) % 360) + 360) % 360) - 100,
      over = -STRAIGHT - bent;
    if (over <= 0) continue;
    // folded further than any arm goes, there is no way back that doesn't jump, so that it fades out
    const by = (over * Math.min(1, (100 + bent) / 30)) / 2;
    q[i] -= by;
    q[i + 1] += by;
  }
  return q;
}
