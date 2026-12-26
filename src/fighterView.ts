// Turns sim state into a posed, inked, cel-shaded character with cloth and hair physics.
// What is particular to each fighter comes from their Look, in src/looks.
import {
  goad,
  beatOf,
  blend,
  crossing,
  FACES,
  feeling,
  LEAD,
  looped,
  spring,
  spread,
  strike,
  sway,
  swing,
  swung,
  working,
  wring,
  type Act as Performance,
  type Expr,
  type Extra,
  type Face,
  type Flare,
  type Sway,
  type Twist,
} from './acting.ts';
import { ankle, bend, Footwork, type Spot } from './footwork.ts';
import { closed, HANDS, mixed, type Hold } from './hands.ts';
import { powerOf } from './impact.ts';
import { LOOKS } from './looks/index.ts';
import { CHARS, isSpecial, moveOf, type CharId, type Move, type MoveId } from './moves.ts';
import {
  elbows,
  bent,
  clear,
  drape,
  flung,
  leap,
  legsUp,
  prop,
  Recoil,
  sit,
  struck,
  tumble,
  type Struck,
} from './motion.ts';
import type { Show } from './posing.ts';
import { HEAVE, mix, PINNED, SAGGING, TUCK, wrestle, type Pose } from './poses.ts';
import {
  clamp,
  hash,
  INK,
  inverse,
  limb,
  rad,
  TURNED,
  type C2,
  type Chain,
  type Joints,
  type Look,
  type Palette,
  type Part,
  type Pt,
  type Grapple,
} from './rig.ts';
import { drawScars } from './scars.ts';
import { GRAB, HURL, LIFT, SMASH, type Fighter, type Sim } from './sim.ts';
import { share, skin } from './touch.ts';
import type { Act } from './ultimates/show.ts';
import { reel } from './cinema.ts';
import type { Lips } from './voice.ts';
import { within, Wounds, type Blow } from './wounds.ts';
import { Vector3, type Matrix4 } from 'three';
import type { Drop } from './fx.ts';
import type { Gnawed, Peek } from './world/inside.ts';
import type { Flown } from './world/regalia.ts';
import type { PlanId } from './world/plans.ts';
import type { Remains } from './world/remains.ts';

export interface Hand extends Pt {
  /** Towards the viewer. Only 3D fighters have a use for it. */
  z: number;
  k: number;
}

/** The end of an arm or a leg that hits someone. */
/** How close to the middle of a head somebody else's forearm may come. In world units. */
const HEADROOM = 60;
type Striker = 'h1' | 'h2' | 'f1' | 'f2';
/** Ticks after the pause in which a fist or foot is kept out of the body that it hit. */
export const PARTING = 8;

export interface Warp {
  turn: number;
  wide: number;
  tall: number;
  head: number;
}
export const STRAIGHT: Readonly<Warp> = { turn: 0, wide: 1, tall: 1, head: 1 };

/** How tightly the hands are closed. Fists come undone when a fighter is hurt. */
const LIMP: Record<Expr, number> = {
  cool: 1,
  strain: 1,
  rage: 1,
  smug: 0.9,
  hurt: 0.35,
  terror: 0.25,
  dead: 0.2,
  asleep: 0.3,
  yawn: 0.8,
};

/** From the ankle to the floor, on a drawing of a standing foot. */
const ANKLE = 13;
/** How far the hips come up in one frame, at most, when somebody gets up off the floor. */
const CLIMB = 12;
/** How tall somebody tiny makes themselves when they are frightened, as the rules measure height. */
const PUFFED = 300;

/** Drops that a cutscene can put on someone before most of the rest run off. */
const SOAKED = 45;
/** And how many can land on their face. */
const MASKED = 2;
/** World units that nobody covers in a frame or two without having disappeared. */
const LEAPT = 150;
/** The same in a fight, for someone who is not hurt yet, and how many drops dry up in a tick. */
const SPLASHED = 9,
  RUNS_OFF = 0.02;

/** Somebody as flat as a sheet. `at` is where their hips are, with their head towards y and their side towards z, and
 *  `bend` how far each part of them hangs forward or back from there. */
export interface Pressed {
  at: Matrix4;
  bend(x: number, y: number): number;
}

export class FighterView {
  ch: CharId;
  look: Look;
  pal: Palette;
  pose: Pose;
  j!: Joints;
  headRot = 0;
  face = 1;
  trail: { a: Pt; b: Pt; on: boolean }[] = [];
  back: Chain[];
  scarf: Chain[];
  tails: Chain[];
  time = Math.random() * 100;
  /** How wrecked they look, 0 to 1. It builds up over the whole match. */
  dmg = 0;
  wounds = new Wounds();
  private hp = 100;
  expr: Expr = 'cool';
  /** What the face shows right now, on its way to `expr`. */
  mood: Face = { ...FACES.cool };
  /** What the mouth does to make the noise that it is making. */
  talk?: Lips;
  /** How much whatever moves too fast to see is drawn out along its path, 0 to 1. For drawn fighters. */
  smear = 0;
  /** In the pause of a blow, when nothing moves. */
  halted = false;
  /** In a cutscene, and how many drops have landed on them in it. */
  private filmed = false;
  private soaked = 0;
  private masked = 0;
  /** The shape of the near and the far hand. */
  grasp: [Hold, Hold] = [HANDS.fist, HANDS.fist];
  /** How firmly the far hand holds the sword too, and how far that is in its scabbard while it goes there. */
  both = 0;
  sheathed?: { by: number; hand: number };
  /** Degrees the eyes turn towards the opponent, and up. */
  gaze: [ahead: number, up: number] = [0, 0];
  /** Degrees the head is turned towards the lens, for a face that a hood would hide from it. */
  cheat = 0;
  /** Frames since the last blow, and how it bent them. */
  private sting = 99;
  private blow = { at: 'high' as 'high' | 'mid' | 'low', force: 0, up: false };
  /** The whole body leans back before a heavy blow and into it. In world units, forwards. */
  private lunge = 0;
  /** The pose one frame ago, which gives everything its momentum. */
  private last: Pose;
  /** Hips, shoulders and head turning about the spine, each after the one before. */
  private sway: Record<keyof Twist, Sway> = {
    hips: { x: 0, v: 0 },
    chest: { x: 0, v: 0 },
    head: { x: 0, v: 0 },
    roll: { x: 0, v: 0 },
  };
  private spun = 1;
  /** Where their feet are, for whoever has a walk of their own. */
  readonly footing?: Footwork;
  /** How much of a turn to the other side is still to come, from 1 to 0. */
  about = 0;
  private turning = { t: 0, n: 0 };
  private recoil = new Recoil();
  /** The pose before blows, feet and the floor have had their say. */
  private body: Pose;
  /** How high the hips are above the floor, once that is known better than the pose does. */
  private hips?: number;
  /** How far the lowest part of the pose is below the hips. */
  private low = 0;
  private sunk = 0;
  /** Degrees that whatever they fell on holds up their back and their legs, and whether the knees hang over it. */
  private rests = { back: 0, legs: 0, over: false };
  /** How high somebody bounces who has just hit the floor, and since when. */
  private thud = { by: 0, t: 99 };
  private before = { st: 'idle', y: 0, vy: 0, vx: 0 };
  private lungs = Math.random() * 9;
  /** Frames spent standing with nobody near. */
  private bored = 0;
  private extra?: Extra;
  /** On a menu: what they do there. See posing.ts. */
  show?: Show;
  /** The colour of the light along their edges, if not their own. */
  rim?: string;
  /** Where the body was on the last few frames. */
  private been: Joints[] = [];
  aura = 0;
  bloody = 0;
  flare: Flare = [9, 3.6, 9, 3.6];
  shadow = 0;
  /** Where the near and far hands hold someone, and how firmly, from 0 to 1. */
  hands: [Hand, Hand] = [
    { x: 0, y: 0, z: 0, k: 0 },
    { x: 0, y: 0, z: 0, k: 0 },
  ];
  /** How far the middles of the near and the far hand of a 3D fighter are from where the pose has them. */
  readonly palms = [new Vector3(0, 0, 24), new Vector3(0, 0, -10)];
  /** Where their near and far ankles were last seen. y goes up. */
  readonly ankles = [new Vector3(), new Vector3()];
  /** Bent out of shape by a finisher: turned round like a top, in radians, stretched, and the size of the head. */
  warp: Warp = { ...STRAIGHT };
  /** Where a scene has put the head of a 3D fighter, for this frame, and which way that looks. See shown.ts. */
  headAt: Matrix4 | null = null;
  /** Once they are flat: where that is, if not on the floor. For one frame, by the scene that has them. */
  pressed: Pressed | null = null;
  headFace = 1;
  /** Where a scene has the halo of the boss, for this frame, instead of behind his head. */
  halo: Flown | null = null;
  /** A look at the bones in a 3D fighter, while a scene shows them. */
  peek: Peek | null = null;
  /** Something has gone right through them, and left a hole. */
  hollow = false;
  /** Something has been eating them. */
  gnawed: Gnawed | null = null;
  /** In something up to this height, in world units, so that no more of them shows than what sticks out. */
  within = 0;
  /** Swollen up to this many times their size. Someone tiny does it like a cat, for as long as a scene has hold of them. */
  puff = 1;
  /** Slabs of hide that are still whole. See world/crust.ts. */
  plates = 0;
  /** Past feeling anything, though they may still be on their feet. */
  spent = false;
  /** The face a scene has asked for. */
  private guise?: Expr;
  /** How far the figure is knocked sideways right now. It rattles during a hit pause. */
  jolt = 0;

  /** Cuts a 3D fighter into pieces, as they stand right now. Set by whoever draws them. */
  carve?: (plan: PlanId) => Remains | null;

  /** In their second colours. */
  readonly alt: boolean;

  constructor(ch: CharId, alt: boolean) {
    this.ch = ch;
    this.alt = alt;
    this.look = LOOKS[ch];
    this.pal = this.look.pal[alt ? 1 : 0];
    this.pose = [...this.look.poses.idle];
    this.last = [...this.pose];
    this.body = [...this.pose];
    const { gait } = this.look.acting;
    if (gait) this.footing = new Footwork(gait);
    ({ back: this.back, scarf: this.scarf, tails: this.tails } = this.look.chains());
  }

  /** The ultimate this fighter is in the middle of, on either end, and its current frame. */
  private act(f: Fighter, s: Sim): { act: Act; n: number; mine: boolean } | null {
    const r = reel(s);
    if (r) {
      const mine = f.id === r.who;
      // once it is over, only someone who stayed in the scene goes on with it
      if ((!mine && f.flat) || (s.phase === 'end' && f.st !== (mine ? 'finish' : 'held'))) return null;
      return { act: r.act, n: r.n, mine };
    }
    if (f.mv === 'super' && f.landed) {
      const m = moveOf(this.ch, 'super'),
        after = f.t - m.s - m.a;
      if (f.lock) return { act: this.look.ultra.scene, n: f.lock, mine: true };
      return after < m.r * 0.6
        ? { act: this.look.ultra.scene, n: CHARS[this.ch].ultra.end.at + after, mine: true }
        : null;
    }
    const foe = s.f[f.id ? 0 : 1];
    return foe.lock && f.st === 'held' ? { act: LOOKS[foe.ch].ultra.scene, n: foe.lock, mine: false } : null;
  }

  private target(f: Fighter, s: Sim): [Pose, number] {
    const P = this.look.poses,
      A = this.look.attacks,
      t = this.time;
    if (s.freeze > 0 && f.mv === 'super') return [this.look.ultra.omen.pose, 0.22];
    const ult = this.act(f, s),
      beats = ult?.mine ? ult.act.poses : ult?.act.foe,
      beat = beats?.find(([until]) => ult!.n < until) ?? (s.phase === 'end' ? beats?.at(-1) : undefined);
    const away =
      ult?.mine && ult.act.sheathe?.find(([from, , out = Infinity]) => ult.n >= from && ult.n < out);
    if (away) {
      const [from, home, out = Infinity] = away;
      this.sheathed = {
        // most of it at once, and the last of it slowly
        by: 1 - (1 - clamp((ult.n - from) / (home - from))) ** 1.5,
        // back on the hilt in time to draw it
        hand: Math.max(1 - clamp((ult.n - home - 8) / 14), clamp((ult.n - out + 14) / 10)),
      };
    }
    if (ult?.mine) this.guise = ult.act.faces?.find(([until]) => ult.n < until)?.[1];
    else if (ult)
      this.guise = this.spent
        ? 'dead'
        : (ult.act.foeFaces?.find(([until]) => ult.n < until)?.[1] ?? undefined);
    if (beat) return [beat[1], beat[2]];
    if (f.st === 'finish') return this.look.finisher(s.pt);
    if (f.st === 'attack' && f.mv) {
      const m = moveOf(this.ch, f.mv, f.amp),
        a = A[f.mv];
      // caught someone's blow, or still waiting for one
      if (m.parry && f.t >= m.s + m.a && f.t < m.s + m.a + m.r * (f.landed ? 0.7 : 0.45))
        return f.landed ? [a.follow ?? a.hit, 0.8] : [goad(f.t - m.s, a), 0.5];
      if (f.t < m.s + m.a) {
        const now = this.swinging;
        if (now?.mv !== f.mv || f.t <= now.t) {
          const from = [...this.body];
          from[10] -= 360 * Math.round((from[10] - a.wind[10]) / 360);
          this.swinging = { mv: f.mv, t: f.t, since: f.t, from };
        } else now.t = f.t;
        const { from, since } = this.swinging!,
          p = swing(f.t, m, a, from, this.big(f), since);
        // waiting is not the same as standing still, not even for someone asleep
        return [m.parry || m.rest ? this.alive(p, clamp((f.t - m.s) / 8) * (m.parry ? 0.8 : 0.45)) : p, 1];
      }
      const back = a.back?.find(([until]) => f.t < m.s + m.a + until);
      if (back) return [back[1], back[2]];
      return strike(f.t, m, a, P.idle, this.big(f)) ?? [f.y < 0 ? P.jump : P.idle, 0.18];
    }
    if (f.st === 'throw') {
      const beat = this.look.throws[f.toss].poses.find(([until]) => f.t < until);
      // nobody holds on to someone who fights back without a struggle
      return beat ? [this.alive(beat[1], 0.7), beat[2]] : [P.idle, 0.2];
    }
    if (f.st === 'grab') return [wrestle(P.idle.slice(6, 10), P.idle[11]).reach, f.t < GRAB.to ? 0.4 : 0.15];
    if (f.st === 'part') return [P.hurt, 0.4];
    if (f.st === 'roll') {
      if (f.rot) return [TUCK, 0.5];
      // off the floor, they are lying already as the roll begins
      return this.footing && f.t < 2 && Math.abs(this.body[10]) > 60 ? [this.shown, 1] : [P.crouch, 0.28];
    }
    if (f.st === 'land')
      // the feet are down at once. The rest of them follows, gently at first
      return [P.crouch, (f.stun > 3 ? 0.4 : 0.25) * (f.stun > 3 ? ([0.4, 0.7][f.t] ?? 1) : 1)];
    if (this.footing) {
      const ahead = Math.sign(Math.round(f.vx * f.face));
      if (f.st === 'jump') return [leap(P.jump, f.t, f.vy, ahead), f.t < 5 ? 0.42 : 0.2];
      if (f.st === 'launched') {
        const how = this.how(f);
        // a boxed ear or a push from behind throws them any old way
        return [tumble(flung(P.launched, how, f.vy), f.vx, f.vy, f.face, how === 'behind' ? 1 : 0.35), 0.3];
      }
      if (f.st === 'dash') return this.dash(f, ahead);
      const { rise } = this.look.acting,
        up = f.st === 'getup' && rise && beatOf(rise, f.t);
      if (up) {
        this.extra = up[3];
        this.risen = this.rising === up ? this.risen + 1 : 1;
        this.rising = up;
        // no muscle goes from nothing to its full speed at once
        return [up[1], up[2] * Math.min(1, this.risen / 4)];
      }
      if (f.st === 'splat' && f.t > 9) return [SAGGING, 0.07];
    }
    if (f.flat && f.st === 'dead') return [HEAVE.flat, 1];
    const turn = this.perform(f, s);
    if (turn) return turn;
    if (f.st === 'splat') return [PINNED, 0.75];
    if (f.st === 'lift') return f.t < LIFT * 0.35 ? [HEAVE.grab, 0.4] : [HEAVE.carry, 0.22];
    if (f.st === 'hurl') return f.t < HURL.at - 1 ? [HEAVE.wind, 0.35] : [HEAVE.hurl, 0.5];
    if (f.st === 'smash') return f.t < SMASH.from ? [HEAVE.wind, 0.35] : [HEAVE.smash, 0.45];
    if (f.st === 'carry' && !f.vx) return [HEAVE.carry, 0.3];
    if (f.st === 'asleep') {
      const nod = Math.sin(t * 0.07);
      return [P.dizzy.map((v, i) => v + (i === 0 ? 10 + nod * 5 : i === 1 ? 14 + nod * 10 : 0)), 0.12];
    }
    // the closer to death, the harder they breathe and the lower they hang
    const worn = s.phase === 'fight' ? clamp((38 - f.hp) / 38) : 0,
      { breath } = this.look.acting,
      sag = (q: Pose) => {
        [9, 10, -5, -20, -5, -18].forEach((by, i) => (q[i] += by * worn));
      };
    this.lungs += breath.speed * (1 + worn);
    const breathe = Math.sin(this.lungs);
    if (f.st === 'walk' && this.footing) return [this.stroll(f, sag), 0.24];
    if (f.st === 'walk' || f.st === 'carry') {
      const p = f.phase,
        q = [...(f.st === 'carry' ? HEAVE.carry : P.walk)];
      q[6] = 6 + 34 * Math.sin(p);
      q[7] = q[6] - 14 - 38 * Math.max(0, Math.cos(p));
      q[8] = 6 - 34 * Math.sin(p);
      q[9] = q[8] - 14 - 38 * Math.max(0, -Math.cos(p));
      if (f.st === 'walk') {
        // the weight drops on to each foot, and the shoulders turn against the hips
        q[0] += Math.cos(p * 2) * 2.5;
        q[2] -= Math.sin(p) * 9;
        q[4] += Math.sin(p) * 9;
        sag(q);
      }
      return [q, 0.35];
    }
    const key = f.st in P ? f.st : 'idle',
      q = [...P[key]];
    if (f.st === 'idle') {
      breath.by.forEach((by, i) => (q[i] += breathe * by * (1 + worn * 1.4)));
      sag(q);
    }
    if (f.st === 'idle' || f.st === 'crouch' || f.st === 'block')
      q.splice(0, 12, ...this.alive(q, f.st === 'idle' ? 1 : f.st === 'block' ? 0.4 : 0.65));
    if (f.st === 'dizzy') {
      if (s.phase === 'dizzy') q.splice(0, 12, ...this.look.acting.beg);
      const w = Math.sin(t * 0.05);
      q[0] += w * 14;
      q[1] += Math.cos(t * 0.05) * 12;
      q[2] += w * 14;
      q[4] += w * 10;
      q[6] += w * 6;
    }
    if (f.st === 'held') {
      const k = Math.sin(t * 1.1);
      q[0] += k * 10;
      q[1] -= k * 14;
      q[2] += k * 30;
      q[4] -= k * 30;
      if (f.rot) {
        q[6] += k * 25;
        q[8] -= k * 25;
      }
    }
    if (f.st === 'win') {
      q[0] += breathe * 3;
      q[1] += breathe * 3;
    }
    if (f.st === 'hurt' && this.footing) q.splice(0, 6, ...this.struck(f, f.t).slice(0, 6));
    else if (f.st === 'hurt' && !f.low) {
      const { at, force } = this.blow,
        // folded round a fist in the belly, or the head thrown back
        to =
          at === 'mid'
            ? [38, 16, 58, 116, 46, 106, ...P.hurt.slice(6)]
            : P.hurt.map((v, i) => v + (at === 'high' ? ([-6, -20][i] ?? 0) : ([30, 22][i] ?? 0)));
      q.splice(0, 12, ...mix(P.idle, to, Math.min(1.12, 0.7 + force * 0.6)));
    }
    if (f.st === 'hurt' && f.low) {
      q[6] = 85;
      q[7] = -30;
      q[8] = 40;
      q[9] = -78;
    }
    if (f.st === 'block' && f.low) {
      q[0] += 22;
      q[6] = 85;
      q[7] = -30;
      q[8] = 40;
      q[9] = -78;
    }
    if (f.st !== 'block') this.swats = false;
    else if (this.swats && this.footing) {
      // the near arm knocks it aside, and goes on up with it
      q[0] += 8;
      q[2] = f.t < 1 ? 96 : 128;
      q[3] = f.t < 1 ? 118 : 172;
      if (this.look.armed) q[11] = f.t < 1 ? 120 : 60;
    }
    const rate =
      f.st === 'hurt'
        ? 0.5
        : f.st === 'launched'
          ? 0.3
          : f.st === 'dizzy'
            ? 0.1
            : f.st === 'down' || f.st === 'dead'
              ? 0.4
              : 0.24;
    return [q, rate];
  }

  /** Where they are in their rhythm. */
  private beat = Math.random() * 9;
  /** The pose as someone holds it who is ready to go, or just breathing. */
  private alive(p: Pose, much: number): Pose {
    const { stance } = this.look.acting,
      by = sway((this.beat += stance.beat), stance);
    return p.map((v, i) => (i === 11 && !this.look.armed ? v : v + by[i] * much));
  }

  /** The blow they are throwing, its last frame, and the pose and frame that it began with. */
  private swinging: { mv: MoveId; t: number; since: number; from: Pose } | null = null;
  /** What the last blow did to them. In the air it is decided once, since which way they fly may change. */
  private how(f: Fighter): Struck {
    const { at, up } = this.blow,
      flying = f.st === 'launched';
    if (flying && f.t && this.flight) return this.flight;
    const how: Struck =
      f.vx * f.face > 1
        ? 'behind'
        : at === 'low'
          ? flying
            ? 'trip'
            : 'low'
          : (up && at === 'high') || (flying && f.vy < -11)
            ? 'up'
            : at;
    this.flight = flying ? how : null;
    return how;
  }
  private flight: Struck | null = null;
  /** The pose of the last tick as it was drawn, with what the floor, walls and blows did to it. */
  private shown: Pose = [];
  /** How far they are propped up by a wall behind them, of 1. */
  private propped = 0;
  /** The part of getting up they are in, and for how many ticks. */
  private rising: unknown = null;
  private risen = 0;
  /** Bent by the last blow, and slowly coming out of it, `t` ticks later. */
  private struck(f: Fighter, t: number): Pose {
    const { force } = this.blow,
      flying = f.st === 'launched',
      how = this.how(f),
      // they stay bent for a moment, and longer after a big one
      over = clamp((t - 3 - force * 6) / Math.max(8, f.stun * 0.8)),
      { idle } = this.look.poses,
      // already in the air, their legs and the way they are turned stay as they are
      rest = flying && f.y < -20 ? idle.map((v, i) => (i < 6 ? v : this.body[i])) : idle;
    return struck(rest, how, bent(force) * (1 - 0.6 * over * over * (3 - 2 * over)));
  }

  /** Walking, from the hips up. The feet see to themselves. */
  private stroll(f: Fighter, sag: (q: Pose) => void): Pose {
    const { idle, walk } = this.look.poses,
      { arms, nod } = this.look.acting.gait!,
      p = this.footing!.beat * Math.PI * 2,
      back = f.vx * f.face < 0,
      // the near arm goes forward with the far leg
      swing = Math.cos(p - 0.35) * arms,
      q = [...walk.slice(0, 6), ...idle.slice(6)];
    if (back) q[0] -= 7;
    q[0] += Math.cos(p * 2 - 0.5) * nod * 0.6;
    q[1] -= Math.cos(p * 2 - 1.1) * nod;
    q[2] -= swing;
    q[3] -= swing * 0.7;
    q[4] += swing;
    q[5] += swing * 0.7;
    sag(q);
    return q;
  }
  /** Forwards they throw their weight ahead of their feet. Backwards they hop away with their guard up. */
  private dash(f: Fighter, ahead: number): [Pose, number] {
    const { idle, dash, block } = this.look.poses;
    if (f.t > 10) return [idle, 0.22];
    return ahead < 0
      ? [
          [-15, 12, ...block.slice(2, 6).map((v, i) => v + (idle[i + 2] - v) * 0.6), 20, -16, 44, 4, 0, 0],
          0.4,
        ]
      : [
          [
            f.t < 6 ? 30 : 22,
            -20,
            ...dash.slice(2, 6).map((v, i) => v + (idle[i + 2] - v) * 0.45),
            -34,
            -52,
            50,
            -8,
            0,
            0,
          ],
          0.4,
        ];
  }
  /** Idling, gloating or beaten: what this fighter does with the time. */
  private perform(f: Fighter, s: Sim): [Pose, number] | null {
    const { breath, fidget, win, again, loss } = this.look.acting,
      go = (beat: Performance[number] | undefined): [Pose, number] | null => {
        if (!beat) return null;
        this.extra = beat[3];
        this.lungs += breath.speed;
        const by = Math.sin(this.lungs) * 0.8,
          p = beat[1].map((v, i) => v + breath.by[i] * by);
        // eased into so slowly, the rhythm of a winner would hardly show if it weren't a big one
        return [f.st === 'dead' ? p : this.alive(p, f.st === 'win' ? 1.6 : 0.5), beat[2]];
      };
    if (this.show) {
      const { act, t } = this.show;
      return act === 'gloat' ? go(looped(win, t, again)) : act === 'taunt' ? go(beatOf(fidget, t)) : null;
    }
    if (f.st === 'dead') return go(beatOf(loss, f.t) ?? loss[loss.length - 1]);
    if (f.st === 'win') return go(looped(win, f.t, again));
    if (f.st !== 'idle') return null;
    if (s.phase === 'ko' && f.id === s.winner && !s.drawn && s.pt > 36)
      return go(looped(win, s.pt - 36, again));
    const n = s.phase === 'intro' ? s.pt - 4 - f.id * 8 : this.bored - 170 - f.id * 60;
    if (n > fidget[fidget.length - 1][0]) this.bored = -120;
    return n > 0 ? go(beatOf(fidget, n)) : null;
  }

  /** A blow that deserves a wind-up. */
  private big(f: Fighter) {
    return !!f.mv && powerOf(f.mv) !== 'light';
  }
  private emote(f: Fighter, s: Sim) {
    this.plates = CHARS[this.ch].trait.kind === 'plates' ? f.pips : 0;
    this.expr = this.extra?.face ?? this.guise ?? feeling(f, s, this.big(f), this.sting);
    const m = blend(FACES.cool, { ...FACES[this.expr], ...this.look.faces?.[this.expr] }, 1),
      t = this.time;
    if (this.expr === 'cool' || this.expr === 'smug') {
      // gasping for air, and a blink now and then
      const worn = s.phase === 'fight' ? clamp((38 - f.hp) / 38) : 0;
      m.open += worn * (0.3 + 0.2 * Math.sin(this.lungs));
      m.brow += worn * 0.5;
      if ((t + f.id * 97) % 211 < 6) m.lids = -1;
    }
    if (this.expr === 'terror') {
      m.open += Math.sin(t * 1.3) * 0.08;
      m.wide += Math.sin(t * 1.9) * 0.15;
    }
    this.mood = blend(this.mood, m, this.sting < 3 ? 0.85 : this.expr === 'rage' ? 0.5 : 0.28);
    if (this.talk && !this.spent && this.expr !== 'dead') {
      // lips follow the sounds, and the rest of the face goes on feeling what it feels
      const [open, wide] = this.talk,
        o = this.mood;
      o.open += (open * 1.05 + 0.03 - o.open) * 0.7;
      o.wide += (m.wide * 0.4 + wide * 0.7 - o.wide) * 0.5;
      o.bite *= 0.75;
    }
  }
  /** Elbows and hands to the side, which a pose knows nothing of. */
  private aside(f: Fighter) {
    const { guard } = this.look.acting,
      m = guard && f.st === 'attack' && f.mv && !f.lock ? moveOf(this.ch, f.mv, f.amp) : null,
      to = m
        ? swung(f.t, m, this.look.attacks[f.mv!], guard!, this.big(f))
        : spread(f.lock || this.extra ? '' : f.st, guard);
    this.flare = this.flare.map((v, i) => {
      // the guard is never quite still
      const weave = guard && f.st === 'idle' ? Math.sin(this.lungs * 0.5 + i * 1.9) * 3.5 : 0;
      return v + (to[i] + weave - v) * (m ? 0.5 : 0.22);
    }) as Flare;
  }
  /** Each hand on its way to the shape that the moment asks for. */
  private clasp(f: Fighter) {
    const a = f.st === 'attack' && f.mv ? this.look.attacks[f.mv] : undefined,
      extra = this.extra as Extra | undefined,
      named = extra?.hands ?? a?.hands,
      fist = extra?.fist ?? a?.fist,
      busy =
        f.st === 'lift' ||
        f.st === 'carry' ||
        (f.st === 'hurl' && f.t < HURL.at) ||
        (f.st === 'smash' && f.t < SMASH.from),
      reaching =
        f.st === 'grab' || f.st === 'part' || f.st === 'hurl' || (this.expr === 'hurt' && this.sting < 12);
    if (this.look.armed && this.j) {
      // the far hand takes hold of the hilt when the pose brings it there
      const { h2, grip } = this.j,
        near = this.hands[1].k < 0.2 && Math.hypot(h2.x - grip.x, h2.y - grip.y) < 34;
      this.both += ((near ? 1 : 0) - this.both) * 0.45;
    }
    this.grasp = this.grasp.map((now, n) => {
      const to =
        this.look.armed && (n ? this.both > 0.5 : (this.sheathed?.hand ?? 1) > 0.3)
          ? HANDS.hilt
          : named
            ? HANDS[typeof named === 'string' ? named : named[n]]
            : fist !== undefined
              ? closed(fist)
              : busy || this.hands[n].k > 0.2
                ? HANDS.grip
                : reaching
                  ? HANDS.splay
                  : closed(LIMP[this.expr]);
      return mixed(now, to, f.st === 'attack' || this.sting < 4 ? 0.55 : 0.3);
    }) as [Hold, Hold];
  }
  /** The eyes stay on the opponent, and never quite still. */
  private watch(f: Fighter, s: Sim) {
    const foe = s.f[f.id ? 0 : 1],
      wild = this.expr === 'terror' || this.expr === 'dead' ? 1 : 0,
      beat = Math.floor(this.time / (wild ? 9 : 47)),
      jump = (n: number) => hash(beat * 7 + n + f.id * 31) - 0.5,
      // about as far off as the other's head is
      up = Math.atan2(f.y - foe.y, Math.max(90, Math.abs(foe.x - f.x))) / rad,
      to =
        this.expr === 'dead'
          ? [0, 0]
          : [11 + jump(1) * (6 + wild * 26), up * 0.4 + jump(2) * (3 + wild * 10)];
    this.gaze = this.gaze.map((v, i) => v + (to[i] - v) * 0.5) as [number, number];
  }
  /** Let a camera at this angle see the face. Without one, they look where they are going. */
  cheatTo(orbit: number | null, cut: boolean) {
    const { hood } = this.look,
      flat = Math.abs(this.pose[10]) < 30,
      to = hood && orbit !== null && flat ? clamp(90 - hood - (this.face * orbit) / rad - TURNED, 0, 46) : 0;
    this.cheat = cut ? to : this.cheat + (to - this.cheat) * 0.25;
  }
  /** Held in the pause of a blow. The body stops, but the face takes it in and the smear catches up. */
  still(f: Fighter, s: Sim) {
    this.halted = true;
    this.smear *= 0.62;
    if (this.smear < 0.25) {
      this.smear = 0;
      this.been.length = 0;
    }
    this.emote(f, s);
  }

  /** What they were doing a tick ago. */
  private doing: Fighter['st'] = 'idle';
  /** Parrying, which is more than holding still behind their arms. */
  private swats = false;
  parry() {
    this.swats = true;
  }

  /** Let go of in the middle of a throw, lying or upside down: they fall from there, and are not stood up first. */
  private tipped = false;
  private release(f: Fighter) {
    if (f.st === 'held') this.tipped = Math.abs(f.rot) > 25;
    else if (f.st !== 'launched') this.tipped = false;
  }

  update(f: Fighter, s: Sim) {
    this.halted = false;
    this.release(f);
    this.time++;
    this.sting++;
    this.extra = undefined;
    this.sheathed = undefined;
    const foe = s.f[f.id ? 0 : 1],
      quiet = s.phase === 'fight' && f.st === 'idle' && foe.st !== 'attack' && Math.abs(foe.x - f.x) > 250;
    this.bored = quiet && !s.proj.length ? this.bored + 1 : 0;
    this.guise = undefined;
    this.arrive(f, s);
    this.shown = this.pose;
    this.pose = this.body;
    if (f.st !== 'attack') this.swinging = null;
    const [to, rate] = this.target(f, s),
      // nothing gets ready to be hit: the pause shows them struck already, not on their way to it
      hit =
        !!this.footing &&
        this.sting === 1 &&
        !f.rot &&
        (f.st === 'hurt' || (f.st === 'launched' && !this.tipped)),
      t = this.look.armed
        ? this.sheer(hit && f.st === 'launched' ? this.struck(f, 0) : to, f, foe, s)
        : hit && f.st === 'launched'
          ? this.struck(f, 0)
          : to;
    // nor does a guard come up after the blow that it stops
    const stops = !!this.footing && f.st === 'block' && this.doing !== 'block';
    this.doing = f.st;
    let k = hit || stops ? 0.94 : rate;
    // a sweep takes the feet off the floor there and then
    if (hit && f.st === 'launched' && this.blow.at === 'low') this.footing!.lose();
    // let go of upside down, they go on turning the shorter way. Swung face down, they landed facing away
    if (!f.rot) {
      if (f.st === 'launched' && f.t < 2 && this.face !== f.face) this.pose[10] *= -1;
      this.pose[10] -= 360 * Math.round((this.pose[10] - t[10]) / 360);
    }
    // up from a crouch, a landing or a dash the body gathers speed, and doesn't start with all of it
    const rest = f.st === 'idle' || (f.st === 'dash' && f.t > 10);
    if (!rest) this.easing = ['crouch', 'land', 'dash', 'walk'].includes(f.st) ? 0 : 9;
    else if (this.footing && this.easing < 4) k *= [0.3, 0.55, 0.8, 1][this.easing++];
    // free to move, they overshoot a little and settle, and the arms come after the body
    const loose = hit ? 0 : this.loose(f) || (k < 0.6 && !f.rot ? 0.25 : 0),
      was = this.last;
    this.last = [...this.pose];
    this.pose = this.pose.map((v, i) =>
      i > 9 || !loose
        ? v + (t[i] - v) * (i === 10 && this.tipped ? Math.min(k, 0.14) : k)
        : v + (t[i] - v) * k * (i > 1 && i < 6 ? 0.8 : 1) + clamp(v - was[i], -30, 30) * loose,
    );
    this.weigh(f);
    this.wind(f, t, k);
    if (f.rot) this.pose[10] = f.rot;
    else if (f.st === 'attack' && f.mv) {
      const m = moveOf(this.ch, f.mv, f.amp);
      if (m.roll && f.t > m.s - 4 && f.t < m.s + m.a + 5) this.pose[10] = ((f.t - m.s) * 34) % 360;
    }
    this.body = this.pose;
    this.face = f.face;
    this.filmed = f.lock > 0 || s.phase === 'finisher';
    // in a fight, blood dries as it lands. A scene leaves them as red as they got
    if (!this.filmed) {
      this.masked = 0;
      this.soaked = Math.max(0, Math.min(this.soaked, SOAKED) - RUNS_OFF);
      if (s.phase === 'fight') this.wounds.dry();
    }
    // health handed back or cut between rounds, or taken when time runs out, is not an injury
    if (s.phase !== 'intro' && s.clock > 0) this.wounds.lost += clamp(this.hp - f.hp, 0, 100);
    this.hp = f.hp;
    this.dmg = this.wounds.level;
    this.bloody = Math.max(0, this.bloody - 0.0004);
    this.emote(f, s);
    this.clasp(f);
    this.aside(f);
    this.watch(f, s);
    // in a cutscene the light is enough. A line round someone is flat and thick from close by, and shines through cuts
    const staged =
        !!this.look.actor && (s.phase === 'finisher' || s.phase === 'end' || s.f.some((q) => q.lock)),
      glow = staged
        ? 0
        : f.mv === 'super' || f.st === 'finish'
          ? 1
          : f.amp
            ? 0.9
            : this.guarded(f)
              ? 0.6
              : f.meter >= 100
                ? 0.45
                : 0;
    this.aura += (glow - this.aura) * (staged ? 0.3 : 0.1);
    this.shadow = clamp(1 + f.y / 500);
    if (this.j) this.been.push(this.j);
    if (this.been.length > 2) this.been.shift();
    const small = clamp(PUFFED / CHARS[this.ch].height, 1, 1.4),
      caught = f.st === 'held' || (f.st === 'dizzy' && s.phase === 'dizzy') || this.filmedAsVictim(f, s);
    this.puff += ((caught ? small : 1) - this.puff) * 0.3;
    if (this.footing) this.settle(f, s, t);
    this.solve(f);
    const a = f.st === 'attack' && f.mv ? moveOf(this.ch, f.mv, f.amp) : null;
    const swing = this.look.finisherTrail;
    const on =
      (!!a && !this.look.attacks[f.mv!].still && (f.lock > 0 || (f.t > a.s * 0.55 && f.t < a.s + a.a + 5))) ||
      (f.st === 'finish' && !!swing && s.pt > swing[0] && s.pt < swing[1]);
    // nothing was swung between where they were and where they appear next
    const [before] = this.been;
    if (before && Math.hypot(this.j.hip.x - before.hip.x, this.j.hip.y - before.hip.y) > LEAPT)
      this.trail = [];
    this.trail.push({ ...this.look.trail(this.j), on: on && !this.sheathed });
    if (this.trail.length > 9) this.trail.shift();
  }

  /** Turn a blade that nobody is cutting with away from whoever stands too close, or it goes right through them. */
  private sheer(p: Pose, f: Fighter, foe: Fighter, s: Sim): Pose {
    // held up by the wrists or the neck for the camera, it would hang down in front of the face
    if ((f.st === 'held' || this.filmedAsVictim(f, s)) && p[3] > 130 && Math.abs(p[11]) < 60)
      return p.map((v, i) => (i === 11 ? 232 : v)) as unknown as Pose;
    if (!['idle', 'walk', 'crouch', 'land', 'hurt', 'held', 'dizzy'].includes(f.st)) return p;
    const near = clamp((300 - (foe.x - f.x) * f.face) / 90);
    // turned away, or past them already
    if (!near || (foe.x - f.x) * f.face < -20) return p;
    const a = p[11],
      // whichever side it is on already, or it would sweep through them on the way
      to = a > 75 || this.pose[11] > 110 ? Math.max(a, 201) : Math.min(a, -28);
    return p.map((v, i) => (i === 11 ? a + (to - a) * near : v)) as unknown as Pose;
  }

  private filmedAsVictim(f: Fighter, s: Sim) {
    return (s.phase === 'finisher' || s.phase === 'end') && !s.drawn && f.id !== s.winner;
  }

  /** Frames since they came to rest from moving about. */
  private easing = 9;
  /** What has just happened to them: turned round, landed, or hit the floor. */
  private arrive(f: Fighter, s: Sim) {
    const { before, recoil, footing } = this;
    this.thud.t++;
    if (footing) {
      const free = ['idle', 'walk', 'crouch', 'land', 'dash', 'block', 'attack', 'grab', 'part'].includes(
        f.st,
      );
      if (f.face !== this.face && free && f.y >= 0 && !this.act(f, s)) {
        // the arm and leg that were near the viewer are now the far ones, and stay where they are for the moment
        const other = (p: Pose) => [p[0], p[1], p[4], p[5], p[2], p[3], p[8], p[9], p[6], p[7], p[10], p[11]];
        this.body = other(this.body);
        this.last = other(this.last);
        this.grasp.reverse();
        footing.swap();
        recoil.swap();
        this.turning = { t: 0, n: 9 };
      } else if (f.face !== this.face) {
        this.turning.n = 0;
        if (!free) footing.lose();
      }
      const turn = this.turning;
      if (turn.t < turn.n) turn.t++;
      // an attack doesn't wait until they have come round
      if (f.st === 'attack') turn.t = Math.min(turn.n, turn.t + 2);
      const k = turn.n ? 1 - turn.t / turn.n : 0;
      this.about = k * k * (3 - 2 * k);
      if (before.y < 0 && f.y >= 0) {
        const speed = Math.abs(before.vy);
        if (f.st === 'down' || f.st === 'dead') {
          recoil.drop(speed);
          this.thud = { by: Math.min(30, speed * 1.7), t: 0 };
        } else if (!f.rot) recoil.dip.v += Math.min(13, 2 + speed * 0.62);
      }
      if (f.st === 'splat' && before.st !== 'splat') recoil.drop(Math.abs(before.vx) * 1.6);
      if (s.phase === 'intro' && s.pt < 2) recoil.clear();
    }
    this.before = { st: f.st, y: f.y, vy: f.vy, vx: f.vx };
  }

  /** On top of the pose: what a blow did to them, the floor and walls, and feet that stay where they were put. */
  private settle(f: Fighter, s: Sim, to: Pose) {
    const was = this.j ? -this.j.hip.y : 1e9;
    this.ground(f, s, to);
    if (f.st === 'getup' && !this.act(f, s)) this.climb(was);
  }
  /** Off the floor at a steady pace. A leg that points straight down for a moment, on its way from sitting to kneeling,
   *  would otherwise prop the whole body up at its full length. */
  private climb(was: number) {
    const { dim: D } = this.look,
      p = this.pose,
      up = was + (this.look.acting.spring ?? CLIMB);
    if ((this.hips ?? this.low) <= up) return;
    this.hips = up;
    for (const i of [6, 8]) {
      const thigh = (p[i] - p[10]) * rad,
        shin = (p[i + 1] - p[10]) * rad,
        below = up - ANKLE - 4;
      if (Math.cos(thigh) * D.thigh + Math.cos(shin) * D.shin <= below) continue;
      const ahead = Math.sin(thigh) * D.thigh + Math.sin(shin) * D.shin,
        [a, b] = bend(ahead, below, D.thigh, D.shin);
      p[i] = a + p[10];
      p[i + 1] = b + p[10];
    }
  }
  private ground(f: Fighter, s: Sim, to: Pose) {
    const { recoil, look } = this,
      { dim: D, poses } = look,
      footing = this.footing!,
      act = this.act(f, s),
      scene = !!act || ['held', 'finish'].includes(f.st);
    recoil.step();
    if (scene) recoil.clear();
    let p = f.rot || scene ? [...this.body] : elbows(recoil.on(this.body));
    const lying = f.st === 'down' || f.st === 'dead';
    const sits = lying && !f.flat;
    this.propped = scene ? 0 : this.propped + ((sits ? 1 : 0) - this.propped) * (sits ? 0.3 : 0.2);
    // slide up the wall behind them and off it again
    if (this.propped > 0.02 && !scene && !f.rot && (sits || f.st === 'getup')) {
      const up = prop(p, s.arena.def.half + f.x * f.face - 12, D.torso + D.neck + D.head);
      p = p.map((v, i) => v + (up[i] - v) * this.propped);
    }
    this.lean(lying && !f.flat && !scene, f, s);
    // what they lay on is in the pose already that they roll away in
    if (f.st === 'roll') this.rests.back = this.rests.legs = 0;
    const { back, legs, over } = this.rests;
    if (!scene && !f.rot) {
      if (back > 0.5) p = sit(p, back);
      if (legs > 0.5) p = legsUp(p, legs, over);
    }
    this.pose = p;
    this.hips = undefined;
    this.solve(f);
    if (lying && !f.flat) {
      for (const [i, at] of [
        [2, this.j.s1],
        [4, this.j.s2],
      ] as const)
        [p[i], p[i + 1]] = clear(p[i], p[i + 1], -at.y, [D.ua, D.fa], p[10]);
    }

    const upright = !f.rot && Math.abs(p[10]) < 22 && Math.abs(to[10]) < 22 && !scene && !lying,
      m = f.st === 'attack' && f.mv ? moveOf(this.ch, f.mv, f.amp) : null,
      hit = m && look.attacks[f.mv!],
      hop = hit?.hop ? hit.hop * Math.sin(clamp((f.t - m!.s + 3) / (m!.a + 5)) * Math.PI) : 0,
      on =
        upright &&
        f.y >= 0 &&
        !m?.leap &&
        !m?.roll &&
        !hop &&
        !(f.st === 'throw' && f.lift < -6) &&
        !['launched', 'splat', 'roll'].includes(f.st),
      runs = !!hit?.run && f.t >= m!.s - 1 && f.t < m!.s + m!.a,
      walk = (f.st === 'walk' || runs) && f.vx ? (f.vx * f.face > 0 ? 1 : -1) : 0,
      // the hips move over the feet, not with them
      hipX = f.x + (this.lunge + recoil.give.x) * f.face,
      stance = (q: Pose) => {
        const at = [6, 8].map((i, n) => ({
            x: look.hips[n] + Math.sin(q[i] * rad) * D.thigh + Math.sin(q[i + 1] * rad) * D.shin,
            y: 4 + Math.cos(q[i] * rad) * D.thigh + Math.cos(q[i + 1] * rad) * D.shin + ANKLE,
          })),
          top = Math.max(at[0].y, at[1].y);
        return at.map(({ x, y }) => ({ x: f.x + x * f.face, up: top - y })) as [Spot, Spot];
      },
      still = m && hit!.still && f.t < m.s + m.a + m.r * 0.3,
      stretch = (i: number) =>
        Math.abs(hit!.hit[i] - poses.idle[i]) + Math.abs(hit!.hit[i + 1] - poses.idle[i + 1]);
    footing.update({
      x: f.x,
      vx: f.vx,
      face: f.face,
      keep: walk ? 1 : f.st === 'dash' ? 0.9 : ['hurt', 'block', 'part'].includes(f.st) ? 0.86 : 0.8,
      on: on || (f.st === 'jump' && f.t < 3 && f.vy < 0),
      walk,
      want: stance(to),
      now: [this.j.f1, this.j.f2].map(({ x, y }) => ({ x, up: -y - ANKLE })) as [Spot, Spot],
      busy: still && f.t > 1 ? (stretch(6) > stretch(8) ? 0 : 1) : undefined,
      quick: m
        ? f.t < m.s
          ? Math.max(3, m.s - f.t)
          : 9
        : f.st === 'dash'
          ? 7
          : f.st === 'hurt'
            ? 6
            : f.st === 'crouch'
              ? 5
              : 8,
      hurry: !!m || f.st === 'dash',
      slack: f.st === 'block' ? 34 : f.st === 'hurt' ? 20 : m ? 9 : 13,
      drag: f.st === 'block' ? 0.75 : f.st === 'dash' || f.st === 'jump' ? 0 : f.st === 'hurt' ? 0.25 : 0,
    });

    const held = footing.feet.some((q) => q.k > 0.02);
    if (!held) {
      this.sunk = 0;
      // thrown on the floor hard enough, they come off it once more
      const { by, t } = this.thud;
      if (lying && t < 16)
        this.hips = this.low + by * Math.max(0, Math.sin((t / 11) * Math.PI)) * (t < 11 ? 1 : 0.25);
      return;
    }
    // the hips come down as far as the legs need to reach the floor, and as far as the blow or the landing sends them
    const { gait } = look.acting,
      bob = footing.pace * gait!.bob * (0.5 + 0.5 * Math.cos(footing.beat * Math.PI * 4 - 0.5)),
      long = (D.thigh + D.shin) * 0.995;
    let top = f.y < 0 ? 1e9 : this.low - bob - recoil.dip.x;
    footing.feet.forEach((q, i) => {
      if (q.k < 0.5) return;
      // a shin can only lean so far over a foot before its heel has to come up
      const shin = -p[7 + i * 2],
        far = Math.abs(q.x - hipX - look.hips[i] * f.face) - 78,
        roll = footing.roll(i),
        heel = footing.down(i)
          ? Math.max(roll, (shin - 34) * 0.95, q.x * f.face < hipX * f.face ? far * 0.8 : 0)
          : roll;
      q.pitch += (clamp(heel, -24, 62) - q.pitch) * (walk ? 0.6 : 0.4);
      const at = ankle(q, f.face),
        dx = at.x - hipX - look.hips[i] * f.face;
      if (footing.down(i) || walk)
        top = Math.min(
          top,
          Math.sqrt(Math.max(Math.min(60, long * 0.5) ** 2, long ** 2 - dx * dx)) + at.up + ANKLE + 10,
        );
    });
    if (f.y >= 0) {
      const sink = this.low - top;
      this.sunk += (sink - this.sunk) * (sink > this.sunk ? 0.7 : 0.4);
      this.hips = this.low - this.sunk - (m?.leap || f.st === 'throw' ? f.lift : 0) + hop;
    } else this.hips = this.low - f.y - f.lift - (this.sunk *= 0.6);
    this.stand(p, f);
  }

  /** Bend the legs so that the feet are where they were put, wherever the hips have gone. */
  private stand(p: Pose, f: Fighter, again = false) {
    const { look } = this,
      hipX = f.x + (this.lunge + this.recoil.give.x) * f.face;
    if (this.hips === undefined) return;
    this.footing!.feet.forEach((q, i) => {
      // on its way up, it has been held back once already
      if (again && !this.footing!.down(i)) return;
      const at = ankle(q, f.face),
        [a, b] = bend(
          (at.x - hipX) * f.face - look.hips[i],
          this.hips! - 4 - ANKLE - at.up,
          look.dim.thigh,
          look.dim.shin,
        ),
        n = 6 + i * 2;
      p[n] += (a - p[n]) * q.k;
      p[n + 1] += (b - p[n + 1]) * q.k;
    });
  }
  /** Knocked aside by this much, along the floor. Their feet stay where they are. */
  private slide(f: Fighter, by: number) {
    this.recoil.give.x += by * f.face;
    this.stand(this.pose, f, true);
    this.solve(f);
  }

  /** The arm or leg that does the work in a blow: the one furthest ahead that isn't being stood on. The arm that swings
   *  counts for more, since a rising fist is over their head by the time that the other one is in front. */
  private striker(mv: MoveId): Striker {
    const a = this.look.attacks[mv],
      arm = working(a) ? 'h2' : 'h1',
      feet: Striker[] = ['f1', 'f2'],
      ahead = (k: Striker) => this.j[k].x * this.face + (k === arm ? 80 : 0),
      kick = feet.filter((_, i) => a.still && !this.footing!.down(i)),
      all: Striker[] = ['lk', 'clk', 'alk'].includes(mv) ? feet : ['h1', 'h2', ...kick];
    return all.reduce((best, k) => (ahead(k) > ahead(best) ? k : best));
  }
  /**
   * Bring a blow and the body it hit together, once both have been posed: the fist or foot stops on the skin, and both
   * bodies give a little. Returns where that is. `y` is how high up the rules say it landed. Later, `t` ticks after the
   * pause, it only keeps the limb out of the body while they part.
   */
  meet(f: Fighter, foe: FighterView, v: Fighter, y: number, dir: number, t = 0): Pt {
    const size = CHARS[foe.ch].height / 300,
      { look } = this,
      place = (y: number) => skin(foe.j, y, f.x, dir, size);
    if (!this.footing || moveOf(this.ch, f.mv!, f.amp).roll || f.rot) return place(y);
    const limb = this.striker(f.mv!),
      foot = limb[0] === 'f',
      end = this.j[limb],
      chin = foe.j.head.y + 12 * size,
      // a rising fist is past the chin by now, and a falling one is on its way to the floor
      high =
        end.y < chin && y < foe.j.hip.y - 20
          ? Math.max(chin, y - 80)
          : clamp((end.y + y) / 2, y - 46, y + 40);
    let at = place(high);
    // a blade goes on through
    if (look.armed && !foot) return at;
    const reach = foot ? 24 : 12,
      over = () => (this.j[limb].x - (at.x - dir * reach)) * dir;
    if (t && over() <= 0) return at;
    if (!t) {
      const { own, theirs } = share(over());
      this.lunge += own;
      if (f.y >= 0) this.stand(this.pose, f, true);
      this.solve(f);
      if (theirs && foe.footing) foe.slide(v, theirs * dir);
      at = place(high);
    }
    this.reach(limb, { x: at.x - dir * reach, y: at.y }, 1 - (t / PARTING) ** 2);
    this.solve(f);
    return at;
  }
  /** How far each hand has been moved out of the way of the other one's head. */
  private shy: [number, number] = [0, 0];
  /** Arms that a blow has flung about don't go through the head of whoever threw it. Call once both are where they
   *  will be, and before their cloth. */
  yield(f: Fighter, foe: FighterView) {
    const free = !!this.footing && !f.lock && !f.rot && (f.st === 'hurt' || f.st === 'launched'),
      { head } = foe.j,
      room = HEADROOM * (CHARS[foe.ch].height / 300);
    let any = false;
    (['h1', 'h2'] as const).forEach((key, n) => {
      const h = this.j[key],
        e = this.j[n ? 'e2' : 'e1'],
        long = (h.x - e.x) ** 2 + (h.y - e.y) ** 2 || 1,
        // the part of the forearm that is nearest to it
        k = clamp(((head.x - e.x) * (h.x - e.x) + (head.y - e.y) * (h.y - e.y)) / long, 0.25),
        dx = e.x + (h.x - e.x) * k - head.x,
        dy = e.y + (h.y - e.y) * k - head.y,
        near = free && Math.hypot(dx, dy) < room,
        // below the chin, unless it is well above already
        side = dy < -room * 0.6 ? -1 : 1,
        to = near ? (side * Math.sqrt(room ** 2 - dx ** 2) - dy) / k : 0;
      this.shy[n] += (to - this.shy[n]) * (this.sting < 2 ? 1 : 0.35);
      if (!free || Math.abs(this.shy[n]) < 1) return;
      any = true;
      this.reach(key, { x: h.x, y: h.y + this.shy[n] }, 1);
    });
    if (any) this.solve(f);
  }
  /** Bend an arm or a leg so that its end is somewhere, or points there if that is too far away. */
  private reach(limb: Striker, to: Pt, k: number) {
    const leg = limb[0] === 'f',
      n = limb[1] === '1' ? 0 : 1,
      at = (leg ? 6 : 2) + n * 2,
      { dim: D } = this.look,
      p = this.pose,
      up = (leg ? D.thigh : D.ua) * this.puff,
      low = (leg ? D.shin : D.fa) * this.puff,
      joint = this.j[leg ? (n ? 'k2' : 'k1') : n ? 'e2' : 'e1'],
      whole = (p[at] - p[10]) * rad,
      dx = (to.x - joint.x) * this.face + Math.sin(whole) * up,
      dy = to.y - joint.y + Math.cos(whole) * up,
      long = clamp(Math.hypot(dx, dy) / (up + low), 0.45, 0.995) * (up + low),
      // knees bend one way, and elbows the other
      bent = Math.acos(clamp((up * up + long * long - low * low) / (2 * up * long), -1, 1)) * (leg ? 1 : -1),
      way = Math.atan2(dx, dy),
      a = way + bent,
      b = Math.atan2(Math.sin(way) * long - Math.sin(a) * up, Math.cos(way) * long - Math.cos(a) * up);
    [a, b].forEach((w, i) => {
      const turn = w / rad + p[10] - p[at + i];
      p[at + i] += (turn - 360 * Math.round(turn / 360)) * k;
    });
  }

  /** What lies behind their back or under their legs when they are down: a boulder, a bell, a dead hog. */
  private lean(down: boolean, f: Fighter, s: Sim) {
    const { dim: D } = this.look,
      { rests } = this,
      leg = D.thigh + D.shin;
    let back = 0,
      legs = 0;
    if (down)
      for (const o of s.arena.standing) {
        // they lie with their head behind them and their feet in front
        const at = (o.x - f.x) * f.face,
          { half, height } = o.spec,
          gap = Math.abs(at) - half;
        if (at < 0) back = Math.max(back, drape(gap, height, D.torso + D.neck + D.head));
        else {
          const up = drape(gap, height, leg);
          if (up > legs) {
            legs = up;
            rests.over = Math.hypot(gap, height) < leg * 0.8;
          }
        }
      }
    // with something at either end they lie in the gap, and don't fold up in it
    legs = Math.min(legs, Math.max(0, 80 - back));
    // down with a bump, and off again as soon as they move
    rests.back += (back - rests.back) * (down ? 0.3 : 0.4);
    rests.legs += (legs - rests.legs) * (down ? 0.24 : 0.4);
  }

  /** How much of their speed the limbs keep from one frame to the next. None while a blow lands or someone holds them. */
  private loose(f: Fighter) {
    if (f.lock || f.rot) return 0;
    if (f.st === 'attack' && f.mv && f.mv !== 'super') {
      const m = moveOf(this.ch, f.mv, f.amp);
      return f.t < m.s + m.a ? 0 : 0.35;
    }
    return ['idle', 'walk', 'crouch', 'land', 'jump', 'hurt', 'win', 'dizzy', 'dead'].includes(f.st)
      ? 0.38
      : 0;
  }
  /** The turn of the body runs from the hips up, like a whip. */
  private wind(f: Fighter, t: Pose, k: number) {
    const { gait } = this.look.acting,
      m = f.st === 'attack' && f.mv ? moveOf(this.ch, f.mv, f.amp) : null,
      // a blow has its own clock. The body is wound up for as long as that takes, and lets go all at once
      blow = m && this.swinging && f.t < m.s + m.a ? this.look.attacks[f.mv!] : null,
      gone = !!blow && f.t >= m!.s - crossing(m!, this.big(f)),
      to = wring(blow ? (gone ? blow.hit : blow.wind) : t, this.look.poses.idle),
      { hips, chest, head, roll } = this.sway,
      quick = blow ? gone : k >= 0.6;
    if (f.st === 'idle') {
      // the weight goes from one foot to the other
      const w = Math.sin(this.lungs * 0.5);
      to.hips += w * 4;
      to.chest -= w * 3;
      to.roll += w * 1.2;
    }
    if (gait && f.st === 'walk') {
      const p = this.footing!.beat * Math.PI * 2;
      to.hips += Math.cos(p) * gait.turn;
      to.chest -= Math.cos(p - 0.4) * gait.turn;
      to.roll += Math.sin(p - 0.3) * gait.tip;
    }
    // a blow starts from the hips. The shoulders are still wound up when they go
    if (m && !m.rest && !m.parry && f.t >= m.s - LEAD && f.t < m.s - 1) {
      to.hips = wring(this.look.attacks[f.mv!].hit, this.look.poses.idle).hips;
      hips.v += (to.hips - hips.x) * 0.22;
    }
    spring(hips, to.hips, quick ? 0.75 : 0.24, quick ? 0.8 : 0.68);
    spring(chest, to.chest, quick ? 0.55 : 0.16, quick ? 0.84 : 0.74);
    spring(head, 0, 0.12, 0.76);
    spring(roll, to.roll, 0.14, 0.72);
  }
  get twist(): Twist {
    const { hips, chest, head, roll } = this.sway;
    return { hips: hips.x, chest: chest.x, head: head.x, roll: roll.x };
  }
  /** Throw the whole body behind a heavy blow, and smear whatever crosses the screen in a frame or two. */
  private weigh(f: Fighter) {
    let to = 0,
      rate = 0.16,
      fast = 0;
    if (f.st === 'attack' && f.mv && !f.lock) {
      const m: Move = moveOf(this.ch, f.mv, f.amp),
        big = this.big(f),
        out = f.t >= m.s - 1 && f.t < m.s + m.a + 2;
      if (big && f.y >= 0 && !m.rest && !m.parry) {
        if (f.t < m.s - crossing(m, big)) [to, rate] = [-20, 0.2];
        else if (f.t < m.s + m.a + m.r * 0.45) [to, rate] = [(m.adv ?? 0) > 9 ? 6 : 15, 0.45];
      }
      if (m.leap && f.t < m.s + m.a + m.r * 0.4)
        [to, rate] = f.t < m.s - 3 ? [-m.leap * 0.3, 0.3] : [m.leap, f.t < m.s + m.a + 2 ? 0.55 : 0.1];
      if (out && !m.rest) fast = big ? 1 : 0.5;
    } else if (f.lock || ['finish', 'throw', 'hurl', 'smash'].includes(f.st))
      // cutscenes are seen from close by, where a long smear is all there would be to see
      fast = this.filmed ? 0.3 : 1;
    this.lunge += (to - this.lunge) * rate;
    // short limbs leave short streaks
    this.smear = Math.max(fast * Math.min(1, (CHARS[this.ch].height / 300) ** 2), this.smear * 0.5);
    if (this.smear < 0.03) this.smear = 0;
  }

  /** In the middle of an armored move, with a plate left to take a hit. */
  private guarded(f: Fighter) {
    return f.st === 'attack' && isSpecial(f.mv) && !!moveOf(this.ch, f.mv).armor && f.pips > 0;
  }

  /** Bend the arms to where a throw's or ultimate's hands should be, and bring the victim along if they fall short.
   *  Call once both fighters have been updated, and before their cloth. */
  hold(f: Fighter, foe: FighterView, s: Sim) {
    const ult = this.act(f, s),
      now = ult ? ult.n : f.t,
      { ua, fa } = this.look.dim,
      v = s.f[f.id ? 0 : 1],
      // hands go for the neck from the start, not through the head and back to it
      grabs = f.st === 'grab' && v.y === 0 && !v.flat && (v.x - f.x) * f.face < ua + fa + 40,
      grips: Grapple['grips'] = grabs
        ? [[0, 99, 'neck', 'both']]
        : (f.st === 'throw' ? this.look.throws[f.toss].grips : ult?.mine && ult.act.grips) || [],
      p = this.pose,
      cos = Math.cos(p[10] * rad),
      sin = Math.sin(p[10] * rad);
    let any = false,
      touched = false;
    this.hands.forEach((h, n) => {
      const g = grips.find(
        ([from, until, , on]) => now >= from && now < until && (on === 'both' || on === (n ? 'far' : 'near')),
      );
      const own = !g && this.extra?.touch?.[0] === n ? this.extra.touch : null;
      h.k = g ? h.k + (1 - h.k) * 0.4 : own ? h.k + (1 - h.k) * 0.14 : 0;
      if (!g && !own) return;
      if (g) {
        any = true;
        Object.assign(h, foe.handle(g[2], n));
      } else if (own) {
        const [, ahead, up, out] = own,
          c = Math.cos(this.headRot),
          s = Math.sin(this.headRot),
          { head } = this.j;
        touched = true;
        h.x = head.x + (ahead * c + up * s) * this.face;
        h.y = head.y + ahead * s - up * c;
        h.z = out;
      }
      const from = n ? this.j.s2 : this.j.s1,
        dx = (h.x - from.x) * this.face,
        dy = h.y - from.y,
        far = Math.hypot(dx, dy) || 1,
        len = Math.max(Math.abs(ua - fa) + 4, Math.min(ua + fa - 2, far)),
        x = ((dx * cos + dy * sin) / far) * len,
        y = ((dy * cos - dx * sin) / far) * len,
        upper = Math.atan2(x, y) - Math.acos((ua * ua + len * len - fa * fa) / (2 * ua * len)),
        fore = Math.atan2(x - Math.sin(upper) * ua, y - Math.cos(upper) * ua);
      [upper, fore].forEach((a, i) => {
        const at = n * 2 + 2 + i,
          turn = a / rad - p[at];
        p[at] += (turn - 360 * Math.round(turn / 360)) * h.k;
        this.body[at] = p[at];
      });
    });
    if (any || touched) this.solve(f);
    if (!any || grabs) return;
    const on = this.hands.filter((h) => h.k),
      short = (of: 'x' | 'y') =>
        on.reduce((sum, h) => sum + (this.j[h === this.hands[0] ? 'h1' : 'h2'][of] - h[of]) * h.k, 0) /
        on.length,
      dx = short('x'),
      // hands that can't reach as high as that hold on lower down, instead of pulling them into the floor
      dy = Math.min(short('y'), Math.max(0, -ANKLE - Math.max(foe.j.f1.y, foe.j.f2.y)));
    for (const q of new Set(Object.values(foe.j) as Pt[])) {
      q.x += dx;
      q.y += dy;
    }
    for (const h of on) {
      h.x += dx;
      h.y += dy;
    }
  }

  /** Where on this fighter a hand takes hold. The near hand goes on the near side. */
  private handle(on: 'neck' | 'waist' | 'foot', n: number): Omit<Hand, 'k'> {
    const { hip, chest, head, f1 } = this.j,
      side = n ? -1 : 1,
      between = (a: Pt, b: Pt, k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    if (on === 'foot') return { ...f1, z: side * 8 };
    if (on === 'waist') return { ...between(hip, chest, 0.3 + n * 0.15), z: side * 26 };
    return { ...between(chest, head, 0.25), z: side * 13 };
  }

  /** A blow leaves its mark where it landed. */
  /** Whether a place in the fight is inside this body, so that blood can land on it. */
  holds(x: number, y: number, z: number) {
    return within(x, y, z, this.j);
  }
  take({ x, y, z, r }: Drop) {
    // red from head to toe, nobody has a face or clothes any more
    const most = this.filmed ? SOAKED : SPLASHED + this.dmg * SPLASHED;
    if (this.soaked > most && Math.random() < 0.94) return true;
    this.soaked++;
    const { head } = this.j;
    if (this.filmed && Math.hypot(x - head.x, y - head.y) < 46) {
      if (++this.masked > MASKED) return true;
      r = r * 0.4 - 1;
    }
    this.wounds.splash({ x, y, z, r: this.filmed ? 3 + r : 2 + r * 0.7 }, this.j);
    return true;
  }
  wound(b: Blow, from?: FighterView) {
    this.wounds.strike(b, this.j);
    this.sting = 0;
    const chestY = this.j.chest.y,
      hipY = this.j.hip.y;
    this.blow = {
      // a blow at the collar takes the head with it
      at: b.y < chestY + (hipY - chestY) * 0.42 ? 'high' : b.y < this.j.hip.y + 10 ? 'mid' : 'low',
      force: b.force,
      up: false,
    };
    // the blow spins whatever it hit: away from the arm or leg it came with, or else one way and then the other
    const way = from?.swing(b.x, b.y);
    this.blow.up = !!way && way.y < -0.55;
    this.spun = way?.side ?? -this.spun;
    const by = this.spun * Math.min(1.6, 0.5 + b.force),
      { hips, chest, head, roll } = this.sway;
    if (this.blow.at === 'high') head.v += by * 13;
    if (this.blow.at === 'low') hips.v += by * 9;
    else chest.v += by * 9;
    roll.v += by * 3;
    // and it has turned already when the pause shows it
    head.x += by * (this.blow.at === 'high' ? 20 : 6);
    chest.x += by * 10;
    this.shove(b, way);
  }
  /** A push that leaves no mark, like a blow on a raised guard. */
  shove({ x, y, dir, force }: Pick<Blow, 'x' | 'y' | 'dir' | 'force'>, way = { x: dir, y: 0 }) {
    if (!this.footing) return;
    const { hip, chest } = this.j;
    const push = {
      ahead: (Math.abs(way.x) < 0.3 ? 0.3 * dir : way.x) * this.face,
      up: -way.y,
      force: 0.35 + force * 0.85,
      at: clamp((hip.y - y) / Math.max(40, hip.y - chest.y), -1, 1.5),
    };
    this.recoil.push(push);
    this.recoil.jar(push);
  }
  /** The way a hand or foot of theirs is moving that has just reached a place, and which side of the body it is on. */
  private swing(x: number, y: number) {
    const was = this.been[0];
    if (!was) return;
    let best: { x: number; y: number; side: number } | undefined,
      near = 150;
    for (const [key, side] of [
      ['h1', 1],
      ['h2', -1],
      ['f1', 1],
      ['f2', -1],
    ] as const) {
      const at = this.j[key],
        [dx, dy] = [at.x - was[key].x, at.y - was[key].y],
        speed = Math.hypot(dx, dy),
        far = Math.hypot(at.x - x, at.y - y);
      if (speed < 14 || speed > 400 || far > near) continue;
      near = far;
      best = { x: dx / speed, y: dy / speed, side: side * this.face };
    }
    return best;
  }

  private solve(f: Fighter) {
    const p = this.pose,
      { dim: D, shoulders, hips } = this.look,
      s = this.face;
    const d = (o: Pt, a: number, l: number): Pt => ({
      x: o.x + Math.sin(a * rad) * l,
      y: o.y + Math.cos(a * rad) * l,
    });
    const O = { x: 0, y: 0 },
      up = 180 - p[0];
    const chest = d(O, up, D.torso),
      ax = { x: Math.cos(p[0] * rad), y: Math.sin(p[0] * rad) };
    const off = (o: Pt, k: number, dn: number): Pt => ({
      x: o.x + ax.x * k - Math.sin(up * rad) * dn,
      y: o.y + ax.y * k - Math.cos(up * rad) * dn,
    });
    const s1 = off(chest, shoulders[0], shoulders[2]),
      s2 = off(chest, shoulders[1], shoulders[2]);
    const e1 = d(s1, p[2], D.ua),
      h1 = d(e1, p[3], D.fa),
      e2 = d(s2, p[4], D.ua),
      h2 = d(e2, p[5], D.fa);
    const l1 = { x: hips[0], y: 4 },
      l2 = { x: hips[1], y: 4 };
    const k1 = d(l1, p[6], D.thigh),
      f1 = d(k1, p[7], D.shin),
      k2 = d(l2, p[8], D.thigh),
      f2 = d(k2, p[9], D.shin);
    const head = d(chest, up - p[1] * 0.5, D.neck + 6);
    const j: Joints = {
      hip: O,
      chest,
      head,
      s1,
      e1,
      h1,
      s2,
      e2,
      h2,
      k1,
      f1,
      k2,
      f2,
      tip: d(h1, p[11], 132),
      grip: d(h1, p[11] + 180, 22),
    };
    const c = Math.cos(p[10] * rad),
      n = Math.sin(p[10] * rad);
    let low = -1e9;
    const rad2: Partial<Record<keyof Joints, number>> = {
      hip: 18,
      chest: 20,
      head: 26,
      f1: 13,
      f2: 13,
      k1: 12,
      k2: 12,
    };
    for (const key of Object.keys(j) as (keyof Joints)[]) {
      const q = j[key],
        x = (q.x * c - q.y * n) * this.puff,
        y = (q.x * n + q.y * c) * this.puff;
      j[key] = { x: f.x + (x + this.lunge + this.recoil.give.x) * s, y };
      const r = rad2[key];
      if (r) low = Math.max(low, y + r * this.puff);
    }
    const seen = new Set<Pt>(),
      height = this.hips === undefined ? low - f.y - f.lift : this.hips;
    this.low = low;
    for (const q of Object.values(j))
      if (!seen.has(q)) {
        seen.add(q);
        q.y -= height;
      }
    this.headRot = (p[0] * 0.45 + p[1] * 0.8 + p[10]) * rad;
    this.j = j;
  }

  /** Move hair and cloth, once the body is where it will be drawn. */
  cloth() {
    const { j, face: s } = this,
      t = this.time,
      wind = -s * 0.22 + Math.sin(t * 0.045) * 0.16 + Math.sin(t * 0.13) * 0.07;
    const r = this.headRot,
      H = (x: number, y: number): Pt => ({
        x: j.head.x + (x * Math.cos(r) - y * Math.sin(r)) * s,
        y: j.head.y + x * Math.sin(r) + y * Math.cos(r),
      });
    this.look.drape(this, H, wind);
  }

  /** Ink outlines, flat colour, a shadow edge, wounds, then a rim light. */
  paint(c: C2, parts: Part[], ink: number, rimC = this.pal.rim) {
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.lineWidth = ink;
    for (const q of parts) c.stroke(q.p);
    for (const q of parts) {
      c.fillStyle = q.c;
      c.fill(q.p);
      c.save();
      c.clip(q.p);
      c.fillStyle = q.s;
      c.fill(inverse(q.p, this.face * 5, -7), 'evenodd');
      if (q.w) this.bleed(c, q.w);
      c.globalAlpha = 0.9;
      c.fillStyle = rimC;
      c.fill(inverse(q.p, -this.face * 0.5, 2.4), 'evenodd');
      c.globalAlpha = 1;
      q.post?.();
      c.restore();
    }
  }

  /** Blood soaks in as the fighter loses health. */
  private bleed(c: C2, w: { a: Pt; b: Pt; r: number; seed: number }) {
    const lvl = clamp(this.dmg * 0.7 + this.bloody * 0.5);
    for (let i = 0; i < 7; i++) {
      const h = hash(w.seed * 13 + i * 7.7);
      if (lvl < 0.12 + h * 0.8) continue;
      const t = hash(w.seed + i * 3.1),
        x = w.a.x + (w.b.x - w.a.x) * t + (hash(i + w.seed * 5) - 0.5) * w.r * 1.7,
        y = w.a.y + (w.b.y - w.a.y) * t + (hash(i * 2 + w.seed) - 0.5) * w.r * 1.5;
      const r = w.r * (0.18 + 0.34 * hash(i * 9 + w.seed));
      c.fillStyle = i % 3 ? '#c4001f' : '#7a0018';
      c.beginPath();
      c.ellipse(x, y, r * 1.3, r, h * 3, 0, 7);
      c.ellipse(x + r * 1.4, y - r * 0.6, r * 0.45, r * 0.35, 0, 0, 7);
      c.fill();
      c.fillRect(x - r * 0.3, y, r * 0.5, r * (1.5 + h * 3));
    }
    drawScars(c, this.wounds, w.seed, w.a, w.b, w.r, this.pal.skin);
  }

  /** Foot `len` long at ankle a, below knee k. Flattens out as it nears the ground. */
  boot(a: Pt, k: Pt, seed: number, len: number, col: string, shade: string): Part {
    const s = this.face,
      an = Math.atan2(a.x - k.x, a.y - k.y);
    const near = clamp(1 - (-a.y - 14) / 40) * (Math.abs(this.pose[10]) > 30 ? 0 : 1);
    let dx = Math.cos(an) * s,
      dy = -Math.sin(an) * s; // perpendicular to the shin, toes forward
    dx = dx * (1 - near) + near;
    dy *= 1 - near;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const P = (f: number, u: number): [number, number] => [
      a.x + (dx * f + dy * u) * s,
      a.y + dy * f - Math.abs(dx) * u + (Math.abs(dx) < 0.3 ? 0 : 0),
    ];
    const p = new Path2D(),
      L = len;
    p.moveTo(...P(-13, 10));
    p.lineTo(...P(-14, -11));
    p.lineTo(...P(L, -11));
    p.quadraticCurveTo(...P(L + 3, -2), ...P(L - 14, 3));
    p.quadraticCurveTo(...P(14, 8), ...P(12, 14));
    p.closePath();
    return {
      p,
      c: col,
      s: shade,
      w: { a, b: { x: a.x + s * 30, y: a.y }, r: 12, seed },
    };
  }

  /** Head is drawn in its own space so it can be reused at any size for portraits. */
  drawHead(c: C2, x: number, y: number, scale: number, rot: number, face: number) {
    c.save();
    c.translate(x, y);
    c.scale(face * scale, scale);
    c.rotate(rot);
    const f = this.face;
    this.face = 1; // local space faces +x
    this.look.drawHead(this, c);
    this.face = f;
    c.restore();
  }

  drawTrail(c: C2) {
    const T = this.trail,
      P = this.pal;
    c.save();
    c.globalCompositeOperation = 'lighter';
    if (this.look.actor) {
      this.drawWake(c);
      c.restore();
      return;
    }
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1],
        b = T[i];
      if (!a.on || !b.on || Math.hypot(a.b.x - b.b.x, a.b.y - b.b.y) > 320) continue;
      const k = i / T.length;
      for (const [col, m, al] of [
        [P.glow2, 0, 0.55],
        [P.glow, 0.35, 0.8],
        ['#ffffff', 0.75, 0.95],
      ] as const) {
        if (!this.look.sharp && m > 0.7) continue;
        const L = (t: { a: Pt; b: Pt }) =>
          [t.a.x + (t.b.x - t.a.x) * m, t.a.y + (t.b.y - t.a.y) * m] as const;
        c.globalAlpha = al * k * k;
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(...L(a));
        c.lineTo(a.b.x, a.b.y);
        c.lineTo(b.b.x, b.b.y);
        c.lineTo(...L(b));
        c.fill();
      }
    }
    c.restore();
  }

  /** The same for 3D fighters: a thin line of light along the way the hand came, which thins out behind it. */
  private drawWake(c: C2) {
    const at = this.trail.slice(-6).map(({ a, b, on }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on })),
      from = at.map(({ on }) => on).lastIndexOf(false) + 1,
      way = at.slice(from),
      n = way.length - 1;
    if (n < 1) return;
    // an arm swings about its shoulder, so the way from one step to the next is an arc
    const line: [x: number, y: number][] = [],
      { s1, s2 } = this.j,
      [mx, my] = [(s1.x + s2.x) / 2, (s1.y + s2.y) / 2];
    for (let i = 0; i < n; i++) {
      const [q, r] = [way[i], way[i + 1]],
        [from, to] = [q, r].map(({ x, y }) => ({
          a: Math.atan2(y - my, x - mx),
          l: Math.hypot(x - mx, y - my),
        })),
        turn = to.a - from.a - Math.PI * 2 * Math.round((to.a - from.a) / Math.PI / 2);
      if (Math.hypot(r.x - q.x, r.y - q.y) > 320) line.length = 0;
      else
        for (let k = 0; k < 8; k++) {
          const a = from.a + (turn * k) / 8,
            l = from.l + ((to.l - from.l) * k) / 8;
          line.push([mx + Math.cos(a) * l, my + Math.sin(a) * l]);
        }
    }
    const [head, tail] = [way[n], line[0]];
    if (!tail || Math.hypot(head.x - tail[0], head.y - tail[1]) < 30) return;
    line.push([head.x, head.y]);
    const fade = (col: string) => {
      const g = c.createLinearGradient(tail[0], tail[1], head.x, head.y);
      g.addColorStop(0, col + '00');
      g.addColorStop(1, col);
      return g;
    };
    for (const [col, wide, alpha] of [
      [this.pal.glow2, 15, 0.1],
      [this.pal.glow, 9, 0.16],
      [this.pal.glow, 4, 0.2],
      ['#ffffff', 1.4, 0.3],
    ] as const) {
      const sides = [1, -1].map((side) =>
        line.map(([x, y], i) => {
          const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
            w = (side * wide * i) / line.length / l;
          return [x - (b[1] - a[1]) * w, y + (b[0] - a[0]) * w] as const;
        }),
      );
      c.globalAlpha = alpha;
      c.fillStyle = fade(col);
      c.beginPath();
      for (const [x, y] of [...sides[0], ...sides[1].reverse()]) c.lineTo(x, y);
      c.fill();
    }
  }

  /** The arm or leg that is crossing the screen, drawn as one torn streak along its path. For drawn fighters. */
  drawSmear(c: C2) {
    const was = this.been[0],
      { j, smear: k } = this,
      colours = this.look.smear?.(this.pal);
    if (!k || !was || !colours) return;
    const jump = Math.hypot(j.hip.x - was.hip.x, j.hip.y - was.hip.y);
    if (jump > 130) return; // they were somewhere else entirely
    for (const [a, b, leg] of [
      ['e2', 'h2', 0],
      ['k2', 'f2', 1],
      ['k1', 'f1', 1],
      ['e1', 'h1', 0],
    ] as const) {
      const far = Math.hypot(j[b].x - was[b].x, j[b].y - was[b].y);
      if (far < 46 || far > 420) continue;
      const root = leg ? j.hip : a === 'e1' ? j.s1 : j.s2,
        // round the shoulder or hip, not straight across
        on = (p: Pt, q: Pt, t: number): Pt => {
          const x = p.x + (q.x - p.x) * t,
            y = p.y + (q.y - p.y) * t,
            r0 = Math.hypot(p.x - root.x, p.y - root.y),
            r1 = Math.hypot(q.x - root.x, q.y - root.y),
            r = r0 + (r1 - r0) * t,
            d = Math.max(20, Math.hypot(x - root.x, y - root.y)),
            m = 1 + (Math.min(1.5, r / d) - 1) * 0.85;
          return { x: root.x + (x - root.x) * m, y: root.y + (y - root.y) * m };
        },
        path = new Path2D(),
        from = 1 - k * 0.86,
        N = 6;
      path.moveTo(j[b].x, j[b].y);
      for (let i = 1; i <= N; i++) {
        const q = on(j[b], was[b], (i / N) * (1 - from));
        path.lineTo(q.x, q.y);
      }
      // torn into tails at the far end
      for (let i = 1; i < 6; i++) {
        const t =
            (1 - from) * (i % 2 ? 0.45 + hash(this.time + i) * 0.2 : 0.8 + hash(this.time * 3 + i) * 0.2),
          p = on(j[b], was[b], t),
          q = on(j[a], was[a], t),
          m = i / 6;
        path.lineTo(p.x + (q.x - p.x) * m, p.y + (q.y - p.y) * m);
      }
      path.lineTo(j[a].x, j[a].y);
      path.closePath();
      c.save();
      c.lineJoin = 'round';
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.stroke(path);
      c.fillStyle = colours[leg];
      c.fill(path);
      c.restore();
    }
  }

  /** Everything, aura included. */
  draw(c: C2) {
    this.drawAura(c);
    this.drawBody(c);
  }
  drawAura(c: C2) {
    const { j, look, pal: P } = this;
    // 3D fighters burn round the edges instead, as flames drawn behind them would end up in front
    if (this.aura > 0.02 && !look.actor) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      const t = this.time;
      for (let i = 0; i < 16; i++) {
        const q = (t * 0.03 + i / 16) % 1,
          x = j.hip.x + Math.sin(i * 2.4) * look.auraWidth * (1 - q * 0.6),
          y = -10 - q * 360 + (j.hip.y + 160) * 0.8,
          h = 70 * (1 - q) + 14;
        c.globalAlpha = this.aura * (1 - q) * 0.55;
        c.fillStyle = i % 2 ? P.glow : P.glow2;
        c.beginPath();
        c.moveTo(x - 13 * (1 - q), y);
        c.quadraticCurveTo(x + Math.sin(t * 0.2 + i) * 14, y - h, x, y - h * 1.7);
        c.quadraticCurveTo(x + 8, y - h * 0.6, x + 13 * (1 - q), y);
        c.fill();
      }
      c.restore();
    }
  }
  drawBody(c: C2) {
    const { j, look, pal: P } = this;
    if (look.drawBody) return look.drawBody(this, c);
    look.drawBack(this, c);
    this.drawSmear(c);
    this.paint(
      c,
      this.tails.slice(0, 2).map((h, i) => ({
        p: h.path(),
        c: look.tailColor(P),
        s: look.tailColor(P),
        w: { a: h.p[0], b: h.p[5], r: 18, seed: 70 + i },
      })),
      8,
    );
    look.drawArm(this, c, j.s2, j.e2, j.h2, 10, true);
    look.drawLeg(this, c, { x: j.hip.x + this.face * 6, y: j.hip.y + 4 }, j.k2, j.f2, 20, true);
    look.drawLeg(this, c, { x: j.hip.x - this.face * 4, y: j.hip.y + 4 }, j.k1, j.f1, 30, false);
    this.paint(
      c,
      this.tails
        .slice(2)
        .map((h, i) => ({ p: h.path(), c: P.a, s: P.aS, w: { a: h.p[0], b: h.p[5], r: 18, seed: 80 + i } })),
      8,
    );
    this.paint(c, [{ p: limb(j.chest, j.head, ...look.neck), c: P.skinS, s: P.skinS }], 7);
    look.drawTorso(this, c);
    if (this.warp.head > 0.05)
      this.drawHead(c, j.head.x, j.head.y, look.headScale * this.warp.head, this.headRot, this.face);
    look.drawFront?.(this, c);
    look.drawArm(this, c, j.s1, j.e1, j.h1, 50, false);
    look.drawTop?.(this, c);
  }
}
