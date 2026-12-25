// SAWN IN HALF: a classic. There is no trick to it. Then the one with the endless scarves.
// HAND PUPPET: up through the back, and a few words from tonight's guest.
// BALLOON ANIMAL: not made of balloon.
import type { Layer } from '../audio.ts';
import { severed } from '../gore.ts';
import type { Encore, Fatality } from '../moves.ts';
import type { Pose } from '../poses.ts';
import type { Place } from '../shown.ts';
import { between, build, FLOORED, LIMP, palm, type Cut, type Prop, snaps } from '../ultimates/show.ts';
import type { Cuts } from './index.ts';
import { erupt, give, guts, organ, ramp, thump, times, type Attacks } from './kit.ts';

/** Of the first one: every stroke, and the last. */
const STROKES = [62, 73, 84, 95, 106, 117, 128],
  HALF = 146,
  /** The saw goes over a shoulder, the things that come out of the lower half, and what is left of it takes a bow. */
  TOSS = 160,
  PULLS = [186, 198, 210, 222, 234, 246],
  FLING = 258,
  CURTAIN = 270;
/** Behind them, in, and the show. */
const GONE = 26,
  IN = 62,
  WORDS = [118, 132, 146, 166, 178, 190],
  BOWS = 214,
  DROP = 256;
const POKE = 24,
  REACH = 52,
  YANK = 84,
  TWISTS = [112, 128, 144, 160, 176],
  TADA = 200,
  BARKS = [226, 242, 268, 280];

export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'HAND PUPPET',
    room: [220, 220],
    own: [
      { at: 0, x: -110 },
      { at: 12, x: -110 },
      { at: GONE, x: 128, blink: true, behind: true },
      { at: 52, x: 118, behind: true },
      { at: IN, x: 74, behind: true },
      { at: DROP, x: 74, behind: true },
      { at: DROP + 14, x: 96, behind: true },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: IN, x: 0 },
      { at: IN + 6, x: -8, y: -18, rot: 0 },
      { at: 96, x: 0, y: -34 },
      { at: DROP - 4, x: 0, y: -30 },
      { at: DROP + 10, x: -30, rot: 90, slam: true },
    ],
    hits: [],
    kill: { at: IN, style: 'stays', stop: 18 },
    end: 330,
  },
  secret: {
    name: 'BALLOON ANIMAL',
    room: [230, 220],
    own: [
      { at: 0, x: -112 },
      { at: YANK, x: -112 },
      { at: YANK + 18, x: -180 },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: YANK, x: 0 },
      { at: YANK + 26, x: 30, rot: 90, slam: true },
    ],
    hits: [{ at: POKE, dmg: 4, y: -190, gore: 2, kind: 'slash', stop: 6 }],
    kill: { at: YANK, style: 'stays', stop: 14 },
    end: 340,
  },
};

const LEGS = [-14, -16, 18, 0, 0, 0],
  taDa: Pose = [-12, -20, 128, 150, 118, 140, ...LEGS],
  wag: Pose = [4, 10, 74, 150, -34, 70, ...LEGS],
  behind: Pose = [6, -8, 30, 110, 110, 160, -26, -40, 34, -6, 0, 0],
  drawBack: Pose = [-14, -4, -80, 20, 60, 120, -30, -46, 38, -14, 0, 0],
  thrust: Pose = [22, -10, 84, 104, 40, 110, -40, -54, 56, -4, 0, 0],
  operate: Pose = [4, 6, 78, 122, 30, 116, -20, -28, 28, -4, 0, 0],
  peek: Pose = [14, -16, 78, 122, -20, 60, -22, -32, 32, -4, 0, 0],
  bow: Pose = [58, 16, 34, 84, -100, -70, -10, -18, 26, 2, 0, 0],
  jab: Pose = [26, -4, 80, 88, -40, 40, -36, -52, 50, -2, 0, 0],
  rummage: Pose = [30, 4, 66, 88, 50, 80, -34, -50, 50, -4, 0, 0],
  yank: Pose = [-26, -14, 74, 146, 66, 138, -34, -30, 30, -20, 0, 0],
  twist = (k: number): Pose => [6, 8, 52 + k * 16, 118 - k * 12, 62 - k * 16, 112 + k * 12, ...LEGS],
  puff: Pose = [10, 0, 66, 146, 58, 138, ...LEGS],
  held: Pose = [-4, -8, 70, 112, 20, 70, ...LEGS];
/** A puppet's arms go up from the shoulder, and hang from the elbow. */
const say = (k: number): Pose => [
    k * 7,
    -10 - k * 16,
    96 + k * 44,
    30 + k * 60,
    -20 - k * 30,
    20,
    2,
    -12,
    -8,
    -20,
    0,
    0,
  ],
  wave = (k: number): Pose => [-4, -8, 146, 176 + k * 34, -10, 16, 2, -12, -8, -20, 0, 0],
  curtsy: Pose = [54, 30, 20, 60, -90, -60, 14, -20, -6, -26, 0, 0];

const belly = ({ hip, chest }: Prop['foe']['j']) => between(hip, chest, 0.45);

const puppet: Cut = {
  dye: [0.5, 0.95, 0.75],
  wash: 0.55,
  kal: 0.2,
  act: {
    poses: [
      [12, wag, 0.25],
      [GONE, taDa, 0.4],
      [44, behind, 0.3],
      [IN - 4, drawBack, 0.3],
      [IN + 24, thrust, 0.9],
      ...WORDS.flatMap((at): [number, Pose, number][] => [
        [at, operate, 0.3],
        [at + 7, peek, 0.35],
      ]),
      [BOWS, operate, 0.2],
      [DROP - 6, bow, 0.16],
      [DROP + 16, drawBack, 0.6],
      [345, taDa, 0.14],
    ],
    foe: [
      [GONE, LIMP, 0.3],
      [IN, [-2, -4, 20, 60, 30, 70, 2, -12, -8, -20, 0, 0], 0.2],
      [96, [-30, -40, -100, -120, 100, 130, 24, -10, -20, -50, 0, 0], 0.7],
      [WORDS[0] - 4, LIMP, 0.3],
      ...WORDS.slice(0, 3).flatMap((at): [number, Pose, number][] => [
        [at + 7, say(1), 0.45],
        [at + 13, say(0), 0.4],
      ]),
      ...WORDS.slice(3).flatMap((at): [number, Pose, number][] => [
        [at + 6, wave(1), 0.45],
        [at + 12, wave(-0.4), 0.45],
      ]),
      [DROP - 4, curtsy, 0.16],
      [345, FLOORED, 0.3],
    ],
    faces: [
      [12, 'smug'],
      [IN - 6, 'cool'],
      [IN + 30, 'rage'],
      [345, 'smug'],
    ],
    foeFaces: [
      [GONE, 'hurt'],
      // where did they go?
      [46, 'cool'],
      [IN + 30, 'terror'],
      ...WORDS.flatMap((at): [number, 'dead' | 'yawn'][] => [
        [at, 'dead'],
        [at + 7, 'yawn'],
      ]),
      [345, 'dead'],
    ],
    shots: [
      { at: 0, zoom: 1.3, orbit: 0.3, on: 0.3, h: 240, to: { zoom: 1.5, orbit: 0.15 } },
      {
        at: GONE - 2,
        zoom: 3.6,
        orbit: -0.4,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 4.2 },
      },
      {
        at: 48,
        zoom: 1.6,
        orbit: -0.3,
        on: 0.7,
        h: 220,
        rise: -110,
        cut: true,
        ease: 0.3,
        to: { zoom: 1.8 },
      },
      {
        at: IN + 12,
        zoom: 2.3,
        orbit: -0.75,
        on: 1,
        look: 'belly',
        h: 26,
        cut: true,
        ease: 0.5,
        to: { zoom: 2.9, orbit: -0.5 },
      },
      { at: 98, zoom: 1.75, orbit: -0.35, on: 0.7, h: 240, cut: true, to: { zoom: 2 } },
      {
        at: WORDS[1] - 2,
        zoom: 3.6,
        orbit: -0.35,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 4 },
      },
      {
        at: WORDS[3] - 2,
        zoom: 1.5,
        orbit: -0.1,
        on: 0.6,
        h: 230,
        cut: true,
        to: { orbit: -0.4, zoom: 1.7 },
      },
      { at: BOWS, zoom: 1.15, orbit: 0, on: 0.6, h: 210, cut: true, to: { zoom: 1.3 } },
      {
        at: DROP + 20,
        zoom: 1.6,
        orbit: -0.35,
        on: 0,
        h: 220,
        rise: -120,
        cut: true,
        to: { orbit: 0, zoom: 1.9 },
      },
    ],
    cues: [
      [12, (q) => q.cry('own', 'laugh')],
      [
        GONE,
        (q) => (
          q.snd.play([
            ['whoosh', 0.8],
            ['click', 0.7],
          ]),
          q.fx.mist(q.own.j.hip.x, q.own.j.hip.y, 9, 1)
        ),
      ],
      [38, (q) => (q.snd.hush(0.5), q.cry('foe', 'gasp'))],
      build(42, IN),
      [
        IN,
        (q) => {
          q.blow('flesh', 1, [
            ['stab', 1],
            ['spine', 1, 0.01],
            ['rip', 1, 0.03],
            ['sub', 1],
            ['slurp', 0.8, 0.12],
          ]);
          erupt(q, { x: q.gut.x - q.dir * 24, y: q.gut.y }, 0.55);
          q.fx.gore.spill(q.gut.x - q.dir * 30, q.gut.y, -q.dir, 8, 1.3, [
            'liver',
            'kidney',
            'stomach',
            'strip',
            'meat',
            'bone',
            'strip',
            'heart',
          ]);
          q.hang();
          q.cry('foe', 'shriek');
        },
      ],
      // up past the ribs, one at a time
      ...times([76, 84, 92], (q, i) =>
        give(
          q,
          between(q.foe.j.hip, q.foe.j.head, 0.4 + i * 0.2),
          0.3 + i * 0.12,
          (
            [
              [
                ['squish', 0.9],
                ['crack', 0.7],
              ],
              [
                ['crunch', 0.9],
                ['slurp', 0.6],
              ],
              [
                ['snap', 1],
                ['gulp', 0.7, 0.03],
              ],
            ] as Layer[][]
          )[i],
        ),
      ),
      [98, (q) => q.cry('foe', 'gurgle')],
      [110, (q) => q.cry('foe', null)],
      // it has something to say, in somebody else's voice
      ...times(WORDS, (q, i) => {
        q.snd.play([[i % 2 ? 'squish' : 'click', 0.5]]);
        q.cry('own', i % 3 === 2 ? 'laugh' : 'effort');
      }),
      [BOWS + 8, (q) => q.snd.cheer()],
      [
        DROP,
        (q) => (
          q.snd.play([
            ['slurp', 1],
            ['pop', 0.8, 0.1],
          ]),
          q.fx.blood(q.gut.x, q.gut.y, -q.dir, 30, 0.8, 1.6)
        ),
      ],
      [
        DROP + 10,
        (q) => {
          q.blow(
            'blunt',
            0.45,
            [
              ['fall', 1],
              ['wet', 0.8, 0.02],
            ],
            { x: q.gut.x, y: -20 },
          );
          thump(q, q.gut.x, 0.6);
        },
      ],
      [DROP + 34, (q) => q.cry('own', 'laugh')],
    ],
  },
  each(q, n) {
    if (n > IN && n < DROP && n % 6 === 0)
      q.fx.blood(q.gut.x - q.dir * 18, q.gut.y + 20, n % 12 ? 1 : -1, 4, 0.35, 0.8);
  },
  // what came out of the front
  draw(c, { foe, n, t }) {
    if (n < IN) return;
    const gut = belly(foe.j),
      down = ramp(n, DROP, DROP + 10);
    for (const [x, l, z] of [
      [-10, 66, 30],
      [6, 92, 34],
      [14, 48, 28],
    ])
      guts(
        c,
        Array.from({ length: 8 }, (_, i) => ({
          x: gut.x + x + Math.sin(i * 0.9 + t * 0.1 + x) * 6 + (i / 7) * l * down,
          y: gut.y + 12 + (i / 7) * l * (1 - down),
          z,
        })),
        11,
      );
  },
};

/** A dog, in the one line that a balloon allows: how far along it each twist gets, nose to tail. */
const DOG: [number, number, number][] = [
    // snout, both ears, neck
    ...([
      [96, -44, 0],
      [78, -50, 0],
      [60, -54, 0],
      [40, -78, 9],
      [24, -84, 12],
      [30, -66, 11],
      [54, -54, 4],
    ] as const),
    ...([
      [42, -78, -9],
      [28, -88, -12],
      [34, -68, -11],
      [56, -52, -3],
      [52, -26, 0],
      [42, -2, 2],
    ] as const),
    // front legs
    ...([
      [40, 26, 12],
      [44, 54, 13],
      [35, 54, 13],
      [34, 26, 11],
      [38, 0, 0],
    ] as const),
    ...([
      [46, 26, -12],
      [51, 54, -13],
      [42, 54, -13],
      [40, 26, -11],
      [36, -2, 0],
    ] as const),
    // back, back legs, tail
    ...([
      [14, -6, 0],
      [-14, -6, 0],
      [-36, -1, 2],
    ] as const),
    ...([
      [-42, 26, 12],
      [-38, 54, 13],
      [-47, 54, 13],
      [-48, 26, 11],
      [-38, 0, 0],
    ] as const),
    ...([
      [-36, 26, -12],
      [-31, 54, -13],
      [-40, 54, -13],
      [-42, 26, -11],
      [-42, -2, 0],
    ] as const),
    ...([
      [-54, -20, 0],
      [-52, -46, 0],
    ] as const),
  ].map(([x, y, z]) => [x, y, z]),
  /** Points of it there are after each twist. */
  DONE = [7, 13, 23, 36, DOG.length];

const balloon = (A: Attacks): Cut => ({
  dye: [1.0, 0.9, 0.7],
  wash: 0.35,
  kal: 0.25,
  act: {
    poses: [
      [POKE - 8, wag, 0.25],
      [POKE - 2, A.lp.wind, 0.6],
      [POKE + 14, jab, 0.9],
      [REACH, drawBack, 0.25],
      [YANK - 2, rummage, 0.35],
      [YANK + 24, yank, 0.85],
      ...TWISTS.flatMap((at, i): [number, Pose, number][] => [
        [at - 3, twist(i % 2 ? -1 : 1), 0.4],
        [at + 6, twist(i % 2 ? 1 : -1), 0.6],
      ]),
      [TADA - 4, puff, 0.25],
      [BARKS[0], taDa, 0.3],
      [355, held, 0.14],
    ],
    foe: [
      [POKE, LIMP, 0.3],
      [REACH, [18, 20, 30, 70, 24, 64, 6, -16, -8, -26, 0, 0], 0.4],
      [YANK, [-10, 46, 24, 80, 18, 70, 6, -14, -8, -24, 0, 0], 0.3],
      [YANK + 16, [40, 10, 70, 90, 60, 84, 20, -30, -6, -40, 0, 0], 0.7],
      [355, FLOORED, 0.3],
    ],
    faces: [
      [POKE - 4, 'smug'],
      [YANK - 4, 'cool'],
      [YANK + 20, 'rage'],
      [TADA - 20, 'cool'],
      [TADA, 'strain'],
      [355, 'smug'],
    ],
    foeFaces: [
      [POKE, 'cool'],
      [REACH, 'hurt'],
      [YANK, 'terror'],
      [355, 'dead'],
    ],
    shots: [
      { at: 0, zoom: 1.35, orbit: 0.3, on: 0.4, h: 230, to: { zoom: 1.5, orbit: 0.2 } },
      {
        at: POKE + 10,
        zoom: 3.6,
        orbit: -0.4,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 4.2 },
      },
      {
        at: REACH,
        zoom: 2.5,
        orbit: 0.35,
        on: 0.9,
        h: 175,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.9, orbit: 0.15 },
      },
      { at: YANK - 5, zoom: 1.4, orbit: 0.15, on: 0.5, h: 200, cut: true, ease: 0.3, to: { zoom: 1.25 } },
      {
        at: TWISTS[0] - 6,
        zoom: 2.5,
        orbit: 0.35,
        on: 0,
        h: 235,
        ahead: 34,
        cut: true,
        to: { zoom: 3, orbit: 0.1 },
      },
      {
        at: TWISTS[3],
        zoom: 3.6,
        orbit: 0.4,
        on: 0,
        look: 'head',
        h: -14,
        ahead: 10,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.8 },
      },
      { at: TADA, zoom: 1.6, orbit: 0.3, on: 0, h: 280, rise: -140, cut: true, to: { orbit: 0, zoom: 1.8 } },
      {
        at: BARKS[1] + 4,
        zoom: 1.45,
        orbit: 0.25,
        on: 0,
        h: 190,
        ahead: 80,
        cut: true,
        to: { zoom: 1.6, ahead: 120 },
      },
      { at: 300, zoom: 1.2, orbit: -0.1, on: 0.4, h: 180, cut: true, to: { zoom: 1.35 } },
    ],
    cues: [
      [
        POKE,
        (q) => {
          q.blow('blade', 0.35, [
            ['pop', 0.9],
            ['stab', 0.7, 0.02],
          ]);
          q.cry('foe', 'grunt');
        },
      ],
      [
        REACH,
        (q) => (
          q.snd.play([
            ['squish', 1],
            ['slurp', 0.7, 0.1],
          ]),
          q.cry('foe', 'gasp')
        ),
      ],
      ...times([60, 68], (q, i) =>
        give(
          q,
          q.gut,
          0.3 + i * 0.15,
          i
            ? [
                ['stretch', 0.8],
                ['wet', 0.8],
              ]
            : [
                ['squish', 0.9],
                ['gulp', 0.6],
              ],
        ),
      ),
      build(56, YANK),
      [
        YANK,
        (q) => {
          q.cry('foe', 'shriek');
          q.blow('flesh', 1, [
            ['rope', 0.8],
            ['rip', 1, 0.02],
            ['slurp', 1, 0.04],
            ['sub', 1],
            ['gush', 1, 0.08],
            ['pop', 0.7, 0.14],
          ]);
          erupt(q, q.gut, 0.6);
          q.fx.gore.spill(q.gut.x, q.gut.y, -q.dir, 7, 1.2, [
            'strip',
            'strip',
            'kidney',
            'stomach',
            'liver',
            'strip',
            'meat',
          ]);
        },
      ],
      [YANK + 18, (q) => q.cry('foe', null)],
      [
        YANK + 26,
        (q) => {
          q.blow(
            'blunt',
            0.4,
            [
              ['fall', 1],
              ['squish', 0.7, 0.03],
            ],
            { x: q.gut.x, y: -20 },
          );
          thump(q, q.gut.x, 0.5);
        },
      ],
      ...times(TWISTS, (q, i) => {
        q.snd.play([
          ['stretch', 0.9],
          [i % 2 ? 'squish' : 'wet', 0.6, 0.05],
        ]);
        const at = palm(q.own);
        q.fx.blood(at.x, at.y, i % 2 ? 1 : -1, 8, 0.5, 1.4);
      }),
      [TADA - 14, (q) => q.snd.play([['balloon', 0.7]])],
      [TADA, (q) => (q.snd.play([['fanfare', 0.8]]), q.snd.cheer())],
      ...times(BARKS, (q) => q.snd.play([['honk', 0.5]])),
      [300, (q) => q.cry('own', 'laugh')],
    ],
  },
  draw(c, { own, foe, n, t, dir }) {
    if (n < YANK) {
      // both hands are in there up to the wrist
      if (n > REACH + 6) {
        const gut = belly(foe.j),
          k = ramp(n, REACH + 6, YANK);
        for (const s of [-1, 1])
          guts(
            c,
            Array.from({ length: 6 }, (_, i) => ({
              x: gut.x - dir * (14 + i * 5 * k),
              y: gut.y + 6 + Math.sin(i * 1.4 + t * 0.3) * 6 * s,
              z: 26 + s * 7,
            })),
            11,
          );
      }
      return;
    }
    const a = palm(own),
      b = palm(own, true),
      mid: Place = {
        x: (a.x + b.x) / 2 + dir * 8,
        y: (a.y + b.y) / 2 - 8,
        z: ((a.z ?? 0) + (b.z ?? 0)) / 2 + 12,
      },
      made = TWISTS.filter((at) => n >= at).length;
    // the rest of it still runs from them to whoever it belonged to
    if (n < TADA - 14) {
      const gut = belly(foe.j),
        left = 1 - ramp(n, TADA - 40, TADA - 14);
      guts(
        c,
        Array.from({ length: 16 }, (_, i) => {
          const k = (i / 15) * left,
            sag = Math.sin((i / 15) * Math.PI) * (40 + ramp(n, YANK, YANK + 30) * 90);
          return {
            x: mid.x + (gut.x - mid.x) * k,
            y: Math.min(-7, mid.y + (gut.y - mid.y) * k + sag * left) + Math.sin(i * 1.7 + t * 0.12) * 5,
            z: 24 + Math.sin(i * 2.1) * 7,
          };
        }),
        13,
      );
      if (left < 0.05) return;
    }
    if (!made) return;
    // on its own feet in the end, and off
    const off = ramp(n, BARKS[1] + 6, BARKS[1] + 26),
      hop = off >= 1 ? Math.abs(Math.sin((n - BARKS[1]) * 0.24)) * 26 : 0,
      s = 1 + 0.4 * ramp(n, TADA - 12, TADA),
      x = mid.x + dir * (off * 60 + Math.max(0, n - BARKS[1] - 26) * 1.5),
      y = mid.y * (1 - off) + (-62 * s - hop) * off - Math.sin(off * Math.PI) * 40,
      lean = (off < 1 ? 0.12 : Math.sin(n * 0.24) * 0.14) * dir;
    // while it is being made, the newest part is the one in their hands
    const done = DOG.slice(0, DONE[made - 1]),
      [hx, hy] = done[done.length - 1].map((v) => v * (1 - ramp(n, TADA - 24, TADA - 8)));
    guts(
      c,
      done.map(([px, py, pz]) => ({
        x: x + ((px - hx) * dir * Math.cos(lean) - (py - hy) * Math.sin(lean)) * s,
        y: y + ((py - hy) * Math.cos(lean) + (px - hx) * dir * Math.sin(lean)) * s,
        z: (mid.z ?? 0) + 10 + pz * s,
      })),
      9 * s,
    );
    // it can see
    for (const z of [1, -1])
      organ(
        c,
        'eye',
        { x: x + dir * (64 - hx) * s, y: y - (62 + hy) * s, z: (mid.z ?? 0) + 10 + z * 8 * s },
        0.6,
      );
  },
});

export const cuts: Cuts = (A) => ({
  first: {
    dye: [0.4, 0.95, 0.78],
    wash: 0.5,
    kal: 0.35,
    set({ own, foe, n, dir }) {
      if (n < 38 || n > TOSS + 36) return [];
      const at = between(foe.j.hip, foe.j.chest, 0.28),
        hand = palm(own),
        // laid against them, and carried off afterwards
        k = ramp(n, 46, 57) * (1 - ramp(n, HALF + 3, TOSS - 2)),
        off = Math.max(0, n - TOSS);
      // end over end, up and away behind them
      if (off)
        return [
          {
            id: 'saw',
            x: own.j.head.x - dir * (20 + off * 21),
            y: own.j.head.y - 60 - off * 20 + off * off * 0.3,
            z: -off * 26,
            ry: dir > 0 ? 0 : Math.PI,
            rz: 1.4 + off * 0.42,
          },
        ];
      return [
        {
          id: 'saw',
          x: hand.x,
          y: hand.y + (at.y - hand.y) * k,
          z: hand.z * (1 - k) + 4 * k,
          ry: dir > 0 ? 0 : Math.PI,
          rx: -1.45 * k,
          rz: 0.55 * (1 - k),
        },
      ];
    },
    each(q, n) {
      if (n >= STROKES[0] && n < HALF && n % 3 === 0) {
        const at = between(q.foe.j.hip, q.foe.j.chest, 0.28);
        q.fx.blood(at.x, at.y, n % 2 ? 1 : -1, 5, 0.6, 1);
      }
      // the lower half stays for the rest of the show
      if (n > HALF && n < CURTAIN)
        for (const p of q.fx.gore.pieces)
          if (severed(p) && p.wait > 0) {
            p.wait = Math.max(p.wait, 2);
            p.vx = q.dir * 5;
            p.spin.setZ(q.dir * -0.13);
          }
      if (n > PULLS[0] && n < FLING && n % 5 === 0)
        q.fx.blood(q.foe.j.hip.x, q.foe.j.hip.y - 26, n % 2 ? 1 : -1, 3, 0.35, 0.8);
    },
    // one long one, with a surprise knotted into it every so often
    draw(c, { own, foe, n, t, dir }) {
      if (n < PULLS[0] - 4 || n >= FLING) return;
      const from = { x: foe.j.hip.x, y: foe.j.hip.y - 24, z: 8 },
        [a, b] = [palm(own), palm(own, true)],
        out = ramp(n, PULLS[0], FLING),
        pile = { x: own.j.hip.x + dir * 34, z: 40 },
        way: Place[] = [
          from,
          { x: (from.x + a.x) / 2, y: Math.min(from.y, a.y) - 14, z: 20 },
          a,
          { ...b, z: (b.z ?? 0) + 14 },
        ],
        // and then down to the floor, and round and round there
        drop = Math.min(1, out * 2.2);
      for (let i = 1; i <= 5; i++) {
        const k = (i / 5) * drop;
        way.push({
          x: b.x + (pile.x - b.x) * k + Math.sin(i * 1.7 + t * 0.14) * 7,
          y: b.y + (-8 - b.y) * k,
          z: 30 + 10 * k,
        });
      }
      const coils = Math.floor(ramp(out, 0.45, 1) * 16);
      for (let i = 1; i <= coils; i++)
        way.push({
          x: pile.x + Math.cos(i * 1.15) * (16 + i * 2),
          y: -8 - (i % 3) * 5,
          z: pile.z + Math.sin(i * 1.15) * (12 + i),
        });
      guts(c, way, 13);
      PULLS.forEach((at, i) => {
        // each comes out of the body, passes through both hands and ends up on the pile
        const k = (n - at) / 34;
        if (k < 0) return;
        const s = Math.min(8, k * 4 + 0.4),
          j = Math.floor(s),
          p = way[Math.min(j, way.length - 1)],
          q = way[Math.min(j + 1, way.length - 1)];
        organ(
          c,
          (['heart', 'eye', 'kidney', 'stomach', 'eye', 'liver'] as const)[i],
          { x: p.x + (q.x - p.x) * (s - j), y: p.y + (q.y - p.y) * (s - j) + 6, z: (p.z ?? 0) + 12 },
          i === 1 || i === 4 ? 0.9 : 0.8,
          i + t * 0.02,
        );
      });
    },
    act: {
      poses: [],
      foeFaces: [
        [30, 'hurt'],
        [44, 'cool'],
        [HALF, 'terror'],
      ],
      faces: [
        [58, 'smug'],
        [HALF - 6, 'strain'],
        [TOSS + 12, 'rage'],
        [PULLS[2], 'smug'],
        [PULLS[4], 'cool'],
        [FLING, 'smug'],
        [CURTAIN + 12, 'rage'],
        [360, 'smug'],
      ],
      shots: [
        { at: 0, zoom: 1.25, orbit: -0.3, on: 0.5, h: 230, to: { zoom: 1.4, orbit: -0.15 } },
        // a look at the instrument
        {
          at: 38,
          zoom: 1.8,
          orbit: 0.4,
          on: 0.2,
          h: 230,
          rise: -120,
          cut: true,
          to: { orbit: 0.25, zoom: 2 },
        },
        {
          at: 58,
          zoom: 2.3,
          orbit: 0.3,
          on: 0.9,
          h: 170,
          cut: true,
          ease: 0.3,
          to: { zoom: 2.8, orbit: 0.1 },
        },
        {
          at: 80,
          zoom: 3.7,
          orbit: -0.4,
          on: 1,
          look: 'head',
          h: -8,
          cut: true,
          ease: 0.5,
          to: { zoom: 4.4, roll: 0.06 },
        },
        {
          at: 101,
          zoom: 1.7,
          orbit: -0.6,
          on: 0.8,
          h: 170,
          rise: 160,
          cut: true,
          to: { orbit: -0.3, zoom: 2 },
        },
        { at: 121, zoom: 3.6, orbit: 0.4, on: 0, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4 } },
        { at: HALF - 7, zoom: 1.3, orbit: 0.12, on: 0.7, h: 200, cut: true, ease: 0.2, to: { zoom: 1.12 } },
        {
          at: TOSS + 16,
          zoom: 1.75,
          orbit: 0.35,
          on: 0.55,
          h: 190,
          cut: true,
          ease: 0.4,
          to: { zoom: 2.1, orbit: 0.15 },
        },
        {
          at: PULLS[3] - 2,
          zoom: 1.9,
          orbit: -0.4,
          on: 0.4,
          h: 165,
          rise: -90,
          cut: true,
          ease: 0.4,
          to: { zoom: 2.2, orbit: -0.2 },
        },
        {
          at: FLING - 4,
          zoom: 1.2,
          orbit: 0.2,
          on: 0.5,
          h: 230,
          rise: -120,
          cut: true,
          to: { orbit: -0.05, zoom: 1.35 },
        },
      ],
      cues: [
        [
          30,
          (q) => {
            q.blow(
              'bone',
              0.4,
              [
                ['smack', 1],
                ['honk', 0.6, 0.02],
                ['teeth', 0.7, 0.05],
              ],
              q.foe.j.head,
            );
            q.cry('foe', 'yell');
          },
        ],
        [40, (q) => (q.snd.play([['clang', 0.6]]), q.snd.hush(0.4))],
        [50, (q) => q.cry('foe', 'plea')],
        snaps(STROKES[5], 'spine', { hold: 10 }),
        // skin, then what is under it, then what is under that
        ...times(STROKES, (q, i) => {
          const mixes: Layer[][] = [
            [
              ['shred', 0.9],
              ['wet', 0.6],
            ],
            [
              ['saw', 0.7],
              ['rip', 0.7],
            ],
            [
              ['shred', 0.8],
              ['squish', 1],
            ],
            [
              ['saw', 0.8],
              ['gush', 0.7],
            ],
            [
              ['grind', 0.9],
              ['wet', 0.8],
            ],
            [
              ['grind', 1],
              ['spine', 1],
              ['crack', 0.8],
            ],
            [
              ['saw', 0.8],
              ['grind', 1],
              ['splat', 0.5],
            ],
          ];
          q.blow(
            i > 3 ? 'bone' : 'flesh',
            0.35 + i * 0.07,
            mixes[i],
            between(q.foe.j.hip, q.foe.j.chest, 0.28),
          );
          if (i % 2 === 0) q.cry('foe', (['scream', 'shriek', 'choke', 'gurgle'] as const)[i / 2]);
          if (i === 3) q.hang();
          if (i > 1)
            q.fx.gore.spill(q.gut.x, q.gut.y, i % 2 ? 1 : -1, 2, 0.9, ['strip', 'meat', 'bone', 'kidney']);
        }),
        build(STROKES[6] + 1, HALF),
        [
          HALF,
          (q) => {
            q.cry('foe', null);
            q.blow('steel', 1, [
              ['cleave', 1],
              ['spine', 1, 0.02],
              ['sub', 1],
              ['squish', 0.9, 0.05],
              ['splat', 1, 0.08],
            ]);
            erupt(q, q.gut, 0.7);
            q.fx.gore.spill(q.gut.x, q.gut.y, 1, 9, 1.2, [
              'strip',
              'strip',
              'liver',
              'stomach',
              'kidney',
              'spine',
              'strip',
              'meat',
              'kidney',
            ]);
          },
        ],
        [TOSS, (q) => q.snd.play([['whoosh', 1]])],
        // it comes down somewhere, on somebody's things
        [
          TOSS + 44,
          (q) =>
            q.snd.play([
              ['clang', 0.5],
              ['crunch', 0.3, 0.05],
            ]),
        ],
        ...times(PULLS, (q, i) => {
          const at = { x: q.foe.j.hip.x, y: q.foe.j.hip.y - 26 };
          q.blow(
            'flesh',
            0.25 + i * 0.06,
            (
              [
                [
                  ['slurp', 1],
                  ['pop', 0.8, 0.12],
                ],
                [
                  ['stretch', 0.8],
                  ['pop', 1, 0.1],
                ],
                [
                  ['squish', 1],
                  ['slurp', 0.8, 0.08],
                ],
                [
                  ['rope', 0.7],
                  ['wet', 1, 0.05],
                ],
                [
                  ['stretch', 0.9],
                  ['pop', 1, 0.1],
                  ['gulp', 0.6, 0.14],
                ],
                [
                  ['rip', 0.9],
                  ['slurp', 1, 0.06],
                  ['pop', 0.8, 0.16],
                ],
              ] as Layer[][]
            )[i],
            at,
          );
          if (i === 1 || i === 4) q.cry('own', 'effort');
        }),
        [
          FLING,
          (q) => {
            const at = palm(q.own);
            q.snd.play([
              ['fanfare', 0.8],
              ['whoosh', 0.7],
            ]);
            q.snd.cheer();
            for (const s of [-1, 1]) {
              q.fx.gore.rope(at.x, at.y, 18, s * 5, -13);
              q.fx.gore.spill(at.x, at.y, s, 4, 1.3, ['heart', 'kidney', 'eye', 'liver', 'strip', 'stomach']);
              q.fx.blood(at.x, at.y, s, 26, 1, 1.8);
            }
          },
        ],
        [FLING + 16, (q) => q.cry('own', 'laugh')],
        // and the legs go down with them
        [
          CURTAIN + 30,
          (q) => (
            q.blow(
              'blunt',
              0.5,
              [
                ['fall', 1],
                ['wet', 0.9, 0.02],
                ['crack', 0.6, 0.03],
              ],
              { x: q.gut.x, y: -20 },
            ),
            thump(q, q.gut.x, 0.7)
          ),
        ],
      ],
    },
  },
  second: puppet,
  secret: balloon(A),
});
