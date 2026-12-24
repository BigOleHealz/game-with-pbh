// INSIDE OUT: he reaches in, takes hold of something, and pulls until all of it is on the outside.
// SPEED BAG: a head swells up if it is hit enough. There is only one way to let the air out.
import type { Encore, Fatality } from '../moves.ts';
import { wrestle, type Atk, type Pose } from '../poses.ts';
import type { C2 } from '../rig.ts';
import type { Layer } from '../audio.ts';
import { between, build, FLOORED, flurry, LIMP, STANCE, type Cut, type Prop } from '../ultimates/show.ts';
import type { Cuts } from './index.ts';
import {
  erupt,
  give,
  gutLine,
  guts,
  neck,
  organ,
  ramp,
  severed,
  stump,
  thump,
  times,
  type Poses,
} from './kit.ts';

const FIST = 28,
  TUGS = [44, 54, 63, 71, 78],
  OUT = 88,
  POKE = 200,
  HEAP = 206;
const PUNCHES = [22, 32, 41, 49, 56, 62, 68, 73, 78, 82, 86, 90, 94, 98, 101, 104, 107, 110],
  PLUG = 142,
  LANDS = 226;

export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'INSIDE OUT',
    room: [220, 200],
    own: [
      { at: 0, x: -98 },
      { at: FIST, x: -88 },
      { at: OUT, x: -92 },
      { at: OUT + 12, x: -150 },
      { at: 180, x: -160 },
      { at: POKE, x: -128 },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: FIST, x: 4, rot: -6 },
      ...TUGS.flatMap((at) => [
        { at, x: 4, rot: -8 },
        { at: at + 3, x: -10, rot: 8 },
      ]),
      { at: OUT, x: 0 },
    ],
    hits: [{ at: FIST, dmg: 5, y: -290, gore: 4, kind: 'blunt', stop: 7 }],
    kill: { at: OUT, style: 'gone', stop: 14 },
    end: 312,
  },
  secret: {
    name: 'SPEED BAG',
    room: [240, 260],
    own: [
      { at: 0, x: -100 },
      { at: 118, x: -104 },
      { at: PLUG, x: -96 },
      { at: PLUG + 14, x: -132 },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: PLUG, x: 0 },
      { at: PLUG + 40, x: 8, rot: 5 },
      { at: 204, x: 6, rot: -4 },
      { at: LANDS + 14, x: 34, rot: 90, slam: true },
    ],
    // most of them only knock. Blood would hide what is happening to the head
    hits: [PUNCHES[0], PUNCHES[3]].map((at) => ({
      at,
      dmg: 3,
      y: -300,
      gore: 1,
      kind: 'blunt' as const,
      stop: 3,
    })),
    kill: { at: PLUG, style: 'stays', stop: 8 },
    end: 322,
  },
};

const { clinch } = wrestle(STANCE),
  reach: Pose = [24, -8, 112, 118, 60, 120, ...STANCE, 0, 0],
  haul: Pose = [-16, -16, 90, 140, 70, 130, ...STANCE, 0, 0],
  yank: Pose = [-30, -20, 40, 80, 20, 70, -46, -60, 62, 0, 0, 0],
  ponder: Pose = [4, 8, 50, 158, 30, 100, -20, -30, 28, -2, 0, 0],
  poke: Pose = [18, -4, 92, 90, -20, 40, -36, -46, 46, -4, 0, 0],
  guard: Pose = [6, -4, 50, 150, 56, 156, ...STANCE, 0, 0],
  jabs: Atk[] = [
    { wind: [8, -4, 40, 160, 56, 150, ...STANCE, 0, 0], hit: [22, -10, 104, 102, 50, 150, ...STANCE, 0, 0] },
    { wind: [12, -4, 56, 150, 40, 160, ...STANCE, 0, 0], hit: [14, -6, 50, 150, 104, 102, ...STANCE, 0, 0] },
  ],
  pinch: Pose = [16, -10, 100, 108, 30, 90, ...STANCE, 0, 0],
  watch: Pose = [-10, -34, 20, 50, 100, 190, -20, -30, 28, -2, 0, 0],
  // them
  gag: Pose = [-10, -34, 100, 150, 90, 140, 12, -12, -12, -30, 0, 0],
  gag2: Pose = [8, -20, 130, 90, 60, 160, 18, -20, -18, -40, 0, 0],
  turned: Pose = [4, 6, 40, 70, 30, 60, 10, -6, -12, -22, 0, 0],
  mine: Pose = [10, 34, 60, 130, 54, 124, 8, -6, -10, -18, 0, 0],
  shrug: Pose = [-4, -10, 40, 110, -40, 30, 8, -6, -10, -18, 0, 0],
  bobL: Pose = [-12, -38, -6, 10, 10, 20, 8, -10, -12, -26, 0, 0],
  bobR: Pose = [10, 34, 10, 24, -8, 4, 8, -10, -12, -26, 0, 0],
  woozy: Pose = [0, 8, 12, 24, 4, 14, 8, -10, -12, -26, 0, 0];

/** Someone the wrong way round: bones and meat, with all of the works on show. */
function flayed(c: C2, v: Prop['foe'], t: number) {
  const { hip, chest, head, e1, h1, e2, h2, k1, f1, k2, f2 } = v.j,
    shoulder = between(hip, chest, 0.92),
    limb = (a: typeof hip, b: typeof hip, d: typeof hip, w: number) => {
      const p = new Path2D();
      p.moveTo(a.x, a.y);
      p.lineTo(b.x, b.y);
      p.lineTo(d.x, d.y);
      gutLine(c, p, w, '#a80f2a', '#ff6a78');
      for (const [m, n] of [
        [a, b],
        [b, d],
      ])
        organ(c, 'bone', between(m, n, 0.5), 0.72, Math.atan2(n.y - m.y, n.x - m.x));
    },
    up = Math.atan2(chest.y - hip.y, chest.x - hip.x) + Math.PI / 2,
    along = (k: number, side = 0) => {
      const p = between(hip, chest, k);
      return { x: p.x + Math.cos(up) * side, y: p.y + Math.sin(up) * side };
    },
    beat = 1 + 0.18 * Math.max(0, Math.sin(t * 0.3)) ** 4,
    wob = Math.sin(t * 0.17);
  limb(shoulder, e2, h2, 17);
  limb(hip, k2, f2, 24);
  limb(hip, k1, f1, 24);
  const trunk = new Path2D();
  trunk.moveTo(hip.x, hip.y);
  trunk.lineTo(chest.x, chest.y);
  gutLine(c, trunk, 62, '#8a0c24', '#c4304a');
  organ(c, 'ribs', along(0.85), 1.5, up);
  organ(c, 'lung', along(0.95, -26), 1.15, up + 0.2 + wob * 0.05);
  organ(c, 'lung', along(0.95, 26), 1.15, up - 0.2 - wob * 0.05);
  organ(c, 'liver', along(0.42, -16), 1.1, up + wob * 0.06);
  organ(c, 'stomach', along(0.4, 20), 1.1, up - wob * 0.06);
  guts(
    c,
    Array.from({ length: 16 }, (_, i) => {
      const p = along(0.18 - i * 0.012);
      return { x: p.x + Math.sin(i * 1.7) * 34, y: p.y + i * 3.2 + Math.sin(t * 0.1 + i) * 2 };
    }),
    15,
  );
  for (const s of [-1, 1]) organ(c, 'kidney', along(0.02, s * 34), 0.9, s * 0.4 + wob * 0.1);
  organ(c, 'heart', along(0.8, 4), 1.05 * beat, up);
  limb(shoulder, e1, h1, 17);
  // a skull with the brain for a hat
  const tilt = Math.atan2(head.y - chest.y, head.x - chest.x) + Math.PI / 2;
  c.save();
  c.translate(head.x, head.y);
  c.rotate(tilt);
  c.scale(1.35 * v.face, 1.35);
  for (const [col, w] of [
    ['#1a0008', 7],
    ['#f3e2c4', 0],
  ] as const) {
    const skull = new Path2D(
      'M-22,-8 C-22,-30 22,-30 22,-8 C22,4 16,8 15,14 L15,24 L-9,24 L-11,12 C-18,8 -22,2 -22,-8 Z',
    );
    if (w) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.lineJoin = 'round';
      c.stroke(skull);
    } else {
      c.fillStyle = col;
      c.fill(skull);
    }
  }
  c.fillStyle = '#c4122e';
  c.fill(new Path2D('M-22,-8 C-20,2 -14,4 -11,12 L-9,24 L-3,24 L-6,6 Z'));
  c.fillStyle = '#1a0008';
  c.fill(new Path2D('M-6,20 L14,20 L14,17 L-6,17 Z M8,8 L12,8 L10,2 Z'));
  c.restore();
  const face = (x: number, y: number) => ({
    x: head.x + (Math.cos(tilt) * x * v.face - Math.sin(tilt) * y) * 1.35,
    y: head.y + (Math.sin(tilt) * x * v.face + Math.cos(tilt) * y) * 1.35,
  });
  organ(c, 'brain', face(0, -24), 1.05, tilt);
  organ(c, 'eye', face(2, -5), 0.75, tilt);
  organ(c, 'eye', face(16, -5), 0.75, tilt);
}

const insideOut: Cut = {
  dye: [0.55, 0.85, 0.66],
  wash: 0.6,
  kal: 0,
  act: {
    poses: [
      [FIST - 8, clinch, 0.3],
      [FIST - 1, [-10, -8, 20, 160, 70, 130, ...STANCE, 0, 0], 0.5],
      [40, reach, 0.85],
      ...TUGS.flatMap((at): [number, Pose, number][] => [
        [at, reach, 0.4],
        [at + 6, haul, 0.7],
      ]),
      [OUT - 1, reach, 0.5],
      [126, yank, 0.85],
      [POKE - 8, ponder, 0.1],
      [HEAP + 14, poke, 0.45],
      [330, ponder, 0.12],
    ],
    foe: [
      [FIST, LIMP, 0.3],
      ...Array.from({ length: 8 }, (_, i): [number, Pose, number] => [36 + i * 7, i % 2 ? gag : gag2, 0.4]),
      [116, turned, 0.5],
      [150, mine, 0.12],
      [180, shrug, 0.14],
      [HEAP, turned, 0.14],
    ],
    grips: [[0, FIST - 6, 'neck', 'both']],
    shots: [
      { at: 0, zoom: 1.3, orbit: -0.3, on: 0.5, h: 230, to: { zoom: 1.5, orbit: -0.05 } },
      {
        at: FIST - 2,
        zoom: 2.3,
        orbit: 0.35,
        on: 0.9,
        look: 'head',
        cut: true,
        ease: 0.35,
        to: { zoom: 2.6, orbit: 0.2 },
      },
      {
        at: 52,
        zoom: 1.7,
        orbit: -0.4,
        on: 0.7,
        h: 260,
        rise: -160,
        cut: true,
        to: { zoom: 1.9, orbit: -0.2 },
      },
      {
        at: 70,
        zoom: 2.5,
        orbit: 0.4,
        on: 1,
        look: 'head',
        cut: true,
        ease: 0.4,
        to: { zoom: 2.9, roll: 0.12 },
      },
      { at: OUT - 3, zoom: 1.15, orbit: 0, on: 0.6, h: 220, cut: true, ease: 0.35 },
      { at: 114, zoom: 1.6, orbit: 0.3, on: 1, h: 120, cut: true, to: { h: 310, orbit: -0.05, zoom: 1.8 } },
      { at: 164, zoom: 1.35, orbit: -0.25, on: 0.45, h: 240, cut: true, to: { zoom: 1.5 } },
      { at: POKE - 3, zoom: 1.45, orbit: 0.25, on: 0.8, h: 170, cut: true, ease: 0.3 },
      {
        at: 244,
        zoom: 1.4,
        orbit: 0.35,
        on: 0.1,
        h: 220,
        rise: -120,
        cut: true,
        to: { orbit: 0.05, zoom: 1.6 },
      },
    ],
    cues: [
      [
        8,
        (q) =>
          q.snd.play([
            ['grab', 0.9],
            ['cloth', 0.4, 0.05],
          ]),
      ],
      [
        FIST,
        (q) => {
          // past the teeth, and down
          q.blow(
            'bone',
            0.65,
            [
              ['pop', 1],
              ['crack', 0.9],
              ['squish', 1, 0.02],
              ['thud', 0.6],
              ['teeth', 0.6, 0.08],
            ],
            q.foe.j.head,
          );
          q.cry('foe', 'choke');
        },
      ],
      ...times(TUGS, (q, i) => {
        give(q, q.foe.j.head, 0.25 + i * 0.16, [
          ['slurp', 0.6 + i * 0.1],
          [i % 2 ? 'pop' : 'grind', 0.4 + i * 0.12],
          ['stretch', 0.2 + i * 0.1],
        ]);
        if (i === 1) q.cry('foe', 'muffled');
        if (i === 4) q.cry('foe', 'gurgle');
        q.wave(q.gut, 0.3 + i * 0.12);
      }),
      build(TUGS[1], OUT),
      [
        OUT,
        (q) => {
          q.cry('foe', null);
          q.blow('flesh', 1, [
            ['cloth', 0.9],
            ['slurp', 1],
            ['rip', 1, 0.01],
            ['pop', 0.9],
            ['sub', 1],
            ['splat', 0.9, 0.08],
          ]);
          erupt(q, q.gut, 0.8);
          q.fx.gore.spill(q.gut.x, q.gut.y, -q.dir, 6, 1.2, ['strip', 'strip', 'meat']);
        },
      ],
      [118, (q) => q.snd.hush(1)],
      ...times([124, 144, 164, 184], (q) => q.snd.beat()),
      ...times([136, 158, 176], (q, i) => q.snd.play([[i % 2 ? 'squish' : 'drip', 0.5]])),
      [170, (q) => q.cry('foe', 'gurgle')],
      // one finger
      [POKE, (q) => q.snd.play([['wet', 0.6]])],
      [
        HEAP,
        (q) => {
          const { hip, chest, head } = q.foe.j;
          q.cry('foe', null);
          q.blow(
            'flesh',
            0.8,
            [
              ['splat', 1],
              ['squish', 1],
              ['fall', 0.8, 0.06],
              ['skull', 0.6, 0.1],
              ['teeth', 0.5, 0.14],
            ],
            hip,
          );
          // it all falls where it stands
          q.fx.gore.add('brain', head.x, head.y, 1, -4, { s: 1.4 });
          for (const s of [1, -1]) {
            q.fx.gore.add('eye', head.x, head.y, s * 3, -6, { s: 1.3 });
            q.fx.gore.spill(chest.x, chest.y, s, 6, 0.5, ['ribs', 'lung', 'heart', 'bone', 'spine', 'bone']);
            q.fx.gore.spill(hip.x, hip.y, s, 6, 0.45, ['liver', 'stomach', 'kidney', 'bone', 'meat', 'bone']);
            q.fx.blood(hip.x, hip.y, s, 40, 0.8, 2);
          }
          for (let i = 0; i < 4; i++) q.fx.gore.rope(hip.x, hip.y, 22, (i - 1.5) * 3, -3);
          thump(q, hip.x, 0.5);
        },
      ],
      [244, (q) => q.snd.bell(3)],
    ],
  },
  each(q, n) {
    const tug = TUGS.reduce(
      (k, at) => k + (n >= at && n < at + 9 ? Math.sin(((n - at) / 9) * Math.PI) : 0),
      0,
    );
    if (n < OUT) {
      // folding in on themselves
      q.foe.warp.tall = 1 - ramp(n, TUGS[2], OUT) * 0.2 + tug * 0.06;
      q.foe.warp.wide = 1 + ramp(n, TUGS[1], OUT) * 0.28 - tug * 0.12;
    } else if (n < HEAP && n % 7 === 0) q.fx.blood(q.gut.x, q.gut.y, n % 2 ? 1 : -1, 4, 0.3, 1.5);
  },
  draw(c, { own, foe, n, t }) {
    if (n >= OUT && n < HEAP) flayed(c, foe, t);
    if (n < TUGS[0] || n >= OUT) return;
    // whatever it is that he has hold of
    const mouth = foe.j.head,
      { h1 } = own.j;
    guts(
      c,
      Array.from({ length: 7 }, (_, i) => {
        const p = between(mouth, h1, i / 6);
        return { x: p.x, y: p.y + Math.sin(i * 1.4 + t * 0.7) * 5 };
      }),
      18,
    );
  },
};

/** How big their head has got. */
const swollen = (n: number) => 1 + (PUNCHES.filter((at) => at <= n).length / PUNCHES.length) * 1.15;
/** The way a balloon goes when nobody is holding the end. */
const zoomies = (n: number, from: { x: number; y: number }, floor: { x: number; y: number }, dir: number) => {
  const k = Math.min(1, (n - PLUG) / (LANDS - PLUG)),
    a = k * Math.PI * 7,
    r = Math.sin(k * Math.PI) * 190,
    p = between(from, floor, k * k);
  return {
    x: p.x + dir * Math.sin(a) * r * 1.35,
    y: Math.min(floor.y, p.y - Math.abs(Math.sin(a * 0.63)) * r),
  };
};

const speedBag = (P: Poses): Cut => ({
  dye: [0.62, 0.95, 0.78],
  wash: 0.5,
  kal: 0.2,
  act: {
    poses: [
      [14, guard, 0.3],
      ...flurry(PUNCHES.slice(0, 7), jabs, 3, 3),
      ...PUNCHES.slice(7).map((at, i): [number, Pose, number] => [at + 1, jabs[i % 2].hit, 0.8]),
      [PLUG - 16, guard, 0.25],
      [PLUG - 1, pinch, 0.16],
      [PLUG + 8, [-14, -20, 60, 130, 40, 110, ...STANCE, 0, 0], 0.7],
      [LANDS + 8, watch, 0.14],
      [336, P.win, 0.1],
    ],
    foe: [
      [18, LIMP, 0.3],
      ...PUNCHES.map((at, i): [number, Pose, number] => [at + 4, i % 2 ? bobL : bobR, 0.75]),
      [PLUG, woozy, 0.12],
      [LANDS, turned, 0.14],
      [340, FLOORED, 0.3],
    ],
    shots: [
      { at: 0, zoom: 1.35, orbit: -0.3, on: 0.5, h: 240, to: { zoom: 1.55, orbit: -0.1 } },
      { at: 30, zoom: 1.9, orbit: 0.4, on: 0.7, h: 290, cut: true, to: { zoom: 2.1, orbit: 0.2 } },
      { at: 66, zoom: 1.75, orbit: -0.4, on: 0.8, h: 300, cut: true, to: { zoom: 1.9, orbit: -0.15 } },
      { at: 92, zoom: 1.45, orbit: 0.35, on: 0.7, h: 280, rise: -220, cut: true, to: { orbit: 0.1 } },
      {
        at: 114,
        zoom: 1.75,
        orbit: 0.3,
        on: 1,
        look: 'head',
        h: 20,
        cut: true,
        ease: 0.3,
        to: { zoom: 2, orbit: 0.05 },
      },
      { at: PLUG - 2, zoom: 0.96, orbit: 0, on: 0.6, h: 270, cut: true, ease: 0.35, to: { orbit: 0.2 } },
      { at: LANDS - 8, zoom: 1.45, orbit: 0.3, on: 0.4, h: 120, rise: -60, cut: true, to: { zoom: 1.6 } },
      { at: 262, zoom: 1.45, orbit: 0.3, on: 0, h: 220, rise: -120, cut: true, to: { orbit: 0, zoom: 1.65 } },
    ],
    cues: [
      [12, (q) => q.snd.bell(1)],
      ...times(PUNCHES, (q, i) => {
        const { head } = q.foe.j;
        // it sounds fuller as it fills up
        q.blow(
          'blunt',
          0.16 + i * 0.012,
          [
            ['smack', 0.8],
            ['pop', 0.25 + i * 0.03],
            ...(i % 3 === 0 ? [['teeth', 0.4, 0.05] as Layer] : []),
            ...(i > 8 ? [['stretch', 0.1 + i * 0.02] as Layer] : []),
          ],
          head,
        );
        if (i === 1) q.cry('foe', 'grunt');
        if (i === 5) q.cry('foe', 'yell');
        if (i === 12) q.cry('foe', 'choke');
        q.fx.gore.spill(head.x, head.y, i % 2 ? 1 : -1, i % 3 === 0 ? 1 : 0, 1.1, ['tooth']);
        if (i % 2) q.fx.blood(head.x, head.y, i % 4 < 2 ? 1 : -1, 4, 0.7, 1.4);
      }),
      [115, (q) => q.snd.bell(3)],
      build(116, PLUG),
      ...times([120, 128, 135], (q, i) => {
        q.snd.play([['stretch', 0.6 + i * 0.2]]);
        if (!i) q.cry('foe', 'whimper');
        q.shake(2 + i * 2);
      }),
      [
        PLUG,
        (q) => {
          const at = neck(q.foe);
          q.foe.warp.head = 0;
          q.cry('foe', null);
          q.blow(
            'flesh',
            0.92,
            [
              ['pop', 1],
              ['lash', 0.6],
              ['rip', 0.7, 0.01],
              ['sub', 1],
              ['gush', 0.8, 0.05],
            ],
            at,
          );
          erupt(q, at, 0.45);
          q.fx.fountain(at.x, at.y, 34);
        },
      ],
      // there it goes
      ...times([PLUG + 2, PLUG + 28, PLUG + 54], (q, i) => q.snd.play([['balloon', 0.95 - i * 0.15]])),
      ...times([PLUG + 16, PLUG + 40, PLUG + 64], (q) => q.snd.play([['whoosh', 0.35]])),
      [
        LANDS,
        (q) => {
          const x = q.own.j.hip.x + q.dir * 250;
          q.blow(
            'flesh',
            0.35,
            [
              ['squish', 1],
              ['cloth', 0.8],
              ['wet', 0.6, 0.05],
            ],
            { x, y: -12 },
          );
          q.fx.splash(x, 14, 1);
        },
      ],
      [LANDS + 14, (q) => (q.snd.play([['fall', 0.9]]), thump(q, q.gut.x, 0.4))],
      [264, (q) => q.snd.cheer()],
    ],
  },
  each(q, n) {
    const { warp } = q.foe;
    if (n < PLUG) {
      const last = PUNCHES.filter((at) => at <= n).at(-1) ?? -99;
      warp.head =
        swollen(n) +
        0.16 * Math.exp(-(n - last) / 4) +
        (n > 114 ? Math.sin(n * 0.7) * 0.04 * ramp(n, 114, PLUG) : 0);
    } else if (n < LANDS && n % 2) {
      const at = zoomies(n, neck(q.foe), { x: q.own.j.hip.x + q.dir * 250, y: -12 }, q.dir);
      q.fx.blood(at.x, at.y, n % 4 < 2 ? 1 : -1, 7, 0.6, 2.2);
    }
  },
  draw(c, { own, foe, n, dir }) {
    if (n < PLUG) return;
    stump(c, foe);
    const at = zoomies(n, neck(foe), { x: own.j.hip.x + dir * 250, y: -12 }, dir),
      left = ramp(n, PLUG, LANDS);
    c.save();
    c.translate(at.x, at.y);
    // flat and wrinkled, once it is empty
    if (n >= LANDS) c.scale(1.25, 0.34);
    severed(c, foe, { x: 0, y: 0 }, n >= LANDS ? 0.2 * dir : (n - PLUG) * 0.31 * dir, 2.15 - left * 1.15);
    c.restore();
  },
});

export const cuts: Cuts = (_, P) => ({
  first: {
    dye: [0.6, 0.95, 0.7],
    wash: 0.45,
    kal: 0.4,
    act: {
      poses: [],
      shots: [
        { at: 0, zoom: 1.3, orbit: -0.35, on: 0.5, h: 220, to: { zoom: 1.5, orbit: -0.1 } },
        { at: 30, zoom: 1.8, orbit: 0.4, on: 0.8, h: 180, cut: true, to: { zoom: 2, orbit: 0.25 } },
        { at: 60, zoom: 1.8, orbit: -0.35, on: 0.9, h: 290, cut: true, to: { zoom: 2, orbit: -0.2 } },
        // the last thing they see
        {
          at: 88,
          zoom: 1.25,
          orbit: 0.4,
          on: 0.3,
          h: 300,
          rise: -270,
          cut: true,
          to: { zoom: 1.4, orbit: 0.15 },
        },
        { at: 112, zoom: 2.5, orbit: 0.25, on: 1, look: 'head', cut: true, ease: 0.3, to: { zoom: 2.8 } },
        { at: 126, zoom: 1.1, orbit: 0, on: 0.7, h: 230, cut: true, ease: 0.35 },
        {
          at: 216,
          zoom: 1.5,
          orbit: 0.35,
          on: 0,
          h: 230,
          rise: -140,
          cut: true,
          to: { orbit: 0, zoom: 1.7 },
        },
      ],
      cues: [
        [20, (q) => q.snd.bell(1)],
        // the liver, the ribs, the jaw
        ...times([36, 50, 66], (q, i) => {
          q.blow(
            i ? 'bone' : 'blunt',
            0.45 + i * 0.08,
            (
              [
                [
                  ['smack', 0.8],
                  ['thud', 1],
                  ['squish', 0.6, 0.01],
                ],
                [
                  ['smack', 0.7],
                  ['thud', 0.8],
                  ['crunch', 0.9, 0.01],
                ],
                [
                  ['smack', 1],
                  ['skull', 1],
                  ['teeth', 0.8, 0.06],
                ],
              ] as Layer[][]
            )[i],
            i < 2 ? q.gut : q.foe.j.head,
          );
          q.cry('foe', i ? 'yell' : 'grunt');
          if (i) q.hang();
        }),
        // their jaw won't shut any more
        ...times([72, 80, 88, 96, 104, 112, 120], (q, i) => {
          const { head } = q.foe.j;
          q.blow('bone', 0.15 + i * 0.01, [[i % 2 ? 'drip' : 'grind', 0.6 - i * 0.05]], head);
        }),
        [90, (q) => q.cry('foe', 'plea')],
        build(94, 130),
        [
          130,
          (q) => {
            // from the crown down, in one go
            q.blow('bone', 1, [
              ['thud', 1],
              ['snap', 1],
              ['spine', 0.9],
              ['rip', 1, 0.02],
              ['sub', 1],
              ['splat', 1, 0.1],
            ]);
          },
        ],
        [156, (q) => q.snd.play([['slurp', 1]])],
        [226, (q) => q.snd.bell(3)],
      ],
    },
  },
  second: insideOut,
  secret: speedBag(P),
});
