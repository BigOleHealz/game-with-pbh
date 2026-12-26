// How an ultimate looks and sounds. What it does to the fighters is its Ultra, in the same file, so that the
// frames of the two can be read side by side. Nothing here affects the rules of a fight.
import type { Expr } from '../acting.ts';
import type { Layer, Sound } from '../audio.ts';
import type { StuffId } from '../blow.ts';
import type { FighterView } from '../fighterView.ts';
import type { Fx } from '../fx.ts';
import type { Atk, Pose } from '../poses.ts';
import type { C2, Grapple, Pt } from '../rig.ts';
import type { Place } from '../shown.ts';
import type { Fighter } from '../sim.ts';
import type { CharId } from '../moves.ts';
import type { Cry } from '../voices.ts';
import type { TripId } from '../trips.ts';
import type { Peek, Spot } from '../world/inside.ts';
import type { Placed } from '../world/props.ts';

/** What the camera does from one frame until the next of these. */
export interface Angle {
  at: number;
  zoom: number;
  /** Radians round the fighters. Positive shows the attacker's face, negative looks over their shoulder. */
  orbit?: number;
  /** What it looks at: 0 is the attacker, 1 the victim, and how high up. The floor stays put if there is no height. */
  on?: number;
  h?: number;
  /** How far the eye is above or below that height. Below makes giants of them. */
  rise?: number;
  roll?: number;
  /** Jump there, instead of gliding. */
  cut?: boolean;
  /** How much of the way it glides in one frame. */
  ease?: number;
  /** Follow this part of whoever it is on, instead of a height. `h` is then how far above it to look. */
  look?: 'head' | 'belly' | 'hand';
  /** Look this far past them, the way the attacker faces. */
  ahead?: number;
  /** A moving shot: where it has got to by the time the next one begins. */
  to?: Partial<Record<'zoom' | 'orbit' | 'on' | 'h' | 'rise' | 'roll' | 'ahead', number>>;
}

/** What a cue has to work with. */
export interface Cue {
  fx: Fx;
  snd: Sound;
  own: FighterView;
  foe: FighterView;
  /** The victim's body, whichever way up they are. */
  gut: Pt;
  dir: number;
  /** Something hits, cuts or breaks. `stuff` and `force`, from 0 to 1, decide what flies off, the shake, the
   *  rumble and how far the music drops, and the layers are its sound. Every blow should have its own. It is
   *  at the victim's belly unless `at` says otherwise. */
  blow(stuff: StuffId, force: number, layers: Layer[], at?: Pt): void;
  shake(by: number): void;
  /** Bend the picture round a point. */
  wave(at: Pt, power: number): void;
  /** Full-screen impact frames, and a flash. Both are held back when flashing is reduced. */
  impact(frames: number[]): void;
  flash(power: number, colour: [number, number, number]): void;
  /** Pull guts out of the victim, which hang from them. */
  hang(): void;
  /** Leave a mark on the victim that lasts for the match. Hits do so by themselves. */
  wound(at: Pt, force: number, slash?: boolean): void;
  /** Slow motion for this many ticks. */
  slow(ticks: number): void;
  /** Look inside the victim, at the bones in one place, and see them break. Call it `breaks` ticks before the blow
   *  that does it, which is 7 unless told otherwise. Drawn fighters have no bones to show, and nothing happens. */
  inside(
    spot: Spot,
    how?: Partial<Pick<Peek, 'breaks' | 'force' | 'size'>> & { hold?: number; way?: Pt },
  ): void;
  /** What watches from the sky turns to the victim, and glares this hard. Call it on every frame. */
  stare(power: number): void;
  /** Someone makes a noise, or goes quiet for good. */
  cry(who: 'own' | 'foe', c: Cry | null): void;
}

export type Poses = [until: number, pose: Pose, rate: number][];
export interface Act {
  poses: Poses;
  /** The victim's, if being held isn't enough. */
  foe?: Poses;
  grips?: Grapple['grips'];
  /** What the attacker's face shows, instead of the usual glee. */
  faces?: [until: number, face: Expr][];
  /** The victim's, on the frames where it matters that they see it coming, or can't believe it. The rest of the
   *  time, and where it says null, they feel whatever acting.ts says. */
  foeFaces?: [until: number, face: Expr | null][];
  /** The sword goes into its scabbard between two frames, and comes out again on a third. The hand lets go of it
   *  once it is home. */
  sheathe?: [from: number, home: number, out?: number][];
  shots: Angle[];
  cues: [at: number, go: (q: Cue) => void][];
}

export interface Show {
  /** The colour the world turns, how much of it does, and how much the sky folds in on itself. */
  dye: [number, number, number];
  wash: number;
  kal: number;
  /** The world that takes the arena's place, from the announcement until the last blow, or until it is blocked.
   *  `fatal` keeps it for the killing. See trips.ts. */
  world?: { id: TripId; turns?: number; fatal?: true };
  /** Held while the ultimate is announced, and how close the camera comes to it. */
  omen: { pose: Pose; zoom: number; h: number; orbit?: number };
  scene: Act;
  fatal: Act;
  /** What the winner has at the end of `fatal` is still there on the results screen. */
  keeps?: true;
  /** Solid props, for frame p.n. The same n as for draw. */
  set?(p: Prop): Placed[];
  /** Props, drawn in world units over the fighters. n counts from the start of the move until it connects, then
   *  from the start of the scene. */
  draw?(c: C2, p: Prop): void;
}
/** How a finisher looks and sounds. The first of each fighter leaves the poses to their Look. */
export interface Cut extends Pick<Show, 'dye' | 'wash' | 'kal' | 'draw' | 'set' | 'world'> {
  act: Act;
  /** Props stay on the results screen, also after a first finisher. `n` goes on counting there. */
  keeps?: true;
  /** Called on every frame, for whatever goes on for longer than a cue. */
  each?(q: Cue, n: number): void;
}
export interface Prop {
  own: FighterView;
  foe: FighterView;
  f: Fighter;
  part: 'move' | 'scene' | 'fatal' | 'finale';
  n: number;
  /** Frames since the game began, for things that wobble. */
  t: number;
  /** How much of the attacker's own world has opened, 0 to 1. */
  open: number;
  dir: number;
  /** Where the victim was caught, which is where every place in a scene is counted from. */
  mark: number;
}

/** Dread, from one frame until just before the blow on another. */
export const build = (from: number, blow: number): Act['cues'][0] => [
  from,
  (q) => q.snd.build((blow - from - 5) / 60),
];
/** A look inside the victim, at bones that break on a frame. It opens a few frames before that. */
export const snaps = (at: number, spot: Spot, how: Parameters<Cue['inside']>[1] = {}): Act['cues'][0] => {
  const breaks = how.breaks ?? 7;
  return [at - breaks, (q) => q.inside(spot, { ...how, breaks })];
};
/** One blow after another: a short wind-up before each frame in `at`, going through the attacks in turn. */
export function flurry(at: number[], attacks: Atk[], lead = 4, hold = 4): Poses {
  return at.flatMap((n, i): Poses => {
    const { wind, hit } = attacks[i % attacks.length];
    return [
      [n - Math.min(2, lead - 1), wind, 0.65],
      [Math.min(n + hold, (at[i + 1] ?? Infinity) - lead + 1), hit, 0.85],
    ];
  });
}
/** The stance of the 3D fighters, who lead with the far leg. */
export const STANCE: Pose = [-36, -54, 50, -6];
/** Strung up, arms hanging. */
export const LIMP: Pose = [4, 30, -8, 2, 12, 6, 4, -14, -6, -22, 0, 10];
/** Flat out, for someone lying on their back. bodyRot comes from the scene. */
export const FLOORED: Pose = [2, -10, -34, -12, 40, 60, 14, -4, -12, -30, 0, 150];

/** The point k of the way from a to b. */
export const between = (a: Pt, b: Pt, k: number): Pt => ({
  x: a.x + (b.x - a.x) * k,
  y: a.y + (b.y - a.y) * k,
});
/** A thick inked line. */
export function cord(c: C2, path: Path2D, colour: string, w: number, ink = '#07020f') {
  c.lineCap = c.lineJoin = 'round';
  for (const [col, l] of [
    [ink, w + 6],
    [colour, w],
  ] as const) {
    c.strokeStyle = col;
    c.lineWidth = l;
    c.stroke(path);
  }
}
/** An inked, filled shape. */
export function shape(c: C2, path: Path2D, fill: string, w = 8) {
  c.lineJoin = 'round';
  c.strokeStyle = '#07020f';
  c.lineWidth = w;
  c.stroke(path);
  c.fillStyle = fill;
  c.fill(path);
}

/** The middle of someone's near or far hand, for whatever they hold. */
export const palm = (v: FighterView, far = false): Required<Place> => {
  const h = far ? v.j.h2 : v.j.h1,
    p = v.palms[far ? 1 : 0];
  return { x: h.x + p.x, y: h.y + p.y, z: p.z };
};
/** Which way someone points what is in their near hand: the angle of a Placed that is made along x. */
export const aimed = ({ j: { h1, tip } }: FighterView) => -Math.atan2(tip.y - h1.y, tip.x - h1.x);

/** A solid rope through some places. It sags by `slack` in between. */
export function roped(from: Place, to: Place, slack = 0, n = slack ? 8 : 1): Placed[] {
  const point = (k: number) => ({
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * slack,
    z: (from.z ?? 0) + ((to.z ?? 0) - (from.z ?? 0)) * k,
  });
  return Array.from({ length: n }, (_, i): Placed => {
    const a = point(i / n),
      b = point((i + 1) / n),
      flat = Math.hypot(b.x - a.x, b.y - a.y),
      len = Math.hypot(flat, b.z - a.z);
    return {
      id: len > 400 ? 'ropes' : 'rope',
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      z: (a.z + b.z) / 2,
      s: [len / (len > 400 ? 900 : 60), 1, 1],
      ry: -Math.atan2(b.z - a.z, flat) * (b.x < a.x ? -1 : 1),
      rz: -Math.atan2(b.y - a.y, b.x - a.x),
    };
  });
}
/** A loop of it round something, `wide` and `deep`, tilted by `turn` radians. */
export const loop = (at: Place, wide: number, deep = wide * 0.8, turn = 0): Placed => ({
  id: 'loop',
  x: at.x,
  y: at.y,
  z: at.z ?? 0,
  s: [wide / 40, 1, deep / 40],
  rz: -turn,
});
/** Half of how far a loop reaches in front of and behind each body, and to its sides, arms and all. */
const GIRTH: Record<CharId, [wide: number, deep: number]> = {
  vesna: [23, 27],
  gozan: [40, 40],
  dusty: [31, 34],
  ace: [31, 34],
  stache: [33, 36],
  snooze: [33, 36],
  folly: [28, 32],
  nibbles: [24, 24],
  swine: [52, 52],
};
/** A loop pulled tight round somebody's arms and chest. */
export const bound = (v: FighterView, at: Place, turn = 0) => loop(at, ...GIRTH[v.ch], turn);
/** Zs drifting off a sleeper's head. */
export const dozing = (head: Pt, t: number, z = 0): Placed[] =>
  [0, 1, 2].map((i): Placed => {
    const k = ((t + i * 24) % 72) / 72;
    return {
      id: 'zed',
      x: head.x + 26 + k * 44 + Math.sin(k * 9 + i) * 8,
      y: head.y - 38 - k * 96,
      z: z + 24 + Math.cos(k * 7 + i * 2) * 16,
      s: (0.42 + k * 0.72) * Math.min(1, k * 7, (1 - k) * 5),
      ry: Math.sin(k * 8 + i * 2) * 0.6,
      rz: Math.sin(k * 5 + i) * 0.25,
    };
  });
