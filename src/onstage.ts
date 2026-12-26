// How a fighter comes on before the first round, and what they do with a match they have won. entrances.ts and
// triumphs.ts say what everyone does, and this works out where that puts them. Nothing here touches the rules.
import type { Extra } from './acting.ts';
import type { Sound } from './audio.ts';
import type { FighterView } from './fighterView.ts';
import type { Fx } from './fx.ts';
import type { Pose } from './poses.ts';
import type { Pt } from './rig.ts';
import type { Fighter } from './sim.ts';
import type { Angle } from './ultimates/show.ts';
import type { Placed } from './world/props.ts';

/** Until this tick they go to `x`, in a straight line. Every x is counted from where they belong, and up is ahead. */
export interface Leg {
  until: number;
  x: number;
  /** On foot. Otherwise they are carried there. */
  walk?: boolean;
  /** Where that is off the floor, with y down as everywhere. */
  y?: number;
  /** How high they jump on the way. */
  hop?: number;
  /** Not that they noticed: they keep their pose in the air. */
  limp?: boolean;
  /** Turned round, with their back to where they are supposed to look. */
  back?: boolean;
}
/** Poses in order. Without a pose they walk, jump or stand as they would in a fight, but with this face. */
export type Beats = [until: number, pose: Pose | null, rate: number, extra?: Extra][];

/** What there is to work with on one tick. */
export interface Hand {
  fx: Fx;
  snd: Sound;
  v: FighterView;
  f: Fighter;
  /** Where they belong, and which way is ahead. */
  home: number;
  dir: number;
  shake(by: number): void;
  wave(at: Pt, power: number): void;
  flash(power: number, colour: [number, number, number]): void;
}
export interface Turn {
  /** Ticks. The last pose is held for as long as anyone looks. */
  ends: number;
  beats: Beats;
  /** They stay where they are without these. */
  legs?: Leg[];
  /** Nobody is there until this tick. */
  from?: number;
  /** As in Act: the sword goes home, and may come out again. */
  sheathe?: [from: number, home: number, out?: number][];
  /** When they say their line. */
  says?: number;
  shots: Angle[];
  /** How much of the floor this takes on both sides of them, if it can't be done on top of a huge body. */
  room?: number;
  /** How far from a wall it has to be, when the wall would be in the way of it or of the camera. */
  off?: number;
  /** Solid props on tick n. */
  set?(n: number, at: Site): Placed[];
  cues?: [at: number, go: (q: Hand) => void][];
}
/** Where a turn takes place, for its props. */
export interface Site extends Pick<Hand, 'v' | 'home' | 'dir'> {
  /** From places counted from home, as for legs, to those of the world. Things made along x point ahead. */
  on(p: Placed): Placed;
}

export const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** 0 before `a`, 1 after `b`, and smooth in between. */
export const ramp = (n: number, a: number, b: number) => {
  const k = clamp((n - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Thrown at `from`: how far it has got after n ticks, with y down. */
export const flung = (from: Pt, vx: number, vy: number, n: number, pull = 0.7): Pt => ({
  x: from.x + vx * n,
  y: from.y + vy * n + (pull * n * n) / 2,
});

/** Where someone is on tick n of their turn, counted from home. */
export function whereabouts({ legs = [], from = 0 }: Pick<Turn, 'legs' | 'from'>, n: number) {
  let start = 0,
    was = { x: legs[0]?.x ?? 0, y: legs[0]?.y ?? 0 };
  const gone = n < from;
  for (const { until, x, y = 0, hop = 0, walk = false, limp, back = false } of legs) {
    if (n < until) {
      const long = until - start,
        k = (n - start) / long,
        // up and down again, on top of the way there
        high = hop * 4 * k * (1 - k);
      return {
        x: was.x + (x - was.x) * k,
        y: was.y + (y - was.y) * k - high,
        vx: (x - was.x) / long,
        vy: (y - was.y - hop * 4 * (1 - 2 * k)) / long,
        walk,
        hop: !!hop && !limp,
        back,
        gone,
      };
    }
    was = { x, y };
    start = until;
  }
  const back = legs.at(-1)?.back ?? false;
  return { ...was, vx: 0, vy: 0, walk: false, hop: false, back, gone };
}

export const site = (v: FighterView, home: number, dir: number): Site => ({
  v,
  home,
  dir,
  on: (p) => ({
    ...p,
    x: home + dir * p.x,
    ry: dir > 0 ? p.ry : Math.PI - (p.ry ?? 0),
  }),
});

/** Put a fighter where their turn has them on tick n. */
export function placed(f: Fighter, turn: Turn, n: number, home: number, dir: number, still: Fighter['st']) {
  const at = whereabouts(turn, n),
    st = at.walk ? 'walk' : at.hop ? 'jump' : still;
  if (f.st !== st) {
    f.st = st;
    f.t = 0;
  }
  f.x = home + dir * at.x;
  f.y = at.y;
  f.vx = dir * at.vx;
  f.vy = at.vy;
  f.face = (at.back ? -dir : dir) as Fighter['face'];
  f.hidden = at.gone;
}
