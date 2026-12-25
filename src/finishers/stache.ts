// INSIDE OUT: he reaches in, takes hold of something, and pulls until all of it is on the outside.
// SPEED BAG: a head swells up if it is hit enough. There is only one way to let the air out,
// and it takes the head round the houses.
import type { Encore, Fatality } from '../moves.ts';
import { wrestle, type Atk, type Pose } from '../poses.ts';
import type { Place } from '../shown.ts';
import type { C2 } from '../rig.ts';
import type { Layer } from '../audio.ts';
import {
  between,
  build,
  FLOORED,
  flurry,
  LIMP,
  palm,
  STANCE,
  type Cut,
  type Prop,
  snaps,
} from '../ultimates/show.ts';
import type { Cuts } from './index.ts';
import { erupt, give, guts, neck, organ, sinew, ramp, severed, stump, thump, times } from './kit.ts';

const FIST = 28,
  TUGS = [44, 54, 63, 71, 78],
  OUT = 88,
  POKE = 200,
  HEAP = 206,
  /** One eye went a long way up. */
  CATCH = 254;
const PUNCHES = [22, 32, 41, 49, 56, 62, 68, 73, 78, 82, 86, 90, 94, 98, 101, 104, 107, 110],
  PLUG = 142,
  /** Where it goes on the way: at the lens, round what it came off, and round him. */
  LENS = 156,
  LOST = 182,
  BUZZ = 210,
  LANDS = 246,
  /** He picks it up again, and blows. */
  PICKS = 264,
  PUFFS = [276, 288, 300],
  BANG = 316;
/** Of the first one: the ribs make a good comb. */
const COMBS = [222, 238, 254, 270];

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
      { at: BUZZ, x: 6, rot: -4 },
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
    end: 340,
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
  grope: Pose = [-4, 0, 128, 196, 70, 150, 10, -6, -12, -22, 0, 0],
  grope2: Pose = [6, 0, 84, 160, 124, 192, 10, -6, -12, -22, 0, 0],
  woozy: Pose = [0, 8, 12, 24, 4, 14, 8, -10, -12, -26, 0, 0];

/** Someone the wrong way round: bones and meat, with all of the works on show. */
function flayed(c: C2, v: Prop['foe'], t: number) {
  const { hip, chest, head, e1, h1, e2, h2, k1, f1, k2, f2 } = v.j,
    shoulder = between(hip, chest, 0.92),
    /** z is how far to the viewer's side of the body it is. */
    limb = (a: typeof hip, b: typeof hip, d: typeof hip, w: number, z: number) => {
      sinew(
        c,
        [a, b, d].map((p) => ({ ...p, z })),
        w,
      );
      for (const [m, n] of [
        [a, b],
        [b, d],
      ])
        organ(c, 'bone', { ...between(m, n, 0.5), z: z + w * 0.36 }, 0.72, Math.atan2(n.y - m.y, n.x - m.x));
    },
    up = Math.atan2(chest.y - hip.y, chest.x - hip.x) + Math.PI / 2,
    along = (k: number, side = 0) => {
      const p = between(hip, chest, k);
      return { x: p.x + Math.cos(up) * side, y: p.y + Math.sin(up) * side };
    },
    beat = 1 + 0.18 * Math.max(0, Math.sin(t * 0.3)) ** 4,
    wob = Math.sin(t * 0.17);
  limb(shoulder, e2, h2, 17, -24);
  limb(hip, k2, f2, 24, -13);
  limb(hip, k1, f1, 24, 13);
  sinew(
    c,
    [hip, chest].map((p) => ({ ...p, z: 0 })),
    56,
  );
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
  limb(shoulder, e1, h1, 17, 34);
  // a skull with the brain for a hat
  const tilt = Math.atan2(head.y - chest.y, head.x - chest.x) + Math.PI / 2;
  c.save();
  c.translate(head.x, head.y);
  c.rotate(tilt);
  c.scale(1.35 * v.face, 1.35);
  organ(c, 'skull', { x: 0, y: 0, z: 0 });
  c.restore();
  const face = (x: number, y: number, z: number) => ({
    z,
    x: head.x + (Math.cos(tilt) * x * v.face - Math.sin(tilt) * y) * 1.35,
    y: head.y + (Math.sin(tilt) * x * v.face + Math.cos(tilt) * y) * 1.35,
  });
  organ(c, 'brain', face(0, -28, 0), 1.05, tilt);
  organ(c, 'eye', face(1, -5, 23), 0.75, tilt);
  organ(c, 'eye', face(17, -5, 15), 0.75, tilt);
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
      [CATCH, [-12, -30, 46, 96, -20, 40, -20, -30, 28, -2, 0, 0], 0.16],
      [CATCH + 8, [2, 6, 40, 84, -20, 40, -20, -30, 28, -2, 0, 0], 0.5],
      [330, [4, 10, 62, 116, -20, 40, -20, -30, 28, -2, 0, 0], 0.12],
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
    faces: [
      [40, 'rage'],
      [OUT, 'strain'],
      [OUT + 30, 'rage'],
      [HEAP, 'cool'],
      [CATCH, 'cool'],
      [330, 'smug'],
    ],
    foeFaces: [
      [FIST, 'terror'],
      [TUGS[1], null],
      [OUT, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.3, orbit: -0.3, on: 0.5, h: 230, to: { zoom: 1.4, orbit: -0.15 } },
      { at: 10, zoom: 3.8, orbit: 0.4, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4.4 } },
      {
        at: FIST - 2,
        zoom: 2.2,
        orbit: 0.35,
        on: 0.9,
        look: 'head',
        cut: true,
        ease: 0.35,
        to: { zoom: 2.5, orbit: 0.2 },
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
        at: 68,
        zoom: 3,
        orbit: 0.4,
        on: 1,
        look: 'head',
        cut: true,
        ease: 0.4,
        to: { zoom: 3.6, roll: 0.12 },
      },
      { at: OUT - 3, zoom: 1.2, orbit: 0, on: 0.7, h: 210, cut: true, ease: 0.35, to: { zoom: 1.35 } },
      // from the feet up
      { at: 112, zoom: 2.3, orbit: 0.3, on: 1, h: 70, cut: true, to: { h: 290, orbit: 0.05, zoom: 2.1 } },
      {
        at: 146,
        zoom: 3.1,
        orbit: 0.45,
        on: 1,
        look: 'head',
        h: 0,
        cut: true,
        ease: 0.4,
        to: { zoom: 3.5, orbit: 0.2 },
      },
      { at: 168, zoom: 1.5, orbit: -0.25, on: 0.5, h: 220, cut: true, to: { zoom: 1.65 } },
      {
        at: POKE - 3,
        zoom: 1.6,
        orbit: 0.25,
        on: 0.8,
        h: 180,
        cut: true,
        ease: 0.3,
        to: { zoom: 1.4, h: 150 },
      },
      {
        at: CATCH - 14,
        zoom: 1.7,
        orbit: 0.35,
        on: 0.1,
        h: 260,
        rise: -120,
        cut: true,
        to: { orbit: 0.2, zoom: 1.9 },
      },
      {
        at: CATCH + 14,
        zoom: 3.4,
        orbit: 0.35,
        on: 0,
        look: 'head',
        h: -14,
        ahead: 22,
        cut: true,
        ease: 0.4,
        to: { orbit: 0.1, zoom: 3.8 },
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
      [CATCH, (q) => q.snd.play([['squish', 0.8]])],
      [CATCH + 30, (q) => q.snd.bell(3)],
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
    if (n > HEAP + 10) {
      const hand = palm(own),
        k = Math.min(1, (n - HEAP - 10) / (CATCH - HEAP - 10));
      // it looks around, and then at us
      organ(
        c,
        'eye',
        { x: hand.x, y: hand.y - 16 - (1 - k * k) * 620, z: hand.z + 4 },
        1.25,
        k < 1 ? n * 0.4 : Math.sin(n * 0.12) * 0.7,
      );
    }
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
function zoomies(n: number, own: Prop['own'], foe: Prop['foe'], dir: number): Required<Place> {
  const root = neck(foe),
    { head, hip } = own.j,
    round = (at: { x: number; y: number }, a: number, r: number, lift: number) => ({
      x: at.x + dir * Math.cos(a) * r,
      y: at.y + lift + Math.sin(a * 1.7) * 26,
      z: Math.sin(a) * r,
    }),
    // where it is in each part, by how far through that part it is
    parts: [number, (k: number) => Required<Place>][] = [
      [PLUG, (k) => ({ x: root.x + dir * Math.sin(k * 9) * 70 * k, y: root.y - 20 - k * 330, z: k * 60 })],
      [
        LENS,
        (k) => ({
          x: root.x + dir * (170 - k * 330 + Math.sin(k * 14) * 70),
          y: root.y - 90 + Math.cos(k * 11) * 95,
          z: 60 + Math.sin(k * Math.PI) * 330,
        }),
      ],
      [LOST, (k) => round(root, k * 13, 128, -46)],
      [BUZZ, (k) => round(head, 1 + k * 13, 104, 6)],
      [
        LANDS - 12,
        (k) => {
          const from = round(head, 14, 104, 6);
          return {
            x: from.x + (hip.x + dir * 250 - from.x) * k,
            y: from.y + (-12 - from.y) * k * k,
            z: from.z * (1 - k),
          };
        },
      ],
      [LANDS, () => ({ x: hip.x + dir * 250, y: -12, z: 0 })],
    ],
    i = Math.max(0, parts.filter(([at]) => at <= n).length - 1),
    [at, go] = parts[i],
    p = go(i < parts.length - 1 ? Math.min(1, (n - at) / (parts[i + 1][0] - at)) : 1);
  return p;
}

/** A head at his lips, by how big it is. */
const held = (j: Prop['own']['j'], dir: number, size: number) => ({
  x: j.head.x + dir * (18 + size * 21),
  y: j.head.y + 8,
});

const speedBag: Cut = {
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
      [BUZZ, watch, 0.14],
      // round and round his head
      [BUZZ + 12, [-20, -26, 40, 120, 70, 160, ...STANCE, 0, 0], 0.5],
      [BUZZ + 24, [16, 10, 60, 150, 50, 140, ...STANCE, 0, 0], 0.4],
      [LANDS + 4, [6, 22, 30, 70, 30, 80, ...STANCE, 0, 0], 0.25],
      [PICKS, [62, 16, 40, 26, 34, 20, -30, -62, 34, -40, 0, 0], 0.22],
      ...PUFFS.flatMap((at): [number, Pose, number][] => [
        [at, [-14, -14, 54, 138, 50, 134, ...STANCE, 0, 0], 0.3],
        [at + 6, [10, 4, 54, 138, 50, 134, ...STANCE, 0, 0], 0.5],
      ]),
      [BANG, [4, 0, 54, 136, 50, 132, ...STANCE, 0, 0], 0.2],
      [336, [-10, -12, 20, 60, 30, 70, ...STANCE, 0, 0], 0.5],
    ],
    foe: [
      [18, LIMP, 0.3],
      ...PUNCHES.map((at, i): [number, Pose, number] => [at + 4, i % 2 ? bobL : bobR, 0.75]),
      [PLUG, woozy, 0.12],
      [LOST - 8, turned, 0.14],
      // it was here a moment ago
      ...Array.from({ length: 5 }, (_, i): [number, Pose, number] => [
        LOST + i * 7,
        i % 2 ? grope : grope2,
        0.35,
      ]),
      [LANDS, turned, 0.14],
      [360, FLOORED, 0.3],
    ],
    faces: [
      [PUNCHES[17], 'rage'],
      [PLUG, 'smug'],
      [BUZZ, 'cool'],
      [BUZZ + 24, 'strain'],
      [LANDS + 6, 'cool'],
      [PICKS, 'smug'],
      ...PUFFS.flatMap((at): [number, 'strain' | 'cool'][] => [
        [at + 2, 'cool'],
        [at + 9, 'strain'],
      ]),
      [BANG, 'strain'],
      [360, 'terror'],
    ],
    foeFaces: [
      [PUNCHES[0], 'terror'],
      [PLUG - 22, null],
      [LANDS, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.35, orbit: -0.3, on: 0.5, h: 240, to: { zoom: 1.45, orbit: -0.2 } },
      { at: 9, zoom: 3.6, orbit: 0.4, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4.2 } },
      { at: 24, zoom: 1.9, orbit: 0.4, on: 0.7, h: 290, cut: true, to: { zoom: 2.1, orbit: 0.2 } },
      { at: 60, zoom: 2.1, orbit: -0.4, on: 0.9, h: 300, cut: true, to: { zoom: 2.3, orbit: -0.15 } },
      { at: 88, zoom: 1.45, orbit: 0.35, on: 0.7, h: 280, rise: -220, cut: true, to: { orbit: 0.1 } },
      {
        at: 114,
        zoom: 1.9,
        orbit: 0.3,
        on: 1,
        look: 'head',
        h: 10,
        cut: true,
        ease: 0.3,
        to: { zoom: 2.3, orbit: 0.05 },
      },
      { at: PLUG - 2, zoom: 1.35, orbit: 0, on: 0.8, h: 330, cut: true, ease: 0.35, to: { h: 420 } },
      // straight at us
      { at: LENS, zoom: 1.7, orbit: 0.15, on: 0.7, h: 350, rise: -60, cut: true, to: { orbit: -0.05 } },
      { at: LOST, zoom: 2.1, orbit: -0.3, on: 1, h: 290, cut: true, to: { zoom: 2.4, orbit: -0.1 } },
      {
        at: BUZZ,
        zoom: 2.5,
        orbit: 0.3,
        on: 0,
        look: 'head',
        h: -6,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.9 },
      },
      { at: LANDS - 10, zoom: 1.6, orbit: 0.3, on: 0.9, h: 90, rise: -40, cut: true, to: { zoom: 1.8 } },
      {
        at: PICKS - 4,
        zoom: 1.6,
        orbit: 0.4,
        on: 0.1,
        h: 230,
        rise: -90,
        cut: true,
        to: { orbit: 0.25, zoom: 1.9 },
      },
      {
        at: PUFFS[1] + 2,
        zoom: 2.3,
        orbit: 0.2,
        on: 0,
        look: 'head',
        h: -10,
        ahead: 40,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.6 },
      },
      { at: BANG + 5, zoom: 1.7, orbit: 0.1, on: 0, h: 260, cut: true, to: { zoom: 1.9 } },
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
      snaps(PUNCHES[11], 'skull'),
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
      ...times([PLUG + 2, LENS + 14, LOST + 10, BUZZ + 8], (q, i) =>
        q.snd.play([['balloon', 0.95 - i * 0.15]]),
      ),
      ...times([LENS + 12, LOST + 8, LOST + 20, BUZZ + 6, BUZZ + 18], (q) => q.snd.play([['whoosh', 0.4]])),
      // right past the glass
      [LENS + 13, (q) => q.fx.splatLens(5, 1)],
      ...times([LOST + 5, LOST + 12, LOST + 19], (q, i) => {
        const at = neck(q.foe);
        q.snd.play([[i % 2 ? 'wet' : 'squish', 0.6]]);
        q.fx.blood(at.x, at.y, i % 2 ? 1 : -1, 12, 0.5, 2);
        q.fx.gore.spill(at.x, at.y, i % 2 ? 1 : -1, 2, 0.6, ['strip', 'meat']);
      }),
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
      [PICKS, (q) => q.snd.play([['squish', 0.6]])],
      ...times(PUFFS, (q, i) =>
        q.snd.play([
          ['whoosh', 0.4 + i * 0.1],
          ['stretch', 0.4 + i * 0.25, 0.04],
        ]),
      ),
      [
        BANG,
        (q) => {
          const { x, y } = held(q.own.j, q.dir, 2);
          q.blow(
            'flesh',
            0.6,
            [
              ['pop', 1],
              ['skull', 0.6],
              ['splat', 0.9, 0.03],
            ],
            { x, y },
          );
          for (const s of [1, -1]) {
            q.fx.blood(x, y, s, 40, 1, 1.6);
            q.fx.gore.spill(x, y, s, 5, 1.1, ['brain', 'eye', 'tooth', 'tooth', 'strip']);
          }
        },
      ],
      [BANG + 14, (q) => q.snd.cheer()],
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
      const at = zoomies(n, q.own, q.foe, q.dir);
      q.fx.blood(at.x, at.y, n % 4 < 2 ? 1 : -1, 7, 0.6, 2.2);
    }
  },
  draw(c, { own, foe, n, dir }) {
    if (n < PLUG || n >= BANG) return;
    stump(c, foe);
    const at = zoomies(n, own, foe, dir),
      left = ramp(n, PLUG, LANDS),
      up = ramp(n, PICKS - 12, PICKS + 6),
      air = PUFFS.reduce((k, p) => k + ramp(n, p, p + 9) / PUFFS.length, 0),
      size = 1 + air + (n > PUFFS[2] + 8 ? Math.sin(n * 0.9) * 0.04 : 0),
      flat = n >= LANDS ? 1 - Math.max(air * 2, up * 0.4) : 0,
      lips = held(own.j, dir, size);
    c.save();
    c.translate(at.x + (lips.x - at.x) * up, at.y + (lips.y - at.y) * up);
    // flat and wrinkled, once it is empty
    if (flat > 0) c.scale(1 + flat * 0.25, 1 - flat * 0.66);
    severed(
      c,
      foe,
      { x: 0, y: 0, z: at.z * (1 - up) + 24 * up },
      n >= LANDS ? 0.2 * dir * (1 - up) : (n - PLUG) * 0.31 * dir,
      n >= LANDS ? size : 2.15 - left * 1.15,
    );
    c.restore();
  },
};

export const cuts: Cuts = () => ({
  first: {
    dye: [0.6, 0.95, 0.7],
    wash: 0.45,
    kal: 0.4,
    draw(c, { own, n, dir }) {
      if (n < 204) return;
      const hand = palm(own);
      organ(c, 'ribs', { x: hand.x + dir * 4, y: hand.y - 14, z: hand.z + 8 }, 0.5, 0.2 * dir);
    },
    act: {
      poses: [],
      faces: [
        [130, 'rage'],
        [180, 'cool'],
        [330, 'smug'],
      ],
      foeFaces: [
        [32, 'terror'],
        [72, null],
        [130, 'terror'],
      ],
      shots: [
        { at: 0, zoom: 1.25, orbit: -0.35, on: 0.5, h: 220, to: { zoom: 1.35, orbit: -0.2 } },
        { at: 9, zoom: 3.8, orbit: 0.4, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4.5 } },
        { at: 30, zoom: 1.8, orbit: 0.4, on: 0.8, h: 190, cut: true, to: { zoom: 2, orbit: 0.25 } },
        { at: 60, zoom: 1.8, orbit: -0.35, on: 0.9, h: 290, cut: true, to: { zoom: 2, orbit: -0.2 } },
        // the last thing they see
        {
          at: 86,
          zoom: 1.25,
          orbit: 0.4,
          on: 0.3,
          h: 300,
          rise: -270,
          cut: true,
          to: { zoom: 1.4, orbit: 0.15 },
        },
        {
          at: 108,
          zoom: 3.7,
          orbit: 0.3,
          on: 1,
          look: 'head',
          h: -8,
          cut: true,
          ease: 0.5,
          to: { zoom: 4.6 },
        },
        { at: 125, zoom: 1.2, orbit: 0, on: 0.8, h: 220, cut: true, ease: 0.35, to: { zoom: 1.35 } },
        {
          at: 164,
          zoom: 1.5,
          orbit: -0.5,
          on: 0.7,
          h: 100,
          rise: 110,
          cut: true,
          to: { orbit: 0.1, zoom: 1.7 },
        },
        {
          at: COMBS[0] - 10,
          zoom: 1.7,
          orbit: 0.4,
          on: 0,
          h: 260,
          rise: -100,
          cut: true,
          to: { orbit: 0.25, zoom: 2 },
        },
        {
          at: COMBS[1],
          zoom: 3.5,
          orbit: 0.3,
          on: 0,
          look: 'head',
          h: -10,
          ahead: 8,
          cut: true,
          ease: 0.4,
          to: { orbit: 0.05, zoom: 4 },
        },
      ],
      cues: [
        [20, (q) => q.snd.bell(1)],
        snaps(50, 'ribs'),
        snaps(66, 'jaw'),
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
        [204, (q) => q.snd.play([['crack', 0.6]])],
        ...times(COMBS, (q) => q.snd.play([['grind', 0.3]])),
        [282, (q) => q.snd.bell(3)],
      ],
    },
  },
  second: insideOut,
  secret: speedBag,
});
