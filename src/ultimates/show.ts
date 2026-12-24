// How an ultimate looks and sounds. What it does to the fighters is its Ultra, in the same file, so that the
// frames of the two can be read side by side. Nothing here affects the rules of a fight.
import type { Expr } from '../acting.ts';
import type { Layer, Sound } from '../audio.ts';
import type { StuffId } from '../blow.ts';
import type { FighterView } from '../fighterView.ts';
import type { Fx } from '../fx.ts';
import type { Atk, Pose } from '../poses.ts';
import type { C2, Grapple, Pt } from '../rig.ts';
import type { Fighter } from '../sim.ts';
import type { Cry } from '../voices.ts';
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
  shots: Angle[];
  cues: [at: number, go: (q: Cue) => void][];
}

export interface Show {
  /** The colour the world turns, how much of it does, and how much the sky folds in on itself. */
  dye: [number, number, number];
  wash: number;
  kal: number;
  /** Held while the ultimate is announced, and how close the camera comes to it. */
  omen: { pose: Pose; zoom: number; h: number; orbit?: number };
  scene: Act;
  fatal: Act;
  /** Props, drawn in world units over the fighters. n counts from the start of the move until it connects, then
   *  from the start of the scene. */
  draw?(c: C2, p: Prop): void;
}
/** How a finisher looks and sounds. The first of each fighter leaves the poses to their Look. */
export interface Cut extends Pick<Show, 'dye' | 'wash' | 'kal' | 'draw'> {
  act: Act;
  /** Solid props, for frame p.n. */
  set?(p: Prop): Placed[];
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
  dir: number;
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

/** A rope from a hand to a loop round something, tilted by `turn` radians. */
export function rope(c: C2, from: Pt, to: Pt, [rx, ry]: number[], slack = 0, turn = 0) {
  const p = new Path2D();
  p.moveTo(from.x, from.y);
  p.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 + slack, to.x, to.y);
  p.moveTo(to.x + rx * Math.cos(turn), to.y + rx * Math.sin(turn));
  p.ellipse(to.x, to.y, rx, ry, turn, 0, 7);
  c.save();
  cord(c, p, '#d9a860', 5);
  c.restore();
}
/** Zs drifting off a sleeper's head. */
export function snore(c: C2, head: Pt, t: number) {
  c.save();
  for (let i = 0; i < 3; i++) {
    const k = ((t + i * 24) % 72) / 72,
      r = 7 + k * 13,
      x = head.x + 26 + k * 44 + Math.sin(k * 9 + i) * 8,
      y = head.y - 34 - k * 90;
    c.globalAlpha = Math.sin(k * Math.PI);
    cord(
      c,
      new Path2D(`M${x - r},${y - r} L${x + r},${y - r} L${x - r},${y + r} L${x + r},${y + r}`),
      '#e6d4ff',
      5,
    );
  }
  c.restore();
}
