// THE WURST: he has seen how it is done, and he has his own equipment. Then he has them for lunch.
// SPARE RIBS: he says grace, and it is not him who was hungry. They leave the best bit for him.
// HALO GOODBYE: it comes off, it turns out to have an edge, and it always comes back. Something comes back with it.
import { Quaternion, Vector3 } from 'three';
import type { Encore, Fatality, Finisher } from '../moves.ts';
import type { Pose } from '../poses.ts';
import type { Prop } from '../ultimates/show.ts';
import type { Flown } from '../world/regalia.ts';
import { between, build, LIMP, palm, snaps, type Cue, type Cut, type Poses } from '../ultimates/show.ts';
import type { Layer } from '../audio.ts';
import type { Place } from '../shown.ts';
import { AXLE, MOUTH, RIM } from '../grinder.ts';
import type { Cuts } from './index.ts';
import { erupt, give, guts, ramp, severed, thump, times } from './kit.ts';
import { piglet } from '../piglet.ts';
import type { Placed } from '../world/props.ts';

/** The bump, the halo in his hoof, how fast it goes round by then, and off it goes. */
const BUMP = 24,
  OFF = 48,
  SPUN = 92,
  THROW = 106,
  /** Through the belly, as far away as it gets, and all the way through on its way home. */
  PASS = 111,
  HOME = 160,
  CATCH = 167,
  /** Back where it belongs. Something hangs in his eyes, and goes the way of everything else. */
  WORN = 224,
  SLURP = [246, 252, 258, 264, 270],
  GONE = 276;

/** He calls, they come, and every bite is a bigger one. */
const CALL = 34,
  RUSH = 58,
  BITES = [66, 76, 85, 94, 102, 110, 118, 126],
  PICKED = 134,
  /** Out come the ribs, and with those gone nothing holds the rest up. */
  PLUCK = 192,
  SUCKS = [226, 236, 246, 256],
  CLEAN = 262,
  TOSS = 286,
  FETCH = 300;

/** Up they go, down comes the grinder, and down come they. */
const TOSSED = 14,
  LANDS = 36,
  IN = 62,
  /** Round it goes, once each, faster and faster, until there is nothing left to put in. */
  TURNS = [92, 107, 121, 133, 144, 154, 163],
  UNDER = 170,
  /** He goes round to see what came out. The last of it is stuck. */
  ROUND = 194,
  STUCK = [212, 222, 231],
  POPS = 240,
  /** He has the whole string over his mouth, and down it goes, as far as it can. */
  LUNCH = 268,
  SLURPED = 318,
  SIPS = [274, 284, 294, 303, 311];

export const first: Finisher = {
  name: 'HALO GOODBYE',
  zoom: 0.95,
  beats: [
    { do: 'close', to: 23, gap: 118 },
    { do: 'hit', at: BUMP, y: -200, gore: 3, kind: 'blunt' },
    // he needs some room for this
    { do: 'close', from: 32, to: 70, gap: 345, room: 130 },
    // and at his own wall they are the one who has to go
    { do: 'fly', from: 34, to: 72, x: 345, height: 0, turn: 0, room: 190 },
    { do: 'hit', at: PASS, y: -190, gore: 5, kind: 'slash' },
  ],
  kill: { at: HOME, style: 'split', stop: 16 },
  end: 314,
};

export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'SPARE RIBS',
    room: [460, 260],
    own: [
      { at: 0, x: -215 },
      { at: 30, x: -350 },
      { at: PICKED + 34, x: -350 },
      { at: PLUCK - 6, x: -165 },
      { at: PLUCK + 4, x: -165 },
      { at: PLUCK + 24, x: -215 },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: BITES[0] - 1, x: 0 },
      ...BITES.map((at, i) => ({ at: at + 3, x: i % 2 ? 9 : -9 })),
      { at: PICKED, x: 0 },
    ],
    hits: BITES.map((at, i) => ({
      at,
      dmg: 1.5,
      y: -60 - ((i * 53) % 170),
      gore: 1 + (i % 2),
      kind: 'slash' as const,
      stop: 2,
    })),
    kill: { at: PICKED, style: 'stays', stop: 14 },
    end: 344,
  },
  secret: {
    name: 'THE WURST',
    room: [330, 620],
    own: [
      { at: 0, x: -150 },
      { at: 8, x: -165 },
      { at: TOSSED, x: -118, slam: true },
      { at: LANDS, x: -262 },
      { at: ROUND, x: -262 },
      { at: ROUND + 1, x: 408, blink: true, behind: true },
      { at: POPS, x: 418, behind: true },
      { at: POPS + 8, x: 440, behind: true },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: TOSSED, x: 0 },
      { at: 32, x: 0, y: -820, rot: -20 },
      { at: IN - 14, x: 0, y: -820, rot: 0 },
      { at: IN, x: 0, y: -150, slam: true },
    ],
    hits: [
      { at: TOSSED, dmg: 5, y: -170, gore: 2, kind: 'blunt', stop: 6 },
      ...TURNS.map((at, i) => ({
        at,
        dmg: 1.5,
        y: -250,
        gore: 1 + (i % 2),
        kind: 'slash' as const,
        stop: 2,
      })),
    ],
    kill: { at: UNDER, style: 'gone', stop: 10 },
    end: 372,
    stay: true,
  },
};

const bump: Pose = [-26, -16, -70, -40, -90, -60, -46, -62, 56, 4, 0, 0],
  proud: Pose = [-8, -10, 34, 96, -26, 62, -28, -42, 32, -8, 0, 0],
  /** Behind his own head, for it. */
  reach: Pose = [-2, 12, 176, 262, -40, 50, -28, -42, 32, -8, 0, 0],
  /** One hoof up, and it goes round on that. */
  spin = (k: number): Pose => [-10 - k * 3, -22, 150 + k * 6, 170 + k * 5, -44, 54, -30, -44, 34, -8, 0, 0],
  wind: Pose = [-30, -8, 214, 262, 64, 96, -20, -40, 30, -22, 0, 0],
  fling: Pose = [44, -14, 86, 66, -96, -56, -44, -62, 70, -6, 0, 0],
  /** It will be a moment. He looks at his hoof. */
  waits: Pose = [-6, 16, 58, 138, -30, 64, -26, -40, 30, -10, 0, 0],
  ready: Pose = [8, -6, 92, 118, -50, 30, -34, -50, 42, -8, 0, 0],
  caught: Pose = [-18, -14, 118, 150, -70, -20, -20, -34, 26, -14, 0, 0],
  admire: Pose = [-4, 4, 84, 128, -30, 60, -26, -40, 30, -10, 0, 0],
  /** With something in front of his eyes. */
  what = (k: number): Pose => [4, 10 + k * 5, 30, 86, -20, 74, -26, -40, 30, -10, 0, 0],
  slurp = (i: number): Pose => [i % 2 ? -14 : -4, i % 2 ? -26 : -6, 40, 104, 20, 92, -26, -40, 30, -10, 0, 0],
  burp: Pose = [26, -30, -50, -20, -74, -44, -40, -56, 50, -6, 0, 0];
const HALO: Poses = [
  [BUMP - 6, [10, 0, -30, 30, -50, 10, -32, -56, 46, -20, 0, 0], 0.3],
  [BUMP + 8, bump, 0.8],
  [36, proud, 0.2],
  [OFF + 2, reach, 0.3],
  ...Array.from({ length: 5 }, (_, i): Poses[number] => [OFF + 10 + i * 9, spin(i % 2), 0.28]),
  [THROW - 3, wind, 0.4],
  [PASS + 8, fling, 0.85],
  [HOME - 14, waits, 0.14],
  [CATCH - 2, ready, 0.35],
  [CATCH + 10, caught, 0.8],
  [CATCH + 26, admire, 0.16],
  [WORN, reach, 0.24],
  [SLURP[0] - 14, what(0), 0.2],
  [SLURP[0] - 3, what(1), 0.3],
  ...SLURP.map((at, i): Poses[number] => [at + 3, slurp(i), 0.5]),
  [GONE + 6, slurp(1), 0.3],
  [GONE + 26, burp, 0.6],
  [400, [-12, -22, 124, 158, -118, -154, -24, -20, 24, 0, 0, 0], 0.12],
];
/** His part in it, for his Look. */
export const goodbye = (t: number): [Pose, number] => {
  const [, pose, rate] = HALO.find(([until]) => t < until) ?? HALO.at(-1)!;
  return [pose, rate];
};

/** Lying flat, or standing on its edge, the way it is thrown. */
const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2 + 0.16),
  EDGE = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.12),
  AXIS = new Vector3(0, 0, 1);
/** How far away the walls are from the middle. */
let half = Infinity;
/** Everywhere it goes, and how fast it goes round there. */
function flight({ own, foe, n, dir }: Pick<Prop, 'own' | 'foe' | 'n' | 'dir'>): Flown | null {
  if (n < OFF - 8 || n >= WORN) return null;
  const hoof = palm(own),
    held = { x: hoof.x, y: hoof.y - 34, z: hoof.z },
    gut = between(foe.j.hip, foe.j.chest, 0.4),
    // it goes round once more for every so many frames
    a = n < THROW ? 0.004 * (n - OFF) ** 2 : 0.004 * (THROW - OFF) ** 2 + (Math.min(n, CATCH) - THROW) * 0.62,
    round = new Quaternion().setFromAxisAngle(AXIS, -a),
    turned = (k: number) => FLAT.clone().slerp(EDGE, k).multiply(round);
  if (n < THROW)
    return {
      ...held,
      turn: turned(0),
      k: ramp(n, OFF - 8, OFF + 4),
      heat: 1 + 3.4 * ramp(n, OFF + 4, SPUN),
      blood: 0,
    };
  if (n < PASS) {
    const k = (n - THROW) / (PASS - THROW);
    return { ...between(held, gut, k), z: held.z * (1 - k), turn: turned(0), k: 1, heat: 4.4, blood: 0 };
  }
  if (n < HOME) {
    // out past them, round in front of the lens, and home behind it
    const k = ((n - PASS) / (HOME - PASS)) * Math.PI,
      room = Math.max(120, Math.min(430, half - 40 - dir * gut.x));
    return {
      x: gut.x + dir * Math.sin(k) * room,
      y: gut.y - Math.sin(k) * 70 - ramp(n, PASS, HOME) * 20,
      z: Math.sin(k * 2) * 190,
      turn: turned(ramp(n, PASS + 8, HOME - 12)),
      k: 1,
      heat: 4.4,
      blood: 0.5,
    };
  }
  if (n < CATCH) {
    const k = (n - HOME) / (CATCH - HOME);
    return { ...between(gut, held, k), z: held.z * k, turn: turned(1), k: 1, heat: 4, blood: 0.8 };
  }
  return {
    ...held,
    turn: EDGE.clone().multiply(round),
    k: 1 - ramp(n, WORN - 12, WORN),
    heat: 1 + 3 * (1 - ramp(n, CATCH, CATCH + 24)),
    blood: 0.85,
  };
}
/** Lengths that hang from it: where on it, and how long. */
const HANGS = [
  [-0.6, 120],
  [0.1, 170],
  [0.7, 90],
];

const haloCut: Cut = {
  dye: [1.25, 0.6, 0.8],
  wash: 0.5,
  kal: 0.25,
  each(q, n) {
    half = q.fx.gore.half;
    if (n >= SPUN - 20 && n < THROW && n % 4 === 0) {
      const at = palm(q.own);
      q.fx.sparks(at.x, at.y - 34, n % 8 ? 1 : -1, 5, ['#fff', '#ffe14a']);
    }
  },
  draw(c, p) {
    const { own, foe, n, dir, t } = p,
      at = flight(p);
    own.halo = at;
    if (at && n >= PASS && n < HOME) {
      // whatever it caught on comes along, as far as it goes
      const from = between(foe.j.hip, foe.j.chest, 0.4),
        far = Math.hypot(at.x - from.x, at.z);
      for (const s of [-1, 1])
        guts(
          c,
          Array.from({ length: 9 }, (_, i): Place => {
            const k = i / 8,
              sag = Math.sin(k * Math.PI) * Math.min(90, 40 + far * 0.12);
            return {
              x: from.x + (at.x - from.x) * k + Math.sin(i * 2.1 + s + t * 0.2) * 9,
              y: from.y + (at.y - from.y) * k + sag + s * 9 + Math.cos(i * 1.7 + s) * 7,
              z: at.z * k + s * 8 + 6 * Math.sin(i * 1.3 + t * 0.15),
            };
          }),
          15,
        );
    }
    if (at && n >= CATCH && n < WORN) {
      const k = ramp(n, CATCH, CATCH + 6);
      for (const [side, long] of HANGS)
        strand(c, { x: at.x + side * 80, y: at.y + 60, z: at.z + 6 }, long * k, t);
    }
    if (n >= WORN - 4 && n < GONE) {
      // over his brow, down his snout, and in
      const { head } = own.j,
        left = 1 - ramp(n, SLURP[0], GONE),
        z = 74;
      strand(c, { x: head.x - dir * 34, y: head.y - 66, z: 40 }, 96 * left, t);
      const over: Place[] = [
        { x: head.x - dir * 6, y: head.y - 92, z: 34 },
        { x: head.x + dir * 22, y: head.y - 62, z },
        { x: head.x + dir * 40, y: head.y - 24, z: z + 10 },
        { x: head.x + dir * 50, y: head.y + 22, z: z + 4 },
      ];
      guts(c, over.slice(Math.min(2, Math.floor((1 - left) * 3))), 17);
      if (n < SLURP[0]) strand(c, over[3], 110, t);
      else strand(c, over[3], 110 * left, t * 3);
    }
  },
  act: {
    poses: [],
    foe: [
      [BUMP, [-4, 20, 20, 50, -10, 30, 10, -10, -12, -26, 0, 0], 0.2],
      [44, [30, 30, 60, 96, 40, 80, -10, -30, 24, -20, 0, 0], 0.5],
      [66, [-4, -10, 20, 40, 0, 30, 10, -14, -12, -30, 0, 0], 0.14],
      // arms up in front of it, for what that is worth
      [PASS, [-14, -16, 120, 160, 110, 152, 16, -14, -16, -34, 0, 0], 0.3],
      [PASS + 10, [34, 34, 70, 40, 60, 30, -8, -24, 14, -30, 0, 0], 0.7],
      // down at the hole, and up at what is coming
      [HOME - 18, [14, 46, 40, 96, 28, 88, 6, -20, -8, -30, 0, 0], 0.16],
      [HOME, [-8, -14, 30, 70, 16, 60, 10, -16, -12, -28, 0, 0], 0.3],
    ],
    faces: [
      [BUMP - 6, 'smug'],
      [36, 'rage'],
      [SPUN, 'smug'],
      [THROW + 12, 'rage'],
      [HOME - 14, 'cool'],
      [CATCH + 10, 'rage'],
      [WORN + 4, 'smug'],
      [SLURP[0], 'cool'],
      [GONE, 'strain'],
      [GONE + 26, 'rage'],
      [999, 'smug'],
    ],
    foeFaces: [
      [BUMP, 'cool'],
      [62, 'hurt'],
      [PASS + 6, 'terror'],
      [HOME - 24, 'hurt'],
      [HOME, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.05, orbit: -0.35, on: 0.5, h: 230, to: { zoom: 1.2, orbit: -0.15 } },
      // off it comes
      {
        at: 36,
        zoom: 1.9,
        orbit: 0.4,
        on: 0,
        look: 'head',
        h: 30,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.2, orbit: 0.2 },
      },
      {
        at: 64,
        zoom: 1.15,
        orbit: 0.45,
        on: 0.35,
        h: 300,
        rise: -230,
        cut: true,
        to: { orbit: 0.2, zoom: 1.3 },
      },
      {
        at: 84,
        zoom: 3.7,
        orbit: -0.35,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 4.3 },
      },
      {
        at: THROW - 6,
        zoom: 1.1,
        orbit: 0.25,
        on: 0.6,
        h: 230,
        cut: true,
        ease: 0.4,
        to: { on: 1, zoom: 1.2 },
      },
      // the hole, and through it, whoever made it
      {
        at: PASS + 12,
        zoom: 2.1,
        orbit: -0.45,
        on: 1,
        look: 'belly',
        h: 10,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.4, orbit: -0.2 },
      },
      {
        at: PASS + 32,
        zoom: 3.6,
        orbit: 0.35,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 4 },
      },
      {
        at: HOME - 6,
        zoom: 1.02,
        orbit: -0.3,
        on: 0.7,
        h: 210,
        rise: -110,
        cut: true,
        ease: 0.4,
        to: { orbit: -0.1, zoom: 1.12 },
      },
      // it takes them a moment to fall open, and there he is
      {
        at: HOME + 20,
        zoom: 1.45,
        orbit: 0.4,
        on: 0.92,
        h: 175,
        rise: -90,
        cut: true,
        ease: 0.4,
        to: { orbit: 0.15, zoom: 1.6 },
      },
      {
        at: CATCH + 44,
        zoom: 1.5,
        orbit: 0.35,
        on: 0,
        look: 'head',
        h: -20,
        cut: true,
        ease: 0.4,
        to: { zoom: 2 },
      },
      {
        at: SLURP[0] - 12,
        zoom: 2.7,
        orbit: 0.4,
        on: 0,
        look: 'head',
        h: -26,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.1, orbit: 0.2 },
      },
      {
        at: GONE + 4,
        zoom: 1.5,
        orbit: 0.2,
        on: 0.15,
        h: 280,
        rise: -140,
        cut: true,
        ease: 0.3,
        to: { zoom: 1.25, on: 0.4 },
      },
    ],
    cues: [
      [4, (q) => q.cry('foe', 'whimper')],
      [
        BUMP,
        (q) => {
          q.blow('flesh', 0.5, [
            ['thud', 1],
            ['stretch', 0.8],
            ['crack', 0.7, 0.01],
          ]);
          q.cry('foe', 'choke');
          q.wave(q.gut, 0.8);
        },
      ],
      [OFF - 6, (q) => q.snd.play([['clink', 0.8]])],
      ...times([60, 70, 78, 85, 91, 96, 100], (q, i) =>
        q.snd.play([['whoosh', 0.35 + i * 0.07], ...(i > 2 ? [['clink', 0.12 * i] as Layer] : [])]),
      ),
      build(74, PASS),
      [86, (q) => q.cry('foe', 'plea')],
      [
        THROW,
        (q) => {
          q.cry('own', 'yell');
          q.snd.play([
            ['whoosh', 1],
            ['clang', 0.6],
          ]);
        },
      ],
      [
        PASS,
        (q) => {
          q.foe.hollow = true;
          q.blow('flesh', 0.85, [
            ['cleave', 1],
            ['saw', 0.8],
            ['rip', 1, 0.02],
            ['splat', 0.8, 0.05],
          ]);
          q.cry('foe', 'scream');
          for (const s of [1, 1, -1]) q.fx.gutSpill(q.gut.x, q.gut.y, s * q.dir, 1);
          q.fx.gore.spill(q.gut.x, q.gut.y, q.dir, 8, 1.4, ['stomach', 'kidney', 'liver', 'meat', 'strip']);
          q.hang();
        },
      ],
      ...times([PASS + 14, PASS + 24, PASS + 33], (q, i) => {
        give(q, q.gut, 0.25 + i * 0.05, [
          ['gush', 0.6 - i * 0.1],
          ['slurp', 0.6],
        ]);
        if (i === 1) q.cry('foe', 'gurgle');
      }),
      ...times([PASS + 20, PASS + 30, PASS + 39], (q, i) => q.snd.play([['whoosh', 0.3 + i * 0.25]])),
      [
        HOME,
        (q) => {
          q.cry('foe', null);
          q.blow('bone', 1, [
            ['saw', 1],
            ['cleave', 1],
            ['skull', 0.9, 0.01],
            ['spine', 1, 0.03],
            ['sub', 1],
          ]);
          erupt(q, q.gut, 0.8);
        },
      ],
      [
        CATCH,
        (q) => (
          q.snd.play([
            ['clang', 1],
            ['grab', 0.8],
          ]),
          q.shake(12)
        ),
      ],
      // and only now does the rest of them hear of it
      [
        HOME + 26,
        (q) =>
          q.snd.play([
            ['rip', 1],
            ['gush', 1, 0.04],
          ]),
      ],
      [HOME + 48, (q) => thump(q, q.gut.x, 0.6)],
      [
        WORN,
        (q) =>
          q.snd.play([
            ['clink', 0.9],
            ['squish', 0.8, 0.03],
          ]),
      ],
      [SLURP[0] - 12, (q) => q.snd.hush(0.4)],
      ...times(SLURP, (q, i) => {
        const at = snout(q);
        q.snd.play([
          ['slurp', 1],
          [i % 2 ? 'squish' : 'chew', 0.5, 0.04],
        ]);
        q.fx.blood(at.x, at.y, i % 2 ? 1 : -1, 10, 0.6, 1.1);
      }),
      [GONE, (q) => q.snd.play([['gulp', 1]])],
      [
        GONE + 10,
        (q) => {
          const at = snout(q);
          q.cry('own', 'burp');
          q.fx.gore.spill(at.x, at.y, q.dir, 3, 1.1, ['tooth', 'eye', 'strip']);
          q.fx.mist(at.x + q.dir * 30, at.y, 5, 1);
        },
      ],
    ],
  },
};
const snout = ({ own, dir }: Cue) => ({ x: own.j.head.x + dir * 50, y: own.j.head.y + 26 });
/** A length of gut, hanging and swinging. */
function strand(c: Parameters<typeof guts>[0], from: Place, long: number, t: number) {
  if (long < 6) return;
  guts(
    c,
    Array.from({ length: 6 }, (_, i) => ({
      x: from.x + Math.sin(t * 0.09 + i * 0.5 + from.x) * i * 2.4 + Math.sin(i * 2.4) * 5,
      y: from.y + (i / 5) * long,
      z: (from.z ?? 0) + Math.cos(i * 1.9) * 5,
    })),
    14,
  );
}

/** Hooves together, eyes on the sky. */
const pray: Pose = [-6, -26, 62, 148, 58, 144, -28, -42, 32, -8, 0, 0],
  call: Pose = [-20, -38, 118, 150, -118, -150, -30, -44, 34, -8, 0, 0],
  behold: Pose = [-8, 6, 88, 80, -40, 40, -28, -42, 32, -8, 0, 0],
  grabs: Pose = [30, 4, 84, 92, -50, 20, -40, -58, 52, -6, 0, 0],
  plucks: Pose = [-20, -8, 98, 150, -70, -20, -24, -36, 30, -10, 0, 0],
  gnaws = (k: number): Pose => [
    -4 - k * 8,
    6 - k * 18,
    66 + k * 10,
    158 + k * 8,
    60 + k * 6,
    152,
    -26,
    -40,
    30,
    -10,
    0,
    0,
  ],
  tosses: Pose = [20, 2, 96, 78, -60, -20, -36, -52, 44, -8, 0, 0],
  fond: Pose = [6, 22, 20, 70, -20, 66, -26, -40, 30, -10, 0, 0];
/** What is left of them, and what they make of it. */
const flail = (i: number): Pose =>
    i % 2
      ? [-18, -34, 130, 170, -60, -20, 14, -20, -30, -54, 0, 0]
      : [24, 26, 60, 120, 120, 168, -10, -46, 26, -14, 0, 0],
  bareStand: Pose = [-2, -6, 24, 40, 14, 34, 8, -8, -10, -16, 0, 0],
  myHands: Pose = [10, 36, 62, 142, 54, 134, 8, -8, -10, -16, 0, 0],
  shrug: Pose = [-4, -4, 40, 130, -40, -130, 8, -8, -10, -16, 0, 0];

/** Where on them each piglet has its teeth, how far along that is, and from which side. */
const TEETH = [
  ['f1', 'k1', 0.5, -1],
  ['hip', 'chest', 0.1, 1],
  ['f2', 'k2', 0.7, 1],
  ['hip', 'chest', 0.75, -1],
  ['e2', 'h2', 0.5, 1],
  ['e1', 'h1', 0.4, -1],
  ['chest', 'head', 0.35, 1],
  ['hip', 'k1', 0.5, -1],
] as const;
const SIZE = (i: number) => 0.82 + ((i * 5) % 3) * 0.13;
/** The congregation, on every frame of it. */
function flock({ own, foe, mark: x0, n, t, dir }: Prop): Placed[] {
  if (n < CALL + 8) return [];
  return TEETH.flatMap(([a, b, k, side], i) => {
    const size = SIZE(i),
      s = side * dir,
      z = 26 + ((i * 37) % 60) - (i % 3 === 2 ? 90 : 0),
      bite = BITES[i],
      // with its snout where its teeth are
      spot = between(foe.j[a], foe.j[b], k),
      on = { x: spot.x + s * 60 * size, y: spot.y + 46 * size, z: z * 0.35 };
    if (n < bite) {
      // out of the dark behind him, or from the other end, and up
      const jump = ramp(n, bite - 9, bite),
        run = (bite - 9 - n) * 15,
        x = x0 + s * (150 + Math.max(0, run));
      return piglet({
        x: x + (on.x - x) * jump,
        y: on.y * jump - Math.sin(jump * Math.PI) * 60,
        z: z + (on.z - z) * jump,
        size,
        dir: -s,
        t: t + i * 5,
        falling: jump > 0.1,
      });
    }
    if (n < PICKED + i * 2)
      return piglet({
        ...on,
        x: on.x + Math.sin(t * 1.5 + i) * 5,
        size,
        dir: -s,
        t: t * 1.6 + i * 3,
        falling: true,
      });
    // full, for now. They get off, and out of the way
    const k1 = n - PICKED - i * 2,
      away = 185 + ((i * 61) % 150),
      off = ramp(k1, 0, 30),
      from = { x: on.x, y: Math.max(on.y, -300) },
      down = Math.min(1, k1 / 12);
    if (i < 2 && n >= TOSS - 16) {
      // the two who get the bone: one at each end of it
      const e = i ? 1 : -1,
        mid = own.j.hip.x + dir * 235,
        go = ramp(n, TOSS - 16, FETCH),
        tug = n > FETCH ? Math.sin(t * 0.34) * 13 : 0,
        was = x0 + s * away;
      return piglet({
        x: was + (mid + e * (82 + 26 * size) + tug - was) * go,
        y: 0,
        z: 70,
        size: 1.05,
        dir: -e,
        t: t * (n > FETCH ? 0.8 : 1) + i * 5,
      });
    }
    const hungry = n > PLUCK + 20 ? Math.abs(Math.sin(t * 0.16 + i * 1.3)) * 26 : 0;
    return piglet({
      x: from.x + (x0 + s * away - from.x) * off,
      y: from.y * (1 - down * down) - hungry,
      z: on.z + ((i % 3) * 55 - 60 - on.z) * off,
      size,
      dir: off < 1 ? s : own.j.hip.x < x0 + s * away ? -1 : 1,
      t: off < 1 || hungry > 3 ? t + i * 5 : i * 5,
    });
  });
}

/** The ribs, from the moment that he has hold of them. Every suck is a gap picked clean. */
function ribs({ own, n, t, dir }: Prop): Placed[] {
  if (n < PLUCK) return [];
  const a = palm(own),
    b = palm(own, true),
    { head } = own.j,
    held = ramp(n, PLUCK + 22, SUCKS[0] - 4),
    suck = SUCKS.reduce((k, at) => k + (n >= at && n < at + 8 ? Math.sin(((n - at) / 8) * Math.PI) : 0), 0),
    hand = { x: a.x + dir * 8, y: a.y - 20, z: a.z ?? 0 },
    mouth = {
      x: head.x + dir * (118 - suck * 16) + (n >= SUCKS[0] && n < CLEAN ? Math.sin(n * 0.5) * 7 : 0),
      y: Math.min(head.y + 52, (a.y + b.y) / 2),
      z: 60,
    };
  let at = { ...between(hand, mouth, held), z: hand.z + (mouth.z - hand.z) * held },
    rz = (1 - held) * -0.5 * dir + suck * 0.12;
  if (n >= TOSS) {
    const k = Math.min(1, (n - TOSS) / (FETCH - TOSS)),
      tug = k < 1 ? 0 : Math.sin(t * 0.34) * 13,
      to = { x: own.j.hip.x + dir * 235, y: -56, z: 78 };
    at = {
      x: at.x + (to.x - at.x) * k + tug,
      y: at.y + (to.y - at.y) * k - Math.sin(k * Math.PI) * 90,
      z: at.z + (to.z - at.z) * k,
    };
    rz = k < 1 ? k * Math.PI * 2 : tug * 0.008;
  }
  const s = 0.92,
    c = Math.cos(rz),
    d = Math.sin(rz),
    eaten = SUCKS.filter((from) => n >= from + 4).length + (n >= CLEAN ? 1 : 0);
  return [
    { id: 'rack', ...at, rz, s },
    ...[-40, -20, 0, 20, 40]
      .slice(eaten)
      .map((x): Placed => ({ id: 'ribMeat', x: at.x + x * s * c, y: at.y - x * s * d, z: at.z, rz, s })),
  ];
}

const spareRibs: Cut = {
  dye: [1.25, 0.6, 0.75],
  wash: 0.5,
  kal: 0,
  set: (p) => [...flock(p), ...ribs(p)],
  each(q, n) {
    if (n < BITES[0]) return;
    const k = ramp(n, BITES[0], PICKED + 2),
      fell = Math.max(0, n - PLUCK - 5);
    q.foe.gnawed = { k: 0.16 + 0.84 * k, fell, ribs: n >= PLUCK };
    // a drawing has no bones to show
    if (!q.foe.look.actor && n >= PLUCK) q.foe.warp.wide = q.foe.warp.tall = 0.01;
  },
  act: {
    poses: [
      [CALL - 6, pray, 0.16],
      [RUSH, call, 0.5],
      [PICKED + 6, behold, 0.14],
      [PLUCK - 16, pray, 0.14],
      [PLUCK - 1, grabs, 0.35],
      [PLUCK + 22, plucks, 0.7],
      ...SUCKS.flatMap((at): [number, Pose, number][] => [
        [at - 2, gnaws(0), 0.3],
        [at + 4, gnaws(1), 0.55],
      ]),
      [CLEAN + 8, gnaws(0), 0.3],
      [TOSS - 2, [-18, 2, 60, 110, -50, 20, -22, -34, 28, -10, 0, 0], 0.2],
      [TOSS + 14, tosses, 0.7],
      [400, fond, 0.12],
    ],
    foe: [
      [40, LIMP, 0.2],
      [RUSH + 4, [-10, -10, 60, 100, 50, 90, 14, -14, -14, -30, 0, 0], 0.3],
      ...BITES.map((at, i): [number, Pose, number] => [at + 6, flail(i), 0.4]),
      [PICKED + 14, bareStand, 0.3],
      [PICKED + 42, myHands, 0.12],
      [400, shrug, 0.18],
    ],
    faces: [
      [CALL - 4, 'cool'],
      [RUSH, 'rage'],
      [PICKED + 20, 'smug'],
      [PLUCK - 8, 'cool'],
      [PLUCK + 22, 'rage'],
      [CLEAN, 'strain'],
      [TOSS - 8, 'smug'],
      [TOSS + 14, 'rage'],
      [999, 'smug'],
    ],
    foeFaces: [
      [40, 'cool'],
      [BITES[2], 'terror'],
      [BITES[4], 'hurt'],
      [PICKED + 26, 'terror'],
      [PICKED + 44, 'cool'],
      [999, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.05, orbit: -0.35, on: 0.3, h: 260, rise: -170, to: { orbit: -0.15, zoom: 1.2 } },
      {
        at: CALL - 4,
        zoom: 2.2,
        orbit: 0.4,
        on: 0,
        look: 'head',
        h: -14,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.6 },
      },
      {
        at: 48,
        zoom: 3.7,
        orbit: -0.35,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 4.2 },
      },
      // here they come
      {
        at: RUSH + 2,
        zoom: 1.15,
        orbit: 0.3,
        on: 0.9,
        h: 150,
        rise: -110,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.35 },
      },
      {
        at: BITES[2] - 2,
        zoom: 2,
        orbit: -0.4,
        on: 1,
        look: 'belly',
        h: 10,
        cut: true,
        ease: 0.4,
        to: { orbit: -0.15 },
      },
      {
        at: BITES[4] - 2,
        zoom: 3,
        orbit: 0.35,
        on: 1,
        look: 'head',
        h: 10,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.3 },
      },
      {
        at: BITES[6] - 2,
        zoom: 1.35,
        orbit: 0.2,
        on: 0.95,
        h: 190,
        rise: -90,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.6 },
      },
      // well, this is new
      {
        at: PICKED + 18,
        zoom: 1.75,
        orbit: 0.35,
        on: 1,
        look: 'belly',
        h: 0,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.05, orbit: 0.15 },
      },
      { at: PLUCK - 14, zoom: 1.4, orbit: 0.25, on: 0.65, h: 210, cut: true, ease: 0.4, to: { zoom: 1.5 } },
      {
        at: PLUCK + 12,
        zoom: 1.3,
        orbit: -0.3,
        on: 0.85,
        h: 130,
        rise: -80,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.45 },
      },
      {
        at: SUCKS[0] - 12,
        zoom: 2.2,
        orbit: 0.35,
        on: 0,
        look: 'head',
        h: 14,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.6, orbit: 0.2 },
      },
      {
        at: TOSS - 10,
        zoom: 1.15,
        orbit: -0.2,
        on: 0.55,
        h: 190,
        rise: -90,
        cut: true,
        ease: 0.4,
        to: { orbit: 0.1, zoom: 1.25 },
      },
    ],
    cues: [
      [6, (q) => q.snd.hush(0.5)],
      [CALL, (q) => (q.cry('own', 'yell'), q.snd.play([['honk', 0.6]]), q.shake(6))],
      ...times([CALL + 8, 50, 58], (q, i) => (q.snd.play([['herd', 0.5 + i * 0.25]]), q.shake(3 + i * 3))),
      [50, (q) => q.cry('foe', 'gasp')],
      build(50, PICKED),
      snaps(BITES[5], 'leg', { hold: 9 }),
      ...times(BITES, (q, i) => {
        const [a, b, k, side] = TEETH[i],
          at = between(q.foe.j[a], q.foe.j[b], k);
        q.blow(
          i > 3 ? 'bone' : 'flesh',
          0.3 + i * 0.05,
          (
            [
              [
                ['chew', 1],
                ['crunch', 0.7, 0.02],
              ],
              [
                ['rip', 1],
                ['squish', 0.8],
              ],
              [
                ['crunch', 1],
                ['stretch', 0.6, 0.03],
              ],
              [
                ['chew', 1],
                ['splat', 0.8, 0.02],
              ],
            ] as Layer[][]
          )[i % 4],
          at,
        );
        q.fx.blood(at.x, at.y, side * q.dir, 14, 0.8, 1.3);
        q.fx.gore.spill(at.x, at.y, side * q.dir, 2, 1, [
          'meat',
          'strip',
          (['kidney', 'liver', 'stomach', 'lung'] as const)[i % 4],
          'meat',
        ]);
        if (i === 1) q.hang();
        if (i === 3) q.fx.gutSpill(q.gut.x, q.gut.y, q.dir, 1);
        // every other one, or none of them would get further than the first breath
        if (i < 7 && i % 2 === 0) q.cry('foe', (['yell', 'shriek', 'scream', 'gurgle'] as const)[i / 2]);
      }),
      // teeth, all the time
      ...times([71, 81, 90, 98, 106, 114, 122, 129], (q, i) => q.snd.play([[i % 2 ? 'chew' : 'grind', 0.5]])),
      [
        PICKED,
        (q) => {
          q.cry('foe', null);
          q.blow('flesh', 0.95, [
            ['rip', 1],
            ['crunch', 1],
            ['sub', 0.9],
            ['splat', 1, 0.03],
          ]);
          // hardly any of it left to make a mess with
          q.fx.blood(q.gut.x, q.gut.y, q.dir, 26, 0.9, 1.6);
          q.fx.blood(q.gut.x, q.gut.y, -q.dir, 26, 0.9, 1.6);
          q.fx.gore.spill(q.gut.x, q.gut.y, q.dir, 5, 1.1, ['heart', 'liver', 'lung', 'stomach', 'strip']);
          q.wave(q.gut, 1);
          for (const who of [0, 1]) q.fx.gore.drop(who);
        },
      ],
      [PICKED + 18, (q) => q.snd.hush(0.4)],
      ...times([PICKED + 30, PICKED + 40, PICKED + 47], (q) => q.snd.play([['click', 0.8]])),
      [
        PLUCK,
        (q) => {
          q.blow('bone', 0.8, [
            ['snap', 1],
            ['crack', 1, 0.02],
            ['pop', 0.9, 0.04],
          ]);
          q.cry('own', 'laugh');
        },
      ],
      ...times([PLUCK + 18, PLUCK + 24, PLUCK + 31, PLUCK + 36], (q, i) => {
        q.snd.play([
          [i % 2 ? 'knock' : 'clink', 0.8],
          ['skull', 0.7 - i * 0.15],
        ]);
        if (!i) thump(q, q.gut.x, 0.3);
      }),
      ...times(SUCKS, (q, i) => {
        const at = snout(q);
        q.snd.play([
          ['slurp', 1],
          [i % 2 ? 'squish' : 'chew', 0.7, 0.05],
        ]);
        q.fx.blood(at.x, at.y, i % 2 ? 1 : -1, 12, 0.6, 1.2);
      }),
      [
        CLEAN,
        (q) =>
          q.snd.play([
            ['pop', 1],
            ['gulp', 0.9, 0.08],
          ]),
      ],
      [CLEAN + 12, (q) => q.cry('own', 'burp')],
      [TOSS, (q) => q.snd.play([['whoosh', 0.7]])],
      [
        FETCH,
        (q) =>
          q.snd.play([
            ['clink', 0.8],
            ['chew', 0.7, 0.05],
          ]),
      ],
      ...times([FETCH + 14, FETCH + 32], (q) => q.snd.play([['grind', 0.5]])),
    ],
  },
};

/** How the crank is turned: every turn starts slowly, and there are more and more of them. */
const wound = (n: number) =>
  TURNS.reduce((k, at, i) => k + ramp(n, (TURNS[i - 1] ?? at - 16) + 1, at + 1), 0) +
  Math.max(0, n - UNDER) * 0.012;
const rightHand = (a: number): Pose => [
    16 + Math.sin(a) * 12,
    8 - Math.cos(a) * 8,
    70 + Math.cos(a) * 26 + Math.sin(a) * 12,
    96 + Math.cos(a) * 34,
    -30,
    50,
    -34 - Math.sin(a) * 6,
    -50,
    42 + Math.sin(a) * 6,
    -8,
    0,
    0,
  ],
  bumped: Pose = [-26, -16, -70, -40, -90, -60, -46, -62, 56, 4, 0, 0],
  looksUp: Pose = [-8, -36, 40, 110, -30, 60, -28, -42, 32, -8, 0, 0],
  bow: Pose = [30, 24, 70, 120, 40, 100, -30, -46, 38, -8, 0, 0],
  haulIn = (k: number): Pose => [
    -12 - k * 14,
    -4,
    88 - k * 30,
    84 + k * 40,
    74 + k * 10,
    90,
    -34,
    -50,
    42,
    -10,
    0,
    0,
  ],
  /** One hoof out in front, with lunch over it. */
  munch = (k: number): Pose => [
    -10 + k * 8,
    -16 + k * 14,
    78 + k * 5,
    96 + k * 8,
    -30,
    64,
    -26,
    -40,
    32,
    -12,
    0,
    0,
  ];
const kick = (i: number): Pose =>
    i % 2
      ? [16, -20, 150, 176, 130, 160, 40, -30, -20, -60, 0, 0]
      : [-14, 26, 120, 160, 150, 178, -10, -50, 40, -10, 0, 0],
  hangsOn: Pose = [4, 10, 96, 70, 90, 64, 4, -6, -4, -10, 0, 0];

/** How far they have gone in, 0 as they land and 1 with nothing left to see. */
const eaten = (n: number) =>
  Math.min(1, (wound(n) / TURNS.length) * 0.94 + ramp(n, TURNS.at(-1)!, UNDER) * 0.06);
const LINK = 71,
  /** How many of them there are to a person. */
  LINKS = 9;
interface P3 {
  x: number;
  y: number;
  z: number;
}
/** Sausages tied to each other along a line, from its start. Returns where the last one ends. */
function string(line: P3[], from: number, n: number, out: Placed[], first = 0): P3 {
  const far: number[] = [0];
  for (let i = 1; i < line.length; i++)
    far.push(
      far[i - 1] +
        Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y, line[i].z - line[i - 1].z),
    );
  const at = (s: number): P3 => {
    const i = Math.max(
        1,
        Math.min(
          line.length - 1,
          far.findIndex((f) => f >= s) < 0 ? line.length - 1 : far.findIndex((f) => f >= s),
        ),
      ),
      k = (s - far[i - 1]) / (far[i] - far[i - 1] || 1),
      [a, b] = [line[i - 1], line[i]];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
  };
  for (let i = first; i < n; i++) {
    const s0 = from + i * LINK;
    if (s0 + LINK < 2) continue;
    const a = at(Math.max(0, s0)),
      b = at(s0 + LINK),
      dx = b.x - a.x,
      dy = a.y - b.y,
      dz = b.z - a.z,
      flat = Math.hypot(dx, dz);
    out.push({
      id: 'banger',
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      z: (a.z + b.z) / 2,
      rz: Math.atan2(dy, flat),
      ry: flat < 4 ? 0 : Math.atan2(-dz, dx),
      s: 1.02,
    });
  }
  return at(from + n * LINK);
}
/** What is left of the string while he eats it: out of his mouth, over his hoof, and down from there. */
function dangle({ own, n, t, dir }: Prop): { line: P3[]; left: number } {
  const { head } = own.j,
    hoof = palm(own),
    grip = { x: hoof.x - dir * 10, y: hoof.y - 14, z: (hoof.z ?? 0) + 10 },
    k = ramp(n, LUNCH - 14, LUNCH),
    mouth = { x: head.x - dir * 60, y: head.y + 34, z: 34 },
    from = {
      x: grip.x + (mouth.x - grip.x) * k,
      y: grip.y + (mouth.y - grip.y) * k,
      z: grip.z + (mouth.z - grip.z) * k,
    },
    long = Math.hypot(from.x - grip.x, from.y - grip.y, from.z - grip.z) / LINK,
    // a link at a time
    down = SIPS.reduce((all, at) => all + ramp(n, at, at + 7), 0) / SIPS.length,
    left = 5 + long * k - 4.4 * down,
    sway = Math.sin(t * 0.09) * 0.12,
    line: P3[] = [];
  for (let i = 0; i <= 6; i++) {
    const q = i / 6;
    line.push({
      x: from.x + (grip.x - from.x) * q,
      y: from.y + (grip.y - from.y) * q + Math.sin(q * Math.PI) * 16 * k,
      z: from.z + (grip.z - from.z) * q,
    });
  }
  for (let i = 1; i < 16; i++)
    line.push({
      x: grip.x - dir * Math.min(10, i * 6) + Math.sin(sway) * i * 26,
      y: grip.y + i * 26 * Math.cos(sway),
      z: grip.z + Math.sin(t * 0.06 + 1) * i * 1.2,
    });
  return { line, left };
}

const wurst: Cut = {
  dye: [1.25, 0.62, 0.72],
  wash: 0.5,
  kal: 0,
  set(p) {
    const { own, mark: x0, n, t, dir } = p;
    if (n < LANDS - 14) return [];
    const // it comes from where he looks for help, and it is heavy
      drop = n < LANDS ? (LANDS - n) ** 2 * 5 + (LANDS - n) * 12 : 0,
      shiver = n >= LANDS ? Math.exp(-(n - LANDS) * 0.18) * Math.sin(n * 2.2) * 0.05 : 0,
      turn = wound(n),
      working = n > TURNS[0] - 14 && n < UNDER + 12 ? 1 : STUCK.some((at) => n >= at && n < at + 8) ? 1.6 : 0,
      rattle = Math.sin(t * 2.4) * 0.012 * working,
      out: Placed[] = [
        { id: 'grinder', x: x0, y: -drop, z: 0, ry: dir > 0 ? 0 : Math.PI, rz: shiver + rattle, s: 1 },
        {
          id: 'crank',
          x: x0 + dir * AXLE,
          y: -MOUTH.y - drop,
          z: 0,
          rx: turn * Math.PI * 2 * dir,
          ry: dir > 0 ? 0 : Math.PI,
          s: 1,
        },
      ];
    if (n >= IN)
      out.push({
        id: 'mince',
        x: x0,
        y: -(RIM - 52) + 34 * ramp(n, UNDER, UNDER + 30) - Math.sin(t * 0.5) * 2 * working,
        z: 0,
        ry: -turn * 2.2 * dir,
        s: 0.92 - 0.18 * ramp(n, UNDER, UNDER + 30),
      });
    // from the spout, down, and round and round on the floor
    const spout = { x: x0 + dir * (MOUTH.x - 8), y: -MOUTH.y, z: 0 };
    if (n < ROUND + 1) {
      const made = Math.min(LINKS, eaten(n) * LINKS);
      if (made <= 0.05) return out;
      const line: P3[] = [spout, { x: spout.x + dir * 34, y: spout.y + 3, z: 0 }];
      for (let i = 1; i <= 7; i++)
        line.push({
          x: spout.x + dir * (34 + 30 * Math.sin((i / 7) * 1.57)),
          y: spout.y + 3 + (i / 7) ** 1.6 * (MOUTH.y - 21),
          z: i * 1.5,
        });
      for (let i = 1; i < 40; i++) {
        const a = i * 0.42,
          r = 24 + i * 2.6;
        line.push({
          x: spout.x + dir * (118 + -Math.cos(a) * r * 1.15 + i * 1.2),
          y: -17 - (i > 26 ? 0 : 0),
          z: 14 + Math.sin(a) * r * 0.75,
        });
      }
      // each one starts in there, and is pushed along by the next
      const whole = Math.floor(made),
        part = made - whole;
      string(line, (part - 1) * LINK, whole + 1, out);
      return out;
    }
    if (n < POPS + 14) {
      const hoof = palm(own),
        tug = ramp(n, ROUND + 4, STUCK[0]),
        jerk = STUCK.reduce(
          (k, at) => k + (n >= at && n < at + 7 ? Math.sin(((n - at) / 7) * Math.PI) : 0),
          0,
        ),
        free = ramp(n, POPS, POPS + 14),
        a = {
          x: spout.x + (hoof.x - spout.x) * free,
          y: spout.y + (hoof.y + 150 - spout.y) * free,
          z: 40 * free,
        },
        sag = (1 - tug) * 90 + (1 - jerk) * 26 + free * 60,
        line: P3[] = [];
      for (let i = 0; i <= 12; i++) {
        const k = i / 12;
        line.push({
          x: a.x + (hoof.x - a.x) * k,
          y: Math.min(-16, a.y + (hoof.y - a.y) * k + Math.sin(k * Math.PI) * sag),
          z: a.z + ((hoof.z ?? 0) - a.z) * k,
        });
      }
      // what he has already hangs from his hooves, and lies at his feet
      for (let i = 1; i <= 8; i++)
        line.push({
          x: hoof.x - dir * Math.min(20, i * 6),
          y: Math.min(-16, hoof.y + i * 34),
          z: (hoof.z ?? 0) + 14 + i * 4,
        });
      string(line, 0, LINKS - 1, out);
      return out;
    }
    const { line, left } = dangle(p);
    string(line, (left - LINKS) * LINK, LINKS, out, Math.max(0, Math.floor(LINKS - left)));
    return out;
  },
  each(q, n) {
    const { foe } = q;
    if (n >= IN && n < UNDER) {
      // the smaller they are, the sooner
      const { hip, head } = foe.j,
        long = hip.y - head.y + 40,
        want =
          -RIM +
          24 +
          eaten(n) * long +
          (n < TURNS[0] - 14 ? Math.sin(Math.min(1, (n - IN) / 10) * Math.PI) * 16 : 0),
        by = want - hip.y;
      for (const p of new Set(Object.values(foe.j))) p.y += by;
      foe.within = RIM - 50;
      foe.gnawed = { k: 0, fell: n - IN + 1 };
    } else foe.within = 0;
  },
  draw(c, p) {
    const { own, foe, mark, n, t, dir } = p;
    if (n < POPS) return;
    const hoof = palm(own);
    if (n < POPS + 14) {
      // out like a cork
      const k = ramp(n, POPS, POPS + 14);
      severed(
        c,
        foe,
        {
          x: mark + dir * (MOUTH.x + 20) + (hoof.x - mark - dir * (MOUTH.x + 20)) * k,
          y: -MOUTH.y + (hoof.y + 150 + MOUTH.y) * k - Math.sin(k * Math.PI) * 60,
          z: 40 * k,
        },
        dir * k * 6.28,
        1,
      );
      return;
    }
    const { line, left } = dangle(p),
      all: Placed[] = [],
      end = string(line, (left - LINKS) * LINK, LINKS, all, LINKS);
    severed(c, foe, { x: end.x, y: end.y + 40, z: end.z + 4 }, Math.sin(t * 0.09) * 0.16);
  },
  act: {
    poses: [
      [TOSSED - 3, [10, 0, -30, 30, -50, 10, -32, -56, 46, -20, 0, 0], 0.3],
      [TOSSED + 8, bumped, 0.8],
      [LANDS - 2, looksUp, 0.2],
      [IN - 4, bow, 0.12],
      [TURNS[0] - 16, looksUp, 0.2],
      ...Array.from({ length: 31 }, (_, i): Poses[number] => {
        const at = TURNS[0] - 14 + i * 3;
        return [at, rightHand(wound(at) * Math.PI * 2), 0.6];
      }),
      [ROUND, proud, 0.16],
      [STUCK[0], haulIn(0), 0.4],
      ...STUCK.flatMap((at): Poses[number][] => [
        [at + 5, haulIn(1), 0.5],
        [at + 9, haulIn(0.2), 0.3],
      ]),
      [POPS + 10, haulIn(1), 0.8],
      [LUNCH, munch(0), 0.2],
      ...SIPS.flatMap((at): Poses => [
        [at + 4, munch(1), 0.5],
        [at + 8, munch(0), 0.4],
      ]),
      [400, munch(0), 0.14],
    ],
    foe: [
      [TOSSED, [-4, 20, 20, 50, -10, 30, 10, -10, -12, -26, 0, 0], 0.2],
      [IN - 12, [-10, -20, 150, 170, 140, 160, 40, -20, -30, -60, 0, 0], 0.4],
      [IN + 3, [0, 0, 170, 176, 164, 172, 4, -4, -4, -8, 0, 0], 0.4],
      [TURNS[0] - 14, hangsOn, 0.2],
      ...TURNS.map((at, i): Poses[number] => [at + 3, kick(i), 0.35]),
      [UNDER + 9, [0, -40, 176, 178, 172, 176, 4, -4, -4, -8, 0, 0], 0.4],
    ],
    faces: [
      [TOSSED - 4, 'smug'],
      [TOSSED + 10, 'rage'],
      [LANDS, 'cool'],
      [TURNS[0] - 14, 'smug'],
      [TURNS[2], 'strain'],
      [UNDER, 'rage'],
      [STUCK[0], 'smug'],
      [POPS, 'strain'],
      [LUNCH, 'rage'],
      ...SIPS.flatMap((at): [number, 'rage' | 'strain'][] => [
        [at + 2, 'rage'],
        [at + 7, 'strain'],
      ]),
      [SLURPED + 12, 'cool'],
      [999, 'smug'],
    ],
    foeFaces: [
      [TOSSED, 'cool'],
      [IN + 4, 'terror'],
      [TURNS[0] - 12, 'cool'],
      [TURNS[1], 'terror'],
      [TURNS[2], 'hurt'],
      [UNDER, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.1, orbit: -0.3, on: 0.4, h: 230, to: { zoom: 1.25, orbit: -0.15 } },
      {
        at: LANDS - 14,
        zoom: 1.05,
        orbit: 0.3,
        on: 1,
        h: 200,
        rise: -130,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.15 },
      },
      { at: IN - 7, zoom: 1.3, orbit: 0.4, on: 1, h: 300, rise: 60, cut: true, ease: 0.4, to: { zoom: 1.5 } },
      // so far, so good
      {
        at: IN + 14,
        zoom: 3.3,
        orbit: -0.3,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.8 },
      },
      {
        at: TURNS[0] - 13,
        zoom: 1.35,
        orbit: 0.45,
        on: 0.25,
        h: 265,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.5, orbit: 0.3 },
      },
      // what comes out
      {
        at: TURNS[1] - 4,
        zoom: 1.9,
        orbit: -0.4,
        on: 1,
        h: 110,
        ahead: 150,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.1, orbit: -0.2 },
      },
      {
        at: TURNS[3] - 5,
        zoom: 2.4,
        orbit: 0.3,
        on: 1,
        look: 'head',
        h: 10,
        rise: 90,
        cut: true,
        ease: 0.5,
        to: { zoom: 2.8 },
      },
      {
        at: TURNS[5] - 3,
        zoom: 1.25,
        orbit: 0.2,
        on: 0.9,
        h: 220,
        rise: 120,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.4, orbit: 0 },
      },
      {
        at: ROUND + 1,
        zoom: 1.15,
        orbit: -0.3,
        on: 0.55,
        h: 220,
        cut: true,
        to: { zoom: 1.25, orbit: -0.1 },
      },
      {
        at: STUCK[1] - 2,
        zoom: 1.9,
        orbit: -0.45,
        on: 1,
        h: 150,
        ahead: 110,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.2 },
      },
      {
        at: POPS + 1,
        zoom: 1.2,
        orbit: 0.2,
        on: 0.45,
        h: 220,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.3, on: 0.1 },
      },
      {
        at: LUNCH - 4,
        zoom: 1.45,
        orbit: -0.3,
        on: 0,
        h: 270,
        ahead: -90,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.7, orbit: -0.1 },
      },
      // well, hello
      {
        at: SLURPED + 2,
        zoom: 1.7,
        orbit: 0.25,
        on: 0,
        h: 250,
        ahead: -130,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.9 },
      },
      {
        at: SLURPED + 34,
        zoom: 1.2,
        orbit: -0.15,
        on: 0.15,
        h: 230,
        rise: -90,
        cut: true,
        ease: 0.4,
        to: { orbit: 0.1, zoom: 1.3 },
      },
    ],
    cues: [
      [
        TOSSED,
        (q) => {
          q.blow('flesh', 0.5, [
            ['thud', 1],
            ['stretch', 0.8],
            ['crack', 0.7, 0.01],
          ]);
          q.cry('foe', 'yell');
          q.wave(q.gut, 0.8);
        },
      ],
      [LANDS - 14, (q) => q.snd.play([['whoosh', 0.8]])],
      [
        LANDS,
        (q) => {
          q.snd.play([
            ['clang', 1],
            ['sub', 1],
            ['shatter', 0.5, 0.02],
          ]);
          thump(q, q.gut.x, 1);
          q.shake(26);
        },
      ],
      [IN - 20, (q) => q.cry('foe', 'scream')],
      [
        IN,
        (q) => {
          q.blow(
            'flesh',
            0.4,
            [
              ['clang', 0.8],
              ['squish', 1, 0.02],
              ['thud', 0.8],
            ],
            { x: q.gut.x, y: -RIM },
          );
          q.cry('foe', null);
          q.snd.hush(0.5);
        },
      ],
      [IN + 8, (q) => q.cry('foe', 'laugh')],
      [TURNS[0] - 12, (q) => q.snd.play([['winch', 0.7]])],
      build(TURNS[0] - 8, UNDER),
      ...times(TURNS, (q, i) => {
        const at = { x: q.gut.x, y: -RIM + 10 };
        q.blow(
          i % 2 ? 'bone' : 'flesh',
          0.35 + i * 0.07,
          (
            [
              [
                ['grind', 1],
                ['crunch', 1, 0.03],
              ],
              [
                ['grind', 1],
                ['snap', 1, 0.02],
                ['squish', 0.8, 0.05],
              ],
              [
                ['grind', 1],
                ['crack', 1, 0.02],
                ['gush', 0.7, 0.04],
              ],
            ] as Layer[][]
          )[i % 3],
          at,
        );
        if (i < 6 && i % 2 === 0) q.cry('foe', (['scream', 'shriek', 'gurgle'] as const)[i / 2]);
        for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 12 + i * 2, 0.8, 1.6);
        q.fx.gore.spill(at.x, at.y - 10, i % 2 ? 1 : -1, 2, 1.1, [
          (['bone', 'kidney', 'liver', 'stomach', 'lung', 'ribs', 'heart'] as const)[i],
          'meat',
        ]);
        // and out at the other end
        q.snd.play([['squirt', 0.6, 0.12]]);
        q.fx.blood(q.gut.x + q.dir * MOUTH.x, -MOUTH.y, q.dir, 8, 0.5, 1);
      }),
      ...times([99, 114, 127, 139, 149, 159], (q) =>
        q.snd.play([
          ['winch', 0.5],
          ['chew', 0.6],
        ]),
      ),
      [
        UNDER,
        (q) => {
          const at = { x: q.gut.x, y: -RIM };
          q.cry('foe', null);
          q.blow(
            'bone',
            1,
            [
              ['grind', 1],
              ['crunch', 1],
              ['skull', 1, 0.02],
              ['sub', 1],
              ['gush', 1, 0.05],
            ],
            at,
          );
          erupt(q, at, 0.75);
          q.fx.gore.spill(at.x, at.y, q.dir, 7, 1.5, [
            'eye',
            'tooth',
            'tooth',
            'bone',
            'meat',
            'heart',
            'strip',
          ]);
          q.fx.gutSpill(at.x, at.y, q.dir, 1);
        },
      ],
      [ROUND + 6, (q) => q.snd.play([['slide', 0.7]])],
      ...times(STUCK, (q, i) => {
        q.snd.play([['stretch', 0.8 + i * 0.1]]);
        q.cry('own', i === 2 ? 'yell' : 'effort');
        q.shake(5 + i * 3);
      }),
      [
        POPS,
        (q) => {
          const at = { x: q.gut.x + q.dir * MOUTH.x, y: -MOUTH.y };
          q.blow(
            'flesh',
            0.7,
            [
              ['pop', 1],
              ['squirt', 1, 0.01],
              ['splat', 0.8, 0.03],
            ],
            at,
          );
          q.fx.gore.spill(at.x, at.y, q.dir, 4, 1.2, ['eye', 'tooth', 'meat', 'strip']);
        },
      ],
      ...times(SIPS, (q, i) =>
        q.snd.play([
          ['slurp', 1],
          [i % 2 ? 'snap' : 'chew', 0.7, 0.06],
          ['gulp', 0.6, 0.12],
        ]),
      ),
      [
        SLURPED,
        (q) => (
          q.snd.play([
            ['knock', 1],
            ['squish', 0.8, 0.02],
          ]),
          q.shake(5)
        ),
      ],
      [SLURPED + 24, (q) => q.cry('own', 'burp')],
      [SLURPED + 40, (q) => q.snd.play([['chew', 0.7]])],
    ],
  },
};

export const cuts: Cuts = () => ({ first: haloCut, second: spareRibs, secret: wurst });
