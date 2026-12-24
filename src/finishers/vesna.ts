// UNRAVELLED: she finds a loose end, and pulls. They spin until there is nothing left to wind.
// OMAKASE: the chef decides.
import type { Encore, Fatality } from '../moves.ts';
import type { Pose } from '../poses.ts';
import { between, flurry, LIMP, type Cut } from '../ultimates/show.ts';
import type { PropId } from '../world/props.ts';
import type { Cuts } from './index.ts';
import { erupt, give, guts, organ, ramp, severed, thump, times, type Attacks } from './kit.ts';

const STAB = 22,
  TWISTS = [32, 40, 47],
  PULL = 54,
  SNAP = 162,
  TOPPLE = 214,
  FLICK = 238;
const SLICES = [38, 43, 48, 52, 56, 59, 62, 65],
  CLICK = 104,
  BITE = 264;
/** What lands on the board, when, and where. */
const COURSE: [PropId, x: number, z: number][] = [
  ['nigiri', -230, 66],
  ['maki', -138, 72],
  ['gunkan', -56, 72],
  ['nigiri', 38, 66],
  ['maki', 130, 72],
  ['nigiri', 226, 66],
  ['gunkan', -226, -58],
  ['maki', -140, -58],
  ['wasabi', 88, -40],
  ['gunkan', 150, -62],
  ['nigiri', 236, -58],
];
const plop = (i: number) => 122 + i * 6,
  HEAD = plop(COURSE.length) + 6;

export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'UNRAVELLED',
    room: [420, 200],
    own: [
      { at: 0, x: -112 },
      { at: 14, x: -128 },
      { at: STAB, x: -96, slam: true },
      { at: PULL - 4, x: -98 },
      { at: PULL + 12, x: -250, slam: true },
      { at: SNAP, x: -370 },
      { at: SNAP + 8, x: -396 },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: STAB, x: 8, rot: -4 },
      { at: PULL, x: 0 },
      { at: SNAP, x: -40 },
      { at: SNAP + 26, x: -34, rot: 7 },
      { at: SNAP + 40, x: -44, rot: -9 },
      { at: TOPPLE, x: -30, rot: -90, slam: true },
    ],
    hits: [{ at: STAB, dmg: 5, y: -190, gore: 5, kind: 'slash', stop: 9 }],
    kill: { at: SNAP, style: 'stays', stop: 12 },
    end: 312,
  },
  secret: {
    name: 'OMAKASE',
    room: [420, 320],
    own: [
      { at: 0, x: -130 },
      { at: 30, x: -220 },
      ...SLICES.map((at, i) => ({ at: at - 1, x: i % 2 ? -190 : 190, blink: true })),
      { at: 72, x: -385, blink: true },
      { at: 100, x: -385 },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: 16, x: 0 },
      { at: 24, x: 0, y: -120 },
      { at: 32, x: 0, y: -58, slam: true },
    ],
    hits: [],
    kill: { at: CLICK, style: 'gone', stop: 10 },
    end: 330,
  },
};

const lunge: Pose = [30, -10, 58, 78, 60, 100, 56, -4, -44, -60, 0, 92],
  back: Pose = [2, -6, -40, 30, 70, 100, 30, -4, -30, -46, 0, 96],
  twist: Pose = [22, -4, 66, 92, 70, 110, 50, -6, -42, -58, 0, 108],
  tow: Pose = [-22, -4, 60, 96, 40, 100, 48, 14, -30, -28, 0, 84],
  tow2: Pose = [-28, -2, 74, 112, 54, 116, 40, 10, -36, -36, 0, 98],
  flick: Pose = [2, -14, 66, 74, 14, 30, 14, 0, -14, -14, 0, 52],
  over: Pose = [-8, -14, 150, 176, 10, 40, 26, -4, -22, -34, 0, 190],
  spun: Pose = [2, -20, 78, 92, -80, -94, 6, -6, -6, -10, 0, 0],
  spun2: Pose = [-4, -10, 104, 120, -110, -126, 10, -4, -10, -16, 0, 0],
  pierced: Pose = [26, 14, 50, 90, 40, 86, 12, -14, -14, -34, 0, 0],
  bow: Pose = [54, 24, 10, 20, 16, 24, 8, -2, -10, -8, 0, 236],
  kneel: Pose = [40, -14, 20, -28, 44, -10, 70, -16, -44, -70, 0, 262],
  sheathe: Pose = [6, 10, -30, 20, 70, 96, 14, 0, -14, -14, 0, 236],
  pinch: Pose = [30, 6, 58, 74, 0, 20, 34, -6, -24, -34, 0, 236],
  taste: Pose = [-4, 4, 60, 164, 0, 20, 12, 0, -12, -12, 0, 236],
  bliss: Pose = [-10, -22, 40, 130, -10, 10, 10, 0, -10, -8, 0, 236];

/** How far round they have been spun, in radians. */
const spin = (n: number) => {
  const k = Math.min(1, Math.max(0, (n - PULL) / (SNAP - PULL)));
  return k ** 1.7 * Math.PI * 22;
};

const unravelled: Cut = {
  dye: [0.55, 0.72, 0.95],
  wash: 0.6,
  kal: 0,
  act: {
    poses: [
      [STAB - 3, back, 0.4],
      [STAB + 8, lunge, 0.9],
      ...TWISTS.map((at, i): [number, Pose, number] => [at + 6, i % 2 ? lunge : twist, 0.5]),
      ...Array.from({ length: 9 }, (_, i): [number, Pose, number] => [
        PULL + 14 + i * 12,
        i % 2 ? tow2 : tow,
        0.35,
      ]),
      [FLICK - 14, over, 0.14],
      [330, flick, 0.6],
    ],
    foe: [
      [STAB, LIMP, 0.3],
      [PULL + 8, pierced, 0.4],
      ...Array.from({ length: 10 }, (_, i): [number, Pose, number] => [
        PULL + 18 + i * 10,
        i % 2 ? spun : spun2,
        0.3,
      ]),
      [TOPPLE - 6, [0, 26, 6, 4, -4, 0, 4, 0, -4, -4, 0, 0], 0.2],
      [340, [0, 10, 40, 20, -30, -10, 4, -4, -6, -10, 0, 0], 0.3],
    ],
    shots: [
      { at: 0, zoom: 1.25, orbit: -0.3, on: 0.5, h: 210, to: { zoom: 1.5, orbit: -0.05 } },
      {
        at: STAB - 1,
        zoom: 2.1,
        orbit: 0.4,
        on: 0.9,
        look: 'belly',
        cut: true,
        ease: 0.3,
        to: { zoom: 2.7, orbit: 0.2 },
      },
      {
        at: 44,
        zoom: 2.4,
        orbit: -0.3,
        on: 1,
        look: 'head',
        cut: true,
        ease: 0.4,
        to: { zoom: 2.7, roll: -0.1 },
      },
      {
        at: PULL,
        zoom: 1.02,
        orbit: 0.25,
        on: 0.5,
        h: 220,
        cut: true,
        ease: 0.3,
        to: { orbit: -0.1, zoom: 1.15 },
      },
      {
        at: 92,
        zoom: 1.75,
        orbit: 0.45,
        on: 1,
        h: 170,
        rise: -130,
        cut: true,
        to: { orbit: 0.1, zoom: 1.9 },
      },
      {
        at: 118,
        zoom: 2.1,
        orbit: -0.35,
        on: 0,
        look: 'hand',
        h: 20,
        cut: true,
        ease: 0.3,
        to: { zoom: 2.4 },
      },
      { at: 136, zoom: 1.5, orbit: 0.1, on: 1, h: 190, cut: true, to: { zoom: 2.2, roll: 0.14 } },
      { at: SNAP - 2, zoom: 1.05, orbit: 0, on: 0.6, h: 210, cut: true, ease: 0.3 },
      {
        at: SNAP + 18,
        zoom: 1.9,
        orbit: 0.35,
        on: 1,
        h: 230,
        cut: true,
        to: { orbit: 0.15, zoom: 1.7, h: 150 },
      },
      {
        at: TOPPLE + 4,
        zoom: 1.35,
        orbit: -0.3,
        on: 0.12,
        h: 220,
        rise: -140,
        cut: true,
        to: { orbit: 0.1, zoom: 1.6 },
      },
    ],
    cues: [
      [16, (q) => q.snd.ching()],
      [STAB, (q) => (q.snd.squelch(1), q.cry('foe', 'yell'))],
      ...times(TWISTS, (q, i) => {
        give(q, q.gut, 0.3 + i * 0.2);
        if (!i) q.cry('foe', 'scream');
      }),
      [
        PULL,
        (q) => {
          q.snd.whip();
          q.snd.gore();
          q.fx.blood(q.gut.x, q.gut.y, -q.dir, 50, 1, 1.4);
          q.wave(q.gut, 1);
          q.shake(16);
        },
      ],
      ...times([70, 82, 92, 101, 109, 116, 123, 129, 135, 140, 145, 150, 155], (q, i) => {
        q.snd.whoosh(i % 3 === 0);
        q.snd.squelch(0.8);
        if (i === 1) q.cry('foe', 'scream');
        if (i === 7) q.cry('foe', 'death');
        q.shake(4 + i * 0.6);
      }),
      [
        SNAP,
        (q) => {
          q.snd.whip();
          q.snd.dismember();
          erupt(q, q.gut, 0.8);
          q.fx.gore.spill(q.gut.x, q.gut.y, q.dir, 7, 1.2, [
            'liver',
            'stomach',
            'kidney',
            'lung',
            'heart',
            'kidney',
            'lung',
          ]);
        },
      ],
      [SNAP + 30, (q) => q.snd.strain()],
      [TOPPLE, (q) => (q.snd.fall(), thump(q, q.gut.x, 0.25))],
      [
        FLICK,
        (q) => {
          const at = q.own.j.tip;
          q.snd.ching();
          q.snd.gore();
          for (let i = 0; i < 5; i++) q.fx.gore.rope(at.x, at.y, 20 + i * 2, q.dir * (5 + i * 3), -4 - i * 2);
          q.fx.blood(at.x, at.y, q.dir, 50, 1, 1.2);
          q.shake(10);
        },
      ],
      [FLICK + 30, (q) => q.snd.squelch(1)],
    ],
  },
  each(q, n) {
    const { warp } = q.foe,
      empty = ramp(n, PULL + 6, SNAP),
      flat = ramp(n, SNAP + 40, TOPPLE);
    warp.turn = n < SNAP ? spin(n) : 0;
    // upright they are thin, and lying down they are low
    warp.wide = 1 - empty * 0.52 * (1 - flat);
    warp.tall = 1 - empty * 0.48 * flat;
    if (n > PULL && n < SNAP && n % 2) q.fx.blood(q.gut.x, q.gut.y, n % 4 < 2 ? 1 : -1, 5, 0.6, 1.2);
  },
  // the guts, from their belly to a spool of them on the sword
  draw(c, { own, foe, n, t }) {
    if (n < STAB + 6 || n >= FLICK) return;
    const { tip, grip } = own.j,
      belly = between(foe.j.hip, foe.j.chest, 0.4),
      wound = ramp(n, PULL + 4, SNAP),
      on = between(grip, tip, 0.8);
    if (n < SNAP) {
      const slack = n < PULL ? 10 : 16 + Math.sin(t * 0.9) * 14;
      guts(
        c,
        Array.from({ length: 14 }, (_, i) => {
          const k = i / 13,
            p = between(belly, on, k);
          return { x: p.x, y: p.y + Math.sin(k * Math.PI) * slack + Math.sin(k * 12 + t * 0.8) * 5 };
        }),
        17,
      );
    }
    if (!wound) return;
    const a = Math.atan2(tip.y - grip.y, tip.x - grip.x),
      long = 34 + wound * 56,
      fat = 14 + wound * 34;
    c.translate(on.x, on.y);
    c.rotate(a);
    guts(
      c,
      // round and round, close enough together to touch
      Array.from({ length: Math.round(12 + wound * 32) }, (_, i, all = 12 + wound * 32) => {
        const k = i / all,
          r = fat * (0.35 + 0.65 * Math.sin(k * Math.PI)),
          a = (i * Math.PI) / 2;
        return { x: (k - 0.5) * long * 2, y: Math.cos(a) * r, z: Math.sin(a) * r };
      }),
      15,
    );
  },
};

const omakase = (A: Attacks): Cut => ({
  dye: [0.5, 0.66, 0.72],
  wash: 0.6,
  kal: 0,
  act: {
    poses: [
      [22, bow, 0.25],
      [34, sheathe, 0.3],
      ...flurry(SLICES, [A.hp, A.lp, A.chp, A.ahp], 3, 3),
      [82, A.ahp.hit, 0.6],
      [94, kneel, 0.4],
      [CLICK + 6, sheathe, 0.12],
      [HEAD + 14, bow, 0.08],
      [232, pinch, 0.18],
      [BITE + 4, taste, 0.14],
      [340, bliss, 0.12],
    ],
    foe: [
      [36, LIMP, 0.3],
      [72, [-14, -30, -40, -20, 60, 40, 10, -10, -12, -24, 0, 0], 0.4],
      [CLICK, [-2, 4, 8, 6, -8, -4, 6, -2, -6, -6, 0, 0], 0.12],
    ],
    shots: [
      { at: 0, zoom: 1.2, orbit: 0.3, on: 0.3, h: 210, to: { zoom: 1.35, orbit: 0.1 } },
      { at: 18, zoom: 1.05, orbit: -0.3, on: 1, h: 150, rise: 110, cut: true, to: { rise: 40 } },
      { at: SLICES[0] - 2, zoom: 1.25, orbit: 0.3, on: 1, h: 230, cut: true, to: { orbit: -0.3, zoom: 1.4 } },
      {
        at: 72,
        zoom: 1.9,
        orbit: 0.4,
        on: 0,
        look: 'head',
        cut: true,
        ease: 0.25,
        to: { zoom: 2.3, orbit: 0.25 },
      },
      {
        at: CLICK - 12,
        zoom: 2.2,
        orbit: -0.25,
        on: 1,
        look: 'head',
        cut: true,
        ease: 0.3,
        to: { zoom: 2.4 },
      },
      { at: CLICK, zoom: 1.1, orbit: 0, on: 1, h: 210, cut: true, ease: 0.3 },
      // over the counter
      {
        at: 126,
        zoom: 1.55,
        orbit: -0.35,
        on: 1,
        h: 70,
        rise: 230,
        cut: true,
        to: { orbit: 0.3, zoom: 1.75 },
      },
      { at: HEAD - 2, zoom: 2.3, orbit: 0.2, on: 1, h: 100, rise: 40, cut: true, to: { zoom: 2.7 } },
      { at: 218, zoom: 1.5, orbit: 0.35, on: 0.12, h: 190, cut: true, to: { zoom: 1.7, orbit: 0.2 } },
      {
        at: BITE - 12,
        zoom: 2.6,
        orbit: 0.3,
        on: 0,
        look: 'head',
        cut: true,
        ease: 0.3,
        to: { zoom: 2.9, orbit: 0.15 },
      },
      { at: BITE + 22, zoom: 1.05, orbit: 0.3, on: 0.6, h: 170, rise: 70, cut: true, to: { orbit: 0 } },
    ],
    cues: [
      [12, (q) => q.snd.gong()],
      [18, (q) => q.snd.scrape()],
      [32, (q) => (q.snd.knock(), thump(q, q.gut.x, 0.1))],
      ...times(SLICES, (q, i) => {
        const y = q.gut.y - 100 + i * 26;
        q.snd.cut();
        q.fx.slash(
          q.gut.x,
          y,
          (i % 2 ? 1 : -1) * (0.2 + (i % 3) * 0.25),
          260,
          i % 2 ? '#ff1f4b' : '#ffffff',
          34,
        );
        q.fx.blood(q.gut.x, y, i % 2 ? 1 : -1, 12, 0.8, 1.4);
        q.wound({ x: q.gut.x, y }, 0.7, true);
        if (i === 1) q.cry('foe', 'scream');
        q.shake(6);
      }),
      [74, (q) => q.snd.hush(0.8)],
      [
        CLICK,
        (q) => {
          q.cry('foe', null);
          q.snd.ching();
          q.snd.dismember();
          erupt(q, q.gut, 0.7);
          q.fx.gore.spill(q.gut.x, q.gut.y, 1, 5, 1.3, ['strip', 'meat', 'bone', 'strip', 'ribs']);
          q.fx.gore.spill(q.gut.x, q.gut.y, -1, 5, 1.3, ['strip', 'meat', 'bone', 'strip', 'spine']);
          q.fx.petals(q.gut.x, -240, 60);
        },
      ],
      ...times(
        COURSE.map((_, i) => plop(i)),
        (q, i) => (i % 3 ? q.snd.squelch(0.7) : q.snd.knock(), q.shake(2)),
      ),
      [HEAD, (q) => (q.snd.knock(), q.snd.squelch(1), q.snd.gong(), q.shake(7))],
      [240, (q) => q.snd.hush(0.5)],
      [
        BITE,
        (q) => {
          const { head } = q.own.j;
          q.snd.bite();
          q.fx.blood(head.x + q.dir * 14, head.y + 12, q.dir, 16, 0.5, 1.5);
        },
      ],
      ...times([BITE + 10, BITE + 19], (q) => q.snd.strain()),
      [BITE + 34, (q) => q.snd.ching()],
    ],
  },
  set({ own, foe, n, dir }) {
    const x0 = foe.j.hip.x,
      slide = 1 - ramp(n, 8, 24),
      all = [{ id: 'board' as PropId, x: x0 + dir * slide * 1300, y: 0, z: 0 }];
    if (n < CLICK) return all;
    const { h1, head } = own.j,
      grab = ramp(n, 222, BITE - 4),
      eaten = n >= BITE;
    return [
      ...all,
      ...COURSE.flatMap(([id, x, z], i) => {
        const k = Math.min(1, Math.max(0, (n - CLICK) / (plop(i) - CLICK)));
        // the first piece is hers
        if (i === 0 && grab > 0)
          return eaten
            ? []
            : [
                {
                  id,
                  x: h1.x + dir * 66,
                  y: h1.y + 24 - (h1.y - head.y) * 0.1,
                  z: 10 + (1 - grab) * 40,
                  s: 0.7,
                },
              ];
        return [
          {
            id,
            x: x0 + dir * x * k,
            y: -58 - (1 - k) * 150 - Math.sin(k * Math.PI) * (260 + (i % 4) * 60),
            z: z * k,
            ry: (1 - k) * 9 + (i % 3) * 0.15 - 0.15,
            rx: (1 - k) * (6 + i),
            s: 0.5 + k * 0.5,
          },
        ];
      }),
      ...(grab > 0
        ? [{ id: 'sticks' as PropId, x: h1.x + dir * 34, y: h1.y + 6, z: 8, rz: dir * 0.12, s: 0.8 }]
        : []),
    ];
  },
  // and the guest of honour
  draw(c, { foe, n, dir }) {
    if (n < CLICK) return;
    const k = Math.min(1, (n - CLICK) / (HEAD - CLICK)),
      x = foe.j.hip.x - dir * 8,
      y = -98 - (1 - k) * 220 - Math.sin(k * Math.PI) * 330;
    severed(c, foe, { x, y }, (1 - k) * 11, 1.05);
    if (k < 1) return;
    // a garnish
    c.translate(x, y);
    c.strokeStyle = '#123026';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.stroke(new Path2D('M-34,38 Q-58,18 -62,-8 M-34,38 Q-40,12 -36,-6 M34,38 Q56,20 62,-4'));
    c.strokeStyle = '#7ed04a';
    c.lineWidth = 5;
    c.stroke(new Path2D('M-34,38 Q-58,18 -62,-8 M-34,38 Q-40,12 -36,-6 M34,38 Q56,20 62,-4'));
    organ(c, 'eye', { x: 46, y: 26 }, 0.8, 0.4);
  },
});

export const cuts: Cuts = (A) => ({
  first: {
    dye: [0.6, 0.7, 1],
    wash: 0.4,
    kal: 0.6,
    act: {
      poses: [],
      shots: [
        { at: 0, zoom: 1.5, orbit: 0.4, on: 0, h: 200, to: { zoom: 2.1, orbit: 0.2 } },
        { at: 30, zoom: 1.3, orbit: -0.3, on: 0.7, h: 200, cut: true, to: { orbit: -0.15 } },
        { at: 47, zoom: 1.05, orbit: 0, on: 0.5, h: 200, cut: true, ease: 0.4 },
        { at: 60, zoom: 1.7, orbit: 0.4, on: 1, h: 230, cut: true, to: { orbit: -0.35, zoom: 1.95 } },
        { at: 92, zoom: 2.2, orbit: 0.25, on: 1, look: 'head', cut: true, ease: 0.3, to: { zoom: 2.6 } },
        { at: 110, zoom: 1.6, orbit: -0.35, on: 0, h: 230, cut: true, to: { zoom: 1.8, orbit: -0.2 } },
        { at: 130, zoom: 1.05, orbit: 0.1, on: 0.6, h: 210, cut: true, ease: 0.3 },
        {
          at: 214,
          zoom: 1.5,
          orbit: 0.35,
          on: 0,
          h: 230,
          rise: -110,
          cut: true,
          to: { orbit: 0.05, zoom: 1.7 },
        },
      ],
      cues: [
        [20, (q) => q.snd.hush(0.4)],
        [58, (q) => q.cry('foe', 'scream')],
        [112, (q) => (q.snd.hush(0.3), q.snd.ching())],
        [132, (q) => q.snd.cut()],
      ],
    },
  },
  second: unravelled,
  secret: omakase(A),
});
