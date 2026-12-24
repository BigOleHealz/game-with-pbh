// What each arena is, as plain data: no DOM, no rendering. Its art is in backdrops.ts, its rules in arena.ts.
import type { Kind } from './moves.ts';

/** Something that stands in the arena. Sizes are world units, times are ticks (60 a second). */
export interface ObjectSpec {
  /** Names its drawing in the backdrop's `objects`. */
  kind: string;
  x: number;
  half: number;
  height: number;
  /** How many times a fighter can be thrown into it before it breaks. Leave out if that never breaks it. */
  hp?: number;
  /** Ticks until it returns after breaking. */
  back: number;
  /** Fighters can pick it up and hit each other with it. */
  lift?: Lift;
}
export interface Lift {
  /** Damage when thrown, and when slammed down at close range. */
  dmg: number;
  slam: number;
  /** Speed it is thrown at, and how far it knocks whoever it hits. */
  speed: number;
  kb: number;
}

/** A patch of floor that warns, hurts whoever stands in it, then rests, over and over. */
export interface HazardSpec {
  /** Names its drawing in the backdrop's `hazards`. */
  kind: string;
  /** Leave out if it strikes midway between the fighters, wherever they are when it starts to warn. */
  x?: number;
  half: number;
  height: number;
  /** Ticks into the round before the first warning. */
  first: number;
  warn: number;
  on: number;
  rest: number;
  dmg: number;
  gore: number;
  hit: Kind;
  /** Launch speed, up and away from the middle. */
  up: number;
  kb: number;
}

export interface Music {
  bpm: number;
  /** Bass note of each of the four bars, in Hz. */
  roots: [number, number, number, number];
  /** Melody notes, as multiples of the bass note. */
  scale: number[];
}

export type BackdropId = 'lake';

export interface StageDef {
  name: string;
  backdrop: BackdropId;
  /** Half the width of the arena. Its middle is x = 0. */
  half: number;
  floor: {
    /** How strongly the floor mirrors the fighters, 0 to 1. */
    mirror: number;
    /** Colour of the rings around standing fighters. */
    ripple: string;
    splash: string[];
  };
  /** Tint over the fighters, from head height down to the floor. */
  light: { sky: string; mid: string; floor: string };
  music: Music;
  objects: ObjectSpec[];
  hazards: HazardSpec[];
}

export const STAGES = {
  lake: {
    name: 'THE BLOOD LAKE',
    backdrop: 'lake',
    half: 1000,
    floor: { mirror: 0.34, ripple: '#ff8fb4', splash: ['#ff9fc4', '#d42a5c', '#8a0f3c'] },
    light: { sky: 'rgba(255,190,240,.10)', mid: 'rgba(60,0,60,.06)', floor: 'rgba(120,0,45,.42)' },
    music: {
      bpm: 148,
      roots: [41.2, 41.2, 49, 38.9],
      scale: [1, 1.0595, 1.335, 1.498, 1.587, 2, 2.119],
    },
    // one of each behind each player, the same distance away
    objects: [
      ...[-470, 470].map((x) => ({
        kind: 'boulder',
        x,
        half: 62,
        height: 118,
        hp: 2,
        back: 900,
        lift: { dmg: 24, slam: 28, speed: 19, kb: 17 },
      })),
      ...[-745, 745].map((x) => ({ kind: 'gate', x, half: 130, height: 380, hp: 2, back: 1500 })),
    ],
    // Both are as far from one player as from the other. They take the same time to come round, half of it
    // apart, so they never strike together.
    hazards: [
      {
        kind: 'maw',
        x: 0,
        half: 120,
        height: 210,
        first: 600,
        warn: 80,
        on: 22,
        rest: 898,
        dmg: 14,
        gore: 7,
        hit: 'slash',
        up: 17,
        kb: 5,
      },
      {
        kind: 'glare',
        half: 105,
        height: 260,
        first: 1100,
        warn: 90,
        on: 26,
        rest: 884,
        dmg: 12,
        gore: 5,
        hit: 'blunt',
        up: 15,
        kb: 7,
      },
    ],
  },
} satisfies Record<string, StageDef>;
export type StageId = keyof typeof STAGES;
