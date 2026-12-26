// Pure game simulation: no DOM, no rendering. It emits events that fx/audio react to.
import {
  Arena,
  boxOf,
  sizeOf,
  touches,
  type Body,
  type Hazard,
  type StageEv,
  type StageObject,
} from './arena.ts';
import { blockFeel, COUNTER_HIT, hitFeel, powerOf, type Power } from './impact.ts';
import {
  CHARS,
  isSpecial,
  moveOf,
  SHOT_AT,
  type Beat,
  type Blow,
  type Box,
  type CharId,
  type Encore,
  type Ending,
  type Fatality,
  type Finisher,
  type KillStyle,
  type Kind,
  type Move,
  type MoveId,
  type Scene,
  type SpecialId,
  type Spot,
} from './moves.ts';
import { STAGES, type StageDef } from './stages.ts';
import { FIRE } from './things.ts';

/** 'gr' is light and heavy together: pick something up. With nothing in reach it is a heavy.
 *  'th' is light and kick together: throw, or break out of a throw or a combo. In the middle of a combo of
 *  your own it is a kick.
 *  'ex' is heavy and special together: a powered-up special. Without the meter for it, a plain one. */
export type Btn = 'lp' | 'hp' | 'lk' | 'sp' | 'su' | 'gr' | 'th' | 'ex';
export interface Input {
  l: boolean;
  r: boolean;
  u: boolean;
  d: boolean;
  press: Btn | null;
}
export const noInput = (): Input => ({ l: false, r: false, u: false, d: false, press: null });

/** An attack waiting to come out, with the directions held when it was pressed. */
export interface Press {
  b: Btn;
  l: boolean;
  r: boolean;
  d: boolean;
  /** Ticks until it is forgotten. */
  t: number;
}

export type State =
  | 'idle'
  | 'walk'
  | 'crouch'
  | 'jump'
  | 'land'
  | 'dash'
  | 'attack'
  | 'lift'
  | 'carry'
  | 'hurl'
  | 'smash'
  | 'grab'
  | 'throw'
  | 'part'
  | 'hurt'
  | 'block'
  | 'launched'
  | 'splat'
  | 'asleep'
  | 'down'
  | 'getup'
  | 'roll'
  | 'dizzy'
  | 'held'
  | 'finish'
  | 'win'
  | 'dead';

export interface Fighter {
  id: 0 | 1;
  ch: CharId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  hp: number;
  lag: number;
  meter: number;
  st: State;
  t: number;
  mv: MoveId | null;
  /** The current special is powered up. */
  amp: boolean;
  /** Marks of this fighter's trait, and progress towards the next. */
  pips: number;
  pipT: number;
  /** Ticks left in which they can't be put to sleep again. */
  awake: number;
  landed: boolean;
  stun: number;
  juggle: number;
  combo: number;
  comboT: number;
  comboDmg: number;
  /** The last attack of theirs that hit. */
  struck: MoveId | null;
  /** Has stepped in a trap, and not got over it yet. */
  snared: boolean;
  /** Oldest first, so buttons pressed in quick succession come out in that order. */
  buf: Press[];
  /** Up was pressed this recently, in ticks. */
  upT: number;
  /** A dash waiting for the fighter to be free, and for how long. */
  dashDir: number;
  dashT: number;
  /** Lights in a row. */
  lights: number;
  /** The throw being tried or done, or the special that has caught someone. */
  toss: 'fwd' | 'back' | SpecialId;
  /** Ticks left in which they can't be thrown, after blocking, being hit or getting up. */
  safe: number;
  /** Hit, and not free to act since. Hits on a reeling fighter are one combo. */
  reel: boolean;
  /** Spiked, so they bounce when they reach the floor. */
  bounce: boolean;
  /** Has hit a wall since they were last free to act, which only counts once. */
  smashed: boolean;
  /** How much of its damage the current ultimate does. Less at the end of a combo. */
  cut: number;
  low: boolean;
  hidden: boolean;
  /** Killed by something heavy, and squashed under it. */
  flat: boolean;
  /** Under a bell, and good for nothing until it stops ringing. */
  rung: boolean;
  wins: number;
  lock: number;
  tapDir: number;
  tapT: number;
  prevL: boolean;
  prevR: boolean;
  /** Runs down from the last press of back. A hit that lands early in it is parried. */
  guardT: number;
  /** The way they are rolling as they get up. */
  rollDir: 1 | -1;
  lift: number;
  rot: number;
  phase: number;
}
export interface Proj {
  owner: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The way it was thrown, which a trap keeps. */
  dir: 1 | -1;
  t: number;
  dead: boolean;
  ch: CharId;
  mv: MoveId;
  amp: boolean;
}
export type Phase = 'intro' | 'fight' | 'ko' | 'dizzy' | 'finisher' | 'end';

/** Moves with little behind them. */
const LIGHT: MoveId[] = ['lp', 'cl', 'lk', 'clk'];
/** Whose it was, and with which move. A throw is no move, and the arena is nobody. */
export interface By {
  ch: CharId;
  mv?: MoveId;
}
export type Ev =
  | StageEv
  | {
      e: 'hit';
      x: number;
      y: number;
      dir: number;
      gore: number;
      kind: Kind;
      vic: 0 | 1;
      dmg: number;
      power: Power;
      /** It caught the victim in the middle of an attack of their own. */
      counter?: boolean;
      by?: By;
    }
  /** `vic` is missing when two projectiles or objects meet. */
  | { e: 'block'; x: number; y: number; dir: number; power: Power; vic?: 0 | 1; by?: By }
  /** Thrown into the wall at x. dir points out of the arena. */
  | { e: 'splat'; vic: 0 | 1; x: number; y: number; dir: number }
  | { e: 'whoosh'; ch: CharId; who: 0 | 1; heavy: boolean }
  | { e: 'shoot'; ch: CharId; mv: MoveId; x: number; y: number; dir: number }
  | { e: 'superStart'; who: 0 | 1 }
  | { e: 'superEnd'; who: 0 | 1; x: number; y: number }
  | {
      e: 'land' | 'jump' | 'slam' | 'dash';
      x: number;
      dir: number;
      /** How fast, on the way down. */ hard?: number;
      /** Who came down, or with a move, what they threw. */ by?: By;
    }
  | { e: 'round'; n: number }
  | { e: 'fight' | 'ko' | 'finishThem' }
  /** Nobody won the round: a double knockout, or time ran out on equal health. Sudden death follows. */
  | { e: 'draw' }
  /** A second ticked off the end of the clock, with `n` left. */
  | { e: 'tick'; n: number }
  | { e: 'finisherStart'; who: 0 | 1 }
  | { e: 'lift'; who: 0 | 1; x: number }
  | { e: 'hurl'; who: 0 | 1; x: number; y: number; slam: boolean }
  /** Something stuck to `vic` hurts them, or `who` pulls it off themselves. */
  | { e: 'gnaw'; vic: 0 | 1; kind: string; x: number; y: number }
  | { e: 'pull'; who: 0 | 1; kind: string; x: number; y: number }
  /** Standing in a fire. */
  | { e: 'scorch'; vic: 0 | 1; x: number }
  | { e: 'grab' | 'part'; x: number; y: number }
  /** A block at the last moment, which leaves the attacker open. dir is the way the attack was going. */
  | { e: 'deflect'; who: 0 | 1; x: number; y: number; dir: number }
  /** `who` spent half the meter to break out of a combo. */
  | { e: 'breaker'; who: 0 | 1; x: number; y: number }
  /** Getting up with a roll. */
  | { e: 'roll'; x: number; dir: number }
  /** A special is powered up. */
  | { e: 'amp'; who: 0 | 1; x: number; y: number }
  /** An armored move took a hit without flinching, or a strike was caught and is about to be answered. */
  | { e: 'armor' | 'parry'; who: 0 | 1; x: number; y: number; dir: number }
  /** Someone very heavy has come down out of the sky. */
  | { e: 'quake'; who: 0 | 1; x: number; big: number }
  /** `who` has knocked a shot back where it came from, which is where dir points. */
  | { e: 'bat'; who: 0 | 1; x: number; y: number; dir: number }
  /** `who`'s trait paid off. x and y are where. */
  | { e: 'trait'; who: 0 | 1; x: number; y: number }
  /** Someone slept without being disturbed. */
  | { e: 'rest'; who: 0 | 1; x: number }
  | { e: 'crush'; vic: 0 | 1; x: number }
  | { e: 'cut'; vic: 0 | 1; x: number; y: number }
  | { e: 'blink'; x0: number; x1: number; y: number }
  | { e: 'dice'; vic: 0 | 1; style: Exclude<KillStyle, 'flat'> }
  | { e: 'strain'; x: number; y: number }
  | { e: 'win'; who: 0 | 1; perfect: boolean; gore: boolean };

const HP = 100;
/** Ticks on the clock at the start of a round. */
export const ROUND_TIME = 60 * 60;
/** A drawn round is settled with one point of health each, so the first clean hit wins it. */
export const SUDDEN = { hp: 1, time: 15 * 60 };
/** The clock counts aloud from this many seconds. */
export const COUNTDOWN = 10;
/** Ticks an attack or a jump pressed too early is remembered. */
const BUFFER = 9;
/** A combo without an ultimate ends at this many hits or this much health: the victim is knocked away
 *  and can't be hit until they get up. */
export const COMBO = { hits: 12, dmg: 40 };
/** How far someone jumping pulls up their feet, so that shots at waist height can be jumped. */
export const TUCK = 90;
/** How tall someone is while crouching, next to standing. */
export const CROUCH = 0.64;
/** Hits a launched fighter can take before landing. */
const JUGGLE = 6;
/** Thrown into the end of the arena this fast, a fighter sticks to the wall for a while. They can be hit
 *  once more before they get up. */
export const SPLAT = { speed: 7, stick: 56, dmg: 6 };
/** Ticks the fight holds its breath for when an ultimate begins. Time to see it coming, and to block or jump. */
export const OMEN = 44;
/** Being hit goes on in these. Reaching any other state ends the combo. */
const REELING: State[] = ['hurt', 'launched', 'splat', 'held', 'asleep'];
/** Meter to power up a special. Three of these are an ultimate. */
export const AMP = 33;
/** Ticks after sleeping in which a fighter can't be put to sleep again, even if something woke them early. */
const AWAKE = 420;
/** An attack chains into a stronger one, and lights into up to LIGHTS lights. */
const RANK: Record<MoveId, number> = {
  lp: 0,
  cl: 0,
  alp: 0,
  lk: 1,
  clk: 1,
  alk: 1,
  hp: 2,
  chp: 2,
  ahp: 2,
  sp: 3,
  fsp: 3,
  dsp: 3,
  bsp: 3,
  super: 4,
};
const POWER: Record<Btn, number> = { lp: 0, lk: 1, th: 1, hp: 2, gr: 2, sp: 3, ex: 3, su: 4 };
const LIGHTS = 3;
export const airborne = (mv: MoveId | null) => mv === 'alp' || mv === 'alk' || mv === 'ahp';
/** Ticks to get an object overhead. A hit before or after makes the fighter drop it. */
export const LIFT = 26;
/** Throwing: ticks until it leaves the hands, then until the fighter can act again. */
export const HURL = { at: 11, end: 32 };
/** Slamming: the ticks between which it swings down, then as above. */
export const SMASH = { from: 11, to: 17, end: 46 };
/** How close the other fighter has to be for an attack button to slam instead of throw. */
export const SLAM_RANGE = 190;
/** Grabbing: the ticks between which the hands close, how far they reach past two touching bodies, and
 *  when the fighter can act again after missing. Slower than a light attack, so those win. */
export const GRAB = { from: 7, to: 10, reach: 52, end: 34 };
/** Ticks the victim of a throw has to press the throw buttons too. */
export const ESCAPE = 14;
/** Ticks without being thrown after blocking, being hit or getting up. Enough to jump. */
const SAFE = 6;
/** Meter to break out of a combo, how many hits have to land first, and the ticks both are off balance after. */
export const BREAKER = { cost: 50, hits: 2, own: 16, foe: 22 };
/** Blocking at the last moment: back pressed within `window` ticks of the hit. Pressing it again within
 *  `lock` ticks of that opens no new window, so tapping it over and over never parries. The defender can act
 *  after `own` ticks, and whoever struck after `foe` or whatever their attack had left, if that is longer. */
export const PARRY = { window: 6, lock: 20, own: 6, foe: 16, meter: 5 };
/** Getting up with a roll: nothing can hit it until `free`, and from there to `end` anything can. Getting up
 *  in place is quicker, and safe to the end. */
export const ROLL = { speed: 9.5, free: 21, end: 27 };
/** Ticks on the floor, and then to get up in place. */
const RISE = { lie: 26, up: 20 };
/** Frames it takes to get away from a wall before a finisher. */
const MAKE_ROOM = 12;
/** How close the winner has to be to start a finisher. */
const FINISH_RANGE = 230;
/** Ticks that the second button of a pair may come after the first. */
const CHORD = 5;
/** Feet stay this far off the floor while stuck to a wall. */
const SPLAT_LOW = 34;
/** Jumping out of the picture: when they leave the floor, how long they take to come down, how high they go, and how fast
 *  they follow the opponent meanwhile. */
const DROP = { up: 9, down: 9, high: 900, speed: 40 };
const HOLDING: State[] = ['lift', 'carry', 'hurl', 'smash'];
/** Where a scene has someone on frame n. */
function glide(path: Spot[], n: number) {
  const i = path.findIndex((p) => p.at > n),
    b = path.at(i)!,
    a = i > 0 ? path[i - 1] : b,
    q = b === a ? 1 : (n - a.at) / (b.at - a.at),
    k = b.blink ? 0 : b.slam ? q * q : q * q * (3 - 2 * q),
    go = (from = 0, to = 0) => from + (to - from) * k;
  return {
    x: go(a.x, b.x),
    y: go(a.y, b.y),
    rot: go(a.rot, b.rot),
    away: !!a.away,
    behind: !!a.behind,
    /** They have just appeared here. */
    blink: !!path.find((p) => p.at === n)?.blink,
  };
}
const other = (i: 0 | 1): 0 | 1 => (i === 0 ? 1 : 0);

export class Sim {
  f: [Fighter, Fighter];
  proj: Proj[] = [];
  ev: Ev[] = [];
  phase: Phase = 'intro';
  pt = 0;
  round = 1;
  clock = ROUND_TIME;
  /** This round is a sudden death. */
  sudden = false;
  /** Nobody won the round that just ended. */
  drawn = false;
  hitstop = 0;
  freeze = 0;
  winner: 0 | 1 = 0;
  /** The finisher under way is the arena's, not the winner's own. */
  fed = false;
  /** Or it is one of the winner's other two. It is remembered until the next match, for what is left lying about. */
  ending: Encore | null = null;
  /** An ultimate has just killed, and is having its own ending. The phase is 'finisher'. */
  fatal = false;
  /** The match ended that way. It is remembered until the next one, for what the winner has kept. */
  spoils = false;
  /** Where the current ultimate happens, which way it faces, and where both fighters were when it began. */
  mark = { x: 0, dir: 1, from: [0, 0, 0] };
  seed: number;
  arena: Arena;

  constructor(a: CharId, b: CharId, seed = 1, stage: StageDef = STAGES.lake, hazards = true) {
    this.seed = seed;
    this.arena = new Arena(stage, hazards);
    this.f = [this.mk(0, a), this.mk(1, b)];
    this.startRound();
  }

  rnd(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private mk(id: 0 | 1, ch: CharId): Fighter {
    const { kind, max } = CHARS[ch].trait;
    return {
      id,
      ch,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      face: 1,
      hp: HP,
      lag: HP,
      meter: 0,
      st: 'idle',
      t: 0,
      mv: null,
      amp: false,
      pips: kind === 'plates' || kind === 'ammo' || kind === 'swaps' ? max : 0,
      pipT: 0,
      awake: 0,
      landed: false,
      stun: 0,
      juggle: 0,
      combo: 0,
      comboT: 0,
      comboDmg: 0,
      struck: null,
      snared: false,
      buf: [],
      upT: 0,
      dashDir: 0,
      dashT: 0,
      lights: 0,
      toss: 'fwd',
      safe: 0,
      reel: false,
      bounce: false,
      smashed: false,
      cut: 1,
      low: false,
      hidden: false,
      flat: false,
      rung: false,
      wins: 0,
      lock: 0,
      tapDir: 0,
      tapT: 0,
      prevL: false,
      prevR: false,
      guardT: 0,
      rollDir: 1,
      lift: 0,
      rot: 0,
      phase: 0,
    };
  }

  startRound() {
    for (const f of this.f) {
      Object.assign(f, this.mk(f.id, f.ch), { wins: f.wins, meter: f.meter });
      f.x = f.id ? 210 : -210;
      f.face = f.id ? -1 : 1;
      if (this.sudden) f.hp = f.lag = SUDDEN.hp;
    }
    this.drawn = this.fatal = this.fed = this.spoils = false;
    this.ending = null;
    this.arena.reset();
    this.proj = [];
    this.phase = 'intro';
    this.pt = 0;
    this.clock = this.sudden ? SUDDEN.time : ROUND_TIME;
    this.hitstop = this.freeze = 0;
    this.ev.push({ e: 'round', n: this.round });
  }

  set(f: Fighter, st: State) {
    if (this.move(f)?.blink) f.hidden = false;
    f.st = st;
    f.t = 0;
    f.rung = false;
    if (st !== 'attack') {
      f.mv = null;
      f.amp = false;
    }
    if (!REELING.includes(st)) f.reel = f.bounce = f.smashed = false;
    if (st !== 'held' && st !== 'throw') f.lift = f.rot = 0;
  }
  move(f: Fighter): Move | null {
    return f.mv ? moveOf(f.ch, f.mv, f.amp) : null;
  }

  step(inp: [Input, Input]) {
    for (const f of this.f) this.remember(f, inp[f.id]);
    if (this.freeze > 0) {
      this.freeze--;
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop--;
      return;
    }
    this.pt++;
    if (this.phase === 'finisher') {
      this.finisher();
      return;
    }
    const live = this.phase === 'fight' || this.phase === 'dizzy';
    // if both reach for something on the same frame, chance decides who gets it
    const both = this.f.every((f) => f.buf.some((p) => p.b === 'gr')) && this.rnd() < 0.5;
    for (const f of both ? [this.f[1], this.f[0]] : this.f) this.tick(f, live ? inp[f.id] : noInput(), live);
    this.push();
    this.hands();
    this.arena.fly(this.ev, [this.f[0].x, this.f[1].x]);
    this.cling();
    this.contact(live);
    if (this.phase === 'fight') this.tickStage();
    else if (this.phase === 'ko') this.arena.wreck(this.bodies(), this.ev); // the last blow breaks things too
    for (const f of this.f) if (this.breakable(f) && f.buf.some((p) => p.b === 'th')) this.breakOut(f);
    this.flow();
  }

  /** The finisher that is under way. */
  get finale(): Finisher | Fatality {
    const { finisher, endings } = CHARS[this.f[this.winner].ch];
    if (this.ending) return endings[this.ending];
    return (this.fed && this.arena.def.finisher) || finisher;
  }

  /** Hold on to presses the fighter can't act on yet. */
  private remember(f: Fighter, { press: b, l, r, u, d }: Input) {
    if (this.hitstop <= 0 && this.freeze <= 0) {
      if (f.upT > 0) f.upT--;
      // the next hit of a combo can be pressed at any time before this one lands
      const m = this.move(f);
      if (!m || f.t >= m.s + m.a) f.buf = f.buf.filter((p) => --p.t > 0);
    }
    if (u) f.upT = BUFFER;
    if (!b) return;
    // a lift or a throw takes back the button that began it, and an ultimate can't wait
    if (b === 'gr') f.buf = f.buf.filter((p) => p.b !== 'lp' && p.b !== 'hp');
    if (b === 'th') f.buf = f.buf.filter((p) => p.b !== 'lp' && p.b !== 'lk');
    if (b === 'ex') f.buf = f.buf.filter((p) => p.b !== 'hp' && p.b !== 'sp');
    if (b === 'su' && f.meter >= 100) f.buf = [];
    f.buf.push({ b, l, r, d, t: BUFFER });
    if (f.buf.length > 3) f.buf.shift();
  }

  /**
   * Strikes, then projectiles. Both players' hits are found before either lands, so hits on the
   * same frame trade instead of going to player 1, and knockouts are judged after all of them.
   */
  private contact(live: boolean) {
    const fighting = this.phase === 'fight';
    if (live) {
      let hits = this.f.map((f) => this.reach(f)).filter((h) => h !== null);
      // an ultimate beats a normal hit; of two ultimates, chance picks one
      const supers = hits.filter((h) => h.f.mv === 'super');
      if (hits.length > 1 && supers.length) hits = [supers[supers.length > 1 && this.rnd() < 0.5 ? 1 : 0]];
      let stop = this.hitstop;
      for (const h of hits) {
        this.connect(h.f, h.v, h.f.mv!, h.m, h.x, h.y, h.f.face, h.counter);
        stop = Math.max(stop, this.hitstop);
      }
      this.hitstop = stop;
      if (fighting) this.seize();
    }
    this.tickProj(live);
    if (live) this.tickObjects();
    if (fighting) this.judge();
  }

  /** Ends the round if someone is out of health. Nobody wins a double knockout. */
  private judge() {
    const out = this.f.filter((f) => f.hp <= 0);
    if (!out.length || this.phase !== 'fight') return;
    if (out.length === 1) {
      this.kill(out[0], false);
      return;
    }
    this.draw();
    this.hitstop = Math.max(this.hitstop, hitFeel('kill').stop);
    this.ev.push({ e: 'ko' });
    for (const v of out) {
      this.set(v, 'dead');
      v.vx = -v.face * 3;
      // squashed under something heavy
      if (v.flat) {
        v.y = v.vx = v.vy = 0;
        this.ev.push({ e: 'crush', vic: v.id, x: v.x });
      }
    }
  }

  private draw() {
    this.phase = 'ko';
    this.pt = 0;
    this.proj = [];
    this.drawn = true;
    this.ev.push({ e: 'draw' });
  }

  private flow() {
    const [a, b] = this.f;
    if (this.phase === 'intro' && this.pt === 95) {
      this.phase = 'fight';
      this.pt = 0;
      this.ev.push({ e: 'fight' });
    } else if (this.phase === 'fight') {
      // an ultimate is never cut short by the clock
      if (!a.lock && !b.lock) this.clock--;
      else return;
      if (this.clock > 0 && this.clock <= COUNTDOWN * 60 && this.clock % 60 === 0)
        this.ev.push({ e: 'tick', n: this.clock / 60 });
      if (this.clock <= 0) {
        if (a.hp === b.hp) {
          this.draw();
          return;
        }
        const l = a.hp < b.hp ? a : b;
        l.hp = 0;
        this.kill(l, false);
      }
    } else if (this.phase === 'dizzy') {
      if (this.pt > 420) this.collapse(this.f[other(this.winner)]);
    } else if (this.phase === 'ko' && this.pt > 170) {
      if (!this.drawn && this.f[this.winner].wins >= 2) this.finish(this.f[other(this.winner)].flat);
      else this.next();
    }
  }

  private next() {
    this.sudden = this.drawn;
    if (!this.drawn) this.round++;
    this.startRound();
  }

  private finish(gore: boolean) {
    const w = this.f[this.winner],
      stay = this.ending && CHARS[w.ch].endings[this.ending].stay;
    this.phase = 'end';
    this.pt = 0;
    this.spoils = this.fatal;
    this.fatal = false;
    if (w.y >= 0 && !stay) this.set(w, 'win');
    this.ev.push({ e: 'win', who: this.winner, perfect: w.hp >= HP, gore });
  }

  private collapse(v: Fighter) {
    this.phase = 'ko';
    this.pt = 0;
    this.set(v, 'dead');
    v.vx = -v.face * 3;
    this.ev.push({ e: 'ko' });
  }

  private kill(v: Fighter, bySuper: boolean) {
    const w = this.f[other(v.id)];
    this.winner = w.id;
    w.wins++;
    this.proj = [];
    w.flat = false;
    if (v.flat) {
      this.crush(v);
      return;
    }
    if (bySuper) {
      this.phase = 'finisher';
      this.pt = 0;
      this.fatal = true;
      this.mark.from = [w.x, v.x, v.y];
      return;
    }
    if (w.wins >= 2) {
      this.phase = 'dizzy';
      this.pt = 0;
      this.set(v, 'dizzy');
      v.y = 0;
      v.vx = v.vy = 0;
      this.hitstop = Math.max(this.hitstop, hitFeel('kill').stop);
      this.ev.push({ e: 'finishThem' });
      return;
    }
    this.phase = 'ko';
    this.pt = 0;
    if (v.st !== 'launched') {
      this.set(v, 'launched');
      v.vy = -11;
      v.vx = -v.face * 8;
      v.y = -4;
    }
    this.hitstop = Math.max(this.hitstop, hitFeel('kill').stop);
    this.ev.push({ e: 'ko' });
  }

  /** Flattened. On the last round this takes the place of a finisher. */
  private crush(v: Fighter) {
    this.phase = 'ko';
    this.pt = 0;
    this.set(v, 'dead');
    v.flat = true;
    v.hp = v.y = v.vx = v.vy = 0;
    this.hitstop = 26;
    this.ev.push({ e: 'ko' }, { e: 'crush', vic: v.id, x: v.x });
  }

  private neutral(f: Fighter) {
    return f.st === 'idle' || f.st === 'walk' || f.st === 'crouch';
  }

  private tick(f: Fighter, i: Input, live: boolean) {
    const c = CHARS[f.ch],
      o = this.f[other(f.id)];
    f.t++;
    if (f.safe > 0) f.safe--;
    if (!f.reel) f.snared = false;
    this.tickTrait(f);
    f.lag += (f.hp - f.lag) * (o.comboT > 0 ? 0.004 : 0.06);
    if (f.comboT > 0 && !o.reel && --f.comboT === 0) {
      f.combo = 0;
      f.comboDmg = 0;
    }
    if (this.neutral(f) || f.st === 'carry') f.face = o.x >= f.x ? 1 : -1;
    const fwd = f.face === 1 ? i.r : i.l,
      back = f.face === 1 ? i.l : i.r;

    // double tap to dash
    if (f.tapT > 0) f.tapT--;
    const tapped = i.r && !f.prevR ? 1 : i.l && !f.prevL ? -1 : 0;
    if (f.dashT > 0) f.dashT--;
    if (tapped) {
      if (f.tapT > 0 && f.tapDir === tapped) {
        f.dashDir = tapped;
        f.dashT = BUFFER;
        f.tapT = 0;
      } else {
        f.tapDir = tapped;
        f.tapT = 13;
      }
    }
    // a fresh press of back, for a parry
    if (f.guardT > 0) f.guardT--;
    if (back && !(f.face === 1 ? f.prevL : f.prevR)) f.guardT = PARRY.lock + (f.guardT ? 0 : PARRY.window);
    f.prevL = i.l;
    f.prevR = i.r;

    switch (f.st) {
      case 'idle':
      case 'walk':
      case 'crouch': {
        f.low = i.d;
        f.lights = 0;
        if (live && this.tryAttack(f)) break;
        if (f.dashT > 0) {
          this.set(f, 'dash');
          f.vx = f.dashDir * c.speed * 2.9 * this.pace(f);
          f.dashT = 0;
          this.ev.push({ e: 'dash', x: f.x, dir: f.dashDir, by: { ch: f.ch } });
          break;
        }
        if (f.upT > 0) {
          this.leap(f, (fwd ? f.face : back ? -f.face : 0) * c.speed * 1.35);
          break;
        }
        const st: State = i.d ? 'crouch' : fwd !== back ? 'walk' : 'idle';
        if (st !== f.st) this.set(f, st);
        f.vx = st === 'walk' ? (fwd ? f.face * c.speed : -f.face * c.speed * 0.78) * this.pace(f) : 0;
        f.phase += f.vx * f.face * 0.032;
        break;
      }
      case 'dash':
        f.vx *= 0.9;
        f.lights = 0;
        if (live && f.t > 4 && this.tryAttack(f)) break;
        if (f.t > 4 && f.upT > 0) {
          this.leap(f, Math.sign(f.vx) * c.speed * 1.8);
          break;
        }
        if (f.t > 15) this.set(f, 'idle');
        break;
      case 'jump':
        f.lights = 0;
        this.steer(f, i);
        if (live) this.tryAir(f);
        break;
      case 'land':
        f.vx = 0;
        if (--f.stun <= 0) this.stand(f, i);
        break;
      case 'attack':
        this.tickAttack(f, i, live);
        break;
      case 'lift':
        f.vx = 0;
        if (f.t >= LIFT) this.set(f, 'carry');
        break;
      case 'carry':
        f.vx = fwd === back ? 0 : f.face * c.speed * (fwd ? 0.55 : -0.45);
        f.phase += f.vx * f.face * 0.04;
        if (live && f.buf.length) {
          f.buf = [];
          f.vx = 0;
          this.set(f, Math.abs(o.x - f.x) < SLAM_RANGE && o.y > -200 ? 'smash' : 'hurl');
        }
        break;
      case 'hurl':
      case 'smash':
        f.vx = 0;
        if (f.t >= (f.st === 'hurl' ? HURL : SMASH).end) this.set(f, 'idle');
        break;
      case 'grab':
        f.vx = f.t < GRAB.from ? f.face * 5 : f.vx * 0.7;
        if (f.t >= GRAB.end) this.stand(f, i);
        break;
      case 'throw':
        this.toss(f, o);
        break;
      case 'hurt':
      case 'block':
      case 'part':
        f.vx *= 0.86;
        // the next blow of a string can be blocked at another height than the last, and from the other side
        if (f.st === 'block') {
          f.low = i.d;
          f.face = o.x >= f.x ? 1 : -1;
        }
        // pushed off in the air, they come down first
        if (--f.stun <= 0 && f.y >= 0) {
          this.stand(f, i);
          f.safe = SAFE;
        }
        break;
      case 'asleep':
        f.vx *= 0.8;
        if (--f.stun <= 0) {
          this.stand(f, i);
          f.safe = SAFE;
        }
        break;
      case 'splat':
        f.vx = f.vy = 0;
        f.y = Math.min(-SPLAT_LOW, f.y + 1.6); // sliding down the wall
        if (f.t > SPLAT.stick) {
          this.set(f, 'launched');
          f.vx = f.face * 2.5;
        }
        break;
      case 'down':
        f.vx *= 0.8;
        if (this.phase !== 'fight' || f.t <= RISE.lie) break;
        // forward or back rolls. With down held too they stay put, ready to block low
        if (i.l !== i.r && !i.d) {
          this.set(f, 'roll');
          f.face = o.x >= f.x ? 1 : -1;
          f.rollDir = i.r ? 1 : -1;
          this.ev.push({ e: 'roll', x: f.x, dir: f.rollDir });
        } else this.set(f, 'getup');
        break;
      case 'roll': {
        const k = Math.min(1, f.t / ROLL.free);
        f.vx = f.rollDir * ROLL.speed * (k < 1 ? 1 : 0.2);
        // from flat on their back, heels over head and onto their feet
        f.rot = k < 1 ? (f.rollDir === f.face ? 450 * k - 90 : -90 - 270 * k) : 0;
        if (f.t >= ROLL.end) this.stand(f, i);
        break;
      }
      case 'getup':
        if (f.t > RISE.up) {
          this.stand(f, i);
          f.safe = SAFE;
        }
        break;
      case 'dead':
        f.vx *= 0.9;
        break;
      case 'dizzy':
      case 'win':
        f.vx = 0;
        break;
      case 'held':
        f.vx = 0;
        // whoever held them ran out of time
        if (!['attack', 'throw'].includes(o.st) && !['finisher', 'end'].includes(this.phase))
          this.set(f, f.y < 0 ? 'jump' : 'idle');
        break;
      default:
        break;
    }
    if (f.y < 0 && f.st !== 'held' && f.st !== 'splat') {
      // jumps come down faster than they go up, so they don't float
      f.vy += (f.st === 'jump' || airborne(f.mv)) && f.vy > 0 ? 1.3 : 0.95;
      f.y += f.vy;
      if (f.y >= 0) {
        const hard = f.vy;
        f.y = 0;
        f.vy = 0;
        if (f.st === 'launched' && f.bounce && f.hp > 0) {
          f.bounce = false;
          f.y = -2;
          f.vy = -14.5;
          f.vx *= 0.4;
          this.ev.push({ e: 'slam', x: f.x, dir: 1, hard, by: { ch: f.ch } });
        } else if (f.st === 'launched') {
          this.set(f, this.phase === 'ko' && f.hp <= 0 ? 'dead' : 'down');
          f.juggle = 0;
          this.ev.push({ e: 'slam', x: f.x, dir: 1, hard, by: { ch: f.ch } });
        } else if (f.st === 'jump' || airborne(f.mv)) {
          const m = this.move(f);
          f.stun = m && !f.landed ? (m.land ?? 0) : 2;
          this.set(f, 'land');
          f.vx = 0;
          this.ev.push({ e: 'land', x: f.x, dir: 1, hard, by: { ch: f.ch } });
        }
      }
    } else if (f.st === 'launched' && f.y >= 0) this.set(f, f.hp <= 0 ? 'dead' : 'down');
    const x = f.x + f.vx;
    f.x = this.arena.clamp(x);
    if (x !== f.x && f.st === 'launched' && f.y < 0) this.splat(f, o);
  }

  /** Free to act again. An attack can land on this very tick, so they already face whoever it comes from, and
   *  crouch if down is held: otherwise no way of holding back would block it. */
  private stand(f: Fighter, i: Input) {
    f.face = this.f[other(f.id)].x >= f.x ? 1 : -1;
    f.low = i.d;
    this.set(f, i.d ? 'crouch' : 'idle');
  }

  /** Fighter v flies into the wall. Whoever threw them there gets the credit, within the limits of a combo. */
  private splat(v: Fighter, a: Fighter) {
    if (v.smashed || Math.abs(v.vx) < SPLAT.speed || !(this.phase === 'fight' || this.phase === 'ko')) return;
    const dir = Math.sign(v.vx);
    if (this.phase === 'fight') {
      const room = v.reel ? Math.max(0, COMBO.dmg - a.comboDmg) : Infinity,
        d = Math.min(SPLAT.dmg * CHARS[v.ch].dmgTaken, room);
      v.hp = Math.max(0, v.hp - d);
      if (v.reel) {
        a.comboDmg += d;
        a.comboT = 55;
      }
    }
    v.juggle = Math.max(v.juggle, JUGGLE - 1);
    this.set(v, 'splat');
    v.smashed = true;
    v.low = false;
    v.face = dir === 1 ? -1 : 1;
    v.vx = v.vy = 0;
    v.y = Math.max(-200, Math.min(-SPLAT_LOW - 40, v.y));
    this.hitstop = Math.max(this.hitstop, 13);
    this.arena.smash(dir, v.y);
    this.ev.push({ e: 'splat', vic: v.id, x: dir * this.arena.def.half, y: v.y - 130, dir });
  }
  /** Thrown about, and not to be hit again until they get up. */
  private spent(v: Fighter) {
    return (v.st === 'launched' || v.st === 'splat') && v.juggle >= JUGGLE;
  }
  /** Knock v into the air. */
  private juggle(v: Fighter) {
    v.juggle = v.st === 'launched' || v.st === 'splat' ? v.juggle + 1 : 1;
    this.set(v, 'launched');
  }

  /** What this fighter would pick up by pressing light + heavy now. */
  reachable(f: Fighter): StageObject | null {
    if (f.y < 0 || !(this.phase === 'fight' || this.phase === 'dizzy')) return null;
    return this.arena.near(f.x, CHARS[f.ch].half, f.id);
  }
  /** How fast f can go with whatever is sticking out of them. */
  private pace(f: Fighter) {
    return this.arena.stuck(f.id)?.spec.lift?.stick?.pace ?? 1;
  }

  private leap(f: Fighter, vx: number) {
    this.set(f, 'jump');
    f.upT = 0;
    f.vy = -CHARS[f.ch].jump;
    f.y = Math.min(f.y, -1);
    f.vx = vx;
    this.ev.push({ e: 'jump', x: f.x, dir: f.face, by: { ch: f.ch } });
  }

  /** Bend a jump. Enough to stop short or reach a little further, not to turn around. */
  private steer(f: Fighter, i: Input) {
    const vx = f.vx + (+i.r - +i.l) * 0.22;
    if (Math.abs(vx) <= CHARS[f.ch].speed * 1.35 || Math.abs(vx) < Math.abs(f.vx)) f.vx = vx;
  }

  /** Start the first remembered attack that is stronger than `over` and possible, forgetting those before it. */
  private tryAttack(f: Fighter, over = -1): boolean {
    for (;;) {
      const n = f.buf.findIndex((p) => this.chains(f, p.b, over) && !this.torn(f, p));
      if (n < 0) return false;
      if (this.start(f, f.buf.splice(0, n + 1)[n])) return true;
    }
  }
  /** A kick that would finish someone waits a moment, in case it is half of the arena's light + kick. */
  private torn(f: Fighter, p: Press) {
    return p.b === 'lk' && p.t > BUFFER - CHORD && this.feedable(f);
  }
  private chains(f: Fighter, b: Btn, over: number) {
    return POWER[b] > over || (over === 0 && b === 'lp' && f.lights < LIGHTS);
  }

  private tryAir(f: Fighter, over = -1) {
    const n = f.buf.findIndex((p) => p.b !== 'su' && Math.min(2, POWER[p.b]) > over);
    if (n < 0) return;
    const [{ b }] = f.buf.splice(0, n + 1).slice(-1);
    f.st = 'attack';
    f.amp = false;
    f.mv = b === 'lp' ? 'alp' : POWER[b] === 1 ? 'alk' : 'ahp';
    f.t = 0;
    f.landed = false;
    f.face = this.f[other(f.id)].x >= f.x ? 1 : -1;
    this.ev.push({ e: 'whoosh', ch: f.ch, who: f.id, heavy: f.mv === 'ahp' });
  }

  private start(f: Fighter, p: Press): boolean {
    let b = p.b;
    const fwd = f.face === 1 ? p.r : p.l;
    if (b === 'gr') {
      const thing = this.reachable(f);
      if (thing) {
        const { kind } = thing.spec;
        if (thing.on !== null) this.ev.push({ e: 'pull', who: f.id, kind, x: thing.x, y: thing.y });
        thing.on = null;
        thing.low = thing.y;
        thing.by = f.id;
        this.set(f, 'lift');
        f.vx = 0;
        f.low = false;
        this.ev.push({ e: 'lift', who: f.id, x: thing.x });
        return true;
      }
      b = 'hp';
    }
    if (b === 'th') {
      if (this.phase === 'fight' && !(f.st === 'attack' && f.landed)) {
        this.set(f, 'grab');
        f.toss = (f.face === 1 ? p.l : p.r) ? 'back' : 'fwd';
        f.low = false;
        this.ev.push({ e: 'whoosh', ch: f.ch, who: f.id, heavy: false });
        return true;
      }
      if (this.feedable(f)) {
        this.execute(f, 'arena');
        return true;
      }
      b = 'lk';
    }
    const ex = b === 'ex';
    if (b === 'ex') b = 'sp';
    let m: MoveId;
    if (b === 'su') {
      if (f.meter < 100 || this.phase !== 'fight') return false;
      m = 'super';
    } else if (b === 'sp') m = p.d ? 'dsp' : fwd ? 'fsp' : (f.face === 1 ? p.l : p.r) ? 'bsp' : 'sp';
    else if (p.d) m = b === 'lp' ? 'cl' : b === 'hp' ? 'chp' : 'clk';
    else m = b;
    // finisher input
    const o = this.f[other(f.id)];
    if ((b === 'hp' || b === 'sp' || b === 'lk') && this.doomed(f)) {
      this.execute(f, b !== 'lk' ? 'first' : p.d ? 'secret' : 'second');
      return true;
    }
    // out of shots, or the last one is still flying
    const { trait, moves } = CHARS[f.ch],
      ammo = trait.kind === 'ammo';
    if (m === 'sp' && moves.sp.proj) {
      if (ammo ? !f.pips : this.proj.some((q) => q.owner === f.id && q.mv === 'sp' && !q.dead)) m = 'fsp';
      else if (ammo) f.pips--;
    }
    if (f.mv && this.move(f)?.blink) f.hidden = false;
    f.st = 'attack';
    f.mv = m;
    f.t = 0;
    f.landed = false;
    f.vx = 0;
    f.lock = 0;
    if (RANK[m] === 0) f.lights++;
    f.lift = 0;
    f.low = m === 'cl' || m === 'clk';
    this.power(f, ex);
    f.face = o.x >= f.x ? 1 : -1;
    if (m === 'super') {
      f.meter = 0;
      this.freeze = OMEN;
      this.ev.push({ e: 'superStart', who: f.id });
    } else this.ev.push({ e: 'whoosh', ch: f.ch, who: f.id, heavy: !LIGHT.includes(m) });
    return true;
  }

  /** f has won, and stands close enough to finish the other. */
  private doomed(f: Fighter) {
    return (
      this.phase === 'dizzy' && f.id === this.winner && Math.abs(this.f[other(f.id)].x - f.x) < FINISH_RANGE
    );
  }
  private feedable(f: Fighter) {
    return this.doomed(f) && !!this.arena.def.finisher;
  }
  /** Begin one of f's own finishers, or the arena's. */
  private execute(f: Fighter, which: Encore | 'first' | 'arena') {
    const o = this.f[other(f.id)];
    this.fed = which === 'arena';
    this.ending = which === 'second' || which === 'secret' ? which : null;
    this.phase = 'finisher';
    this.pt = 0;
    f.face = o.x >= f.x ? 1 : -1;
    this.set(f, 'finish');
    this.set(o, 'held');
    for (const q of this.arena.objects) if (q.on !== null) this.arena.shatter(q, this.ev);
    o.vx = f.vx = 0;
    o.face = f.face === 1 ? -1 : 1;
    const { room } = this.finale;
    if (room) this.stake(f, o, room);
    else this.mark = { x: o.x, dir: f.face, from: [f.x, o.x, o.y] };
    this.ev.push({ e: 'finisherStart', who: f.id });
  }

  /** Mark where a scene takes place, moved over if a wall is in the way. */
  private stake(f: Fighter, v: Fighter, [behind, ahead]: [number, number]) {
    const half = this.arena.def.half - 60,
      [l, r] = f.face === 1 ? [behind, ahead] : [ahead, behind];
    this.mark = { x: Math.max(l - half, Math.min(half - r, v.x)), dir: f.face, from: [f.x, v.x, v.y] };
  }

  /** Power up the special that is starting, for meter or because a full temper pays for it. */
  private power(f: Fighter, asked: boolean) {
    f.amp = false;
    if (!isSpecial(f.mv) || this.phase !== 'fight') return;
    const { kind, max } = CHARS[f.ch].trait,
      free = kind === 'temper' && f.pips >= max;
    if (free) f.pips = f.pipT = 0;
    else if (asked && f.meter >= AMP) f.meter -= AMP;
    else return;
    f.amp = true;
    const y = f.y + 90 - CHARS[f.ch].height;
    this.ev.push({ e: 'amp', who: f.id, x: f.x, y });
    if (free) this.ev.push({ e: 'trait', who: f.id, x: f.x, y });
  }

  /** Marks that come and go by themselves. */
  private tickTrait(f: Fighter) {
    if (f.awake > 0) f.awake--;
    const { kind, max, every = 0 } = CHARS[f.ch].trait,
      grows = kind === 'plates' || kind === 'ammo' || kind === 'swaps';
    if (!(grows ? f.pips < max : kind === 'drowsy' && f.pips > 0)) {
      if (kind !== 'temper') f.pipT = 0;
      return;
    }
    if (++f.pipT < every) return;
    f.pipT = 0;
    f.pips += grows ? 1 : -1;
  }

  /** The parts of a special that aren't a hit: vanishing, leaving the ground, and resting. */
  private flourish(f: Fighter, m: Move, v: Fighter) {
    if (m.drop) this.drop(f, m, v);
    if (m.hop) f.lift = -m.hop * Math.sin(Math.PI * Math.min(1, Math.max(0, f.t - 3) / (m.s + m.a + 8)));
    if (m.blink) {
      const out = m.s - 3;
      f.hidden = f.t >= out - 12 && f.t < out && !v.hidden;
      if (f.t === out) {
        // behind them, or in front if there is a wall in the way
        const past = v.x + f.face * m.blink,
          x = past === this.arena.clamp(past) ? past : v.x - f.face * m.blink;
        this.ev.push({ e: 'blink', x0: f.x, x1: x, y: -150 });
        f.x = x;
        f.face = v.x >= x ? 1 : -1;
      }
    }
    if (m.rest && f.t === m.s + m.a && this.phase === 'fight') {
      f.meter = Math.min(100, f.meter + m.rest.meter);
      f.hp = Math.min(HP, f.hp + (m.rest.hp ?? 0));
      this.ev.push({ e: 'rest', who: f.id, x: f.x });
    }
  }

  /** Up out of the picture, over to where the opponent is, and down. Whoever keeps moving is missed. */
  private drop(f: Fighter, m: Move, v: Fighter) {
    const up = Math.min(1, Math.max(0, (f.t - DROP.up) / 12)),
      down = Math.min(1, Math.max(0, (f.t - m.s + DROP.down) / DROP.down));
    f.lift = -DROP.high * Math.min(1 - (1 - up) ** 2, 1 - down ** 1.6);
    if (f.t === m.s) this.ev.push({ e: 'quake', who: f.id, x: f.x, big: f.amp ? 1.4 : 1 });
    if (f.t > DROP.up + 5 && f.t < m.s - DROP.down - 6) {
      const gap = v.x - f.x;
      f.x = this.arena.clamp(f.x + Math.sign(gap) * Math.min(DROP.speed, Math.abs(gap)));
    }
  }

  /** Changes places with a trap that is out, for a fighter who can. False if there is nothing to swap with. */
  private swap(f: Fighter, m: Move): boolean {
    if (m.proj!.speed || CHARS[f.ch].trait.kind !== 'swaps' || !f.pips) return false;
    const box = this.proj.find((p) => p.owner === f.id && p.mv === f.mv && !p.dead);
    if (!box) return false;
    const x0 = f.x,
      v = this.f[other(f.id)];
    f.pips--;
    f.x = this.arena.clamp(box.x);
    box.x = x0;
    // it has to be wound up again, or whoever is standing there could not do anything about it
    box.t = Math.max(0, (m.proj!.arm ?? 0) - 10);
    box.amp ||= f.amp;
    f.face = v.x >= f.x ? 1 : -1;
    // quicker than setting one, so that it gets them out of trouble
    f.t = m.s + m.a + Math.floor(m.r / 2);
    this.ev.push({ e: 'blink', x0, x1: f.x, y: -150 }, { e: 'trait', who: f.id, x: f.x, y: -160 });
    return true;
  }

  private tickAttack(f: Fighter, i: Input, live: boolean) {
    const m = this.move(f)!,
      v = this.f[other(f.id)],
      cancel = live && f.landed && f.t > m.s + 1;
    if (airborne(f.mv)) {
      this.steer(f, i);
      if (cancel) this.tryAir(f, RANK[f.mv!]);
      return;
    }
    // the two buttons rarely go down on the same frame, so the first one may have started an attack
    const lift = f.buf.find((p) => p.b === 'gr');
    if (live && lift && f.t < m.s && (f.mv === 'lp' || f.mv === 'hp') && this.reachable(f)) {
      f.buf = [];
      this.start(f, lift);
      return;
    }
    const grab = f.buf.find((p) => p.b === 'th');
    if (live && grab && f.t < m.s && RANK[f.mv!] < 2 && (this.throwable(f, v, 40) || this.feedable(f))) {
      f.buf = [];
      this.start(f, grab);
      return;
    }
    // heavy and special: whichever came first may have started already
    const ex = f.buf.find((p) => p.b === 'ex');
    if (live && ex && f.t < m.s && !f.amp && (f.mv === 'hp' || f.mv === 'chp' || isSpecial(f.mv))) {
      f.buf = [];
      if (isSpecial(f.mv)) this.power(f, true);
      else this.start(f, ex);
      return;
    }
    if (f.lock > 0) {
      this.superLock(f);
      return;
    }
    f.lift = f.lift > -3 ? 0 : f.lift * 0.75;
    this.flourish(f, m, v);
    const act = f.t >= m.s - 2 && f.t < m.s + m.a;
    f.vx = act && !f.landed ? f.face * (m.adv ?? 0) : f.vx * 0.72;
    if (m.proj && f.t === m.s && !this.swap(f, m)) {
      const x = f.x + f.face * (m.proj.at ?? SHOT_AT);
      if (!m.proj.speed) this.proj = this.proj.filter((p) => p.owner !== f.id || p.mv !== f.mv);
      this.proj.push({
        owner: f.id,
        x,
        y: m.proj.y,
        vx: f.face * m.proj.speed,
        vy: m.proj.vy ?? 0,
        dir: f.face,
        t: 0,
        dead: false,
        ch: f.ch,
        mv: f.mv!,
        amp: f.amp,
      });
      this.ev.push({
        e: 'shoot',
        ch: f.ch,
        mv: f.mv!,
        x,
        y: m.proj.y,
        dir: f.face,
      });
    }
    // jump after someone you launched, at a speed that brings you to them
    if (cancel && m.up && !m.proj && f.upT > 0 && v.st === 'launched') {
      const gap = Math.max(0, (v.x - f.x) * f.face - 80);
      this.leap(f, f.face * Math.min(CHARS[f.ch].speed * 1.8, gap / 12 + 1.5));
      return;
    }
    if (cancel && this.tryAttack(f, RANK[f.mv!])) return;
    // one shot after another, for as long as they last
    if (live && f.mv === 'sp' && f.pips && CHARS[f.ch].trait.kind === 'ammo' && f.t > m.s + 5) {
      const next = f.buf.findIndex((p) => p.b === 'sp' || p.b === 'ex');
      if (next >= 0 && this.start(f, f.buf.splice(0, next + 1)[next])) return;
    }
    if (f.t >= m.s + m.a + m.r) {
      this.stand(f, i);
    }
  }

  /** One tick of an ultimate that has connected. */
  private superLock(f: Fighter) {
    const v = this.f[other(f.id)],
      u = CHARS[f.ch].ultra,
      { end } = u,
      n = ++f.lock;
    f.vx = 0;
    this.act(u, n, f, v);
    if (n < end.at) return;
    f.lock = 0;
    f.landed = true;
    const m = this.move(f)!;
    f.t = m.s + m.a;
    this.damage(f, v, end.dmg, true);
    const power = v.hp <= 0 ? 'kill' : 'special',
      away = v.x >= f.x ? 1 : -1;
    this.ev.push(
      {
        e: 'hit',
        x: v.x,
        y: end.y,
        dir: away,
        gore: end.gore,
        kind: end.kind,
        vic: v.id,
        dmg: end.dmg,
        power,
      },
      { e: 'superEnd', who: f.id, x: v.x, y: end.y },
    );
    this.hitstop = hitFeel(power).stop;
    if (this.phase !== 'fight') return;
    this.set(v, 'launched');
    v.y = Math.min(v.y, -10);
    v.vy = end.vy;
    v.vx = away * end.vx;
    v.juggle = 9;
  }

  /** Put both fighters where frame n of a scene has them, and land its hits. */
  private act(scene: Scene, n: number, f: Fighter, v: Fighter) {
    const { x, dir, from } = this.mark,
      // wide victims need more room
      wide = 1 + (CHARS[v.ch].half - 32) / 90,
      a = glide(scene.own, n),
      b = glide(scene.foe, n),
      // from wherever they were to where the scene starts
      k = Math.min(1, n / 9),
      ease = k * k * (3 - 2 * k),
      to = (was: number, at: number) => was + (at - was) * ease,
      was = f.x;
    f.x = this.arena.clamp(to(from[0], x + dir * a.x * wide));
    f.lift = a.y;
    if (a.blink) this.ev.push({ e: 'blink', x0: was, x1: f.x, y: a.y - 160 });
    if (!v.hidden && !v.flat) {
      v.x = this.arena.clamp(to(from[1], x + dir * b.x * wide));
      v.y = Math.min(0, to(from[2], b.y));
      v.rot = b.rot;
    }
    const side = v.x - f.x;
    if (Math.abs(side) > 12) {
      f.face = side > 0 !== a.away ? 1 : -1;
      if (!v.rot && !a.away && !a.behind) v.face = side > 0 ? -1 : 1;
    }
    for (const h of scene.hits) {
      if (h.at !== n) continue;
      if (this.phase === 'fight') this.damage(f, v, h.dmg, false);
      const { y, gore, kind, dmg, power = 'light' } = h;
      this.ev.push({ e: 'hit', x: v.x, y, dir: side >= 0 ? 1 : -1, gore, kind, vic: v.id, dmg, power });
      this.hitstop = h.stop ?? hitFeel(power).stop;
    }
  }

  /** Whether f's hands could close on v. Jumping gets away, and an ultimate can't be stopped. */
  private throwable(f: Fighter, v: Fighter, extra = 0) {
    const free: State[] = [
      'idle',
      'walk',
      'crouch',
      'dash',
      'land',
      'lift',
      'carry',
      'hurl',
      'smash',
      'grab',
      ...(this.floored(v) ? [] : (['roll'] as const)),
    ];
    return (
      v.y >= 0 &&
      !v.safe &&
      !v.hidden &&
      (free.includes(v.st) || (v.st === 'attack' && v.mv !== 'super')) &&
      Math.abs(v.x - f.x) <= CHARS[f.ch].half + CHARS[v.ch].half + GRAB.reach + extra
    );
  }

  /** Grabs that close this frame. Strikes have already landed, so on the same frame a strike wins. */
  private seize() {
    const f = this.f.find((q) => {
      const v = this.f[other(q.id)];
      return q.st === 'grab' && q.t >= GRAB.from && q.t < GRAB.to && this.throwable(q, v);
    });
    if (!f) return;
    const v = this.f[other(f.id)];
    f.face = v.x >= f.x ? 1 : -1;
    // both going for it is an escape for both
    if (v.st === 'grab' && v.t < GRAB.to) {
      this.part(f, v);
      return;
    }
    if (f.face === 1 ? f.prevL : f.prevR) f.toss = 'back';
    this.set(f, 'throw');
    this.set(v, 'held');
    f.vx = v.vx = v.vy = 0;
    f.buf = [];
    v.low = false;
    v.face = f.face === 1 ? -1 : 1;
    this.hitstop = 4;
    this.ev.push({ e: 'grab', x: v.x, y: 60 - CHARS[v.ch].height });
  }

  /** One tick of a throw. The victim goes where the throw's path says. */
  private toss(f: Fighter, v: Fighter) {
    const own = isSpecial(f.toss),
      { path, hits, end, turn, done } = isSpecial(f.toss)
        ? moveOf(f.ch, f.toss, f.amp).hold!
        : CHARS[f.ch].throws[f.toss];
    f.vx = v.st === 'held' ? 0 : f.vx * 0.7;
    if (v.st === 'held') {
      if (!own && f.t <= ESCAPE && v.buf.some((p) => p.b === 'th')) {
        this.part(f, v);
        return;
      }
      const n = path.findIndex((p) => p.at > f.t),
        b = path.at(n)!,
        a = n > 0 ? path[n - 1] : b,
        q = b === a ? 1 : (f.t - a.at) / (b.at - a.at),
        k = b.run ? q : b.slam ? q * q : q * q * (3 - 2 * q),
        go = (from = 0, to = 0) => from + (to - from) * k,
        wide = 1 + (CHARS[v.ch].half - 32) / 90,
        // paths face the way the throw began, and leave room for wide fighters
        dir = turn && f.t > turn ? -f.face : f.face,
        // to sit on somebody enormous, they have to get past the legs
        past =
          own && !b.run ? Math.min(1, go(a.up, b.up) / -34) * Math.max(0, CHARS[v.ch].height - 400) * 1.4 : 0,
        x = f.x + dir * (go(a.x, b.x) * wide - past),
        inside = this.arena.clamp(x);
      f.x += inside - x; // against a wall, the thrower gives way
      v.x += (inside - v.x) * (f.t < (own ? 5 : ESCAPE) ? 0.3 : 1);
      f.vx = dir * (b.run ?? 0) * wide;
      v.y = go(a.y, b.y);
      v.rot = go(a.rot, b.rot);
      // someone enormous is a lot to climb onto
      f.lift = go(a.up, b.up) * (own ? 1 + Math.max(0, CHARS[v.ch].half - 46) / 16 : 1);
      for (const h of hits) if (h.at === f.t) this.pummel(f, v, h);
      if (f.t === end.at) {
        const away = v.x >= f.x ? 1 : -1;
        // swung face down by the feet, they land facing away
        if (Math.abs(v.rot) > 45 && v.rot > 0 && v.rot < 135) v.face = f.face;
        this.set(v, 'launched');
        v.juggle = JUGGLE; // nothing more until they get up
        v.y = Math.min(v.y, -2);
        v.vy = end.vy;
        v.vx = away * end.vx;
        this.pummel(f, v, end);
      }
    } else f.lift *= 0.7;
    if (f.t === turn) f.face = f.face === 1 ? -1 : 1;
    if (f.t >= done) this.set(f, 'idle');
  }

  private pummel(f: Fighter, v: Fighter, { dmg, y, gore, kind }: Blow) {
    this.damage(f, v, dmg, false);
    const dir = v.x >= f.x ? 1 : -1,
      power: Power = v.hp <= 0 ? 'kill' : v.st === 'launched' ? 'special' : dmg >= 5 ? 'heavy' : 'light';
    const by = { ch: f.ch, mv: isSpecial(f.toss) ? f.toss : undefined };
    this.ev.push({ e: 'hit', x: v.x, y, dir, gore, kind, vic: v.id, dmg, power, by });
    this.hitstop = hitFeel(power).stop;
  }

  /** A special has caught v, and does the rest of what it does to them. */
  private clutch(f: Fighter, v: Fighter, mv: SpecialId) {
    const { amp } = f;
    this.set(f, 'throw');
    this.set(v, 'held');
    f.toss = mv;
    f.amp = amp;
    f.vx = v.vx = v.vy = v.y = 0;
    f.buf = [];
    v.low = false;
    v.face = f.face === 1 ? -1 : 1;
    // the blow stops time for a moment, and that is already part of the hold
    const { rot, up = 0 } = moveOf(f.ch, mv, amp).hold!.path[0];
    v.rot = rot;
    f.lift = up;
  }

  /** An escaped throw: both are pushed apart, unhurt. */
  private part(f: Fighter, v: Fighter) {
    const dir = v.x >= f.x ? 1 : -1;
    for (const [q, d] of [
      [f, -dir],
      [v, dir],
    ] as const) {
      this.set(q, 'part');
      q.stun = 18;
      q.vx = d * 11;
      q.y = 0;
      q.buf = [];
    }
    this.hitstop = 7;
    this.ev.push({ e: 'part', x: (f.x + v.x) / 2, y: -210 });
  }

  /** Whether f could break out of the combo they are in by pressing the throw buttons now. An ultimate
   *  can't be stopped, and there is no need to once they can't be hit any more. */
  breakable(f: Fighter) {
    const o = this.f[other(f.id)];
    return (
      this.phase === 'fight' &&
      f.meter >= BREAKER.cost &&
      f.reel &&
      f.st !== 'held' &&
      REELING.includes(f.st) &&
      o.combo >= BREAKER.hits &&
      !o.reel &&
      o.mv !== 'super' &&
      f.hp > 0 &&
      !this.spent(f)
    );
  }

  /** Burst out of a combo: both are thrown apart, and nobody is hurt. */
  private breakOut(f: Fighter) {
    const o = this.f[other(f.id)],
      dir = f.x === o.x ? -o.face : Math.sign(f.x - o.x);
    f.meter -= BREAKER.cost;
    f.face = dir === 1 ? -1 : 1;
    this.stagger(f, BREAKER.own, dir * 5);
    this.stagger(o, BREAKER.foe, -dir * 15);
    f.juggle = o.combo = o.comboT = o.comboDmg = 0;
    this.proj = this.proj.filter((p) => p.owner !== o.id);
    this.hitstop = Math.max(this.hitstop, 12);
    this.ev.push({ e: 'breaker', who: f.id, x: f.x, y: f.y - CHARS[f.ch].height / 2 });
  }

  /** Knock f off balance, unhurt, for some ticks. */
  private stagger(f: Fighter, stun: number, vx: number) {
    this.set(f, 'part');
    f.stun = stun;
    f.vx = vx;
    f.vy = 0;
    f.low = false;
    f.buf = [];
  }

  /** Every hit of a combo does less than the one before. */
  private scale(a: Fighter) {
    return Math.max(0.35, 1 - a.combo * 0.1);
  }

  private damage(a: Fighter, v: Fighter, dmg: number, sup: boolean): number {
    if (!v.reel) {
      a.combo = a.comboDmg = 0;
      // a throw they were about to try is not a wish to break out
      v.buf = v.buf.filter((p) => p.b !== 'th');
    }
    v.reel = true;
    const ult = !!a.lock || sup;
    let d = dmg * CHARS[v.ch].dmgTaken * (ult ? a.cut : this.scale(a));
    if (!ult) d = Math.min(d, Math.max(0, COMBO.dmg - a.comboDmg));
    v.hp = Math.max(!sup && (a.lock || v.st === 'held') ? 0.5 : 0, v.hp - d);
    a.combo++;
    a.comboT = 55;
    a.comboDmg += d;
    const temper = CHARS[v.ch].trait;
    if (temper.kind === 'temper' && v.pips < temper.max) {
      v.pipT += d;
      if (v.pipT >= temper.every!) {
        v.pipT -= temper.every!;
        v.pips++;
      }
    }
    // a powered-up special doesn't pay for the next one
    if (a.mv !== 'super' && !a.amp) a.meter = Math.min(100, a.meter + d * 1.4);
    v.meter = Math.min(100, v.meter + d * 0.9);
    // ordinary hits are judged together in contact(); an ultimate has the opponent to itself
    if (sup && v.hp <= 0 && this.phase === 'fight') this.kill(v, true);
    return d;
  }

  private canBlock(v: Fighter, m: Pick<Move, 'lvl'>, inpBack: boolean, crouch: boolean) {
    if (!(this.neutral(v) || v.st === 'block') || v.y < 0 || !inpBack) return false;
    if (m.lvl === 'crush') return false;
    if (m.lvl === 'low' && !crouch) return false;
    if (m.lvl === 'over' && crouch) return false;
    return true;
  }

  /** Off their feet, or getting back on them, where nothing can touch them. */
  private floored(v: Fighter) {
    return v.st === 'down' || v.st === 'getup' || (v.st === 'roll' && v.t < ROLL.free);
  }

  /** v has blocked. If they pressed back just in time it costs no health, and they recover at once. */
  private parried(v: Fighter, x: number, y: number, dir: number) {
    if (v.guardT <= PARRY.lock) return false;
    v.guardT = PARRY.lock;
    v.stun = PARRY.own;
    v.vx = dir * 2;
    v.meter = Math.min(100, v.meter + PARRY.meter);
    this.hitstop = blockFeel('special').stop;
    this.ev.push({ e: 'deflect', who: v.id, x, y, dir });
    return true;
  }

  hurtbox(v: Fighter): [number, number, number, number] {
    const c = CHARS[v.ch],
      m = v.st === 'attack' ? this.move(v) : null;
    if (m?.duck && v.t > 3 && v.t < m.s + m.a) {
      const h = c.height * m.duck;
      return [v.x - c.half, v.y - h, c.half * 2, h];
    }
    if (m?.over && v.t > 3 && v.t < m.s + m.a)
      return [v.x - c.half, v.y - m.over - c.height, c.half * 2, c.height];
    const h =
      v.st === 'launched'
        ? 130
        : v.low || v.st === 'crouch' || v.st === 'roll'
          ? c.height * CROUCH
          : c.height;
    return [v.x - c.half, v.y - h, c.half * 2, h];
  }

  /** `tuck` is how far up their feet are. */
  private overlap(x: number, y: number, w: number, h: number, v: Fighter, tuck = 0) {
    const [a, b, c, full] = this.hurtbox(v),
      d = full - tuck;
    return x < a + c && x + w > a && y < b + d && y + h > b;
  }

  /** Where this fighter's current strike would land this frame, if it reaches. */
  private reach(f: Fighter) {
    const m = this.move(f);
    if (
      !m ||
      m.proj ||
      m.parry ||
      m.rest ||
      f.st !== 'attack' ||
      f.landed ||
      f.lock ||
      f.t < m.s ||
      f.t >= m.s + m.a
    )
      return null;
    const v = this.f[other(f.id)];
    const [bx, by, bw, bh] = (v.reel && m.caught) || m.box;
    const x = f.face === 1 ? f.x + bx : f.x - bx - bw;
    if (!this.overlap(x, f.y + by, bw, bh, v)) return null;
    return {
      f,
      v,
      m,
      x: Math.max(x, Math.min(x + bw, v.x - f.face * 12)),
      y: f.y + by + bh * 0.4,
      counter: this.open(v),
    };
  }

  /** Winding up or swinging an attack that hasn't hit anything. Being hit now is a counter hit. */
  private open(v: Fighter) {
    if (v.st === 'hurl') return v.t < HURL.at;
    if (v.st === 'smash') return v.t <= SMASH.to;
    if (v.st === 'grab') return v.t < GRAB.to;
    const m = v.st === 'attack' && !v.landed && this.move(v);
    return !!m && v.t < m.s + m.a;
  }

  private connect(
    f: Fighter,
    v: Fighter,
    mv: MoveId,
    m: Move,
    x: number,
    y: number,
    dir: number,
    counter: boolean,
  ): boolean {
    if (this.floored(v) || ['held', 'throw', 'dead'].includes(v.st) || v.hidden || v.lock) return false;
    if (this.spent(v)) return false;
    // what can't be blocked has to be jumped. That works even for someone it was timed to meet as they get up
    if (m.lvl === 'crush' && (v.safe || v.st === 'jump' || airborne(v.mv))) return false;
    const now = v.st === 'attack' ? this.move(v) : null;
    if (now?.ghost && v.t >= now.ghost[0] && v.t < now.ghost[1]) return false;
    f.landed = true;
    const power = powerOf(mv),
      trait = CHARS[f.ch].trait;
    const holdBack = v.face === 1 ? v.prevL : v.prevR;
    y = Math.max(-CHARS[v.ch].height + 40, Math.min(-30, y));
    if (this.phase === 'fight' && this.canBlock(v, m, holdBack, v.low)) {
      this.set(v, 'block');
      if (this.parried(v, x, y, dir)) {
        // a shot is only knocked aside. A strike leaves whoever threw it open
        if (!m.proj) this.stagger(f, Math.max(PARRY.foe, m.s + m.a + m.r - f.t), -dir * 4);
        return true;
      }
      v.stun = Math.round(m.hs * 0.7);
      v.vx = dir * m.kb * 0.9;
      f.vx = -dir * 3;
      v.hp = Math.max(1, v.hp - m.dmg * 0.08);
      f.meter = Math.min(100, f.meter + 3);
      this.hitstop = blockFeel(power).stop;
      this.ev.push({ e: 'block', x, y, dir, power, vic: v.id, by: { ch: f.ch, mv } });
      return true;
    }
    if (now && this.phase === 'fight' && mv !== 'super') {
      if (now.parry && v.t >= now.s && v.t < now.s + now.a) {
        this.answer(v, f, now, x, y, !m.proj);
        return true;
      }
      if (now.armor && v.pips && v.t < now.s + now.a && m.lvl !== 'crush') {
        v.pips--;
        v.hp = Math.max(0, v.hp - m.dmg * CHARS[v.ch].dmgTaken * 0.5);
        f.meter = Math.min(100, f.meter + 3);
        this.hitstop = blockFeel(power).stop;
        this.ev.push({ e: 'armor', who: v.id, x, y, dir });
        return true;
      }
    }
    if (this.phase === 'dizzy') {
      this.ev.push({
        e: 'hit',
        x,
        y,
        dir,
        gore: m.gore + 3,
        kind: m.kind,
        vic: v.id,
        dmg: m.dmg,
        power: 'kill',
        by: { ch: f.ch, mv },
      });
      this.hitstop = hitFeel('kill').stop;
      this.collapse(v);
      this.set(v, 'launched');
      v.y = -8;
      v.vy = -13;
      v.vx = dir * 9;
      return true;
    }
    if (mv === 'super') {
      f.lock = 1;
      f.cut = v.reel ? Math.max(0.6, this.scale(f)) : 1;
      this.set(v, 'held');
      this.stake(f, v, CHARS[f.ch].ultra.room);
      v.vy = 0;
      v.face = f.face === 1 ? -1 : 1;
      this.ev.push({
        e: 'hit',
        x,
        y,
        dir,
        gore: 3,
        kind: m.kind,
        vic: v.id,
        dmg: 1,
        power: 'heavy',
        counter,
      });
      this.hitstop = 8;
      return true;
    }
    const adds = trait.from?.[mv] ?? 0,
      had = f.pips,
      opened = trait.kind === 'wounds' && trait.spend === mv ? had : 0,
      out = trait.kind === 'count' && adds > 0 && had + adds >= trait.max;
    f.pips = opened || out ? 0 : Math.min(trait.max, had + (v.awake && trait.kind === 'drowsy' ? 0 : adds));
    if (f.pips > had && trait.kind === 'drowsy') f.pipT = 0;
    if (opened || out) this.ev.push({ e: 'trait', who: f.id, x, y });
    if (trait.kind === 'hunger' && f.pips >= trait.max) {
      f.pips = 0;
      f.hp = Math.min(100, f.hp + trait.worth!);
      this.ev.push({ e: 'trait', who: f.id, x: f.x, y: f.y - CHARS[f.ch].height * 0.6 });
    }
    // every cut opened at once throws them up, and a last strike sends them into the wall
    const up = m.up ?? (opened && opened >= trait.max ? 15 : 0),
      air = v.y < 0 || v.st === 'launched',
      dmg =
        (m.dmg * (out ? trait.worth! : 1) + opened * (trait.worth ?? 0)) * (counter ? COUNTER_HIT.dmg : 1);
    this.hitstop = hitFeel(power, counter).stop;
    const pulled = m.pull ? -dir * Math.max(0, Math.abs(v.x - f.x) - 135) : 0;
    if (up || m.kd || air || out) {
      // the same thing twice in a row, and they fall out of it. All lights from the ground are the same thing
      const light = (q: MoveId | null) => q === 'lp' || q === 'cl',
        stale = air && v.reel && (f.struck === mv || (light(f.struck) && light(mv)));
      this.juggle(v);
      if (stale) v.juggle = JUGGLE;
      v.bounce = !!m.spike && air;
      v.vy = v.bounce ? m.spike! : up ? -up : air ? -9 : -8;
      v.vx = m.pull ? pulled / 18 : dir * (out ? 17 : m.kb * 0.75);
      v.y = Math.min(v.y, -2);
    } else {
      this.set(v, 'hurt');
      // long combos stun for less and less, so nothing loops
      v.stun = m.hs - (v.reel ? Math.max(0, f.combo - 2) * 1.5 : 0) + (counter ? COUNTER_HIT.stun : 0);
      v.vx = m.pull ? pulled / 6.2 : dir * m.kb; // friction makes that the whole way
      if (trait.kind === 'drowsy' && f.pips >= trait.max) {
        this.set(v, 'asleep');
        v.stun = trait.worth!;
        v.awake = trait.worth! + AWAKE;
        f.pips = 0;
        this.ev.push({ e: 'trait', who: f.id, x: v.x, y: v.y - CHARS[v.ch].height });
      }
    }
    f.struck = mv;
    if (m.proj && !m.proj.speed) v.snared = true;
    // hitting someone in the air keeps you up there with them
    if (air && airborne(f.mv) && mv === f.mv) f.vy = Math.min(f.vy, -5);
    this.damage(f, v, dmg, false);
    this.ev.push({
      e: 'hit',
      x,
      y,
      dir,
      gore: m.gore,
      kind: m.kind,
      vic: v.id,
      dmg,
      power: v.hp <= 0 ? 'kill' : power,
      counter,
      by: { ch: f.ch, mv },
    });
    if (m.stops && f.mv === mv) f.t = m.s + m.a;
    const over = f.combo >= COMBO.hits || f.comboDmg >= COMBO.dmg;
    if (m.hold && isSpecial(mv) && f.st === 'attack' && this.phase === 'fight' && v.hp > 0 && !air && !over)
      this.clutch(f, v, mv);
    if (this.phase === 'fight' && v.hp > 0 && over) {
      this.set(v, 'launched');
      v.reel = true;
      v.juggle = JUGGLE;
      v.vy = -11;
      v.vx = dir * 12;
      v.y = Math.min(v.y, -2);
    }
    return true;
  }

  /** v catches f's attack and hits back. A caught shot is only knocked aside. */
  private answer(v: Fighter, f: Fighter, m: Move, x: number, y: number, strike: boolean) {
    v.landed = true;
    v.t = m.s + m.a;
    this.ev.push({ e: 'parry', who: v.id, x, y, dir: v.face });
    this.hitstop = blockFeel('special').stop;
    if (!strike) return;
    v.face = f.x >= v.x ? 1 : -1;
    this.connect(v, f, v.mv!, m, (f.x + v.x) / 2, y, v.face, true);
  }

  private tickProj(live: boolean) {
    for (const p of this.proj) {
      const m = moveOf(p.ch, p.mv, p.amp),
        shot = m.proj!;
      p.t++;
      p.x += p.vx;
      if (shot.g) {
        p.vy += shot.g;
        p.y += p.vy;
        if (p.y >= 0) {
          p.dead = true;
          this.ev.push({ e: 'land', x: p.x, dir: p.dir, by: { ch: p.ch, mv: p.mv } });
        }
      }
      if (Math.abs(p.x) > this.arena.def.half || p.t > (shot.life ?? 110)) p.dead = true;
      if (p.dead || !live || p.t < (shot.arm ?? 0)) continue;
      const f = this.f[p.owner],
        v = this.f[other(p.owner)],
        [bx, by, bw, bh] = shot.box,
        tuck = v.st === 'jump' || airborne(v.mv) ? TUCK : 0,
        x = p.dir > 0 ? p.x + bx : p.x - bx - bw,
        now = v.st === 'attack' ? this.move(v) : null;
      if (shot.speed && now?.through && v.t > 3 && v.t < now.s + now.a) continue;
      if (shot.speed && now?.bats && this.bat(v, now, p, [x, p.y + by, bw, bh])) continue;
      if (this.overlap(x, p.y + by, bw, bh, v, tuck)) {
        // a trap doesn't catch someone who is still reeling from one: it waits, and they have a moment to get off it
        if (!shot.speed && v.snared) {
          p.t = Math.max(0, (shot.arm ?? 0) - 10);
          continue;
        }
        const was = f.landed;
        if (this.connect(f, v, p.mv, m, p.x, p.y + (shot.hitY ?? 0), p.dir, this.open(v))) p.dead = true;
        f.landed = was || f.mv === p.mv;
      }
    }
    for (const a of this.proj)
      for (const b of this.proj) {
        if (a.owner || !b.owner || a.dead || b.dead || !a.vx || !b.vx || Math.abs(a.x - b.x) >= 40) continue;
        a.dead = b.dead = true;
        this.ev.push({ e: 'block', x: a.x, y: -150, dir: 1, power: 'special' });
      }
    this.proj = this.proj.filter((p) => !p.dead);
  }

  /** Knocks p back if v is in the middle of a swing that meets it. From then on it is v's own. */
  private bat(v: Fighter, m: Move, p: Proj, [x, y, w, h]: Box) {
    const [bx, by, bw, bh] = m.box,
      left = v.face === 1 ? v.x + bx : v.x - bx - bw;
    if (v.t < m.s || v.t >= m.s + m.a) return false;
    if (x > left + bw || x + w < left || y > v.y + by + bh || y + h < v.y + by) return false;
    const { speed, vy = 0 } = moveOf(p.ch, p.mv, p.amp).proj!;
    p.owner = v.id;
    p.dir = v.face;
    p.vx = v.face * Math.max(speed * 1.3, 14);
    p.vy = vy;
    // off the middle of the bat, unless it runs along the floor
    if (p.y < -60) p.y = (p.y - 215) / 2;
    p.t = 0;
    v.meter = Math.min(100, v.meter + 5);
    this.hitstop = Math.max(this.hitstop, 9);
    this.ev.push({ e: 'bat', who: v.id, x: p.x, y: y + h / 2, dir: v.face });
    return true;
  }

  /** Sends a thrown object back the way it came if whoever it was meant for meets it with a bat. */
  private homer(o: StageObject) {
    const v = this.f[other(o.hot!)],
      m = v.st === 'attack' ? this.move(v) : null;
    if (!m?.bats || v.t >= m.s + m.a) return;
    // things are thrown from overhead, and dip to where the bat is as he winds up
    const low = Math.min(-60, sizeOf(o).height / 2 - 225),
      near = Math.abs(o.x - v.x) < 460;
    if (v.t < m.s) {
      if (near && o.y < low) o.vy += ((low - o.y) / (m.s + 2 - v.t) - o.vy) * 0.5;
      return;
    }
    const [bx, by, bw, bh] = m.box;
    if (!touches(sizeOf(o), o.x, o.y, [v.face === 1 ? v.x + bx : v.x - bx - bw, v.y + by, bw, bh])) return;
    const { speed, rise = 7, bounces = 0 } = o.spec.lift!;
    o.hot = v.id;
    o.face = v.face;
    o.vx = v.face * speed * 1.2;
    o.vy = -rise;
    o.left = bounces;
    o.cool = 0;
    v.meter = Math.min(100, v.meter + 5);
    this.hitstop = Math.max(this.hitstop, 9);
    this.ev.push({ e: 'bat', who: v.id, x: o.x, y: o.y - sizeOf(o).height / 2, dir: v.face });
  }

  /** Keep held objects in their holder's hands, throw them, or drop them if the holder was hit. */
  private hands() {
    for (const o of this.arena.objects) {
      if (o.by === null) continue;
      const f = this.f[o.by],
        top = -CHARS[f.ch].height;
      if (!HOLDING.includes(f.st)) {
        this.arena.drop(o);
        continue;
      }
      o.face = f.face;
      if (f.st === 'lift') {
        const k = Math.max(0, f.t / LIFT - 0.25) / 0.75;
        o.y = o.low + (top - o.low) * k * k * (3 - 2 * k);
        o.x += (f.x + f.face * 95 * (1 - k) - o.x) * 0.3;
      } else if (f.st === 'smash' && f.t >= SMASH.from) {
        const a = (Math.min(1, (f.t - SMASH.from) / (SMASH.to - SMASH.from)) * Math.PI) / 2;
        o.x = f.x + f.face * 125 * Math.sin(a);
        o.y = top * Math.cos(a);
        if (f.t === SMASH.from) this.ev.push({ e: 'hurl', who: f.id, x: o.x, y: o.y, slam: true });
      } else {
        const back = f.st === 'carry' ? 0 : Math.min(1, f.t / 9);
        o.x += (f.x - f.face * 34 * back - o.x) * 0.5;
        o.y = top - 14 * back;
      }
      if (f.st === 'hurl' && f.t === HURL.at) {
        o.by = null;
        o.hot = f.id;
        const { speed, rise = 7, bounces = 0 } = o.spec.lift!;
        o.vx = f.face * speed;
        o.vy = -rise;
        o.left = bounces;
        this.ev.push({ e: 'hurl', who: f.id, x: o.x, y: o.y, slam: false });
      }
    }
  }

  /** Keep things that are stuck to a fighter where they stick, for as long as they do. */
  private cling() {
    for (const o of this.arena.objects) {
      if (o.on === null) continue;
      const v = this.f[o.on],
        { on, dmg, every } = o.spec.lift!.stick!;
      // nothing gets in the way of a throw or an ultimate
      if (v.hidden || v.flat || v.st === 'held' || v.lock) {
        this.arena.shatter(o, this.ev);
        continue;
      }
      const lying = ['down', 'dead', 'roll'].includes(v.st);
      o.x = v.x;
      o.y = Math.min(-1, lying ? -20 : v.y - CHARS[v.ch].height * (on === 'head' ? 0.62 : 0.5));
      if (this.phase !== 'fight') continue;
      if (o.spec.lift!.stun && !v.rung && v.reel)
        this.arena.shatter(o, this.ev); // struck like a gong
      else if (--o.left <= 0 || (o.spec.lift!.stun && !v.rung)) {
        this.arena.drop(o);
        this.arena.damage(o, this.ev);
      } else if (dmg && o.left % every === 0) {
        v.hp = Math.min(v.hp, Math.max(1, v.hp - dmg * CHARS[v.ch].dmgTaken));
        this.ev.push({ e: 'gnaw', vic: v.id, kind: o.spec.kind, x: o.x, y: o.y });
      }
    }
  }

  /** Thrown and slammed objects against fighters, projectiles and each other. */
  private tickObjects() {
    const { objects } = this.arena;
    const thrown = objects.filter((o) => o.hot !== null);
    for (const o of thrown) this.homer(o);
    for (const o of thrown) this.arena.plough(o, this.ev);
    for (const o of thrown)
      for (const p of this.proj) {
        const [, top, w, h] = moveOf(p.ch, p.mv, p.amp).proj!.box;
        if (p.owner === o.hot || p.dead || !touches(sizeOf(o), o.x, o.y, [p.x - w / 2, p.y + top, w, h]))
          continue;
        p.dead = true;
        this.ev.push({ e: 'block', x: p.x, y: p.y + top / 2, dir: Math.sign(p.vx), power: 'special' });
      }
    const [a, b] = [0, 1].map((who) => thrown.find((o) => o.hot === who));
    if (a && b && touches(sizeOf(a), a.x, a.y, boxOf(b))) {
      this.arena.shatter(a, this.ev);
      this.arena.shatter(b, this.ev);
      this.hitstop = 8;
      return;
    }
    // as with strikes, find every hit before any of them lands
    const swung = (o: StageObject) => {
      const f = o.by !== null && this.f[o.by];
      return f && f.st === 'smash' && f.t >= SMASH.from && f.t <= SMASH.to ? f : null;
    };
    const hits = objects.flatMap((o) => {
      const f = o.hot !== null ? this.f[o.hot] : swung(o);
      // what bounces off someone needs a moment before it can hit them again
      if (!f || (o.hot !== null && o.spec.lift!.bounces && o.cool)) return [];
      const v = this.f[other(f.id)];
      return this.solid(v) && touches(sizeOf(o), o.x, o.y, this.hurtbox(v)) ? [{ o, f, v }] : [];
    });
    for (const o of objects) {
      const f = swung(o);
      if (!f || f.t !== SMASH.to || hits.some((h) => h.o === o)) continue;
      this.arena.drop(o); // slammed into the floor
      this.ev.push({ e: 'slam', x: o.x, dir: f.face });
      this.arena.damage(o, this.ev);
    }
    for (const { o, f, v } of hits) this.batter(f, v, o);
  }
  /** Can be hit by a flying or swinging object right now. */
  private solid(v: Fighter) {
    return (
      !this.floored(v) && !['held', 'throw', 'dead'].includes(v.st) && !v.hidden && !v.lock && !this.spent(v)
    );
  }

  /** What becomes of object o after it has hit v, or v's guard. */
  private rebound(o: StageObject, v: Fighter, dir: number, blocked: boolean) {
    const { stick, stun, bounces } = o.spec.lift!;
    // a bell only fits over someone who is on their feet
    if (stick && !blocked && !(stun && !v.rung)) {
      o.by = o.hot = null;
      o.on = v.id;
      o.left = stick.for;
      o.vx = o.vy = o.rot = 0;
      this.ev.push({
        e: 'object',
        kind: o.spec.kind,
        st: 'stick',
        x: v.x,
        y: v.y - CHARS[v.ch].height * 0.6,
      });
    } else if (bounces) {
      if (o.by !== null) {
        o.hot = o.by;
        o.by = null;
        o.left = bounces;
      }
      o.left--;
      // up off their head and down again a little further on, or back off a guard
      o.vx = blocked ? -dir * 6 : dir * 3;
      o.vy = -13;
      o.y = Math.min(o.y, -60);
      o.cool = 16;
      if (o.left < 0 || blocked) o.hot = null;
      this.ev.push({ e: 'object', kind: o.spec.kind, st: 'bounce', x: o.x, y: o.y });
    } else this.arena.shatter(o, this.ev);
  }

  /** Fighter f hits v with object o. Most break either way. */
  private batter(f: Fighter, v: Fighter, o: StageObject) {
    const slam = o.by !== null,
      { dmg: far, slam: close, kb, light, stun, bounces } = o.spec.lift!,
      dmg = slam ? close : far,
      dir = slam ? f.face : Math.sign(o.vx) || f.face,
      x = (o.x + v.x) / 2,
      y = Math.max(-CHARS[v.ch].height + 40, Math.min(-50, o.y - sizeOf(o).height / 2));
    if (this.phase === 'fight' && this.canBlock(v, {}, v.face === 1 ? v.prevL : v.prevR, v.low)) {
      this.rebound(o, v, dir, true);
      this.set(v, 'block');
      if (this.parried(v, x, y, dir)) return;
      v.stun = 24;
      v.vx = dir * kb;
      v.hp = Math.max(1, v.hp - dmg * CHARS[v.ch].dmgTaken * 0.25);
      f.meter = Math.min(100, f.meter + 5);
      this.hitstop = blockFeel('special').stop;
      this.ev.push({ e: 'block', x, y, dir, power: 'special', vic: v.id });
      return;
    }
    const counter = this.open(v),
      hit = (power: Power) =>
        this.ev.push({
          e: 'hit',
          x,
          y,
          dir,
          gore: light ? 5 : 7,
          kind: 'blunt',
          vic: v.id,
          dmg,
          power,
          counter,
        });
    if (this.phase === 'dizzy') {
      hit('kill');
      if (light) {
        this.rebound(o, v, dir, false);
        this.hitstop = hitFeel('kill').stop;
        this.collapse(v);
        this.set(v, 'launched');
        v.y = -8;
        v.vy = -13;
        v.vx = dir * 9;
      } else {
        this.arena.shatter(o, this.ev);
        this.crush(v);
      }
      return;
    }
    this.hitstop = hitFeel(light ? 'heavy' : 'special', counter).stop + 3;
    // a bell, a head or a fish leaves them standing
    if ((stun || bounces) && v.y >= 0 && v.st !== 'launched' && v.st !== 'splat') {
      this.set(v, 'hurt');
      v.rung = !!stun;
      v.stun = stun ?? 22;
      v.vx = dir * kb;
      v.vy = 0;
    } else {
      this.juggle(v);
      v.vy = slam ? -15 : -10;
      v.vx = dir * kb * (slam ? 0.5 : 0.85);
      v.y = Math.min(v.y, -2);
    }
    this.damage(f, v, dmg * (counter ? COUNTER_HIT.dmg : 1), false);
    v.flat = v.hp <= 0 && !light;
    if (v.flat) this.arena.shatter(o, this.ev);
    else this.rebound(o, v, dir, false);
    hit(v.hp <= 0 ? 'kill' : light ? 'heavy' : 'special');
  }

  private bodies() {
    const body = (v: Fighter): Body => ({
      box: this.hurtbox(v),
      open: !this.floored(v) && !['held', 'throw'].includes(v.st) && !v.hidden && !v.lock && !this.spent(v),
      flying: v.st === 'launched' && Math.abs(v.vx) > 4,
    });
    return [body(this.f[0]), body(this.f[1])] as [Body, Body];
  }

  private tickStage() {
    const bodies = this.bodies(),
      hits = this.arena.step(bodies, this.ev);
    for (const q of this.arena.fires) {
      if (q.t % FIRE.every) continue;
      for (const v of this.f) {
        const near = Math.abs(v.x - q.x) < FIRE.half + CHARS[v.ch].half * 0.5;
        if (!near || v.y < -30 || !bodies[v.id].open) continue;
        v.hp = Math.min(v.hp, Math.max(1, v.hp - FIRE.dmg * CHARS[v.ch].dmgTaken));
        this.ev.push({ e: 'scorch', vic: v.id, x: v.x });
      }
    }
    const hurt = this.f.flatMap((v) => {
      const h = hits[v.id];
      return h ? [{ v, h, dmg: h.spec.dmg * CHARS[v.ch].dmgTaken }] : [];
    });
    // one burst can catch both, so judge once both have been hurt
    for (const { v, h, dmg } of hurt) this.burn(v, h, dmg);
    this.judge();
  }

  /** A stage hazard hurts a fighter. Nobody gets combo or meter credit for it. */
  private burn(v: Fighter, { spec: h, x }: Hazard, dmg: number) {
    const dir = v.x >= x ? 1 : -1;
    this.ev.push({
      e: 'hit',
      x: v.x,
      y: Math.max(v.y - 110, -h.height),
      dir,
      gore: h.gore,
      kind: h.hit,
      vic: v.id,
      dmg: h.dmg,
      power: dmg >= v.hp ? 'kill' : 'special',
    });
    this.hitstop = hitFeel('special').stop;
    this.juggle(v);
    v.vy = -h.up;
    v.vx = dir * h.kb;
    v.y = Math.min(v.y, -2);
    v.hp = Math.max(0, v.hp - dmg);
  }

  private push() {
    const [a, b] = this.f;
    if (a.hidden || b.hidden) return;
    const solid = (f: Fighter) =>
      f.st !== 'down' &&
      f.st !== 'dead' &&
      f.st !== 'held' &&
      f.lift > -170 &&
      !(f.st === 'roll' && f.t < ROLL.free) &&
      f.y > -170;
    if (!solid(a) || !solid(b)) return;
    const min = CHARS[a.ch].half + CHARS[b.ch].half + 22,
      d = b.x - a.x;
    if (Math.abs(d) < min) {
      const s = d >= 0 ? 1 : -1,
        p = (min - Math.abs(d)) / 2;
      a.x -= s * p;
      b.x += s * p;
      const lim = this.arena.def.half - 60;
      for (const [f, g, k] of [
        [a, b, -s],
        [b, a, s],
      ] as const)
        if (Math.abs(f.x) > lim) {
          f.x = Math.sign(f.x) * lim;
          g.x = f.x - k * min;
        }
    }
  }

  private finisher() {
    const w = this.f[this.winner],
      v = this.f[other(this.winner)],
      t = this.pt;
    w.t++;
    v.t++;
    const { finale } = this,
      scene = this.fatal ? CHARS[w.ch].ultra.fatal : 'own' in finale ? finale : null;
    if (scene) {
      this.act(scene, t, w, v);
      if (t === scene.kill.at) this.unmake(v, scene.kill);
      if (t < scene.end) return;
      if (w.wins >= 2) this.finish(true);
      else this.next();
      return;
    }
    if ('own' in finale) return;
    const { beats, kill, end, room } = finale;
    // away from the wall, both of them at once
    if (room && t <= MAKE_ROOM) for (const f of [w, v]) f.x += (this.mark.x - this.mark.from[1]) / MAKE_ROOM;
    for (const b of beats) this.beat(b, t, w, v);
    if (t === kill.at) {
      this.ev.push({ e: 'dice', vic: v.id, style: kill.style });
      v.hidden = true;
      this.hitstop = kill.stop;
    }
    if (t === end) this.finish(true);
  }

  /** The end of whoever a scene killed. */
  private unmake(v: Fighter, { style, stop }: Ending['kill']) {
    if (style === 'flat') {
      this.set(v, 'dead');
      v.flat = true;
      v.y = 0;
      this.ev.push({ e: 'crush', vic: v.id, x: v.x });
    } else {
      this.ev.push({ e: 'dice', vic: v.id, style });
      v.hidden = style !== 'stays';
    }
    this.hitstop = stop;
  }

  private beat(b: Beat, t: number, w: Fighter, v: Fighter) {
    if (t < ('at' in b ? b.at : 'from' in b ? (b.from ?? 0) : 0) || t > ('at' in b ? b.at : b.to)) return;
    if ('every' in b && (t - b.from) % b.every) return;
    switch (b.do) {
      case 'close':
        w.x += (v.x - w.face * b.gap - w.x) * 0.2;
        if (b.room) w.x = this.arena.clamp(w.x, b.room);
        break;
      case 'blink': {
        const x1 = v.x + w.face * b.past;
        this.ev.push({ e: 'blink', x0: w.x, x1, y: -150 });
        w.x = x1;
        if (b.back) w.face = w.face === 1 ? -1 : 1;
        this.hitstop = 5;
        break;
      }
      case 'hit':
        this.ev.push({
          e: 'hit',
          x: v.x,
          y: b.y,
          dir: w.face,
          gore: b.gore,
          kind: b.kind,
          vic: v.id,
          dmg: 5,
          power: 'heavy',
        });
        break;
      case 'cut':
        this.ev.push({ e: 'cut', vic: v.id, x: v.x, y: -40 - this.rnd() * 240 });
        break;
      case 'lift': {
        const k = Math.min(1, (t - b.from) / b.over),
          e = k * k * (3 - 2 * k);
        v.x += (w.x - v.x) * 0.2;
        v.lift = -e * b.height;
        v.rot = b.turn * e;
        break;
      }
      case 'strain':
        this.ev.push({ e: 'strain', x: this.fed ? v.x : w.x, y: b.y });
        break;
      case 'act':
        w.st = b.st;
        w.t = 0;
        break;
      case 'fly': {
        // an equal part of what is left on each tick, so it arrives on time from anywhere
        const k = 1 / (b.to - t + 1);
        v.x += (this.arena.clamp(w.x + w.face * b.x, b.room ?? 130) - v.x) * k;
        v.lift += (-b.height - v.lift) * k;
        v.rot += (b.turn - v.rot) * k;
        break;
      }
    }
  }
}
