import { ace } from './fighters/ace.ts';
import { dusty } from './fighters/dusty.ts';
import { gozan } from './fighters/gozan.ts';
import { snooze } from './fighters/snooze.ts';
import { stache } from './fighters/stache.ts';
import { vesna } from './fighters/vesna.ts';

/** The roster, in fighter select order. docs/adding-a-fighter.md explains how to add to it. */
const roster = { vesna, gozan, dusty, ace, stache, snooze };
export type CharId = keyof typeof roster;
export const CHARS: Record<CharId, CharDef> = roster;
/** Who can be picked. src/boot.ts takes out anyone whose 3D model is missing. */
export const ROSTER = Object.keys(roster) as CharId[];

export type Kind = 'slash' | 'blunt';
/** Offsets from a fighter's feet or a projectile: [forward, top (negative is up), width, height]. */
export type Box = [number, number, number, number];

/** Frame data at 60fps. */
export interface Move {
  /** Specials only: what the move list calls it. */
  name?: string;
  /** Startup, active and recovery frames. */
  s: number;
  a: number;
  r: number;
  dmg: number;
  box: Box;
  /** Knockback, and frames of hitstun. */
  kb: number;
  hs: number;
  gore: number;
  kind: Kind;
  /** Launches at this speed. */
  up?: number;
  /** Knocks down. */
  kd?: boolean;
  /** Drives an airborne opponent into the floor at this speed. They bounce, so the combo can go on. */
  spike?: number;
  /** Air attacks: frames stuck on landing if it hit nothing. */
  land?: number;
  /** 'low' has to be blocked crouching and 'over' standing. 'crush' can't be blocked at all. */
  lvl?: 'low' | 'over' | 'crush';
  /** Forward speed while active. */
  adv?: number;
  /** Fires a projectile that carries this move's damage, instead of hitting with box. */
  proj?: Shot;
  /** Drags whoever it hits up close instead of pushing them away. */
  pull?: boolean;
  /** Vanishes, and comes back this far behind the opponent just before it strikes. */
  blink?: number;
  /** Nothing can touch the fighter between these frames. */
  ghost?: [from: number, to: number];
  /** Drops to this share of full height until the move is over, so that high attacks miss. */
  duck?: number;
  /** Leaves the ground by this much. Only for show. */
  hop?: number;
  /** Takes hits without flinching while the 'plates' trait has a plate left. */
  armor?: boolean;
  /** Does nothing by itself. Struck while active, it answers with this move's hit. */
  parry?: boolean;
  /** Hits nobody, and gives this back if it isn't interrupted. */
  rest?: { meter: number; hp?: number };
}
/** Special with nothing held, forward, down and back. */
export const SPECIALS = ['sp', 'fsp', 'dsp', 'bsp'] as const;
export type SpecialId = (typeof SPECIALS)[number];
export type MoveId = 'lp' | 'hp' | 'lk' | 'cl' | 'chp' | 'clk' | 'alp' | 'ahp' | 'alk' | SpecialId | 'super';
export const isSpecial = (mv: MoveId | null): mv is SpecialId => SPECIALS.includes(mv as SpecialId);

/** The one thing only this fighter has. Each keeps a count, shown as marks under the health bar. */
export interface Trait {
  /**
   * What the marks are:
   * - wounds: cuts on the opponent. The `spend` move opens them all, for `worth` damage each.
   * - plates: armor. Moves with `armor` use one for each hit they take. They grow back.
   * - ammo: how many shots of `sp` are left. They can be thrown without a pause, and grow back.
   * - count: hits so far. The last one does `worth` times the damage and sends the opponent flying.
   * - temper: anger from being hurt. When full, the next special is powered up for free.
   * - drowsy: how tired the opponent is. When full, they fall asleep for `worth` ticks. It wears off.
   */
  kind: 'wounds' | 'plates' | 'ammo' | 'count' | 'temper' | 'drowsy';
  name: string;
  /** One line for the move list. */
  tip: string;
  max: number;
  /** Marks that each move adds when it hits. */
  from?: Partial<Record<MoveId, number>>;
  /** Ticks to gain a mark (plates, ammo) or lose one (drowsy), or the damage that adds one (temper). */
  every?: number;
  spend?: SpecialId;
  worth?: number;
}

/** Moves in order. 'jump' is holding up after a launcher hits. */
export type Combo = (MoveId | 'jump')[];
export type ComboLevel = 'easy' | 'medium' | 'hard';

export interface Shot {
  /** Height it starts at. 0 is the ground. */
  y: number;
  /** 0 is a trap. It waits on the ground, and a new one takes the place of the last. */
  speed: number;
  /** For lobs: how fast it goes up at first (negative is up), and how hard it falls. */
  vy?: number;
  g?: number;
  /** How far in front of the fighter it appears, how long it lasts, and how long before it can hit. */
  at?: number;
  life?: number;
  arm?: number;
  box: Box;
  /** Where hits land, relative to y. */
  hitY?: number;
}

/** Where a held fighter is on one frame of a throw. In between, they glide from one to the next. */
export interface Hold {
  at: number;
  /** In front of the thrower, or behind if negative, and the height of their lowest point (up is negative). */
  x: number;
  y: number;
  /** Degrees they are turned. Negative tips them over backwards, 180 is upside down. */
  rot: number;
  /** How far off the floor the thrower is. */
  up?: number;
  /** Speeds up on the way here, for slams. */
  slam?: boolean;
}
/** One hit during a throw. */
export interface Blow {
  at: number;
  dmg: number;
  /** Height it lands at. */
  y: number;
  gore: number;
  kind: Kind;
}
/** A throw, from the frame the hands close. The first ESCAPE frames (src/sim.ts) are a struggle the
 *  victim can get out of, so nothing should land before then. */
export interface Throw {
  name: string;
  path: Hold[];
  /** Hits while held. They hurt, but can't kill. */
  hits: Blow[];
  /** The last blow, which lets go. vx is away from the thrower. */
  end: Blow & { vx: number; vy: number };
  /** The thrower turns round to face someone they threw behind them. */
  turn?: number;
  /** The thrower can act again. */
  done: number;
}

/** What happens once the super move connects: a string of hits, then a last blow that launches. */
export interface Ultra {
  name: string;
  /** Frames between hits, how many, and the damage of each. */
  every: number;
  hits: number;
  dmg: number;
  /** Frame and damage of the last blow. */
  end: number;
  endDmg: number;
  /** Blink to the victim's other side on every nth hit. */
  swap?: number;
}

/** One thing that happens during a finisher. Frames count from its start, and `to` is included. */
export type Beat =
  | { do: 'close'; to: number; gap: number } // slide in to stand `gap` away
  | { do: 'blink'; at: number; past: number } // teleport `past` beyond the victim
  | { do: 'hit'; at: number; y: number; gore: number; kind: Kind }
  | { do: 'cut'; from: number; to: number; every: number } // slashes all over the victim
  | { do: 'lift'; from: number; to: number; over: number; height: number; turn: number } // hoist overhead
  | { do: 'strain'; from: number; to: number; every: number; y: number } // blood squeezed out at height y
  | { do: 'act'; at: number; st: 'lift' | 'hurl' | 'win' } // strike a pose that every fighter has
  | { do: 'fly'; from: number; to: number; x: number; height: number; turn: number }; // the victim goes to x in front of the killer

export interface Finisher {
  name: string;
  /** How close the camera gets. */
  zoom: number;
  beats: Beat[];
  /** The victim comes apart, and the action stops for `stop` frames. */
  kill: { at: number; style: DiceStyle; stop: number };
  end: number;
}
/** How a body comes apart. 'burst' is also what a match-winning ultimate does. */
export type DiceStyle = 'petals' | 'tear' | 'burst';

/** Everything the fight rules need to know about a fighter. How it looks lives in src/looks. */
export interface CharDef {
  name: string;
  title: string;
  kanji: string;
  speed: number;
  jump: number;
  /** Half the body's width, and its height. */
  half: number;
  height: number;
  dmgTaken: number;
  moves: Record<MoveId, Move>;
  /** What changes when a special is powered up. The startup stays, since it is chosen as the move begins. */
  amped: Record<SpecialId, Partial<Omit<Move, 's' | 'name'>>>;
  trait: Trait;
  /** Known to work on everyone. The CPU uses them, and a test plays them. */
  combos: Record<ComboLevel, Combo>;
  /** Light + kick up close, and the same while holding back. */
  throws: Record<'fwd' | 'back', Throw>;
  ultra: Ultra;
  finisher: Finisher;
}

/** A move as it is right now, powered up or not. */
export function moveOf(ch: CharId, mv: MoveId, amp = false): Move {
  const { moves, amped } = CHARS[ch];
  return amp && isSpecial(mv) ? { ...moves[mv], ...amped[mv] } : moves[mv];
}
/** Where a lob comes down, from the fighter who threw it. */
export function lands({ y, vy = 0, g = 0, speed, at = SHOT_AT }: Shot) {
  return g ? at + (speed * (-vy + Math.sqrt(vy * vy - 2 * g * y))) / g : Infinity;
}
/** How far in front of a fighter their shots appear. */
export const SHOT_AT = 90;
