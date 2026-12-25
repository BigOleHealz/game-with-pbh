// WHITE FUNERAL. She is everywhere at once, and nothing seems to happen. Then she puts the sword away.
import type { MoveId, Ultra } from '../moves.ts';
import type { Atk, Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { between, build, flurry, LIMP, type Show } from './show.ts';

/** Where she appears before each cut, and the frame. */
const CUTS: [at: number, x: number, y: number][] = [
  [26, -185, -110],
  [35, 175, -250],
  [43, -165, -240],
  [50, 185, -30],
  [56, -190, -150],
  [61, 160, -290],
  [66, -150, -20],
];
/** The angle each cut leaves behind, and how high on the body. */
const LINES = [0.12, -0.5, 0.62, -0.95, 0.3, -0.18, 0.85, -0.7];
const CLICK = 118;

export const ultra: Ultra = {
  name: 'WHITE FUNERAL',
  room: [260, 300],
  own: [
    { at: 0, x: -112 },
    { at: 11, x: -112 },
    { at: 14, x: 190, blink: true },
    ...CUTS.map(([at, x, y]) => ({ at: at - 3, x, y, blink: true })),
    { at: 72, x: 8, y: -430, blink: true },
    { at: 80, x: -70, y: 0, slam: true },
    { at: 88, x: -70 },
    { at: 91, x: 235, blink: true, away: true },
    { at: 200, x: 235, away: true },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: 14, x: 0 },
    { at: 70, x: 0, y: -120, rot: -6 },
    { at: 80, x: 0, y: -96, rot: 4 },
    { at: CLICK, x: 0, y: -112, rot: 0 },
  ],
  hits: [
    { at: 14, dmg: 4, y: -190, gore: 2, kind: 'slash', stop: 6 },
    ...CUTS.map(([at], i) => ({
      at,
      dmg: 2,
      y: -270 + ((i * 97) % 150),
      gore: 1,
      kind: 'slash' as const,
      stop: 2,
    })),
    { at: 80, dmg: 6, y: -260, gore: 3, kind: 'slash', power: 'heavy', stop: 8 },
  ],
  end: { at: CLICK + 4, dmg: 16, y: -240, gore: 7, kind: 'slash', vx: 6, vy: -15 },
  fatal: {
    own: [{ at: 0, x: 235, away: true }],
    foe: [
      { at: 0, x: 0, y: -112 },
      { at: 40, x: 0, y: -128 },
    ],
    hits: [],
    kill: { at: 44, style: 'cubes', stop: 14 },
    end: 190,
  },
};

const kneel: Pose = [40, -14, 20, -28, 44, -10, -44, -70, 70, -16, 0, 262];
const sheathe: Pose = [6, 10, -30, 20, 70, 96, -14, -14, 14, 0, 0, 236];
const vigil: Pose = [2, 16, -22, 14, 40, 74, -10, -8, 10, 0, 0, 236];

export const show = (A: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [2.5, 2.7, 2.9],
  wash: 0.88,
  kal: 0,
  omen: { pose: [4, 4, 62, 158, 30, 90, -22, -36, 22, -6, 0, 92], zoom: 1.95, h: 214, orbit: 0.3 },
  scene: {
    poses: [
      [11, A.fsp.wind, 0.6],
      [23, A.fsp.hit, 1],
      ...flurry(
        CUTS.map(([at]) => at),
        [A.hp, A.lp, A.chp, A.ahp],
        3,
        3,
      ),
      [79, A.ahp.wind, 0.8],
      [90, [66, 0, 40, 20, 50, 26, 0, -76, 86, -20, 0, 20], 0.8],
      [98, kneel, 0.7],
      [CLICK, sheathe, 0.07],
      [CLICK + 60, vigil, 0.4],
    ],
    foe: [
      [14, [-14, -30, -30, 30, -60, 5, 30, -2, -30, -45, 0, 40], 0.5],
      [80, LIMP, 0.2],
      [200, [-6, -34, -40, -24, 44, 30, 6, -10, -8, -20, 0, 10], 0.08],
    ],
    // they know, long before it happens
    foeFaces: [
      [90, null],
      [CLICK + 2, 'terror'],
    ],
    faces: [
      [88, 'rage'],
      [CLICK + 60, 'cool'],
    ],
    sheathe: [[93, CLICK]],
    shots: [
      { at: 0, zoom: 1.35, orbit: -0.25, on: 0.6 },
      { at: 14, zoom: 1.2, orbit: 0.3, on: 1, h: 190, cut: true, ease: 0.05 },
      { at: 43, zoom: 1.32, orbit: -0.32, on: 1, h: 230, cut: true, ease: 0.05 },
      { at: 70, zoom: 0.98, orbit: 0, on: 1, h: 260, rise: -150, ease: 0.3 },
      { at: 91, zoom: 1.34, orbit: 0.42, on: 0.4, h: 222, rise: -110, cut: true, ease: 0.025 },
      // the last hand's breadth of steel
      {
        at: 104,
        zoom: 4.6,
        orbit: 0.3,
        on: 0,
        look: 'belly',
        h: -14,
        cut: true,
        ease: 0.3,
        to: { zoom: 5.4, orbit: 0.45 },
      },
      { at: CLICK, zoom: 1.16, orbit: 0.2, on: 0.7, h: 225, cut: true, ease: 0.4 },
    ],
    cues: [
      [
        14,
        (q) => {
          q.blow('blade', 0.5, [
            ['slice', 1],
            ['shred', 0.7],
            ['wet', 0.6, 0.02],
          ]);
          q.cry('foe', 'gasp');
        },
      ],
      // she is gone before each of these is heard
      ...CUTS.map(([at], i): Show['scene']['cues'][0] => [
        at,
        (q) => {
          q.blow('blade', 0.24 + i * 0.02, [
            [i % 3 === 2 ? 'cleave' : 'slice', 0.7],
            [(['wet', 'squish', 'shred', 'crack'] as const)[i % 4], 0.5, 0.01],
          ]);
          if (i === 1) q.cry('foe', 'yell');
          if (i === 5) q.cry('foe', 'choke');
        },
      ]),
      [
        80,
        (q) => {
          q.blow('blade', 0.7, [
            ['heave', 0.5],
            ['cleave', 1],
            ['crunch', 0.8, 0.01],
            ['squish', 0.7, 0.03],
          ]);
          q.cry('foe', 'scream');
        },
      ],
      build(91, CLICK),
      [91, (q) => q.fx.petals(q.gut.x, -240, 70)],
      [97, (q) => q.snd.play([['slide', 0.8]])],
      [
        CLICK,
        (q) => {
          q.cry('foe', null);
          q.snd.play([['click', 1]]);
          q.snd.ching();
          q.flash(0.7, [1, 1, 1]);
          q.impact([1, 1]);
        },
      ],
      [
        CLICK + 4,
        (q) => {
          // all of them at once
          q.blow('blade', 1, [
            ['cleave', 1],
            ['rip', 0.9, 0.01],
            ['crack', 0.8, 0.02],
            ['sub', 1],
            ['gush', 0.9, 0.05],
          ]);
          for (const [i, a] of LINES.entries()) {
            const y = q.gut.y - 110 + i * 30;
            q.fx.slash(q.gut.x, y, a, 240, i % 2 ? '#ff1f4b' : '#ffffff', 22);
            q.fx.blood(q.gut.x, y, i % 2 ? 1 : -1, 14, 0.9, 1.6);
            q.fx.gore.spill(q.gut.x, y, i % 2 ? 1 : -1, 2, 0.9, ['strip', 'meat']);
            if (i % 3 === 1) q.wound({ x: q.gut.x, y }, 0.8, true);
          }
          q.hang();
        },
      ],
    ],
  },
  fatal: {
    poses: [
      [100, vigil, 0.3],
      [190, P.win, 0.06],
    ],
    foe: [[60, [-10, -40, -60, -50, 64, 54, 6, -10, -8, -20, 0, 10], 0.1]],
    foeFaces: [
      [12, null],
      [44, 'terror'],
    ],
    faces: [
      [116, 'cool'],
      [190, 'smug'],
    ],
    // still in its scabbard, until there is nobody left to put it away for
    sheathe: [[-2, -1, 118]],
    shots: [
      { at: 0, zoom: 1.5, orbit: 0.3, on: 1, h: 270, rise: -60, ease: 0.06 },
      // their eyes go from one cut to the next
      {
        at: 12,
        zoom: 3.7,
        orbit: 0.2,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.95, roll: 0.08 },
      },
      {
        at: 29,
        zoom: 1.45,
        orbit: -0.4,
        on: 0.9,
        h: 230,
        rise: -90,
        cut: true,
        to: { orbit: 0.1, zoom: 1.25 },
      },
      { at: 43, zoom: 0.98, orbit: 0.1, on: 0.6, h: 215, cut: true, ease: 0.2 },
      // she doesn't look round
      {
        at: 78,
        zoom: 3.3,
        orbit: 0.35,
        on: 0,
        look: 'head',
        h: -6,
        cut: true,
        ease: 0.4,
        to: { orbit: 0.15 },
      },
      {
        at: 116,
        zoom: 1.4,
        orbit: -0.3,
        on: 0.2,
        h: 200,
        rise: -120,
        cut: true,
        to: { orbit: 0.2, zoom: 1.2 },
      },
    ],
    cues: [
      [6, (q) => q.cry('foe', 'gurgle')],
      build(12, 44),
      // the cuts that were already there come open, one after another
      ...[14, 20, 25, 29, 33, 36, 39, 42].map((at, i): Show['fatal']['cues'][0] => [
        at,
        (q) => {
          const y = q.gut.y - 130 + i * 34,
            layers: Layer[] = [
              ['slice', 0.4 + i * 0.05],
              [i % 2 ? 'squish' : 'slurp', 0.5 + i * 0.05, 0.01],
            ];
          q.fx.slash(q.gut.x, y, i % 2 ? 0.16 : -0.16, 170, '#ff1f4b', 40);
          q.blow('blade', 0.2 + i * 0.02, layers, { x: q.gut.x, y });
        },
      ]),
      [
        44,
        (q) => {
          q.cry('foe', null);
          q.blow('blade', 1, [
            ['cleave', 1],
            ['squish', 1, 0.02],
            ['snap', 0.7, 0.01],
            ['sub', 1],
            ['splat', 1, 0.07],
          ]);
        },
      ],
      [120, (q) => q.snd.play([['drip', 0.6]])],
    ],
  },
  // every cut she has made hangs in the air as a line of light, until they open
  draw(c, { foe, part, n }) {
    if (part !== 'scene' || n < 14 || n > CLICK + 4) return;
    const mid = between(foe.j.hip, foe.j.chest, 0.5),
      made = [14, ...CUTS.map(([at]) => at)].filter((at) => at <= n);
    c.save();
    c.globalCompositeOperation = 'lighter';
    made.forEach((at, i) => {
      const y = mid.y - 100 + i * 26,
        age = n - at,
        L = 92 + 150 * Math.max(0, 1 - age / 9),
        w = n >= CLICK ? 5 : 2.2 + 5 * Math.max(0, 1 - age / 8);
      c.save();
      c.translate(mid.x, y);
      c.rotate(LINES[i]);
      for (const [col, k] of [
        [n >= CLICK ? '#ff1f4b' : '#36f0ff', 2.6],
        ['#ffffff', 1],
      ] as const) {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(-L, 0);
        c.quadraticCurveTo(0, -w * k, L, 0);
        c.quadraticCurveTo(0, w * k, -L, 0);
        c.fill();
      }
      c.restore();
    });
    c.restore();
  },
});
