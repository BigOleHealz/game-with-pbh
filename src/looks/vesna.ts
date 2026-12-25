// Vesna Kuroi: long pale hair, a red scarf and a katana. Her body is sculpted by tools/sculpt-vesna.py.
import type { Acting } from '../acting.ts';
import type { MoveId } from '../moves.ts';
import { CROUCH, wrestle, type Atk, type Pose } from '../poses.ts';
import { show } from '../ultimates/vesna.ts';
import { Katana } from '../world/katana.ts';
import type { ModelLook } from './model.ts';

const poses: Record<string, Pose> = {
  idle: [10, -2, 35, 80, -25, 62, -24, -50, 32, -12, 0, 128],
  walk: [14, -4, 30, 70, -25, 55, 0, 0, 0, 0, 0, 122],
  crouch: [28, -12, 45, 100, -10, 85, ...CROUCH, 0, 140],
  jump: [8, 0, 40, 110, -60, 0, 15, -65, 75, -45, 0, 160],
  dash: [34, -20, -40, -20, -60, -30, -50, -75, 70, 5, 0, -80],
  block: [-8, 6, 70, 150, 50, 135, -28, -48, 28, -15, 0, 175],
  hurt: [-26, -30, -25, 25, -60, 5, -30, -45, 30, -2, 0, 40],
  launched: [-20, -30, -120, -150, 150, 190, 50, 10, 15, -40, -65, 200],
  down: [-4, -12, 160, 175, -40, -70, 12, -10, 34, -30, -88, 150],
  getup: [44, 10, 30, 20, -20, 30, ...CROUCH, 0, 60],
  dizzy: [14, 34, 8, 16, -8, 8, -14, -34, 20, -8, 0, 20],
  held: [-14, -30, -30, -10, 30, 20, -10, -30, 16, -10, 0, 10],
  win: [-4, -12, -35, -28, 25, 80, -12, -10, 12, 2, 0, -35],
  dead: [-4, -30, 165, 150, -60, -90, 6, -30, 28, 4, -89, 130],
};

const attacks: Record<MoveId, Atk> = {
  lp: {
    wind: [4, 0, -20, 90, -30, 60, -24, -50, 28, -12, 0, 190],
    hit: [24, -6, 84, 90, -60, 10, -36, -54, 48, 0, 0, 93],
  },
  hp: {
    wind: [-16, -4, 165, 215, 145, 200, -30, -48, 16, -18, 0, 255],
    hit: [40, -4, 70, 60, 48, 66, -44, -58, 62, -5, 0, 48],
    follow: [48, 4, 24, 14, 26, 30, -44, -58, 64, -8, 0, 4],
  },
  lk: {
    wind: [-6, 0, 20, 90, -30, 60, 80, -30, -8, -24, 0, 150],
    hit: [-32, 14, -30, 40, -60, 30, 108, 102, -6, -16, 0, 215],
    still: true,
  },
  cl: {
    wind: [24, -8, -10, 95, -20, 60, ...CROUCH, 0, 180],
    hit: [42, -18, 72, 82, -60, 0, ...CROUCH, 0, 88],
  },
  chp: {
    wind: [46, -10, 0, 10, -30, 30, ...CROUCH, 0, -40],
    hit: [-16, -18, 158, 176, -60, -20, -20, -34, 28, 0, 0, 186],
    follow: [-22, -20, 172, 190, -60, -20, -20, -34, 24, 0, 0, 215],
  },
  clk: {
    wind: [30, -10, 45, 80, -10, 70, ...CROUCH, 0, 150],
    hit: [-30, 16, -30, 10, -70, -20, 72, 78, 62, -84, 0, 165],
    still: true,
  },
  alp: {
    wind: [0, 0, -20, 90, -30, 60, 20, -64, 76, -44, 0, 190],
    hit: [34, -8, 74, 80, -60, 10, -14, -80, 60, -58, 0, 84],
  },
  alk: {
    wind: [-10, 0, 20, 90, -30, 60, 88, -40, 50, -70, 0, 150],
    hit: [-26, 12, -30, 40, -60, 30, 74, 66, 40, -86, 0, 200],
    still: true,
  },
  ahp: {
    wind: [-14, 0, 170, 215, 150, 200, 20, -70, 80, -50, 0, 255],
    hit: [44, 4, 56, 44, 34, 50, -14, -70, 60, -60, 0, 26],
  },
  sp: {
    wind: [22, 0, -55, -30, 30, 90, -32, -52, 26, -15, 0, -100],
    hit: [18, -4, 112, 120, -60, -40, -42, -58, 54, 2, 0, 138],
  },
  fsp: {
    wind: [34, -14, -50, -70, 20, 80, -34, -66, 60, -28, 0, -110],
    hit: [54, -34, 88, 90, -80, -70, -62, -80, 80, 14, 0, 94],
  },
  dsp: {
    wind: [32, -14, -50, -70, 20, 60, ...CROUCH, 0, -110],
    hit: [36, -6, 82, 86, -60, -20, -44, -58, 62, -5, 0, 82],
    follow: [30, 0, 120, 140, -60, -30, -44, -58, 62, -6, 0, 150],
  },
  bsp: {
    wind: [14, -8, 60, 30, 50, 10, -34, -52, 48, -4, 0, 236],
    hit: [-4, -18, 14, -34, 44, -10, -26, -36, 26, -4, 0, 262],
    still: true,
  },
  super: {
    wind: [40, -20, -60, -80, 20, 60, -44, -72, 66, -20, 0, -110],
    hit: [52, -34, 80, 90, -80, -70, -62, -80, 80, 14, 0, 100],
  },
};

const { clinch, hoist } = wrestle([-34, -54, 42, -4], 150);
/** Cold and exact. She looks after the blade, and little else. */
const acting: Acting = {
  // one knee, then up along the blade, which is ready before she is
  rise: [
    [7, [58, 4, 40, 96, -52, -34, 62, -44, 14, 0, -84, 170], 0.46],
    [16, [30, 2, 62, 128, 40, 92, 86, -4, 6, -80, 0, 196], 0.42],
    [40, [16, -4, 38, 84, 34, 84, -28, -54, 38, -18, 0, 132], 0.28],
  ],
  // glides: the head stays level and the sword still, while the feet slip under her
  gait: {
    stride: 158,
    duty: 0.6,
    apart: 78,
    wide: 15,
    lift: 9,
    heel: 20,
    bob: 2.5,
    tip: 1,
    turn: 6,
    arms: 3,
    nod: 1,
  },
  breath: { speed: 0.08, by: [2, 0, 4, 5, 0, 5, -2, -2, 2, -2, 0, 4] },
  // looks along the edge, then flicks it clean
  fidget: [
    [30, [2, 8, 66, 138, 40, 120, -20, -40, 26, -8, 0, 186], 0.16],
    [46, [0, -4, 70, 144, 40, 120, -20, -40, 26, -8, 0, 196], 0.12, { face: 'smug' }],
    [54, [18, 2, 40, 20, -40, 30, -28, -54, 38, -14, 0, 12], 0.55, { face: 'smug' }],
    [74, [14, -2, 26, 8, -36, 40, -26, -52, 36, -14, 0, -14], 0.2],
  ],
  win: [
    [16, [-8, -8, 150, 190, -30, 60, -18, -20, 20, 0, 0, 230], 0.3],
    [26, [20, -6, 44, 26, -44, 20, -30, -48, 40, -10, 0, 18], 0.6, { face: 'strain' }],
    [60, [14, -4, 10, -8, -40, 30, -26, -42, 34, -8, 0, -30], 0.2],
    // the blade over her shoulder
    [170, [-7, -10, 26, 142, -36, 62, -14, -10, 12, 2, 0, 236], 0.12, { face: 'smug' }],
    [230, [-5, 4, 24, 140, -34, 60, -13, -10, 13, 2, 0, 234], 0.06],
  ],
  again: 170,
  // one last reach for the sword
  loss: [
    [18, poses.dead, 0.4],
    [44, [14, 16, 132, 104, -60, -90, 14, -36, 30, 4, -78, 96], 0.12, { face: 'hurt' }],
    [64, [18, 20, 126, 92, -60, -90, 18, -40, 30, 4, -74, 92], 0.1, { face: 'hurt' }],
    [400, poses.dead, 0.3],
  ],
  // the sword is all that holds her up
  beg: [30, 22, 34, 48, 40, 60, -14, -62, 40, -22, 0, 4],
};
const draw: Pose = [6, -4, -50, 20, 80, 100, -34, -54, 40, -6, 0, 100];
const impale: Pose = [30, -10, 58, 78, 60, 100, -44, -60, 56, -4, 0, 92];
const raise: Pose = [-4, -20, 96, 104, 20, 60, -30, -46, 34, -6, 0, 112];

const sheath: Pose = [40, -14, 20, -28, 44, -10, -44, -70, 70, -16, 0, 262];
const through: Pose = [38, -20, -70, -78, 70, 60, -56, -74, 78, 6, 0, -84];
/** Putting it away, with her back to them. */
const home: Pose = [8, 10, -30, 20, 70, 96, -14, -14, 14, 0, 0, 236];

const { lp, hp, lk, cl, chp, clk, alp, alk, ahp } = attacks;

export const vesna: ModelLook = {
  height: 350,
  sleeve: 0.14,
  carries: () => new Katana(),
  sharp: true,
  dyes: ['#7a1a44', '#ffc21a', '#ff5cb0', '#3a2a5c'],
  pal: [
    {
      skin: '#ffe9e2',
      a: '#352b66',
      b: '#c8102e',
      bS: '#86042f',
      rim: '#6ff3ff',
      glow: '#36f0ff',
      glow2: '#ff2fd0',
    },
    {
      skin: '#ffdcc4',
      a: '#5b1230',
      b: '#ffd23a',
      bS: '#a35a00',
      rim: '#ffb0e8',
      glow: '#ff4fa0',
      glow2: '#ffe14a',
    },
  ],
  poses,
  acting,
  faces: { smug: { lids: -0.5 } },
  basics: { lp, hp, lk, cl, chp, clk, alp, alk, ahp },
  attacks,
  throws: {
    fwd: {
      poses: [
        [14, clinch, 0.35],
        [20, draw, 0.5],
        [30, impale, 0.8],
        [44, raise, 0.3],
        [54, attacks.lk.hit, 0.7],
      ],
      grips: [[0, 24, 'neck', 'far']],
    },
    back: {
      poses: [
        [14, clinch, 0.35],
        [19, attacks.lk.wind, 0.6],
        [30, hoist, 0.4],
        [40, attacks.hp.wind, 0.6],
        [48, attacks.hp.hit, 0.8],
        [56, attacks.hp.follow!, 0.4],
      ],
      grips: [[0, 28, 'neck', 'far']],
    },
  },
  finisher: (t) =>
    t < 46 ? [sheath, 0.2] : t < 100 ? [through, 0.8] : t < 150 ? [home, 0.14] : [poses.win, 0.1],
  finisherTrail: [44, 62],
  ultra: show,
  drawShot(c, P, t) {
    c.globalCompositeOperation = 'lighter';
    c.shadowColor = P.glow2;
    c.shadowBlur = 40;
    for (const [col, k] of [
      [P.glow2, 1.25],
      [P.glow, 1],
      ['#fff', 0.7],
    ] as const) {
      c.fillStyle = col;
      c.globalAlpha = 0.85;
      c.beginPath();
      c.moveTo(-34, -72 * k);
      c.quadraticCurveTo(64 * k, 0, -34, 72 * k);
      c.quadraticCurveTo(14, 0, -34, -72 * k);
      c.fill();
    }
  },
};
