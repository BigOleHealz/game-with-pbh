// Where feet are. A foot on the floor stays where it was put down until the body has moved so far that it has to take a
// step, and the legs bend to reach it. Nothing here affects the rules of a fight.
import { rad } from './rig.ts';

/** How somebody walks. Lengths are in world units: a 3D fighter's legs are about 160 long. */
export interface Gait {
  /** How far they get with one step of each foot. */
  stride: number;
  /** The part of that time a foot spends on the floor. Below 0.5 there are moments with neither foot down. */
  duty: number;
  /** How far apart the feet are kept, front to back. With enough of it the feet never pass each other. */
  apart: number;
  /** How far apart they are from side to side. */
  wide: number;
  /** How high a foot is swung, and how far its heel comes up behind it, in degrees. */
  lift: number;
  heel: number;
  /** How far the hips drop on to each foot, tip from side to side and turn with the legs. */
  bob: number;
  tip: number;
  turn: number;
  /** How far the arms swing, and how much the head nods in time. */
  arms: number;
  nod: number;
}

export interface Foot {
  /** Where the ankle is: along the floor, above where it is when the foot stands flat, and towards the viewer. */
  x: number;
  up: number;
  z: number;
  /** Degrees. Above 0 the heel is up and the foot turns about its ball, below 0 the toes are. */
  pitch: number;
  /** How far the foot is held to that place, and not where the pose has it, from 0 to 1. */
  k: number;
}
/** Where a pose would have a foot. */
export interface Spot {
  x: number;
  up: number;
}

export interface Ground {
  x: number;
  vx: number;
  face: number;
  /** How much of its speed the body keeps from one frame to the next, to tell where it will stop. */
  keep: number;
  /** Feet go on the floor at all. */
  on: boolean;
  /** 1 walks forwards and -1 backwards. */
  walk: -1 | 0 | 1;
  /** Where the pose that they are on their way to wants each foot, and where the pose they are in has it. */
  want: [Spot, Spot];
  now: [Spot, Spot];
  /** Kept off the floor, whatever the pose says: a foot that is kicking. */
  busy?: number;
  /** Frames a step takes, and how far a foot may be from where it should before it takes one. */
  quick: number;
  slack: number;
  /** No time to put one foot down before lifting the other. */
  hurry: boolean;
  /** How much a standing foot is dragged along with the body. */
  drag: number;
}

/** How far something gets in n frames when it keeps this much of its speed every frame. */
export const coast = (vx: number, keep: number, n: number) =>
  keep >= 1 ? vx * n : (vx * keep * (1 - keep ** n)) / (1 - keep);
const smooth = (t: number) => t * t * (3 - 2 * t),
  frac = (v: number) => v - Math.floor(v),
  hill = (t: number) => Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);

/** A pose that has a foot higher than this means it to be in the air. */
const RAISED = 34;
/** The first step of a walk starts part of the way through, so that nobody waits for it. */
const HEAD_START = 0.7;

interface Step {
  t: number;
  n: number;
  from: Spot;
  /** Where it was last going to land. */
  to?: number;
  /** Where in the swing of a walk it began. */
  since: number;
}

export class Footwork {
  feet: [Foot, Foot];
  /** The walk's own clock: whole numbers are when the near foot lands. */
  beat = 0;
  /** How much of a walk this is, for whatever moves in time with it. */
  pace = 0;
  private gait: Gait;
  private steps: [Step | null, Step | null] = [null, null];
  private free: [boolean, boolean] = [true, true];
  private off: [Spot, Spot] = [
    { x: 0, up: 0 },
    { x: 0, up: 0 },
  ];
  private was = NaN;
  private walking = 0;

  constructor(gait: Gait) {
    this.gait = gait;
    this.feet = [1, -1].map((side) => ({ x: 0, up: 0, z: side * gait.wide, pitch: 0, k: 0 })) as [Foot, Foot];
  }
  /** Turned round on the spot: the near foot is now the far one. */
  swap() {
    for (const a of [this.feet, this.steps, this.free, this.off] as unknown[][]) a.reverse();
    this.beat += 0.5;
  }
  /** Start again from the pose, wherever that is. */
  lose() {
    this.was = NaN;
  }
  /** Whether a foot is standing on the floor. */
  down(i: number) {
    return !this.free[i] && !this.steps[i];
  }

  update(g: Ground) {
    const { feet, gait } = this;
    // somewhere else entirely: start again from the pose
    if (!(Math.abs(g.x - this.was) < 70)) this.settle(g);
    this.was = g.x;
    this.pace += ((g.on && g.walk ? 1 : 0) - this.pace) * 0.2;
    const fresh = g.on && g.walk !== this.walking;
    this.walking = g.on ? g.walk : 0;
    if (this.walking) this.stride(g, fresh);
    else for (const i of [0, 1] as const) this.stand(g, i);
    feet.forEach((f, i) => {
      if (this.free[i]) {
        const o = this.off[i];
        o.x *= 0.62;
        o.up *= 0.62;
        f.x = g.now[i].x + o.x;
        f.up = g.now[i].up + o.up;
        f.k *= 0.68;
      } else f.k += (1 - f.k) * 0.4;
      f.z += ((i ? -1 : 1) * gait.wide - f.z) * 0.22;
    });
  }
  private settle(g: Ground) {
    this.walking = 0;
    this.feet.forEach((f, i) => {
      this.steps[i] = null;
      this.free[i] = !g.on;
      this.off[i] = { x: 0, up: 0 };
      f.x = (g.on ? g.want : g.now)[i].x;
      f.up = g.on ? 0 : g.now[i].up;
      f.pitch = 0;
      f.k = g.on ? 1 : 0;
    });
  }
  private begin(i: number, n: number, since = 0) {
    const { x, up } = this.feet[i];
    this.steps[i] = { t: 0, n: Math.max(1, Math.round(n)), from: { x, up }, since };
    this.free[i] = false;
  }
  private release(g: Ground, i: number) {
    if (this.free[i]) return;
    const f = this.feet[i];
    this.free[i] = true;
    this.steps[i] = null;
    this.off[i] = { x: f.x - g.now[i].x, up: f.up - g.now[i].up };
  }

  /** Anything but walking: stand, and step when the stance has moved too far away. */
  private stand(g: Ground, i: 0 | 1) {
    const f = this.feet[i],
      other = i ? 0 : 1,
      raised = !g.on || g.busy === i || g.want[i].up > RAISED;
    if (raised) return this.release(g, i);
    // coming down: there is no time for more than one short step
    if (this.free[i]) this.begin(i, Math.min(g.quick, 1 + f.up / 9));
    // caught in the middle of a stride
    if (this.steps[i]?.since) this.begin(i, g.quick);
    let s = this.steps[i];
    if (!s) {
      f.x += g.vx * g.drag;
      f.up = 0;
      const gap = Math.abs(g.want[i].x + coast(g.vx, g.keep, g.quick) - f.x),
        first = Math.abs(g.want[other].x - this.feet[other].x) * 0.98 <= gap;
      // one foot after the other, unless there is a hurry. Whichever is further off goes first
      if (gap > g.slack && (this.steps[other] ? g.hurry || gap > 95 : first || gap > g.slack * 2))
        this.begin(i, g.quick);
      s = this.steps[i];
      if (!s) return;
    }
    const land = () => g.want[i].x + coast(g.vx, g.keep, Math.max(0, s!.n - s!.t - 1));
    // sent somewhere else while in the air: a new step from here, or the foot would be there at once
    if (s.to !== undefined && Math.abs(land() - s.to) > 18) {
      this.begin(i, Math.max(4, g.quick));
      s = this.steps[i]!;
    }
    const to = (s.to = land());
    s.t++;
    const v = Math.min(1, s.t / s.n),
      far = Math.abs(to - s.from.x),
      // with the other foot off the floor as well this one only skims it, or they would seem to float
      high = this.down(other) ? Math.min(13, 4 + far * 0.13) : 3.5;
    f.x = s.from.x + (to - s.from.x) * smooth(v);
    f.up = s.from.up * (1 - smooth(v)) + high * hill(v);
    if (v >= 1) this.steps[i] = null;
  }

  /** Walking: each foot stands for its part of the time and swings for the rest, so that neither ever slides. */
  private stride(g: Ground, fresh: boolean) {
    const { stride, duty, apart, lift } = this.gait,
      speed = Math.max(0.01, Math.abs(g.vx)) / stride,
      air = 1 - duty;
    // whichever foot leads the way goes first
    if (fresh) {
      this.beat = g.walk > 0 ? duty + air * HEAD_START - 0.5 : duty + air * (1 - HEAD_START);
      this.steps = this.steps.map((s) => (s?.since ? null : s)) as typeof this.steps;
    } else this.beat += g.walk * speed;
    for (const i of [0, 1] as const) {
      const f = this.feet[i],
        u = frac(this.beat + i * 0.5),
        ahead = (i ? 0.5 : -0.5) * apart;
      if (u < duty) {
        // in the air from something else: straight down with it
        if (this.free[i] || (f.up > 2 && !this.steps[i])) this.begin(i, 4);
        const s = this.steps[i];
        if (!s) continue;
        if (!s.since && s.t++ < s.n) f.up = s.from.up * (1 - Math.min(1, s.t / s.n));
        else {
          this.steps[i] = null;
          f.up = 0;
        }
        continue;
      }
      const v = g.walk > 0 ? (u - duty) / air : 1 - (u - duty) / air;
      if (!this.steps[i]?.since) this.begin(i, 1, Math.max(0.001, Math.min(0.9, v)));
      const s = this.steps[i]!,
        part = smooth(Math.max(0, (v - s.since) / (1 - s.since))),
        to = g.x + (g.vx * (1 - v) * air) / speed + g.face * (ahead + (g.walk * stride * duty) / 2);
      f.x = s.from.x + (to - s.from.x) * part;
      f.up = s.from.up * (1 - part) + lift * hill(v ** 0.8);
    }
  }
  /** What a walk does to the heel of a foot: up as it leaves, and the toes up as it lands. Backwards, the toes come first. */
  roll(i: number): number {
    if (!this.walking) return 0;
    const { duty, heel } = this.gait,
      u = frac(this.beat + i * 0.5);
    if (this.walking < 0)
      return u < duty
        ? heel * 0.5 * smooth(Math.max(0, 1 - u / 0.14))
        : heel * 0.4 * hill((u - duty) / (1 - duty));
    if (u < duty) {
      const s = u / duty;
      return s < 0.14 ? -heel * 0.55 * (1 - s / 0.14) : heel * smooth(Math.max(0, (s - 0.62) / 0.38));
    }
    const v = (u - duty) / (1 - duty);
    return v < 0.6 ? heel * (1 - smooth(v / 0.6)) : -heel * 0.55 * smooth((v - 0.6) / 0.4);
  }
}

/** From the ankle to the ball of the foot, forwards and down. */
const BALL = 28,
  SOLE = 13;
/** Where the ankle of a foot is, which comes up and forwards when the foot tips on to its ball. */
export const ankle = (f: Foot, face: number): Spot => {
  const p = Math.max(0, f.pitch) * rad;
  return {
    x: f.x + face * (BALL * (1 - Math.cos(p)) + SOLE * Math.sin(p)),
    up: f.up + BALL * Math.sin(p) - SOLE * (1 - Math.cos(p)),
  };
};

/** Angles for a thigh and a shin that put the ankle `ahead` of and `below` the hip, with the knee to the front. */
export function bend(ahead: number, below: number, thigh: number, shin: number): [number, number] {
  const len = Math.max(Math.abs(thigh - shin) + 4, Math.min(thigh + shin - 0.5, Math.hypot(ahead, below))),
    way = Math.atan2(ahead, below),
    a = way + Math.acos((thigh * thigh + len * len - shin * shin) / (2 * thigh * len)),
    x = Math.sin(way) * len - Math.sin(a) * thigh,
    y = Math.cos(way) * len - Math.cos(a) * thigh;
  return [a / rad, Math.atan2(x, y) / rad];
}
