// Silly prizes for how a match was played, tied to the winner and the loser on the results screen. They are about
// what players did, never about who the fighters are.
import type { AnticId } from './antics.ts';
import { isSpecial, type MoveId } from './moves.ts';
import type { Ev, Sim } from './sim.ts';

export interface Award {
  /** Whose it is. Null if a duck won it. */
  who: 0 | 1 | null;
  title: string;
  why: string;
}

/** What one player got up to in a match. */
export interface Deeds {
  /** Health lost, over all rounds. */
  lost: number;
  hits: number;
  misses: number;
  /** The most hits taken without a break. */
  beaten: number;
  /** Times thrown into a wall, ticks on the floor, jumps, blocks, throws, things picked up, sweeps landed. */
  walls: number;
  floor: number;
  jumps: number;
  blocks: number;
  throws: number;
  lifts: number;
  sweeps: number;
  breakers: number;
  parries: number;
  /** How far they walked away from the other one. */
  retreat: number;
}
const nothing = (): Deeds => ({
  lost: 0,
  hits: 0,
  misses: 0,
  beaten: 0,
  walls: 0,
  floor: 0,
  jumps: 0,
  blocks: 0,
  throws: 0,
  lifts: 0,
  sweeps: 0,
  breakers: 0,
  parries: 0,
  retreat: 0,
});

interface Prize {
  title: string;
  what: keyof Deeds;
  /** It takes this much to win it. Whoever is furthest past it gets the best spot. */
  from: number;
  why(n: number): string;
}
const secs = (ticks: number) => Math.round(ticks / 60);
export const PRIZES: Prize[] = [
  {
    title: 'PUNCHING BAG OF THE YEAR',
    what: 'beaten',
    from: 6,
    why: (n) => `${n} hits in a row, all with the face`,
  },
  { title: 'WALL INSPECTOR', what: 'walls', from: 2, why: (n) => `Checked ${n} times. Still solid` },
  {
    title: 'FLOOR ENTHUSIAST',
    what: 'floor',
    from: 420,
    why: (n) => `${secs(n)} seconds lying down on the job`,
  },
  { title: 'SWORN ENEMY OF AIR', what: 'misses', from: 14, why: (n) => `${n} attacks on nobody at all` },
  { title: 'HUMAN POGO STICK', what: 'jumps', from: 14, why: (n) => `${n} jumps. The floor was lava` },
  {
    title: 'GOLD IN RUNNING AWAY',
    what: 'retreat',
    from: 2600,
    why: (n) => `${Math.round(n / 170)} metres, all in reverse`,
  },
  { title: 'FREE HUGS', what: 'throws', from: 3, why: (n) => `${n} given. None of them were asked for` },
  { title: 'FURNITURE REMOVALS', what: 'lifts', from: 3, why: (n) => `${n} heavy items moved. No refunds` },
  { title: 'ANKLE COLLECTOR', what: 'sweeps', from: 4, why: (n) => `${n} pairs, slightly used` },
  { title: 'BRICK WALL IMPRESSION', what: 'blocks', from: 14, why: (n) => `${n} blocks, and not one brick` },
  {
    title: 'DO NOT DISTURB',
    what: 'breakers',
    from: 2,
    why: (n) => `Burst out of ${n} perfectly good combos`,
  },
  { title: 'NOPE', what: 'parries', from: 3, why: (n) => `Said it ${n} times, with feeling` },
];
/** Who turned up uninvited, and what for. */
export const GUESTS: Record<AnticId, Omit<Award, 'who'>> = {
  crow: { title: 'BEST CATERING: THE CROW', why: 'One eyeball, to go' },
  arm: { title: 'BEST SPORT: SOME ARM', why: 'Fought on without the rest of it' },
  heart: { title: 'SPRINT CHAMPION: A HEART', why: 'Finally followed itself. Into a wall' },
  teeth: { title: 'EATING CONTEST: TEETH', why: 'Won it. Did not survive it' },
  janitor: { title: 'EMPLOYEE OF THE MONTH', why: 'The janitor. He has quit' },
  rats: { title: 'BEST COUPLE: TWO RATS', why: 'Shared a dinner. It was yours' },
  audience: { title: 'BEST AUDIENCE: SIX EYES', why: 'They saw what you did' },
  duck: { title: 'BEST DUCK', why: 'It was a small field' },
};

/** Watches a match and hands out the prizes. */
export class Awards {
  readonly deeds: [Deeds, Deeds] = [nothing(), nothing()];
  /** What each did a tick ago, to notice when something new begins. */
  private was: { st: string; mv: MoveId | null; t: number; x: number; landed: boolean }[] = [];

  on(e: Ev, sim: Sim) {
    // a finisher is not anybody's fault
    if (sim.phase === 'finisher' && !sim.fatal) return;
    const [a, b] = this.deeds;
    switch (e.e) {
      case 'hit': {
        const [v, by] = e.vic ? [b, a] : [a, b],
          f = sim.f[e.vic ? 0 : 1];
        v.lost += e.dmg;
        by.hits++;
        v.beaten = Math.max(v.beaten, f.combo);
        if (f.mv === 'clk') by.sweeps++;
        break;
      }
      case 'splat':
        this.deeds[e.vic].walls++;
        break;
      case 'block':
        if (e.vic !== undefined) this.deeds[e.vic].blocks++;
        break;
      case 'lift':
        this.deeds[e.who].lifts++;
        break;
      case 'breaker':
        this.deeds[e.who].breakers++;
        break;
      case 'deflect':
        this.deeds[e.who].parries++;
        break;
      case 'round':
        this.was = [];
    }
  }

  /** Once for every tick that the fighters move. */
  tick(sim: Sim) {
    if (sim.phase !== 'fight') return;
    for (const f of sim.f) {
      const d = this.deeds[f.id],
        w = this.was[f.id],
        foe = sim.f[f.id ? 0 : 1],
        begun = w && (f.st !== w.st || f.t < w.t);
      if (f.st === 'down') d.floor++;
      if (begun && f.st === 'jump') d.jumps++;
      if (begun && f.st === 'throw' && !isSpecial(f.toss)) d.throws++;
      // a swing is over, and nothing came of it. Specials may still be on their way
      if (
        begun &&
        w.st === 'attack' &&
        f.st !== 'hurt' &&
        f.st !== 'launched' &&
        !w.landed &&
        w.mv &&
        !isSpecial(w.mv) &&
        w.mv !== 'super'
      )
        d.misses++;
      if (w && f.st === 'walk') {
        const away = (f.x - w.x) * Math.sign(f.x - foe.x);
        if (away > 0) d.retreat += away;
      }
      this.was[f.id] = { st: f.st, mv: f.mv, t: f.t, x: f.x, landed: f.landed };
    }
  }

  /** The three to show, best last. One is always for blood, and one for a guest if there was any. */
  give(sim: Sim, guests: readonly AnticId[] = []): Award[] {
    const [a, b] = this.deeds,
      bloody = a.lost > b.lost ? 0 : 1,
      litres = Math.max(1, Math.round(this.deeds[bloody].lost / 20)),
      blood: Award = {
        who: bloody,
        title: 'MOST BLOOD LOST',
        why: `${litres} ${litres === 1 ? 'litre' : 'litres'}. ${litres > 5 ? 'A body holds five' : 'Mostly on the floor'}`,
      },
      w = sim.f[sim.winner],
      loser = sim.winner ? 0 : 1,
      won: (Award & { k: number })[] = PRIZES.flatMap(({ title, what, from, why }) => {
        const who = this.deeds[0][what] >= this.deeds[1][what] ? 0 : 1,
          n = this.deeds[who][what];
        return n >= from && a[what] !== b[what] ? [{ who, title, why: why(Math.round(n)), k: n / from }] : [];
      });
    if (w.hp > 0 && w.hp <= 12)
      won.push({
        who: w.id,
        title: 'TOTALLY HAD IT UNDER CONTROL',
        why: `${Math.ceil(w.hp)}% health left`,
        k: 1.6,
      });
    if (this.deeds[loser].hits <= 4)
      won.push({
        who: loser,
        title: 'PACIFIST OF THE YEAR',
        why: `Landed ${this.deeds[loser].hits}. Hurt no one's feelings`,
        k: 1.8,
      });
    won.sort((p, q) => q.k - p.k);
    const guest = guests.length ? [{ who: null, ...GUESTS[guests[guests.length - 1]] }] : [],
      room = 2 - guest.length,
      picks = won.slice(0, room);
    // both players should get something to be ashamed of
    if (picks.length && [...picks, blood].every((p) => p.who === bloody)) {
      const other = won.find((p) => p.who !== bloody);
      if (other) picks[picks.length - 1] = other;
    }
    return [blood, ...picks.map(({ who, title, why }) => ({ who, title, why })), ...guest];
  }
}
