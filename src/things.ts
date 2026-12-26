// Things to throw that any arena can have, as plain data. Their looks are in world/things.ts, and what they sound
// like and spill is in mess.ts. To use one, add `...pair('bell', 700)` to a stage's objects.
import type { ObjectSpec } from './stages.ts';

type Thing = Omit<ObjectSpec, 'kind' | 'x'>;

export const THINGS = {
  /** Goes over the head, and rings. Little damage, but they stand there for whatever comes next. */
  bell: {
    half: 52,
    height: 112,
    hp: 2,
    back: 1100,
    lift: {
      dmg: 8,
      slam: 10,
      speed: 16,
      kb: 3,
      stun: 62,
      stick: { on: 'head', for: 62, dmg: 0, every: 1, pace: 1 },
    },
  },
  /** Flies far and flat, and stays in. */
  pole: {
    half: 17,
    height: 250,
    hp: 2,
    back: 1000,
    lift: {
      dmg: 12,
      slam: 14,
      speed: 27,
      kb: 11,
      rise: 1,
      air: { half: 105, height: 24 },
      light: true,
      stick: { on: 'chest', for: 300, dmg: 0.9, every: 30, pace: 0.65 },
    },
  },
  /** Long and light, and goes in deep. */
  scalpel: {
    half: 17,
    height: 250,
    hp: 2,
    back: 1000,
    lift: {
      dmg: 13,
      slam: 15,
      speed: 29,
      kb: 9,
      rise: 1,
      air: { half: 105, height: 24 },
      light: true,
      stick: { on: 'chest', for: 210, dmg: 1.1, every: 30, pace: 0.75 },
    },
  },
  /** Sets fire to the floor, for both. */
  lantern: {
    half: 38,
    height: 150,
    hp: 1,
    back: 1000,
    fire: 210,
    lift: { dmg: 15, slam: 17, speed: 17, kb: 12 },
  },
  /** Off the victim, the walls and the floor, and back again. */
  head: {
    half: 44,
    height: 84,
    hp: 3,
    back: 1000,
    lift: { dmg: 9, slam: 11, speed: 21, kb: 7, light: true, bounces: 5 },
  },
  /** Bites, hangs on, and comes after whoever it missed. */
  fish: {
    half: 56,
    height: 50,
    hp: 2,
    back: 1100,
    lift: {
      dmg: 5,
      slam: 6,
      speed: 20,
      kb: 6,
      light: true,
      bounces: 5,
      hunts: true,
      stick: { on: 'head', for: 150, dmg: 2, every: 24, pace: 0.85 },
    },
  },
} satisfies Record<string, Thing>;
export type ThingId = keyof typeof THINGS;

/** One on each side, as far from one player as from the other. */
export const pair = (kind: ThingId, x: number): ObjectSpec[] =>
  [-x, x].map((at) => ({ kind, x: at, ...THINGS[kind] }));

/** The floor on fire: how far it reaches each way, and the damage, with the ticks between. */
export const FIRE = { half: 78, dmg: 1.5, every: 18 };
