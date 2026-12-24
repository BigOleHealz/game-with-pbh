// Gozan: an ash oni with a burning mane, iron gauntlets and spiked shoulders.
import { show } from '../ultimates/gozan.ts';
import type { Acting, Act as Performance } from '../acting.ts';
import type { FighterView } from '../fighterView.ts';
import type { MoveId } from '../moves.ts';
import { CROUCH, mix, wrestle, type Atk, type Pose } from '../poses.ts';
import { Chain, INK, limb, pen, type C2, type Look, type Pt } from '../rig.ts';

const poses: Record<string, Pose> = {
  idle: [16, -8, 30, 112, 14, 100, 38, -16, -28, -52, 0, 0],
  walk: [20, -8, 26, 100, 10, 90, 0, 0, 0, 0, 0, 0],
  crouch: [34, -16, 40, 125, 20, 115, ...CROUCH, 0, 0],
  jump: [14, 0, 100, 160, 80, 150, 80, -40, 30, -60, 0, 0],
  dash: [44, -30, -40, 40, -50, 30, 70, 5, -50, -75, 0, 0],
  block: [4, 4, 70, 165, 60, 160, 32, -15, -30, -50, 0, 0],
  hurt: [-22, -30, -30, 30, -60, 5, 32, -2, -32, -45, 0, 0],
  launched: [-20, -30, -120, -150, 150, 190, 50, 10, 15, -40, -65, 0],
  down: [-4, -12, 160, 175, -40, -70, 12, -10, 34, -30, -88, 0],
  getup: [50, 10, 40, 20, 10, 40, ...CROUCH, 0, 0],
  dizzy: [18, 34, 10, 20, -6, 10, 24, -8, -18, -36, 0, 0],
  held: [-14, -30, -30, -10, 30, 20, 16, -10, -10, -30, 0, 0],
  win: [-14, -26, 118, 196, -112, -190, 22, 2, -22, -20, 0, 0],
  dead: [-4, -30, 165, 150, -60, -90, 6, -30, 28, 4, -89, 0],
};

const attacks: Record<MoveId, Atk> = {
  lp: {
    wind: [8, 0, -40, 90, 20, 120, 32, -12, -28, -50, 0, 0],
    hit: [30, -10, 88, 90, 0, 120, 50, 0, -38, -54, 0, 0],
  },
  hp: {
    wind: [-20, -4, -85, 30, 60, 130, 18, -18, -32, -48, 0, 0],
    hit: [42, -14, 94, 92, -60, 20, 66, -4, -48, -60, 0, 0],
  },
  lk: {
    wind: [-8, 0, 20, 110, 0, 100, 90, -20, -8, -24, 0, 0],
    hit: [-28, 12, -10, 80, -40, 70, 102, 92, -6, -16, 0, 0],
    still: true,
  },
  cl: {
    wind: [28, -8, -20, 80, 20, 115, ...CROUCH, 0, 0],
    hit: [44, -18, 78, 84, 10, 110, ...CROUCH, 0, 0],
  },
  chp: {
    wind: [50, 0, -40, 10, 20, 90, ...CROUCH, 0, 0],
    hit: [-18, -26, 166, 178, -40, 50, 24, 0, -22, -34, 0, 0],
  },
  clk: {
    wind: [30, -10, 45, 110, 10, 100, ...CROUCH, 0, 0],
    hit: [-30, 16, -30, 10, -60, -10, 72, 78, 62, -84, 0, 0],
    still: true,
  },
  alp: {
    wind: [0, 0, -40, 90, 40, 130, 76, -44, 24, -62, 0, 0],
    hit: [36, -10, 78, 80, 0, 120, 60, -58, -14, -80, 0, 0],
  },
  alk: {
    wind: [-10, 0, 30, 120, 20, 110, 88, -40, 50, -70, 0, 0],
    hit: [-22, 12, -20, 70, -40, 70, 72, 62, 40, -86, 0, 0],
    still: true,
  },
  ahp: {
    wind: [-14, 0, 175, 215, 165, 205, 80, -50, 40, -60, 0, 0],
    hit: [48, 0, 50, 40, 58, 46, 54, -60, 0, -70, 0, 0],
  },
  sp: {
    wind: [-18, -12, 172, 200, 160, 192, 24, -15, -30, -46, 0, 0],
    hit: [64, 0, 40, 16, 52, 26, 86, -20, 0, -76, 0, 0],
  },
  fsp: {
    wind: [30, -10, -40, 40, -50, 30, 60, -28, -34, -66, 0, 0],
    hit: [58, -46, 30, 120, -70, -20, 80, 14, -62, -80, 0, 0],
  },
  dsp: {
    wind: [-14, -6, 120, 170, 100, 160, 112, 14, -6, -20, 0, 0],
    hit: [36, -8, 40, 84, 16, 66, 44, -12, -26, -60, 0, 0],
    still: true,
  },
  bsp: {
    wind: [-32, -14, 196, 226, 184, 214, 30, -20, -34, -50, 0, 0],
    hit: [68, 0, 50, 36, 58, 44, 74, -14, -38, -66, 0, 0],
  },
  super: {
    wind: [36, -10, -60, 20, -70, 10, 66, -20, -44, -72, 0, 0],
    hit: [48, -30, 100, 80, 80, 70, 80, 14, -62, -80, 0, 0],
  },
};
const { clinch, hoist, slam } = wrestle([50, -6, -36, -54]);
const roar = (k: number): Pose => [
    -14 - k * 5,
    -26 - k * 6,
    118 + k * 7,
    196 + k * 9,
    -112 - k * 7,
    -190 - k * 9,
    24,
    0,
    -24,
    -22,
    0,
    0,
  ],
  beatNear: Pose = [-4, -18, 46, 152, -40, 60, 26, -4, -24, -28, 0, 0],
  beatFar: Pose = [-4, -18, -36, 66, 50, 156, 26, -4, -24, -28, 0, 0];
/** A beast. Loud about everything. */
const acting: Acting = {
  breath: { speed: 0.055, by: [3, 1, 5, 6, 3, 6, 2, -2, -2, -2, 0, 0] },
  // knocks his gauntlets together, twice, and bellows
  fidget: [
    [12, [6, -10, -20, 70, 74, 150, 38, -16, -28, -52, 0, 0], 0.3],
    [20, [20, -4, 62, 104, 58, 98, 40, -20, -30, -56, 0, 0], 0.65, { face: 'strain' }],
    [32, [6, -10, -20, 70, 74, 150, 38, -16, -28, -52, 0, 0], 0.3],
    [42, [20, -4, 62, 104, 58, 98, 40, -20, -30, -56, 0, 0], 0.65, { face: 'strain' }],
    [76, [-12, -30, -50, 10, -64, 0, 34, -10, -26, -44, 0, 0], 0.22, { face: 'rage' }],
  ],
  win: [
    [18, [36, 10, 30, 60, 24, 56, 50, -34, -20, -66, 0, 0], 0.25, { face: 'strain' }],
    [30, roar(0), 0.45, { face: 'rage' }],
    ...Array.from({ length: 10 }, (_, i): Performance[number] => [
      34 + i * 4,
      roar(i % 2),
      0.5,
      { face: 'rage' },
    ]),
    ...Array.from({ length: 8 }, (_, i): Performance[number] => [
      82 + i * 11,
      i % 2 ? beatFar : beatNear,
      0.42,
      { face: 'rage' },
    ]),
    [220, [-12, -24, -30, 40, -40, 30, 24, 0, -24, -24, 0, 0], 0.12, { face: 'smug' }],
  ],
  again: 202,
  // gets as far as his elbows
  loss: [
    [18, poses.dead, 0.4],
    [46, [44, 16, 20, 60, -30, -70, 40, -50, 30, 0, -58, 0], 0.11, { face: 'rage' }],
    [62, [50, 10, 16, 70, -30, -70, 48, -56, 30, 0, -50, 0], 0.1, { face: 'rage' }],
    [400, poses.dead, 0.34],
  ],
  // down on one knee
  beg: [36, 12, 44, 22, 26, 50, 84, -14, 14, -88, 0, 0],
};
const grab: Pose = [26, -8, 96, 96, 84, 90, 50, -6, -36, -54, 0, 0];
const lift: Pose = [-6, -30, 164, 184, -164, -184, 26, -8, -26, -36, 0, 0];
const tear: Pose = [-12, -36, 124, 116, -124, -116, 34, -2, -34, -30, 0, 0];

function tattoo(v: FighterView, c: C2, a: Pt, b: Pt, w: number, g: number) {
  c.strokeStyle = v.pal.glow;
  c.lineWidth = 3.4;
  c.globalAlpha = g;
  c.beginPath();
  for (let i = 0; i <= 5; i++) {
    const t = 0.1 + i * 0.16,
      k = i % 2 ? w : -w * 0.3;
    c.lineTo(a.x + (b.x - a.x) * t + k * v.face, a.y + (b.y - a.y) * t);
  }
  c.stroke();
  c.globalAlpha = 1;
}

export const gozan: Look = {
  dim: { thigh: 74, shin: 76, torso: 108, ua: 74, fa: 76, head: 31, neck: 34 },
  pal: [
    {
      skin: '#7f9fb4',
      skinS: '#33406e',
      a: '#ece2cf',
      aS: '#8d7698',
      b: '#c22a1a',
      bS: '#5a0a1c',
      hair: '#ff7a1a',
      hairS: '#c31c1c',
      rim: '#ffc46b',
      glow: '#ff8a1f',
      glow2: '#ff2a2a',
    },
    {
      skin: '#c2465a',
      skinS: '#5b1140',
      a: '#2c2b45',
      aS: '#100e22',
      b: '#22c7a9',
      bS: '#08504f',
      hair: '#c9ffe9',
      hairS: '#4fb3a6',
      rim: '#a9ffef',
      glow: '#3dffc8',
      glow2: '#9a4dff',
    },
  ],
  poses,
  acting,
  smear: (p) => ['#5c5470', p.a],
  ultra: show(attacks, poses),
  attacks,
  throws: {
    fwd: {
      poses: [
        [14, clinch, 0.35],
        [31, hoist, 0.2],
        [49, [4, -10, 60, 100, 60, 100, 60, -50, 40, -70, 0, 0], 0.3],
        [64, [30, -10, 40, 80, 40, 80, ...CROUCH, 0, 0], 0.6],
      ],
      grips: [
        [0, 15, 'neck', 'both'],
        [17, 53, 'waist', 'both'],
      ],
    },
    back: {
      poses: [
        [14, clinch, 0.35],
        [27, slam, 0.4],
        [33, hoist, 0.5],
        [41, [-34, -20, 220, 240, 220, 240, 60, -20, -20, -70, 0, 0], 0.5],
        [47, hoist, 0.5],
        [55, slam, 0.5],
        [61, hoist, 0.5],
        [72, [-34, -20, 220, 240, 220, 240, 60, -20, -20, -70, 0, 0], 0.5],
        [80, poses.win, 0.2],
      ],
      grips: [
        [0, 14, 'neck', 'both'],
        [16, 67, 'foot', 'both'],
      ],
    },
  },
  finisher: (t) =>
    t < 24
      ? [grab, 0.25]
      : t < 72
        ? [lift, 0.12]
        : t < 140
          ? [mix(lift, tear, 0.25 + Math.sin(t * 1.9) * 0.08), 0.4]
          : [tear, 0.5],
  shoulders: [-20, 24, 12],
  hips: [-8, 10],
  neck: [22, 18],
  headScale: 1.12,
  auraWidth: 66,
  tailColor: (p) => p.aS,
  shotSplash: true,

  chains: () => ({
    back: Array.from({ length: 5 }, () => new Chain(6, 15, 13, 1, 2)),
    scarf: Array.from({ length: 2 }, () => new Chain(7, 14, 7, 10)),
    tails: Array.from({ length: 4 }, () => new Chain(6, 17, 17, 19, 0.6)),
  }),
  drape(v, H, wind) {
    const { j, face: s, time: t } = v;
    v.back.forEach((c, i) => {
      const a = H(-16 + i, -22 + i * 9);
      c.step(a.x, a.y, wind * (1 + i * 0.12) + Math.sin(t * 0.09 + i) * 0.12, 0.34, -s, -0.5);
    });
    v.scarf.forEach((c, i) =>
      c.step(
        j.hip.x + s * (6 + i * 10),
        j.hip.y - 2,
        wind * 0.5 + Math.sin(t * 0.12 + i * 2) * 0.2,
        0.5,
        0,
        0,
      ),
    );
    v.tails.forEach((c, i) =>
      c.step(j.hip.x + (i - 1.5) * 15, j.hip.y + 2, wind * 0.9 + (i - 1.5) * 0.1, 0.55, (i - 1.5) * 0.5, 0.6),
    );
  },
  trail(j) {
    const d = Math.hypot(j.h1.x - j.e1.x, j.h1.y - j.e1.y) || 1,
      nx = (-(j.h1.y - j.e1.y) / d) * 22,
      ny = ((j.h1.x - j.e1.x) / d) * 22;
    return { a: { x: j.h1.x + nx, y: j.h1.y + ny }, b: { x: j.h1.x - nx, y: j.h1.y - ny } };
  },

  drawBack(v, c) {
    const P = v.pal;
    v.paint(
      c,
      v.back.map((h) => ({ p: h.path(4), c: P.hairS, s: '#7a0a1c' })),
      8,
      '#ffb04a',
    );
  },

  drawArm(v, c, s, e, h, seed, far) {
    const P = v.pal,
      L = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    const g = 0.6 + 0.4 * Math.sin(v.time * 0.1);
    v.paint(
      c,
      [
        {
          p: limb(s, e, 30, 21, 6),
          c: far ? P.skinS : P.skin,
          s: P.skinS,
          w: { a: s, b: e, r: 28, seed },
          post: () => tattoo(v, c, s, e, 15, g),
        },
        {
          p: limb(e, h, 22, 25, 8),
          c: '#4a4258',
          s: '#1b1428',
          w: { a: e, b: h, r: 26, seed: seed + 1 },
          post: () => {
            c.strokeStyle = '#120a1e';
            c.lineWidth = 4;
            for (const t of [0.15, 0.45, 0.72]) {
              const q = L(e, h, t);
              c.beginPath();
              c.arc(q.x, q.y, 27, 0, 7);
              c.stroke();
            }
            c.strokeStyle = P.glow;
            c.lineWidth = 3;
            c.globalAlpha = g;
            const q = L(e, h, 0.3),
              z = L(e, h, 0.9);
            c.beginPath();
            c.moveTo(q.x, q.y);
            c.lineTo((q.x + z.x) / 2 + 6, (q.y + z.y) / 2 - 4);
            c.lineTo(z.x, z.y);
            c.stroke();
          },
        },
        {
          p: limb(L(e, h, 0.95), L(e, h, 1.2), 24, 21, 2),
          c: far ? '#3a3248' : '#5c5470',
          s: '#241b34',
          w: { a: h, b: L(e, h, 1.2), r: 22, seed: seed + 2 },
        },
      ],
      10,
    );
    // knuckle spikes
    const an = Math.atan2(h.y - e.y, h.x - e.x),
      q = L(e, h, 1.35);
    c.fillStyle = '#efe6d8';
    c.strokeStyle = INK;
    c.lineWidth = 4;
    for (const o of [-14, 0, 14]) {
      const x = q.x - Math.sin(an) * o,
        y = q.y + Math.cos(an) * o;
      c.beginPath();
      c.moveTo(x - Math.sin(an) * 7, y + Math.cos(an) * 7);
      c.lineTo(x + Math.cos(an) * 20, y + Math.sin(an) * 20);
      c.lineTo(x + Math.sin(an) * 7, y - Math.cos(an) * 7);
      c.closePath();
      c.stroke();
      c.fill();
    }
  },

  drawLeg(v, c, h, k, f, seed, far) {
    const P = v.pal,
      sh = P.aS,
      col = far ? sh : P.a;
    const parts = [v.boot(f, k, seed + 2, 44, P.skin, P.skinS)];
    parts.push({
      p: limb(k, f, 19, 14, 4),
      c: far ? P.skinS : P.skin,
      s: P.skinS,
      w: { a: k, b: f, r: 18, seed: seed + 1 },
    });
    parts.push({
      p: limb(h, { x: k.x + (f.x - k.x) * 0.35, y: k.y + (f.y - k.y) * 0.35 }, 31, 33, 5),
      c: col,
      s: sh,
      w: { a: h, b: k, r: 30, seed },
    });
    v.paint(c, parts, 9);
  },

  drawTorso(v, c) {
    const { j, pal: P } = v,
      s = v.face,
      dx = j.chest.x - j.hip.x,
      dy = j.chest.y - j.hip.y,
      l = Math.hypot(dx, dy) || 1;
    const u = { x: dx / l, y: dy / l },
      r = { x: -u.y * s, y: u.x * s };
    const A = (t: number, k: number): [number, number] => [
      j.hip.x + dx * t + r.x * k,
      j.hip.y + dy * t + r.y * k,
    ];
    const p = new Path2D();
    v.paint(
      c,
      v.scarf.map((h) => ({ p: h.path(), c: P.b, s: P.bS })),
      7,
    );
    p.moveTo(...A(-0.1, -30));
    p.quadraticCurveTo(...A(0.4, -30), ...A(0.72, -50));
    p.quadraticCurveTo(...A(1.1, -52), ...A(1.16, -14));
    p.lineTo(...A(1.14, 16));
    p.quadraticCurveTo(...A(1.08, 52), ...A(0.74, 50));
    p.quadraticCurveTo(...A(0.4, 34), ...A(-0.1, 32));
    p.closePath();
    const g = 0.6 + 0.4 * Math.sin(v.time * 0.1);
    v.paint(
      c,
      [
        {
          p,
          c: P.skin,
          s: P.skinS,
          w: { a: j.hip, b: j.chest, r: 44, seed: 41 },
          post: () => {
            c.strokeStyle = P.skinS;
            c.lineWidth = 4;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(...A(0.66, -28));
            c.quadraticCurveTo(...A(0.56, 2), ...A(0.68, 14));
            c.quadraticCurveTo(...A(0.56, 30), ...A(0.7, 44));
            c.moveTo(...A(0.95, 13));
            c.lineTo(...A(0.05, 11));
            for (const t of [0.46, 0.3, 0.15]) {
              c.moveTo(...A(t, -8));
              c.quadraticCurveTo(...A(t - 0.04, 2), ...A(t, 10));
              c.quadraticCurveTo(...A(t - 0.04, 20), ...A(t, 27));
            }
            c.stroke();
            c.strokeStyle = P.glow;
            c.lineWidth = 4;
            c.globalAlpha = g;
            c.beginPath();
            c.arc(...A(0.82, -10), 13, 0, 5.2);
            c.moveTo(...A(0.7, -10));
            c.lineTo(...A(0.42, -20));
            c.lineTo(...A(0.24, -10));
            c.lineTo(...A(0.05, -22));
            c.stroke();
            c.globalAlpha = 1;
          },
        },
      ],
      10,
    );
    // rope belt
    const q = (k: number): Pt => {
      const [x, y] = A(0.02, k);
      return { x, y };
    };
    v.paint(
      c,
      [
        {
          p: limb(q(-32), q(34), 12, 12),
          c: '#d9b56a',
          s: '#7a4a2a',
          post: () => {
            c.strokeStyle = '#5a3018';
            c.lineWidth = 3;
            for (let i = -40; i < 44; i += 11) {
              c.beginPath();
              c.moveTo(...A(-0.12, i));
              c.lineTo(...A(0.16, i + 8));
              c.stroke();
            }
          },
        },
      ],
      7,
    );
  },

  drawHead(v, c) {
    const P = v.pal,
      { line, fill } = pen(c),
      hurt = v.expr === 'hurt',
      dead = v.expr === 'dead',
      rage = v.expr === 'rage',
      fear = v.expr === 'terror',
      { brow, lids, open } = v.mood;
    const w = { a: { x: -10, y: -20 }, b: { x: 16, y: 24 }, r: 22, seed: 60 };
    const t = v.time,
      m = new Path2D();
    m.moveTo(-26, 26);
    const spikes: [number, number][] = [
      [-52, 20],
      [-30, 6],
      [-60, -8],
      [-32, -14],
      [-54, -40],
      [-24, -34],
      [-30, -66],
      [-8, -42],
      [0, -74],
      [10, -42],
      [26, -60],
      [24, -32],
    ];
    spikes.forEach(([sx, sy], i) => {
      const k = i % 2 ? 0 : 1,
        a = Math.sin(t * 0.17 + i * 1.7) * 5 * k;
      m.lineTo(sx + a - k * 3, sy + Math.cos(t * 0.13 + i) * 4 * k);
    });
    m.lineTo(28, -12);
    m.closePath();
    v.paint(
      c,
      [
        {
          p: m,
          c: P.hair,
          s: P.hairS,
          post: () => {
            c.fillStyle = '#ffd45a';
            c.globalAlpha = 0.8;
            c.beginPath();
            c.ellipse(-4, -28, 22, 18, 0.4, 0, 7);
            c.fill();
            c.globalAlpha = 1;
          },
        },
      ],
      7,
      '#fff0a0',
    );
    const horn = (d: string) => v.paint(c, [{ p: new Path2D(d), c: '#efe0c8', s: '#7a4a5a' }], 6);
    horn('M14,-24 C22,-40 38,-42 46,-66 C54,-42 44,-24 26,-14 Z');
    v.paint(
      c,
      [
        {
          p: new Path2D(
            'M-22,-16 C-18,-34 20,-34 26,-16 L30,-8 L29,0 L34,9 L28,12 L30,24 L18,34 L-3,30 L-20,12 Z',
          ),
          c: P.skin,
          s: P.skinS,
          w,
        },
      ],
      6,
    );
    horn('M-6,-22 C-2,-44 14,-50 18,-80 C32,-52 26,-28 10,-18 Z');
    const eye = dead ? '#fff' : rage ? '#fff6c0' : P.glow;
    if (hurt || lids < -0.7) {
      line('M4,-5 L14,0 L4,4', 3.2);
      line('M28,-5 L22,0 L28,3', 2.8);
    } else {
      fill('M2,-5 L17,0 L15,6 L5,5 Z', INK);
      fill('M22,0 L30,-5 L29,4 L23,5 Z', INK);
      fill('M5,-2 L15,1 L13,4.500 L7,4 Z', eye);
      fill('M24,1 L29,-2 L28,3 L25,4 Z', eye);
      if (fear) {
        fill('M1,-7 L17,-5 L16,7 L4,6 Z M22,-5 L31,-7 L30,5 L23,6 Z', INK);
        fill('M3,-5 L15,-3.500 L14,5 L6,4 Z M24,-3.500 L29.500,-5 L28.500,3.500 L25,4 Z', '#fff6d8');
        fill('M9.500,-1 h2.500 v2.500 h-2.500 Z M26,-1.500 h2 v2.500 h-2 Z', INK);
      }
    }
    const up = Math.max(0, brow) * 9;
    line(`M-2,${-11 + up * 0.5} L18,${-3 - up} L21,${-3 - up} L31,${-10 + up * 0.5}`, 5, INK);
    line('M0,9 L10,13 M-6,2 L-2,16', 2, P.glow2);
    if (hurt) {
      fill('M8,18 Q18,14 28,18 Q24,29 10,27 Z', '#4a0010');
      line('M20,28 L20,38', 4, '#d00024');
    } else {
      const jaw = Math.max(0, open - 0.3) * 13; // the lower teeth go down with it
      fill(`M4,17 Q18,20 30,15 L28,${25 + jaw} Q16,${30 + jaw} 5,${25 + jaw} Z`, '#2a000c');
      fill(
        'M5,18 L9,22 L12,18.700 L15,22.500 L18,18.800 L21,22 L24,17.800 L27,21 L29,16 Q18,20 5,18 Z',
        '#fff7e6',
      );
      c.translate(0, jaw);
      fill('M6,25 L10,21.500 L13,26 L17,22.500 L20,26 L24,21 L27,24.500 Q16,29 6,25 Z', '#e8dcc6');
      c.translate(0, -jaw);
    }
    v.paint(
      c,
      [
        { p: new Path2D('M9,26 L8,8 L15,25 Z'), c: '#fff4dc', s: '#a08078' },
        { p: new Path2D('M26,24 L30,8 L30,23 Z'), c: '#fff4dc', s: '#a08078' },
      ],
      3.5,
    );
  },

  drawTop(v, c) {
    const j = v.j;
    // spiked pauldron
    const s = v.face;
    const p = new Path2D();
    p.ellipse(j.s1.x - s * 4, j.s1.y - 8, 34, 25, -0.3 * s, 0, 7);
    const sp = [-1, 0, 1].map((k) => {
      const x = j.s1.x - s * 6 + k * 20,
        y = j.s1.y - 26 + Math.abs(k) * 7,
        q = new Path2D();
      q.moveTo(x - 8, y + 6);
      q.lineTo(x + k * 9 - s * 5, y - 26);
      q.lineTo(x + 8, y + 6);
      q.closePath();
      return { p: q, c: '#efe0c8', s: '#7a4a5a' };
    });
    v.paint(c, sp, 6);
    v.paint(c, [{ p, c: '#5c5470', s: '#241b34', w: { a: j.s1, b: j.s1, r: 30, seed: 90 } }], 8);
  },

  drawShot(c, P, t) {
    for (let i = 0; i < 6; i++) {
      const x = -i * 24,
        h = (150 - i * 20) * (0.75 + 0.25 * Math.sin(t * 0.7 + i * 2));
      for (const [col, w, m] of [
        ['#1a0008', 24, 1.06],
        ['#d8002b', 18, 1],
        ['#ff7a1a', 9, 0.72],
        ['#fff0a0', 4, 0.45],
      ] as const) {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(x - w, 6);
        c.quadraticCurveTo(x - w * 0.3, -h * 0.5 * m, x + 12, -h * m);
        c.quadraticCurveTo(x + w * 0.8, -h * 0.4 * m, x + w, 6);
        c.fill();
      }
    }
  },
};
