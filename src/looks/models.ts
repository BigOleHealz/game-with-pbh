// The fighters who are 3D models. Each needs models/<id>.glb, made by tools/rig-model.py.
import type { CharId } from '../moves.ts';
import { WISHED } from '../finishers/gozan.ts';
import { CROUCH, mix, wrestle, type Atk, type Pose } from '../poses.ts';
import type { C2, Palette } from '../rig.ts';
import type { Poses } from '../ultimates/show.ts';
import { show as ace } from '../ultimates/ace.ts';
import { show as dusty } from '../ultimates/dusty.ts';
import { show as nibbles } from '../ultimates/nibbles.ts';
import { show as folly } from '../ultimates/folly.ts';
import { show as gozan } from '../ultimates/gozan.ts';
import { show as snooze } from '../ultimates/snooze.ts';
import { show as stache } from '../ultimates/stache.ts';
import * as acts from './acts.ts';
import * as basics from './basics.ts';
import { gozan as drawn } from './gozan.ts';
import { brawler, strikes, type ModelLook } from './model.ts';
import { vesna } from './vesna.ts';

/** Shut and rattling at first, and then with the lid ajar and something looking out. */
function jack(c: C2, p: Palette, age: number, t: number) {
  const armed = age > 26,
    shake = armed
      ? Math.sin(t * 1.3) * 1.6 * Math.max(0, Math.sin(t * 0.09))
      : (26 - age) * 0.25 * Math.sin(age);
  c.save();
  c.rotate(shake * 0.03);
  inked(c, new Path2D('M-34,-52 L34,-52 L34,0 L-34,0 Z'), '#341548');
  c.fillStyle = '#157a5c';
  c.fill(new Path2D('M0,-50 L16,-26 L0,-2 L-16,-26 Z M-33,-50 L-17,-50 L-33,-26 Z M33,-2 L17,-2 L33,-26 Z'));
  c.strokeStyle = '#d9a93f';
  c.lineWidth = 4;
  c.stroke(new Path2D('M-32,-50 L32,-50 L32,-2 L-32,-2 Z'));
  // the handle goes round by itself
  const a = age * 0.16;
  c.beginPath();
  c.moveTo(34, -26);
  c.lineTo(42, -26);
  c.lineTo(42 + Math.cos(a) * 5, -26 + Math.sin(a) * 14);
  c.stroke();
  if (armed) {
    inked(c, new Path2D('M-34,-52 L34,-52 L34,-60 L-34,-60 Z'), '#0c0412', 3);
    c.fillStyle = p.glow;
    const look = Math.sin(t * 0.05) * 8;
    for (const x of [-10, 10]) c.fillRect(x + look - 5, -58, 10, 4);
  }
  c.save();
  c.translate(-34, armed ? -60 : -52);
  c.rotate(armed ? -0.12 : 0);
  inked(c, new Path2D('M-3,0 L71,0 L71,-10 L-3,-10 Z'), '#7a1230');
  c.restore();
  c.restore();
}

const { hp, lp, chp, lk, sp } = strikes;
const grab: Pose = [26, -8, 96, 96, 84, 90, -36, -54, 50, -6, 0, 0];
const axe: Atk = {
  wind: [-24, -30, 172, 206, 164, 200, -26, -40, 40, -8, 0, 0],
  hit: [58, -6, 40, 22, 34, 20, -52, -76, 74, -10, 0, 0],
};
const { clinch, hoist } = wrestle([-36, -54, 50, -6]);
const knee: Pose = [-6, 6, 70, 100, 70, 100, 100, -30, -6, -18, 0, 0];
const back: Pose = [-22, -20, 80, 90, 80, 90, -20, -40, 36, -10, 0, 0];
const butt: Pose = [38, 16, 80, 110, 80, 110, -44, -58, 56, -4, 0, 0];
/** Somebody held by the ankles, on the floor in front of him, and on the floor behind. */
const onFloor: Pose = [60, -4, 50, 40, 46, 36, ...CROUCH, 0, 0],
  behindHim: Pose = [-36, -20, 222, 242, 218, 238, -24, -70, 58, -18, 0, 0];
const slump: Pose = [6, 26, -6, 4, 8, 14, -12, -22, 14, -4, 0, 0];

/** What the winner does with themselves once it is over: the last part of a finisher. */
const after = (all: Poses, t: number): [Pose, number] => {
  const [, pose, rate] = all.find(([until]) => t < until) ?? all[all.length - 1];
  return [pose, rate];
};
const EASY = [-16, -14, 16, 2, 0, 0] as const;
/** Looks up, holds out a hand, and greets what lands in it. */
const HEIR: Poses = [
  [190, [-6, -20, 10, 40, -8, 30, ...EASY], 0.1],
  [214, [-14, -30, 62, 108, -8, 30, ...EASY], 0.14],
  [220, [-2, 6, 46, 92, -8, 30, ...EASY], 0.5],
  [234, [-2, 0, 58, 118, -8, 30, ...EASY], 0.14],
  // hat off to them
  [258, [6, 18, 58, 118, 100, 196, ...EASY], 0.14],
  [290, [2, -4, 60, 122, 10, 40, ...EASY], 0.2],
];

/** Looks at what is left, bends down for some of it, and juggles. */
const JUGGLER: Poses = [
  [176, [4, 14, 14, 50, -10, 24, ...EASY], 0.1],
  [198, [54, 20, 24, 8, 40, 16, 30, -62, -20, -70, 0, 0], 0.16],
  ...Array.from({ length: 10 }, (_, i): Poses[number] => [
    208 + i * 9,
    [-6, -16, i % 2 ? 46 : 26, i % 2 ? 116 : 92, i % 2 ? 26 : 50, i % 2 ? 92 : 118, ...EASY],
    0.26,
  ]),
];

/** Finds a comb in what is left, and sees to his moustache. */
const GROOM: Poses = [
  [204, [58, 20, 34, 16, 20, 10, 30, -62, -20, -70, 0, 0], 0.14],
  ...[0, 1, 2, 3].flatMap((i): Poses => [
    [230 + i * 16, [-2, 4, 54, 158, -6, 24, ...EASY], 0.18],
    [238 + i * 16, [-2, -6, 40, 172, -6, 24, ...EASY], 0.2],
  ]),
  [300, [-6, -14, 30, 60, -30, 60, ...EASY], 0.16],
];

/** Over his head with them, and pulls. Then he finds the wishbone, shuts his eyes, and pulls that too. */
const aloft: Pose = [-8, -30, 166, 186, -164, -186, -26, -38, 28, -6, 0, 0],
  apart: Pose = [-14, -38, 122, 112, -122, -112, -36, -46, 36, 0, 0, 0],
  wish: Pose = [6, 8, 62, 112, 58, 108, -16, -26, 22, -6, 0, 0];
const wishbone = (t: number): [Pose, number] =>
  t < 24
    ? [grab, 0.25]
    : t < 72
      ? [aloft, 0.12]
      : t < 140
        ? [mix(aloft, apart, 0.2 + ((t - 72) / 68) * 0.3 + Math.sin(t * 1.9) * 0.08), 0.4]
        : t < 172
          ? [apart, 0.5]
          : after(WISH, t);
const WISH: Poses = [
  // something catches his eye
  [190, [58, 14, 34, 22, 20, 12, 30, -62, -20, -70, 0, 0], 0.18],
  [230, wish, 0.16],
  [WISHED, [4, 14, 66, 118, 62, 114, -16, -26, 22, -6, 0, 0], 0.12],
  [WISHED + 9, [-4, -14, 84, 74, 34, 60, -20, -30, 26, -4, 0, 0], 0.8],
  // his is the longer half
  [WISHED + 34, [-4, -4, 74, 142, 6, 40, -16, -26, 22, -4, 0, 0], 0.2],
  [340, [-22, -36, 150, 178, -60, -20, -24, -26, 26, 0, 0, 0], 0.2],
];

/** Finds something soft, and is asleep on his feet with it a moment later. */
const PILLOW: Poses = [
  [178, [10, 30, -4, 6, 8, 16, -12, -22, 14, -4, 0, 0], 0.08],
  [202, [58, 20, 34, 16, 28, 12, 30, -62, -20, -70, 0, 0], 0.14],
  [222, [-10, -20, 44, 128, 40, 122, ...EASY], 0.16],
  [330, [10, 34, 44, 158, 38, 152, ...EASY], 0.08],
];

/** Bites, from wherever they are. */
const FEEDING: Poses = [
  [38, [12, -10, 40, 100, 50, 110, -20, -44, 28, -14, 0, 0], 0.2],
  ...[44, 58, 72, 86].flatMap((at, i): Poses => [
    [at - 2, [-14, -30, -40, 0, -30, 10, -40, -84, 44, -60, 0, 0], 0.55],
    [at + 6, [44 - i * 6, -34, 90, 84, 84, 78, -40, -60, 50, -10, 0, 0], 0.85],
  ]),
  // and stands there, chewing, while they work out what has happened
  ...Array.from({ length: 7 }, (_, i): Poses[number] => [
    100 + i * 6,
    [6, i % 2 ? 6 : -8, 60, 130, 56, 126, -14, -34, 22, -10, 0, 0],
    0.4,
  ]),
  [176, [-2, -14, 30, 60, 26, 56, -14, -30, 20, -8, 0, 0], 0.2],
  // seconds
  [200, [56, 10, 40, 30, 36, 26, ...CROUCH, 0, 0], 0.18],
  [226, [-8, -34, 120, 150, 116, 146, -14, -30, 20, -8, 0, 0], 0.2],
  ...Array.from({ length: 6 }, (_, i): Poses[number] => [
    232 + i * 6,
    [4, i % 2 ? 8 : -6, 62, 134, 58, 130, -14, -30, 20, -8, 0, 0],
    0.4,
  ]),
  [330, [-4, -16, 40, 120, 44, 124, -10, -18, 14, -4, 0, 0], 0.16],
];

/** Throws the saw away, pulls one thing after another out of what is still standing, hand over hand, and bows. */
const SCARVES: Poses = [
  [164, [-30, -26, 172, 214, -40, 30, -18, -30, 30, -8, 0, 0], 0.45],
  [180, [18, -4, 82, 84, 30, 90, -30, -46, 42, -4, 0, 0], 0.24],
  ...Array.from({ length: 6 }, (_, i): Poses[number][] => [
    [
      186 + i * 12,
      [24, -2, i % 2 ? 40 : 84, i % 2 ? 118 : 78, i % 2 ? 80 : 36, i % 2 ? 74 : 116, -32, -48, 44, -4, 0, 0],
      0.5,
    ],
    [
      192 + i * 12,
      [
        2,
        -14,
        i % 2 ? 26 : 74,
        i % 2 ? 140 : 112,
        i % 2 ? 72 : 22,
        i % 2 ? 108 : 138,
        -22,
        -36,
        34,
        -4,
        0,
        0,
      ],
      0.35,
    ],
  ]).flat(),
  [262, [-24, -30, 150, 168, 136, 160, -14, -20, 18, 2, 0, 0], 0.55],
  [282, [-14, -22, 128, 150, 118, 140, ...EASY], 0.2],
  [312, [62, 16, 34, 88, -104, -70, ...EASY], 0.14],
  [500, [4, 26, 66, 150, -34, 60, ...EASY], 0.12],
];

/** A streak behind something thrown. */
function streak(c: C2, p: Palette, t: number, len: number, w: number) {
  for (const [col, m] of [
    [p.glow2, 1],
    [p.glow, 0.6],
    ['#ffffff', 0.25],
  ] as const) {
    const l = len * (0.85 + 0.15 * Math.sin(t * 0.9 + m * 5));
    c.fillStyle = col;
    c.globalAlpha = 0.85;
    c.beginPath();
    c.moveTo(-l * (0.5 + m / 2), 0);
    c.quadraticCurveTo(-l * 0.3, -w * m * 1.2, 0, -w * m);
    c.lineTo(0, w * m);
    c.quadraticCurveTo(-l * 0.3, w * m * 1.2, -l * (0.5 + m / 2), 0);
    c.fill();
  }
  c.globalAlpha = 1;
}
/** Steel jaws on the floor, which spring open once it is ready. */
function bearTrap(c: C2, p: Palette, age: number) {
  const open = Math.min(1, age / 18),
    tooth = (x: number, y: number, a: number) =>
      new Path2D(`M${x - 5},${y} L${x + Math.sin(a) * 20},${y - Math.cos(a) * 20} L${x + 5},${y} Z`);
  inked(c, new Path2D('M-44,2 L-40,-8 L40,-8 L44,2 Z'), '#4c4658', 4);
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const k = i / 3;
      inked(c, tooth(s * (12 + k * 28), -8 - (1 - k) * 4, s * (0.15 + open * 0.55)), '#cfd3e6', 3);
    }
  inked(c, new Path2D('M-12,-8 L-8,-14 L8,-14 L12,-8 Z'), age > 18 && age % 40 < 8 ? '#fff' : p.glow2, 3);
}
/** A drifting cloud of sleep. */
function yawn(c: C2, p: Palette, age: number) {
  const grow = Math.min(1, 0.45 + age / 26);
  c.save();
  c.scale(grow, grow);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + age * 0.05,
      r = i ? 38 : 0;
    c.globalAlpha = 0.34;
    c.fillStyle = i % 2 ? p.glow : p.glow2;
    c.beginPath();
    c.arc(Math.cos(a) * r, Math.sin(a) * r, 34 - (i % 3) * 5, 0, 7);
    c.fill();
  }
  c.restore();
}
const inked = (c: C2, p: Path2D, fill: string, w = 5) => {
  c.lineJoin = 'round';
  c.strokeStyle = '#07020f';
  c.lineWidth = w * 2;
  c.stroke(p);
  c.fillStyle = fill;
  c.fill(p);
};

export const MODELS = {
  dusty: {
    height: 374,
    basics: basics.dusty,
    acting: acts.dusty.acting,
    faces: acts.dusty.faces,
    sleeve: 0.25,
    hands: 'bare',
    hair: 'under a hat',
    pal: [
      { a: '#7a5a3c', rim: '#ffc27a', glow: '#ffb43a', glow2: '#ff4a1f' },
      { a: '#7d2f8c', rim: '#c8a0ff', glow: '#c07aff', glow2: '#5a2aff' },
    ],
    poses: { ...acts.stances(acts.dusty), win: [-6, -14, -30, 64, 100, 196, -16, -14, 16, 2, 0, 0] }, // a hand to the hat
    attacks: {
      // slides a trap along the floor
      dsp: {
        wind: [22, 0, -70, -50, 40, 100, -24, -44, 40, -20, 0, 0],
        hit: [46, -10, 66, 52, -20, 40, -48, -66, 74, -20, 0, 0],
        still: true,
      },
      // one turn overhead, then out
      bsp: {
        wind: [-8, -6, 172, 200, 50, 110, -24, -38, 30, -10, 0, 0],
        hit: [32, -10, 96, 92, 60, 90, -42, -56, 60, -4, 0, 0],
        follow: [-24, -4, 30, 112, 40, 110, -30, -56, 46, -10, 0, 0],
        still: true,
      },
    },
    throws: {
      fwd: {
        poses: [
          [14, clinch, 0.35],
          [19, knee, 0.6],
          [24, clinch, 0.4],
          [30, knee, 0.6],
          [36, clinch, 0.35],
          [41, lk.wind, 0.6],
          [54, lk.hit, 0.75],
        ],
        grips: [[0, 37, 'neck', 'both']],
      },
      back: {
        poses: [
          [14, clinch, 0.35],
          [26, hoist, 0.3],
          [36, [-30, -20, 210, 230, 210, 230, 40, -20, -20, -60, 0, 0], 0.5],
          [43, lk.wind, 0.5],
          [56, lk.hit, 0.75],
        ],
        grips: [[0, 33, 'neck', 'both']],
      },
    },
    ultra: dusty,
    finisher: (t) =>
      t < 24
        ? [grab, 0.2]
        : t < 30
          ? [lk.wind, 0.6]
          : t < 48
            ? [lk.hit, 0.7]
            : t < 60
              ? [chp.wind, 0.4]
              : t < 116
                ? [chp.hit, 0.6]
                : t < 124
                  ? [hp.wind, 0.5]
                  : t < 156
                    ? [hp.hit, 0.8]
                    : after(HEIR, t),
    // a red-hot horseshoe
    drawShot(c, p, t, { mv, t: age }) {
      if (mv === 'dsp') return bearTrap(c, p, age);
      streak(c, p, t, 150, 24);
      c.rotate(t * 0.35);
      const s = new Path2D(
        'M-20,22 L-24,-4 A24,24 0 0 1 24,-4 L20,22 L9,20 L12,-3 A12,12 0 0 0 -12,-3 L-9,20 Z',
      );
      inked(c, s, '#ff9a3a');
      c.fillStyle = '#5a1408';
      for (const [x, y] of [
        [-17, 4],
        [-14, -12],
        [0, -20],
        [14, -12],
        [17, 4],
      ])
        c.fillRect(x - 2, y - 2, 4, 5);
    },
  },
  ace: {
    height: 362,
    sleeve: 0.03,
    hands: 'bare',
    hair: 'under a hat',
    basics: basics.ace,
    acting: acts.ace.acting,
    faces: acts.ace.faces,
    poses: acts.stances(acts.ace),
    pal: [
      { a: '#d8c6a8', rim: '#9fe8ff', glow: '#5ad0ff', glow2: '#2a5aff' },
      { a: '#2f63b8', rim: '#ffd27a', glow: '#ffd23a', glow2: '#ff5a1f' },
    ],
    attacks: {
      // a pitcher's throw
      sp: {
        wind: [-22, 0, -110, -170, 80, 110, -8, -14, 88, -30, 0, 0],
        hit: [46, -16, 84, 60, -50, 20, -50, -70, 68, -4, 0, 0],
      },
      // feet first
      dsp: {
        wind: [16, -10, 30, 100, 20, 90, -40, -72, 74, -20, 0, 0],
        hit: [-58, 44, -50, -30, -100, -80, 62, -70, 84, 88, 0, 0],
        still: true,
      },
      // the same wind-up as his fastball, but let go early
      bsp: {
        wind: [-26, -6, -116, -172, 74, 104, -8, -14, 90, -30, 0, 0],
        hit: [24, -26, 132, 112, -50, 20, -48, -68, 66, -4, 0, 0],
      },
    },
    throws: {
      fwd: {
        poses: [
          [14, clinch, 0.35],
          [20, knee, 0.6],
          [28, hoist, 0.35],
          [36, [-24, -10, 190, 200, 190, 200, 88, -30, -8, -14, 0, 0], 0.35],
          [50, [46, -16, 84, 60, 80, 60, -50, -70, 68, -4, 0, 0], 0.7],
        ],
        grips: [
          [0, 20, 'neck', 'both'],
          [22, 39, 'waist', 'both'],
        ],
      },
      back: {
        poses: [
          [14, clinch, 0.35],
          [20, knee, 0.6],
          [28, hoist, 0.4],
          [39, [-14, 0, -60, -100, -30, -90, -30, -48, 40, -16, 0, 0], 0.35],
          [52, [4, -20, 110, 130, 130, 140, -46, -58, 60, -4, 0, 0], 0.75],
        ],
        grips: [[0, 27, 'neck', 'both']],
      },
    },
    ultra: ace,
    finisher: (t) =>
      t < 28
        ? [grab, 0.2]
        : t < 34
          ? [lp.wind, 0.6]
          : t < 50
            ? [lp.hit, 0.8]
            : t < 62
              ? [hp.wind, 0.5]
              : t < 84
                ? [hp.hit, 0.8]
                : t < 96
                  ? [chp.wind, 0.5]
                  : t < 138
                    ? [chp.hit, 0.8]
                    : after(JUGGLER, t),
    // a baseball on fire
    drawShot(c, p, t) {
      streak(c, p, t, 210, 17);
      c.rotate(t * 0.5);
      const b = new Path2D();
      b.arc(0, 0, 17, 0, 7);
      inked(c, b, '#fff8ec');
      c.strokeStyle = '#e0203a';
      c.lineWidth = 3;
      c.stroke(new Path2D('M-10,-13 Q-2,0 -10,13 M10,-13 Q2,0 10,13'));
    },
  },
  stache: {
    height: 362,
    sleeve: 0.36,
    hands: 'bare',
    hair: 'short',
    basics: basics.stache,
    acting: acts.stache.acting,
    faces: acts.stache.faces,
    poses: acts.stances(acts.stache),
    pal: [
      { a: '#55506a', rim: '#ff9a9a', glow: '#ff5a3a', glow2: '#d8002b' },
      { a: '#1f8a5a', rim: '#a0ffcf', glow: '#4affa0', glow2: '#00a080' },
    ],
    attacks: {
      // both fists into the ground
      sp: {
        wind: [-18, -12, 172, 200, 160, 192, -30, -46, 24, -15, 0, 0],
        hit: [64, 0, 40, 16, 52, 26, 0, -76, 86, -20, 0, 0],
      },
      dsp: {
        wind: [32, -6, -30, 60, 20, 90, -30, -66, 62, -40, 0, 0],
        hit: [-12, -20, 60, 150, -60, 20, 120, -24, -18, -44, 0, 0],
        still: true,
      },
      // arms wide, then a hook for whoever took the bait
      bsp: {
        wind: [-8, -16, -40, 0, 50, 30, -18, -28, 22, -6, 0, 0],
        hit: [-14, -24, -64, -30, 76, 96, -18, -28, 22, -6, 0, 0],
        follow: [42, -12, 96, 94, -50, 40, -46, -58, 64, -4, 0, 0],
        still: true,
      },
    },
    throws: {
      fwd: {
        poses: [
          [14, clinch, 0.35],
          [15, [20, -6, -40, 60, 80, 100, -30, -48, 44, -10, 0, 0], 0.7],
          [20, [34, -10, 66, 84, 80, 100, -44, -56, 54, -4, 0, 0], 0.85],
          [21, [20, -6, -40, 60, 80, 100, -30, -48, 44, -10, 0, 0], 0.7],
          [26, [34, -10, 66, 84, 80, 100, -44, -56, 54, -4, 0, 0], 0.85],
          [27, [20, -6, -40, 60, 80, 100, -30, -48, 44, -10, 0, 0], 0.7],
          [32, [34, -10, 66, 84, 80, 100, -44, -56, 54, -4, 0, 0], 0.85],
          [39, chp.wind, 0.45],
          [52, chp.hit, 0.8],
        ],
        grips: [[0, 39, 'neck', 'far']],
      },
      back: {
        poses: [
          [14, clinch, 0.35],
          [22, [30, -10, 60, 90, 60, 90, 40, -50, 70, -40, 0, 0], 0.4],
          [30, [-30, -30, 150, 150, 150, 150, 10, -40, 50, -20, 0, 0], 0.35],
          [46, [-84, -40, 200, 190, 200, 190, 50, -50, 70, -40, 0, 0], 0.4],
          [56, brawler.getup, 0.2],
        ],
        grips: [[0, 37, 'waist', 'both']],
      },
    },
    ultra: stache,
    finisher: (t) =>
      t < 28
        ? [grab, 0.25]
        : t < 34
          ? [hp.wind, 0.6]
          : t < 42
            ? [hp.hit, 0.85]
            : t < 48
              ? [lp.wind, 0.7]
              : t < 56
                ? [lp.hit, 0.85]
                : t < 64
                  ? [chp.wind, 0.6]
                  : t < 82
                    ? [chp.hit, 0.8]
                    : t < 128
                      ? [axe.wind, 0.1] // both fists, a long way up
                      : t < 176
                        ? [axe.hit, 0.9]
                        : after(GROOM, t),
    // a wave of broken ground
    drawShot(c, p, t) {
      for (let i = 4; i >= 0; i--) {
        const x = -i * 27,
          h = (112 - i * 17) * (0.8 + 0.2 * Math.sin(t * 0.8 + i * 2)),
          s = new Path2D();
        s.moveTo(x - 22, 8);
        s.lineTo(x - 6, -h * 0.7);
        s.lineTo(x + 6, -h * 0.5);
        s.lineTo(x + 22, -h);
        s.lineTo(x + 27, 8);
        s.closePath();
        inked(c, s, i % 2 ? '#4a3a52' : '#6d5a74', 4);
        c.fillStyle = i % 2 ? p.glow2 : p.glow;
        c.fillRect(x - 14, -8, 34, 10);
      }
    },
  },
  snooze: {
    height: 360,
    basics: basics.snooze,
    acting: acts.snooze.acting,
    faces: acts.snooze.faces,
    sleeve: 0.03,
    hands: 'bare',
    hair: 'short',
    pal: [
      { a: '#8d8478', rim: '#d8b8ff', glow: '#b48aff', glow2: '#5a3aff' },
      { a: '#c04a5a', rim: '#ffe0a0', glow: '#ffb45a', glow2: '#ff3a7a' },
    ],
    poses: {
      ...acts.stances(acts.snooze),
      win: [-10, -22, 150, 226, 146, 222, -12, -10, 12, 2, 0, 0], // a good stretch
    },
    attacks: {
      // on his back, one hand behind his head
      dsp: {
        wind: [36, 20, 20, 40, 10, 30, ...CROUCH, 0, 0],
        hit: [-4, 16, 172, 250, 14, 24, 12, -10, 46, -40, -88, 0],
        still: true,
      },
      bsp: {
        wind: [-16, -30, 150, 226, 146, 222, -14, -20, 16, 0, 0, 0],
        hit: [20, -24, 72, 172, 40, 30, -22, -36, 28, -6, 0, 0],
        still: true,
      },
    },
    throws: {
      fwd: {
        poses: [
          [14, clinch, 0.35],
          [18, back, 0.4],
          [23, butt, 0.7],
          [33, back, 0.3],
          [42, butt, 0.8],
          [54, slump, 0.12],
        ],
        grips: [[0, 37, 'neck', 'both']],
      },
      back: {
        poses: [
          [14, clinch, 0.35],
          [24, [-20, -10, 80, 100, 80, 100, 60, -40, 80, -30, -30, 0], 0.3],
          [44, [-6, 10, 120, 130, 120, 130, 100, 80, 110, 90, -84, 0], 0.35],
          [60, brawler.down, 0.2],
          [70, brawler.getup, 0.2],
        ],
        grips: [[0, 42, 'neck', 'both']],
      },
    },
    ultra: snooze,
    finisher: (t) =>
      t < 60
        ? [slump, 0.08] // nodding off
        : t < 70
          ? [sp.wind, 0.6]
          : t < 78
            ? [sp.hit, 0.85]
            : t < 82
              ? [hp.wind, 0.8]
              : t < 90
                ? [hp.hit, 0.85]
                : t < 94
                  ? [sp.wind, 0.8]
                  : t < 122
                    ? [sp.hit, 0.85]
                    : t < 130
                      ? [chp.wind, 0.6]
                      : t < 165
                        ? [chp.hit, 0.8]
                        : after(PILLOW, t),
    // his slipper
    drawShot(c, p, t, { mv, t: age }) {
      if (mv === 'bsp') return yawn(c, p, age);
      streak(c, p, t, 110, 22);
      c.rotate(t * 0.28);
      inked(
        c,
        new Path2D('M-34,10 C-40,-6 -30,-16 -14,-14 C0,-24 30,-20 36,0 C38,10 30,14 20,14 L-26,14 Z'),
        '#3a3644',
      );
      c.fillStyle = '#c9b49a';
      c.beginPath();
      c.ellipse(-20, -7, 12, 5, 0.1, 0, 7);
      c.fill();
    },
  },
  nibbles: {
    height: 233,
    basics: basics.nibbles,
    acting: acts.nibbles.acting,
    faces: acts.nibbles.faces,
    sleeve: -1,
    coat: true,
    bust: { eyes: 0.6, half: 0.74 },
    skin: '#c98a8a',
    pal: [
      { a: '#d8ccb4', rim: '#ffd0e4', glow: '#ff7ac0', glow2: '#ff2a4a' },
      { a: '#8f6ae0', rim: '#c8ffd8', glow: '#7affb0', glow2: '#2ac0ff' },
    ],
    poses: {
      ...acts.stances(acts.nibbles),
      crouch: [34, -20, 50, 100, 60, 104, ...CROUCH, 0, 0],
      block: [6, 20, 100, 176, 92, 168, -28, -48, 30, -15, 0, 0],
      dash: [52, -40, 40, 20, 60, 40, -50, -75, 70, 5, 0, 0],
      win: [-4, -16, 40, 120, 44, 124, -10, -18, 14, -4, 0, 0],
    },
    attacks: {
      // coughs it up
      sp: {
        wind: [-22, -30, 60, 130, 56, 126, -26, -44, 34, -16, 0, 0],
        hit: [50, -30, -30, 0, -40, -10, -36, -56, 50, -6, 0, 0],
        still: true,
      },
      fsp: {
        wind: [44, 20, ...[60, 130, 56, 126], 100, -40, 96, -46, 0, 0],
        hit: [58, 34, 80, 150, 76, 146, 128, -20, 124, -26, 0, 0],
        still: true,
      },
      // up out of the floor with both claws
      dsp: {
        wind: [58, 20, 20, 10, 16, 6, ...CROUCH, 0, 0],
        hit: [-6, -30, 164, 176, 150, 164, -14, -40, 10, -34, 0, 0],
        still: true,
        hands: 'splay',
      },
      bsp: {
        wind: [36, -30, -70, -40, -60, -30, -46, -90, 50, -70, 0, 0],
        hit: [30, -50, 104, 96, 96, 88, 50, -30, 40, -44, 20, 0],
        follow: [30, 16, 96, 120, 90, 116, 60, -10, 50, -20, 10, 0],
        still: true,
        hands: 'splay',
      },
    },
    throws: {
      fwd: {
        poses: [
          [14, clinch, 0.35],
          [21, [10, -20, 120, 110, 112, 104, 70, -20, 60, -30, 0, 0], 0.4],
          ...[24, 31, 38].flatMap((at): Poses => [
            [at, [24, -30, 110, 100, 104, 96, 80, -10, 70, -20, 0, 0], 0.75],
            [at + 5, [-10, 10, 110, 100, 104, 96, 80, -10, 70, -20, 0, 0], 0.5],
          ]),
          [58, [-46, 34, -30, 0, -40, -10, 96, 90, 88, 84, 0, 0], 0.75],
        ],
        grips: [[0, 43, 'neck', 'both']],
      },
      back: {
        poses: [
          [14, clinch, 0.35],
          [21, [40, -10, 70, 60, 64, 54, ...CROUCH, 0, 0], 0.4],
          [27, hoist, 0.5],
          [33, [-30, -20, 210, 230, 204, 224, -20, -40, 36, -10, 0, 0], 0.6],
          [38, hoist, 0.5],
          [44, [40, -10, 70, 60, 64, 54, ...CROUCH, 0, 0], 0.6],
          [50, hoist, 0.5],
          [60, [-30, -20, 210, 230, 204, 224, -20, -40, 36, -10, 0, 0], 0.6],
        ],
        grips: [[15, 55, 'foot', 'both']],
      },
    },
    ultra: nibbles,
    finisher: (t) => after(FEEDING, t),
    // hair, and what else went down that day
    drawShot(c, p, t) {
      streak(c, p, t, 90, 26);
      c.rotate(t * 0.3);
      const s = new Path2D();
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2,
          r = i % 2 ? 22 : 33 + (i % 3) * 4;
        s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      s.closePath();
      inked(c, s, '#6b5648', 4);
      c.lineWidth = 3;
      c.strokeStyle = '#3a2a28';
      c.stroke(new Path2D('M-18,-6 Q0,-20 16,-4 M-14,10 Q4,-2 18,12 M-6,18 Q2,6 12,18'));
      inked(c, new Path2D('M-26,-14 L6,-2 L4,4 L-28,-8 Z'), '#efe6d0', 3);
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(12, -10, 8, 0, 7);
      c.fill();
      c.fillStyle = '#1a0008';
      c.beginPath();
      c.arc(14, -10, 3.4, 0, 7);
      c.fill();
    },
  },
  folly: {
    height: 366,
    hood: 32,
    sleeve: 0.45,
    basics: basics.folly,
    acting: acts.folly.acting,
    faces: acts.folly.faces,
    poses: acts.stances(acts.folly),
    skin: '#ece4da',
    pal: [
      { a: '#157a5c', rim: '#ffd98a', glow: '#4affc0', glow2: '#a03aff' },
      { a: '#9a1c30', rim: '#a8d8ff', glow: '#ffd23a', glow2: '#ff2a4a' },
    ],
    attacks: {
      // from the wrist
      sp: {
        wind: [-8, 6, 58, 186, -50, 10, -24, -40, 38, -14, 0, 0],
        hit: [28, -14, 94, 88, -80, -40, -46, -58, 60, -4, 0, 0],
      },
      // out of the air, with both hands
      fsp: {
        wind: [40, 20, 80, 150, 76, 146, 60, -60, 40, -70, 0, 0],
        hit: [46, -18, 92, 74, 70, 96, -50, -66, 66, 0, 0, 0],
      },
      // set down, and patted
      dsp: {
        wind: [50, 0, 54, 60, 40, 50, ...CROUCH, 0, 0],
        hit: [60, -10, 60, 40, -90, -120, ...CROUCH, 0, 0],
        still: true,
      },
      // after a good look round to see who is watching
      bsp: {
        wind: [2, 34, -40, 30, -34, 40, -70, -120, 6, -10, 0, 0],
        hit: [-30, 26, -70, -40, -90, -60, 74, 62, -10, -16, 0, 0],
        still: true,
      },
    },
    throws: {
      fwd: {
        poses: [
          [14, [6, -10, 86, 92, -84, -128, -20, -30, 28, -6, 0, 0], 0.35],
          [20, [2, 6, 82, 100, -84, -128, -20, -30, 28, -6, 0, 0], 0.5],
          [26, [-10, -20, 92, 110, 120, 160, -20, -30, 28, -6, 0, 0], 0.6],
          [32, [4, 4, 80, 90, 130, 170, -20, -30, 28, -6, 0, 0], 0.6],
          [40, [-10, -20, 92, 110, 120, 160, -20, -30, 28, -6, 0, 0], 0.6],
          [56, [20, -8, 90, 90, -90, -130, -40, -50, 50, 0, 0, 0], 0.7],
        ],
        grips: [[0, 40, 'waist', 'near']],
      },
      back: {
        poses: [
          [14, clinch, 0.35],
          [22, [40, 20, 60, 40, -100, -130, -20, -30, 40, -4, 0, 0], 0.4],
          [38, [-6, 16, -60, -90, -100, -140, 80, 40, -10, -14, 0, 0], 0.4],
          [56, [58, 18, 34, 88, -104, -70, ...EASY], 0.3],
        ],
        grips: [[0, 24, 'neck', 'both']],
      },
    },
    ultra: folly,
    finisher: (t) =>
      t < 22
        ? [[20, -14, 58, 140, 40, 126, -20, -40, 28, -14, 0, 0], 0.25]
        : t < 28
          ? [basics.folly.hp.wind, 0.7]
          : t < 38
            ? [basics.folly.hp.hit, 0.85]
            : t < 57
              ? [[-8, -12, 96, 136, -40, 40, ...EASY], 0.3] // behold
              : t < 146
                ? Math.floor((t - 57) / 5.5) % 2
                  ? [[34, -12, 72, 82, 50, 70, -44, -58, 58, -2, 0, 0], 0.45]
                  : [[6, 0, -10, 84, 30, 90, -28, -44, 44, -14, 0, 0], 0.45]
                : t < 160
                  ? [[44, -14, 82, 76, -80, -110, -50, -62, 66, 4, 0, 0], 0.8]
                  : after(SCARVES, t),
    // cards, and a box with somebody in it
    drawShot(c, p, t, { mv, t: age }) {
      if (mv === 'dsp') return jack(c, p, age, t);
      streak(c, p, t, 170, 15);
      for (const i of [1, 0, -1]) {
        c.save();
        c.translate(-Math.abs(i) * 12, i * 15);
        c.rotate(t * 0.55 + i * 0.5);
        const b = new Path2D();
        b.roundRect(-13, -19, 26, 38, 4);
        inked(c, b, i ? '#f6efdf' : p.glow, 4);
        c.fillStyle = i ? '#c4122e' : '#14061f';
        c.fill(new Path2D('M0,-10 L7,0 L0,10 L-7,0 Z'));
        c.restore();
      }
    },
  },
  gozan: {
    height: 392,
    sleeve: 0.45,
    basics: basics.gozan,
    acting: acts.gozan.acting,
    faces: acts.gozan.faces,
    poses: acts.stances(acts.gozan),
    skin: '#7f9fb4',
    bust: { eyes: 0.84, half: 0.4 },
    tones: ['#c2465a', '#2ad6b4', '#2c2b45'],
    pal: [drawn.pal[0], drawn.pal[1]],
    // on the shoulder without the iron, over the heart, and round the ribs
    crust: [
      { at: [0.27, 0.53], way: [0.8, 0.5, 0.4], r: 0.115 },
      { at: [0.1, 0.45], way: [0.15, 0.1, 1], r: 0.095 },
      { at: [0.17, 0.3], way: [0.75, 0, 0.6], r: 0.1 },
    ],
    attacks: {
      sp: {
        wind: [-22, -14, 172, 200, 160, 192, -30, -46, 26, -14, 0, 0],
        hit: [66, 0, 40, 16, 52, 26, -10, -80, 86, -20, 0, 0],
      },
      // horns first
      fsp: {
        wind: [34, -4, -60, 30, -50, 40, -40, -72, 60, -30, 0, 0],
        hit: [64, -58, -30, 70, -60, 30, -62, -84, 82, 10, 0, 0],
      },
      dsp: {
        wind: [-18, -4, 120, 170, 110, 164, 118, 6, -8, -22, 0, 0],
        hit: [38, -6, 30, 76, 40, 80, 44, -12, -30, -62, 0, 0],
        still: true,
      },
      bsp: {
        wind: [-34, -12, 196, 226, 184, 214, -36, -52, 32, -20, 0, 0],
        hit: [70, 0, 50, 36, 58, 44, -40, -68, 76, -14, 0, 0],
      },
      super: {
        wind: [38, -10, -60, 20, -70, 10, -46, -74, 66, -20, 0, 0],
        hit: [50, -32, 100, 80, 84, 72, -62, -82, 80, 14, 0, 0],
      },
    },
    throws: {
      fwd: {
        poses: [
          [14, clinch, 0.35],
          [31, hoist, 0.2],
          [49, [4, -10, 60, 100, 60, 100, 40, -70, 60, -50, 0, 0], 0.3],
          [64, [34, -10, 40, 80, 40, 80, ...CROUCH, 0, 0], 0.6],
        ],
        grips: [
          [0, 15, 'neck', 'both'],
          [17, 53, 'waist', 'both'],
        ],
      },
      back: {
        poses: [
          [14, clinch, 0.35],
          [27, onFloor, 0.4],
          [33, hoist, 0.5],
          [41, behindHim, 0.5],
          [47, hoist, 0.5],
          [55, onFloor, 0.5],
          [61, hoist, 0.5],
          [72, behindHim, 0.5],
          [80, [-20, -30, 118, 196, 108, 188, -24, -26, 26, 0, 0, 0], 0.2],
        ],
        grips: [
          [0, 14, 'neck', 'both'],
          [16, 67, 'foot', 'both'],
        ],
      },
    },
    ultra: gozan,
    finisher: wishbone,
    drawShot: drawn.drawShot,
  },
  vesna,
} satisfies Partial<Record<CharId, ModelLook>>;
export type ModelId = keyof typeof MODELS;
