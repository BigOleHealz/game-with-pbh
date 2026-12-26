// UNRAVELLED: she finds a loose end, and pulls. They spin until there is nothing left to wind.
// OMAKASE: the chef decides.
import type { Encore, Fatality } from '../moves.ts';
import type { Pose } from '../poses.ts';
import { between, build, flurry, LIMP, type Cut, snaps } from '../ultimates/show.ts';
import type { Layer } from '../audio.ts';
import type { PropId } from '../world/props.ts';
import type { Cuts } from './index.ts';
import { Bouquet, RIM, STEMS } from './bouquet.ts';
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
  ['nigiri', -262, 66],
  ['maki', -172, 72],
  ['gunkan', -92, 72],
  ['nigiri', 88, 66],
  ['maki', 180, 72],
  ['nigiri', 268, 66],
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

const lunge: Pose = [8, -8, 74, 86, 66, 98, -44, -60, 56, -4, 0, 92],
  back: Pose = [2, -6, -40, 30, 70, 100, -30, -46, 30, -4, 0, 96],
  twist: Pose = [4, -4, 78, 96, 72, 108, -42, -58, 50, -6, 0, 108],
  tow: Pose = [-22, -4, 60, 96, 40, 100, -30, -28, 48, 14, 0, 84],
  tow2: Pose = [-28, -2, 74, 112, 54, 116, -36, -36, 40, 10, 0, 98],
  flick: Pose = [2, -14, 66, 74, 14, 30, -14, -14, 14, 0, 0, 52],
  over: Pose = [-8, -14, 150, 176, 10, 40, -22, -34, 26, -4, 0, 190],
  spun: Pose = [2, -20, 78, 92, -80, -94, 6, -6, -6, -10, 0, 0],
  spun2: Pose = [-4, -10, 104, 120, -110, -126, 10, -4, -10, -16, 0, 0],
  pierced: Pose = [26, 14, 50, 90, 40, 86, 12, -14, -14, -34, 0, 0],
  bow: Pose = [54, 24, 10, 20, 16, 24, -10, -8, 8, -2, 0, 236],
  kneel: Pose = [40, -14, 20, -28, 44, -10, -44, -70, 70, -16, 0, 262],
  sheathe: Pose = [6, 10, -30, 20, 70, 96, -14, -14, 14, 0, 0, 236],
  pinch: Pose = [30, 6, 58, 74, 0, 20, -24, -34, 34, -6, 0, 236],
  taste: Pose = [-4, 4, 55, 150, 0, 20, -12, -12, 12, 0, 0, 236],
  bliss: Pose = [-10, -22, 40, 130, -10, 10, -10, -8, 10, 0, 0, 236];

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
    // winding wool is close work
    faces: [
      [STAB - 4, 'cool'],
      [TWISTS[2] + 6, 'strain'],
      [PULL + 40, 'smug'],
      [SNAP - 26, 'cool'],
      [SNAP + 14, 'strain'],
      [FLICK - 4, 'cool'],
      [FLICK + 10, 'strain'],
      [330, 'smug'],
    ],
    foeFaces: [
      [14, null],
      [STAB, 'terror'],
      [TWISTS[0], null],
      [SNAP, 'terror'],
    ],
    sheathe: [[FLICK + 26, FLICK + 46]],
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
        zoom: 3.6,
        orbit: 0.25,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.9, roll: -0.1 },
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
      [14, (q) => q.snd.play([['slide', 0.6]])],
      [
        STAB,
        (q) => {
          q.blow('blade', 0.55, [
            ['stab', 1],
            ['slice', 0.4],
            ['shred', 0.45, 0.01],
          ]);
          q.cry('foe', 'gasp');
        },
      ],
      snaps(TWISTS[0], 'ribs', { force: 0.8 }),
      ...times(TWISTS, (q, i) => {
        // steel turning between ribs
        give(q, q.gut, 0.3 + i * 0.2, [
          ['squish', 0.8],
          ['grind', 0.4 + i * 0.2],
          ['slide', 0.2],
        ]);
        if (i === 1) q.cry('foe', 'scream');
      }),
      [
        PULL,
        (q) => {
          q.blow('flesh', 0.7, [
            ['lash', 0.7],
            ['slurp', 1],
            ['gush', 0.6, 0.05],
          ]);
          q.fx.blood(q.gut.x, q.gut.y, -q.dir, 50, 1, 1.4);
          q.wave(q.gut, 1);
        },
      ],
      // round and round, faster and faster
      ...times([70, 82, 92, 101, 109, 116, 123, 129, 135, 140, 145, 150, 155], (q, i) => {
        q.blow('flesh', 0.12 + i * 0.012, [
          [i % 3 ? 'whoosh' : 'heave', 0.2 + i * 0.02],
          [i % 2 ? 'slurp' : 'squish', 0.4 + i * 0.03],
          ...(i > 7 ? [['stretch', 0.15 + i * 0.03] as Layer] : []),
        ]);
        if (i === 1) q.cry('foe', 'shriek');
        if (i === 7) q.cry('foe', 'gurgle');
      }),
      build(124, SNAP),
      [
        SNAP,
        (q) => {
          q.cry('foe', null);
          q.blow('flesh', 1, [
            ['lash', 1],
            ['pop', 0.9],
            ['rip', 0.9, 0.01],
            ['sub', 1],
            ['splat', 0.9, 0.06],
          ]);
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
      // nothing in there any more but air
      ...times([SNAP + 24, SNAP + 40], (q) => q.snd.play([['cloth', 0.6]])),
      [
        TOPPLE,
        (q) => {
          q.blow('cloth', 0.6, [
            ['cloth', 1],
            ['squish', 0.6],
            ['thud', 0.3],
          ]);
          thump(q, q.gut.x, 0.25);
        },
      ],
      [
        FLICK,
        (q) => {
          const at = q.own.j.tip;
          q.blow(
            'flesh',
            0.5,
            [
              ['whoosh', 0.5],
              ['slurp', 0.7],
              ['splat', 0.9, 0.04],
            ],
            at,
          );
          for (let i = 0; i < 5; i++) q.fx.gore.rope(at.x, at.y, 20 + i * 2, q.dir * (5 + i * 3), -4 - i * 2);
          q.fx.blood(at.x, at.y, q.dir, 50, 1, 1.2);
        },
      ],
      [FLICK + 30, (q) => q.snd.play([['drip', 0.6]])],
      [FLICK + 46, (q) => q.snd.play([['click', 0.7]])],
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
    faces: [
      [SLICES[0] - 2, 'cool'],
      [80, 'strain'],
      [BITE - 14, 'cool'],
      // open wide
      [BITE + 1, 'yawn'],
      [BITE + 12, 'cool'],
      [BITE + 56, 'asleep'],
      [340, 'smug'],
    ],
    foeFaces: [
      [18, null],
      [SLICES[0], 'terror'],
      [72, null],
      [CLICK - 8, 'cool'],
      [CLICK, 'terror'],
    ],
    sheathe: [[80, CLICK]],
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
        at: CLICK - 14,
        zoom: 3.6,
        orbit: 0.2,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.9 },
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
        to: { zoom: 3.4, orbit: 0.15 },
      },
      { at: BITE + 22, zoom: 1.05, orbit: 0.3, on: 0.6, h: 170, rise: 70, cut: true, to: { orbit: 0 } },
    ],
    cues: [
      [12, (q) => q.snd.gong()],
      [18, (q) => (q.snd.play([['drag', 0.7]]), q.cry('foe', 'plea'))],
      [
        32,
        (q) => {
          q.blow(
            'wood',
            0.4,
            [
              ['wood', 0.7],
              ['thud', 0.8],
              ['fall', 0.5],
            ],
            { x: q.gut.x, y: -50 },
          );
          thump(q, q.gut.x, 0.1);
        },
      ],
      ...times(SLICES, (q, i) => {
        const y = q.gut.y - 100 + i * 26;
        // through them, and on to the board
        q.blow(
          'blade',
          0.26 + i * 0.02,
          [
            [i % 3 === 2 ? 'cleave' : 'slice', 0.75],
            [i % 2 ? 'wet' : 'squish', 0.4, 0.01],
            ['wood', 0.3, 0.025],
          ],
          { x: q.gut.x, y },
        );
        q.fx.slash(
          q.gut.x,
          y,
          (i % 2 ? 1 : -1) * (0.2 + (i % 3) * 0.25),
          260,
          i % 2 ? '#ff1f4b' : '#ffffff',
          34,
        );
        q.wound({ x: q.gut.x, y }, 0.7, true);
        if (i === 1) q.cry('foe', 'scream');
      }),
      // it takes them a moment
      build(72, CLICK),
      [84, (q) => q.cry('foe', 'gasp')],
      [CLICK - 20, (q) => q.snd.play([['slide', 0.7]])],
      [
        CLICK,
        (q) => {
          q.cry('foe', null);
          q.blow('blade', 1, [
            ['click', 1],
            ['cleave', 0.8, 0.02],
            ['squish', 1, 0.03],
            ['sub', 1],
            ['splat', 0.9, 0.08],
          ]);
          erupt(q, q.gut, 0.7);
          q.fx.gore.spill(q.gut.x, q.gut.y, 1, 5, 1.3, ['strip', 'meat', 'bone', 'strip', 'ribs']);
          q.fx.gore.spill(q.gut.x, q.gut.y, -1, 5, 1.3, ['strip', 'meat', 'bone', 'strip', 'spine']);
          q.fx.petals(q.gut.x, -240, 60);
        },
      ],
      ...times(
        COURSE.map((_, i) => plop(i)),
        (q, i) => {
          q.snd.play([
            [i % 3 ? 'wet' : 'squish', 0.6],
            ['wood', 0.2],
          ]);
          q.shake(2);
        },
      ),
      [
        HEAD,
        (q) => {
          q.blow(
            'bone',
            0.4,
            [
              ['skull', 0.9],
              ['wood', 0.5],
              ['squish', 0.6, 0.02],
            ],
            { x: q.gut.x, y: -70 },
          );
          q.snd.gong();
        },
      ],
      ...times([224, 232], (q) => q.snd.play([['click', 0.2]])),
      [240, (q) => q.snd.hush(0.5)],
      [
        BITE,
        (q) => {
          const { head } = q.own.j;
          q.snd.play([['chew', 0.9]]);
          q.fx.blood(head.x + q.dir * 14, head.y + 12, q.dir, 16, 0.5, 1.5);
        },
      ],
      [BITE + 44, (q) => q.snd.play([['gulp', 0.7]])],
      [BITE + 58, (q) => q.snd.ching()],
    ],
  },
  set({ own, foe, n, dir }) {
    const x0 = foe.j.hip.x,
      slide = 1 - ramp(n, 8, 24),
      all = [{ id: 'board' as PropId, x: x0 + dir * slide * 1300, y: 0, z: 0 }];
    if (n < CLICK) return all;
    const { h1, head } = own.j,
      grab = ramp(n, 222, BITE - 4),
      eaten = n >= BITE,
      // the sticks point at the board, and then at her mouth. Angles go up from the way she faces
      to = Math.atan2(h1.y - head.y - 12, (head.x + dir * 14 - h1.x) * dir),
      a = -0.12 + (to + 0.12) * ramp(n, 238, BITE - 8),
      held = (r: number) => ({ x: h1.x + dir * Math.cos(a) * r, y: h1.y - Math.sin(a) * r });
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
                  x: held(52).x,
                  y: held(52).y + 12,
                  z: 10 + (1 - grab) * 40,
                  s: 0.5,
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
        ? [{ id: 'sticks' as PropId, ...held(22), z: 8, rz: dir > 0 ? a : Math.PI - a, s: 0.45 }]
        : []),
    ];
  },
  // and the guest of honour
  draw(c, { foe, n, dir }) {
    if (n < CLICK) return;
    const k = Math.min(1, (n - CLICK) / (HEAD - CLICK)),
      x = foe.j.hip.x - dir * 8,
      y = (foe.look.actor ? -88 : -98) - (1 - k) * 220 - Math.sin(k * Math.PI) * 330;
    severed(c, foe, { x, y, z: 30 }, (1 - k) * 11, 1.15);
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

/** When the vase comes, when each stem goes into it, when she puts one of them right, and how wrong that was. */
const VASE = 170,
  STEM = (i: number) => (i < 5 ? 186 + i * 8 : 228),
  NUDGE = 270,
  OFF = 0.42;
let bouquet: Bouquet | null = null;
const vigil: Pose = [2, 16, -22, 14, 40, 74, -10, -8, 10, 0, 0, 236],
  study: Pose = [10, 14, 16, 128, -10, 60, -12, -14, 14, -2, 0, 236],
  tweak: Pose = [24, 4, 82, 96, -20, 20, -30, -40, 36, -6, 0, 236];

export const cuts: Cuts = (A) => ({
  first: {
    dye: [0.6, 0.7, 1],
    wash: 0.4,
    kal: 0.6,
    keeps: true,
    act: {
      // nothing to see here, until everything is in the vase
      poses: [
        [46, A.fsp.wind, 0.5],
        [104, A.fsp.hit, 0.8],
        [180, sheathe, 0.12],
        [236, vigil, 0.1],
        [NUDGE - 6, study, 0.16],
        [NUDGE + 16, tweak, 0.25],
        [NUDGE + 34, study, 0.14],
        [400, bow, 0.09],
      ],
      // she hardly notices
      faces: [
        [52, 'cool'],
        [90, 'strain'],
        [NUDGE - 6, 'cool'],
        [NUDGE + 16, 'strain'],
        [400, 'smug'],
      ],
      // over so soon that they feel for a wound, find none, and are pleased with themselves
      foe: [
        [47, [-14, -26, 40, 130, 50, 140, -20, -40, 26, -10, 0, 0], 0.4],
        [112, LIMP, 0.2],
        [122, [8, 22, 44, 128, 30, 112, -10, -18, 12, -4, 0, 0], 0.3],
        [131, [-4, -12, 30, 60, 26, 56, -10, -16, 12, -2, 0, 0], 0.25],
      ],
      foeFaces: [
        [28, null],
        [56, 'terror'],
        [112, null],
        [122, 'cool'],
        [132, 'smug'],
      ],
      // it comes out for one stroke, and goes back for the other
      sheathe: [
        [4, 26, 45],
        [104, 132],
      ],
      shots: [
        { at: 0, zoom: 1.5, orbit: 0.4, on: 0, h: 200, to: { zoom: 2.1, orbit: 0.2 } },
        { at: 30, zoom: 1.3, orbit: -0.3, on: 0.7, h: 200, cut: true, to: { orbit: -0.15 } },
        { at: 47, zoom: 1.05, orbit: 0, on: 0.5, h: 200, cut: true, ease: 0.4 },
        { at: 60, zoom: 1.7, orbit: 0.4, on: 1, h: 230, cut: true, to: { orbit: -0.35, zoom: 1.95 } },
        {
          at: 90,
          zoom: 2.6,
          orbit: 0.4,
          on: 0,
          look: 'belly',
          h: -10,
          cut: true,
          ease: 0.3,
          to: { zoom: 4.6, orbit: 0.3 },
        },
        {
          at: 113,
          zoom: 3.6,
          orbit: 0.2,
          on: 1,
          look: 'head',
          h: -8,
          cut: true,
          ease: 0.5,
          to: { zoom: 3.8 },
        },
        { at: 131, zoom: 1.15, orbit: 0.1, on: 0.8, h: 230, cut: true, ease: 0.3 },
        // up they go
        {
          at: 150,
          zoom: 0.95,
          orbit: -0.2,
          on: 0.9,
          h: 300,
          rise: -120,
          cut: true,
          ease: 0.4,
          to: { orbit: 0.15 },
        },
        { at: VASE - 5, zoom: 2, orbit: 0.25, on: 1, h: 80, cut: true, ease: 0.4, to: { zoom: 2.15 } },
        {
          at: STEM(0) - 6,
          zoom: 1.05,
          orbit: -0.1,
          on: 0.9,
          h: 250,
          cut: true,
          ease: 0.4,
          to: { zoom: 1.35, h: 210 },
        },
        { at: STEM(3) - 5, zoom: 1.6, orbit: 0.4, on: 1, h: 190, cut: true, ease: 0.4, to: { orbit: 0.15 } },
        { at: 236, zoom: 1.35, orbit: -0.2, on: 0.7, h: 200, cut: true, ease: 0.4, to: { zoom: 1.5 } },
        { at: NUDGE - 8, zoom: 2.4, orbit: 0.2, on: 0.75, h: 185, cut: true, ease: 0.4, to: { zoom: 2.6 } },
        {
          at: NUDGE + 22,
          zoom: 1.75,
          orbit: 0.35,
          on: 0.9,
          h: 190,
          rise: -70,
          cut: true,
          ease: 0.4,
          to: { orbit: -0.05, zoom: 1.45 },
        },
      ],
      cues: [
        build(18, 46),
        [47, (q) => q.cry('foe', 'gasp')],
        // the same sword, but never the same cut
        ...times(
          Array.from({ length: 14 }, (_, i) => 56 + i * 4),
          (q, i) => {
            q.blow('blade', 0.2 + i * 0.012, [
              [i % 4 === 3 ? 'cleave' : 'slice', 0.5 + i * 0.02],
              [i % 2 ? 'wet' : 'squish', 0.3 + i * 0.02, 0.012],
              ...(i % 3 === 0 ? [['shred', 0.4] as Layer] : []),
              ...(i % 5 === 4 ? [['crack', 0.5, 0.01] as Layer] : []),
            ]);
            if (i === 2) q.cry('foe', 'yell');
            if (i === 6) q.cry('foe', 'shriek');
          },
        ),
        [111, (q) => (q.snd.hush(0.35), q.snd.play([['slide', 0.8]]))],
        [
          132,
          (q) =>
            q.blow('blade', 1, [
              ['click', 0.9],
              ['cleave', 1],
              ['shred', 0.8, 0.01],
              ['sub', 1],
              ['splat', 1, 0.08],
            ]),
        ],
        ...times(
          Array.from({ length: 206 }, (_, i) => 133 + i),
          (q, i) => {
            if (!i) bouquet = Bouquet.of(q.fx.gore.pieces, q.foe.j.hip.x);
            bouquet?.pose(133 + i, 148, STEM, OFF * (1 - ramp(133 + i, NUDGE, NUDGE + 3)));
          },
        ),
        [
          148,
          (q) => (
            q.snd.play([
              ['whoosh', 1],
              ['rip', 0.8],
            ]),
            q.fx.petals(q.gut.x, -200, 60)
          ),
        ],
        [
          VASE,
          (q) => {
            q.blow(
              'stone',
              0.4,
              [
                ['clink', 1],
                ['thud', 0.9],
                ['drag', 0.4, 0.03],
              ],
              { x: q.gut.x, y: -10 },
            );
            thump(q, q.gut.x, 0.3);
          },
        ],
        ...times(
          Array.from({ length: STEMS }, (_, i) => STEM(i)),
          (q, i) => {
            const at = { x: q.gut.x, y: -RIM };
            q.blow(
              'flesh',
              0.3 + i * 0.06,
              [
                ['whoosh', 0.4],
                [i % 2 ? 'squish' : 'splat', 0.9],
                [i % 2 ? 'clink' : 'crunch', 0.6, 0.01],
                ['slurp', 0.3 + i * 0.08, 0.05],
              ],
              at,
            );
            for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 12, 0.8, 1.5);
            q.fx.gore.spill(at.x, at.y, i % 2 ? 1 : -1, 1, 0.7, ['strip', 'eye', 'meat', 'liver']);
            if (i === STEMS - 1) q.fx.petals(at.x, -300, 80);
          },
        ),
        [237, (q) => q.snd.play([['whoosh', 0.5]])],
        // no. A little to the left
        [
          NUDGE,
          (q) =>
            q.blow(
              'bone',
              0.3,
              [
                ['crack', 1],
                ['squish', 0.7, 0.02],
              ],
              { x: q.gut.x + q.dir * 70, y: -160 },
            ),
        ],
        [NUDGE + 30, (q) => (q.snd.ching(), q.fx.petals(q.gut.x, -300, 60))],
        [NUDGE + 36, (q) => q.snd.play([['drip', 0.5]])],
      ],
    },
    set({ n }) {
      if (n < VASE - 8 || !bouquet) return [];
      // it comes down out of nowhere, and rocks
      const up = (1 - ramp(n, VASE - 8, VASE)) * 700,
        rock = n < VASE ? 0 : Math.sin((n - VASE) * 0.7) * 0.1 * Math.exp(-(n - VASE) * 0.12);
      return [{ id: 'vase', x: bouquet.x, y: -up, z: 10, rz: rock }];
    },
  },
  second: unravelled,
  secret: omakase(A),
});
