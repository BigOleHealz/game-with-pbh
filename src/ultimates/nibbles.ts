// CHEW TOY. The smallest one in the room picks the biggest one up by the ankle, beats the floor with them, and
// catches them on the way down. In the mouth.
import type { MoveId, Spot, Ultra } from '../moves.ts';
import { CROUCH, wrestle, type Atk, type Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { build, STANCE, type Cue, type Show, snaps } from './show.ts';

/** Where they stand, and the frames on which the victim meets the floor: behind, in front, and again. */
const POST = -150,
  ANKLE = 9,
  SLAMS = [40, 53, 64, 74],
  TOSS = 80,
  CATCH = 108,
  CHEWS = [CATCH, 117, 126],
  SPIT = 138;
/** Of the killing. */
const GULPS = [16, 30],
  SNAP = 48,
  BURP = 112;

/** Over their head by one foot, and down on the other side. */
function swing(from: number, to: number, back: boolean): Spot[] {
  const n = Math.ceil((to - from) / 2);
  return Array.from({ length: n }, (_, i) => {
    const k = ((i + 1) / n) ** 1.7,
      a = Math.PI * (back ? k : 1 - k);
    return {
      at: from + Math.round(((i + 1) / n) * (to - from)),
      x: POST + Math.cos(a) * 172,
      y: -Math.sin(a) * 235,
      rot: -90 + (a * 180) / Math.PI,
    };
  });
}

export const ultra: Ultra = {
  name: 'CHEW TOY',
  room: [420, 80],
  own: [
    { at: 0, x: -84 },
    { at: 6, x: -62 },
    { at: 14, x: -62 },
    { at: 24, x: POST },
    { at: 300, x: POST },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: ANKLE, x: 0 },
    { at: 18, x: 24, rot: -90, slam: true },
    { at: 26, x: POST + 172, rot: -90 },
    ...swing(28, SLAMS[0], true),
    ...swing(SLAMS[0] + 1, SLAMS[1], false),
    ...swing(SLAMS[1] + 1, SLAMS[2], true),
    ...swing(SLAMS[2] + 1, SLAMS[3], false),
    { at: TOSS, x: POST + 150, y: -40, rot: -60 },
    { at: 94, x: POST + 60, y: -600, rot: 60 },
    { at: CATCH, x: POST + 16, y: -128, rot: 180, slam: true },
    { at: 112, x: POST + 16, y: -122, rot: 176 },
    { at: 121, x: POST + 16, y: -114, rot: 184 },
    { at: 130, x: POST + 16, y: -108, rot: 178 },
    { at: 300, x: POST + 16, y: -108, rot: 180 },
  ],
  hits: [
    { at: ANKLE, dmg: 3, y: -30, gore: 4, kind: 'slash', power: 'heavy', stop: 8 },
    ...SLAMS.map((at, i) => ({ at, dmg: 4, y: -30, gore: 3 + (i >> 1), kind: 'blunt' as const, stop: 5 })),
    ...CHEWS.map((at, i) => ({ at, dmg: 3, y: -140, gore: 5, kind: 'slash' as const, stop: i ? 4 : 10 })),
  ],
  end: { at: SPIT, dmg: 12, y: -170, gore: 7, kind: 'blunt', vx: 14, vy: -13 },
  fatal: {
    own: [{ at: 0, x: POST }],
    foe: [
      { at: 0, x: POST + 16, y: -108, rot: 180 },
      { at: GULPS[0], x: POST + 16, y: -108, rot: 180 },
      { at: GULPS[0] + 5, x: POST + 14, y: -72, rot: 180 },
      { at: GULPS[1], x: POST + 14, y: -72, rot: 180 },
      { at: GULPS[1] + 5, x: POST + 12, y: -36, rot: 180 },
      { at: 60, x: POST + 12, y: -36, rot: 180 },
    ],
    hits: GULPS.map((at) => ({ at, dmg: 1, y: -150, gore: 4, kind: 'slash' as const, stop: 3 })),
    kill: { at: SNAP, style: 'thirds', stop: 18 },
    end: 205,
  },
};

const { hoist } = wrestle(STANCE),
  bite: Pose = [70, -50, 40, 20, 34, 14, -44, -70, 40, -60, 0, 0],
  drag: Pose = [20, -20, 70, 60, 64, 54, 30, -40, -30, -60, 0, 0],
  over: Pose = [-30, -20, 206, 226, 200, 220, -20, -40, 36, -10, 0, 0],
  down: Pose = [44, -10, 66, 54, 60, 48, ...CROUCH, 0, 0],
  fling: Pose = [-26, -40, 172, 186, 166, 180, -30, -44, 40, -4, 0, 0],
  gape: Pose = [-34, -70, 120, 150, 114, 146, -26, -34, 30, -6, 0, 0],
  chew = (i: number): Pose => [i % 2 ? -26 : -34, i % 2 ? -44 : -62, 150, 172, 146, 168, ...STANCE, 0, 0],
  spit: Pose = [44, -30, -40, -10, -50, -20, -44, -58, 60, -4, 0, 0],
  full: Pose = [-12, -6, 20, 70, 16, 66, -20, -22, 24, -4, 0, 0],
  pat: Pose = [-10, -14, 34, 100, 30, 96, -20, -22, 24, -4, 0, 0];

const teeth = (q: Cue, k: number, layers: Layer[]) => {
  const at = { x: q.own.j.head.x, y: q.own.j.head.y - 20 };
  q.blow('flesh', k, layers, at);
  for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 26, 1, 1.4);
  q.fx.gore.spill(at.x, at.y, Math.random() < 0.5 ? 1 : -1, 3, 1.1, ['meat', 'strip', 'tooth', 'kidney']);
  q.wave(at, 0.6);
};

export const show = (_: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [1.25, 0.5, 0.85],
  wash: 0.65,
  kal: 0.5,
  omen: { pose: P.win, zoom: 2.3, h: 150, orbit: 0.3 },
  scene: {
    poses: [
      [6, [30, -30, -50, -10, -40, 0, -40, -84, 44, -60, 0, 0], 0.5],
      [16, bite, 0.8],
      [28, drag, 0.4],
      ...SLAMS.flatMap((at, i): [number, Pose, number][] => [
        [at - 5, hoist, 0.45],
        [at + 1, i % 2 ? down : over, 0.7],
      ]),
      [TOSS - 1, down, 0.5],
      [TOSS + 9, fling, 0.75],
      [CATCH - 1, gape, 0.3],
      ...CHEWS.map((at, i): [number, Pose, number] => [at + 8, chew(i), 0.7]),
      [SPIT - 3, gape, 0.4],
      [220, spit, 0.8],
    ],
    foe: [
      [10, [10, 40, 20, 40, -10, 20, -6, -14, 12, -8, 0, 0], 0.3],
      [28, [-10, -30, 120, 150, 60, 100, 40, -20, 10, -40, 0, 0], 0.4],
      [TOSS, [-20, -40, 168, 176, 150, 170, 6, -4, 60, -30, 0, 0], 0.35],
      [CATCH, [10, 10, 100, 60, -90, -60, 60, -30, -30, -70, 0, 0], 0.3],
      ...CHEWS.map((at, i): [number, Pose, number] => [
        at + 9,
        [i % 2 ? 14 : -14, 0, i % 2 ? 60 : 110, 90, i % 2 ? -100 : -50, -70, i % 2 ? 70 : 20, -20, i % 2 ? -30 : 40, -60, 0, 0],
        0.5,
      ]),
    ],
    grips: [[24, TOSS + 2, 'foot', 'both']],
    faces: [
      [4, 'cool'],
      [CATCH - 14, 'rage'],
      [CATCH, 'yawn'],
      [CATCH + 4, 'strain'],
      [115, 'rage'],
      [120, 'strain'],
      [124, 'rage'],
      [SPIT - 4, 'strain'],
      [SPIT + 12, 'rage'],
      [300, 'cool'],
    ],
    foeFaces: [
      [18, null],
      [30, 'terror'],
      [TOSS, null],
      [CATCH, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 2.3, orbit: 0.25, on: 0.3, h: 70, rise: -30, ease: 0.2, to: { zoom: 2.6 } },
      { at: 17, zoom: 1.3, orbit: -0.25, on: 0.3, h: 180, cut: true, ease: 0.2 },
      { at: SLAMS[0] - 3, zoom: 1.05, orbit: 0.15, on: 0, h: 230, rise: -120, cut: true, ease: 0.2, to: { orbit: -0.15 } },
      { at: TOSS - 1, zoom: 0.92, orbit: 0.2, on: 0, h: 330, rise: -250, cut: true, ease: 0.3 },
      { at: CATCH - 14, zoom: 3.1, orbit: 0.3, on: 0, look: 'head', h: 30, rise: 120, cut: true, ease: 0.5, to: { zoom: 2.4 } },
      { at: CATCH + 4, zoom: 1.6, orbit: -0.2, on: 0, h: 230, cut: true, ease: 0.3, to: { zoom: 1.8, orbit: 0.1 } },
      { at: SPIT - 4, zoom: 1.35, orbit: 0.2, on: 0.4, h: 190, ease: 0.2 },
    ],
    cues: [
      snaps(ANKLE, 'leg', { hold: 8 }),
      [
        ANKLE,
        (q) => {
          q.blow(
            'bone',
            0.6,
            [
              ['chew', 1],
              ['snap', 1, 0.01],
              ['rip', 0.7, 0.03],
            ],
            { x: q.foe.j.f1.x, y: -24 },
          );
          q.cry('foe', 'scream');
          q.fx.blood(q.foe.j.f1.x, -30, -q.dir, 34, 1, 1);
        },
      ],
      ...SLAMS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          const { x } = q.gut;
          q.blow(
            'stone',
            0.6 + i * 0.08,
            [
              ['fall', 1],
              [(['crack', 'crunch', 'spine', 'shatter'] as const)[i], 1, 0.005],
              [(['wet', 'squish', 'splat', 'gush'] as const)[i], 0.8, 0.03],
            ],
            { x, y: -24 },
          );
          q.cry('foe', (['yell', 'grunt', 'choke', 'gurgle'] as const)[i]);
          q.cry('own', 'effort');
          q.fx.splash(x, 24, 1.5);
          q.fx.gore.jolt(x, 260, 12);
          q.fx.gore.spill(x, -30, i % 2 ? 1 : -1, 2 + i, 1.1, ['tooth', 'meat', 'eye', 'strip']);
          if (i > 1) q.fx.gutSpill(x, -30, i % 2 ? 1 : -1, 1);
        },
      ]),
      [TOSS, (q) => (q.snd.play([['heave', 1], ['whoosh', 1, 0.05]]), q.cry('own', 'effort'))],
      [TOSS + 8, (q) => (q.cry('foe', 'scream'), q.snd.whistle())],
      ...CHEWS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          teeth(
            q,
            0.65 + i * 0.1,
            (
              [
                [
                  ['chew', 1],
                  ['skull', 0.9],
                  ['sub', 0.8],
                ],
                [
                  ['chew', 0.9],
                  ['grind', 0.9, 0.01],
                  ['squish', 1, 0.02],
                ],
                [
                  ['crunch', 1],
                  ['teeth', 0.8, 0.02],
                  ['slurp', 0.9, 0.04],
                ],
              ] as Layer[][]
            )[i],
          );
          q.cry('foe', i ? 'muffled' : 'shriek');
        },
      ]),
      build(118, SPIT),
      [
        SPIT,
        (q) => {
          teeth(q, 0.95, [
            ['splat', 1],
            ['gush', 1, 0.01],
            ['pop', 0.9],
            ['sub', 1],
          ]);
          q.fx.gutSpill(q.gut.x, q.gut.y, q.dir, 2);
        },
      ],
    ],
  },
  fatal: {
    poses: [
      [GULPS[0], gape, 0.3],
      [GULPS[0] + 7, chew(0), 0.7],
      [GULPS[1], gape, 0.3],
      [GULPS[1] + 7, chew(0), 0.7],
      [SNAP - 2, gape, 0.3],
      [SNAP + 12, [8, 14, 150, 172, 146, 168, ...STANCE, 0, 0], 0.9],
      [BURP - 14, full, 0.12],
      [BURP - 4, pat, 0.2],
      [BURP + 12, [16, -50, 20, 70, 16, 66, -20, -22, 24, -4, 0, 0], 0.7],
      [260, P.win, 0.12],
    ],
    foe: [
      [GULPS[0], [6, 0, 100, 80, -80, -60, 70, -20, -30, -60, 0, 0], 0.3],
      [GULPS[1], [-6, 0, 60, 110, -110, -80, 10, -50, 50, 0, 0, 0], 0.4],
      [60, [6, 0, 40, 60, -40, -30, 60, -10, -40, -60, 0, 0], 0.4],
    ],
    faces: [
      [GULPS[0], 'yawn'],
      [GULPS[0] + 6, 'strain'],
      [GULPS[1], 'yawn'],
      [GULPS[1] + 6, 'strain'],
      [SNAP - 1, 'yawn'],
      [SNAP + 30, 'strain'],
      [BURP - 1, 'cool'],
      [BURP + 14, 'yawn'],
      [400, 'cool'],
    ],
    foeFaces: [[SNAP, 'terror']],
    shots: [
      { at: 0, zoom: 1.5, orbit: 0.3, on: 0, h: 240, ease: 0.2, to: { zoom: 1.7 } },
      { at: GULPS[1] - 5, zoom: 3, orbit: 0.35, on: 0, look: 'head', h: 20, cut: true, ease: 0.5, to: { zoom: 3.5 } },
      { at: SNAP - 4, zoom: 1.25, orbit: 0, on: 0, h: 220, rise: -120, cut: true, ease: 0.3, to: { zoom: 1.4 } },
      { at: 78, zoom: 1.6, orbit: -0.35, on: 0, h: 130, cut: true, to: { orbit: -0.05, zoom: 1.9 } },
      { at: BURP - 8, zoom: 3.3, orbit: 0.3, on: 0, look: 'head', h: 0, cut: true, ease: 0.5, to: { zoom: 3 } },
      { at: BURP + 34, zoom: 1.7, orbit: 0.2, on: 0, h: 130, cut: true, to: { orbit: -0.1, zoom: 1.5 } },
    ],
    cues: [
      ...GULPS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          teeth(q, 0.4 + i * 0.12, [
            ['gulp', 1],
            [i ? 'crunch' : 'chew', 0.9],
            ['squish', 0.7, 0.05],
          ]);
          q.cry('foe', 'muffled');
        },
      ]),
      build(20, SNAP),
      [
        SNAP,
        (q) => {
          q.cry('foe', null);
          teeth(q, 1, [
            ['crunch', 1],
            ['spine', 1],
            ['cleave', 0.8],
            ['sub', 1],
            ['gush', 1, 0.05],
            ['splat', 0.9, 0.1],
          ]);
          const at = q.own.j.head;
          for (const s of [1, -1]) q.fx.gutSpill(at.x, at.y - 60, s, 2);
          q.fx.fountain(at.x, at.y - 40, 60);
          q.fx.splatLens(6, 1.1);
        },
      ],
      [84, (q) => q.snd.play([['gulp', 1]])],
      [
        BURP,
        (q) => {
          q.cry('own', 'burp');
          const at = q.own.j.head;
          q.fx.gore.spill(at.x + q.dir * 20, at.y, q.dir, 5, 1.2, ['tooth', 'eye', 'bone', 'tooth', 'strip']);
          q.fx.mist(at.x + q.dir * 40, at.y, 6, 1);
        },
      ],
    ],
  },
});
