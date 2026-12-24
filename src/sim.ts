// Pure game simulation: no DOM, no rendering. It emits events that fx/audio react to.
import { Arena, touches, type Body, type Hazard, type StageEv, type StageObject } from './arena.ts';
import { blockFeel, COUNTER_HIT, hitFeel, powerOf, type Power } from './impact.ts';
import {
  CHARS,
  type Beat,
  type Blow,
  type CharId,
  type DiceStyle,
  type Kind,
  type Move,
  type MoveId,
  type Scene,
  type Spot,
  type Ultra,
} from './moves.ts';
import { STAGES, type StageDef } from './stages.ts';

/** 'gr' is light and heavy together: pick something up. With nothing in reach it is a heavy.
 *  'th' is light and kick together: throw, or escape from one. In the middle of a combo it is a kick. */
export type Btn = 'lp' | 'hp' | 'lk' | 'sp' | 'su' | 'gr' | 'th';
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
  | 'down'
  | 'getup'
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
  landed: boolean;
  stun: number;
  juggle: number;
  combo: number;
  comboT: number;
  comboDmg: number;
  /** Oldest first, so buttons pressed in quick succession come out in that order. */
  buf: Press[];
  /** Up was pressed this recently, in ticks. */
  upT: number;
  /** A dash waiting for the fighter to be free, and for how long. */
  dashDir: number;
  dashT: number;
  /** Lights in a row. */
  lights: number;
  /** The throw being tried or done. */
  toss: 'fwd' | 'back';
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
  wins: number;
  lock: number;
  tapDir: number;
  tapT: number;
  prevL: boolean;
  prevR: boolean;
  lift: number;
  rot: number;
  phase: number;
}
export interface Proj {
  owner: 0 | 1;
  x: number;
  y: number;
  vx: number;
  t: number;
  dead: boolean;
  ch: CharId;
  mv: MoveId;
}
export type Phase = 'intro' | 'fight' | 'ko' | 'dizzy' | 'finisher' | 'end';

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
    }
  /** `vic` is missing when two projectiles or objects meet. */
  | { e: 'block'; x: number; y: number; dir: number; power: Power; vic?: 0 | 1 }
  /** Thrown into the wall at x. dir points out of the arena. */
  | { e: 'splat'; vic: 0 | 1; x: number; y: number; dir: number }
  | { e: 'whoosh'; ch: CharId; heavy: boolean }
  | { e: 'shoot'; ch: CharId; x: number; y: number; dir: number }
  | { e: 'superStart'; who: 0 | 1 }
  | { e: 'superEnd'; x: number; y: number }
  | { e: 'land' | 'jump' | 'slam' | 'dash'; x: number; dir: number }
  | { e: 'round'; n: number }
  | { e: 'fight' | 'ko' | 'finishThem' }
  /** Nobody won the round: a double knockout, or time ran out on equal health. Sudden death follows. */
  | { e: 'draw' }
  /** A second ticked off the end of the clock, with `n` left. */
  | { e: 'tick'; n: number }
  | { e: 'finisherStart'; who: 0 | 1 }
  | { e: 'lift'; who: 0 | 1; x: number }
  | { e: 'hurl'; who: 0 | 1; x: number; y: number; slam: boolean }
  | { e: 'grab' | 'part'; x: number; y: number }
  | { e: 'crush'; vic: 0 | 1; x: number }
  | { e: 'cut'; vic: 0 | 1; x: number; y: number }
  | { e: 'blink'; x0: number; x1: number; y: number }
  | { e: 'dice'; vic: 0 | 1; style: DiceStyle }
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
/** Hits a launched fighter can take before landing. */
const JUGGLE = 6;
/** Thrown into the end of the arena this fast, a fighter sticks to the wall for a while. They can be hit
 *  once more before they get up. */
export const SPLAT = { speed: 7, stick: 56, dmg: 6 };
/** Ticks the fight holds its breath for when an ultimate begins. Time to see it coming, and to block or jump. */
export const OMEN = 44;
/** Being hit goes on in these. Reaching any other state ends the combo. */
const REELING: State[] = ['hurt', 'launched', 'splat', 'held'];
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
  super: 4,
};
const POWER: Record<Btn, number> = { lp: 0, lk: 1, th: 1, hp: 2, gr: 2, sp: 3, su: 4 };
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
/** Feet stay this far off the floor while stuck to a wall. */
const SPLAT_LOW = 34;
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
  /** An ultimate has just killed, and is having its own ending. The phase is 'finisher'. */
  fatal = false;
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
      landed: false,
      stun: 0,
      juggle: 0,
      combo: 0,
      comboT: 0,
      comboDmg: 0,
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
      wins: 0,
      lock: 0,
      tapDir: 0,
      tapT: 0,
      prevL: false,
      prevR: false,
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
    this.drawn = this.fatal = false;
    this.arena.reset();
    this.proj = [];
    this.phase = 'intro';
    this.pt = 0;
    this.clock = this.sudden ? SUDDEN.time : ROUND_TIME;
    this.hitstop = this.freeze = 0;
    this.ev.push({ e: 'round', n: this.round });
  }

  set(f: Fighter, st: State) {
    f.st = st;
    f.t = 0;
    if (st !== 'attack') f.mv = null;
    if (!REELING.includes(st)) f.reel = f.bounce = f.smashed = false;
    if (st !== 'held' && st !== 'throw') f.lift = f.rot = 0;
  }
  move(f: Fighter): Move | null {
    return f.mv ? CHARS[f.ch].moves[f.mv] : null;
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
    this.arena.fly(this.ev);
    this.contact(live);
    if (this.phase === 'fight') this.tickStage();
    this.flow();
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
        this.connect(h.f, h.v, h.m, h.x, h.y, h.f.face, h.counter);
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
    const w = this.f[this.winner];
    this.phase = 'end';
    this.pt = 0;
    this.fatal = false;
    if (w.y >= 0) this.set(w, 'win');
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
          f.vx = f.dashDir * c.speed * 2.9;
          f.dashT = 0;
          this.ev.push({ e: 'dash', x: f.x, dir: f.dashDir });
          break;
        }
        if (f.upT > 0) {
          this.leap(f, (fwd ? f.face : back ? -f.face : 0) * c.speed * 1.35);
          break;
        }
        const st: State = i.d ? 'crouch' : fwd !== back ? 'walk' : 'idle';
        if (st !== f.st) this.set(f, st);
        f.vx = st === 'walk' ? (fwd ? f.face * c.speed : -f.face * c.speed * 0.78) : 0;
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
        if (--f.stun <= 0) this.set(f, 'idle');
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
        if (f.t >= GRAB.end) this.set(f, 'idle');
        break;
      case 'throw':
        this.toss(f, o);
        break;
      case 'hurt':
      case 'block':
      case 'part':
        f.vx *= 0.86;
        if (--f.stun <= 0) {
          this.set(f, 'idle');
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
        if (this.phase === 'fight' && f.t > 26) {
          this.set(f, 'getup');
        }
        break;
      case 'getup':
        if (f.t > 20) {
          this.set(f, 'idle');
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
        f.y = 0;
        f.vy = 0;
        if (f.st === 'launched' && f.bounce && f.hp > 0) {
          f.bounce = false;
          f.y = -2;
          f.vy = -14.5;
          f.vx *= 0.4;
          this.ev.push({ e: 'slam', x: f.x, dir: 1 });
        } else if (f.st === 'launched') {
          this.set(f, this.phase === 'ko' && f.hp <= 0 ? 'dead' : 'down');
          f.juggle = 0;
          this.ev.push({ e: 'slam', x: f.x, dir: 1 });
        } else if (f.st === 'jump' || airborne(f.mv)) {
          const m = this.move(f);
          f.stun = m && !f.landed ? (m.land ?? 0) : 2;
          this.set(f, 'land');
          f.vx = 0;
          this.ev.push({ e: 'land', x: f.x, dir: 1 });
        }
      }
    } else if (f.st === 'launched' && f.y >= 0) this.set(f, f.hp <= 0 ? 'dead' : 'down');
    const x = f.x + f.vx;
    f.x = this.arena.clamp(x);
    if (x !== f.x && f.st === 'launched' && f.y < 0) this.splat(f, o);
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
    return this.arena.near(f.x, CHARS[f.ch].half);
  }

  private leap(f: Fighter, vx: number) {
    this.set(f, 'jump');
    f.upT = 0;
    f.vy = -CHARS[f.ch].jump;
    f.y = Math.min(f.y, -1);
    f.vx = vx;
    this.ev.push({ e: 'jump', x: f.x, dir: f.face });
  }

  /** Bend a jump. Enough to stop short or reach a little further, not to turn around. */
  private steer(f: Fighter, i: Input) {
    const vx = f.vx + (+i.r - +i.l) * 0.22;
    if (Math.abs(vx) <= CHARS[f.ch].speed * 1.35 || Math.abs(vx) < Math.abs(f.vx)) f.vx = vx;
  }

  /** Start the first remembered attack that is stronger than `over` and possible, forgetting those before it. */
  private tryAttack(f: Fighter, over = -1): boolean {
    for (;;) {
      const n = f.buf.findIndex((p) => this.chains(f, p.b, over));
      if (n < 0) return false;
      if (this.start(f, f.buf.splice(0, n + 1)[n])) return true;
    }
  }
  private chains(f: Fighter, b: Btn, over: number) {
    return POWER[b] > over || (over === 0 && b === 'lp' && f.lights < LIGHTS);
  }

  private tryAir(f: Fighter, over = -1) {
    const n = f.buf.findIndex((p) => p.b !== 'su' && Math.min(2, POWER[p.b]) > over);
    if (n < 0) return;
    const [{ b }] = f.buf.splice(0, n + 1).slice(-1);
    f.st = 'attack';
    f.mv = b === 'lp' ? 'alp' : POWER[b] === 1 ? 'alk' : 'ahp';
    f.t = 0;
    f.landed = false;
    f.face = this.f[other(f.id)].x >= f.x ? 1 : -1;
    this.ev.push({ e: 'whoosh', ch: f.ch, heavy: f.mv === 'ahp' });
  }

  private start(f: Fighter, p: Press): boolean {
    let b = p.b;
    const fwd = f.face === 1 ? p.r : p.l;
    if (b === 'gr') {
      const thing = this.reachable(f);
      if (thing) {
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
        this.ev.push({ e: 'whoosh', ch: f.ch, heavy: false });
        return true;
      }
      b = 'lk';
    }
    let m: MoveId;
    if (b === 'su') {
      if (f.meter < 100 || this.phase !== 'fight') return false;
      m = 'super';
    } else if (b === 'sp') m = fwd ? 'fsp' : 'sp';
    else if (p.d) m = b === 'lp' ? 'cl' : b === 'hp' ? 'chp' : 'clk';
    else m = b;
    // finisher input
    const o = this.f[other(f.id)];
    if (
      this.phase === 'dizzy' &&
      f.id === this.winner &&
      (b === 'hp' || b === 'sp') &&
      Math.abs(o.x - f.x) < 230
    ) {
      this.phase = 'finisher';
      this.pt = 0;
      f.face = o.x >= f.x ? 1 : -1;
      this.set(f, 'finish');
      this.set(o, 'held');
      o.vx = f.vx = 0;
      o.face = f.face === 1 ? -1 : 1;
      this.ev.push({ e: 'finisherStart', who: f.id });
      return true;
    }
    if (m === 'sp' && CHARS[f.ch].moves.sp.proj && this.proj.some((p) => p.owner === f.id && !p.dead))
      m = 'fsp';
    f.st = 'attack';
    f.mv = m;
    f.t = 0;
    f.landed = false;
    f.vx = 0;
    f.lock = 0;
    if (RANK[m] === 0) f.lights++;
    f.low = m === 'cl' || m === 'clk';
    f.face = o.x >= f.x ? 1 : -1;
    if (m === 'super') {
      f.meter = 0;
      this.freeze = OMEN;
      this.ev.push({ e: 'superStart', who: f.id });
    } else this.ev.push({ e: 'whoosh', ch: f.ch, heavy: m !== 'lp' && m !== 'cl' });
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
    if (live && grab && f.t < m.s && RANK[f.mv!] < 2 && this.throwable(f, v, 40)) {
      f.buf = [];
      this.start(f, grab);
      return;
    }
    if (f.lock > 0) {
      this.superLock(f);
      return;
    }
    f.lift = f.lift > -3 ? 0 : f.lift * 0.75;
    const act = f.t >= m.s - 2 && f.t < m.s + m.a;
    f.vx = act && !f.landed ? f.face * (m.adv ?? 0) : f.vx * 0.72;
    if (m.proj && f.t === m.s) {
      this.proj.push({
        owner: f.id,
        x: f.x + f.face * 90,
        y: m.proj.y,
        vx: f.face * m.proj.speed,
        t: 0,
        dead: false,
        ch: f.ch,
        mv: f.mv!,
      });
      this.ev.push({
        e: 'shoot',
        ch: f.ch,
        x: f.x + f.face * 90,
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
    if (f.t >= m.s + m.a + m.r) {
      f.low = i.d;
      this.set(f, i.d ? 'crouch' : 'idle');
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
      { e: 'hit', x: v.x, y: end.y, dir: away, gore: end.gore, kind: end.kind, vic: v.id, dmg: end.dmg, power },
      { e: 'superEnd', x: v.x, y: end.y },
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
      if (!v.rot && !a.away) v.face = side > 0 ? -1 : 1;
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
    const { path, hits, end, turn, done } = CHARS[f.ch].throws[f.toss];
    f.vx = 0;
    if (v.st === 'held') {
      if (f.t <= ESCAPE && v.buf.some((p) => p.b === 'th')) {
        this.part(f, v);
        return;
      }
      const n = path.findIndex((p) => p.at > f.t),
        b = path.at(n)!,
        a = n > 0 ? path[n - 1] : b,
        q = b === a ? 1 : (f.t - a.at) / (b.at - a.at),
        k = b.slam ? q * q : q * q * (3 - 2 * q),
        go = (from = 0, to = 0) => from + (to - from) * k,
        // paths face the way the throw began, and leave room for wide fighters
        dir = turn && f.t > turn ? -f.face : f.face,
        x = f.x + dir * go(a.x, b.x) * (1 + (CHARS[v.ch].half - 32) / 90),
        inside = this.arena.clamp(x);
      f.x += inside - x; // against a wall, the thrower gives way
      v.x += (inside - v.x) * (f.t < ESCAPE ? 0.3 : 1);
      v.y = go(a.y, b.y);
      v.rot = go(a.rot, b.rot);
      f.lift = go(a.up, b.up);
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
    this.ev.push({ e: 'hit', x: v.x, y, dir, gore, kind, vic: v.id, dmg, power });
    this.hitstop = hitFeel(power).stop;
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

  /** Every hit of a combo does less than the one before. */
  private scale(a: Fighter) {
    return Math.max(0.35, 1 - a.combo * 0.1);
  }

  private damage(a: Fighter, v: Fighter, dmg: number, sup: boolean): number {
    if (!v.reel) a.combo = a.comboDmg = 0;
    v.reel = true;
    const ult = !!a.lock || sup;
    let d = dmg * CHARS[v.ch].dmgTaken * (ult ? a.cut : this.scale(a));
    if (!ult) d = Math.min(d, Math.max(0, COMBO.dmg - a.comboDmg));
    v.hp = Math.max(!sup && (a.lock || v.st === 'held') ? 0.5 : 0, v.hp - d);
    a.combo++;
    a.comboT = 55;
    a.comboDmg += d;
    if (a.mv !== 'super') a.meter = Math.min(100, a.meter + d * 1.4);
    v.meter = Math.min(100, v.meter + d * 0.9);
    // ordinary hits are judged together in contact(); an ultimate has the opponent to itself
    if (sup && v.hp <= 0 && this.phase === 'fight') this.kill(v, true);
    return d;
  }

  private canBlock(v: Fighter, m: Pick<Move, 'lvl'>, inpBack: boolean, crouch: boolean) {
    if (!(this.neutral(v) || v.st === 'block') || v.y < 0 || !inpBack) return false;
    if (m.lvl === 'low' && !crouch) return false;
    if (m.lvl === 'over' && crouch) return false;
    return true;
  }

  hurtbox(v: Fighter): [number, number, number, number] {
    const c = CHARS[v.ch],
      h = v.st === 'launched' ? 130 : v.low || v.st === 'crouch' ? c.height * 0.64 : c.height;
    return [v.x - c.half, v.y - h, c.half * 2, h];
  }

  private overlap(x: number, y: number, w: number, h: number, v: Fighter) {
    const [a, b, c, d] = this.hurtbox(v);
    return x < a + c && x + w > a && y < b + d && y + h > b;
  }

  /** Where this fighter's current strike would land this frame, if it reaches. */
  private reach(f: Fighter) {
    const m = this.move(f);
    if (!m || m.proj || f.st !== 'attack' || f.landed || f.lock || f.t < m.s || f.t >= m.s + m.a) return null;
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
    m: Move,
    x: number,
    y: number,
    dir: number,
    counter: boolean,
  ): boolean {
    if (['down', 'getup', 'held', 'throw', 'dead'].includes(v.st) || v.hidden || v.lock) return false;
    if (this.spent(v)) return false;
    f.landed = true;
    const moves = CHARS[f.ch].moves,
      power = powerOf((Object.keys(moves) as MoveId[]).find((k) => moves[k] === m)!);
    const holdBack = v.face === 1 ? v.prevL : v.prevR;
    y = Math.max(-CHARS[v.ch].height + 40, Math.min(-30, y));
    if (this.phase === 'fight' && this.canBlock(v, m, holdBack, v.low)) {
      this.set(v, 'block');
      v.stun = Math.round(m.hs * 0.7);
      v.vx = dir * m.kb * 0.9;
      f.vx = -dir * 3;
      v.hp = Math.max(1, v.hp - m.dmg * 0.08);
      f.meter = Math.min(100, f.meter + 3);
      this.hitstop = blockFeel(power).stop;
      this.ev.push({ e: 'block', x, y, dir, power, vic: v.id });
      return true;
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
      });
      this.hitstop = hitFeel('kill').stop;
      this.collapse(v);
      this.set(v, 'launched');
      v.y = -8;
      v.vy = -13;
      v.vx = dir * 9;
      return true;
    }
    if (m === moves.super) {
      f.lock = 1;
      f.cut = v.reel ? Math.max(0.6, this.scale(f)) : 1;
      this.set(v, 'held');
      const [behind, ahead] = CHARS[f.ch].ultra.room,
        half = this.arena.def.half - 60,
        [l, r] = f.face === 1 ? [behind, ahead] : [ahead, behind];
      this.mark = {
        x: Math.max(l - half, Math.min(half - r, v.x)),
        dir: f.face,
        from: [f.x, v.x, v.y],
      };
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
    const air = v.y < 0 || v.st === 'launched',
      dmg = m.dmg * (counter ? COUNTER_HIT.dmg : 1);
    this.hitstop = hitFeel(power, counter).stop;
    if (m.up || m.kd || air) {
      this.juggle(v);
      v.bounce = !!m.spike && air;
      v.vy = v.bounce ? m.spike! : m.up ? -m.up : air ? -9 : -8;
      v.vx = dir * m.kb * 0.75;
      v.y = Math.min(v.y, -2);
    } else {
      this.set(v, 'hurt');
      // long combos stun for less and less, so nothing loops
      v.stun = m.hs - (v.reel ? Math.max(0, f.combo - 2) * 1.5 : 0) + (counter ? COUNTER_HIT.stun : 0);
      v.vx = dir * m.kb;
    }
    // hitting someone in the air keeps you up there with them
    if (air && airborne(f.mv) && m === this.move(f)) f.vy = Math.min(f.vy, -5);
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
    });
    if (this.phase === 'fight' && v.hp > 0 && (f.combo >= COMBO.hits || f.comboDmg >= COMBO.dmg)) {
      this.set(v, 'launched');
      v.reel = true;
      v.juggle = JUGGLE;
      v.vy = -11;
      v.vx = dir * 12;
      v.y = Math.min(v.y, -2);
    }
    return true;
  }

  private tickProj(live: boolean) {
    for (const p of this.proj) {
      p.t++;
      p.x += p.vx;
      if (Math.abs(p.x) > this.arena.def.half || p.t > 110) p.dead = true;
      if (p.dead || !live) continue;
      const f = this.f[p.owner],
        v = this.f[other(p.owner)],
        m = CHARS[p.ch].moves[p.mv],
        [bx, by, bw, bh] = m.proj!.box;
      if (this.overlap(p.vx > 0 ? p.x + bx : p.x - bx - bw, p.y + by, bw, bh, v)) {
        const was = f.landed;
        if (this.connect(f, v, m, p.x, p.y + (m.proj!.hitY ?? 0), Math.sign(p.vx), this.open(v)))
          p.dead = true;
        f.landed = was || f.mv === p.mv;
      }
    }
    const [a, b] = [
      this.proj.find((p) => p.owner === 0 && !p.dead),
      this.proj.find((p) => p.owner === 1 && !p.dead),
    ];
    if (a && b && Math.abs(a.x - b.x) < 40) {
      a.dead = b.dead = true;
      this.ev.push({ e: 'block', x: a.x, y: -150, dir: 1, power: 'special' });
    }
    this.proj = this.proj.filter((p) => !p.dead);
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
      if (f.st === 'lift') {
        const k = Math.max(0, f.t / LIFT - 0.25) / 0.75;
        o.y = top * k * k * (3 - 2 * k);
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
        o.vx = f.face * o.spec.lift!.speed;
        o.vy = -7;
        this.ev.push({ e: 'hurl', who: f.id, x: o.x, y: o.y, slam: false });
      }
    }
  }

  /** Thrown and slammed objects against fighters, projectiles and each other. */
  private tickObjects() {
    const { objects } = this.arena,
      box = (o: StageObject): Body['box'] => [
        o.x - o.spec.half,
        o.y - o.spec.height,
        o.spec.half * 2,
        o.spec.height,
      ];
    const thrown = objects.filter((o) => o.hot !== null);
    for (const o of thrown) this.arena.plough(o, this.ev);
    for (const o of thrown)
      for (const p of this.proj) {
        const [, top, w, h] = CHARS[p.ch].moves[p.mv].proj!.box;
        if (p.owner === o.hot || p.dead || !touches(o.spec, o.x, o.y, [p.x - w / 2, p.y + top, w, h]))
          continue;
        p.dead = true;
        this.ev.push({ e: 'block', x: p.x, y: p.y + top / 2, dir: Math.sign(p.vx), power: 'special' });
      }
    const [a, b] = thrown;
    if (a && b && a.hot !== b.hot && touches(a.spec, a.x, a.y, box(b))) {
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
      if (!f) return [];
      const v = this.f[other(f.id)];
      return this.solid(v) && touches(o.spec, o.x, o.y, this.hurtbox(v)) ? [{ o, f, v }] : [];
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
      !['down', 'getup', 'held', 'throw', 'dead'].includes(v.st) && !v.hidden && !v.lock && !this.spent(v)
    );
  }

  /** Fighter f hits v with object o, which breaks either way. */
  private batter(f: Fighter, v: Fighter, o: StageObject) {
    const slam = o.by !== null,
      { dmg: far, slam: close, kb } = o.spec.lift!,
      dmg = slam ? close : far,
      dir = slam ? f.face : Math.sign(o.vx) || f.face,
      x = (o.x + v.x) / 2,
      y = Math.max(-CHARS[v.ch].height + 40, Math.min(-50, o.y - o.spec.height / 2));
    this.arena.shatter(o, this.ev);
    if (this.phase === 'fight' && this.canBlock(v, {}, v.face === 1 ? v.prevL : v.prevR, v.low)) {
      this.set(v, 'block');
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
        this.ev.push({ e: 'hit', x, y, dir, gore: 7, kind: 'blunt', vic: v.id, dmg, power, counter });
    if (this.phase === 'dizzy') {
      hit('kill');
      this.crush(v);
      return;
    }
    this.hitstop = hitFeel('special', counter).stop + 3;
    this.juggle(v);
    v.vy = slam ? -15 : -10;
    v.vx = dir * kb * (slam ? 0.5 : 0.85);
    v.y = Math.min(v.y, -2);
    this.damage(f, v, dmg * (counter ? COUNTER_HIT.dmg : 1), false);
    v.flat = v.hp <= 0;
    hit(v.flat ? 'kill' : 'special');
  }

  private tickStage() {
    const body = (v: Fighter): Body => ({
      box: this.hurtbox(v),
      open: !['down', 'getup', 'held', 'throw'].includes(v.st) && !v.lock && !this.spent(v),
      flying: v.st === 'launched' && Math.abs(v.vx) > 4,
    });
    const [a, b] = this.f,
      hits = this.arena.step([body(a), body(b)], this.ev);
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
    const solid = (f: Fighter) => f.st !== 'down' && f.st !== 'dead' && f.st !== 'held' && f.y > -170;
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
    if (this.fatal) {
      const { fatal } = CHARS[w.ch].ultra;
      this.act(fatal, t, w, v);
      if (t === fatal.kill.at) this.unmake(v, fatal.kill);
      if (t < fatal.end) return;
      if (w.wins >= 2) this.finish(true);
      else this.next();
      return;
    }
    const { beats, kill, end } = CHARS[w.ch].finisher;
    for (const b of beats) this.beat(b, t, w, v);
    if (t === kill.at) {
      this.ev.push({ e: 'dice', vic: v.id, style: kill.style });
      v.hidden = true;
      this.hitstop = kill.stop;
    }
    if (t === end) this.finish(true);
  }

  /** The end of whoever an ultimate killed. */
  private unmake(v: Fighter, { style, stop }: Ultra['fatal']['kill']) {
    if (style === 'flat') {
      this.set(v, 'dead');
      v.flat = true;
      v.y = 0;
      this.ev.push({ e: 'crush', vic: v.id, x: v.x });
    } else {
      this.ev.push({ e: 'dice', vic: v.id, style });
      v.hidden = true;
    }
    this.hitstop = stop;
  }

  private beat(b: Beat, t: number, w: Fighter, v: Fighter) {
    if (t < ('at' in b ? b.at : 'from' in b ? b.from : 0) || t > ('at' in b ? b.at : b.to)) return;
    if ('every' in b && (t - b.from) % b.every) return;
    switch (b.do) {
      case 'close':
        w.x += (v.x - w.face * b.gap - w.x) * 0.2;
        break;
      case 'blink': {
        const x1 = v.x + w.face * b.past;
        this.ev.push({ e: 'blink', x0: w.x, x1, y: -150 });
        w.x = x1;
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
        this.ev.push({ e: 'strain', x: w.x, y: b.y });
        break;
    }
  }
}
