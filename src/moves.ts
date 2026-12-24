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
  lvl?: 'low' | 'over';
  /** Forward speed while active. */
  adv?: number;
  /** Fires a projectile that carries this move's damage, instead of hitting with box. */
  proj?: Shot;
}
export type MoveId =
  'lp' | 'hp' | 'lk' | 'cl' | 'chp' | 'clk' | 'alp' | 'ahp' | 'alk' | 'sp' | 'fsp' | 'super';

/** Moves in order. 'jump' is holding up after a launcher hits. */
export type Combo = (MoveId | 'jump')[];
export type ComboLevel = 'easy' | 'medium' | 'hard';

export interface Shot {
  /** Height it flies at. 0 is the ground. */
  y: number;
  speed: number;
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
  | { do: 'strain'; from: number; to: number; every: number; y: number }; // blood squeezed out at height y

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
  /** Known to work on everyone. The CPU uses them, and a test plays them. */
  combos: Record<ComboLevel, Combo>;
  /** Light + kick up close, and the same while holding back. */
  throws: Record<'fwd' | 'back', Throw>;
  ultra: Ultra;
  finisher: Finisher;
}
