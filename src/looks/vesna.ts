// Vesna Kuroi: long pale hair, red scarf, a katana.
import { show } from '../ultimates/vesna.ts';
import type { MoveId } from '../moves.ts';
import type { Acting } from '../acting.ts';
import { CROUCH, wrestle, type Atk, type Pose } from '../poses.ts';
import { Chain, INK, limb, pen, type Look, type Pt } from '../rig.ts';

const poses: Record<string, Pose> = {
  idle: [10, -2, 35, 80, -25, 62, 32, -12, -24, -50, 0, 128],
  walk: [14, -4, 30, 70, -25, 55, 0, 0, 0, 0, 0, 122],
  crouch: [28, -12, 45, 100, -10, 85, ...CROUCH, 0, 140],
  jump: [8, 0, 40, 110, -60, 0, 75, -45, 15, -65, 0, 160],
  dash: [34, -20, -40, -20, -60, -30, 70, 5, -50, -75, 0, -80],
  block: [-8, 6, 70, 150, 50, 135, 28, -15, -28, -48, 0, 175],
  hurt: [-26, -30, -25, 25, -60, 5, 30, -2, -30, -45, 0, 40],
  launched: [-20, -30, -120, -150, 150, 190, 50, 10, 15, -40, -65, 200],
  down: [-4, -12, 160, 175, -40, -70, 12, -10, 34, -30, -88, 150],
  getup: [44, 10, 30, 20, -20, 30, ...CROUCH, 0, 60],
  dizzy: [14, 34, 8, 16, -8, 8, 20, -8, -14, -34, 0, 20],
  held: [-14, -30, -30, -10, 30, 20, 16, -10, -10, -30, 0, 10],
  win: [-4, -12, -35, -28, 25, 80, 12, 2, -12, -10, 0, -35],
  dead: [-4, -30, 165, 150, -60, -90, 6, -30, 28, 4, -89, 130],
};

const attacks: Record<MoveId, Atk> = {
  lp: {
    wind: [4, 0, -20, 90, -30, 60, 28, -12, -24, -50, 0, 190],
    hit: [24, -6, 84, 90, -60, 10, 48, 0, -36, -54, 0, 93],
  },
  hp: {
    wind: [-16, -4, 165, 215, 145, 200, 16, -18, -30, -48, 0, 255],
    hit: [40, -4, 70, 60, 48, 66, 62, -5, -44, -58, 0, 48],
    follow: [48, 4, 24, 14, 26, 30, 64, -8, -44, -58, 0, 4],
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
    hit: [-16, -18, 158, 176, -60, -20, 28, 0, -20, -34, 0, 186],
    follow: [-22, -20, 172, 190, -60, -20, 24, 0, -20, -34, 0, 215],
  },
  clk: {
    wind: [30, -10, 45, 80, -10, 70, ...CROUCH, 0, 150],
    hit: [-30, 16, -30, 10, -70, -20, 72, 78, 62, -84, 0, 165],
    still: true,
  },
  alp: {
    wind: [0, 0, -20, 90, -30, 60, 76, -44, 20, -64, 0, 190],
    hit: [34, -8, 74, 80, -60, 10, 60, -58, -14, -80, 0, 84],
  },
  alk: {
    wind: [-10, 0, 20, 90, -30, 60, 88, -40, 50, -70, 0, 150],
    hit: [-26, 12, -30, 40, -60, 30, 74, 66, 40, -86, 0, 200],
    still: true,
  },
  ahp: {
    wind: [-14, 0, 170, 215, 150, 200, 80, -50, 20, -70, 0, 255],
    hit: [44, 4, 56, 44, 34, 50, 60, -60, -14, -70, 0, 26],
  },
  sp: {
    wind: [22, 0, -55, -30, 30, 90, 26, -15, -32, -52, 0, -100],
    hit: [18, -4, 112, 120, -60, -40, 54, 2, -42, -58, 0, 138],
  },
  fsp: {
    wind: [34, -14, -50, -70, 20, 80, 60, -28, -34, -66, 0, -110],
    hit: [54, -34, 88, 90, -80, -70, 80, 14, -62, -80, 0, 94],
  },
  dsp: {
    wind: [32, -14, -50, -70, 20, 60, ...CROUCH, 0, -110],
    hit: [36, -6, 82, 86, -60, -20, 62, -5, -44, -58, 0, 82],
    follow: [30, 0, 120, 140, -60, -30, 62, -6, -44, -58, 0, 150],
  },
  bsp: {
    wind: [14, -8, 60, 30, 50, 10, 48, -4, -34, -52, 0, 236],
    hit: [-4, -18, 14, -34, 44, -10, 26, -4, -26, -36, 0, 262],
    still: true,
  },
  super: {
    wind: [40, -20, -60, -80, 20, 60, 66, -20, -44, -72, 0, -110],
    hit: [52, -34, 80, 90, -80, -70, 80, 14, -62, -80, 0, 100],
  },
};

const { clinch, hoist } = wrestle([42, -4, -34, -54], 150);
/** Cold and exact. She looks after the blade, and little else. */
const acting: Acting = {
  breath: { speed: 0.08, by: [2, 0, 4, 5, 0, 5, 2, -2, -2, -2, 0, 4] },
  // looks along the edge, then flicks it clean
  fidget: [
    [30, [2, 8, 66, 138, 40, 120, 26, -8, -20, -40, 0, 186], 0.16],
    [46, [0, -4, 70, 144, 40, 120, 26, -8, -20, -40, 0, 196], 0.12, { face: 'smug' }],
    [54, [18, 2, 40, 20, -40, 30, 38, -14, -28, -54, 0, 12], 0.55, { face: 'smug' }],
    [74, [14, -2, 26, 8, -36, 40, 36, -14, -26, -52, 0, -14], 0.2],
  ],
  win: [
    [16, [-8, -8, 150, 190, -30, 60, 20, 0, -18, -20, 0, 230], 0.3],
    [26, [20, -6, 44, 26, -44, 20, 40, -10, -30, -48, 0, 18], 0.6, { face: 'strain' }],
    [60, [14, -4, 10, -8, -40, 30, 34, -8, -26, -42, 0, -30], 0.2],
    // the blade over her shoulder
    [170, [-7, -10, 26, 142, -36, 62, 12, 2, -14, -10, 0, 236], 0.12, { face: 'smug' }],
    [230, [-5, 4, 24, 140, -34, 60, 13, 2, -13, -10, 0, 234], 0.06],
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
  beg: [30, 22, 34, 48, 40, 60, 40, -22, -14, -62, 0, 4],
};
const draw: Pose = [6, -4, -50, 20, 80, 100, 40, -6, -34, -54, 0, 100];
const impale: Pose = [30, -10, 58, 78, 60, 100, 56, -4, -44, -60, 0, 92];
const raise: Pose = [-4, -20, 96, 104, 20, 60, 34, -6, -30, -46, 0, 112];

const sheath: Pose = [40, -14, 20, -28, 44, -10, 70, -16, -44, -70, 0, 262];
const through: Pose = [38, -20, -70, -78, 70, 60, 78, 6, -56, -74, 0, -84];
const flick: Pose = [2, -14, 66, 74, 14, 30, 14, 0, -14, -14, 0, 52];

export const vesna: Look = {
  dim: { thigh: 80, shin: 80, torso: 84, ua: 52, fa: 50, head: 30, neck: 30 },
  pal: [
    {
      skin: '#ffe9e2',
      skinS: '#c98fb0',
      a: '#352b66',
      aS: '#140d33',
      b: '#ff1f4b',
      bS: '#86042f',
      hair: '#f7f3ff',
      hairS: '#9c8fd8',
      rim: '#6ff3ff',
      glow: '#36f0ff',
      glow2: '#ff2fd0',
    },
    {
      skin: '#ffdcc4',
      skinS: '#b9787c',
      a: '#5b1230',
      aS: '#22051a',
      b: '#ffd23a',
      bS: '#a35a00',
      hair: '#2d2140',
      hairS: '#0e0820',
      rim: '#ffb0e8',
      glow: '#ff4fa0',
      glow2: '#ffe14a',
    },
  ],
  poses,
  acting,
  faces: { smug: { lids: -0.5 } },
  smear: (p) => [p.a, p.aS],
  ultra: show(attacks, poses),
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
    t < 46 ? [sheath, 0.2] : t < 108 ? [through, 0.8] : t < 132 ? [flick, 0.3] : [poses.win, 0.12],
  finisherTrail: [44, 62],
  shoulders: [-9, 11, 8],
  hips: [-4, 6],
  neck: [9, 8],
  headScale: 1.08,
  auraWidth: 48,
  sharp: true,
  tailColor: (p) => p.bS,

  chains: () => ({
    back: Array.from({ length: 6 }, (_, i) => new Chain(9, 17 + (i % 3) * 2, 11 - (i % 2) * 2, 0.6, 1.6)),
    scarf: Array.from({ length: 2 }, (_, i) => new Chain(10, 17, 6, 11 - i * 3)),
    tails: Array.from({ length: 4 }, () => new Chain(6, 20, 13, 15, 0.8)),
  }),
  drape(v, H, wind) {
    const { j, face: s, time: t } = v;
    v.back.forEach((c, i) => {
      const a = H(-20 + i * 2, -18 + i * 6);
      c.step(a.x, a.y, wind * (1 + i * 0.12) + Math.sin(t * 0.09 + i) * 0.12, 0.3, -s, -0.5);
    });
    v.scarf.forEach((c, i) =>
      c.step(
        j.chest.x - s * 8,
        j.chest.y - 8 + i * 5,
        wind * 1.9 + Math.sin(t * 0.12 + i * 2) * 0.2,
        0.16,
        0,
        0,
      ),
    );
    v.tails.forEach((c, i) =>
      c.step(j.hip.x + (i - 1.5) * 9, j.hip.y + 2, wind * 0.9 + (i - 1.5) * 0.1, 0.55, (i - 1.5) * 0.5, 0.6),
    );
  },
  trail: (j) => ({
    a: { x: j.h1.x + (j.tip.x - j.h1.x) * 0.35, y: j.h1.y + (j.tip.y - j.h1.y) * 0.35 },
    b: { ...j.tip },
  }),

  drawBack(v, c) {
    const P = v.pal;
    v.paint(
      c,
      v.back.map((h, i) => ({ p: h.path(3), c: i % 2 ? P.hairS : P.hair, s: P.hairS })),
      7,
    );
  },

  drawArm(v, c, s, e, h, seed, far) {
    const P = v.pal,
      L = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    v.paint(
      c,
      [
        { p: limb(e, h, 10, 7, 2), c: P.skin, s: P.skinS, w: { a: e, b: h, r: 10, seed: seed + 1 } },
        { p: limb(s, e, 14, 11, 2), c: far ? P.aS : P.a, s: P.aS, w: { a: s, b: e, r: 13, seed } },
        {
          p: limb(e, L(e, h, 0.6), 12, 17, 0),
          c: far ? P.aS : P.a,
          s: P.aS,
          post: () => {
            const q = L(e, h, 0.55);
            c.strokeStyle = P.b;
            c.lineWidth = 4;
            c.beginPath();
            c.arc(q.x, q.y, 16, 0, 7);
            c.stroke();
          },
        },
        { p: limb(L(e, h, 0.95), L(e, h, 1.12), 8.5, 8, 0), c: P.aS, s: '#05030f' },
      ],
      8,
    );
    // gloved fingers: closed round the hilt, or loosely curled on the empty hand
    const { tip } = v.j,
      to = far ? Math.atan2(h.y - e.y, h.x - e.x) + v.face * 0.5 : Math.atan2(tip.y - h.y, tip.x - h.x),
      along = { x: Math.cos(to), y: Math.sin(to) },
      // out over the back of the hand, away from the wrist
      wrist = (h.x - e.x) * -along.y + (h.y - e.y) * along.x > 0 ? 1 : -1,
      over = { x: -along.y * wrist, y: along.x * wrist },
      spot = (a: number, o: number): Pt => ({
        x: h.x + along.x * a + over.x * o,
        y: h.y + along.y * a + over.y * o,
      }),
      fingers = [0, 1, 2, 3].map((i) =>
        far
          ? limb(spot(4, 6 - i * 4), spot(15 - Math.abs(i - 1.2) * 2, 8 - i * 4), 2.9, 2.4)
          : limb(spot(i * 5 - 8, -4), spot(i * 5 - 7, 8 - Math.abs(i - 1.5)), 3, 2.8),
      ),
      thumb = far ? limb(spot(-2, 7), spot(7, 12), 3, 2.4) : limb(spot(-3, -6), spot(9, -6), 3.2, 2.6);
    c.lineJoin = 'round';
    for (const f of [thumb, ...fingers]) {
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.stroke(f);
      c.fillStyle = far ? P.aS : P.a;
      c.fill(f);
    }
  },

  drawLeg(v, c, h, k, f, seed, far) {
    const P = v.pal,
      sh = P.aS,
      col = far ? sh : P.a;
    const parts = [v.boot(f, k, seed + 2, 38, P.aS, '#05030f')];
    parts.push({ p: limb(h, k, 20, 13, 3), c: col, s: sh, w: { a: h, b: k, r: 18, seed } });
    parts.push({
      p: limb(k, f, 14, 10, 4),
      c: P.aS,
      s: '#05030f',
      w: { a: k, b: f, r: 13, seed: seed + 1 },
      post: () => {
        c.strokeStyle = P.b;
        c.lineWidth = 4;
        for (const t of [0.12, 0.3, 0.8]) {
          const x = k.x + (f.x - k.x) * t,
            y = k.y + (f.y - k.y) * t;
          c.beginPath();
          c.moveTo(x - 20, y + 3);
          c.lineTo(x + 20, y - 3);
          c.stroke();
        }
      },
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
    p.moveTo(...A(-0.14, -17));
    p.quadraticCurveTo(...A(0.35, -11), ...A(0.7, -20));
    p.quadraticCurveTo(...A(1.02, -24), ...A(1.06, -8));
    p.lineTo(...A(1.06, 9));
    p.quadraticCurveTo(...A(1.0, 24), ...A(0.72, 24));
    p.quadraticCurveTo(...A(0.4, 12), ...A(-0.14, 20));
    p.closePath();
    v.paint(
      c,
      [
        {
          p,
          c: P.a,
          s: P.aS,
          w: { a: j.hip, b: j.chest, r: 22, seed: 40 },
          post: () => {
            c.strokeStyle = P.b;
            c.lineWidth = 4;
            c.beginPath();
            c.moveTo(...A(1.05, 12));
            c.quadraticCurveTo(...A(0.6, 2), ...A(-0.2, 8));
            c.stroke();
            c.strokeStyle = P.glow;
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(...A(0.95, -14));
            c.lineTo(...A(0.5, 14));
            c.stroke();
          },
        },
        {
          p: limb({ x: A(0.1, -17)[0], y: A(0.1, -17)[1] }, { x: A(0.08, 17)[0], y: A(0.08, 17)[1] }, 7, 7),
          c: P.b,
          s: P.bS,
        },
      ],
      9,
    );
    v.paint(
      c,
      v.scarf.map((h, i) => ({ p: h.path(3), c: i ? P.bS : P.b, s: P.bS })),
      7,
      '#ff9ab0',
    );
  },

  drawHead(v, c) {
    const P = v.pal,
      { line, fill } = pen(c),
      hurt = v.expr === 'hurt',
      dead = v.expr === 'dead',
      rage = v.expr === 'rage',
      { brow, lids, open } = v.mood,
      smug = v.expr === 'smug',
      fear = v.expr === 'terror';
    const w = { a: { x: -10, y: -20 }, b: { x: 16, y: 24 }, r: 22, seed: 60 };
    v.paint(
      c,
      [
        {
          p: new Path2D('M-30,-4 C-36,-34 -8,-50 12,-44 C30,-38 34,-14 26,4 L-16,22 Z'),
          c: P.hairS,
          s: P.hairS,
        },
      ],
      6,
    );
    v.paint(
      c,
      [
        {
          p: new Path2D(
            'M-19,-16 C-16,-38 22,-38 25,-12 L25.500,-1 L29,8 L24.500,11 L23,18 L11,31 C1,28 -12,18 -17,6 Z',
          ),
          c: P.skin,
          s: P.skinS,
          w,
        },
      ],
      5,
    );
    // hair cast shadow
    c.save();
    c.clip(new Path2D('M-19,-16 C-16,-38 22,-38 25,-12 L25.500,-1 L23,18 L11,31 C1,28 -12,18 -17,6 Z'));
    fill(
      'M-24,-40 L34,-40 L30,-12 L24,-7 L19,-15 L16,0 L11,-14 L6,-8 L0,-14 L-5,2 L-12,24 L-22,20 Z',
      P.skinS,
    );
    c.restore();
    if (dead) {
      fill('M3,-1 L16,-2 L14,7 L6,7 Z', '#fff');
      line('M2,-2 L17,-3', 2.6);
    } else if (hurt) {
      line('M4,-3 L14,2 L4,7', 2.8);
      line('M25,-3 L20,2 L25,6', 2.4);
    } else if (lids < -0.7) {
      line('M2,3 Q9,8 17,3', 2.6);
      line('M20,3 Q23,6 26,2', 2.2);
    } else {
      fill('M2,-1 C6,-6 13,-6 17,-1 L15,8 C11,10 7,10 5,8 Z', '#fff');
      fill('M20,-1 C22,-5 25,-4 26,-1 L25,7 L21,8 Z', '#fff');
      for (const [ex, rx] of [
        [11.5, 4.6],
        [23.6, 2.5],
      ]) {
        c.fillStyle = rage ? P.glow2 : P.bS;
        c.beginPath();
        c.ellipse(ex, 2.4, fear ? rx * 0.55 : rx, fear ? 3.2 : 6, 0, 0, 7);
        c.fill();
        c.fillStyle = P.b;
        c.beginPath();
        c.ellipse(ex, 4.8, rx * 0.72, 3.2, 0, 0, 7);
        c.fill();
        c.fillStyle = '#12000a';
        c.beginPath();
        c.ellipse(ex, 2, rx * 0.3, 4, 0, 0, 7);
        c.fill();
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(ex - rx * 0.4, -0.6, 1.3, 0, 7);
        if (!fear) c.fill();
      }
      line('M0,1 C4,-6 12,-7 18,-2', 3);
      line('M19,-2 C22,-6 25,-5 27,-3', 2.6);
      // the brows say most of it
      line(
        `M1,${-9 + brow * 1.5} L16,${-7 - brow * 5}`,
        1.8 - Math.min(0, brow) * 1.4,
        brow < -0.5 ? INK : P.hairS,
      );
      line(
        `M19,${-6 - brow * 5} L26,${-9 + brow}`,
        1.6 - Math.min(0, brow) * 1.2,
        brow < -0.5 ? INK : P.hairS,
      );
      if (smug) {
        fill('M1,-4 L18,-4 L18,0 L1,0 Z M19,-4 L27,-4 L26,0 L19,0 Z', P.skin);
        line('M1,0 L17.500,0 M20,0 L26,-0.500', 2.8);
      }
      line('M4,10 L15,10', 0.8, P.skinS);
    }
    line('M8,12 L7,16 M11,12 L10,17', 1.1, '#e0486a');
    if (hurt) {
      fill('M13,18 Q18,15 22,19 Q18,26 13,22 Z', '#5a0014');
      line('M15,24 L14,34', 3, '#d00024');
    } else if (rage) {
      fill('M8,19 Q17,23 23,16 Q20,26 13,24 Z', '#5a0014');
      line('M10.5,20.300 Q16,22.500 20.5,18.800', 1.8, '#fff');
    } else if (fear) {
      fill(
        `M10,${19 - open} Q16,${15 - open * 2} 22,18 Q21,${23 + open * 5} 15,${23 + open * 5} Q10,24 10,${19 - open} Z`,
        '#5a0014',
      );
      line('M11.500,19 Q16,16.500 20.500,18.500', 1.6, '#fff');
      line('M27,-14 Q30,-8 28,-5', 2.4, P.glow);
    } else if (smug) line('M11,21.500 Q18,22.500 24,15.500', 1.9);
    else line('M14,20 Q18,21 22,18.500', 1.6);
    // fringe, side locks, ahoge
    v.paint(
      c,
      [
        {
          p: new Path2D(
            'M-31,8 C-42,-28 -20,-54 6,-51 C28,-50 42,-30 34,6 L28,-20 L20,-8 L17,-22 L15,-3 L4,-22 L-2,-4 L-7,-16 L-8,10 L-13,38 L-18,10 L-25,32 Z',
          ),
          c: P.hair,
          s: P.hairS,
          post: () => {
            line('M-22,-26 C-8,-40 14,-40 27,-28', 3.5, '#ffffff');
            line('M-14,-36 L-10,-14 M2,-42 L5,-22 M16,-41 L18,-22', 1.4, P.hairS);
          },
        },
      ],
      3.6,
    );
    line('M4,-48 C2,-62 16,-66 24,-58', 5);
    line('M4,-48 C2,-62 16,-66 24,-58', 2.4, P.hair);
    fill('M-24,-22 l7,-5 l2,8 l7,5 l-8,3 l-3,8 l-5,-7 l-8,-1 l6,-5 Z', P.b);
  },

  drawFront(v, c) {
    const { j, pal: P } = v;
    v.paint(
      c,
      [
        {
          p: limb(
            { x: j.chest.x - v.face * 14, y: j.chest.y - 6 },
            { x: j.chest.x + v.face * 13, y: j.chest.y - 1 },
            12,
            10,
            3,
          ),
          c: P.b,
          s: P.bS,
        },
      ],
      7,
      '#ff9ab0',
    );
    const a = Math.atan2(j.tip.y - j.h1.y, j.tip.x - j.h1.x),
      L = Math.hypot(j.tip.x - j.h1.x, j.tip.y - j.h1.y);
    c.save();
    c.translate(j.h1.x, j.h1.y);
    c.rotate(a);
    c.scale(1, v.face);
    c.shadowColor = P.glow;
    c.shadowBlur = 18;
    v.paint(
      c,
      [
        {
          p: new Path2D(`M12,-4.500 L${L - 14},-8 L${L + 2},-13 L${L - 8},0 Q60,4 12,4.500 Z`),
          c: '#e9feff',
          s: P.glow,
        },
      ],
      5,
      '#ffffff',
    );
    c.shadowBlur = 0;
    if (v.bloody > 0.1 || v.dmg > 0.3) {
      c.fillStyle = '#d00024';
      c.beginPath();
      c.ellipse(L * 0.7, -2, 26, 3.4, -0.05, 0, 7);
      c.ellipse(L * 0.45, -1, 9, 3, 0, 0, 7);
      c.fill();
    }
    v.paint(
      c,
      [
        { p: new Path2D('M-26,-4.500 L10,-4.500 L10,4.500 L-26,4.500 Z'), c: P.b, s: P.bS },
        { p: new Path2D('M7,-11 L13,-11 L13,11 L7,11 Z'), c: '#f0c85a', s: '#8a4a10' },
      ],
      5,
    );
    c.restore();
  },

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
      c.moveTo(-34, -100 * k);
      c.quadraticCurveTo(64 * k, 0, -34, 100 * k);
      c.quadraticCurveTo(14, 0, -34, -100 * k);
      c.fill();
    }
  },
};
