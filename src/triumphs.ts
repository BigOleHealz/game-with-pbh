// What each fighter does with a match they have won, before the results come up: two or three seconds, and then they
// stay as they are beside the text. A finisher that leaves its props on stage has said all there is to say, and none
// of this happens. Ahead is wherever they faced as it ended, unless a wall is in the way.
import type { CharId } from './moves.ts';
import { clamp, flung, ramp, range, type Turn } from './onstage.ts';
import { piglet } from './piglet.ts';
import type { Pose } from './poses.ts';
import { aimed, dozing, palm } from './ultimates/show.ts';

const EASE = [-10, -14, 14, 0],
  WIDE = [-24, -28, 30, -4];
type Cues = NonNullable<Turn['cues']>;
type Beat = Turn['beats'][0];

/** Dusty: job done. He has cattle to see to. */
const hatOff: Pose = [12, 30, -30, 60, 66, 150, ...EASE, 0, 0],
  back: Pose = [-8, -20, -30, 56, 74, 152, ...EASE, 0, 0],
  belt: Pose = [-10, -10, -34, 52, -28, 56, -14, -10, 18, 4, 0, 0];
const dusty: Turn = {
  ends: 158,
  // he backs away, and is seen from behind that
  off: 420,
  beats: [
    [44, hatOff, 0.13, { face: 'cool', touch: [1, 25, -5, 2], hands: ['open', 'grip'] }],
    [102, null, 0.3, { face: 'smug' }],
    [140, back, 0.16, { face: 'smug', touch: [1, 25, -5, 2], hands: ['open', 'grip'] }],
    [400, belt, 0.12, { face: 'smug', fist: 0.6 }],
  ],
  legs: [
    { until: 48, x: 0 },
    { until: 100, x: -120, walk: true, back: true },
  ],
  shots: [
    {
      at: 0,
      zoom: 2.5,
      look: 'head',
      h: -30,
      ahead: 30,
      orbit: 0.55,
      rise: -50,
      ease: 1,
      cut: true,
      to: { zoom: 2.8, orbit: 0.4 },
    },
    {
      at: 48,
      zoom: 1.35,
      h: 170,
      ahead: -30,
      orbit: -0.35,
      rise: -110,
      ease: 1,
      cut: true,
      to: { zoom: 1.5, orbit: -0.55 },
    },
    {
      at: 104,
      zoom: 2.3,
      h: 230,
      ahead: -20,
      orbit: -0.62,
      rise: -50,
      ease: 1,
      cut: true,
      to: { zoom: 2.5, orbit: -0.45 },
    },
  ],
  // they are waiting for him
  set: (n, { on }) =>
    range(5).map((i) => {
      const step = n * 0.42 + i * 2.3,
        x = 900 - (n - 40) * 13 + i * 230,
        stops = Math.max(x, -420 + i * 175),
        runs = stops === x;
      return on({
        id: runs && Math.sin(step) > 0 ? 'steerA' : 'steerB',
        x: stops,
        y: runs ? -Math.abs(Math.sin(step)) * 24 : -2 * Math.abs(Math.sin(n * 0.05 + i)),
        z: -210 - (i % 2) * 90,
        ry: Math.PI,
        rz: runs ? Math.sin(step) * 0.08 : 0,
      });
    }),
  cues: [
    [46, (q) => q.snd.play([['herd', 0.6]])],
    ...[56, 76, 96].map((at): Cues[0] => [at, (q) => q.snd.play([['jingle', 0.5]])]),
  ],
};

/** Ace: watches it, flips the bat, and lets them love him. */
const TOSS = 40,
  admire: Pose = [-14, -34, -20, 4, 100, 196, -16, -14, 18, 0, 0, 14],
  flip: Pose = [-8, -16, 130, 150, -30, 40, -18, -20, 20, 0, 0, 150],
  wind: Pose = [26, 8, 30, 132, 44, 122, -26, -56, 40, -34, 0, 0],
  pump: Pose = [-14, -26, 162, 178, 26, 118, -16, -20, 18, 0, 0, 0],
  love: Pose = [-12, -24, 138, 164, -128, -158, -18, -18, 22, 0, 0, 0],
  call: Pose = [-8, -14, 112, 112, -28, 56, -18, -16, 20, 2, 0, 0];
const ace: Turn = {
  ends: 150,
  beats: [
    [TOSS - 8, admire, 0.2, { face: 'smug', hands: ['grip', 'open'] }],
    [TOSS + 10, flip, 0.5, { face: 'smug', hands: ['open', 'open'] }],
    [64, wind, 0.35, { face: 'set' }],
    [76, pump, 0.55, { face: 'rage' }],
    [86, wind, 0.4, { face: 'strain' }],
    [102, pump, 0.55, { face: 'rage' }],
    [146, love, 0.2, { face: 'smug', hands: 'open' }],
    [400, call, 0.16, { face: 'smug', hands: ['point', 'fist'] }],
  ],
  shots: [
    {
      at: 0,
      zoom: 1.9,
      h: 225,
      ahead: 30,
      orbit: 0.5,
      rise: -70,
      ease: 1,
      cut: true,
      to: { zoom: 2.05, orbit: 0.36 },
    },
    {
      at: 54,
      zoom: 1.7,
      h: 215,
      ahead: 10,
      orbit: 0.65,
      rise: -150,
      ease: 1,
      cut: true,
      to: { zoom: 1.85, orbit: 0.4 },
    },
    {
      at: 104,
      zoom: 1.35,
      h: 210,
      ahead: 0,
      orbit: -0.25,
      rise: -60,
      ease: 1,
      cut: true,
      to: { zoom: 1.5, orbit: 0.25 },
    },
  ],
  set: (n, { v, on }) => {
    const t = n - TOSS;
    if (t < 0) return [{ id: 'bat', ...palm(v), rz: aimed(v) }];
    const up = flung({ x: 50, y: -300 }, 2.4, -14, t, 0.62),
      down = up.y > -9,
      caps = range(14).map((i) => {
        // whatever the crowd had on
        const from = 100 + i * 3,
          c = flung(
            { x: ((i * 173) % 900) - 450, y: 60 },
            ((i % 3) - 1) * 1.4,
            -20 - ((i * 5) % 8),
            Math.max(0, n - from),
            0.55,
          );
        return on({
          id: 'cap',
          x: c.x,
          y: n < from ? 900 : c.y,
          z: -200 - ((i * 61) % 160),
          rz: n * 0.13 + i,
          rx: n * 0.07 * (i % 2 ? 1 : -1),
          s: 1.1,
        });
      });
    return [
      on({ id: 'bat', x: Math.min(up.x, 190), y: down ? -9 : up.y, z: 46, rz: down ? 0.02 : t * 0.36 }),
      ...(n > 98 && n < 200 ? caps : []),
    ];
  },
  cues: [
    [TOSS, (q) => q.snd.play([['swish', 0.9]])],
    [55, (q) => q.snd.cheer()],
    [
      TOSS + 57,
      (q) => {
        q.snd.play([
          ['wood', 0.9],
          ['wood', 0.4, 0.16],
        ]);
      },
    ],
    [104, (q) => q.snd.crowd()],
  ],
};

/** Stache: one more rep. */
const DROP = 112,
  bend: Pose = [64, -30, -6, 6, -10, 2, 44, -52, 30, -62, 0, 0],
  clean: Pose = [-8, -8, 34, 168, 30, 164, ...WIDE, 0, 0],
  dip: Pose = [-4, -6, 34, 168, 30, 164, 20, -60, 48, -46, 0, 0],
  press: Pose = [-6, -16, 172, 184, 168, 180, ...WIDE, 0, 0],
  letGo: Pose = [-10, -20, 120, 150, -110, -140, ...WIDE, 0, 0],
  flex = (k: number): Pose => [
    -10 - k * 6,
    -14,
    -100 - k * 8,
    -196 - k * 14,
    106 + k * 8,
    200 + k * 14,
    -22,
    -18,
    26,
    2,
    0,
    0,
  ];
const stache: Turn = {
  ends: 164,
  beats: [
    [26, bend, 0.2, { face: 'set', hands: 'grip' }],
    [44, clean, 0.34, { face: 'strain', hands: 'grip' }],
    [56, dip, 0.26, { face: 'strain', hands: 'grip' }],
    [DROP, press, 0.3, { face: 'rage', hands: 'grip' }],
    [DROP + 14, letGo, 0.45, { face: 'smug', hands: 'splay' }],
    [144, flex(0), 0.3, { face: 'rage', fist: 1 }],
    [156, flex(1), 0.5, { face: 'strain', fist: 1 }],
    [400, flex(0), 0.12, { face: 'smug', fist: 1 }],
  ],
  shots: [
    {
      at: 0,
      zoom: 1.5,
      h: 165,
      ahead: 20,
      orbit: 1.2,
      rise: -50,
      ease: 1,
      cut: true,
      to: { zoom: 1.65, orbit: 1.05 },
    },
    {
      at: 58,
      zoom: 1.3,
      h: 240,
      ahead: 10,
      orbit: 0.95,
      rise: -200,
      ease: 1,
      cut: true,
      to: { zoom: 1.45, orbit: 0.7 },
    },
    {
      at: DROP + 12,
      zoom: 1.8,
      h: 210,
      ahead: 20,
      orbit: 0.4,
      rise: -90,
      ease: 1,
      cut: true,
      to: { zoom: 2, orbit: 0.55 },
    },
  ],
  set: (n, { v, home, dir }) => {
    const a = palm(v),
      b = palm(v, true),
      held = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    let at = n < 20 ? { x: home + dir * 52, y: -34 } : held;
    // until he has hold of it, it lies there. After that it is the floor's problem
    if (n >= 14 && n < 26) {
      const k = ramp(n, 14, 26);
      at = { x: home + dir * 52 + (held.x - home - dir * 52) * k, y: -34 + (held.y + 34) * k };
    }
    if (n >= DROP) {
      const t = n - DROP,
        fall = 0.9 * t * t,
        far = 18 * t;
      at = { x: home + dir * Math.min(120, 20 + far * 0.4), y: Math.min(-34, -330 + fall) };
      const since = t - 18;
      if (since > 0 && since < 16) at.y -= Math.sin((since / 16) * Math.PI) * 16;
    }
    // heads, as they come
    return [
      { id: 'bone', ...at, z: 0, rx: Math.PI / 2, s: [0.8, 3.4, 0.8] },
      ...[-1, 1].flatMap((side) =>
        [104, 136].map((z, i) => ({
          id: 'skull' as const,
          ...at,
          z: side * z,
          s: 1.5 - i * 0.25,
          ry: dir > 0 ? 0 : Math.PI,
          rz: n >= DROP ? -0.3 : 0,
        })),
      ),
    ];
  },
  cues: [
    [30, (q) => q.snd.strain()],
    [58, (q) => q.snd.strain()],
    [
      DROP + 18,
      (q) => {
        q.snd.play([
          ['thud', 1],
          ['clang', 0.5],
          ['sub', 0.8],
        ]);
        q.snd.antic('bones');
        q.shake(18);
      },
    ],
  ],
};

/** Snooze: finally. */
const TIP = 66,
  yawn: Pose = [-10, -10, 198, 226, 164, 186, -12, -10, 14, 2, 0, 0],
  sway: Pose = [18, 26, 4, 14, 8, 18, -10, -18, 14, -2, 0, 0],
  fall: Pose = [-20, -20, 120, 130, -40, -20, 20, 0, 30, 10, -50, 0],
  tucked: Pose = [-4, 16, 172, 250, 14, 24, 10, -4, 4, -4, -88, 0];
const snooze: Turn = {
  ends: 150,
  // for the bed
  room: 200,
  off: 300,
  beats: [
    [40, yawn, 0.12, { face: 'yawn', fist: 0.7 }],
    [TIP - 12, sway, 0.1, { face: 'asleep', fist: 0.3 }],
    [TIP + 12, fall, 0.2, { face: 'asleep', hands: 'open' }],
    [400, tucked, 0.2, { face: 'asleep', fist: 0.3 }],
  ],
  legs: [
    { until: TIP - 12, x: 0 },
    { until: TIP + 12, x: 0, y: -142, hop: 110, limp: true },
  ],
  shots: [
    {
      at: 0,
      zoom: 2.2,
      h: 235,
      ahead: 20,
      orbit: 0.5,
      rise: -40,
      ease: 1,
      cut: true,
      to: { zoom: 2.4, orbit: 0.35 },
    },
    { at: 42, zoom: 1.15, h: 190, ahead: -40, orbit: 0.3, rise: 20, ease: 1, cut: true, to: { zoom: 1.25 } },
    {
      at: 96,
      zoom: 1.6,
      h: 190,
      ahead: -60,
      orbit: 0.35,
      rise: 110,
      ease: 1,
      cut: true,
      to: { zoom: 1.8, orbit: 0.15 },
    },
  ],
  // it has come to get him
  set: (n, { v, on }) => [
    on({
      id: 'bed',
      x: -1300 * (1 - ramp(n, 36, TIP + 4)),
      y: n > TIP + 14 && n < TIP + 24 ? 5 * Math.sin(((n - TIP - 14) / 10) * Math.PI) : 0,
      z: -12,
      rz: n < TIP ? Math.sin(n * 0.7) * 0.012 : 0,
    }),
    ...(n > TIP + 20 ? dozing(v.j.head, n) : []),
  ],
  cues: [
    ...[38, 46, 54, 62].map((at): Cues[0] => [at, (q) => q.snd.play([['wood', 0.5]])]),
    [
      TIP + 11,
      (q) => {
        q.snd.play([
          ['fall', 0.8],
          ['springs', 0.6],
          ['cloth', 0.8],
        ]);
        q.shake(7);
      },
    ],
    [TIP + 34, (q) => q.snd.snore()],
  ],
};

/** Vesna: it is over when the sword clicks. */
const CLICK = 88,
  raise: Pose = [-8, -8, 150, 190, -30, 60, -18, -20, 20, 0, 0, 230],
  flick: Pose = [20, -6, 44, 26, -44, 20, -30, -48, 40, -10, 0, 18],
  guide: Pose = [4, 10, 14, 66, 46, 96, -18, -30, 26, -6, 0, 200],
  done: Pose = [-4, 4, 4, 40, 46, 96, -12, -12, 14, 2, 0, 200];
const vesna: Turn = {
  ends: 146,
  beats: [
    [20, raise, 0.24, { face: 'cool' }],
    [40, flick, 0.6, { face: 'strain' }],
    [CLICK, guide, 0.12, { face: 'cool' }],
    [400, done, 0.1, { face: 'smug' }],
  ],
  sheathe: [[50, CLICK]],
  shots: [
    {
      at: 0,
      zoom: 1.6,
      h: 190,
      ahead: 20,
      orbit: 0.4,
      rise: -100,
      ease: 1,
      cut: true,
      to: { zoom: 1.75, orbit: 0.3 },
    },
    {
      at: 46,
      zoom: 2.4,
      look: 'head',
      h: -60,
      ahead: 24,
      orbit: 0.5,
      rise: -10,
      ease: 0.5,
      cut: true,
      to: { zoom: 2.75, orbit: 0.38 },
    },
    {
      at: CLICK + 4,
      zoom: 1.5,
      h: 200,
      ahead: 20,
      orbit: 0.65,
      rise: -70,
      ease: 1,
      cut: true,
      to: { zoom: 1.75, orbit: 0.45 },
    },
  ],
  // they hang in the air until then
  set: (n, { on }) =>
    n > CLICK
      ? []
      : range(9).map((i) =>
          on({
            id: 'mum',
            x: ((i * 211) % 620) - 300,
            y: -120 - ((i * 97) % 260) - 20 * Math.sin(n * 0.04 + i),
            z: -150 - ((i * 53) % 90),
            s: 0.8 * ramp(n, 40 + i * 3, 56 + i * 3),
            rz: n * 0.02 + i,
            ry: n * 0.03 + i,
          }),
        ),
  cues: [
    [21, (q) => q.snd.play([['swish', 0.8]])],
    [50, (q) => q.snd.play([['slide', 0.8]])],
    [
      CLICK,
      (q) => {
        q.snd.play([
          ['clink', 1],
          ['slice', 0.7, 0.03],
        ]);
        for (const i of range(9))
          q.fx.petals(q.home + q.dir * (((i * 211) % 620) - 300), -120 - ((i * 97) % 260), 10);
        q.flash(0.2, [1, 0.85, 0.95]);
      },
    ],
  ],
};

/** Gozan: the pit approves. */
const UP = 34,
  hunch: Pose = [44, 12, 30, 50, 24, 46, 40, -58, 30, -70, 0, 0],
  bellow = (k: number): Pose => [
    -24 - k * 6,
    -38 - k * 5,
    -46 - k * 8,
    14 - k * 10,
    -60 - k * 8,
    -k * 10,
    -30,
    -42,
    34,
    -2,
    0,
    0,
  ],
  thump = (near: boolean): Pose => [
    -6,
    -20,
    ...(near ? [44, 146, -34, 64] : [-30, 60, 54, 152]),
    -26,
    -38,
    30,
    -4,
    0,
    0,
  ],
  smirk: Pose = [4, -16, -10, 34, 10, 44, -26, -38, 34, -8, 0, 0];
const gozan: Turn = {
  ends: 156,
  beats: [
    [24, hunch, 0.25, { face: 'strain' }],
    ...range(10).map((i): Beat => [30 + i * 4, bellow(i % 2), 0.5, { face: 'rage', hands: 'splay' }]),
    ...range(6).map((i): Beat => [78 + i * 11, thump(i % 2 > 0), 0.42, { face: 'rage', fist: 1 }]),
    [400, smirk, 0.12, { face: 'smug' }],
  ],
  shots: [
    {
      at: 0,
      zoom: 1.8,
      h: 170,
      ahead: 20,
      orbit: 0.45,
      rise: -110,
      ease: 1,
      cut: true,
      to: { zoom: 2, orbit: 0.35 },
    },
    { at: UP, zoom: 1.05, h: 235, ahead: 0, orbit: 0.1, rise: -190, ease: 0.2, to: { orbit: 0.3 } },
    {
      at: 100,
      zoom: 1.35,
      h: 215,
      ahead: 20,
      orbit: 0.5,
      rise: -110,
      ease: 1,
      cut: true,
      to: { zoom: 1.5, orbit: 0.36 },
    },
  ],
  // fists to begin with, and then what an emperor would do
  set: (n, { on }) =>
    [-330, 330].flatMap((x, i) => {
      const up = ramp(n, UP + i * 7, UP + 18 + i * 7),
        pump = n < 100 ? Math.abs(Math.sin((n + i * 11) * 0.143)) * 34 : 0,
        id = n < 100 ? ('pitFist' as const) : ('pitThumb' as const);
      if (!up) return [];
      const at = { x, y: 330 * (1 - up) - pump, z: -230, ry: i ? Math.PI : 0 };
      return [
        on({ id, ...at }),
        on({ id: id === 'pitFist' ? 'heatFist' : 'heatThumb', ...at }),
        on({ id: 'crack', x, y: -2, z: -230, s: 1.3 * up }),
      ];
    }),
  cues: [
    ...[UP, UP + 7].map((at, i): Cues[0] => [
      at,
      (q) => {
        const x = q.home + q.dir * (i ? 330 : -330);
        q.fx.rubble(x, -20, 16);
        q.snd.play([
          ['crunch', 0.9, 0, 0.7],
          ['sub', 0.8],
        ]);
        q.shake(16);
      },
    ]),
    ...range(5).map((i): Cues[0] => [81 + i * 11, (q) => q.snd.play([['thud', 0.8]])]),
  ],
};

/** Folly: thank you, thank you, you have been a wonderful corpse. */
const present: Pose = [-8, -14, 118, 142, -100, -140, -18, -14, 22, 0, 0, 0],
  bow: Pose = [64, 18, 34, 88, -104, -70, -8, -18, 28, 4, 0, 0],
  shush: Pose = [6, 28, 66, 160, -34, 60, -16, -18, 22, -2, 0, 0];
const folly: Turn = {
  ends: 156,
  beats: [
    [26, present, 0.3, { face: 'smug', hands: 'open' }],
    [64, bow, 0.14, { face: 'smug', hands: 'open' }],
    [90, [-12, -26, 140, 164, 132, 158, -14, -12, 18, 0, 0, 0], 0.2, { face: 'rage', hands: 'splay' }],
    [126, bow, 0.16, { face: 'smug', hands: 'open' }],
    [400, shush, 0.12, { face: 'smug', hands: ['point', 'open'] }],
  ],
  shots: [
    {
      at: 0,
      zoom: 1.7,
      h: 180,
      ahead: 20,
      orbit: 0.4,
      rise: -60,
      ease: 1,
      cut: true,
      to: { zoom: 1.9, orbit: 0.3 },
    },
    // from the back row
    {
      at: 50,
      zoom: 1.15,
      h: 150,
      ahead: 0,
      orbit: -0.15,
      rise: 40,
      ease: 1,
      cut: true,
      to: { zoom: 1.25, orbit: 0.2 },
    },
    {
      at: 128,
      zoom: 2.5,
      look: 'head',
      h: -26,
      ahead: 30,
      orbit: 0.7,
      rise: -30,
      ease: 1,
      cut: true,
      to: { zoom: 2.8, orbit: 0.5 },
    },
  ],
  set: (n, { home }) => [
    ...range(6).map((i) => {
      const up = ramp(n, 46 + i * 3, 58 + i * 3) * (1 - ramp(n, 130, 150));
      return {
        id: 'duck' as const,
        x: home - 330 + i * 132,
        y: 150 * (1 - up) - Math.max(0, Math.sin(n * 0.32 + i * 1.7)) * 20,
        z: 190,
        s: 0.62,
        // they look at the stage, and not at you
        ry: Math.PI / 2 + (i - 2.5) * 0.18,
      };
    }),
    ...range(8).flatMap((i) => {
      const from = 74 + i * 5,
        t = clamp((n - from) / 26);
      if (!t) return [];
      const x = home + (((i * 83) % 210) - 105);
      return [
        {
          id: 'mum' as const,
          x: x + (1 - t) * (i % 2 ? 160 : -160),
          y: -14 - Math.sin(t * Math.PI) * 170,
          z: 60 + (1 - t) * 240,
          rz: t * 7 + i,
          rx: i,
          s: 0.55,
        },
      ];
    }),
  ],
  cues: [
    [4, (q) => q.snd.play([['fanfare', 0.7]])],
    ...[62, 84, 108].map((at): Cues[0] => [at, (q) => q.snd.antic('quack')]),
    [78, (q) => q.snd.crowd()],
  ],
};

/** Nibbles: a bone three times their size is still only a snack. */
const crunchAt = [24, 44, 64, 84],
  gnaw = (k: number): Pose => [26, 14 - k * 22, 78, 122, 70, 116, -20, -46, 34, -14, 0, 0],
  sit: Pose = [-6, -4, 26, 60, 30, 64, 78, -10, 70, -16, 0, 0],
  lick: Pose = [-6, 12, 78, 168, 30, 64, 78, -10, 70, -16, 0, 0];
const nibbles: Turn = {
  ends: 150,
  beats: [
    ...range(9).map((i): Beat => [
      14 + i * 10,
      gnaw(i % 2),
      0.42,
      { face: i % 2 ? 'rage' : 'strain', hands: 'grip' },
    ]),
    [118, sit, 0.16, { face: 'cool', hands: 'open' }],
    [142, lick, 0.2, { face: 'smug', touch: [0, 40, -16, 30], fist: 0.3 }],
    [400, sit, 0.12, { face: 'smug', hands: 'open' }],
  ],
  shots: [
    {
      at: 0,
      zoom: 2.35,
      h: 104,
      ahead: 20,
      orbit: 0.45,
      rise: -20,
      ease: 1,
      cut: true,
      to: { zoom: 2.65, orbit: 0.35 },
    },
    {
      at: 96,
      zoom: 2.4,
      h: 88,
      ahead: 14,
      orbit: 0.6,
      rise: 10,
      ease: 1,
      cut: true,
      to: { zoom: 2.6, orbit: 0.45 },
    },
  ],
  set: (n, { v, dir, on }) => {
    const h = palm(v),
      eaten = crunchAt.filter((at) => n >= at).length,
      long = 2.4 - eaten * 0.5;
    return [
      ...(eaten < 4
        ? [
            {
              id: 'bone' as const,
              // held by the end that is still there
              x: h.x + dir * (36 * long - 22),
              y: h.y - 4,
              z: 4,
              rz: 1.35 + Math.sin(n * 0.3) * 0.08,
              s: [1.5, long, 1.5] as [number, number, number],
            },
          ]
        : []),
      // the ones before it
      ...range(eaten * 2).map((i) =>
        on({
          id: i % 3 ? 'bone' : 'skull',
          x: -70 + ((i * 47) % 150),
          y: i % 3 ? -8 : -24,
          z: -50 - ((i * 31) % 50),
          ry: i * 1.9,
          rz: i % 3 ? 1.5 : 0.2,
          s: 0.8,
        }),
      ),
    ];
  },
  cues: [
    ...crunchAt.map((at): Cues[0] => [
      at,
      (q) => {
        q.snd.antic('bite');
        q.snd.play([['chew', 0.6, 0.05]]);
        q.shake(4);
      },
    ]),
    [100, (q) => q.snd.play([['gulp', 1, 0, 0.8]])],
  ],
};

/** Swine Divine: heaven has a floor show. */
const chuckle = (k: number): Pose => [
    -12 + k * 9,
    -16 + k * 12,
    26,
    92 - k * 8,
    10,
    82 - k * 8,
    -26,
    -30 - k * 5,
    24,
    -4 - k * 5,
    0,
    0,
  ],
  bless = (k: number): Pose => [
    -10 - k * 5,
    -18 - k * 8,
    118 + k * 14,
    150 + k * 16,
    -112 - k * 14,
    -146 - k * 16,
    -24,
    -20,
    24,
    0,
    0,
    0,
  ];
const swine: Turn = {
  ends: 164,
  beats: [
    ...range(6).map((i): Beat => [12 + i * 8, chuckle(i % 2), 0.45, { face: 'smug' }]),
    ...range(10).map((i): Beat => [64 + i * 12, bless(i % 2), 0.26, { face: 'rage', hands: 'open' }]),
    [400, chuckle(0), 0.14, { face: 'smug' }],
  ],
  legs: [
    { until: 54, x: 0 },
    { until: 96, x: 0, y: -90 },
    { until: 140, x: 0, y: -100 },
    { until: 154, x: 0 },
  ],
  shots: [
    {
      at: 0,
      zoom: 1.8,
      look: 'head',
      h: -50,
      ahead: 30,
      orbit: 0.5,
      rise: -100,
      ease: 1,
      cut: true,
      to: { zoom: 2, orbit: 0.38 },
    },
    {
      at: 54,
      zoom: 0.95,
      h: 230,
      ahead: 0,
      orbit: 0.55,
      rise: -190,
      ease: 1,
      cut: true,
      to: { zoom: 1.12, orbit: 0.35, h: 290 },
    },
  ],
  set: (n, { v, home, dir }) => {
    const k = ramp(n, 44, 80);
    return !k
      ? []
      : range(5).flatMap((i) => {
          const a = n * 0.05 + i * (Math.PI * 0.4);
          return piglet({
            x: home + dir * Math.cos(a) * (260 + 500 * (1 - k)),
            y: v.j.chest.y + 30 + Math.sin(n * 0.09 + i * 2) * 30,
            z: Math.sin(a) * 150 - 90,
            size: 0.85,
            dir: Math.sin(a) > 0 ? -dir : dir,
            t: n + i * 9,
            falling: true,
          });
        });
  },
  cues: [
    [54, (q) => q.snd.play([['fanfare', 0.8, 0, 0.8]])],
    ...[60, 80, 100, 120].map((at): Cues[0] => [at, (q) => q.snd.antic('flap')]),
    [
      154,
      (q) => {
        q.snd.play([
          ['thud', 0.9, 0, 0.7],
          ['sub', 0.7],
        ]);
        q.shake(16);
      },
    ],
  ],
};

export const TRIUMPHS: Record<CharId, Turn> = {
  dusty,
  ace,
  stache,
  snooze,
  vesna,
  gozan,
  folly,
  nibbles,
  swine,
};
