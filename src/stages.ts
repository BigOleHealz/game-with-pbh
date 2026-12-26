// What each arena is, as plain data: no DOM, no rendering. Its art is in backdrops.ts, its rules in arena.ts.
import { grab } from './finishers/carnival.ts';
import { feast } from './finishers/lake.ts';
import { operate } from './finishers/theatre.ts';
import type { Finisher, Kind } from './moves.ts';
import type { TrackId } from './music.ts';
import { pair } from './things.ts';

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
  /** Ticks that the floor burns where it breaks. */
  fire?: number;
}
export interface Lift {
  /** Damage when thrown, and when slammed down at close range. */
  dmg: number;
  slam: number;
  /** Speed it is thrown at, and how far it knocks whoever it hits. */
  speed: number;
  kb: number;
  /** How fast it goes up as it is thrown. 7 unless given. */
  rise?: number;
  /** Its size in the hands and in the air, if it is held another way than it stands. */
  air?: { half: number; height: number };
  /** It doesn't squash whoever it kills, or knock down scenery. */
  light?: boolean;
  /** Leaves whoever it hits standing there, helpless, for this many ticks. */
  stun?: number;
  /** Stays on whoever it hits. They can pull it off with the buttons that lift, and throw it back. */
  stick?: Stick;
  /** Goes on this many times after the floor, and off fighters and walls, and can still hit. */
  bounces?: number;
  /** Its bounces go after the other fighter. */
  hunts?: boolean;
}
export interface Stick {
  on: 'head' | 'chest';
  /** Ticks until it comes off by itself. */
  for: number;
  /** Damage each time, and the ticks between. It never takes the last of someone's health. */
  dmg: number;
  every: number;
  /** How fast they walk and dash with it, 0 to 1. */
  pace: number;
}

/** A patch of floor that warns, hurts whoever stands in it, then rests, over and over. */
export interface HazardSpec {
  /** Names its drawing in the backdrop's `hazards`. */
  kind: string;
  /** Leave out if it strikes midway between the fighters, wherever they are when it starts to warn. */
  x?: number;
  /** It moves from `x` to here while it strikes. Send two past each other to be fair to both players. */
  to?: number;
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

export type BackdropId = 'lake' | 'abattoir' | 'carnival' | 'theatre';

export interface StageDef {
  name: string;
  backdrop: BackdropId;
  /** Half the width of the arena. Its middle is x = 0. */
  half: number;
  /** Colours of what feet and falling bodies kick up. */
  splash: string[];
  /** What flies off the walls when someone hits them. */
  wall: 'stone' | 'steel' | 'wood';
  /** Its track in music.ts. */
  music: TrackId;
  objects: ObjectSpec[];
  hazards: HazardSpec[];
  /** A way to feed the loser to the scenery: light + kick up close, during END THEM. It has to work for every
   *  winner, so its beats use the poses that all fighters share. Its machinery is in the backdrop, and its
   *  sounds and gore can be a Cut in cinema.ts. */
  finisher?: Finisher;
}

export const STAGES = {
  lake: {
    name: 'THE BLOOD LAKE',
    backdrop: 'lake',
    half: 1000,
    splash: ['#ff9fc4', '#d42a5c', '#8a0f3c'],
    wall: 'stone',
    music: 'lake',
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
      ...pair('pole', 585),
      ...pair('bell', 745),
      ...pair('lantern', 920),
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
    // to the mouth in the floor, with the eye looking on
    finisher: feast,
  },
  abattoir: {
    name: 'HOG HEAVEN',
    backdrop: 'abattoir',
    // a tighter place than the lake, so the walls are never far away
    half: 860,
    splash: ['#7df9ff', '#ff4fc3', '#b0103a'],
    wall: 'steel',
    music: 'abattoir',
    objects: [
      // light and quick
      ...[-400, 400].map((x) => ({
        kind: 'hog',
        x,
        half: 72,
        height: 88,
        hp: 2,
        back: 780,
        lift: { dmg: 17, slam: 22, speed: 25, kb: 19 },
      })),
      // slow, and it hurts
      ...[-665, 665].map((x) => ({
        kind: 'barrel',
        x,
        half: 50,
        height: 122,
        hp: 1,
        back: 1000,
        lift: { dmg: 26, slam: 30, speed: 16, kb: 15 },
      })),
      ...pair('head', 535),
      ...pair('fish', 775),
    ],
    hazards: [
      // a saw from each end, to be jumped. They pass each other in the middle
      ...[-790, 790].map((x) => ({
        kind: 'saw',
        x,
        to: -x,
        half: 40,
        height: 60,
        first: 620,
        warn: 84,
        on: 122,
        rest: 794,
        dmg: 11,
        gore: 7,
        hit: 'slash' as const,
        up: 17,
        kb: 6,
      })),
      {
        kind: 'cleaver',
        half: 98,
        height: 900,
        first: 1120,
        warn: 88,
        on: 16,
        rest: 896,
        dmg: 14,
        gore: 9,
        hit: 'slash',
        up: 15,
        kb: 9,
      },
    ],
    // up over the head, onto the hook, and under the cleaver
    finisher: {
      name: 'PRIME CUTS',
      zoom: 0.84,
      beats: [
        { do: 'close', to: 20, gap: 95 },
        { do: 'act', at: 14, st: 'lift' },
        { do: 'hit', at: 22, y: -190, gore: 3, kind: 'blunt' },
        { do: 'lift', from: 22, to: 62, over: 26, height: 305, turn: -90 },
        { do: 'act', at: 54, st: 'hurl' },
        { do: 'fly', from: 63, to: 74, x: 190, height: 130, turn: 0, room: 205 },
        { do: 'hit', at: 75, y: -340, gore: 8, kind: 'slash' },
        { do: 'act', at: 92, st: 'win' },
        { do: 'fly', from: 76, to: 130, x: 225, height: 175, turn: 0, room: 205 },
        // the winner stands back, to leave room for what comes down
        { do: 'close', from: 108, to: 160, gap: 225 },
        { do: 'strain', from: 84, to: 158, every: 7, y: -370 },
        // one good slap for the label
        { do: 'act', at: 288, st: 'hurl' },
        { do: 'act', at: 314, st: 'win' },
      ],
      kill: { at: 166, style: 'cubes', stop: 18 },
      end: 345,
      shots: [
        { at: 0, zoom: 1.1, orbit: -0.2, on: 0.5, h: 220, to: { zoom: 1.25, orbit: 0.1 } },
        // up to the hook on its way down
        {
          at: 24,
          zoom: 1.05,
          orbit: 0.35,
          on: 0.4,
          h: 300,
          rise: -230,
          cut: true,
          to: { orbit: 0.1, h: 340 },
        },
        {
          at: 72,
          zoom: 1.7,
          orbit: -0.4,
          on: 1,
          look: 'belly',
          cut: true,
          ease: 0.3,
          to: { zoom: 1.95, orbit: -0.2 },
        },
        // and to what comes after it
        {
          at: 108,
          zoom: 1.1,
          orbit: -0.3,
          on: 0.8,
          h: 430,
          rise: -330,
          cut: true,
          to: { h: 480, orbit: -0.15 },
        },
        {
          at: 138,
          zoom: 2.2,
          orbit: 0.3,
          on: 1,
          look: 'head',
          cut: true,
          ease: 0.3,
          to: { zoom: 2.6, roll: 0.08 },
        },
        { at: 160, zoom: 0.92, orbit: -0.3, on: 0.7, h: 270, cut: true, ease: 0.35 },
        // the order is packed, which ../finishers/abattoir.ts sees to
        {
          at: 236,
          zoom: 1.5,
          orbit: -0.25,
          on: 1,
          h: 110,
          rise: 170,
          cut: true,
          to: { zoom: 1.8, orbit: -0.05 },
        },
        {
          at: 312,
          zoom: 1.55,
          orbit: 0.22,
          on: 0.75,
          h: 130,
          rise: 60,
          cut: true,
          to: { orbit: 0.08, zoom: 1.4 },
        },
      ],
    },
  },
  carnival: {
    name: 'GUTS & GIGGLES',
    backdrop: 'carnival',
    half: 920,
    splash: ['#ffd98a', '#ff7aa0', '#a01028'],
    wall: 'wood',
    music: 'carnival',
    objects: [
      ...[-430, 430].map((x) => ({
        kind: 'horse',
        x,
        half: 76,
        height: 120,
        hp: 2,
        back: 700,
        lift: { dmg: 22, slam: 26, speed: 21, kb: 18 },
      })),
      ...[-690, 690].map((x) => ({
        kind: 'popcorn',
        x,
        half: 52,
        height: 124,
        hp: 1,
        back: 950,
        lift: { dmg: 25, slam: 29, speed: 17, kb: 16 },
      })),
      // the prize that everybody wins and nobody wants
      ...pair('fish', 560),
    ],
    hazards: [
      // a clown on a spring under each of two trapdoors
      ...[-240, 240].map((x) => ({
        kind: 'jack',
        x,
        half: 78,
        height: 230,
        first: 620,
        warn: 92,
        on: 20,
        rest: 888,
        dmg: 11,
        gore: 5,
        hit: 'blunt' as const,
        up: 21,
        kb: 5,
      })),
      {
        kind: 'mallet',
        half: 100,
        height: 300,
        first: 1120,
        warn: 90,
        on: 16,
        rest: 894,
        dmg: 14,
        gore: 7,
        hit: 'blunt',
        up: 14,
        kb: 9,
      },
    ],
    // out of the claw machine
    finisher: grab,
  },
  theatre: {
    name: 'MALPRACTICE',
    backdrop: 'theatre',
    half: 940,
    splash: ['#c8fff0', '#ff8a9a', '#a01028'],
    wall: 'steel',
    music: 'theatre',
    objects: [
      // gas under pressure, which burns
      ...[-430, 430].map((x) => ({
        kind: 'tank',
        x,
        half: 48,
        height: 150,
        hp: 2,
        back: 800,
        fire: 120,
        lift: { dmg: 19, slam: 23, speed: 21, kb: 18 },
      })),
      // somebody who has been kept
      ...[-700, 700].map((x) => ({
        kind: 'jar',
        x,
        half: 50,
        height: 132,
        hp: 1,
        back: 950,
        lift: { dmg: 25, slam: 29, speed: 17, kb: 16 },
      })),
      ...pair('scalpel', 565),
    ],
    hazards: [
      // a current from one paddle to the other. It is low, so it can be jumped
      {
        kind: 'paddles',
        x: 0,
        half: 240,
        height: 44,
        first: 620,
        warn: 100,
        on: 18,
        rest: 882,
        dmg: 11,
        gore: 3,
        hit: 'blunt',
        up: 18,
        kb: 4,
      },
      {
        kind: 'syringe',
        half: 92,
        height: 900,
        first: 1120,
        warn: 90,
        on: 18,
        rest: 892,
        dmg: 14,
        gore: 7,
        hit: 'slash',
        up: 14,
        kb: 9,
      },
    ],
    // the loser goes under the knife
    finisher: operate,
  },
} satisfies Record<string, StageDef>;
export type StageId = keyof typeof STAGES;
