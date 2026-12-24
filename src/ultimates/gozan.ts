// NINE PITS POUNDING. One slam to open the ground, seven fists faster and faster, and one from the sky.
import type { MoveId, Ultra } from '../moves.ts';
import { CROUCH, wrestle, type Atk, type Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { build, FLOORED, flurry, type Cue, type Show, snaps } from './show.ts';

const FISTS = [46, 55, 63, 70, 76, 81, 85];
const DROP = 122;

export const ultra: Ultra = {
  name: 'NINE PITS POUNDING',
  room: [200, 220],
  own: [
    { at: 0, x: -96 },
    { at: 34, x: -96 },
    { at: 42, x: -74 },
    { at: 88, x: -74 },
    { at: 96, x: -74 },
    { at: 112, x: -40, y: -520 },
    { at: 115, x: -34, y: -530 },
    { at: DROP, x: -66, y: 0, slam: true },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: 9, x: 0 },
    { at: 21, x: -96, y: -330, rot: -90 },
    { at: 26, x: -110, y: -345, rot: -84 },
    { at: 33, x: 0, y: 0, rot: -90, slam: true },
    { at: 38, x: 4, y: -26, rot: -84 },
    { at: 43, x: 4, y: 0, rot: -90 },
    // jumps under every fist
    ...FISTS.flatMap((at, i) => [
      { at, x: 4, y: 0, rot: -90 },
      { at: at + 2, x: 4, y: -12 - i * 2, rot: -86 },
    ]),
    { at: 92, x: 4, y: 0, rot: -90 },
    { at: DROP, x: 4, y: 0, rot: -90 },
  ],
  hits: [
    { at: 33, dmg: 6, y: -24, gore: 4, kind: 'blunt', power: 'heavy', stop: 9 },
    ...FISTS.map((at, i) => ({
      at,
      dmg: 2.5,
      y: -40,
      gore: i < 3 ? 2 : 3,
      kind: 'blunt' as const,
      stop: i < 4 ? 4 : 2,
    })),
  ],
  end: { at: DROP, dmg: 16.5, y: -50, gore: 7, kind: 'blunt', vx: 5, vy: -20 },
  fatal: {
    own: [
      { at: 0, x: -66 },
      { at: 26, x: -66 },
      { at: 44, x: -20, y: -470 },
      { at: 48, x: -14, y: -480 },
      { at: 56, x: -40, y: 0, slam: true },
    ],
    foe: [{ at: 0, x: 4, y: 0, rot: -90 }],
    hits: [
      { at: 10, dmg: 5, y: -40, gore: 4, kind: 'blunt', stop: 4 },
      { at: 18, dmg: 5, y: -40, gore: 5, kind: 'blunt', stop: 5 },
    ],
    kill: { at: 56, style: 'flat', stop: 26 },
    end: 200,
  },
};

const legs: Pose = [50, -6, -36, -54],
  { clinch, hoist, slam } = wrestle(legs),
  left: Atk = {
    wind: [30, -10, 150, 200, 50, 40, ...CROUCH, 0, 0],
    hit: [62, -20, 26, 8, 150, 190, ...CROUCH, 0, 0],
  },
  right: Atk = {
    wind: [30, -10, 50, 40, 150, 200, ...CROUCH, 0, 0],
    hit: [62, -20, 150, 190, 26, 8, ...CROUCH, 0, 0],
  },
  /** Both fists over his head, knees up. */
  sky: Pose = [-18, -20, 186, 210, 178, 204, 62, -50, 30, -70, 0, 0],
  landed: Pose = [74, -14, 26, 6, 34, 12, ...CROUCH, 0, 0],
  roar: Pose = [-24, -40, 118, 196, -112, -190, 40, 2, -40, -30, 0, 0];

/** The ground breaks, and burns. */
const quake = (q: Cue, k: number, layers: Layer[]) => {
  q.blow('stone', 0.3 + k * 0.43, layers);
  for (const s of [1, -1])
    q.fx.sparks(q.gut.x, -12, s, Math.round(6 + k * 22), ['#ff8a1f', '#ff2a2a', '#ffe14a']);
};
/** What each fist breaks. */
const BREAKS: Layer[][] = [
  [['crack', 1]],
  [
    ['squish', 1],
    ['crack', 0.4],
  ],
  [['crunch', 1]],
  [
    ['snap', 1],
    ['wet', 0.6],
  ],
  [
    ['skull', 1],
    ['teeth', 0.6, 0.03],
  ],
  [
    ['pop', 1],
    ['squish', 0.8],
  ],
  [
    ['spine', 1],
    ['crunch', 0.8],
  ],
];
/** From the floor, as he hangs in the air. */
const leap = { zoom: 1.1, orbit: 0.2, on: 0, h: 300, rise: -230, ease: 0.2 };

export const show = (A: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [1.25, 0.34, 0.1],
  wash: 0.7,
  kal: 0,
  omen: { pose: roar, zoom: 1.7, h: 220, orbit: 0.3 },
  scene: {
    poses: [
      [10, clinch, 0.5],
      [27, hoist, 0.3],
      [40, slam, 0.65],
      ...flurry(FISTS, [left, right], 4, 5),
      [96, [40, 10, 20, 10, 20, 10, ...CROUCH, 0, 0], 0.4],
      [117, sky, 0.35],
      [180, landed, 0.85],
    ],
    foe: [
      [33, [-14, -30, -30, -10, 30, 20, 16, -10, -10, -30, 0, 0], 0.4],
      [140, FLOORED, 0.4],
    ],
    grips: [
      [0, 11, 'neck', 'both'],
      [13, 33, 'waist', 'both'],
    ],
    shots: [
      { at: 0, zoom: 1.12, orbit: -0.2, on: 0.4, rise: -60, h: 230, ease: 0.2 },
      { at: 30, zoom: 1.3, orbit: 0.25, on: 0.8, h: 130, ease: 0.3 },
      { at: 46, zoom: 1.45, orbit: 0.36, on: 0.7, h: 150, cut: true, ease: 0.02 },
      { at: 70, zoom: 1.75, orbit: -0.3, on: 0.8, h: 130, cut: true, ease: 0.04 },
      { at: 96, ...leap },
      { at: 116, zoom: 1.05, orbit: 0, on: 1, h: 200, ease: 0.5 },
    ],
    cues: [
      [
        11,
        (q) => {
          q.snd.play([
            ['grab', 1],
            ['cloth', 0.6, 0.04],
          ]);
          q.cry('foe', 'yell');
        },
      ],
      [24, (q) => q.snd.play([['heave', 0.8]])],
      [
        33,
        (q) => {
          quake(q, 0.8, [
            ['shatter', 0.8],
            ['thud', 1],
            ['crunch', 0.9, 0.01],
          ]);
          q.cry('foe', 'choke');
          q.wave(q.gut, 0.9);
        },
      ],
      snaps(FISTS[4], 'ribs', { way: { x: 0, y: 1 } }),
      ...FISTS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          quake(q, 0.1 + i * 0.07, [['thud', 0.7 + i * 0.04], ...BREAKS[i]]);
          if (i % 2) q.hang();
          if (i === 1) q.cry('foe', 'scream');
          if (i === 5) q.cry('foe', 'gurgle');
          if (i > 2) q.fx.gore.spill(q.gut.x, -30, i % 2 ? 1 : -1, 2, 1.1);
        },
      ]),
      [
        96,
        (q) =>
          q.snd.play([
            ['heave', 1],
            ['thud', 0.5],
          ]),
      ],
      build(97, DROP),
      [
        DROP,
        (q) => {
          q.cry('foe', null);
          quake(q, 1.65, [
            ['shatter', 1],
            ['crunch', 1],
            ['sub', 1],
            ['flame', 0.7, 0.04],
            ['splat', 1, 0.06],
          ]);
          q.wave(q.gut, 2);
          q.fx.ring(q.gut.x, 0, 420, '#ff8a1f');
          q.fx.ring(q.gut.x, 0, 260, '#ffffff');
          q.fx.gutSpill(q.gut.x, -30, 1, 1);
          q.fx.gutSpill(q.gut.x, -30, -1, 1);
        },
      ],
    ],
  },
  fatal: {
    poses: [
      ...flurry([10, 18], [left, right], 4, 6),
      [26, [40, 10, 20, 10, 20, 10, ...CROUCH, 0, 0], 0.4],
      [50, sky, 0.35],
      [110, landed, 0.85],
      [150, roar, 0.12],
      [200, P.win, 0.1],
    ],
    foe: [[60, FLOORED, 0.4]],
    shots: [
      { at: 0, zoom: 1.7, orbit: -0.3, on: 0.8, h: 130, ease: 0.2 },
      { at: 26, ...leap },
      { at: 50, zoom: 1, orbit: 0, on: 1, h: 190, ease: 0.5 },
      { at: 100, zoom: 1.25, orbit: 0.3, on: 0.2, h: 200, rise: -120, ease: 0.03 },
    ],
    cues: [
      [2, (q) => q.cry('foe', 'plea')],
      [
        10,
        (q) => {
          quake(q, 0.3, [
            ['thud', 1],
            ['snap', 1],
          ]);
          q.cry('foe', 'scream');
        },
      ],
      [
        18,
        (q) => {
          quake(q, 0.5, [
            ['thud', 1],
            ['pop', 1],
            ['squish', 1, 0.02],
          ]);
          q.cry('foe', 'gurgle');
        },
      ],
      [28, (q) => q.snd.play([['heave', 1]])],
      build(30, 56),
      [
        56,
        (q) => {
          // through them, and into the floor
          q.cry('foe', null);
          quake(q, 1.7, [
            ['shatter', 1],
            ['skull', 1],
            ['squish', 1],
            ['sub', 1],
            ['gush', 0.9, 0.05],
          ]);
          q.fx.ring(q.gut.x, 0, 480, '#ff8a1f');
          q.flash(0.7, [1, 0.35, 0.05]);
        },
      ],
      [112, (q) => (q.snd.boom(), q.cry('own', 'yell'))],
    ],
  },
  // hellfire out of the cracks, higher with every pit
  draw(c, { foe, f, part, n, t }) {
    if (part === 'move' || (part === 'scene' && n < 33)) return;
    const pits = part === 'fatal' ? 9 : 1 + FISTS.filter((at) => at <= n).length + (n >= DROP ? 4 : 0),
      last = part === 'fatal' ? (n > 56 ? 56 : 0) : ([...FISTS, DROP].filter((at) => at <= n).at(-1) ?? 33),
      kick = Math.max(0, 1 - (n - last) / 14),
      x0 = f.x + (foe.j.hip.x - f.x) * 0.9;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const side = i - 4,
        x = x0 + side * (26 + pits * 5),
        // it burns behind the fists, and leaves the middle, where the guts are, clear
        tall =
          (14 + pits * 9 + kick * 90) *
          (0.35 + Math.abs(side) * 0.22) *
          (0.8 + 0.2 * Math.sin(t * 0.5 + i * 2)),
        w = 11 + pits;
      for (const [col, k] of [
        ['#ff2a2a', 1],
        ['#ff8a1f', 0.66],
        ['#ffe9a0', 0.3],
      ] as const) {
        c.globalAlpha = 0.5;
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(x - w * k, 6);
        c.quadraticCurveTo(x - w * k, -tall * k * 0.5, x + Math.sin(t * 0.3 + i) * 8, -tall * k);
        c.quadraticCurveTo(x + w * k, -tall * k * 0.5, x + w * k, 6);
        c.fill();
      }
    }
    c.restore();
  },
});
