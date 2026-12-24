// The fighters who are 3D models. Each needs models/<id>.glb, made by tools/rig-model.py.
import type { CharId } from '../moves.ts';
import { mix, wrestle, type Pose } from '../poses.ts';
import type { C2, Palette } from '../rig.ts';
import { brawler, strikes, type ModelLook } from './model.ts';

const { hp, lp, chp, lk, sp } = strikes;
const grab: Pose = [26, -8, 96, 96, 84, 90, -36, -54, 50, -6, 0, 0];
const lift: Pose = [-6, -30, 164, 184, -164, -184, -26, -36, 26, -8, 0, 0];
const tear: Pose = [-12, -36, 124, 116, -124, -116, -34, -30, 34, -2, 0, 0];
const { clinch, hoist } = wrestle([-36, -54, 50, -6]);
const knee: Pose = [-6, 6, 70, 100, 70, 100, 100, -30, -6, -18, 0, 0];
const back: Pose = [-22, -20, 80, 90, 80, 90, -20, -40, 36, -10, 0, 0];
const butt: Pose = [38, 16, 80, 110, 80, 110, -44, -58, 56, -4, 0, 0];
const slump: Pose = [6, 26, -6, 4, 8, 14, -12, -22, 14, -4, 0, 0];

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
    sleeve: 0.25,
    pal: [
      { a: '#7a5a3c', rim: '#ffc27a', glow: '#ffb43a', glow2: '#ff4a1f' },
      { a: '#7d2f8c', rim: '#c8a0ff', glow: '#c07aff', glow2: '#5a2aff' },
    ],
    poses: { win: [-6, -14, -30, 64, 100, 196, -16, -14, 16, 2, 0, 0] }, // a hand to the hat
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
                  : t < 160
                    ? [hp.hit, 0.8]
                    : [brawler.win, 0.1],
    // a red-hot horseshoe
    drawShot(c, p, t) {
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
                  : t < 116
                    ? [chp.hit, 0.8]
                    : [brawler.win, 0.12],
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
    finisher: (t) =>
      t < 28
        ? [grab, 0.25]
        : t < 76
          ? [lift, 0.12]
          : t < 140
            ? [mix(lift, tear, 0.25 + Math.sin(t * 1.9) * 0.08), 0.4]
            : [tear, 0.5],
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
    sleeve: 0.03,
    pal: [
      { a: '#8d8478', rim: '#d8b8ff', glow: '#b48aff', glow2: '#5a3aff' },
      { a: '#c04a5a', rim: '#ffe0a0', glow: '#ffb45a', glow2: '#ff3a7a' },
    ],
    poses: {
      idle: [6, 6, 8, 106, 34, 104, -12, -30, 20, -6, 0, 0],
      win: [-10, -22, 150, 226, 146, 222, -12, -10, 12, 2, 0, 0], // a good stretch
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
                        : [slump, 0.06],
    // his slipper
    drawShot(c, p, t) {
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
} satisfies Partial<Record<CharId, ModelLook>>;
export type ModelId = keyof typeof MODELS;
