// How fighters act: what their faces show, how a blow is thrown with weight, and their little performances.
// Nothing here affects the rules of a fight.
import type { Fighter, Phase, Sim } from './sim.ts';
import type { Gait } from './footwork.ts';
import type { Shape } from './hands.ts';
import type { Atk, Pose } from './poses.ts';
import { clamp } from './rig.ts';

export type Expr =
  'cool' | 'strain' | 'hurt' | 'rage' | 'dead' | 'smug' | 'terror' | 'asleep' | 'yawn' | Passing;
/** Faces that last a moment, on the way from one of the others to the next. */
type Passing =
  /** Teeth together, about to hit someone. */
  | 'set'
  /** A small blow: teeth, a wrinkled nose, and one eye that has seen enough. */
  | 'wince'
  /** All the air knocked out of them. */
  | 'gasp'
  /** Screaming, with everything squeezed shut around it. */
  | 'agony'
  /** What they think of whoever just did that. Everyone has their own. */
  | 'stung'
  /** Hurt too much to scream any more. */
  | 'fading';

/** The muscles of a face. All of them are 0 at rest, which is the face as the model or drawing has it. */
export interface Face {
  /** Inner ends of the eyebrows: 1 is up in fear, -1 down in anger. */
  brow: number;
  /** Outer ends of the eyebrows. */
  arch: number;
  /** -1 shuts the eyes, 1 opens them as wide as they go. */
  lids: number;
  /** 1 rolls the eyes back until only the whites show. */
  roll: number;
  /** How far the mouth is open, and how much of it is clenched teeth. */
  open: number;
  bite: number;
  /** Corners of the mouth, up or down: the one nearer the viewer, and the other. */
  near: number;
  far: number;
  /** 1 pulls the mouth wide, -1 makes it round. */
  wide: number;
  /** Cheeks pushed up against the eyes, which crow's feet and the folds under them come from. */
  squint: number;
  /** The nose wrinkled and the upper lip drawn up beside it. */
  sneer: number;
  /** The eyebrow nearer the viewer up, and the other one down. */
  tilt: number;
  /** 1 shuts the eye nearer the viewer, -1 the other. */
  wink: number;
  /** Blood in the face: 1 is red, -1 is pale. */
  flush: number;
}
const face = (f: Partial<Face> = {}): Face => ({
  brow: 0,
  arch: 0,
  lids: 0,
  roll: 0,
  open: 0,
  bite: 0,
  near: 0,
  far: 0,
  wide: 0,
  squint: 0,
  sneer: 0,
  tilt: 0,
  wink: 0,
  flush: 0,
  ...f,
});
export const FACES: Record<Expr, Face> = {
  cool: face(),
  strain: face({
    brow: -0.75,
    arch: -0.2,
    lids: -0.3,
    open: 0.4,
    bite: 1,
    near: -0.25,
    far: -0.35,
    wide: 0.8,
    squint: 0.6,
    sneer: 0.7,
    flush: 0.4,
  }),
  hurt: face({
    brow: 0.3,
    arch: -0.6,
    lids: -1,
    open: 0.75,
    bite: 0.7,
    near: -0.6,
    far: -0.7,
    wide: 0.9,
    squint: 0.9,
    sneer: 0.6,
    flush: 0.4,
  }),
  rage: face({
    brow: -1,
    arch: 0.45,
    lids: 0.25,
    open: 1.25,
    bite: 0.45,
    near: -0.1,
    far: -0.2,
    wide: 0.6,
    squint: 0.3,
    sneer: 0.9,
    flush: 0.6,
  }),
  dead: face({
    brow: 0.5,
    arch: -0.3,
    lids: -0.3,
    roll: 1,
    open: 0.6,
    near: -0.4,
    far: -0.5,
    wide: -0.2,
    flush: -0.9,
  }),
  smug: face({ brow: -0.25, arch: 0.5, lids: -0.35, near: 1, far: 0.25, wide: 0.5, squint: 0.4, tilt: 0.5 }),
  terror: face({ brow: 1, arch: 0.35, lids: 1, open: 0.95, near: -0.8, far: -0.8, wide: 0.15, flush: -0.8 }),
  asleep: face({ brow: 0.2, lids: -1, open: 0.22, wide: -0.5 }),
  yawn: face({ brow: 0.8, arch: 0.2, lids: -1, open: 1.4, wide: -0.7, squint: 0.4 }),
  set: face({
    brow: -0.85,
    arch: 0.1,
    lids: -0.3,
    near: -0.3,
    far: -0.4,
    wide: 0.15,
    squint: 0.35,
    sneer: 0.25,
  }),
  wince: face({
    brow: -0.4,
    arch: -0.5,
    lids: -0.5,
    open: 0.35,
    bite: 1,
    near: 0.2,
    far: -0.6,
    wide: 0.9,
    squint: 1,
    sneer: 0.9,
    wink: 0.6,
    flush: 0.2,
  }),
  gasp: face({ brow: 0.8, arch: 0.3, lids: 0.7, open: 1.1, near: -0.3, far: -0.3, wide: -0.9, flush: 0.5 }),
  agony: face({
    brow: 0.75,
    arch: -0.7,
    lids: -1,
    open: 1.6,
    bite: 0.55,
    near: -0.5,
    far: -0.6,
    wide: 0.75,
    squint: 1,
    sneer: 0.8,
    flush: 0.8,
  }),
  stung: face({ brow: -0.7, lids: -0.3, near: -0.4, far: -0.5, squint: 0.3, sneer: 0.4, flush: 0.2 }),
  fading: face({
    brow: 0.8,
    arch: -0.5,
    lids: -0.55,
    roll: 0.3,
    open: 0.55,
    near: -0.6,
    far: -0.8,
    wide: -0.1,
    flush: -1,
  }),
};
export const blend = (a: Face, b: Face, k: number): Face => {
  const out = { ...a };
  for (const m of Object.keys(a) as (keyof Face)[]) out[m] += (b[m] - a[m]) * k;
  return out;
};

/** What goes with a pose. */
export interface Extra {
  face?: Expr;
  /** A hand laid on their own head: 0 is the near one, 1 the far one. Then how far ahead of the middle of the
   *  head, how far above it, and how far towards the viewer. */
  touch?: [hand: 0 | 1, ahead: number, up: number, out: number];
  /** 1 is a clenched fist, 0 an open hand. Only 3D fighters have a use for it. */
  fist?: number;
  /** A shape for both hands, or for the near and the far one. */
  hands?: Shape | [near: Shape, far: Shape];
}
/** Poses in order, each with the frame it lasts until and how fast to blend into it. */
export type Act = [until: number, pose: Pose, rate: number, extra?: Extra][];

/** How far the upper arm and the forearm of the near and the far arm point away from the body to the side, in degrees.
 *  A pose only says how they lie seen from the side. A minus brings a forearm back in front of the body. */
export type Flare = [upNear: number, foreNear: number, upFar: number, foreFar: number];

/** How a body that waits keeps itself loose. Angles in degrees. */
export interface Rhythm {
  /** How far through a beat they get in each frame, in radians. */
  beat: number;
  /** How far the knees give on each one. */
  sink: number;
  /** How far the hips go forwards and back over the feet, once in two beats. */
  shift: number;
  /** How far the shoulders rock. */
  lean: number;
  /** How far the hands circle. */
  hands: number;
}
/** What a rhythm adds to a pose, `at` radians into it. It starts from the knees, and the hands come last. */
export function sway(at: number, { sink, shift, lean, hands }: Rhythm): Pose {
  const down = (1 - Math.cos(at)) / 2,
    over = Math.sin(at / 2) * shift,
    late = (by: number, half = 1) => Math.sin(at * half - by);
  return [
    late(0.6) * lean + late(0.5, 0.5) * lean * 0.7,
    -late(1.1) * lean * 0.8,
    // the elbows go up and down and the hands go round, near and far not quite together
    late(1) * hands * 0.7,
    late(1.9) * hands,
    late(1.7) * hands * 0.6,
    late(2.7) * hands,
    down * sink + over,
    -down * sink * 1.3 + over,
    -down * sink * 0.6 + over,
    -down * sink * 1.3 + over,
    0,
    late(2, 0.5) * hands * 0.6,
  ];
}

/** Something a face does by itself now and then. */
export interface Habit {
  /** Frames from one time to the next, and how many it takes. */
  every: number;
  lasts: number;
  /** What it adds, at most. */
  by: Partial<Face>;
  /** How many times it goes there and back. */
  times?: number;
}
/** How much of a habit shows on frame t. */
export function habitual(t: number, { every, lasts, times = 1 }: Habit) {
  const n = t % every;
  return n < lasts
    ? Math.sin((n / lasts) * Math.PI * times) ** 2 * (times > 1 ? Math.sin((n / lasts) * Math.PI) ** 0.5 : 1)
    : 0;
}
/** How far a face shakes: the jaw, the lips and the eyebrows. Any other is only never quite still. */
const NERVES: Partial<Record<Expr, [jaw: number, lips: number, brows: number, speed: number]>> = {
  terror: [0.12, 0.2, 0.14, 1.3],
  agony: [0.2, 0.14, 0.2, 0.9],
  fading: [0.09, 0.12, 0.08, 0.35],
  rage: [0.12, 0.08, 0.1, 0.8],
  hurt: [0.08, 0.14, 0.14, 0.7],
  wince: [0.05, 0.12, 0.12, 0.8],
  strain: [0.04, 0.12, 0.1, 1.1],
  asleep: [0.05, 0, 0, 0.05],
  dead: [0, 0, 0, 0],
};
/** What is alive in a face that holds an expression, on frame t. `f` is changed. */
export function quiver(f: Face, e: Expr, t: number) {
  const [jaw, lips, brows, speed] = NERVES[e] ?? [0, 0.07, 0.12, 0.045],
    // three that never fall together, so that it doesn't repeat itself
    w = (n: number) => (Math.sin(t * speed + n * 2.1) + Math.sin(t * speed * 1.62 + n * 4.7)) / 2;
  f.open = Math.max(0, f.open + w(0) * jaw);
  f.wide += w(1) * lips;
  f.near += w(2) * lips;
  f.far += w(3) * lips;
  f.brow += w(4) * brows;
  f.arch += w(5) * brows * 0.7;
  if (e === 'agony' || e === 'rage') f.squint += w(6) * 0.15;
}

/** The things a fighter does that nobody else would. */
export interface Acting {
  /** What their face does when nothing is happening. */
  habit?: Habit;
  /** Where their elbows and hands are when they stand ready. */
  guard?: Flare;
  /** Breathing while they stand and wait: how fast, and what it moves. */
  breath: { speed: number; by: Pose };
  /** The rhythm in which they keep moving while they hold any pose. */
  stance: Rhythm;
  /** Now and then, when nobody is near. Also as a round begins. */
  fidget: Act;
  /** Having won. The last `again` frames repeat for as long as they are on screen. */
  win: Act;
  again: number;
  /** Beaten, on the floor. */
  loss: Act;
  /** From flat on their back to their feet, in the 20 frames that the rules give them. */
  rise?: Act;
  /** How far their hips come up in one frame while they do, at most, if they are quicker about it than most. */
  spring?: number;
  /** Beaten but still on their feet, waiting for the end. */
  beg: Pose;
  /** How they walk. With one, their feet stay where they are put and they jump, turn and fall as src/motion.ts and
   *  src/footwork.ts have it. */
  gait?: Gait;
}

/** The beat of an act on frame n, or nothing once it is over. */
export const beatOf = (act: Act, n: number) => act.find(([until]) => n < until);
/** The same for an act whose last frames repeat. */
export function looped(act: Act, n: number, again: number) {
  const end = act[act.length - 1][0];
  return beatOf(act, n < end ? n : end - again + ((n - end) % again))!;
}

/** A pose further along the way from a to b than b is. The first six angles are the body and arms. */
export const beyond = (a: Pose, b: Pose, arms: number, legs = 0): Pose =>
  b.map((v, i) => (i < 6 ? v + (v - a[i]) * arms : i < 10 ? v + (v - a[i]) * legs : v));

/** What a blow needs to know about its move. */
interface Timing {
  s: number;
  a: number;
  r: number;
  parry?: boolean;
  rest?: unknown;
  duck?: number;
}
/** Frames before contact at which the legs and hips of a blow set off. The shoulders and the arm follow. */
export const LEAD = 4;
/** Lying down, or standing and waiting to be hit, is not a swing. */
const waits = (m: Timing) => !!(m.parry || m.rest || m.duck);
/** Frames in which a blow crosses from its wind-up to its target. */
export const crossing = (m: Timing, big: boolean) => (big && m.s >= 7 ? 3 : m.s > 4 ? 2 : 1);
/** How late each part of the body joins in: the legs drive, the trunk comes round, and the forearm whips out last.
 *  Lean, head, two arms of two parts, two legs of two, the turn of the whole body, and the weapon. */
const LATE = [1.05, 1.3, 1.45, 1.9, 1.45, 1.9, 0.8, 1, 0.8, 1, 1.1, 1.7];

/**
 * The pose of a blow up to the end of its contact, on frame t. It leaves `from` gently, goes on coiling until it lets
 * go, and arrives on the frame that the rules say it does. `since` is the frame on which they were in `from`.
 */
export function swing(t: number, m: Timing, a: Atk, from: Pose, big: boolean, since = 0): Pose {
  const n = crossing(m, big),
    off = m.s - n,
    // further back than it is drawn, for whoever has the time. Someone lying down has nowhere to go
    far = big && !waits(m) && !a.wind[10] && !a.hit[10] ? 0.2 : 0,
    coiled = beyond(from, a.wind, far);
  if (t < off) {
    const u = clamp((t - since + 1) / Math.max(1, off - since)),
      // the last of it comes slowly, but it does come
      k = ease(u ** 0.8) * 0.88 + u * 0.12;
    return from.map((v, i) => v + (coiled[i] - v) * k);
  }
  if (t < m.s) {
    const u = (t - off + 1) / (n + 1);
    return coiled.map((v, i) => v + (a.hit[i] - v) * u ** LATE[i]);
  }
  // it doesn't stop dead: most of what is left goes in a frame or two, and the rest for as long as the contact lasts
  const on = t - m.s;
  return waits(m)
    ? goad(t - m.s, a)
    : beyond(a.wind, a.hit, 0.06 * (1 - 0.5 ** on) + 0.006 * on, 0.03 * (1 - 0.5 ** on));
}
/** Where someone who waits to be hit is, `on` frames into it. */
export function goad(on: number, { hit, goad }: Atk): Pose {
  if (!goad) return hit;
  const [every, to] = goad,
    k = (1 - Math.cos((on / every) * Math.PI * 2)) / 2;
  // the hand flicks after the arm, and the head after both
  return hit.map((v, i) => v + (to[i] - v) * (i === 3 || i === 5 ? k ** 1.6 : i === 1 ? k ** 1.3 : k));
}
/** What becomes of a blow after its contact, or nothing once the arm is on its way back. Heavy ones carry on past the
 *  target. */
export function strike(t: number, m: Timing, a: Atk, from: Pose, big: boolean): [Pose, number] | null {
  if (t >= m.s + m.a + m.r * 0.45) return null;
  const turned = !!a.wind[10] || !!a.hit[10],
    past = a.follow ?? (waits(m) || turned ? a.hit : beyond(a.wind, a.hit, big ? 0.16 : 0.08, 0.06));
  if (waits(m) || turned) return [past, 0.35];
  // nothing stops at the end of its way: elbows and knees fold at once, and draw the rest home after them
  const k = ease((t - m.s - m.a) / (m.r * 0.45));
  return [past.map((v, i) => v + (from[i] - v) * k * (i > 1 && i < 10 && i % 2 ? 0.95 : 0.5)), 0.32];
}
const ease = (k: number) => k * k * (3 - 2 * k);

const ASIDE: Flare = [9, 3.6, 9, 3.6];
/** Which arm does the work in a blow: 0 is the near one, 1 the far one. */
export const working = ({ wind, hit }: Atk) => {
  const [near, far] = [2, 4].map((i) => Math.abs(hit[i] - wind[i]) + Math.abs(hit[i + 1] - wind[i + 1]));
  return near >= far ? 0 : 1;
};
/** Where the elbows go in a blow: out as the arm is drawn back, in behind the fist, and round in an arc on its way home. */
export function swung(t: number, m: Timing, a: Atk, guard: Flare, big: boolean): Flare {
  const to: Flare = [...guard],
    n = working(a) * 2,
    k = clamp((t - m.s - m.a) / (m.r * 0.6));
  [to[n], to[n + 1]] =
    t < m.s - crossing(m, big)
      ? [big ? 46 : 26, big ? 14 : 4]
      : t < m.s + m.a
        ? [6, 0]
        : [36 + (guard[n] - 36) * k, -14 + (guard[n + 1] + 14) * k];
  return to;
}
/** And whenever they are not hitting anyone. */
export const spread = (st: string, guard: Flare | undefined): Flare =>
  !guard
    ? ASIDE
    : ['idle', 'walk', 'crouch', 'block', 'land', 'dash', 'getup'].includes(st)
      ? guard
      : st === 'jump'
        ? [26, 6, 30, 8]
        : ['hurt', 'launched', 'splat'].includes(st)
          ? [32, 16, 30, 14]
          : ASIDE;

/** On the losing side of an ultimate or a finisher, or about to be. */
const doomed = (f: Fighter, s: Sim) =>
  (s.phase === 'dizzy' || s.phase === 'finisher') && f.id !== s.winner && f.st !== 'dead';
const OVER: Phase[] = ['dizzy', 'finisher', 'end'];

/** The last blow somebody felt: how many frames ago, how hard and where. */
export interface Felt {
  ago: number;
  force: number;
  at: 'high' | 'mid' | 'low';
}
/** How hard a blow is that nobody shrugs off. */
const HARD = 0.4;
/** Frames for which a blow still shows in their face once they are on their feet again. */
const RANKLES = 75;
/** What a blow does to a face: first what it knocks out of them, then the pain. */
export function ouch({ ago, force, at }: Felt): Expr {
  if (force < HARD) return 'wince';
  // a blow in the belly takes their breath, and the pain comes when it is back
  if (at === 'mid') return ago < 16 ? 'gasp' : 'hurt';
  return ago < 22 ? 'agony' : 'hurt';
}
/** The face of someone a scene is taking apart, if it isn't the one that the scene asked for. `torn` is how many blows
 *  they have had in it. */
export function suffering(asked: Expr | undefined, { ago }: Felt, torn: number): Expr | undefined {
  // jokes keep their faces
  if (asked && asked !== 'terror' && asked !== 'hurt') return asked;
  if (torn && ago < 30) return 'agony';
  if (asked) return asked;
  return torn > 5 && ago > 44 ? 'fading' : undefined;
}
/** The part of a blow that someone is in. */
export type Stage = 'before' | 'on' | 'after';

/** What a fighter's face should show. */
export function feeling(f: Fighter, s: Sim, big: boolean, felt: Felt, stage: Stage = 'on'): Expr {
  const sting = felt.ago;
  const foe = s.f[f.id ? 0 : 1];
  if (f.st === 'dead') return 'dead';
  if (f.st === 'asleep') return 'asleep';
  if (sting < 18 && !['attack', 'win', 'finish'].includes(f.st)) return ouch(felt);
  if (doomed(f, s)) return 'terror';
  switch (f.st) {
    case 'hurt':
    case 'launched':
    case 'splat':
    case 'down':
      return ouch(felt);
    case 'held':
    case 'dizzy':
      return 'terror';
    case 'finish':
    case 'win':
    case 'hurl':
    case 'smash':
    case 'throw':
      return 'rage';
    case 'attack':
      return stage === 'before' ? 'set' : stage === 'on' ? (big ? 'rage' : 'strain') : big ? 'strain' : 'set';
    case 'block':
    case 'lift':
    case 'carry':
    case 'grab':
    case 'part':
    case 'getup':
      return 'strain';
  }
  // here it comes
  if (foe.mv === 'super' && !foe.landed && (s.freeze > 0 || foe.t < 16)) return 'terror';
  if (foe.st === 'hurl' || foe.st === 'smash') return 'terror';
  if (['down', 'launched', 'asleep', 'dizzy', 'splat'].includes(foe.st) || OVER.includes(s.phase))
    return 'smug';
  return sting < RANKLES ? 'stung' : 'cool';
}

/** Something with weight on a spring: it starts slowly, arrives late, swings past and settles. */
export interface Sway {
  x: number;
  v: number;
}
export function spring(o: Sway, to: number, stiff: number, keep: number) {
  o.v = (o.v + (to - o.x) * stiff) * keep;
  o.x += o.v;
}
/** How far a body is wound up round its own axis, in degrees: hips first, then shoulders, then the head. */
export interface Twist {
  hips: number;
  chest: number;
  head: number;
  /** Tipped towards the viewer. */
  roll: number;
}
/**
 * Where hips and shoulders want to be for a pose. The arms swing the shoulders, a kick turns the hip over,
 * and the shoulders go against it.
 */
export function wring(to: Pose, rest: Pose): Twist {
  const swing = (p: Pose) => Math.max(-26, Math.min(34, (p[2] - p[4]) * 0.2)),
    stride = (p: Pose) => p[6] - p[8],
    arms = swing(to) - swing(rest),
    // stepping into a blow with the other leg must not hold the hips back
    legs = Math.max(-4, Math.min(34, (stride(to) - stride(rest)) * 0.2));
  return {
    hips: arms * 0.55 + legs,
    chest: swing(rest) + arms * 1.4 - legs * 0.4,
    head: 0,
    roll: arms * 0.1 - legs * 0.22,
  };
}
