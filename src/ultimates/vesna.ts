// WHITE FUNERAL. She is everywhere at once, and nothing seems to happen. Then she puts the sword away.
// If that is the end of them, they stay standing in slices, and she plays daruma otoshi: knock them out from under the
// head one by one, and don't let it fall over.
import type { MoveId, Ultra } from '../moves.ts';
import type { Atk, Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import type { Placed } from '../world/props.ts';
import { ramp, severed, times } from '../finishers/kit.ts';
import { settle, Stack } from '../finishers/stack.ts';
import { between, build, flurry, LIMP, type Show } from './show.ts';

/** Where the head is, once it is all there is, and how far over. */
function lone(n: number, dir: number, mark: number) {
  const k = ramp(n, TOPPLE, TOPPLE + 10),
    // a wobble as it lands, and another when it is hit on the head
    rock = (at: number, by: number) =>
      n < at ? 0 : Math.sin((n - at) * 0.55) * by * Math.exp(-(n - at) * 0.1),
    rot = (rock(LAST + 7, 0.3) + rock(FLOWER, 0.16)) * dir - dir * 1.45 * k * k;
  return { at: { x: mark - dir * 34 * k * k, y: -46 - 22 * k }, rot };
}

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

const KILL = 44,
  /** The slices come down on the floor, in a neat pile. */
  DOWN = 72,
  /** She comes round to this side of it. */
  COMES = 88,
  /** When each slice is knocked out, faster and faster. */
  KNOCKS = [112, 128, 141, 151, 159, 166, 172, 178],
  LAST = KNOCKS[KNOCKS.length - 1],
  FLOWER = 222,
  HOME = 262,
  TOPPLE = 268,
  SIDE = 158;
let stack: Stack | null = null;
const since = (n: number) => (row: number) => n - (KNOCKS[row] ?? 1e9);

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
    own: [
      { at: 0, x: 235, away: true },
      { at: COMES - 1, x: 235, away: true },
      { at: COMES, x: SIDE, blink: true, behind: true },
      { at: LAST + 8, x: SIDE, behind: true },
      { at: LAST + 26, x: 104, behind: true },
    ],
    foe: [
      { at: 0, x: 0, y: -112 },
      { at: 40, x: 0, y: -128 },
    ],
    hits: [],
    kill: { at: KILL, style: 'cubes', stop: 14 },
    end: 306,
  },
};

const kneel: Pose = [40, -14, 20, -28, 44, -10, -44, -70, 70, -16, 0, 262];
const sheathe: Pose = [6, 10, -30, 20, 70, 96, -14, -14, 14, 0, 0, 236];
const vigil: Pose = [2, 16, -22, 14, 40, 74, -10, -8, 10, 0, 0, 236];

const wind: Pose = [34, -20, -40, -10, -30, 30, -46, -74, 56, -34, 0, -60],
  sweep: Pose = [48, -30, 44, 62, 40, 58, -56, -78, 64, -30, 0, 84],
  stoop: Pose = [56, -20, -20, 10, 44, 62, -52, -84, 34, -40, 0, 240],
  bow: Pose = [58, 20, -14, 14, 6, 16, -8, -6, 8, -2, 0, 236];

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
      // the last hand's breadth of steel, and the face above it
      {
        at: 104,
        zoom: 3.2,
        orbit: 0.3,
        on: 0,
        look: 'belly',
        h: 32,
        cut: true,
        ease: 0.3,
        to: { zoom: 3.5, orbit: 0.45 },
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
      [COMES, vigil, 0.3],
      ...KNOCKS.flatMap((at, i): [number, Pose, number][] => [
        [at - 2, wind, i ? 0.55 : 0.2],
        [at + 4, sweep, 1],
      ]),
      [LAST + 14, sweep, 0.5],
      [FLOWER - 14, vigil, 0.15],
      [FLOWER + 8, stoop, 0.2],
      [HOME - 24, sheathe, 0.14],
      [HOME - 2, sheathe, 0.1],
      [HOME + 4, vigil, 0.5],
      [400, bow, 0.1],
    ],
    // up straight, or it is no use as a pile
    foe: [[90, [0, -6, -46, -40, 50, 44, 3, 0, -3, 0, 0, 0], 0.12]],
    foeFaces: [
      [12, null],
      [LAST + 24, 'terror'],
      [FLOWER, 'cool'],
      [FLOWER + 18, 'terror'],
      [400, 'cool'],
    ],
    faces: [
      [COMES + 6, 'cool'],
      [LAST + 6, 'strain'],
      [400, 'smug'],
    ],
    sheathe: [
      [-2, -1, COMES + 6],
      [FLOWER + 14, HOME],
    ],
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
      { at: 43, zoom: 1.2, orbit: 0.1, on: 0.7, h: 215, cut: true, ease: 0.2, to: { zoom: 1.35 } },
      // she doesn't look round
      {
        at: 74,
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
        at: COMES,
        zoom: 1.35,
        orbit: -0.2,
        on: 0.7,
        h: 190,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.5, orbit: -0.05 },
      },
      {
        at: KNOCKS[1] - 6,
        zoom: 1.7,
        orbit: 0.35,
        on: 0.85,
        h: 110,
        rise: -60,
        cut: true,
        ease: 0.4,
        to: { orbit: 0.2 },
      },
      {
        at: KNOCKS[3] - 4,
        zoom: 1.4,
        orbit: -0.25,
        on: 0.7,
        h: 150,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.75, h: 110 },
      },
      { at: LAST + 8, zoom: 3.2, orbit: 0.15, on: 1, h: 46, cut: true, ease: 0.5, to: { zoom: 3.5 } },
      { at: FLOWER - 16, zoom: 1.9, orbit: -0.3, on: 0.6, h: 130, cut: true, ease: 0.4, to: { zoom: 2.1 } },
      { at: FLOWER + 14, zoom: 3, orbit: 0.2, on: 1, h: 62, cut: true, ease: 0.5, to: { zoom: 3.2 } },
      {
        at: HOME - 12,
        zoom: 1.6,
        orbit: 0.1,
        on: 0.6,
        h: 150,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.45, orbit: -0.1 },
      },
    ],
    cues: [
      [6, (q) => q.cry('foe', 'gurgle')],
      build(12, KILL),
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
        KILL,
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
      ...times(
        Array.from({ length: LAST + 8 - KILL }, (_, i) => KILL + 1 + i),
        (q, i) => {
          const n = KILL + 1 + i;
          if (!i) stack = Stack.of(q.fx.gore.pieces, q.foe.j.hip.x);
          const hit = Math.max(...KNOCKS.filter((at) => at <= n), DOWN);
          stack?.pose(
            since(n),
            stack.foot + settle(n, DOWN - 14, DOWN) * stack.up,
            3 + 20 * settle(n, DOWN - 14, DOWN) * ramp(n, KILL, KILL + 8),
            n < hit ? 0 : Math.exp(-(n - hit) * 0.16),
          );
        },
      ),
      [
        DOWN,
        (q) => {
          q.blow('flesh', 0.5, [
            ['knock', 1],
            ['squish', 1, 0.01],
            ['thud', 0.8],
            ['knock', 0.6, 0.06],
          ]);
          q.fx.splash(q.gut.x, 30, 1.6);
        },
      ],
      [COMES + 1, (q) => q.snd.play([['whoosh', 0.5]])],
      ...times(KNOCKS, (q, i) => {
        const at = { x: q.gut.x, y: -34 };
        stack?.knock(i, -q.dir);
        q.blow(
          'bone',
          0.4 + i * 0.05,
          [
            ['whoosh', 0.6],
            ['knock', 1],
            [i % 2 ? 'crunch' : 'crack', 0.9, 0.01],
            [i % 2 ? 'splat' : 'squish', 0.9, 0.03],
            ['knock', 0.7, 0.1],
          ],
          at,
        );
        q.fx.blood(at.x, at.y, -q.dir, 30, 1.2, 1.6);
        q.fx.gore.spill(at.x, at.y, -q.dir, 3, 1.4, ['meat', 'bone', 'strip', 'kidney']);
        if (i === 0) q.cry('foe', 'yell');
        if (i === 3) q.cry('foe', 'whimper');
        if (i === 5) q.cry('foe', 'shriek');
      }),
      [
        LAST + 7,
        (q) => {
          stack?.behead(q.fx.gore.pieces);
          q.cry('foe', null);
          q.blow(
            'flesh',
            0.35,
            [
              ['splat', 1],
              ['knock', 0.8],
              ['squish', 0.8, 0.04],
            ],
            { x: q.gut.x, y: -20 },
          );
        },
      ],
      [LAST + 20, (q) => q.cry('foe', 'gasp')],
      [
        FLOWER,
        (q) => (
          q.snd.play([
            ['stab', 0.6],
            ['squish', 0.6, 0.02],
          ]),
          q.cry('foe', 'grunt'),
          q.fx.petals(q.gut.x, -90, 24)
        ),
      ],
      [FLOWER + 16, (q) => q.snd.play([['slide', 0.8]])],
      [
        HOME,
        (q) => {
          q.snd.play([['click', 1]]);
          q.snd.ching();
          q.fx.petals(q.gut.x, -240, 60);
        },
      ],
      [
        TOPPLE + 10,
        (q) =>
          q.blow(
            'flesh',
            0.15,
            [
              ['thud', 0.6],
              ['squish', 0.7, 0.02],
            ],
            { x: q.gut.x, y: -20 },
          ),
      ],
    ],
  },
  keeps: true,
  set({ part, n, dir, mark }): Placed[] {
    if (part !== 'fatal' || n < FLOWER || !stack) return [];
    const { at, rot } = lone(n, dir, mark);
    // it goes where the head goes
    return [
      {
        id: 'mum',
        x: at.x + Math.sin(rot) * 58,
        y: at.y - Math.cos(rot) * 58,
        z: 14,
        rz: -rot,
        s: 1.7 * Math.min(1, (n - FLOWER) / 3),
      },
    ];
  },
  // every cut she has made hangs in the air as a line of light, until they open
  draw(c, p) {
    const { foe, part, n } = p;
    if (part === 'fatal' && stack && n >= LAST + 7) {
      const { at, rot } = lone(n, p.dir, p.mark);
      severed(c, foe, { ...at, z: 12 }, rot, 1.05);
      return;
    }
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
