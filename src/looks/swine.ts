// Swine Divine: a pig god the size of a van. Crown, halo, little wings, tutu, and the cuts already marked.
import { show } from '../ultimates/swine.ts';
import type { Act as Performance } from '../acting.ts';
import { piglet } from '../piglet.ts';
import type { Pose } from '../poses.ts';
import { Chain, INK, limb, pen, type Look, type Pt } from '../rig.ts';
import { gozan } from './gozan.ts';

const poses: Record<string, Pose> = {
  ...gozan.poses,
  idle: [4, 0, 34, 96, -20, 60, 26, -10, -26, -42, 0, 0],
  walk: [8, -4, 26, 90, -10, 70, 0, 0, 0, 0, 0, 0],
  win: [-12, -20, 120, 150, -120, -150, 24, 0, -24, -20, 0, 0],
};
const bless = (k: number): Pose => [
  -12 - k * 5,
  -20 - k * 8,
  118 + k * 14,
  150 + k * 16,
  -118 - k * 14,
  -150 - k * 16,
  24,
  0,
  -24,
  -20,
  0,
  0,
];
/** Hands on the belly, which goes up and down. */
const chuckle = (k: number): Pose => [
  -14 + k * 9,
  -14 + k * 10,
  20,
  84 - k * 8,
  -4,
  70 - k * 8,
  24,
  -4 - k * 5,
  -24,
  -30 - k * 5,
  0,
  0,
];
const attacks = {
  ...gozan.attacks,
  // belly first
  fsp: {
    wind: [-18, -10, -40, 20, -60, 0, 50, -20, -30, -56, 0, 0] as Pose,
    hit: [-22, -14, -80, -50, -100, -70, 74, 10, -58, -76, 0, 0] as Pose,
  },
};

export const swine: Look = {
  ...gozan,
  dim: { thigh: 88, shin: 86, torso: 150, ua: 102, fa: 96, head: 44, neck: 34 },
  pal: [
    {
      skin: '#ff9ab8',
      skinS: '#a83a68',
      a: '#fff2f7',
      aS: '#e59ac0',
      b: '#d9264a',
      bS: '#6b0a26',
      hair: '#ffd54a',
      hairS: '#b06a10',
      rim: '#ffe9c0',
      glow: '#ffd54a',
      glow2: '#ff4f9a',
    },
    {
      skin: '#9ad08a',
      skinS: '#2f5f48',
      a: '#efe6ff',
      aS: '#a88ad0',
      b: '#7a2ad9',
      bS: '#2a0a5b',
      hair: '#e8f0ff',
      hairS: '#6a80b0',
      rim: '#e0ffd0',
      glow: '#b8ff5a',
      glow2: '#4affc0',
    },
  ],
  poses,
  attacks,
  acting: {
    ...gozan.acting,
    breath: { speed: 0.045, by: [4, 2, 4, 5, 3, 5, 2, -2, -2, -2, 0, 0] },
    // a good scratch, and a laugh about it
    fidget: [
      [14, chuckle(0), 0.3],
      ...Array.from({ length: 7 }, (_, i): Performance[number] => [
        22 + i * 8,
        chuckle(i % 2),
        0.4,
        { face: 'smug' },
      ]),
    ],
    win: [
      [24, chuckle(0), 0.3, { face: 'smug' }],
      ...Array.from({ length: 6 }, (_, i): Performance[number] => [
        32 + i * 8,
        chuckle(i % 2),
        0.45,
        { face: 'smug' },
      ]),
      [110, bless(0), 0.2, { face: 'rage' }],
      ...Array.from({ length: 6 }, (_, i): Performance[number] => [
        122 + i * 12,
        bless(i % 2),
        0.3,
        { face: 'rage' },
      ]),
    ],
    again: 194,
  },
  ultra: show(attacks, poses),
  smear: (p) => [p.skinS, p.skin],
  shoulders: [-38, 40, 16],
  hips: [-26, 28],
  neck: [40, 34],
  headScale: 2.05,
  auraWidth: 96,
  tailColor: (p) => p.aS,

  chains: () => ({
    back: [],
    // a string of sausages, worn as a stole
    scarf: Array.from({ length: 2 }, () => new Chain(6, 24, 11, 11)),
    tails: Array.from({ length: 4 }, () => new Chain(6, 9, 26, 38, 1)),
  }),
  drape(v, H, wind) {
    const { j, face: s, time: t } = v;
    void H;
    v.scarf.forEach((c, i) =>
      c.step(
        j.chest.x + s * (i ? 44 : -30),
        j.chest.y + 14,
        wind * 0.4 + Math.sin(t * 0.1 + i * 2) * 0.12,
        0.6,
        0,
        0,
      ),
    );
    v.tails.forEach((c, i) =>
      c.step(j.hip.x + (i - 1.5) * 34, j.hip.y - 14, wind * 0.4, 0.4, (i - 1.5) * 2.2, 0.5),
    );
  },

  drawBack(v, c) {
    const { j, face: s, pal: P, time: t } = v;
    // the halo leans back like everything else about them
    c.save();
    c.translate(j.head.x - s * 14, j.head.y - 14);
    c.rotate(t * 0.006);
    const rays = new Path2D();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2,
        r = i % 2 ? 124 : 104;
      rays.moveTo(Math.cos(a - 0.08) * 88, Math.sin(a - 0.08) * 88);
      rays.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      rays.lineTo(Math.cos(a + 0.08) * 88, Math.sin(a + 0.08) * 88);
    }
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.lineWidth = 8;
    c.stroke(rays);
    c.fillStyle = P.hair;
    c.fill(rays);
    for (const [col, w] of [
      [INK, 22],
      [P.hairS, 14],
      [P.hair, 8],
    ] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.arc(0, 0, 86, 0, 7);
      c.stroke();
    }
    c.restore();
    // wings that could not lift a ham
    const flap = Math.sin(t * 0.22) * 0.25;
    for (const [k, far] of [
      [0, true],
      [1, false],
    ] as const) {
      const x = j.chest.x - s * (34 + k * 16),
        y = j.chest.y + 18 + k * 8,
        a = -0.5 + flap * (far ? -1 : 1),
        at = (px: number, py: number): [number, number] => [
          x - s * (px * Math.cos(a) - py * Math.sin(a)),
          y + px * Math.sin(a) + py * Math.cos(a),
        ],
        p = new Path2D();
      p.moveTo(...at(0, 12));
      p.quadraticCurveTo(...at(30, -40), ...at(96, -44));
      p.quadraticCurveTo(...at(80, -24), ...at(92, -14));
      p.quadraticCurveTo(...at(70, -4), ...at(76, 10));
      p.quadraticCurveTo(...at(52, 12), ...at(54, 26));
      p.quadraticCurveTo(...at(26, 30), ...at(0, 12));
      p.closePath();
      v.paint(c, [{ p, c: far ? '#d8c4d8' : '#fff6ea', s: '#b48fb8' }], 7);
    }
    // a tail with ideas of its own
    const tx = j.hip.x - s * 66,
      ty = j.hip.y - 26,
      curl = new Path2D(
        `M${tx},${ty} q${-s * 34},${-10} ${-s * 26},${-30} q${s * 10},${-16} ${s * 16},${2} q0,${18} ${-s * 34},${8}`,
      );
    c.lineCap = 'round';
    for (const [col, w] of [
      [INK, 19],
      [P.skin, 10],
    ] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke(curl);
    }
  },

  drawArm(v, c, s, e, h, seed, far) {
    const P = v.pal,
      L = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }),
      an = Math.atan2(h.y - e.y, h.x - e.x),
      col = far ? '#d46a92' : P.skin;
    // a cloven hoof, the colour of a burnt pan
    const q = (f: number, o: number): [number, number] => [
        h.x + Math.cos(an) * f - Math.sin(an) * o,
        h.y + Math.sin(an) * f + Math.cos(an) * o,
      ],
      toe = (k: number) => {
        const p = new Path2D();
        p.moveTo(...q(-6, k * 2));
        p.lineTo(...q(-4, k * 30));
        p.quadraticCurveTo(...q(24, k * 34), ...q(40, k * 12));
        p.quadraticCurveTo(...q(26, k * 4), ...q(12, k * 2));
        p.closePath();
        return p;
      };
    v.paint(
      c,
      [
        { p: limb(s, e, 44, 30, 8), c: col, s: P.skinS, w: { a: s, b: e, r: 38, seed } },
        { p: limb(e, h, 31, 25, 9), c: col, s: P.skinS, w: { a: e, b: h, r: 30, seed: seed + 1 } },
        { p: limb(L(e, h, 0.72), L(e, h, 0.86), 31, 31), c: P.hair, s: P.hairS },
        { p: toe(1), c: '#4a2f3e', s: '#1c0f1a' },
        { p: toe(-1), c: '#5c3c4e', s: '#1c0f1a', w: { a: h, b: h, r: 22, seed: seed + 2 } },
      ],
      10,
    );
  },

  drawLeg(v, c, h, k, f, seed, far) {
    const P = v.pal,
      col = far ? '#d46a92' : P.skin,
      s = v.face,
      out = { x: h.x + s * (far ? 18 : -18), y: h.y };
    v.paint(
      c,
      [
        v.boot(f, k, seed + 2, 34, '#4a2f3e', '#1c0f1a'),
        { p: limb(k, f, 28, 20, 6), c: col, s: P.skinS, w: { a: k, b: f, r: 22, seed: seed + 1 } },
        { p: limb(out, k, 50, 30, 8), c: col, s: P.skinS, w: { a: h, b: k, r: 38, seed } },
      ],
      10,
    );
  },

  drawTorso(v, c) {
    const { j, pal: P, time: t } = v,
      s = v.face,
      dx = j.chest.x - j.hip.x,
      dy = j.chest.y - j.hip.y,
      l = Math.hypot(dx, dy) || 1,
      u = { x: dx / l, y: dy / l },
      r = { x: -u.y * s, y: u.x * s },
      A = (k: number, o: number): [number, number] => [
        j.hip.x + dx * k + r.x * o,
        j.hip.y + dy * k + r.y * o,
      ];
    const wob = Math.sin(t * 0.13) * 3;
    const p = new Path2D();
    p.moveTo(...A(-0.24, -40));
    p.quadraticCurveTo(...A(0.1, -98), ...A(0.62, -80));
    p.quadraticCurveTo(...A(1.12, -66), ...A(1.2, -14));
    p.quadraticCurveTo(...A(1.2, 40), ...A(0.94, 62));
    p.bezierCurveTo(...A(0.8, 142 + wob), ...A(0, 166 + wob), ...A(-0.2, 62));
    p.quadraticCurveTo(...A(-0.3, 10), ...A(-0.24, -40));
    p.closePath();
    const cut = (...pts: [number, number][]) => {
      c.moveTo(...A(...pts[0]));
      c.quadraticCurveTo(...A(...pts[1]), ...A(...pts[2]));
    };
    v.paint(
      c,
      [
        {
          p,
          c: P.skin,
          s: P.skinS,
          w: { a: j.hip, b: j.chest, r: 66, seed: 41 },
          post: () => {
            // the belly catches the light
            c.fillStyle = '#ffffff';
            c.globalAlpha = 0.2;
            c.beginPath();
            c.ellipse(...A(0.4, 66 + wob), 40, 34, 0, 0, 7);
            c.fill();
            c.globalAlpha = 1;
            // where a butcher would start
            c.strokeStyle = P.b;
            c.lineWidth = 5;
            c.lineCap = 'round';
            c.setLineDash([11, 12]);
            c.beginPath();
            cut([1.05, 20], [0.6, -4], [-0.1, 12]);
            cut([0.72, -72], [0.62, 20], [0.66, 118]);
            cut([0.2, -66], [0.12, 20], [0.2, 130]);
            c.stroke();
            c.setLineDash([]);
            c.lineWidth = 6;
            c.strokeStyle = P.skinS;
            c.beginPath();
            c.arc(...A(0.26, 100 + wob), 7, 0, 5);
            c.stroke();
          },
        },
      ],
      11,
    );
    // a bib, used
    const bib = new Path2D();
    bib.moveTo(...A(1.12, -22));
    bib.lineTo(...A(1.06, 58));
    bib.quadraticCurveTo(...A(0.62, 96 + wob), ...A(0.56, 46));
    bib.quadraticCurveTo(...A(0.54, 4), ...A(1.12, -22));
    bib.closePath();
    v.paint(
      c,
      [
        {
          p: bib,
          c: P.a,
          s: P.aS,
          post: () => {
            c.fillStyle = P.b;
            for (const [k, o, q] of [
              [0.94, 34, 13],
              [0.8, 52, 18],
              [0.7, 28, 9],
              [0.66, 60, 10],
              [0.88, 10, 6],
            ]) {
              c.beginPath();
              c.ellipse(...A(k, o), q, q * 1.3, 0, 0, 7);
              c.fill();
            }
          },
        },
      ],
      7,
    );
    // the stole, one link at a time
    for (const h of v.scarf)
      v.paint(
        c,
        h.p.slice(0, -1).map((a, i) => {
          const b = h.p[i + 1];
          return {
            p: limb(
              { x: a.x + (b.x - a.x) * 0.2, y: a.y + (b.y - a.y) * 0.2 },
              { x: a.x + (b.x - a.x) * 0.8, y: a.y + (b.y - a.y) * 0.8 },
              11,
              11,
              3,
            ),
            c: i % 2 ? '#c4432e' : '#a8321f',
            s: '#4a0c10',
          };
        }),
        6,
        '#ffb08a',
      );
    // the waistband of the tutu
    const frill = new Path2D();
    for (let i = 0; i <= 12; i++) {
      const o = -84 + i * 15,
        [x, y] = A(i % 2 ? -0.02 : -0.24, o);
      if (i) frill.lineTo(x, y);
      else frill.moveTo(x, y);
    }
    for (let i = 12; i >= 0; i--) frill.lineTo(...A(0.1, -80 + i * 14.4));
    frill.closePath();
    v.paint(c, [{ p: frill, c: P.a, s: P.aS }], 8);
  },

  drawHead(v, c) {
    const P = v.pal,
      { line, fill } = pen(c),
      hurt = v.expr === 'hurt',
      dead = v.expr === 'dead',
      fear = v.expr === 'terror',
      { brow, lids, open } = v.mood,
      flop = Math.sin(v.time * 0.09) * 2;
    const ear = (d: string, col: string) => v.paint(c, [{ p: new Path2D(d), c: col, s: P.skinS }], 5);
    ear(`M16,-24 C22,-42 40,-46 48,${-30 + flop} C44,-24 36,-16 28,-14 Z`, '#d46a92');
    const w = { a: { x: -10, y: -14 }, b: { x: 14, y: 22 }, r: 24, seed: 60 };
    v.paint(
      c,
      [
        {
          p: new Path2D(
            'M-30,2 C-32,-26 -6,-36 12,-32 C28,-28 32,-12 32,0 C36,18 24,36 0,36 C-22,36 -30,20 -30,2 Z',
          ),
          c: P.skin,
          s: P.skinS,
          w,
        },
      ],
      6,
    );
    // chins
    line('M-16,28 Q2,40 20,29', 2.6, P.skinS);
    line('M-22,20 Q-14,32 -4,34', 2.2, P.skinS);
    ear(`M-26,-16 C-38,-34 -28,-48 -12,-46 C-8,-36 -6,${-30 + flop} -14,-18 Z`, P.skin);
    fill('M-22,-22 C-28,-34 -22,-41 -15,-40 C-13,-34 -12,-28 -16,-22 Z', '#e0557f');
    // the crown was made for a smaller god
    v.paint(
      c,
      [
        {
          p: new Path2D('M-10,-30 L-16,-56 L-5,-44 L2,-62 L10,-45 L22,-56 L20,-29 Q5,-24 -10,-30 Z'),
          c: P.hair,
          s: P.hairS,
          post: () => {
            for (const [x, y, col] of [
              [-4, -34, P.b],
              [5, -33, '#4affc0'],
              [14, -34, P.b],
            ] as const) {
              c.fillStyle = col;
              c.beginPath();
              c.arc(x, y, 3.2, 0, 7);
              c.fill();
            }
          },
        },
      ],
      5,
      '#fffbe0',
    );
    if (hurt || lids < -0.7) {
      line('M2,-10 L12,-5 L2,-1', 3.2);
      line('M29,-10 L22,-5 L29,-1', 3);
    } else {
      const r = fear ? 6.5 : 4.6;
      for (const [x, y, k] of [
        [8, -5, 1],
        [25, -6, 0.8],
      ]) {
        c.fillStyle = INK;
        c.beginPath();
        c.ellipse(x, y, (r + 2) * k, (r + 1.6) * k, 0, 0, 7);
        c.fill();
        c.fillStyle = dead ? '#fff' : fear ? '#fff6d8' : P.glow;
        c.beginPath();
        c.ellipse(x, y, r * k, (r - 0.6) * k, 0, 0, 7);
        c.fill();
        if (dead) continue;
        c.fillStyle = INK;
        c.beginPath();
        c.ellipse(x + 1.4, y, 1.7, fear ? 1.7 : 3, 0, 0, 7);
        c.fill();
      }
    }
    const up = Math.max(0, brow) * 9;
    line(`M-2,${-15 + up * 0.5} L15,${-9 - up}`, 5);
    line(`M20,${-9 - up} L31,${-14 + up * 0.5}`, 5);
    // mouth, under the snout, and what they had earlier
    const jaw = Math.max(0, open - 0.2) * 14;
    if (hurt) fill('M4,20 Q18,15 30,20 Q24,31 8,28 Z', '#4a0010');
    else {
      fill(`M-2,17 Q16,26 33,16 Q32,${25 + jaw} 16,${28 + jaw} Q2,${27 + jaw} -2,17 Z`, '#3a000c');
      fill('M2,19 L6,24 L10,21 Z M22,22 L26,25 L29,19 Z', '#fff7e6');
      line(`M4,${27 + jaw} L3,${34 + jaw}`, 3, '#d00024');
    }
    for (const d of [
      'M3,24 C-1,16 0,9 5,5 C5,13 9,18 11,24 Z',
      'M29,23 C33,17 35,10 33,6 C29,12 26,18 24,23 Z',
    ])
      v.paint(c, [{ p: new Path2D(d), c: '#fff4dc', s: '#a08078' }], 3.5);
    const snout = new Path2D();
    snout.ellipse(23, 7, 16, 11.5, 0.05, 0, 7);
    v.paint(c, [{ p: snout, c: '#ff7fa4', s: '#a83a68' }], 5);
    fill('M15,3 q4,-1 4,4 q-1,6 -4,5 q-4,-3 0,-9 Z M28,3 q4,0 4,5 q-2,5 -5,4 q-3,-4 1,-9 Z', '#5b1030');
    // a gold ring, for leading them nowhere
    line('M18,15 Q23,25 28,15', 5.5);
    line('M18,15 Q23,25 28,15', 2.6, P.hair);
  },

  drawTop: undefined,

  drawShot(c, _P, t, shot) {
    piglet(c, 0, 0, shot.mv === 'sp' ? 1.05 : 1, 1, t);
  },
};
