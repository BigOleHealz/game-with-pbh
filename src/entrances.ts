// How each fighter comes on before the first round: about two seconds, two or three shots, and something nobody else
// would do. The name goes up in the half of the picture ahead of them, so they and whatever they bring stay in the
// other. All of it is solid, and none of it is still there when the fight begins.
import type { CharId } from './moves.ts';
import { clamp, flung, ramp, range, type Turn } from './onstage.ts';
import { piglet } from './piglet.ts';
import type { Pose } from './poses.ts';
import type { Place } from './shown.ts';
import { aimed, dozing, loop, palm } from './ultimates/show.ts';

/** Weight on both feet, at ease. */
const EASE = [-10, -14, 14, 0],
  WIDE = [-24, -28, 30, -4];

/** Dusty: the cattle come through, and he is behind them, with his hat down. */
const BANG = 88,
  brim: Pose = [6, 30, -30, 56, 66, 148, ...EASE, 0, 0],
  lookUp: Pose = [-6, 2, -30, 56, 70, 152, ...EASE, 0, 0],
  hip: Pose = [8, 4, -44, 30, -30, 56, -16, -30, 24, -6, 0, 0],
  aim: Pose = [2, -4, 86, 92, -30, 56, -16, -30, 24, -6, 0, 0],
  kick: Pose = [-6, -6, 100, 142, -30, 56, -16, -30, 24, -6, 0, 0],
  blow: Pose = [-2, 2, 52, 146, -30, 56, ...EASE, 0, 0];
const dusty: Turn = {
  ends: 128,
  says: 46,
  beats: [
    [48, brim, 0.3, { face: 'cool', touch: [1, 25, -5, 2], hands: ['open', 'grip'] }],
    [70, lookUp, 0.14, { face: 'smug', touch: [1, 25, -5, 2], hands: ['open', 'grip'] }],
    [78, hip, 0.3, { face: 'smug', hands: ['point', 'open'] }],
    [BANG, aim, 0.5, { face: 'set', hands: ['point', 'open'] }],
    [BANG + 9, kick, 0.6, { face: 'smug', hands: ['point', 'open'] }],
    [200, blow, 0.16, { face: 'cool', touch: [0, 44, -34, 26], hands: ['point', 'open'] }],
  ],
  shots: [
    {
      at: 0,
      zoom: 1.5,
      h: 150,
      ahead: 90,
      orbit: 0.34,
      rise: -90,
      ease: 1,
      cut: true,
      to: { zoom: 1.75, orbit: 0.2 },
    },
    {
      at: 46,
      zoom: 3.1,
      look: 'head',
      h: -16,
      ahead: 52,
      orbit: 0.6,
      rise: -40,
      ease: 1,
      cut: true,
      to: { zoom: 3.4, orbit: 0.48 },
    },
    {
      at: 74,
      zoom: 2.1,
      h: 215,
      ahead: 120,
      orbit: 0.98,
      rise: -30,
      ease: 1,
      cut: true,
      to: { zoom: 2.3, orbit: 0.86 },
    },
  ],
  // two rows of them, and then he is there
  set: (n, { on }) =>
    n > 62
      ? []
      : range(9).map((i) => {
          const near = i % 3 !== 0,
            step = n * 0.42 + i * 2.3;
          return on({
            id: Math.sin(step) > 0 ? 'steerA' : 'steerB',
            x: 60 + n * 31 - i * 130,
            y: -Math.abs(Math.sin(step)) * 24,
            z: near ? 175 : -150,
            rz: Math.sin(step) * 0.08,
            s: near ? 0.86 : 1,
          });
        }),
  cues: [
    [2, (q) => q.snd.play([['herd', 0.9]])],
    ...[8, 17, 26, 35].map((at): NonNullable<Turn['cues']>[0] => [
      at,
      (q) => {
        q.shake(5);
        q.snd.play([['hoof', 0.8]]);
      },
    ]),
    [
      BANG,
      (q) => {
        const { x, y } = q.v.j.h1;
        q.fx.ring(x + q.dir * 26, y, 80, '#ffe14a');
        q.fx.sparks(x + q.dir * 26, y, q.dir, 16, ['#fff', '#ffe14a', '#ff8a1f']);
        q.shake(9);
        q.snd.play([
          ['crack', 1],
          ['thud', 0.9],
          ['knock', 0.5, 0.02],
        ]);
      },
    ],
  ],
};

/** Ace: somebody pitches, and that was a mistake. */
const CONTACT = 40,
  plate: Pose = [8, -6, 60, 150, 70, 150, -18, -42, 27, -15, 0, 205],
  load: Pose = [-14, -8, 20, 170, 40, 160, -10, -36, 50, -20, 0, 235],
  meet: Pose = [16, -12, 92, 92, 80, 86, -34, -48, 48, -4, 0, 92],
  swung: Pose = [4, -14, 150, 196, 140, 190, -40, -56, 40, 0, 0, 236],
  gaze: Pose = [-14, -34, -20, 4, 100, 196, -16, -14, 18, 0, 0, 14],
  called: Pose = [-6, -10, 104, 112, -28, 56, -18, -16, 20, 2, 0, 126];
const ace: Turn = {
  ends: 128,
  says: 70,
  beats: [
    [26, plate, 0.3, { face: 'cool', hands: 'grip' }],
    [CONTACT - 3, load, 0.3, { face: 'set', hands: 'grip' }],
    [CONTACT + 3, meet, 0.62, { face: 'rage', hands: 'grip' }],
    [CONTACT + 16, swung, 0.4, { face: 'rage', hands: 'grip' }],
    [82, gaze, 0.18, { face: 'smug', hands: ['grip', 'open'] }],
    [112, called, 0.2, { face: 'smug', hands: ['grip', 'fist'] }],
    // well?
    [200, called, 0.2, { face: 'cool', hands: ['grip', 'fist'] }],
  ],
  shots: [
    {
      at: 0,
      zoom: 1.65,
      h: 190,
      ahead: 110,
      orbit: 0.5,
      rise: -70,
      ease: 1,
      cut: true,
      to: { zoom: 1.95, orbit: 0.4 },
    },
    {
      at: CONTACT + 4,
      zoom: 2.2,
      h: 205,
      ahead: 95,
      orbit: 0.95,
      rise: -110,
      ease: 1,
      cut: true,
      to: { zoom: 2.35, orbit: 0.86 },
    },
    {
      at: 84,
      zoom: 2.7,
      look: 'head',
      h: -26,
      ahead: 74,
      orbit: 0.6,
      rise: -36,
      ease: 1,
      cut: true,
      to: { zoom: 2.95, orbit: 0.45 },
    },
  ],
  set: (n, { v, on }) => {
    const hand = palm(v),
      a = aimed(v),
      out = clamp((n - 12) / (CONTACT - 12)),
      since = n - CONTACT;
    return [
      { id: 'bat', ...hand, rz: a },
      ...(n < CONTACT
        ? n < 12
          ? []
          : [
              on({
                id: 'ball',
                x: 900 - 790 * out,
                y: -205 + 60 * out * (1 - out),
                z: 30,
                rz: n * 0.9,
                ry: n * 0.4,
              }),
            ]
        : since < 40
          ? // straight past whoever is watching
            [
              on({
                id: 'ball',
                x: 110 + since * 20,
                y: -205 - since * 7,
                z: 30 + since * 34,
                rz: n,
                ry: n * 0.6,
              }),
            ]
          : []),
    ];
  },
  cues: [
    [14, (q) => q.snd.play([['whoosh', 0.5]])],
    [CONTACT - 3, (q) => q.snd.play([['swish', 1]])],
    [
      CONTACT,
      (q) => {
        const at = { x: q.home + q.dir * 110, y: -205 };
        q.snd.play([
          ['wood', 1],
          ['crack', 0.9],
        ]);
        q.fx.ring(at.x, at.y, 150, '#ffffff');
        q.fx.sparks(at.x, at.y, q.dir, 20, ['#fff', '#ffe14a', '#c98f52']);
        q.wave(at, 0.6);
        q.shake(13);
      },
    ],
    [CONTACT + 10, (q) => q.snd.cheer()],
  ],
};

/** Stache: tied up, and then not. */
const BURST = 58,
  tied: Pose = [10, 16, 6, 14, -6, 4, ...WIDE, 0, 0],
  push = (k: number): Pose => [
    14 + k * 8,
    22 - k * 30,
    4 + k * 6,
    16 + k * 10,
    -6 + k * 8,
    8 + k * 12,
    ...WIDE,
    0,
    0,
  ],
  free: Pose = [-16, -26, -104, -200, 110, 206, ...WIDE, 0, 0],
  twirl = (k: number): Pose => [-2 - k * 3, 2 - k * 8, -34, 62, 60, 150, ...WIDE, 0, 0];
const COILS = [-128, -146, -164, -182, -200, -218];
const stache: Turn = {
  ends: 132,
  says: 88,
  beats: [
    // how dare they
    [18, tied, 0.3, { face: 'stung', fist: 0.8 }],
    [32, push(0.5), 0.2, { face: 'strain', fist: 1 }],
    [40, tied, 0.2, { face: 'set', fist: 1 }],
    [BURST, push(1), 0.14, { face: 'strain', fist: 1 }],
    [84, free, 0.6, { face: 'rage', fist: 1 }],
    [96, twirl(0), 0.24, { face: 'smug', touch: [1, 21, -28, 0], hands: ['fist', 'pinch'] }],
    [106, twirl(1), 0.3, { face: 'smug', touch: [1, 26, -24, -3], hands: ['fist', 'pinch'] }],
    [116, twirl(0), 0.3, { face: 'smug', touch: [1, 21, -28, 0], hands: ['fist', 'pinch'] }],
    [200, twirl(1), 0.3, { face: 'smug', touch: [1, 26, -24, -3], hands: ['fist', 'pinch'] }],
  ],
  shots: [
    {
      at: 0,
      zoom: 2.05,
      h: 215,
      ahead: 80,
      orbit: 0.5,
      rise: -40,
      ease: 1,
      cut: true,
      to: { zoom: 2.4, orbit: 0.36 },
    },
    {
      at: BURST - 1,
      zoom: 1.55,
      h: 190,
      ahead: 110,
      orbit: 0.3,
      rise: -120,
      ease: 1,
      cut: true,
      to: { zoom: 1.7, orbit: 0.42 },
    },
    {
      at: 86,
      zoom: 3,
      look: 'head',
      h: -18,
      ahead: 56,
      orbit: 0.6,
      rise: -30,
      ease: 1,
      cut: true,
      to: { zoom: 3.3, orbit: 0.45 },
    },
  ],
  set: (n, { v, on }) => {
    const { hip, chest } = v.j;
    if (n < BURST) {
      // tight, and tighter
      const pull = 1 + 0.05 * ramp(n, 18, 30) * (1 - ramp(n, 32, 40)) + 0.09 * ramp(n, 42, BURST);
      return COILS.map((y, i) => {
        const k = clamp((-y + hip.y) / (chest.y - hip.y || -1)),
          tremble = n > 42 ? Math.sin(n * 2.1 + i * 2) * 0.9 : 0;
        return loop(
          { x: hip.x + (chest.x - hip.x) * Math.min(1, Math.abs(k)) + tremble, y, z: 0 },
          40 * pull,
          42 * pull,
          i % 2 ? 0.1 : -0.08,
        );
      });
    }
    const t = n - BURST;
    return t > 44
      ? []
      : COILS.flatMap((y, i) =>
          [-1, 1].map((side) => {
            const at = flung({ x: side * 26, y }, side * (9 + ((i * 5) % 7)), -7 - ((i * 3) % 8), t);
            return on({
              id: 'rope',
              ...at,
              y: Math.min(-6, at.y),
              z: 20 + t * (((i * 7) % 5) - 1) * 2.4,
              rz: side * t * 0.24 + i,
              ry: t * 0.13 + i,
            });
          }),
        );
  },
  cues: [
    [20, (q) => q.snd.play([['rope', 0.7]])],
    [43, (q) => q.snd.play([['rope', 1, 0, 0.8]])],
    [
      BURST,
      (q) => {
        q.snd.play([
          ['lash', 1],
          ['snap', 0.9, 0.02],
          ['lash', 0.8, 0.05],
          ['thud', 0.7],
        ]);
        q.fx.ring(q.home, -180, 230, '#ffffff');
        q.wave({ x: q.home, y: -180 }, 0.8);
        q.shake(16);
      },
    ],
  ],
};

/** Snooze: still in bed. The clock on his belly has other ideas. */
const SLAP = 50,
  OUT = 70,
  BED = 142,
  flat: Pose = [-2, 12, 172, 250, 14, 24, 8, -6, 4, -4, -88, 0],
  grope: Pose = [2, 6, 74, 104, 14, 24, 8, -6, 4, -4, -88, 0],
  whack: Pose = [4, 4, 34, 40, 14, 24, 8, -6, 4, -4, -88, 0],
  stretch: Pose = [-10, -10, 198, 226, 164, 186, -12, -10, 14, 2, 0, 0],
  droop: Pose = [14, 20, -4, 40, 16, 60, -12, -28, 20, -6, 0, 0];
const snooze: Turn = {
  ends: 134,
  says: 84,
  legs: [
    { until: OUT, x: 0, y: -BED },
    { until: OUT, x: 0 },
  ],
  beats: [
    [30, flat, 1, { face: 'asleep', fist: 0.3 }],
    [SLAP - 6, grope, 0.16, { face: 'asleep', hands: 'open' }],
    // who put that there?
    [OUT, whack, 0.5, { face: 'stung', hands: 'open' }],
    [106, stretch, 0.12, { face: 'yawn', fist: 0.7 }],
    [200, droop, 0.1, { face: 'cool', fist: 0.3 }],
  ],
  shots: [
    {
      at: 0,
      zoom: 1.35,
      h: 190,
      ahead: 60,
      orbit: 0.3,
      rise: 70,
      ease: 1,
      cut: true,
      to: { zoom: 1.6, orbit: 0.16, h: 175 },
    },
    {
      at: OUT,
      zoom: 1.9,
      h: 200,
      ahead: 100,
      orbit: 0.5,
      rise: -50,
      ease: 1,
      cut: true,
      to: { zoom: 2.3, orbit: 0.32, h: 225 },
    },
  ],
  set: (n, { v, on }) => {
    if (n >= OUT) return [on({ id: 'bed', x: -40, y: 0, z: -230 }), ...(n > 112 ? dozing(v.j.head, n) : [])];
    // it rings until it is hit, and then it is somebody else's problem
    const rings = n > 16 && n < SLAP,
      belly = v.j.hip,
      gone = flung({ x: belly.x, y: belly.y - 62 }, v.face * 24, -9, Math.max(0, n - SLAP), 1);
    return [
      on({ id: 'bed', x: 0, y: 0, z: -12 }),
      {
        id: 'clock',
        x: gone.x + (rings ? Math.sin(n * 2.7) * 5 : 0),
        y: gone.y - (rings ? Math.abs(Math.sin(n * 0.9)) * 12 : 0),
        z: 30,
        s: 0.72,
        rz: n < SLAP ? (rings ? Math.sin(n * 2.3) * 0.16 : 0) : -(n - SLAP) * 0.3 * v.face,
      },
      ...(n < SLAP ? dozing(v.j.head, n) : []),
    ];
  },
  cues: [
    [2, (q) => q.snd.snore()],
    ...[17, 25, 33, 41].map((at): NonNullable<Turn['cues']>[0] => [
      at,
      (q) => q.snd.play([['jingle', 1, 0, 1.5]]),
    ]),
    [
      SLAP,
      (q) => {
        q.snd.play([
          ['slap', 1],
          ['clang', 0.6],
          ['springs', 0.6, 0.05],
        ]);
        q.shake(8);
      },
    ],
    [SLAP + 15, (q) => q.snd.play([['shatter', 0.5]])],
  ],
};

/** Vesna: a flower falls in front of her. Then there is no flower, and the sword was never out. */
const CUT = 48,
  wait: Pose = [10, 14, 6, 60, 46, 96, -20, -42, 32, -12, 0, 200],
  low: Pose = [30, -8, 0, 40, 60, 100, -36, -62, 56, -16, 0, 200],
  slash: Pose = [22, -14, 118, 128, -60, -30, -48, -62, 58, 0, 0, 140],
  after: Pose = [16, -8, 60, 110, -40, 10, -40, -56, 50, -4, 0, 176],
  home: Pose = [-2, -4, 6, 60, 46, 96, -14, -20, 20, -2, 0, 200];
const vesna: Turn = {
  ends: 126,
  says: 84,
  beats: [
    [28, wait, 0.4, { face: 'cool' }],
    [CUT - 3, low, 0.16, { face: 'cool' }],
    [CUT + 8, slash, 0.75, { face: 'strain' }],
    [CUT + 22, after, 0.12, { face: 'cool' }],
    [200, home, 0.12, { face: 'smug' }],
  ],
  sheathe: [
    [0, 1, CUT - 3],
    [CUT + 26, CUT + 46],
  ],
  shots: [
    {
      at: 0,
      zoom: 2,
      h: 190,
      ahead: 110,
      orbit: 0.42,
      rise: -40,
      ease: 1,
      cut: true,
      to: { zoom: 2.25, orbit: 0.3 },
    },
    {
      at: CUT + 20,
      zoom: 3.1,
      look: 'head',
      h: -18,
      ahead: 72,
      orbit: 0.72,
      rise: -20,
      ease: 1,
      cut: true,
      to: { zoom: 3.35, orbit: 0.5 },
    },
  ],
  set: (n, { on }) =>
    n < CUT
      ? [on({ id: 'mum', x: 128, y: -200 - 200 * (1 - n / CUT), z: 20, rz: n * 0.05, ry: n * 0.07, s: 1.1 })]
      : [],
  cues: [
    [CUT - 3, (q) => q.snd.play([['zip', 0.7]])],
    [
      CUT,
      (q) => {
        const at = { x: q.home + q.dir * 128, y: -200 };
        q.fx.slash(at.x, at.y, q.dir * -0.5, 420, '#ffffff', 12);
        q.fx.petals(at.x, at.y, 70);
        q.snd.play([
          ['slice', 1],
          ['swish', 0.8],
        ]);
        q.flash(0.25, [1, 0.85, 0.95]);
        q.shake(5);
      },
    ],
    [CUT + 46, (q) => q.snd.play([['clink', 0.9]])],
  ],
};

/** Gozan: straight up out of the pit. */
const ERUPT = 26,
  LANDS = 62,
  crouch: Pose = [58, -30, 50, 40, 44, 36, 60, -58, 34, -72, 0, 0],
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
  ];
const gozan: Turn = {
  ends: 136,
  says: 88,
  from: ERUPT,
  legs: [
    { until: ERUPT, x: 0 },
    { until: LANDS, x: 0, hop: 340 },
  ],
  beats: [
    [LANDS, null, 0.3, { face: 'rage', hands: 'splay' }],
    [86, crouch, 0.4, { face: 'cool', hands: 'fist' }],
    ...range(12).map((i): Turn['beats'][0] => [
      92 + i * 4,
      bellow(i % 2),
      0.45,
      { face: 'rage', hands: 'splay' },
    ]),
  ],
  shots: [
    { at: 0, zoom: 1.3, h: 120, ahead: 110, orbit: 0.3, rise: 40, ease: 1, cut: true, to: { zoom: 1.4 } },
    { at: ERUPT, zoom: 1.25, h: 300, ahead: 120, orbit: 0.36, rise: -210, ease: 0.3 },
    { at: LANDS - 2, zoom: 1.9, h: 120, ahead: 90, orbit: 0.5, rise: -60, ease: 1, cut: true },
    {
      at: 84,
      zoom: 2.1,
      h: 215,
      ahead: 90,
      orbit: 0.6,
      rise: -80,
      ease: 1,
      cut: true,
      to: { zoom: 2.4, orbit: 0.45 },
    },
  ],
  set: (n, { on }) => {
    const open = ramp(n, 0, ERUPT) * 2.4 * (1 - ramp(n, 84, 100)) * (1 + 0.04 * Math.sin(n * 0.6));
    return open > 0.02 ? [on({ id: 'crack', x: 0, y: -2, z: 0, s: [open, 1, open] })] : [];
  },
  cues: [
    [1, (q) => q.snd.play([['grind', 0.9, 0, 0.7]])],
    [12, (q) => q.shake(9)],
    ...[ERUPT, LANDS].map((at): NonNullable<Turn['cues']>[0] => [
      at,
      (q) => {
        q.fx.rubble(q.home, -20, 26);
        q.fx.sparks(q.home, -20, 1, 18, ['#ff8a1f', '#ffe14a', '#ff3c0c']);
        q.fx.sparks(q.home, -20, -1, 18, ['#ff8a1f', '#ffe14a', '#ff3c0c']);
        q.snd.play([
          ['crunch', 1, 0, 0.7],
          ['thud', 1],
          ['sub', 1],
        ]);
        q.wave({ x: q.home, y: -30 }, 1);
        q.shake(22);
      },
    ]),
  ],
};

/** Folly: nothing here but a deck of cards. */
const TADA = 44,
  arms: Pose = [-8, -14, 118, 142, -100, -140, -18, -14, 22, 0, 0, 0],
  offer: Pose = [26, -20, 72, 92, -60, -110, -26, -40, 34, -8, 0, 0],
  pinched = (p: Place, dir: number): Place => ({ ...p, x: p.x + dir * 8, y: p.y - 26 }),
  tease: Pose = [18, 6, 44, 112, -60, -110, -26, -40, 34, -8, 0, 0];
const folly: Turn = {
  ends: 132,
  says: 72,
  from: TADA,
  beats: [
    [TADA + 24, arms, 0.6, { face: 'rage', hands: 'splay' }],
    [102, offer, 0.18, { face: 'smug', hands: ['pinch', 'open'] }],
    [200, tease, 0.2, { face: 'smug', hands: ['pinch', 'open'] }],
  ],
  shots: [
    {
      at: 0,
      zoom: 1.6,
      h: 170,
      ahead: 110,
      orbit: -0.3,
      rise: -60,
      ease: 1,
      cut: true,
      to: { zoom: 1.85, orbit: 0.3 },
    },
    {
      at: 72,
      zoom: 2.6,
      look: 'head',
      h: -30,
      ahead: 80,
      orbit: 0.9,
      rise: -30,
      ease: 1,
      cut: true,
      to: { zoom: 2.9, orbit: 0.68 },
    },
  ],
  set: (n, { v, on }) => {
    const t = n - TADA;
    return [
      ...(t > 40
        ? []
        : range(40).map((i) => {
            // up from the floor into a pillar of them, and out in all directions
            const a = i * 2.4 + n * (0.16 + 0.004 * n),
              high = (i / 40) * 300,
              up = ramp(n, i * 0.5, i * 0.5 + 18),
              r =
                (t < 0 ? 130 - 74 * ramp(n, 10, TADA) : 56 + t * (15 + (i % 5) * 4)) *
                (0.75 + (i % 4) * 0.12);
            return on({
              id: 'card',
              x: Math.cos(a) * r,
              y: -6 - high * up + (t > 0 ? t * t * 0.22 - t * 5 : 0),
              z: Math.sin(a) * r * 0.8,
              ry: -a + Math.PI / 2,
              rz: Math.sin(n * 0.2 + i) * 0.5,
              s: 1.9 * up,
            });
          })),
      ...(n > 76
        ? [{ id: 'card' as const, ...pinched(palm(v), v.face), ry: 0.5 * v.face, rz: 0.12, s: 1.5 }]
        : []),
    ];
  },
  cues: [
    [1, (q) => q.snd.play([['cards', 1]])],
    [14, (q) => q.snd.play([['cards', 1, 0, 1.15]])],
    [27, (q) => q.snd.play([['cards', 1, 0, 1.3]])],
    [
      TADA,
      (q) => {
        q.snd.pop();
        q.fx.ring(q.home, -160, 220, '#ffe14a');
        q.wave({ x: q.home, y: -160 }, 0.6);
        q.flash(0.2, [1, 0.9, 0.6]);
        q.shake(8);
      },
    ],
  ],
};

/** Nibbles: the camera looks where a face should be. A little lower, please. */
const LUNGE = 86,
  beam: Pose = [-4, -16, 40, 120, 44, 124, -10, -18, 14, -4, 0, 0],
  wave = (k: number): Pose => [-4, -14, 150, 176 + k * 26, 30, 64, -10, -18, 14, -4, 0, 0],
  snap: Pose = [34, -34, 92, 84, 88, 80, -30, -58, 40, -20, 0, 0];
const nibbles: Turn = {
  ends: 132,
  says: 98,
  beats: [
    [50, beam, 0.3, { face: 'cool', hands: 'open' }],
    ...range(6).map((i): Turn['beats'][0] => [56 + i * 5, wave(i % 2), 0.4, { face: 'cool', hands: 'open' }]),
    [LUNGE + 10, snap, 0.55, { face: 'rage', hands: 'splay' }],
    [200, beam, 0.2, { face: 'smug', hands: 'open' }],
  ],
  legs: [
    { until: LUNGE - 2, x: 0 },
    { until: LUNGE + 6, x: 44, hop: 30 },
  ],
  shots: [
    { at: 0, zoom: 2.4, h: 300, ahead: 70, orbit: 0.45, rise: -20, ease: 1, cut: true },
    { at: 30, zoom: 2.6, h: 90, ahead: 62, orbit: 0.45, rise: 20, ease: 0.13 },
    { at: LUNGE, zoom: 4.2, look: 'head', h: -8, ahead: 34, orbit: 0.8, rise: -10, ease: 0.4 },
    { at: LUNGE + 14, zoom: 2.75, h: 94, ahead: 60, orbit: 0.55, rise: 0, ease: 0.12 },
  ],
  cues: [
    [22, (q) => q.snd.antic('squeak')],
    [LUNGE, (q) => q.snd.play([['claw', 0.8]])],
    [
      LUNGE + 5,
      (q) => {
        q.snd.bite();
        q.shake(12);
      },
    ],
  ],
};

/** The boss comes down to you. This once. */
const DOWN = 72,
  bless = (k: number): Pose => [
    -10 - k * 5,
    -18 - k * 8,
    118 + k * 14,
    150 + k * 16,
    -112 - k * 14,
    -146 - k * 16,
    -10,
    -16,
    12,
    -6,
    0,
    0,
  ],
  thud: Pose = [18, 4, 60, 100, -70, -90, 44, -50, 40, -56, 0, 0],
  chuckle = (k: number): Pose => [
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
  ];
const swine: Turn = {
  ends: 150,
  says: 92,
  legs: [
    { until: 1, x: 0, y: -620 },
    { until: DOWN - 8, x: 0, y: -90 },
    { until: DOWN, x: 0 },
  ],
  beats: [
    [DOWN - 6, bless(0.4), 0.3, { face: 'smug', hands: 'open' }],
    [DOWN + 14, thud, 0.4, { face: 'strain' }],
    ...range(14).map((i): Turn['beats'][0] => [94 + i * 8, chuckle(i % 2), 0.4, { face: 'smug' }]),
  ],
  shots: [
    {
      at: 0,
      zoom: 1.05,
      h: 330,
      ahead: 140,
      orbit: 0.3,
      rise: -290,
      ease: 1,
      cut: true,
      to: { h: 240, zoom: 1.15 },
    },
    { at: DOWN - 2, zoom: 1.4, h: 150, ahead: 120, orbit: 0.45, rise: -70, ease: 1, cut: true },
    {
      at: 92,
      zoom: 2,
      look: 'head',
      h: -40,
      ahead: 165,
      orbit: 0.6,
      rise: -90,
      ease: 1,
      cut: true,
      to: { zoom: 2.2, orbit: 0.42 },
    },
  ],
  set: (n, { v, home, dir }) => {
    // his own choir
    const y = v.j.chest.y;
    return range(4).flatMap((i) => {
      const a = n * 0.045 + i * (Math.PI / 2);
      return piglet({
        x: home + dir * Math.cos(a) * 190,
        y: y + 40 + Math.sin(n * 0.09 + i * 2) * 26,
        z: Math.sin(a) * 170 - 40,
        size: 0.8,
        dir: Math.sin(a) > 0 ? -dir : dir,
        t: n + i * 9,
        falling: true,
      });
    });
  },
  cues: [
    [1, (q) => q.snd.play([['fanfare', 0.8, 0, 0.8]])],
    ...[8, 24, 40, 56].map((at): NonNullable<Turn['cues']>[0] => [at, (q) => q.snd.antic('flap')]),
    [
      DOWN,
      (q) => {
        q.fx.rubble(q.home, -16, 22);
        q.snd.play([
          ['thud', 1, 0, 0.7],
          ['sub', 1],
          ['crunch', 0.8, 0, 0.7],
        ]);
        q.wave({ x: q.home, y: -30 }, 1);
        q.shake(26);
      },
    ],
  ],
};

export const ENTRANCES: Record<CharId, Turn> = {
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
