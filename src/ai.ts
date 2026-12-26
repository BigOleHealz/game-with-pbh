import { ComboPlayer } from './combos.ts';
import {
  CHARS,
  lands,
  moveOf,
  SPECIALS,
  type Combo,
  type ComboLevel,
  type Move,
  type MoveId,
  type SpecialId,
} from './moves.ts';
import { Arena, type Fire, type Hazard, type StageObject } from './arena.ts';
import type { Difficulty } from './settings.ts';
import { FIRE } from './things.ts';
import {
  AMP,
  CROUCH,
  ESCAPE,
  GRAB,
  noInput,
  SLAM_RANGE,
  TUCK,
  type Fighter,
  type Input,
  type Proj,
  type Sim,
} from './sim.ts';

/** How far off something that has to be jumped is when the CPU leaves the ground. */
const LEAP = 95;

/** How well a CPU chosen on the menu plays. It only ever changes what the CPU sees and decides,
 *  never health or damage. */
export interface Level {
  /** From 0 to 1: blocking, noticing hazards, escaping throws, finishing combos and picking harder ones. */
  skill: number;
  /** Frames before it notices what the opponent has done. */
  see: number;
  /** Frames between decisions, and how many more at random. */
  wait: [number, number];
  /** Chance of just standing there instead of deciding. */
  idle: number;
  /** Chance of answering an attack or a shot as soon as it notices it. */
  guard: number;
  /** Chance of going for the opening after an attack that didn't hit it. */
  punish: number;
  /** Chance that a special is powered up, when there is meter for it. */
  amp: number;
  /** Chance of using its fighter's trick, and its surroundings, when the moment is right. */
  trick: number;
  /** Blocks an attack it keeps seeing on purpose, and hits back the moment it can. */
  counter?: boolean;
}
export const CPU: Record<Difficulty, Level> = {
  easy: { skill: 0.18, see: 28, wait: [22, 20], idle: 0.3, guard: 0.1, punish: 0, amp: 0, trick: 0.1 },
  normal: {
    skill: 0.42,
    see: 17,
    wait: [13, 12],
    idle: 0.08,
    guard: 0.3,
    punish: 0.2,
    amp: 0.2,
    trick: 0.35,
  },
  hard: { skill: 0.7, see: 14, wait: [7, 9], idle: 0, guard: 0.65, punish: 0.6, amp: 0.45, trick: 0.7 },
  nightmare: {
    skill: 1,
    see: 11,
    wait: [4, 5],
    idle: 0,
    guard: 0.92,
    punish: 0.95,
    amp: 0.65,
    trick: 1,
    counter: true,
  },
};

/** What can be seen of the opponent. It reaches a CPU with a level late. */
type Seen = Pick<Fighter, 'st' | 'mv' | 'amp' | 't' | 'stun' | 'y' | 'hidden' | 'landed'>;
/**
 * An attack someone can fall into using over and over. All of their shots count as one.
 * One that only answers the CPU's own attack is no habit: that is good blocking.
 */
type Habit = MoveId | 'shot' | 'answer';
/** What it can answer with. */
type Blow = 'lp' | 'lk' | 'hp' | 'chp' | 'fsp';
/** Shots thrown from further away than this are not worth batting back. */
const BAT_BACK = 420;
/** How often a CPU with a level takes the chance for a special that only suits that moment. */
const DARE = 0.3;
/** Free to start something. */
const FREE = ['idle', 'walk', 'crouch', 'dash'];

/**
 * CPU player: picks a short plan based on range, reacts to attacks with some probability.
 *
 * Given a number it is the reference CPU, which sees everything at once. The balance check, the recorded
 * fights and the demo use it, so what it does must only change on purpose. Given a level it is an
 * opponent for a person: it sees late, and answers what it sees.
 */
export class AI {
  t = 0;
  plan: Input = noInput();
  /** The combo under way, if any. */
  combo = new ComboPlayer([]);
  /** How much the opponent has been blocking lately, from 0 to 1. */
  wall = 0;
  /** Frames left of having made up its mind to throw. */
  private stalk = 0;
  /** Has decided whether to escape the throw it is in. */
  tried = false;
  /** How it means to get up, and whether it has thought about breaking out of this combo. */
  private rise: 'l' | 'r' | 'stay' | null = null;
  private stuck = false;
  /** Frames left of pressing back badly, so that a block isn't a parry. */
  private fumble = 0;
  /** The hazard they are standing in, and whether they have noticed. */
  private fled: Hazard | Fire | null = null;
  private wary = false;
  id: 0 | 1;
  skill: number;
  level: Level | null;
  /** The opponent over the last few frames, oldest first. */
  private past: Seen[] = [];
  /** The attack last seen, to tell a new one from more of the same. */
  private last: Seen | null = null;
  /** Going for the opening that attack leaves. */
  private eager = false;
  private noticed = new WeakSet<Proj>();
  /** Shots it has thought about getting past. */
  private weighed = new WeakSet<Proj | StageObject>();
  /** The last few attacks it has seen, and the one they keep repeating, if there is one. */
  private seen: Habit[] = [];
  private habit: Habit | null = null;
  /** How long since it last attacked, or for one that counters, since they last blocked.
   *  What comes before then may only be an answer to that. */
  private calm = 0;
  /** How long since they last attacked. */
  private quiet = 0;
  /** Its last blow was blocked, and it has not moved since. */
  private blocked = false;
  /** Up against someone who mixes lobs with straight shots, where hurrying in only means walking into one. */
  private lobs = false;
  /** The answer it is trying to a repeated attack and from how far, and the ones that have already lost to it. */
  private trying: string | null = null;
  private failed: string[] = [];
  private hitting = false;
  constructor(id: 0 | 1, level: number | Level = 0.55) {
    this.id = id;
    this.level = typeof level === 'number' ? null : level;
    this.skill = typeof level === 'number' ? level : level.skill;
  }

  think(s: Sim): Input {
    const i = this.decide(s);
    // the screen stops as an ultimate begins. Nobody mashes into that: they watch, and hold a direction
    if (this.level && s.freeze > 0) i.press = null;
    if (this.level?.counter && !i.press) this.steady(s.f[this.id], i);
    return i;
  }

  /** Letting go of a direction and pressing it again is a dash, often out of a block or into a shot.
   *  The other direction for a moment in between makes it two plain steps. */
  private steady(f: Fighter, i: Input) {
    const way = i.r && !f.prevR ? 1 : i.l && !f.prevL ? -1 : 0;
    if (way && f.tapT > 1 && f.tapDir === way) [i.l, i.r] = [i.r, i.l];
  }

  private decide(s: Sim): Input {
    const f = s.f[this.id],
      real = s.f[this.id ? 0 : 1],
      o = this.level ? this.recall(real) : real;
    const d = Math.abs(o.x - f.x),
      fwd = o.x >= f.x ? 'r' : 'l',
      back = fwd === 'r' ? 'l' : 'r';
    if (s.phase !== 'fight' && s.phase !== 'dizzy') return noInput();
    // a block that works makes a throw more tempting, and one that ends makes it less so
    this.wall =
      o.st === 'block'
        ? Math.min(1, this.wall + 0.02)
        : this.wall * (o.st === 'attack' || o.reel ? 0.985 : 0.998);
    if (f.st === 'held') {
      const i = noInput();
      if (o.st === 'throw' && !this.tried && real.t >= 5 && real.t < ESCAPE) {
        this.tried = true;
        if (s.rnd() < this.skill * 0.6) i.press = 'th';
      }
      return i;
    }
    this.tried = false;
    if (f.st === 'down') {
      // mostly on the spot, and out of a corner if they are in one
      if (!this.rise) {
        const cornered = Math.abs(f.x) > s.arena.def.half - 260 && Math.sign(f.x) !== Math.sign(o.x - f.x),
          k = s.rnd();
        this.rise = k < (cornered ? 0.45 : 0.2) ? fwd : k < 0.42 && !cornered ? back : 'stay';
      }
      const i = noInput();
      if (this.rise !== 'stay') i[this.rise] = true;
      return i;
    }
    this.rise = null;
    if (!f.reel) this.stuck = false;
    else if (!this.stuck && s.breakable(f)) {
      // half an ultimate is a lot to pay, unless they are losing
      this.stuck = true;
      const i = noInput(),
        // trap after trap won't let go by itself
        trapped = this.level?.counter && this.shooter() && !!o.mv && moveOf(o.ch, o.mv).proj?.speed === 0;
      if (s.rnd() < this.skill * (trapped ? 0.9 : f.meter >= 100 ? 0.15 : f.hp < 45 ? 0.6 : 0.25))
        i.press = 'th';
      return i;
    }
    this.stalk = o.reel || f.reel ? 0 : Math.max(0, this.stalk - 1);
    if (this.level) this.cash(s, f, o);
    if (!this.combo.done) {
      // keep going while it works: a hit still has them reeling, or this one is on its way
      if (o.reel || (f.st === 'attack' && !f.landed)) {
        const i = s.hitstop > 0 || s.freeze > 0 ? noInput() : this.combo.think(f);
        // weaker players drop theirs
        if (i.press && s.rnd() > 0.72 + this.skill * 0.3) this.combo = new ComboPlayer([]);
        if (this.level && i.press === 'sp' && f.meter >= AMP && s.rnd() < this.level.amp) i.press = 'ex';
        return i;
      }
      this.combo = new ComboPlayer([]);
    }
    // out of the way of a hazard that is about to strike, if they notice it
    const trap = s.arena.hazards.find((h) => {
      const run = Arena.speed(h),
        near = h.spec.half + CHARS[f.ch].half + 25,
        ahead = (f.x - h.x) * Math.sign(run);
      return h.st !== 'rest' && (run ? ahead > -near && ahead < near + LEAP : Math.abs(f.x - h.x) < near);
    });
    const blaze = s.arena.fires.find((q) => Math.abs(q.x - f.x) < FIRE.half + CHARS[f.ch].half),
      flee = trap ?? blaze;
    if (flee && s.phase === 'fight' && !['attack', 'lift', 'hurl', 'smash', 'grab', 'throw'].includes(f.st)) {
      if (this.fled !== flee) this.wary = s.rnd() < 0.3 + this.skill * 0.7;
      this.fled = flee;
      // not into a shot, for one that counters
      if (this.wary && !(this.level?.counter && !this.lobs && this.coming(s, f))) {
        const i = noInput(),
          side = f.x === flee.x ? (this.id ? 1 : -1) : Math.sign(f.x - flee.x);
        if (trap && Arena.speed(trap)) i.u = true;
        // one that stays low can be jumped by whoever has no time to walk off it
        else if (trap && trap.spec.height < 80 && trap.st === 'warn' && trap.t < 14)
          i.u = i[side > 0 ? 'r' : 'l'] = true;
        else i[side > 0 ? 'r' : 'l'] = true;
        return i;
      }
    } else if (!flee) this.fled = null;
    const dodge = this.dodge(s, f, o);
    if (dodge) {
      const i = noInput();
      this.aim(i, dodge, fwd, back);
      this.t = 10;
      this.plan = noInput();
      return i;
    }
    if (this.level) {
      const answer = this.reflex(s, f, o, d, fwd, back);
      if (answer) return answer;
    }
    if (f.st === 'attack' || f.st === 'grab' || f.st === 'throw') return noInput();
    if (f.st === 'lift' || f.st === 'hurl' || f.st === 'smash') return noInput();
    if (--this.t > 0) {
      const p = { ...this.plan };
      this.plan.press = null;
      if (this.fumble > 0 && --this.fumble === 1) {
        p[back] = false;
        // so that pressing it again is not a dash
        if (this.level?.counter) p[fwd] = true;
      }
      return p;
    }
    const r = () => s.rnd();
    this.fumble = 0;
    const i = noInput();
    const [wait, more] = this.level?.wait ?? [this.skill < 0.5 ? 15 : 7, 12];
    this.t = wait + Math.floor(r() * more); // weaker players hesitate
    if (this.level && s.phase === 'fight' && f.st !== 'carry' && r() < this.level.idle)
      return (this.plan = i);
    if (s.phase === 'dizzy') {
      this.t = 6;
      if (s.pt < 70) return (this.plan = i);
      if (d > 190) i[fwd] = true;
      else {
        // any of the finishers there are
        const n = Math.floor(r() * (s.arena.def.finisher ? 4 : 3));
        i.press = (['hp', 'lk', 'lk', 'th'] as const)[n];
        i.d = n === 2;
      }
      this.plan = { ...i, press: null };
      return i;
    }
    if (f.st === 'carry') {
      if (d < SLAM_RANGE - 20 || (d < 620 && r() < 0.45)) i.press = 'gr';
      else i[fwd] = true;
      this.plan = { ...i, press: null };
      return i;
    }
    if (
      (o.st === 'splat' || o.rung || (this.level && o.st === 'asleep')) &&
      d < 420 &&
      r() < 0.35 + this.skill * 0.5
    ) {
      // stuck to the wall, under a bell, or asleep: one free hit
      i[fwd] = true;
      if (d < 170) i.press = 'hp';
      this.t = 3;
      this.plan = { ...i, press: null };
      return i;
    }
    const rock = s.arena.objects.find((q) => q.hot === o.id),
      see = this.level?.see ?? 0;
    const crush =
      (rock && Math.abs(rock.x - f.x) < 330) || (o.st === 'smash' && d < 240) || (o.st === 'hurl' && d < 330);
    const m = o.mv ? moveOf(o.ch, o.mv, o.amp) : null;
    const flying = this.level?.counter ? this.coming(s, f) : undefined;
    const danger =
      crush ||
      (o.st === 'attack' && m && o.t < m.s + m.a && d < this.threat(f, o, m) && !this.later(f, m, d)) ||
      s.proj.some(
        (p) =>
          p.owner !== this.id &&
          p.vx &&
          p.t >= see &&
          Math.abs(p.x - f.x) < (this.level?.counter ? this.brace(f, p) : 260),
      );
    const snare = s.proj.some(
      (p) =>
        p.owner !== this.id &&
        !p.vx &&
        p.t >= see &&
        (p.x - f.x) * (o.x - f.x) > 0 &&
        Math.abs(p.x - f.x) < 170,
    );
    if (flying && !crush && this.over(f, flying) === 'duck') {
      i.d = true;
      this.t = Math.ceil((Math.abs(flying.x - f.x) + 60) / Math.abs(flying.vx));
    } else if (danger && r() < this.skill) {
      this.defend(s, f, o, d, i, fwd, back, !!crush, flying ? moveOf(flying.ch, flying.mv, flying.amp) : m);
      // and an ultimate is blocked until it is over
      if (this.level && o.mv === 'super' && m) this.t = s.freeze + m.s + m.a;
    } else if (snare && f.st !== 'jump' && r() < this.skill) {
      i.u = true;
      i[fwd] = true;
      this.t = 4;
    } else if (o.y < -90 && d < 170 && r() < this.skill) {
      i.d = true;
      i.press = 'hp';
    } else if (this.level && this.outwit(s, f, o, d, i, fwd, back)) {
      // the same attack too many times
    } else if (this.level && this.trick(s, f, o, d, i, fwd, back)) {
      // the fighter's own trick
    } else if (f.meter >= 100 && d < 330 && r() < 0.4) i.press = 'su';
    else if (d > 260 && s.reachable(f) && r() < 0.6) i.press = 'gr';
    else if (d > 260 && this.fetch(s, f, d) && r() < 0.35) {
      i[this.fetch(s, f, d)!.x > f.x ? 'r' : 'l'] = true;
      this.t += 12;
    } else if (d > 480) {
      if (r() < 0.3) this.special(s, f, o, d, i, fwd, back);
      else {
        i[fwd] = true;
        this.t += 8;
      }
    } else if (d > 230) {
      const k = r();
      if (k < 0.5 + this.wall * 0.2)
        i[fwd] = true; // someone who only blocks has to be thrown
      else if (k < 0.74) this.special(s, f, o, d, i, fwd, back);
      else if (k < 0.86) {
        i.u = true;
        i[fwd] = true;
        this.t = 4;
      } else i[back] = true;
    } else if (f.st === 'jump') {
      if (f.vy > 0 && o.y - f.y < 200) {
        i.press = r() < 0.5 ? 'hp' : r() < 0.6 ? 'lk' : 'lp';
        this.combo = new ComboPlayer(this.pick(f, r));
      }
    } else if (o.y >= 0 && (this.stalk || r() < 0.05 + this.wall * (0.3 + this.skill * 0.5))) {
      // walk up, wait for the block to end, then throw. Sometimes to the other side
      const near = d < CHARS[f.ch].half + CHARS[o.ch].half + GRAB.reach;
      if (near && !(o.st === 'block' && o.stun > GRAB.from)) {
        i.press = 'th';
        if (this.level ? this.throwsBack(s, f, o) : r() < 0.4) i[back] = true;
        this.stalk = 0;
      } else {
        this.stalk ||= 50;
        i[fwd] = true;
        this.t = 4;
      }
    } else {
      const k = r();
      if (k < 0.34) {
        i.press = 'lp';
        this.combo = new ComboPlayer(['lk', 'hp']);
        const c = this.pick(f, r);
        if (c[0] === 'lp' || c[0] === 'cl') {
          i.d = c[0] === 'cl';
          this.combo = new ComboPlayer(c.slice(1));
        }
      } else if (k < 0.52) i.press = 'hp';
      else if (k < 0.64) i.press = 'lk';
      else if (k < 0.75) {
        i.d = true;
        i.press = 'lk';
      } else if (k < 0.83) {
        i.d = true;
        i.press = 'hp';
        this.combo = new ComboPlayer(CHARS[f.ch].combos.medium.slice(1));
      } else if (k < 0.9) this.special(s, f, o, d, i, fwd, back);
      else {
        i[back] = true;
      }
    }
    this.plan = { ...i, press: null };
    return i;
  }

  /** Hold the direction for a special, and press it. */
  private aim(i: Input, mv: SpecialId, fwd: 'l' | 'r', back: 'l' | 'r', ex = false) {
    if (mv === 'fsp') i[fwd] = true;
    if (mv === 'bsp') i[back] = true;
    if (mv === 'dsp') i.d = true;
    i.press = ex ? 'ex' : 'sp';
  }
  /** A special that suits the distance and the moment, sometimes powered up. */
  private special(s: Sim, f: Fighter, o: Fighter, d: number, i: Input, fwd: 'l' | 'r', back: 'l' | 'r') {
    const odds = SPECIALS.map((mv) => this.suits(s, f, o, d, mv));
    let k = s.rnd() * odds.reduce((a, b) => a + b, 0);
    const mv = SPECIALS.find((_, n) => (k -= odds[n]) < 0);
    if (!mv) i[fwd] = true;
    else this.aim(i, mv, fwd, back, f.meter >= AMP && s.rnd() < (this.level?.amp ?? 0.3));
  }
  /** How good an idea a special is from here. 0 is a waste of time. */
  private suits(s: Sim, f: Fighter, o: Fighter, d: number, mv: SpecialId): number {
    const m = moveOf(f.ch, mv),
      { trait } = CHARS[f.ch],
      shot = m.proj;
    if (m.parry) return 0; // only as an answer
    if (m.rest) return d > 420 && !o.hidden ? 0.8 : 0;
    if (shot) {
      if (!shot.speed) {
        const out = s.proj.find((p) => p.owner === f.id && !p.vx);
        if (!out) return d > 240 ? 1 : 0;
        // worth trading places with if it is on their other side, or if they are too close for comfort
        if (trait.kind !== 'swaps' || !f.pips) return 0;
        const behind = (out.x - o.x) * f.face;
        return behind > 40 && behind < 230 ? 1.3 : d < 130 && Math.abs(out.x - o.x) > 260 ? 0.5 : 0;
      }
      if (shot.g) return Math.abs(d - lands(shot) + 60) < 150 ? 1.2 : 0;
      if (shot.life) return d > 110 && d < 90 + shot.speed * shot.life ? 1 : 0;
      return d > 230 && (trait.kind !== 'ammo' || f.pips) ? 1.4 : 0;
    }
    const reach = this.reach(f, o, mv);
    if (m.blink) return d > 200 ? 0.8 : 0.2;
    if (d > reach) return 0;
    if (m.drop) return d > 200 ? 0.8 : 0.3;
    if (m.lvl === 'crush') return 0.35 + this.wall * 3;
    if (trait.spend === mv) return f.pips;
    if (m.pull) return d > 210 ? 1.4 : 0;
    return 1;
  }
  /** The opponent as a CPU with a level knows them: where they are now, doing what they did a moment ago. */
  private recall(o: Fighter): Fighter {
    const { st, mv, amp, t, stun, y, hidden, landed } = o;
    this.past.push({ st, mv, amp, t, stun, y, hidden, landed });
    while (this.past.length > this.level!.see + 1) this.past.shift();
    return { ...o, ...this.past[0] };
  }

  /** How close an attack has to be to worry about. With a level, shots and ultimates worry from further off. */
  private threat(f: Fighter, o: Fighter, m: Move): number {
    if (!this.level) return 290;
    if (o.mv === 'super') return this.reach(o, f, 'super') + 60;
    // from up there they come down wherever they like
    if (m.drop) return Infinity;
    return m.proj?.speed ? 560 : 290;
  }

  /** Whether a shot being thrown will be seen in flight in time to block it, so that there is time to keep coming. */
  private later(f: Fighter, m: Move, d: number): boolean {
    const l = this.level!,
      v = m.proj?.speed;
    return (
      !!l?.counter && !!v && !this.lobs && (d - 90 - this.edge(f, m)) / (v + CHARS[f.ch].speed) > l.see + 4
    );
  }
  /** How far off the middle of a shot is when it touches them. */
  private edge(f: Fighter, m: Move): number {
    const [x, , w] = m.proj!.box;
    return Math.max(-x, x + w) + CHARS[f.ch].half;
  }
  /** The nearest shot that is about to land. */
  private coming(s: Sim, f: Fighter): Proj | undefined {
    const off = (p: Proj) => Math.abs(p.x - f.x);
    return s.proj
      .filter(
        (p) =>
          p.owner !== this.id &&
          (f.x - p.x) * p.vx > 0 &&
          p.t >= this.level!.see &&
          off(p) < this.brace(f, p),
      )
      .sort((a, b) => off(a) / Math.abs(a.vx) - off(b) / Math.abs(b.vx))[0];
  }
  /** How close a shot can come before it is time to block. */
  private brace(f: Fighter, p: Proj): number {
    const m = moveOf(p.ch, p.mv, p.amp);
    if (this.lobs) return Math.min(320, Math.abs(p.vx) * 17 + 50);
    // blocking high is walking backwards, so not a moment too early
    return this.edge(f, m) + (m.lvl === 'over' ? 14 + this.closing(f, p) * 8 : (Math.abs(p.vx) + 5) * 8);
  }
  /** How fast a shot gets closer to someone blocking it. */
  private closing(f: Fighter, p: Proj): number {
    const v = Math.abs(p.vx);
    return moveOf(p.ch, p.mv, p.amp).lvl === 'over' ? Math.max(2, v - CHARS[f.ch].speed * 0.78) : v;
  }

  /** Block, jump or get out of the way of what is coming. */
  private defend(
    s: Sim,
    f: Fighter,
    o: Fighter,
    d: number,
    i: Input,
    fwd: 'l' | 'r',
    back: 'l' | 'r',
    crush: boolean,
    m: Move | null,
  ) {
    // nothing catches an ultimate, so a CPU with a level doesn't try
    const out =
      s.rnd() < 0.22 &&
      !crush &&
      !(this.level?.counter && this.coming(s, f)) &&
      !(this.level && o.mv === 'super') &&
      this.escape(f, o, d);
    if (out) this.aim(i, out, fwd, back);
    else if (m?.lvl === 'crush' && f.st !== 'jump') {
      i.u = true;
      i[back] = true;
    } else {
      i[back] = true;
      i.d = m?.lvl !== 'over';
      // a person can be fooled about how high to block
      if (this.level && (m?.lvl === 'low' || m?.lvl === 'over') && s.rnd() > 0.4 + this.skill * 0.6)
        i.d = !i.d;
      this.t = 16;
      // perfect timing is for good players, and even they don't always have it
      if (s.rnd() > this.skill * 0.2) this.fumble = 2;
      // already holding back can't be a parry, nor can blocking a shot this early, and letting go now could be just as the blow lands
      if (this.level?.counter && ((back === 'l' ? f.prevL : f.prevR) || this.coming(s, f))) this.fumble = 0;
    }
  }

  /** How to let a shot go by. A lob, or one that is too big, has to be blocked. */
  private over(f: Fighter, p: Proj): 'duck' | 'jump' | null {
    const { box, g } = moveOf(p.ch, p.mv, p.amp).proj!,
      { height, jump } = CHARS[f.ch],
      top = p.y + box[1];
    if (g) return null;
    if (top + box[3] <= -height * CROUCH) return 'duck';
    return -top < (jump * jump) / 1.9 + TUCK - 25 ? 'jump' : null;
  }

  /** A special that gets past the next shot or sends it back, if this is the moment for one. It thinks about each shot
   *  once. */
  private dodge(s: Sim, f: Fighter, o: Fighter): SpecialId | undefined {
    if (s.phase !== 'fight' || !FREE.includes(f.st)) return;
    for (const p of s.proj) {
      if (
        p.owner === this.id ||
        (f.x - p.x) * p.vx <= 0 ||
        p.t < (this.level?.see ?? 0) ||
        this.weighed.has(p)
      )
        continue;
      const mv = SPECIALS.find(
        (q) => Math.abs(o.x - f.x) < this.gets(f, o, q) && this.beats(f, moveOf(f.ch, q), p),
      );
      if (!mv) continue;
      this.weighed.add(p);
      if (s.rnd() < (this.level?.trick ?? this.skill) * 0.6) return mv;
    }
    const mv = SPECIALS.find((q) => moveOf(f.ch, q).bats);
    if (!mv) return;
    // the same thing can be thrown again
    for (const q of s.arena.objects) if (q.hot === null) this.weighed.delete(q);
    const rock = s.arena.objects.find((q) => q.hot === o.id && (f.x - q.x) * q.vx > 0);
    if (!rock || this.weighed.has(rock)) return;
    const m = moveOf(f.ch, mv),
      met = (Math.abs(rock.x - f.x) - m.box[0] - m.box[2] * 0.7) / Math.abs(rock.vx);
    if (met < m.s || met >= m.s + m.a - 1 || rock.y + (rock.vy + met * 0.4) * met > m.box[1] + m.box[3])
      return;
    this.weighed.add(rock);
    if (s.rnd() < (this.level?.trick ?? this.skill) * 0.25) return mv;
  }
  /** How near the one who threw it has to be. From further away, their next shot would arrive before this move is over. */
  private gets(f: Fighter, o: Fighter, mv: SpecialId): number {
    return moveOf(f.ch, mv).bats ? BAT_BACK : this.reach(f, o, mv);
  }
  /** Whether move m, begun now, gets the better of shot p. */
  private beats(f: Fighter, m: Move, p: Proj): boolean {
    const { box, g } = moveOf(p.ch, p.mv, p.amp).proj!,
      off = Math.abs(p.x - f.x),
      v = Math.abs(p.vx),
      edge = this.edge(f, moveOf(p.ch, p.mv, p.amp));
    if (m.bats) {
      const met = (off - m.box[0] - m.box[2] * 0.7) / v;
      return met >= m.s && met < m.s + m.a - 1;
    }
    // they have to be under way when it arrives, and still be when it has gone by
    if (m.proj || !m.adv || (off - edge) / v < 5) return false;
    if (m.s + (off + edge - m.s * v) / (v + m.adv) > m.s + m.a - 1) return false;
    if (m.through) return true;
    const low = -(p.y + box[1] + box[3]);
    return !g && ((!!m.over && low + box[3] < m.over) || (!!m.duck && low > CHARS[f.ch].height * m.duck));
  }

  /** What a CPU with a level does the moment it notices something, without waiting for its next decision. */
  private reflex(s: Sim, f: Fighter, o: Fighter, d: number, fwd: 'l' | 'r', back: 'l' | 'r'): Input | null {
    const l = this.level!,
      seen = this.past[0],
      attack = seen.st === 'attack' && !!seen.mv,
      fresh = attack && (this.last?.st !== 'attack' || this.last.mv !== seen.mv || seen.t < this.last.t),
      volley = s.proj.find(
        (p) =>
          p.owner !== this.id &&
          p.t >= l.see &&
          (f.x - p.x) * p.vx > 0 &&
          Math.abs(p.x - f.x) < (l.counter ? this.brace(f, p) : Math.min(320, Math.abs(p.vx) * 17 + 50)) &&
          !this.noticed.has(p),
      );
    this.last = seen;
    this.lobs = SPECIALS.some((mv) => moveOf(o.ch, mv).proj?.g);
    if (!attack) this.eager = false;
    this.calm = (l.counter ? seen.st === 'block' : f.st === 'attack') ? 0 : this.calm + 1;
    this.quiet = attack ? 0 : this.quiet + 1;
    if (fresh) {
      if (this.calm > 30) this.study(moveOf(o.ch, seen.mv!).proj ? 'shot' : seen.mv!);
      else this.study('answer');
      this.eager = s.rnd() < (this.habit && this.habit !== 'answer' ? Math.max(l.punish, l.trick) : l.punish);
    }
    const was = this.blocked;
    this.blocked = f.st === 'block' && f.stun > 0;
    if (this.trying && f.st !== 'attack' && this.t < 6) {
      // beaten to it: something else next time
      if (f.reel) this.failed.push(this.trying);
      this.trying = null;
    }
    if (s.phase !== 'fight' || !(FREE.includes(f.st) || f.st === 'block')) return null;
    if (
      l.counter &&
      was &&
      !this.blocked &&
      (this.poke(o) || (this.shooter() && !(seen.mv && moveOf(o.ch, seen.mv).proj)))
    ) {
      const from = Math.round(d / 40),
        all = (['chp', 'fsp', 'hp', 'lk', 'lp'] as const).filter(
          (q) => !moveOf(f.ch, q).proj && d <= this.reach(f, o, q) - 5,
        ),
        b = all.find((q) => !this.failed.includes(q + from));
      // nothing works from here: block another, and start over
      if (!b) this.failed = [];
      else {
        this.trying = b + from;
        this.combo = new ComboPlayer([]);
        this.t = 6;
        this.plan = noInput();
        return this.hit(b, fwd);
      }
    }
    // one look at each shot, taken as soon as it is free to do something about it
    if (volley) this.noticed.add(volley);
    const m = attack ? moveOf(o.ch, seen.mv!, seen.amp) : null,
      // having seen it start, it knows how far along it must be by now
      now = seen.t + l.see;
    // an attack that missed it, or an ultimate it blocked, which leaves them open for a long time
    if (
      this.eager &&
      m &&
      (!seen.landed || this.habit || seen.mv === 'super') &&
      now >= m.s + m.a &&
      FREE.includes(f.st) &&
      !(l.counter && s.proj.some((p) => p.owner !== this.id && (f.x - p.x) * p.vx > 0))
    ) {
      const left = m.s + m.a + m.r - now;
      const b = (
        l.counter && !m.proj ? (['hp', 'chp', 'fsp', 'lk', 'lp'] as const) : (['hp', 'lk', 'lp'] as const)
      ).find((b) => {
        const q = moveOf(f.ch, b);
        return !q.proj && q.s < left && d <= this.reach(f, o, b);
      });
      if (b) {
        this.eager = false;
        const c = this.pick(f, () => s.rnd());
        this.combo = new ComboPlayer(c[0] === b ? c.slice(1) : []);
        this.t = 6;
        this.plan = noInput();
        return this.hit(b, fwd);
      }
    }
    // someone busy setting a trap: hit them before it can bite
    if (l.counter && m?.proj && !m.proj.speed && FREE.includes(f.st)) {
      const left = m.s + (m.proj.arm ?? 0) - now;
      const b = (['hp', 'chp', 'fsp', 'lk', 'lp'] as const).find((b) => {
        const q = moveOf(f.ch, b);
        return !q.proj && q.s < left && d <= this.reach(f, o, b);
      });
      if (b) {
        const c = this.pick(f, () => s.rnd());
        this.combo = new ComboPlayer(c[0] === b ? c.slice(1) : []);
        this.t = 6;
        this.plan = noInput();
        return this.hit(b, fwd);
      }
    }
    // jump over a shot they are known for as they wind up, to land on them. Once it is in the air it is too late
    if (l.counter && fresh && this.shooter() && !this.lobs && !this.coming(s, f) && f.st !== 'block')
      if (this.clears(f, m!, m!.s - now, d) && s.rnd() < 0.8) {
        const i = noInput();
        i.u = i[fwd] = true;
        this.t = 4;
        this.plan = { ...i };
        return i;
      }
    // duck a shot at head height
    const over = volley && this.over(f, volley);
    if (over === 'duck' && !(l.counter && this.coming(s, f) !== volley) && s.rnd() < l.guard) {
      const i = noInput();
      i.d = true;
      this.t = Math.ceil((Math.abs(volley!.x - f.x) + 60) / Math.abs(volley!.vx));
      this.plan = { ...i };
      return i;
    }
    // jump a lower one, and come down closer to whoever threw it
    if (over === 'jump' && f.st !== 'block' && d > 240 && !l.counter && s.rnd() < l.trick * 0.7) {
      const i = noInput();
      i.u = true;
      i[fwd] = true;
      this.t = 4;
      this.plan = { ...i, press: null };
      return i;
    }
    // a swing within reach, or someone winding up to throw: the shot is coming before it can be seen
    const shot = m?.proj?.speed,
      strike =
        fresh &&
        !!m &&
        seen.t < m.s + m.a &&
        !(m.proj && !shot) &&
        // one that counters keeps coming until the shot is close
        !this.later(f, m, d) &&
        d < this.threat(f, { ...o, mv: seen.mv }, m);
    // someone known for their shots hardly ever gets one past it
    if (!(strike || volley) || s.rnd() >= (this.shooter() ? 0.99 : l.guard)) return null;
    const i = noInput();
    // how long to keep it up: past the shot's arrival, or the whole of an ultimate
    // what is already in the air comes first
    const first = l.counter ? this.coming(s, f) : undefined;
    let hold = 14;
    if (first)
      hold =
        Math.ceil(
          (Math.abs(first.x - f.x) - this.edge(f, moveOf(first.ch, first.mv, first.amp))) /
            this.closing(f, first),
        ) + 4;
    else if (strike && shot) hold = Math.min(45, Math.max(0, m.s - now) + Math.round(d / shot) + 4);
    if (strike && seen.mv === 'super') hold = s.freeze + m.s + m.a;
    // armor that is left is better spent swinging than cowering, though it does nothing against an ultimate
    const armored =
      CHARS[f.ch].trait.kind === 'plates' && f.pips && seen.mv !== 'super'
        ? SPECIALS.find((mv) => moveOf(f.ch, mv).armor && d <= this.reach(f, o, mv))
        : undefined;
    if (strike && armored && m.lvl !== 'crush' && s.rnd() < l.trick * 0.5) this.aim(i, armored, fwd, back);
    else {
      this.defend(
        s,
        f,
        o,
        d,
        i,
        fwd,
        back,
        false,
        first ? moveOf(first.ch, first.mv, first.amp) : strike ? m : null,
      );
    }
    this.t = hold;
    this.plan = { ...i, press: null };
    return i;
  }

  /** Remember an attack. Four of the last five being the same is a habit. */
  private study(mv: Habit) {
    this.seen.push(mv);
    if (this.seen.length > 5) this.seen.shift();
    const was = this.habit;
    this.habit = this.seen.filter((q) => q === mv).length > 3 ? mv : null;
    if (this.habit !== was) this.failed = [];
  }
  /** The buttons for one blow. */
  private hit(mv: Blow, fwd: 'l' | 'r'): Input {
    const i = noInput();
    i.d = mv === 'chp';
    i[fwd] = mv === 'fsp';
    i.press = mv === 'fsp' ? 'sp' : mv === 'chp' ? 'hp' : mv;
    return i;
  }
  /** Two shots in five attacks is enough to come in on, for one that counters. */
  private shooter(): boolean {
    return !!this.level!.counter && this.quiet < 60 && this.seen.filter((q) => q === 'shot').length > 1;
  }
  /** In the middle of an attack, with nothing else coming for a moment. */
  private busy(o: Fighter): boolean {
    if (o.st !== 'attack' || !o.mv) return false;
    const m = moveOf(o.ch, o.mv, o.amp);
    return o.t + this.level!.see < m.s + m.a + m.r - 6;
  }
  /** Whether a jump forward right now goes over a shot that leaves in `wait` frames, and lands within reach. */
  private clears(f: Fighter, m: Move, wait: number, d: number): boolean {
    const shot = m.proj;
    if (!shot?.speed || shot.g || shot.life || wait < 0) return false;
    const { speed, jump, height } = CHARS[f.ch],
      edge = this.edge(f, m) + 8,
      top = 8 - shot.y - shot.box[1];
    // one to duck
    if (shot.y + shot.box[1] + shot.box[3] <= -height * CROUCH) return false;
    let feet = 0,
      up = jump,
      t = 0;
    for (; t < 2 || feet > 0; t++) {
      feet += up;
      up -= up < 0 ? 1.3 : 0.95;
      const gap = d - 90 - t * speed * 1.35 - Math.max(0, t - wait) * shot.speed;
      if (t >= wait && Math.abs(gap) < edge && feet + TUCK < top) return false;
    }
    const left = d - t * speed * 1.35;
    return left > -40 && left < 260;
  }
  /** The attack they keep repeating, if it is one to block and answer. */
  private poke(o: Fighter): MoveId | null {
    const mv = this.habit;
    return mv && mv !== 'answer' && mv !== 'shot' && !moveOf(o.ch, mv).blink ? mv : null;
  }
  /** Beat someone who does the same thing over and over: come in under their shots, and jump over their pokes. */
  private outwit(
    s: Sim,
    f: Fighter,
    o: Fighter,
    d: number,
    i: Input,
    fwd: 'l' | 'r',
    back: 'l' | 'r',
  ): boolean {
    const mv = this.shooter() ? 'shot' : this.habit;
    if (!mv || mv === 'answer' || s.phase !== 'fight' || f.st === 'jump' || s.rnd() >= this.level!.trick)
      return false;
    if (mv === 'shot') {
      // only one shot can be out at a time, so while it is, the same buttons are a rush
      if (
        this.level!.counter &&
        !['hurt', 'launched', 'down', 'block'].includes(o.st) &&
        !this.busy(o) &&
        !moveOf(o.ch, 'fsp').proj &&
        // from further off it can be seen coming
        d < Math.min(300, this.reach(o, f, 'fsp')) &&
        s.proj.some((p) => p.owner === o.id && p.mv === 'sp' && p.vx)
      ) {
        i[back] = i.d = true;
        this.t = 4;
        return true;
      }
      if (d < 190) return false;
      i[fwd] = true;
      this.t = 5;
      return true;
    }
    // no use coming to meet someone who appears wherever they like
    if (moveOf(o.ch, mv).blink) return false;
    // a blow that quick can't be blocked on sight, so expect it
    const far = d - this.reach(o, f, mv);
    if (far > 120 || !['attack', 'walk', 'idle', 'crouch'].includes(o.st)) return false;
    if (this.level!.counter) {
      if (far > 40 || this.quiet > 45) return false;
      i[back] = true;
      i.d = moveOf(o.ch, mv).lvl !== 'over';
      this.t = 4;
      return true;
    }
    if (far > 5) {
      i.u = true;
      i[fwd] = true;
      this.t = 3;
      return true;
    }
    // block most of them, and hit back in between
    const jab = (['cl', 'lp', 'lk'] as const).find((q) => d < this.reach(f, o, q) - 10);
    if (jab && o.st !== 'attack' && s.rnd() < 0.5) {
      i.d = jab === 'cl';
      i.press = jab === 'lk' ? 'lk' : 'lp';
      this.combo = new ComboPlayer(jab === 'lk' ? ['hp'] : ['lk', 'hp']);
      return true;
    }
    i[back] = true;
    i.d = moveOf(o.ch, mv).lvl !== 'over';
    this.t = 6;
    return true;
  }

  /** A full meter goes on the end of a combo, where it can't be blocked. */
  private cash(s: Sim, f: Fighter, o: Fighter) {
    const hit = f.st === 'attack' && f.landed && f.mv !== 'super';
    if (hit && !this.hitting && f.meter >= 100 && o.st !== 'block' && this.combo.done)
      if (s.rnd() < this.level!.trick * 0.8) this.combo = new ComboPlayer(['super']);
    this.hitting = hit;
  }

  /** Use what only this fighter has, when the moment has come. */
  private trick(
    s: Sim,
    f: Fighter,
    o: Fighter,
    d: number,
    i: Input,
    fwd: 'l' | 'r',
    back: 'l' | 'r',
  ): boolean {
    const { kind, max, spend, from } = CHARS[f.ch].trait;
    if (s.phase !== 'fight' || f.st === 'jump' || s.rnd() >= this.level!.trick) return false;
    // every cut there can be: open them all
    if (kind === 'wounds' && spend && f.pips >= max && d <= this.reach(f, o, spend)) {
      this.aim(i, spend, fwd, back);
      return true;
    }
    // a temper about to boil over: the next special comes powered up for nothing
    if (kind === 'temper' && f.pips >= max && d < 330) {
      this.special(s, f, o, d, i, fwd, back);
      return !!i.press;
    }
    // one hit short of the big one
    if (kind === 'count' && from && f.pips === max - 1) {
      const b = (['lk', 'hp'] as const).find((b) => from[b] && d <= this.reach(f, o, b));
      if (b) i.press = b;
      return !!b;
    }
    return this.dare(s, f, o, d, i, fwd, back);
  }

  /** The big specials that only suit one moment, which would hardly be seen if they waited to be drawn at random. */
  private dare(
    s: Sim,
    f: Fighter,
    o: Fighter,
    d: number,
    i: Input,
    fwd: 'l' | 'r',
    back: 'l' | 'r',
  ): boolean {
    const mv = SPECIALS.find((q) => {
      const m = moveOf(f.ch, q);
      // no block stops it: for someone who hides behind one
      if (m.lvl === 'crush' && !m.drop)
        return d < this.reach(f, o, q) - 15 && (o.st === 'block' || this.wall > 0.3);
      // for someone who has just been swinging, and will again
      return m.parry && d < 210 && this.quiet < 40 && FREE.includes(o.st);
    });
    if (!mv || s.rnd() >= DARE) return false;
    this.aim(i, mv, fwd, back, f.meter >= AMP && s.rnd() < this.level!.amp);
    return true;
  }

  /** How far away this move still connects. */
  private reach(f: Fighter, o: Fighter, mv: MoveId): number {
    const m = moveOf(f.ch, mv);
    if (m.drop) return 700;
    return m.box[0] + m.box[2] + (m.adv ?? 0) * m.a + CHARS[o.ch].half;
  }

  /** Which way to throw: into a hazard that is about to strike, or else into the nearer wall. */
  private throwsBack(s: Sim, f: Fighter, o: Fighter): boolean {
    if (s.rnd() >= this.level!.trick) return s.rnd() < 0.4;
    const trap = s.arena.hazards.find((h) => h.st !== 'rest'),
      to = trap && Math.abs(trap.x - f.x) > 60 ? trap.x : (f.x || 1) * Infinity;
    return Math.sign(to - f.x) !== Math.sign(o.x - f.x);
  }

  /** A special that gets out of trouble: one that catches a strike, or that nothing can touch. */
  private escape(f: Fighter, o: Fighter, d: number): SpecialId | undefined {
    return SPECIALS.find((mv) => {
      const m = moveOf(f.ch, mv);
      return (m.parry && o.st === 'attack' && d < 260) || (m.ghost && m.ghost[0] < 3 && d < 170);
    });
  }

  /** Better players go for harder combos. */
  private pick(f: Fighter, r: () => number): Combo {
    const k = r(),
      level: ComboLevel = k < this.skill * 0.35 ? 'hard' : k < this.skill ? 'medium' : 'easy';
    return CHARS[f.ch].combos[level];
  }

  /** Something to pick up that is closer than the opponent. */
  private fetch(s: Sim, f: Fighter, d: number): StageObject | undefined {
    return s.arena.objects.find(
      (q) => q.spec.lift && !q.gone && q.by === null && q.y === 0 && Math.abs(q.x - f.x) < Math.min(380, d),
    );
  }
}
