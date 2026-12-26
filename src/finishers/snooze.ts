// BEDTIME: he orders a bed. It comes from a long way up.
// SLEEPING BAG: they are warm, they are the right size, and they have a zip now.
import type { Encore, Fatality } from '../moves.ts';
import { CROUCH, type Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import {
  between,
  build,
  FLOORED,
  LIMP,
  palm,
  dozing,
  STANCE,
  type Cut,
  type Prop,
  snaps,
} from '../ultimates/show.ts';
import type { Placed } from '../world/props.ts';
import type { Cuts } from './index.ts';
import type { C2 } from '../rig.ts';
import type { Place } from '../shown.ts';
import { erupt, neck, organ, ramp, sinew, thump, times } from './kit.ts';

const LANDS = 78,
  HOPS = [132, 150, 168],
  TUCKED = 192,
  /** Someone is not quite done: a hand comes up, pats him, and is dealt with like any alarm. */
  UP = 222,
  PATS = [246, 256, 266],
  SWAT = 280,
  /** The top of the covers. */
  TOP = -146;
const DOWN = 30,
  ZIP = [54, 92],
  SCOOPS = [108, 120, 131, 141],
  IN = 176,
  /** Even the bag has nodded off. */
  HARMONY = 246;

export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'BEDTIME',
    room: [300, 300],
    own: [
      { at: 0, x: -112 },
      { at: 16, x: -112 },
      { at: 44, x: -285 },
      { at: 112, x: -285 },
      { at: 122, x: -120, y: -330 },
      { at: HOPS[0], x: 40, y: TOP, slam: true },
      { at: 141, x: 60, y: TOP - 190 },
      { at: HOPS[1], x: 30, y: TOP, slam: true },
      { at: 159, x: 20, y: TOP - 230 },
      { at: HOPS[2], x: 40, y: TOP, slam: true },
      { at: 179, x: 30, y: TOP - 120 },
      { at: TUCKED, x: -20, y: TOP + 20, slam: true },
    ],
    foe: [{ at: 0, x: 0 }],
    hits: [],
    kill: { at: LANDS, style: 'flat', stop: 18 },
    end: 318,
    stay: true,
  },
  secret: {
    name: 'SLEEPING BAG',
    room: [260, 260],
    own: [
      { at: 0, x: -104 },
      { at: 20, x: -96 },
      { at: 46, x: -34 },
      { at: 150, x: -34 },
      { at: 164, x: 60, y: -120 },
      { at: IN, x: 48, y: -54, slam: true },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: 16, x: 0 },
      { at: DOWN, x: 40, rot: -90, slam: true },
    ],
    hits: [{ at: 16, dmg: 4, y: -270, gore: 2, kind: 'blunt', stop: 5 }],
    kill: { at: ZIP[1], style: 'stays', stop: 10 },
    end: 318,
    stay: true,
  },
};

const slump: Pose = [10, 30, -4, 6, 8, 16, -12, -22, 14, -4, 0, 0],
  yawn: Pose = [-12, -34, 60, 170, 146, 222, -12, -10, 12, 2, 0, 0],
  order: Pose = [-6, -30, 158, 172, 10, 40, -14, -14, 16, 2, 0, 0],
  wait: Pose = [-2, 6, 30, 100, 34, 104, -12, -14, 16, -2, 0, 0],
  leap: Pose = [16, -10, 150, 170, 140, 160, 50, -50, 70, -30, 0, 0],
  bounce: Pose = [-4, -20, 160, 180, 150, 170, 40, -40, 50, -50, 0, 0],
  swat: Pose = [-4, 16, 172, 250, 150, 170, 12, -10, 46, -40, -88, 0],
  swatted: Pose = [-4, 10, 172, 250, 60, 50, 12, -10, 46, -40, -88, 0],
  land: Pose = [20, 4, 60, 90, 60, 90, ...CROUCH, 0, 0],
  /** On his back, one hand behind his head. */
  asleep: Pose = [-4, 16, 172, 250, 14, 24, 12, -10, 46, -40, -88, 0],
  /** Straight as a sausage, with both arms inside. */
  tucked: Pose = [-4, 14, 8, 16, 2, 12, 4, -6, 10, -8, -88, 0],
  shove: Pose = [30, -6, 92, 88, 84, 90, ...STANCE, 0, 0],
  kneel: Pose = [44, 10, 40, 30, 30, 50, ...CROUCH, 0, 0],
  tug: Pose = [30, 6, 10, 60, 30, 50, ...CROUCH, 0, 0],
  dig: Pose = [60, 16, 30, 14, 34, 20, ...CROUCH, 0, 0],
  toss: Pose = [-10, -10, -120, -160, -100, -140, ...CROUCH, 0, 0],
  nodding: Pose = [4, 24, 120, 220, 10, 40, ...CROUCH, 0, 0];

/** The arm of whoever is under the bed: shoulder, elbow, and hand. */
function grope({ own, foe, dir }: Pick<Prop, 'own' | 'foe' | 'dir'>, n: number) {
  const up = ramp(n, UP, PATS[0] - 4),
    pat = PATS.reduce((k, at) => k + (Math.abs(n - at) < 5 ? Math.cos(((n - at) / 5) * 1.57) : 0), 0),
    limp = ramp(n, SWAT, SWAT + 8),
    over = own.j.head,
    x = over.x + dir * 82;
  return [
    { x, y: -8, z: 138 },
    { x: x + dir * 34 * up, y: -20 - 262 * up + limp * 120, z: 142 },
    {
      x: x + (over.x + dir * 16 - x) * up * (1 - limp),
      y: -20 - (-over.y + 34 - 20) * up + pat * 22 + limp * (-over.y - 20),
      z: 150 - 90 * up * (1 - limp),
    },
  ];
}
/** Bare muscle over bone, with a hand. */
function arm(c: C2, [a, b, d]: ReturnType<typeof grope>) {
  const along = (p: Required<Place>, q: Required<Place>) => {
    const dx = q.x - p.x,
      dy = q.y - p.y,
      long = Math.hypot(dx, dy) || 1;
    return (k: number, side: number, z = 0) => ({
      x: p.x + dx * k - (dy / long) * side,
      y: p.y + dy * k + (dx / long) * side,
      z: p.z + (q.z - p.z) * k + z,
    });
  };
  // two muscles lie against each other along each bone, and thin out into the joints
  for (const [p, q, w] of [
    [a, b, 17],
    [b, d, 14],
  ] as const) {
    const on = along(p, q);
    for (const [s, z] of [
      [-1, 0.2],
      [1, -0.2],
    ])
      sinew(
        c,
        [
          on(0, s * 3, z * 3),
          on(0.3, s * w * 0.42, z * w * 0.42),
          on(0.66, s * w * 0.34, z * w * 0.34),
          on(1, s * 2, z * 2),
        ],
        w,
      );
  }
  // the end of the bone sticks out at the elbow
  organ(c, 'bone', { x: b.x, y: b.y - 5, z: b.z + 4 }, 0.6, Math.atan2(b.y - a.y, b.x - a.x));
  const reach = Math.hypot(d.x - b.x, d.y - b.y) || 1,
    hand = along(b, d),
    /** Past the wrist by this much. */
    past = (far: number, side: number, z: number, down = 0) => {
      const at = hand(1 + far / reach, side, z);
      return { ...at, y: at.y + down };
    };
  for (const s of [-1, 1]) sinew(c, [past(-6, s * 2, 0), past(8, s * 5, 1), past(20, s * 6, 0)], 14);
  for (let i = 0; i < 4; i++) {
    const s = (i - 1.5) * 6,
      long = i === 0 || i === 3 ? 0.84 : 1;
    sinew(c, [past(14, s, 0), past(20 + 13 * long, s * 1.25, 3), past(20 + 30 * long, s * 1.4, 0, 5)], 6.5);
  }
  sinew(c, [past(2, 8, 2), past(12, 17, 5), past(24, 21, 4, 3)], 7);
}

const bedtime: Cut = {
  dye: [0.6, 0.55, 1.05],
  wash: 0.6,
  kal: 0,
  act: {
    poses: [
      [18, yawn, 0.16],
      [44, slump, 0.12],
      [LANDS - 10, order, 0.2],
      [LANDS + 24, wait, 0.2],
      [112, yawn, 0.14],
      [HOPS[0] - 2, leap, 0.35],
      ...HOPS.flatMap((at): [number, Pose, number][] => [
        [at + 3, land, 0.6],
        [at + 14, bounce, 0.4],
      ]),
      [SWAT - 12, asleep, 0.3],
      [SWAT - 3, swat, 0.4],
      [SWAT + 12, swatted, 0.8],
      [340, asleep, 0.12],
    ],
    foe: [
      [52, LIMP, 0.2],
      [LANDS, [-24, -54, 60, 100, 70, 120, 14, -6, -16, -34, 0, 0], 0.2],
    ],
    faces: [
      [20, 'yawn'],
      [100, 'cool'],
      [114, 'yawn'],
      [TUCKED - 6, 'smug'],
      [9999, 'asleep'],
    ],
    foeFaces: [
      [50, null],
      [LANDS, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.7, orbit: 0.35, on: 0, h: 260, to: { zoom: 1.9, orbit: 0.15 } },
      { at: 24, zoom: 1.1, orbit: -0.3, on: 0.5, h: 210, cut: true, to: { orbit: -0.1 } },
      // up there
      { at: 50, zoom: 1.2, orbit: 0.3, on: 1, h: 420, rise: -380, cut: true, to: { h: 520, zoom: 1.3 } },
      {
        at: LANDS - 14,
        zoom: 3.6,
        orbit: 0.35,
        on: 1,
        look: 'head',
        h: -6,
        cut: true,
        ease: 0.5,
        to: { zoom: 4.4 },
      },
      { at: LANDS - 3, zoom: 1.05, orbit: 0.2, on: 0.8, h: 180, rise: -90, cut: true, ease: 0.4 },
      {
        at: 108,
        zoom: 1.1,
        orbit: -0.35,
        on: 0.7,
        h: 230,
        rise: 90,
        cut: true,
        to: { orbit: 0.05, zoom: 1.2 },
      },
      {
        at: HOPS[0] - 8,
        zoom: 0.95,
        orbit: 0.4,
        on: 1,
        h: 330,
        cut: true,
        to: { orbit: 0.2, zoom: 1 },
      },
      {
        at: 186,
        zoom: 1.35,
        orbit: 0.4,
        on: 0.5,
        h: 150,
        rise: 130,
        cut: true,
        to: { orbit: 0.1, zoom: 1.6 },
      },
      // under the bed
      { at: UP - 4, zoom: 1.9, orbit: 0.35, on: 0.7, h: 80, rise: -30, cut: true, to: { h: 170, zoom: 1.7 } },
      {
        at: PATS[0] - 5,
        rise: 130,
        zoom: 2.1,
        orbit: 0.2,
        on: 0,
        look: 'head',
        h: -14,
        ahead: 40,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.8 },
      },
      {
        at: SWAT - 5,
        zoom: 1.5,
        orbit: 0.3,
        on: 0.5,
        h: 150,
        rise: 60,
        cut: true,
        ease: 0.3,
        to: { orbit: 0, zoom: 1.8 },
      },
    ],
    cues: [
      [10, (q) => q.cry('own', 'grunt')],
      [46, (q) => (q.snd.whistle(), q.cry('foe', 'gasp'))],
      [52, (q) => q.snd.drop(0.45)],
      [LANDS - 18, (q) => q.cry('foe', 'scream')],
      [
        LANDS,
        (q) => {
          const x = q.foe.j.hip.x;
          q.cry('foe', null);
          q.blow(
            'stone',
            1,
            [
              ['shatter', 0.8],
              ['springs', 1],
              ['crunch', 1],
              ['sub', 1],
              ['splat', 1, 0.04],
            ],
            { x, y: -20 },
          );
          for (const s of [1, -1]) {
            // out from under both ends
            q.fx.burst(x + s * 230, -24, s, 420);
            q.fx.blood(x + s * 230, -24, s, 90, 1.6, 0.7);
            q.fx.gore.spill(x + s * 230, -24, s, 8, 1.5, [
              'eye',
              'liver',
              'strip',
              'tooth',
              'ribs',
              'meat',
              'kidney',
              'spine',
            ]);
            q.fx.gutSpill(x + s * 220, -20, s, 2);
          }
          q.fx.splatLens(9, 1.3);
          thump(q, x, 1);
          q.wave({ x, y: -60 }, 2);
        },
      ],
      [96, (q) => q.snd.hush(0.6)],
      [
        HOPS[0] - 18,
        (q) =>
          q.snd.play([
            ['whoosh', 0.6],
            ['cloth', 0.5],
          ]),
      ],
      ...times(HOPS, (q, i) => {
        const x = q.foe.j.hip.x;
        q.blow(
          'flesh',
          0.4 + i * 0.08,
          [
            ['springs', 1],
            ['cloth', 0.5],
            [(['crunch', 'pop', 'skull'] as const)[i], 0.7, 0.01],
            ['squish', 1, 0.03],
          ],
          { x, y: -20 },
        );
        for (const s of [1, -1]) {
          q.fx.blood(x + s * 235, -20, s, 34, 1.1, 0.8);
          q.fx.gore.spill(x + s * 235, -20, s, 3, 1.1, ['meat', 'strip', 'eye', 'tooth', 'kidney']);
        }
        thump(q, x, 0.35 + i * 0.12);
      }),
      [
        TUCKED,
        (q) =>
          q.blow('cloth', 0.8, [
            ['cloth', 1],
            ['springs', 0.6],
            ['wet', 0.4, 0.05],
          ]),
      ],
      [TUCKED + 10, (q) => q.snd.play([['cloth', 0.7]])],
      [UP, (q) => q.snd.play([['squish', 0.7]])],
      ...times(PATS, (q) => q.snd.play([['wet', 0.4]])),
      [
        SWAT,
        (q) => {
          const at = grope(q, SWAT)[2];
          q.blow(
            'bone',
            0.5,
            [
              ['smack', 0.9],
              ['snap', 0.8, 0.01],
              ['springs', 0.5],
            ],
            at,
          );
          q.fx.blood(at.x, at.y, q.dir, 16, 0.8, 1.2);
          q.fx.gore.spill(at.x, at.y, q.dir, 3, 0.9, ['bone', 'strip']);
        },
      ],
      ...times([212, 306], (q) => q.snd.snore()),
    ],
  },
  set({ own, foe, n, t }): Placed[] {
    if (n < 50) return [];
    const k = Math.min(1, (n - 50) / (LANDS - 50)),
      bump = [LANDS, ...HOPS].reduce(
        (h, at) => h + (n > at && n < at + 12 ? Math.sin(((n - at) / 12) * Math.PI) * 16 : 0),
        0,
      );
    return [
      { id: 'bed', x: foe.j.hip.x, y: -(1 - k * k) * 1700 - bump, rz: (1 - k) * 0.5, z: 0 },
      ...(n > TUCKED + 8 ? dozing(own.j.head, t) : []),
    ];
  },
  draw(c, { own, foe, n, dir }) {
    if (n > UP) arm(c, grope({ own, foe, dir }, n));
  },
};

const zipped = (n: number) => Math.min(1, Math.max(0, (n - ZIP[0]) / (ZIP[1] - ZIP[0])));

const sleepingBag: Cut = {
  dye: [0.62, 0.5, 1.05],
  wash: 0.6,
  kal: 0,
  act: {
    poses: [
      [12, slump, 0.2],
      [26, shove, 0.7],
      [48, slump, 0.16],
      [ZIP[0], kneel, 0.25],
      [ZIP[1] + 4, tug, 0.06],
      ...SCOOPS.flatMap((at): [number, Pose, number][] => [
        [at - 3, dig, 0.45],
        [at + 5, toss, 0.7],
      ]),
      [156, nodding, 0.16],
      [IN - 6, leap, 0.25],
      [340, tucked, 0.35],
    ],
    foe: [
      [18, LIMP, 0.3],
      [ZIP[0], FLOORED, 0.3],
      ...Array.from({ length: 5 }, (_, i): [number, Pose, number] => [
        ZIP[0] + 8 + i * 8,
        i % 2 ? FLOORED : [-14, -40, 110, 140, 60, 100, 50, -30, -10, -40, 0, 0],
        0.35,
      ]),
      [340, FLOORED, 0.2],
    ],
    faces: [
      [14, 'yawn'],
      [ZIP[0], 'cool'],
      [150, 'strain'],
      [IN, 'yawn'],
      [9999, 'asleep'],
    ],
    foeFaces: [
      [16, 'terror'],
      [ZIP[0] - 6, null],
      [ZIP[1], 'terror'],
      [HARMONY - 6, 'dead'],
      [9999, 'asleep'],
    ],
    shots: [
      { at: 0, zoom: 1.3, orbit: -0.3, on: 0.4, h: 220, to: { zoom: 1.5, orbit: -0.05 } },
      { at: 32, zoom: 1.45, orbit: 0.35, on: 0.5, h: 130, rise: 60, cut: true, to: { zoom: 1.6 } },
      {
        at: ZIP[0] - 3,
        zoom: 2.2,
        orbit: -0.3,
        on: 1,
        look: 'belly',
        h: 20,
        cut: true,
        ease: 0.3,
        to: { zoom: 2.6, orbit: 0.1 },
      },
      { at: 80, zoom: 2.1, orbit: 0.4, on: 1, look: 'head', h: 20, cut: true, ease: 0.35, to: { zoom: 2.4 } },
      {
        at: ZIP[1] - 1,
        zoom: 1.3,
        orbit: 0.1,
        on: 0.5,
        h: 150,
        cut: true,
        ease: 0.3,
        to: { orbit: -0.3, zoom: 1.5 },
      },
      {
        at: 150,
        zoom: 1.35,
        orbit: 0.4,
        on: 0.5,
        h: 130,
        rise: 160,
        cut: true,
        to: { orbit: 0.1, zoom: 1.6 },
      },
      {
        at: 206,
        zoom: 2.9,
        orbit: 0.25,
        on: 0,
        look: 'head',
        h: 0,
        rise: 150,
        cut: true,
        ease: 0.5,
        to: { zoom: 2.2, orbit: 0 },
      },
      {
        at: HARMONY - 4,
        zoom: 3.2,
        orbit: 0.2,
        on: 1,
        look: 'head',
        h: 6,
        cut: true,
        ease: 0.4,
        to: { zoom: 3.6 },
      },
      {
        at: HARMONY + 30,
        zoom: 1.7,
        orbit: -0.2,
        on: 0.5,
        h: 80,
        rise: 90,
        cut: true,
        to: { orbit: 0.1, zoom: 1.4 },
      },
    ],
    cues: [
      [
        16,
        (q) =>
          q.blow('blunt', 0.35, [
            ['thud', 0.8],
            ['cloth', 0.8],
            ['smack', 0.4],
          ]),
      ],
      [
        DOWN,
        (q) => {
          q.snd.play([['fall', 1]]);
          thump(q, q.gut.x, 0.3);
          q.cry('foe', 'grunt');
        },
      ],
      [ZIP[0] - 10, (q) => (q.snd.hush(0.7), q.cry('foe', 'gasp'))],
      ...times([54, 60, 66, 72, 78, 84, 90], (q, i) => {
        // one tooth at a time
        const at = between(q.foe.j.chest, q.foe.j.hip, i / 6);
        q.blow(
          'blade',
          0.16 + i * 0.03,
          [['zip', 1], ['squish', 0.35 + i * 0.06], ...(i % 3 === 2 ? [['crack', 0.6] as Layer] : [])],
          at,
        );
        if (i === 1) q.cry('foe', 'scream');
        if (i === 4) q.cry('foe', 'gurgle');
      }),
      [
        ZIP[1],
        (q) => {
          q.cry('foe', null);
          q.blow('flesh', 0.95, [
            ['zip', 1],
            ['crunch', 0.8, 0.01],
            ['slurp', 1, 0.02],
            ['sub', 1],
            ['gush', 1, 0.05],
          ]);
          erupt(q, { x: q.gut.x, y: q.gut.y - 20 }, 0.7);
          q.fx.fountain(q.gut.x, q.gut.y - 20, 50);
        },
      ],
      ...times(SCOOPS, (q, i) => {
        q.blow(
          'flesh',
          0.36,
          [
            ['slurp', 0.9],
            [(['squish', 'gush', 'splat', 'crack'] as const)[i], 0.6, 0.05],
            ['whoosh', 0.3, 0.1],
          ],
          { x: q.gut.x, y: q.gut.y - 40 },
        );
        q.fx.gore.spill(q.gut.x, q.gut.y - 40, -q.dir, 5, 1.5, [
          (['liver', 'lung', 'stomach', 'heart'] as const)[i],
          'meat',
          'kidney',
          'strip',
          (['ribs', 'spine', 'kidney', 'bone'] as const)[i],
        ]);
        q.fx.gore.rope(q.gut.x, q.gut.y - 40, 24, -q.dir * (6 + i * 2), -14);
        q.fx.blood(q.gut.x, q.gut.y - 40, -q.dir, 30, 1.1, 1.2);
      }),
      [
        IN,
        (q) => {
          q.blow('flesh', 0.4, [
            ['squish', 1],
            ['fall', 0.7],
            ['cloth', 0.5, 0.04],
          ]);
          thump(q, q.gut.x, 0.25);
        },
      ],
      [196, (q) => q.snd.play([['zip', 0.9]])],
      ...times([216, HARMONY, HARMONY + 22, 292], (q) => q.snd.snore()),
    ],
  },
  // teeth down both sides of the front of them, and then all of them as a cover
  set({ own, foe, n, t }): Placed[] {
    const { hip, chest } = foe.j,
      open = zipped(n);
    if (!open) return [];
    const a = Math.atan2(hip.y - chest.y, hip.x - chest.x),
      long = Math.hypot(hip.x - chest.x, hip.y - chest.y) + 34,
      gape = 3 + ramp(n, ZIP[1], ZIP[1] + 10) * 15,
      x = chest.x - Math.cos(a) * 24,
      y = Math.min(chest.y, hip.y) - 27,
      all: Placed[] = [
        ...(n > IN + 20 ? dozing(own.j.head, t) : []),
        ...(n > HARMONY ? dozing(foe.j.head, t + 40) : []),
      ];
    if (n < IN - 2) {
      for (const s of [1, -1])
        all.push({
          id: 'zip',
          x,
          y,
          z: 6 + s * gape,
          rz: -a,
          rx: s > 0 ? 1.5 : -1.5,
          s: [(long * open) / 100, 1, 1],
        });
      all.push({
        id: 'tab',
        x: x + Math.cos(a) * long * open,
        y: y - 4 + Math.sin(a) * long * open,
        z: 6,
        rz: -a,
      });
      return all;
    }
    const cover = ramp(n, IN - 2, IN + 20),
      p = own.j.chest,
      q = own.j.f1,
      wide = Math.hypot(q.x - p.x, q.y - p.y);
    all.push({
      id: 'bag',
      x: p.x + (q.x - p.x) * 0.1,
      y: p.y + (q.y - p.y) * 0.1 - 4,
      z: 4,
      rz: -Math.atan2(q.y - p.y, q.x - p.x),
      s: [(wide * (0.25 + cover * 0.8)) / 100, 1 + Math.sin(t * 0.05) * 0.05, 1],
    });
    return all;
  },
  draw(c, { own, foe, n, t }) {
    const { hip, chest } = foe.j,
      open = zipped(n);
    // packed in, until he makes room
    if (open > 0.3 && n < IN)
      for (let i = 0; i < 6; i++) {
        const k = 0.08 + i * 0.16;
        if (k > open || n > (SCOOPS[i % 4] ?? 0) + (i > 3 ? 9 : 0)) continue;
        const p = between(chest, hip, k);
        organ(
          c,
          (['liver', 'stomach', 'heart', 'lung', 'kidney', 'liver'] as const)[i],
          { x: p.x, y: Math.min(chest.y, hip.y) - 20 + Math.sin(t * 0.2 + i) * 2, z: 6 },
          0.75,
          i,
        );
      }
  },
};

export const cuts: Cuts = () => ({
  first: {
    dye: [0.65, 0.55, 1.1],
    wash: 0.45,
    kal: 0.4,
    // soft, warm, and about the right size
    draw(c, { own, n, t, dir }) {
      if (n < 202) return;
      const a = palm(own),
        b = palm(own, true),
        nap = ramp(n, 224, 244),
        { head } = own.j;
      organ(
        c,
        'brain',
        {
          // in both hands, then up against the cheek that lies on it
          x: (a.x + b.x) / 2 + (head.x + dir * 27 - (a.x + b.x) / 2) * nap * 0.8,
          y: (a.y + b.y) / 2 - 12 + (head.y + 16 - (a.y + b.y) / 2 + 12) * nap * 0.7,
          z: ((a.z ?? 0) + (b.z ?? 0)) / 2 - 14 * nap,
        },
        1.25 + Math.sin(t * 0.05) * 0.03,
        nap * 0.8 * dir,
      );
    },
    set: ({ own, n, t }) => (n > 244 ? dozing(own.j.head, t) : []),
    act: {
      poses: [],
      faces: [
        [36, 'asleep'],
        [66, 'yawn'],
        [130, 'rage'],
        [178, 'cool'],
        [204, 'cool'],
        [226, 'yawn'],
        [9999, 'asleep'],
      ],
      foeFaces: [
        [40, 'cool'],
        [70, 'terror'],
        [98, null],
        [130, 'terror'],
      ],
      shots: [
        { at: 0, zoom: 1.6, orbit: 0.35, on: 0, h: 250, to: { zoom: 1.9, orbit: 0.15 } },
        { at: 26, zoom: 3.6, orbit: 0.35, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4 } },
        { at: 46, zoom: 1.25, orbit: -0.3, on: 0.5, h: 220, cut: true, to: { zoom: 1.45, orbit: -0.1 } },
        {
          at: 67,
          zoom: 1.9,
          orbit: 0.4,
          on: 0.9,
          h: 260,
          cut: true,
          ease: 0.3,
          to: { zoom: 2.1, orbit: 0.25 },
        },
        { at: 91, zoom: 1.8, orbit: -0.38, on: 0.9, h: 250, cut: true, to: { zoom: 2, orbit: -0.2 } },
        {
          at: 107,
          zoom: 3.5,
          orbit: 0.3,
          on: 1,
          look: 'head',
          h: -8,
          cut: true,
          ease: 0.5,
          to: { zoom: 4.2, roll: 0.1 },
        },
        {
          at: 125,
          zoom: 1.15,
          orbit: 0,
          on: 0.7,
          h: 270,
          rise: -140,
          cut: true,
          ease: 0.35,
          to: { zoom: 1.25 },
        },
        { at: 168, zoom: 1.5, orbit: -0.4, on: 0.4, h: 170, cut: true, to: { orbit: -0.1, zoom: 1.7 } },
        { at: 208, zoom: 1.9, orbit: 0.4, on: 0, h: 270, cut: true, to: { orbit: 0.25, zoom: 2.2 } },
        {
          at: 234,
          zoom: 3.2,
          orbit: 0.3,
          on: 0,
          look: 'head',
          h: -8,
          cut: true,
          ease: 0.4,
          to: { orbit: 0.05, zoom: 3.7 },
        },
      ],
      cues: [
        [10, (q) => q.snd.snore()],
        [44, (q) => (q.snd.hush(0.6), q.cry('foe', 'gasp'))],
        snaps(82, 'ribs', { hold: 9 }),
        snaps(113, 'neck'),
        ...times([70, 82, 94], (q, i) => {
          q.blow(
            'bone',
            0.45 + i * 0.07,
            (
              [
                [
                  ['smack', 1],
                  ['crack', 0.8],
                  ['teeth', 0.5, 0.05],
                ],
                [
                  ['thud', 1],
                  ['smack', 0.6],
                  ['crunch', 0.9, 0.01],
                ],
                [
                  ['smack', 0.9],
                  ['skull', 1],
                  ['squish', 0.7, 0.02],
                ],
              ] as Layer[][]
            )[i],
            i === 1 ? q.gut : q.foe.j.head,
          );
          if (i !== 1) q.cry('foe', i ? 'choke' : 'yell');
          if (i === 1) q.hang();
        }),
        ...times([98, 103, 108, 113, 118], (q, i) =>
          q.blow('bone', 0.15 + i * 0.03, [[i % 2 ? 'pop' : 'grind', 0.6]], neck(q.foe)),
        ),
        build(97, 130),
        [126, (q) => q.snd.play([['heave', 0.8]])],
        [
          130,
          (q) =>
            q.blow(
              'bone',
              1,
              [
                ['smack', 1],
                ['pop', 1],
                ['snap', 0.9, 0.01],
                ['rip', 0.7, 0.01],
                ['sub', 1],
                ['gush', 1, 0.06],
              ],
              neck(q.foe),
            ),
        ],
        [170, (q) => q.snd.play([['gush', 0.4]])],
        [202, (q) => q.snd.play([['squish', 0.7]])],
        [230, (q) => q.snd.play([['wet', 0.5]])],
        ...times([246, 280], (q) => q.snd.snore()),
      ],
    },
  },
  second: bedtime,
  secret: sleepingBag,
});
