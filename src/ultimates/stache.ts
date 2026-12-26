// FIVE ROUND FUNERAL. A bell, a beating, a bell. In the fifth he goes in for the heart, and comes out with it.
// If that was the match, there is a title to hand out, and he makes the belt out of the loser.
import type { MoveId, Ultra } from '../moves.ts';
import { wrestle, type Atk, type Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { guts, organ, ramp } from '../finishers/kit.ts';
import type { C2 } from '../rig.ts';
import type { Place } from '../shown.ts';
import { build, flurry, palm, STANCE, type Cue, type Prop, type Show, snaps } from './show.ts';

/** The liver and the ribs, two knees to the belly, two elbows to the face. */
const BODY: Layer[][] = [
  [
    ['smack', 0.7],
    ['thud', 1],
    ['squish', 0.8, 0.01],
  ],
  [
    ['smack', 0.6],
    ['thud', 0.8],
    ['crack', 1, 0.005],
  ],
  [
    ['thud', 1],
    ['crunch', 1, 0.01],
  ],
  [
    ['thud', 1],
    ['pop', 0.9, 0.01],
    ['gush', 0.5, 0.05],
  ],
  [
    ['smack', 1],
    ['skull', 0.8],
    ['teeth', 0.8, 0.05],
  ],
  [
    ['skull', 1],
    ['snap', 0.9, 0.01],
    ['wet', 0.7, 0.03],
  ],
];
const BELLS = [3, 25, 45, 65, 86],
  JABS = [8, 12, 16, 20],
  HOOKS = [31, 39],
  KNEES = [51, 59],
  ELBOWS = [71, 79],
  THROUGH = 102,
  RIP = 126,
  /** What went up comes down into his hand, goes round his waist, and gets a buckle. */
  CATCH = 92,
  WRAP = [104, 126],
  BUCKLE = 138;

export const ultra: Ultra = {
  name: 'FIVE ROUND FUNERAL',
  room: [130, 290],
  own: [
    { at: 0, x: -104 },
    { at: 24, x: -80 },
    { at: 30, x: -50 },
    { at: 44, x: -36 },
    { at: 50, x: -24 },
    { at: 64, x: -12 },
    { at: 84, x: 8 },
    { at: 90, x: -30 },
    { at: 96, x: 40, y: -120 },
    { at: THROUGH, x: 118, y: -12, slam: true },
    { at: 108, x: 122 },
    { at: 200, x: 122 },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: 20, x: 26, rot: -4 },
    { at: 30, x: 36 },
    { at: 33, x: 44, y: -14, rot: 8 },
    { at: 38, x: 46, rot: 2 },
    { at: 41, x: 52, y: -18, rot: 10 },
    { at: 46, x: 54 },
    { at: 53, x: 58, y: -44, rot: 10 },
    { at: 58, x: 58, y: 0, rot: 6 },
    { at: 61, x: 60, y: -54, rot: 12 },
    { at: 67, x: 64 },
    { at: 73, x: 74, rot: -8 },
    { at: 81, x: 88, rot: -14 },
    { at: 92, x: 190, rot: -6 },
    { at: THROUGH, x: 200, rot: -2 },
    { at: 107, x: 218, y: -40, rot: 10 },
    { at: 200, x: 218, y: -46, rot: 6 },
  ],
  hits: [
    ...JABS.map((at) => ({ at, dmg: 1.25, y: -275, gore: 1, kind: 'blunt' as const, stop: 2 })),
    ...HOOKS.map((at) => ({ at, dmg: 2.5, y: -185, gore: 3, kind: 'blunt' as const, stop: 5 })),
    ...KNEES.map((at) => ({ at, dmg: 2.5, y: -190, gore: 3, kind: 'blunt' as const, stop: 5 })),
    ...ELBOWS.map((at) => ({ at, dmg: 2.5, y: -280, gore: 3, kind: 'blunt' as const, stop: 5 })),
    { at: THROUGH, dmg: 4, y: -220, gore: 6, kind: 'blunt', power: 'special', stop: 13 },
  ],
  end: { at: RIP, dmg: 16, y: -230, gore: 7, kind: 'blunt', vx: 9, vy: -13 },
  fatal: {
    own: [
      { at: 0, x: 122 },
      { at: 44, x: 122 },
      { at: 58, x: 140 },
    ],
    foe: [
      { at: 0, x: 218, y: -30, rot: 4 },
      { at: 12, x: 226, y: 0, rot: -4 },
      { at: 60, x: 232, y: 0, rot: -8 },
    ],
    hits: [],
    kill: { at: 60, style: 'burst', stop: 14 },
    end: 226,
  },
};

const { clinch } = wrestle(STANCE),
  knee: Pose = [-8, 6, 70, 100, 70, 100, 104, -34, -6, -18, 0, 0],
  hook: Atk = {
    wind: [10, -6, -50, 50, 60, 130, ...STANCE, 0, 0],
    hit: [28, -14, 62, 104, 10, 120, -44, -56, 58, -4, 0, 0],
  },
  elbow: Atk = {
    wind: [-14, -8, 60, 200, 60, 130, ...STANCE, 0, 0],
    hit: [40, -10, 104, -40, 20, 110, -46, -58, 62, -4, 0, 0],
  },
  through: Pose = [40, -22, 92, 91, -50, 30, -50, -64, 70, 6, 0, 0],
  dig: Pose = [30, -14, 90, 88, 86, 94, -46, -60, 62, 0, 0, 0],
  /** Held up for everyone to see. */
  trophy: Pose = [-14, -30, 158, 172, -50, 30, -20, -30, 28, -2, 0, 0],
  look: Pose = [4, 6, 64, 142, -20, 40, -20, -30, 28, -2, 0, 0],
  staring: Pose = [6, 34, 30, 60, 20, 50, -8, -26, 14, -12, 0, 0],
  folded: Pose = [34, 20, 50, 70, 40, 60, 10, -14, -8, -30, 0, 0],
  rocked: Pose = [-18, -34, -30, 10, -50, 0, 14, -14, -14, -34, 0, 0];

/** The belt: a length of gut round his waist, and a skull on the front. */
function belt(c: C2, { own, n, t, dir }: Prop) {
  if (n < CATCH - 12) return;
  const { hip, chest } = own.j,
    hand = palm(own),
    waist = { x: hip.x + (chest.x - hip.x) * 0.3, y: hip.y + (chest.y - hip.y) * 0.3 },
    /** Round him, from the buckle on. */
    round = (a: number, r = 1): Required<Place> => ({
      x: waist.x + dir * Math.cos(a) * 46 * r,
      y: waist.y + 7 * Math.cos(a - FRONT) + 2.5 * Math.sin(a * 5),
      z: Math.sin(a) * 42 * r,
    }),
    far = ramp(n, WRAP[0], WRAP[1]);
  if (far < 1) {
    // out of the air, across his hand, and then the rest of it round him
    const fall = (1 - Math.min(1, (n - CATCH + 12) / 12)) * 520,
      turns = Array.from({ length: 13 }, (_, i) => round(FRONT + (i / 12) * far * Math.PI * 2)),
      loose = (1 - far) * 150,
      end = far ? turns[12] : { ...hand, y: hand.y - fall };
    if (far) guts(c, [...turns, { ...hand }], 19);
    for (const s of [1, -1])
      guts(
        c,
        Array.from({ length: 7 }, (_, i) => ({
          x: (far ? hand.x : end.x) + s * (6 + i * 3) + Math.sin(t * 0.16 + i * 0.9) * i * 2.4,
          y: (far ? hand.y : end.y) + (i / 6) * loose * (s > 0 ? 1 : 0.7) - (i ? 0 : 6),
          z: hand.z + s * 5,
        })),
        17,
      );
  } else {
    guts(
      c,
      Array.from({ length: 25 }, (_, i) => round(FRONT + (i / 24) * Math.PI * 2)),
      20,
    );
    // the ends of the knot, on his hip
    for (const s of [1, -1]) {
      const from = round(FRONT + 1.05 + s * 0.13, 1.1);
      guts(
        c,
        Array.from({ length: 6 }, (_, i) => ({
          x: from.x + s * i * 1.5 + Math.sin(t * 0.11 + s + i * 0.7) * i * 1.3,
          y: from.y + i * (s > 0 ? 11 : 7),
          z: from.z + 3,
        })),
        14,
      );
    }
  }
  if (n < CATCH + 8) return;
  const other = palm(own, true),
    k = ramp(n, BUCKLE - 8, BUCKLE),
    to = round(FRONT, 1.25);
  organ(
    c,
    'skull',
    {
      x: other.x + (to.x - other.x) * k,
      // the skull comes down a little later
      y: other.y + (to.y - other.y) * k - Math.max(0, WRAP[0] + 8 - n) * 40,
      z: other.z + (to.z - other.z) * k,
    },
    1.05,
    0,
  );
}
/** Between the way he faces and the camera. */
const FRONT = 0.95;

const angles: Show['scene']['shots'] = [
  // a corner of the ring each: over the ropes, from the canvas, from the lights, eye to eye, and all of it
  { at: BELLS[0], zoom: 1.3, orbit: 0.42, on: 0.6, h: 220, rise: 90, to: { orbit: 0.12, zoom: 1.45 } },
  {
    at: BELLS[1],
    zoom: 1.65,
    orbit: -0.42,
    on: 0.75,
    h: 190,
    rise: -150,
    roll: -0.07,
    to: { orbit: -0.2, zoom: 1.8 },
  },
  { at: BELLS[2], zoom: 1.4, orbit: 0.3, on: 0.6, h: 170, rise: 340, to: { orbit: -0.1, zoom: 1.6 } },
  {
    at: BELLS[3],
    zoom: 2,
    orbit: -0.4,
    on: 0.85,
    h: 262,
    rise: -40,
    roll: 0.08,
    to: { zoom: 2.25, roll: -0.03 },
  },
  { at: BELLS[4], zoom: 1.02, orbit: 0.3, on: 0.5, h: 210, rise: -150, to: { orbit: -0.05, zoom: 1.15 } },
];

export const show = (A: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [0.42, 1.15, 0.62],
  wash: 0.8,
  kal: 0,
  world: { id: 'funeral', fatal: true },
  omen: { pose: [-12, -20, 60, 176, 60, 176, -24, -26, 28, 0, 0, 0], zoom: 1.7, h: 226, orbit: 0.3 },
  scene: {
    poses: [
      ...flurry(JABS, [A.lp, { wind: A.lp.hit, hit: A.hp.hit }], 3, 2),
      ...flurry(HOOKS, [hook], 5, 6),
      [KNEES[0] - 2, clinch, 0.5],
      [KNEES[0] + 4, knee, 0.75],
      [KNEES[1] - 2, clinch, 0.6],
      [KNEES[1] + 5, knee, 0.75],
      ...flurry(ELBOWS, [elbow], 5, 6),
      [94, P.crouch, 0.35],
      [THROUGH - 2, A.sp.wind, 0.5],
      [THROUGH + 5, through, 0.9],
      [RIP - 4, dig, 0.2],
      [RIP + 30, trophy, 0.6],
    ],
    foe: [
      [28, rocked, 0.3],
      [64, folded, 0.35],
      [100, rocked, 0.25],
      [200, [24, 34, 60, 96, 60, 90, 10, -16, -14, -40, 0, 0], 0.4],
    ],
    grips: [[46, 63, 'neck', 'both']],
    foeFaces: [
      [6, 'terror'],
      [THROUGH + 8, null],
      [RIP, 'terror'],
    ],
    shots: [
      ...angles.map((a) => ({ ease: 0.03, ...a, cut: true })),
      // it comes out of the back
      { at: THROUGH - 1, zoom: 1.45, orbit: 0.55, on: 0.8, h: 215, cut: true, ease: 0.3, to: { zoom: 1.65 } },
      {
        at: 112,
        zoom: 3.4,
        orbit: -0.45,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.9 },
      },
      { at: RIP - 3, zoom: 1.3, orbit: 0.2, on: 0.4, h: 230, cut: true, ease: 0.3, to: { zoom: 1.5 } },
    ],
    cues: [
      ...BELLS.map((at, i): [number, (q: Cue) => void] => [at, (q) => q.snd.bell(i === 4 ? 3 : 1)]),
      ...JABS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          q.blow(
            'blunt',
            0.2 + i * 0.03,
            [
              ['smack', 0.8],
              [(['cloth', 'crack', 'teeth', 'pop'] as const)[i], 0.6, 0.01],
            ],
            q.foe.j.head,
          );
          if (i === 1) q.cry('foe', 'grunt');
        },
      ]),
      ...[...HOOKS, ...KNEES, ...ELBOWS].map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          q.blow(i % 2 || i > 3 ? 'bone' : 'blunt', 0.42 + i * 0.03, BODY[i], i > 3 ? q.foe.j.head : q.gut);
          if (i === 0 || i === 3) q.cry('foe', i ? 'choke' : 'yell');
          if (i === 5) q.cry('foe', 'scream');
          q.fx.gore.spill(
            q.gut.x,
            q.gut.y,
            i > 3 ? q.dir : -q.dir,
            2 + (i >> 1),
            1,
            i > 3
              ? ['tooth', 'eye', 'jaw', 'brain']
              : i > 1
                ? ['liver', 'kidney', 'strip']
                : ['meat', 'strip'],
          );
          if (i === 1 || i === 3) q.hang();
          q.wave(q.gut, 0.4);
        },
      ]),
      [
        THROUGH,
        (q) => {
          // out of the back
          q.cry('foe', 'choke');
          q.blow('flesh', 0.85, [
            ['stab', 1],
            ['crunch', 1],
            ['rip', 0.7, 0.01],
            ['gush', 0.8, 0.05],
          ]);
          q.fx.burst(q.gut.x + q.dir * 40, q.gut.y - 20, q.dir, 380);
          q.fx.blood(q.gut.x + q.dir * 30, q.gut.y - 20, q.dir, 60, 1.2);
          q.fx.gore.spill(q.gut.x + q.dir * 40, q.gut.y - 20, q.dir, 7, 1.3, [
            'spine',
            'ribs',
            'meat',
            'lung',
            'liver',
            'strip',
            'kidney',
          ]);
          q.wave(q.gut, 1.5);
        },
      ],
      snaps(THROUGH, 'ribs'),
      build(106, RIP),
      // feeling around for it
      ...[111, 116, 121].map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          q.blow(
            'flesh',
            0.3 + i * 0.06,
            [
              [(['squish', 'grind', 'slurp'] as const)[i], 0.9],
              ['stretch', 0.3 + i * 0.2],
            ],
            { x: q.gut.x, y: q.gut.y - 20 },
          );
          q.snd.beat();
        },
      ]),
      [
        RIP,
        (q) => {
          q.cry('foe', 'gasp');
          q.blow('flesh', 1, [
            ['slurp', 1],
            ['rip', 1, 0.01],
            ['pop', 1, 0.02],
            ['sub', 1],
            ['gush', 1, 0.06],
          ]);
          q.hang();
        },
      ],
    ],
  },
  fatal: {
    poses: [
      [12, trophy, 0.3],
      [34, look, 0.2],
      [50, [2, -4, 74, 128, -30, 40, -20, -30, 28, -2, 0, 0], 0.6],
      [58, A.chp.wind, 0.5],
      [78, A.chp.hit, 0.85],
      // hand up, without looking
      [CATCH, [-6, -8, 150, 176, 30, 70, ...STANCE, 0, 0], 0.22],
      [CATCH + 5, [8, 6, 128, 150, 34, 80, ...STANCE, 0, 0], 0.6],
      [WRAP[0] + 8, [16, 22, 40, 96, -34, 30, ...STANCE, 0, 0], 0.3],
      [WRAP[1], [-6, 14, -30, 50, 40, 100, ...STANCE, 0, 0], 0.3],
      [BUCKLE - 8, [-8, 16, 30, 92, 74, 130, ...STANCE, 0, 0], 0.3],
      [BUCKLE + 10, [14, 26, 24, 84, 26, 84, ...STANCE, 0, 0], 0.75],
      [226, [-10, -8, -44, 40, 152, 176, -24, -30, 28, -2, 0, 0], 0.3],
    ],
    foe: [[90, staring, 0.2]],
    foeFaces: [[60, 'terror']],
    faces: [
      [CATCH + 6, 'smug'],
      [BUCKLE, 'strain'],
      [226, 'rage'],
    ],
    shots: [
      { at: 0, zoom: 1.65, orbit: 0.32, on: 0.35, h: 270, ease: 0.1 },
      { at: 14, zoom: 3.6, orbit: 0.4, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4.1 } },
      { at: 28, zoom: 2.4, orbit: 0.3, on: 0, h: 290, cut: true, ease: 0.3, to: { zoom: 2.6 } },
      { at: 48, zoom: 1.25, orbit: 0, on: 0.7, h: 220, cut: true, ease: 0.2, to: { zoom: 1.35 } },
      // from the floor, looking up at what is coming down
      {
        at: CATCH - 14,
        zoom: 1.5,
        orbit: 0.4,
        on: 0,
        h: 290,
        rise: -170,
        cut: true,
        ease: 0.3,
        to: { zoom: 1.7, h: 260 },
      },
      {
        at: WRAP[0],
        zoom: 1.9,
        orbit: 0.75,
        on: 0,
        look: 'belly',
        h: 10,
        cut: true,
        ease: 0.3,
        to: { orbit: 0.2, zoom: 2.2 },
      },
      {
        at: BUCKLE - 7,
        zoom: 3.3,
        orbit: 0.35,
        on: 0,
        look: 'belly',
        h: -14,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.6 },
      },
      // and up, from the belt to the face
      {
        at: BUCKLE + 20,
        zoom: 2.9,
        orbit: 0.4,
        on: 0,
        look: 'head',
        h: -110,
        rise: -50,
        cut: true,
        ease: 0.3,
        to: { h: -34, zoom: 2.2, orbit: 0.1 },
      },
    ],
    cues: [
      // it has not stopped
      ...[8, 18, 26].map((at): [number, (q: Cue) => void] => [at, (q) => q.snd.beat()]),
      [12, (q) => q.cry('foe', 'gurgle')],
      [
        36,
        (q) => {
          const { x, y } = q.own.j.h1;
          q.blow(
            'flesh',
            0.6,
            [
              ['squish', 1],
              ['pop', 0.9, 0.01],
              ['gush', 0.7, 0.04],
            ],
            { x, y },
          );
          for (const s of [1, -1]) {
            q.fx.blood(x, y, s, 34, 0.8, 2.2);
            q.fx.gore.spill(x, y, s, 2, 0.6, ['meat', 'strip']);
          }
        },
      ],
      build(37, 60),
      [
        60,
        (q) => {
          q.cry('foe', null);
          q.blow('blunt', 1, [
            ['smack', 1],
            ['crunch', 1],
            ['pop', 0.9, 0.01],
            ['sub', 1],
            ['splat', 1, 0.03],
          ]);
        },
      ],
      [
        CATCH,
        (q) => {
          const at = palm(q.own);
          q.blow(
            'flesh',
            0.45,
            [
              ['smack', 0.8],
              ['squish', 1, 0.01],
              ['wet', 0.8, 0.04],
            ],
            at,
          );
          for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 22, 0.7, 1.8);
          q.fx.gore.spill(at.x, at.y, q.dir, 2, 0.6, ['strip', 'meat']);
        },
      ],
      [WRAP[0] + 4, (q) => q.blow('flesh', 0.2, [['stretch', 0.9]], q.own.j.hip)],
      [
        WRAP[1],
        (q) => {
          q.cry('own', 'grunt');
          q.blow(
            'flesh',
            0.35,
            [
              ['stretch', 0.7],
              ['squish', 1, 0.02],
              ['gush', 0.5, 0.05],
            ],
            q.own.j.hip,
          );
          for (const s of [1, -1]) q.fx.blood(q.own.j.hip.x, q.own.j.hip.y, s, 16, 0.6, 1.2);
        },
      ],
      [
        BUCKLE,
        (q) =>
          q.blow(
            'bone',
            0.6,
            [
              ['skull', 0.9],
              ['crunch', 0.8, 0.01],
              ['clink', 0.8, 0.05],
            ],
            q.own.j.hip,
          ),
      ],
      [
        BUCKLE + 22,
        (q) => {
          q.snd.bell(3);
          q.snd.cheer();
        },
      ],
      [BUCKLE + 32, (q) => q.cry('own', 'yell')],
    ],
  },
  keeps: true,
  // still beating
  draw(c, p) {
    const { own, part, n, t } = p;
    if (part === 'fatal') belt(c, p);
    if (!(part === 'scene' && n > RIP - 8) && !(part === 'fatal' && n < 36)) return;
    const hand = palm(own),
      k = 1.3 + 0.18 * Math.max(0, Math.sin(t * 0.32)) ** 4;
    organ(c, 'heart', { x: hand.x, y: hand.y - 12, z: hand.z }, k, 0.2);
  },
});
