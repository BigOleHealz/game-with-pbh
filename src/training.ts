// The rules of a practice fight: endless health and meter, a dummy that does what it is told, and the
// combo challenges. No DOM and no drawing. The fight rules in sim.ts are untouched: this only tops
// fighters up between steps and reads what happened.
import type { AI } from './ai.ts';
import { CHARS, isSpecial, moveOf, type Box, type ComboLevel, type MoveId } from './moves.ts';
import { airborne, noInput, PARRY, ROUND_TIME, type Fighter, type Input, type Sim } from './sim.ts';

export const DUMMIES = ['stand', 'crouch', 'jump', 'block', 'fight back'] as const;
export type Dummy = (typeof DUMMIES)[number];
export const CHALLENGES = ['off', 'easy', 'medium', 'hard'] as const;
export type Challenge = (typeof CHALLENGES)[number];

const HP = 100;
/** In the middle of a combo health is left to fall, so the damage shows, but never this far. */
const FLOOR = 40;
/** Ticks a finished challenge stays lit. */
const CHEER = 90;
/** Able to act again. */
const FREE = ['idle', 'walk', 'crouch', 'jump', 'dash'];

/** The last attack that reached the dummy. */
export interface Reach {
  mv: MoveId;
  amp: boolean;
  /** Ticks you recover before they do (negative is after), 'down' if it floored them, or not known yet. */
  adv: number | 'down' | null;
}

/** The hits a challenge asks for. Jumping is on the way to them, and is not a hit. */
export const blows = (f: Fighter, level: ComboLevel) => CHARS[f.ch].combos[level].filter((m) => m !== 'jump');

export class Training {
  dummy: Dummy = 'stand';
  challenge: Challenge = 'easy';
  /** Hitboxes and frame numbers. */
  boxes = false;
  /** How many hits of the challenge have landed in a row. */
  done = 0;
  /** Ticks left of celebrating a finished one. */
  cheer = 0;
  /** Challenges finished since the page was opened, as 'fighter level'. */
  cleared = new Set<string>();
  last: Reach | null = null;
  /** The biggest number of hits and damage of the latest combo. */
  combo = { hits: 0, dmg: 0 };
  /** The attack behind the next hit. A shot can land after its move is over. */
  private mv: MoveId | null = null;
  private amp = false;
  private hits = 0;
  private blocking = false;
  /** Counting up to when each can act again. */
  private watch: { t: number; you: number | null; them: number | null } | null = null;

  /** Start the challenge and the numbers over. */
  clear() {
    this.done = this.cheer = this.hits = 0;
    this.combo = { hits: 0, dmg: 0 };
    this.last = this.watch = this.mv = null;
    this.blocking = false;
  }

  /** Put both fighters back where a round starts, with everything full, and no round announcement. */
  reset(s: Sim) {
    s.sudden = false;
    s.startRound();
    s.phase = 'fight';
    s.f[0].meter = 100;
    s.f[1].meter = 0;
    s.ev.length = 0;
    this.clear();
  }

  /** What the dummy, player 2, does on this step. `ai` plays it when it is to fight back. */
  input(s: Sim, ai: AI): Input {
    if (this.dummy === 'fight back') return ai.think(s);
    const [o, me] = s.f,
      i = noInput();
    if (this.dummy === 'crouch') i.d = true;
    else if (this.dummy === 'jump') i.u = true;
    else if (this.dummy === 'block' && me.st !== 'down' && this.threatened(s)) {
      i[o.x >= me.x ? 'l' : 'r'] = true;
      // crouching stops everything that comes along the floor. From above has to be blocked standing
      i.d = !(o.st === 'attack' && (airborne(o.mv) || moveOf(o.ch, o.mv!, o.amp).lvl === 'over'));
      // a fresh press of back just before a hit is a parry, and the dummy only blocks
      me.guardT = PARRY.lock;
    }
    return i;
  }
  private threatened(s: Sim) {
    const [o] = s.f;
    return (
      o.st === 'attack' ||
      o.st === 'hurl' ||
      o.st === 'smash' ||
      s.proj.some((p) => p.owner === 0) ||
      s.arena.objects.some((x) => x.hot === 0)
    );
  }

  /** After each step: top everyone up, and follow what you did. */
  after(s: Sim) {
    if (s.phase !== 'fight') return;
    const [you, them] = s.f;
    this.follow(s, you, them);
    for (const f of s.f) {
      // nobody dies in practice. Health comes back as soon as the combo is over
      const hurting = f.reel || s.f[f.id ? 0 : 1].lock > 0;
      if (hurting) f.hp = Math.max(f.hp, FLOOR);
      else f.hp = f.lag = HP;
    }
    you.meter = 100;
    s.clock = ROUND_TIME;
  }

  private follow(s: Sim, you: Fighter, them: Fighter) {
    if (you.st === 'attack' && you.mv) {
      this.mv = you.mv;
      this.amp = you.amp;
    } else if (you.st === 'throw' && isSpecial(you.toss)) {
      // still the same move
    } else if (['grab', 'throw', 'lift', 'carry', 'hurl', 'smash'].includes(you.st)) this.mv = null;
    const hit = them.reel && you.combo > this.hits,
      blocked = them.st === 'block' && !this.blocking;
    this.blocking = them.st === 'block';
    this.hits = them.reel ? you.combo : 0;
    if (hit) this.combo = { hits: you.combo, dmg: you.comboDmg };
    if ((hit || blocked) && this.mv) {
      this.last = { mv: this.mv, amp: this.amp, adv: null };
      this.watch = { t: 0, you: null, them: null };
    } else if (this.watch && !s.hitstop && !s.freeze) this.time(you, them);

    if (this.cheer) {
      if (!--this.cheer) this.done = 0;
      return;
    }
    if (this.challenge === 'off') return;
    const want = blows(you, this.challenge);
    // any hit that isn't the next one ends the run, unless it is a fresh start
    if (hit) this.done = this.mv === want[this.done] ? this.done + 1 : this.mv === want[0] ? 1 : 0;
    else if (!them.reel) this.done = 0;
    if (this.done === want.length) {
      this.cleared.add(`${you.ch} ${this.challenge}`);
      this.cheer = CHEER;
    }
  }

  private time(you: Fighter, them: Fighter) {
    const w = this.watch!;
    w.t++;
    if (them.st === 'down') this.last!.adv = 'down';
    else {
      if (w.you === null && FREE.includes(you.st)) w.you = w.t;
      if (w.them === null && FREE.includes(them.st)) w.them = w.t;
      if (w.you === null || w.them === null) return;
      this.last!.adv = w.them - w.you;
    }
    this.watch = null;
  }
}

/** Where fighter i's swing is dangerous on this frame, as [left, top, width, height]: the box Sim.reach
 *  tests. It stays up after it has hit, so that the hit pause shows it. */
export function strikeBox(s: Sim, i: 0 | 1): Box | null {
  const f = s.f[i],
    m = s.move(f);
  if (!m || m.proj || m.parry || m.rest || f.st !== 'attack' || f.lock) return null;
  if (f.t < m.s || f.t >= m.s + m.a) return null;
  const [x, y, w, h] = (s.f[i ? 0 : 1].reel && m.caught) || m.box;
  return [f.face === 1 ? f.x + x : f.x - x - w, f.y + y, w, h];
}
/** The same for every shot in the air. */
export function shotBoxes(s: Sim): Box[] {
  return s.proj.map((p) => {
    const [x, y, w, h] = moveOf(p.ch, p.mv, p.amp).proj!.box;
    return [p.dir > 0 ? p.x + x : p.x - x - w, p.y + y, w, h];
  });
}
