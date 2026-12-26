import { ace } from './fighters/ace.ts';
import { dusty } from './fighters/dusty.ts';
import { folly } from './fighters/folly.ts';
import { gozan } from './fighters/gozan.ts';
import { nibbles } from './fighters/nibbles.ts';
import { snooze } from './fighters/snooze.ts';
import { stache } from './fighters/stache.ts';
import { swine } from './fighters/swine.ts';
import { vesna } from './fighters/vesna.ts';
import type { Power } from './impact.ts';
import type { Angle } from './ultimates/show.ts';

/** The roster, in fighter select order. docs/adding-a-fighter.md explains how to add to it. */
const roster = { vesna, gozan, dusty, ace, stache, snooze, nibbles, folly };
/** Waits at the top of the ladder, and can't be picked. */
const bosses = { swine };
export type CharId = keyof typeof roster | keyof typeof bosses;
export const CHARS: Record<CharId, CharDef> = { ...roster, ...bosses };
export const BOSS: CharId = 'swine';
/** Who can be picked. src/boot.ts takes out anyone whose 3D model is missing. */
export const ROSTER = Object.keys(roster) as CharId[];

export type Kind = 'slash' | 'blunt';
/** Offsets from a fighter's feet or a projectile: [forward, top (negative is up), width, height]. */
export type Box = [number, number, number, number];

/** Frame data at 60fps. */
export interface Move {
  /** What the move list calls it. Air attacks and the ultimate go without. */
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
  /** A bigger box, for reaching someone who is already reeling from a hit. */
  caught?: Box;
  /** Fires a projectile that carries this move's damage, instead of hitting with box. */
  proj?: Shot;
  /** Drags whoever it hits up close instead of pushing them away. */
  pull?: boolean;
  /** Vanishes, and comes back this far behind the opponent (or in front, below 0) just before it strikes. */
  blink?: number;
  /** Nothing can touch the fighter between these frames. */
  ghost?: [from: number, to: number];
  /** Drops to this share of full height until the move is over, so that high attacks miss. */
  duck?: number;
  /** Leaves the ground by this much. Only for show. */
  hop?: number;
  /** Throws themselves this far ahead as well, and back again. Only for show. */
  leap?: number;
  /** Goes head over heels all the way. Only for show. */
  roll?: boolean;
  /** Takes hits without flinching while the 'plates' trait has a plate left. */
  armor?: boolean;
  /** Does nothing by itself. Struck while active, it answers with this move's hit. */
  parry?: boolean;
  /** Hits nobody, and gives this back if it isn't interrupted. */
  rest?: { meter: number; hp?: number };
  /** Catching someone on their feet goes straight on to this, and there is no way out of it. Knockback and the like are
   *  for whoever is hit in the air. */
  hold?: Clutch;
  /** Knocks shots back at whoever threw them, for as long as it can hit. */
  bats?: boolean;
  /** Is really this far off the floor until the move is over: whatever stays low goes underneath. */
  over?: number;
  /** Shots go right through them until the move is over. */
  through?: boolean;
  /** Stops at whoever it hits, with only the recovery left. */
  stops?: boolean;
  /** Jumps out of the picture, and comes down on wherever the opponent is by then. */
  drop?: boolean;
}
/** Special with nothing held, forward, down and back. */
export const SPECIALS = ['sp', 'fsp', 'dsp', 'bsp'] as const;
export type SpecialId = (typeof SPECIALS)[number];
export type MoveId = 'lp' | 'hp' | 'lk' | 'cl' | 'chp' | 'clk' | 'alp' | 'ahp' | 'alk' | SpecialId | 'super';
/** Every other move but the ultimate: punches and kicks standing, crouching and in the air. */
export type Basic = Exclude<MoveId, SpecialId | 'super'>;
export const isSpecial = (mv: string | null): mv is SpecialId => SPECIALS.includes(mv as SpecialId);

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
   * - hunger: what they have eaten. When full, it goes down, and gives back `worth` health.
   * - swaps: setting a second trap changes places with the first instead, and uses one. They grow back.
   */
  kind: 'wounds' | 'plates' | 'ammo' | 'count' | 'temper' | 'drowsy' | 'hunger' | 'swaps';
  name: string;
  /** One line for the move list. */
  tip: string;
  max: number;
  /** Marks that each move adds when it hits. */
  from?: Partial<Record<MoveId, number>>;
  /** Ticks to gain a mark (plates, ammo, swaps) or lose one (drowsy), or the damage that adds one (temper). */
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
  /** The thrower goes ahead at this speed on the way here, and everything moves at an even pace. */
  run?: number;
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
/** What some specials do to whoever they catch. It works like a throw. */
export type Clutch = Omit<Throw, 'name'>;

/** Where someone is on one frame of a scene. In between, they glide from one to the next. */
export interface Spot {
  at: number;
  /** From where the victim was caught, along the way the attacker faced then. */
  x: number;
  /** Height of their lowest point. Up is negative. */
  y?: number;
  /** The victim only: degrees they are turned. Negative tips them over backwards, 180 is upside down. */
  rot?: number;
  /** Speeds up on the way here, for slams. */
  slam?: boolean;
  /** Appears here at once, instead of gliding. */
  blink?: boolean;
  /** The attacker only: stands with their back to the victim. */
  away?: boolean;
  /** The attacker only: has got behind the victim, who does not turn round. */
  behind?: boolean;
}
export interface Strike extends Blow {
  power?: Power;
  /** Frames both freeze for, if not what `power` asks for. */
  stop?: number;
}
/** Something the attacker does to a victim who can't get away. Frames count from its start. */
export interface Scene {
  own: Spot[];
  foe: Spot[];
  hits: Strike[];
}

/** What happens once the super move connects. How it looks is the Show next to it, in src/ultimates. */
export interface Ultra extends Scene {
  name: string;
  /** How much floor it needs behind and ahead of the victim. Next to a wall, the scene moves over. */
  room: [behind: number, ahead: number];
  /** The last blow, which lets go. vx is away from the attacker. */
  end: Blow & { vx: number; vy: number };
  /** If that blow kills, this follows, and the victim does not stay in one piece. */
  fatal: Ending;
}
/** A scene that nobody survives. */
export interface Ending extends Scene {
  /** The victim dies, and the action stops for `stop` frames. */
  kill: { at: number; style: KillStyle; stop: number };
  end: number;
}
/** A finisher told as a scene. How it looks is next to it, in src/finishers. */
export interface Fatality extends Ending {
  name: string;
  /** As for an Ultra. */
  room: [behind: number, ahead: number];
  /** The winner stays as they are at the end, instead of celebrating. */
  stay?: boolean;
}
/** The finishers each fighter has besides their first. */
export type Encore = 'second' | 'secret';

/** One thing that happens during a finisher. Frames count from its start, and `to` is included. */
export type Beat =
  | { do: 'close'; from?: number; to: number; gap: number; room?: number } // slide in, or back, to stand `gap` away, and `room` from the walls
  | { do: 'blink'; at: number; past: number; back?: boolean } // teleport `past` beyond the victim, and maybe turn round
  | { do: 'hit'; at: number; y: number; gore: number; kind: Kind }
  | { do: 'cut'; from: number; to: number; every: number } // slashes all over the victim
  | { do: 'lift'; from: number; to: number; over: number; height: number; turn: number } // hoist overhead
  | { do: 'strain'; from: number; to: number; every: number; y: number } // blood squeezed out at height y
  | { do: 'act'; at: number; st: 'lift' | 'hurl' | 'win' } // strike a pose that every fighter has
  // the victim goes to x in front of the killer, and stays this far from the walls
  | { do: 'fly'; from: number; to: number; x: number; height: number; turn: number; room?: number };

export interface Finisher {
  name: string;
  /** How close the camera gets. */
  zoom: number;
  /** Room it needs behind and in front of the killer, as for an Ultra. Without it, it happens right where they stand. */
  room?: [behind: number, ahead: number];
  beats: Beat[];
  /** The victim comes apart, and the action stops for `stop` frames. */
  kill: { at: number; style: DiceStyle; stop: number };
  end: number;
  /** Camera work, for an arena's finisher. Without any, it is worked out from the beats. */
  shots?: Angle[];
}
/** How a body comes apart: sliced, pulled in half, blown up, cut into cubes, parted at the waist, with the
 *  head knocked off or burst, into head, body and legs, or split from top to bottom. */
export type DiceStyle = 'petals' | 'tear' | 'burst' | 'cubes' | 'waist' | 'head' | 'pop' | 'thirds' | 'split';
/** Or it is squashed, vanishes because the scene draws what is left of it, or stays where it is. */
export type KillStyle = DiceStyle | 'flat' | 'gone' | 'stays';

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
  /** Heavy or special in END THEM. */
  finisher: Finisher;
  /** Kick, and down + kick. */
  endings: Record<Encore, Fatality>;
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
