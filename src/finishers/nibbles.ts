// INSIDE JOB: in through the belly, a good look round, and out again with the best bit.
// PUPPET SHOW: the head comes off, and somebody else has a go at being tall.
import type { FighterView } from '../fighterView.ts';
import type { Encore, Fatality } from '../moves.ts';
import type { Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { build, LIMP, palm, type Cue, type Cut, snaps } from '../ultimates/show.ts';
import type { Pt } from '../rig.ts';
import type { Cuts } from './index.ts';
import { erupt, neck, organ, ramp, severed, stump, thump, times } from './kit.ts';

const DIVE = 52,
  RUMMAGE = [70, 86, 100, 114],
  OUT = 142,
  FALLS = 206,
  SWALLOW = 262;
const MOUNT = 26,
  TWISTS = [48, 62, 76],
  OFF = 98,
  IN = 122,
  /** The beat of the number, and its last note. */
  STEP = 12,
  TADA = 252;

export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'INSIDE JOB',
    room: [240, 260],
    own: [
      { at: 0, x: -118 },
      { at: DIVE - 10, x: -118 },
      { at: DIVE - 5, x: -70, y: -90 },
      { at: DIVE, x: -8, y: -96, slam: true },
      { at: OUT - 2, x: 4, y: -92, away: true },
      { at: OUT + 3, x: 40, y: -92, away: true },
      { at: FALLS - 12, x: 40, y: -92, away: true },
      { at: FALLS, x: 30, y: -50, slam: true, away: true },
      { at: 330, x: 30, y: -50, away: true },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: FALLS - 14, x: 0 },
      { at: FALLS, x: 10, rot: -90, slam: true },
      { at: 330, x: 10, rot: -90 },
    ],
    hits: [
      { at: DIVE, dmg: 5, y: -170, gore: 5, kind: 'slash', stop: 8 },
      ...RUMMAGE.map((at, i) => ({ at, dmg: 2, y: -160 - i * 14, gore: 3, kind: 'slash' as const, stop: 3 })),
    ],
    kill: { at: OUT, style: 'stays', stop: 18 },
    end: 318,
    stay: true,
  },
  secret: {
    name: 'PUPPET SHOW',
    room: [220, 220],
    own: [
      { at: 0, x: -112 },
      { at: 16, x: -112 },
      { at: 21, x: -50, y: -330 },
      { at: MOUNT, x: -14, y: -262, slam: true },
      { at: OFF, x: -14, y: -262 },
      { at: OFF + 10, x: -6, y: -350 },
      { at: IN, x: 0, y: -222, slam: true },
      { at: 340, x: 0, y: -222 },
    ],
    foe: [{ at: 0, x: 0 }],
    hits: TWISTS.map((at, i) => ({ at, dmg: 2, y: -290, gore: 2 + i, kind: 'blunt' as const, stop: 4 })),
    kill: { at: OFF, style: 'stays', stop: 16 },
    end: 330,
    stay: true,
  },
};

const sweet: Pose = [-4, -16, 40, 120, 44, 124, -10, -18, 14, -4, 0, 0],
  tilt: Pose = [-2, 14, 40, 120, 44, 124, -10, -18, 14, -4, 0, 0],
  ready: Pose = [44, -30, -60, -30, -50, -20, -46, -90, 50, -70, 0, 0],
  dive: Pose = [30, -40, 120, 110, 112, 104, -20, -30, -10, -20, 56, 0],
  /** Out as far as the waist, and very pleased about it. */
  peek: Pose = [16, -24, 110, 128, 104, 122, -30, -40, -20, -36, 50, 0],
  hold: Pose = [6, -30, 84, 140, 80, 136, -30, -40, -20, -36, 44, 0],
  sit: Pose = [6, 6, 70, 138, 66, 134, 78, -10, 70, -16, 0, 0],
  gobble = (i: number): Pose => [i % 2 ? 14 : -8, i % 2 ? 12 : -26, 78, 156, 74, 152, 78, -10, 70, -16, 0, 0],
  ride: Pose = [16, 10, 60, 90, 56, 86, 70, -30, 60, -40, 0, 0],
  wring = (i: number): Pose => [i % 2 ? 28 : -6, i % 2 ? 24 : -10, 66, 70, i % 2 ? 90 : 40, 60, 70, -30, 60, -40, 0, 0],
  yank: Pose = [-34, -30, 120, 140, 116, 136, 60, -40, 50, -50, 0, 0],
  aloft: Pose = [-10, -30, 170, 178, 166, 174, 20, -20, 10, -30, 0, 0],
  /** Both legs down the neck, and the arms doing what the big ones do. */
  inside = (a: number, b: number): Pose => [0, a > 90 ? -14 : 8, a, a + 20, b, b + 20, 4, -4, -4, -8, 0, 0];

const bulge: Pose = [26, 20, 40, 90, 34, 84, -20, -40, 24, -20, 0, 0],
  arch: Pose = [-30, -44, -60, -20, 80, 120, -10, -30, 30, -20, 0, 0];
/** What a body with somebody at the controls can do, a step at a time. */
const NUMBER: Pose[] = [
  [-6, 0, 100, 176, -100, -176, 96, 20, 0, -6, 0, 0],
  [-6, 0, -100, -176, 100, 176, 0, -6, 96, 20, 0, 0],
  [4, 0, 92, 92, -92, -92, 30, -40, -30, -80, 0, 0],
  [4, 0, -92, -92, 92, 92, -30, -80, 30, -40, 0, 0],
  [-10, 0, 160, 176, 150, 166, 110, 96, -4, -8, 0, 0],
  [-10, 0, 160, 176, 150, 166, -4, -8, 110, 96, 0, 0],
  [10, 0, 40, -30, -40, 30, 44, -44, -30, -60, 0, 0],
  [10, 0, -40, 30, 40, -30, -30, -60, 44, -44, 0, 0],
];
const BOW: Pose = [66, 0, 60, 110, -80, -50, -10, -16, 14, -2, 0, 0],
  TA: Pose = [-12, 0, 140, 156, -140, -156, 24, 0, -24, -10, 0, 0];

/** Puts somebody's hips in a place, whatever the size of the body that is their seat. */
function seat(v: FighterView, to: Pt, k = 1) {
  const x = (to.x - v.j.hip.x) * k,
    y = (to.y - v.j.hip.y) * k;
  for (const p of new Set(Object.values(v.j))) {
    p.x += x;
    p.y += y;
  }
}
const belly = (q: Cue) => ({ x: q.gut.x, y: q.gut.y - 26 });

const insideJob: Cut = {
  dye: [1.2, 0.45, 0.6],
  wash: 0.55,
  kal: 0,
  act: {
    poses: [
      [18, sweet, 0.16],
      [34, tilt, 0.12],
      [DIVE - 10, ready, 0.35],
      [OUT - 2, dive, 0.6],
      [OUT + 14, peek, 0.7],
      [FALLS - 12, hold, 0.2],
      [FALLS + 14, ride, 0.35],
      [226, sit, 0.2],
      ...[0, 1, 2, 3, 4, 5].map((i): [number, Pose, number] => [232 + i * 6, gobble(i), 0.45]),
      [360, [-6, -16, 30, 60, 30, 64, 78, -10, 70, -16, 0, 0], 0.12],
    ],
    foe: [
      [30, LIMP, 0.2],
      [DIVE, [-6, 30, 40, 70, 20, 50, -6, -20, 14, -10, 0, 0], 0.2],
      ...RUMMAGE.map((at, i): [number, Pose, number] => [at + 6, i % 2 ? arch : bulge, 0.35]),
      [OUT, [-20, -50, 100, 150, 90, 140, -10, -30, 30, -20, 0, 0], 0.2],
      [OUT + 14, arch, 0.7],
      [FALLS - 10, [6, 40, 10, 20, 6, 14, -4, -20, 10, -16, 0, 0], 0.1],
      [360, [2, -10, -34, -12, 40, 60, 14, -4, -12, -30, 0, 150], 0.3],
    ],
    faces: [
      [36, 'cool'],
      [DIVE + 2, 'rage'],
      [OUT + 20, 'strain'],
      [OUT + 50, 'cool'],
      [SWALLOW - 32, 'strain'],
      ...[0, 1, 2, 3, 4].map((i): [number, 'rage' | 'strain'] => [SWALLOW - 26 + i * 6, i % 2 ? 'strain' : 'rage']),
      [999, 'cool'],
    ],
    foeFaces: [
      [32, 'cool'],
      [DIVE + 14, 'terror'],
      [OUT - 24, null],
      [OUT, 'terror'],
    ],
    shots: [
      // look at that little face
      { at: 0, zoom: 3.1, orbit: 0.35, on: 0, look: 'head', h: 0, ease: 0.5, to: { zoom: 3.6 } },
      { at: 26, zoom: 1.4, orbit: -0.25, on: 0.6, h: 190, cut: true, to: { zoom: 1.6 } },
      { at: DIVE - 8, zoom: 1.7, orbit: 0.2, on: 0.7, h: 180, rise: -60, cut: true, ease: 0.3, to: { zoom: 2 } },
      { at: 64, zoom: 3.6, orbit: 0.35, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4 } },
      { at: 82, zoom: 2.2, orbit: -0.35, on: 1, look: 'belly', h: 20, cut: true, ease: 0.4, to: { orbit: 0.1 } },
      { at: 118, zoom: 1.5, orbit: 0.3, on: 1, h: 200, rise: -110, cut: true, to: { zoom: 1.8 } },
      { at: OUT - 1, zoom: 1.35, orbit: 0.35, on: 1, h: 190, cut: true, ease: 0.3, to: { zoom: 1.5 } },
      { at: OUT + 22, zoom: 2.6, orbit: 0.4, on: 0, look: 'head', h: -8, cut: true, ease: 0.4, to: { zoom: 3 } },
      { at: FALLS - 16, zoom: 1.25, orbit: -0.2, on: 0.5, h: 150, cut: true, to: { orbit: 0.05, zoom: 1.4 } },
      { at: SWALLOW - 32, zoom: 2.4, orbit: 0.3, on: 0, look: 'head', h: -14, cut: true, ease: 0.4, to: { zoom: 2.9 } },
      { at: SWALLOW + 12, zoom: 1.6, orbit: 0.2, on: 0.3, h: 110, cut: true, to: { orbit: -0.1, zoom: 1.4 } },
    ],
    cues: [
      [30, (q) => (q.snd.hush(0.5), q.cry('foe', 'laugh'))],
      [DIVE - 6, (q) => (q.cry('own', 'effort'), q.cry('foe', 'gasp'))],
      [
        DIVE,
        (q) => {
          q.blow(
            'flesh',
            0.75,
            [
              ['rip', 1],
              ['stab', 0.9],
              ['squish', 1, 0.03],
              ['sub', 0.7],
            ],
            belly(q),
          );
          q.cry('foe', 'scream');
          q.fx.gutSpill(belly(q).x, belly(q).y, -q.dir, 2);
          q.hang();
        },
      ],
      snaps(RUMMAGE[2], 'ribs', { hold: 9 }),
      ...times(RUMMAGE, (q, i) => {
        q.blow(
          'flesh',
          0.35 + i * 0.09,
          (
            [
              [
                ['squish', 1],
                ['chew', 0.8, 0.03],
              ],
              [
                ['slurp', 1],
                ['stretch', 0.8],
              ],
              [
                ['crack', 1],
                ['pop', 0.7, 0.04],
              ],
              [
                ['grind', 0.9],
                ['gulp', 0.9, 0.05],
              ],
            ] as Layer[][]
          )[i],
          belly(q),
        );
        q.cry('foe', (['choke', 'yell', 'gurgle', 'whimper'] as const)[i]);
        q.fx.blood(q.foe.j.head.x, q.foe.j.head.y + 10, q.dir, 14, 0.7, 1.4);
        // things nobody had any use for
        q.fx.gore.spill(belly(q).x, belly(q).y, -q.dir, 3, 1.2, [
          (['kidney', 'stomach', 'lung', 'liver'] as const)[i],
          'strip',
          'meat',
        ]);
        q.fx.gore.rope(belly(q).x, belly(q).y, 14, -q.dir * (4 + i), -8);
      }),
      build(108, OUT),
      [
        OUT,
        (q) => {
          q.cry('foe', null);
          q.foe.hollow = true;
          q.blow(
            'flesh',
            1,
            [
              ['pop', 1],
              ['rip', 1],
              ['crunch', 0.9, 0.01],
              ['sub', 1],
              ['gush', 1, 0.05],
            ],
            belly(q),
          );
          erupt(q, belly(q), 1);
          q.fx.gutSpill(belly(q).x, belly(q).y, q.dir, 2);
          q.fx.gore.spill(belly(q).x, belly(q).y, q.dir, 7, 1.5, ['ribs', 'lung', 'liver', 'spine', 'meat', 'strip', 'ribs']);
        },
      ],
      ...times([OUT + 30, OUT + 44], (q) => q.snd.play([['wet', 0.7]])),
      [
        FALLS,
        (q) => {
          q.snd.play([
            ['fall', 1],
            ['splat', 0.8, 0.02],
          ]);
          thump(q, q.gut.x, 0.7);
        },
      ],
      ...times([232, 240, 248, 256], (q, i) => {
        q.snd.play([[i % 2 ? 'squish' : 'chew', 0.9]]);
        const at = palm(q.own);
        q.fx.blood(at.x, at.y, i % 2 ? 1 : -1, 12, 0.6, 1);
      }),
      [SWALLOW, (q) => q.snd.play([['gulp', 1]])],
      [SWALLOW + 22, (q) => q.cry('own', 'burp')],
    ],
  },
  each(q, n) {
    if (n >= OUT) q.foe.hollow = true;
    // out of sight for a while, and not at all quiet about it
    const gone = n >= DIVE + 3 && n < OUT - 1;
    q.own.warp.wide = q.own.warp.tall = gone ? 0.01 : 1;
    if (n >= OUT) {
      // stuck in the back of them as far as the hips, and then sitting on what is left
      const { hip, chest } = q.foe.j,
        down = ramp(n, FALLS - 14, FALLS);
      seat(q.own, {
        x: hip.x + (chest.x - hip.x) * 0.45 + q.dir * 30 * ramp(n, OUT, OUT + 4) * (1 - down),
        y: hip.y + (chest.y - hip.y) * 0.45 - 34 * down,
      });
    }
    const kick = RUMMAGE.reduce((k, at) => k + (n >= at && n < at + 10 ? Math.sin(((n - at) / 10) * Math.PI) : 0), 0);
    q.foe.warp.wide = gone ? 1.04 + Math.sin(n * 0.9) * 0.03 + kick * 0.13 : 1;
  },
  draw(c, { own, n, t }) {
    if (n < OUT || n > SWALLOW) return;
    // the best bit, and it hasn't noticed yet
    const a = palm(own),
      b = palm(own, true),
      left = 1 - ramp(n, SWALLOW - 32, SWALLOW) * 0.75;
    organ(
      c,
      'heart',
      { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 8, z: ((a.z ?? 0) + (b.z ?? 0)) / 2 + 14 },
      (1.05 + (n < SWALLOW - 32 ? Math.max(0, Math.sin(t * 0.3)) * 0.16 : 0)) * left,
      0.2,
    );
  },
};

const step = (n: number) => Math.floor((n - IN - 12) / STEP);
const puppetShow: Cut = {
  dye: [1.1, 0.6, 1.15],
  wash: 0.55,
  kal: 0,
  act: {
    poses: [
      [14, sweet, 0.18],
      [18, ready, 0.5],
      [MOUNT, aloft, 0.5],
      [40, ride, 0.5],
      ...TWISTS.map((at, i): [number, Pose, number] => [at + 8, wring(i), 0.65]),
      [OFF - 3, wring(1), 0.12],
      [OFF + 6, yank, 0.8],
      [IN, aloft, 0.4],
      ...Array.from({ length: 10 }, (_, i): [number, Pose, number] => [
        IN + 12 + (i + 1) * STEP,
        i % 2 ? inside(150, 40) : inside(40, 150),
        0.35,
      ]),
      [TADA + 34, inside(140, 136), 0.4],
      [TADA + 58, [30, 20, 50, 110, 46, 106, 4, -4, -4, -8, 0, 0], 0.2],
      [400, sweet, 0.15],
    ],
    foe: [
      [18, LIMP, 0.2],
      [MOUNT + 8, [16, 40, 100, 160, 96, 156, -10, -30, 20, -14, 0, 0], 0.4],
      ...TWISTS.map((at, i): [number, Pose, number] => [
        at + 8,
        [i % 2 ? -14 : 12, i % 2 ? -40 : 40, 120, 170, 110, 164, -16, -36, 24, -14, 0, 0],
        0.5,
      ]),
      [OFF, [-14, -44, 130, 176, 124, 170, -10, -26, 20, -12, 0, 0], 0.2],
      [IN, [6, 0, -4, 6, 8, 14, -8, -24, 14, -10, 0, 0], 0.16],
      [IN + 12, [-10, 0, 30, 20, -30, -20, -6, -10, 10, -4, 0, 0], 0.6],
      ...Array.from({ length: 10 }, (_, i): [number, Pose, number] => [
        IN + 12 + (i + 1) * STEP,
        NUMBER[i % NUMBER.length],
        0.4,
      ]),
      [TADA + 34, TA, 0.5],
      [TADA + 58, BOW, 0.16],
      [400, TA, 0.16],
    ],
    faces: [
      [16, 'cool'],
      [MOUNT + 12, 'smug'],
      [OFF, 'strain'],
      [IN - 6, 'rage'],
      [TADA, 'cool'],
      [TADA + 40, 'rage'],
      [999, 'cool'],
    ],
    foeFaces: [
      [18, 'cool'],
      [TWISTS[0], 'terror'],
      [OFF - 14, null],
      [9999, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.5, orbit: 0.3, on: 0.4, h: 170, to: { zoom: 1.7, orbit: 0.1 } },
      { at: MOUNT + 4, zoom: 1.6, orbit: -0.3, on: 1, h: 290, cut: true, ease: 0.3, to: { orbit: 0 } },
      { at: TWISTS[1] - 3, zoom: 2.5, orbit: 0.35, on: 1, look: 'head', h: 40, cut: true, ease: 0.5, to: { zoom: 2.8 } },
      { at: OFF - 8, zoom: 1.35, orbit: 0.15, on: 1, h: 300, rise: -150, cut: true, ease: 0.3, to: { zoom: 1.5 } },
      { at: IN - 5, zoom: 1.9, orbit: -0.3, on: 1, h: 270, cut: true, ease: 0.3, to: { orbit: 0.2 } },
      { at: IN + 14, zoom: 1.05, orbit: 0.2, on: 1, h: 210, cut: true, to: { orbit: -0.2, zoom: 1.15 } },
      { at: IN + 62, zoom: 2.6, orbit: 0.3, on: 0, look: 'head', h: -4, cut: true, ease: 0.4, to: { zoom: 2.9 } },
      // and the one seat in the front row
      { at: IN + 90, zoom: 1.15, orbit: -0.45, on: 1, h: 190, rise: -150, cut: true, to: { orbit: -0.2, zoom: 1.05 } },
      { at: TADA - 6, zoom: 1.05, orbit: 0, on: 1, h: 210, rise: -40, cut: true, ease: 0.3, to: { zoom: 1.25 } },
    ],
    cues: [
      [18, (q) => q.cry('own', 'effort')],
      [
        MOUNT,
        (q) => {
          q.snd.play([
            ['grab', 1],
            ['thud', 0.6],
          ]);
          q.cry('foe', 'gasp');
        },
      ],
      snaps(TWISTS[2], 'neck', { hold: 9 }),
      ...times(TWISTS, (q, i) => {
        q.blow(
          'bone',
          0.35 + i * 0.12,
          (
            [
              [
                ['crack', 1],
                ['stretch', 0.7],
              ],
              [
                ['grind', 1],
                ['pop', 0.8, 0.02],
              ],
              [
                ['snap', 1],
                ['rip', 0.8, 0.02],
              ],
            ] as Layer[][]
          )[i],
          neck(q.foe),
        );
        q.cry('foe', (['yell', 'choke', 'shriek'] as const)[i]);
        const at = neck(q.foe);
        q.fx.blood(at.x, at.y, i % 2 ? 1 : -1, 24, 0.9, 1.6);
      }),
      build(74, OFF),
      [
        OFF,
        (q) => {
          const at = neck(q.foe);
          q.cry('foe', null);
          q.blow(
            'flesh',
            1,
            [
              ['pop', 1],
              ['spine', 1],
              ['rip', 1, 0.01],
              ['sub', 1],
              ['squirt', 1, 0.05],
            ],
            at,
          );
          erupt(q, at, 0.8);
          q.fx.fountain(at.x, at.y, 70);
          q.fx.gore.spill(at.x, at.y, q.dir, 5, 1.2, ['strip', 'spine', 'meat', 'strip', 'bone']);
        },
      ],
      [
        IN,
        (q) => {
          const at = neck(q.foe);
          q.blow('flesh', 0.6, [['squish', 1], ['slurp', 0.9, 0.02], ['pop', 0.6, 0.05]], at);
          q.fx.fountain(at.x, at.y, 30);
        },
      ],
      [IN + 8, (q) => q.snd.play([['fanfare', 0.8]])],
      ...times(
        Array.from({ length: 10 }, (_, i) => IN + 12 + i * STEP),
        (q, i) => {
          q.snd.play([
            [i % 2 ? 'smack' : 'thud', 0.6],
            [i % 2 ? 'squish' : 'crack', 0.5, 0.05],
          ]);
          const at = neck(q.foe),
            hand = palm(q.foe, i % 2 > 0);
          q.fx.blood(at.x, at.y, i % 2 ? 1 : -1, 10, 0.8, 1.8);
          q.fx.blood(hand.x, hand.y, i % 2 ? 1 : -1, 6, 0.7, 1.2);
        },
      ),
      [
        TADA,
        (q) => {
          q.snd.play([
            ['crowd', 1],
            ['fanfare', 0.7],
          ]);
          const at = neck(q.foe);
          for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 40, 1.1, 2.4);
        },
      ],
      [TADA + 30, (q) => q.cry('own', 'laugh')],
    ],
  },
  each(q, n) {
    q.foe.warp.head = n >= OFF ? 0 : 1;
    // down the neck as far as the armpits
    if (n > IN - 4) seat(q.own, { x: neck(q.foe).x, y: neck(q.foe).y + 26 }, ramp(n, IN - 4, IN));
    // round it goes
    if (n < OFF) q.foe.headFace = q.foe.face;
  },
  draw(c, { own, foe, n, t, dir }) {
    if (n < OFF) return;
    if (n < IN - 2) stump(c, foe);
    const a = palm(own),
      b = palm(own, true),
      away = ramp(n, IN - 14, IN + 10),
      k = Math.min(1, Math.max(0, (n - IN + 14) / 24)),
      up = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 26 },
      // a front-row seat
      seat = { x: foe.j.hip.x + dir * 190, y: -30 };
    severed(
      c,
      foe,
      {
        x: up.x + (seat.x - up.x) * away,
        y: up.y + (seat.y - up.y) * k * k - Math.sin(k * Math.PI) * 90,
        z: 60 * away,
      },
      k < 1 ? k * Math.PI * 2 * dir : step(n) >= 0 && n < TADA ? Math.sin(t * 0.26) * 0.12 : 0,
      1,
      (-dir) as 1 | -1,
    );
  },
};

const CHOMPS = [44, 58, 72, 86];
export const cuts: Cuts = () => ({
  first: {
    dye: [1.2, 0.5, 0.75],
    wash: 0.45,
    kal: 0.3,
    // one for the road
    draw(c, { own, n }) {
      if (n < 196 || n > 268) return;
      const a = palm(own),
        b = palm(own, true);
      organ(
        c,
        'liver',
        { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 10, z: ((a.z ?? 0) + (b.z ?? 0)) / 2 + 12 },
        1.1 * (1 - ramp(n, 228, 266) * 0.8),
        0.3,
      );
    },
    act: {
      poses: [],
      foe: [
        [40, LIMP, 0.2],
        ...CHOMPS.map((at, i): [number, Pose, number] => [
          at + 9,
          i % 2 ? [-26, -30, -40, 10, 60, 110, 10, -40, 20, -10, 0, 0] : [30, 24, 40, 80, 20, 60, -20, -50, 30, -20, 0, 0],
          0.5,
        ]),
        // everything still there, for now
        [134, [-2, 16, 30, 96, 34, 100, -6, -16, 12, -8, 0, 0], 0.12],
      ],
      faces: [
        [36, 'cool'],
        [95, 'rage'],
        [130, 'strain'],
        [178, 'cool'],
        [226, 'yawn'],
        [268, 'strain'],
        [9999, 'cool'],
      ],
      foeFaces: [
        [38, 'cool'],
        [60, 'terror'],
        [102, null],
        [135, 'terror'],
      ],
      shots: [
        { at: 0, zoom: 2.9, orbit: 0.35, on: 0, look: 'head', h: 0, ease: 0.5, to: { zoom: 3.3 } },
        { at: 28, zoom: 1.45, orbit: -0.3, on: 0.6, h: 170, cut: true, to: { zoom: 1.6, orbit: -0.1 } },
        { at: 55, zoom: 1.8, orbit: 0.3, on: 1, h: 160, cut: true, ease: 0.3, to: { zoom: 2 } },
        { at: 69, zoom: 1.7, orbit: -0.35, on: 1, h: 210, cut: true, ease: 0.3, to: { zoom: 1.9 } },
        { at: 83, zoom: 1.6, orbit: 0.2, on: 1, h: 170, rise: -90, cut: true, ease: 0.3 },
        { at: 98, zoom: 2.5, orbit: 0.3, on: 0, look: 'head', h: 0, cut: true, ease: 0.4, to: { zoom: 2.9 } },
        { at: 114, zoom: 3.6, orbit: 0.35, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4.2 } },
        { at: 130, zoom: 1.15, orbit: 0, on: 0.8, h: 200, rise: -100, cut: true, ease: 0.35, to: { zoom: 1.35 } },
        { at: 180, zoom: 1.7, orbit: -0.3, on: 0, h: 110, cut: true, to: { orbit: 0, zoom: 1.9 } },
        { at: 224, zoom: 2.9, orbit: 0.3, on: 0, look: 'head', h: -6, cut: true, ease: 0.4, to: { zoom: 3.3 } },
      ],
      cues: [
        [36, (q) => (q.snd.hush(0.4), q.cry('foe', 'gasp'))],
        ...times([52, 66, 80, 94], (q) => q.snd.play([['whoosh', 0.9]])),
        snaps(CHOMPS[0], 'leg', { hold: 7, breaks: 5 }),
        ...times(CHOMPS, (q, i) => {
          const at = [
            { x: q.foe.j.k1.x, y: q.foe.j.k1.y },
            q.gut,
            { x: q.foe.j.e1.x, y: q.foe.j.e1.y },
            { x: q.gut.x, y: q.gut.y + 20 },
          ][i];
          q.blow(
            'flesh',
            0.45 + i * 0.1,
            (
              [
                [
                  ['chew', 1],
                  ['snap', 0.9],
                ],
                [
                  ['chew', 0.9],
                  ['rip', 1, 0.02],
                ],
                [
                  ['crunch', 1],
                  ['squish', 0.8, 0.02],
                ],
                [
                  ['rip', 1],
                  ['gush', 0.9, 0.03],
                ],
              ] as Layer[][]
            )[i],
            at,
          );
          q.cry('foe', (['yell', 'scream', 'choke', 'gurgle'] as const)[i]);
          q.fx.blood(at.x, at.y, i % 2 ? -q.dir : q.dir, 34, 1.1, 1.4);
          q.fx.gore.spill(at.x, at.y, i % 2 ? -q.dir : q.dir, 4, 1.2, ['meat', 'strip', i % 2 ? 'kidney' : 'bone', 'meat']);
          if (i === 1) q.hang();
          if (i === 3) q.fx.gutSpill(at.x, at.y, q.dir, 2);
        }),
        ...times([102, 108, 114], (q) => q.snd.play([['chew', 0.7]])),
        build(100, 134),
        [120, (q) => q.snd.play([['gulp', 1]])],
        [
          134,
          (q) => {
            q.cry('foe', null);
            q.blow(
              'flesh',
              1,
              [
                ['clink', 0.7],
                ['cleave', 1],
                ['squish', 1, 0.02],
                ['splat', 1, 0.06],
                ['sub', 1],
              ],
              q.gut,
            );
            erupt(q, q.gut, 0.7);
          },
        ],
        ...times([234, 242, 250, 258], (q, i) => q.snd.play([[i % 2 ? 'squish' : 'chew', 0.8]])),
        [266, (q) => q.snd.play([['gulp', 1]])],
        [280, (q) => q.cry('own', 'burp')],
      ],
    },
  },
  second: insideJob,
  secret: puppetShow,
});
