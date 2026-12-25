// DOWN THE MIDDLE: one fastball, straight through. It takes them a while to notice. What went out of the
// back comes down again, ball first.
// BALLPARK FRANK: a bun, some mustard, and a guest. Then a toothpick, and one for the road.
import type { Encore, Fatality } from '../moves.ts';
import type { PieceKind } from '../gore.ts';
import type { Pose } from '../poses.ts';
import type { Place } from '../shown.ts';
import type { Layer } from '../audio.ts';
import { between, build, FLOORED, LIMP, palm, type Cut, type Prop, snaps } from '../ultimates/show.ts';
import type { Placed } from '../world/props.ts';
import type { Cuts } from './index.ts';
import { erupt, guts, organ, ramp, thump, times, type Attacks } from './kit.ts';

const MOUND = -430,
  PITCH = 76,
  STRIKE = 108,
  /** A look through the hole. */
  PEEP = 130,
  FLICK = 216,
  DROP = 236,
  /** When the ball comes down again, into his hand, and everything it took with it. */
  BACK = 262,
  RAIN = [278, 286, 295, 306];
/** Of the first one: when he starts to play with his food. */
const JUGGLE = 208;
const TOSS = 14,
  CLAP = 56,
  MUSTARD = 72,
  SERVED = 142,
  BITES = [168, 194, 218],
  PICKS = [254, 262, 270],
  BURP = 284,
  /** Something that got away. It goes up, and he gets under it. */
  FLIP = 302,
  GOT = 324;

export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'DOWN THE MIDDLE',
    room: [470, 220],
    own: [
      { at: 0, x: -110 },
      { at: 8, x: -110 },
      { at: 34, x: MOUND },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: STRIKE, x: 0 },
      { at: STRIKE + 8, x: 16, rot: 3 },
      { at: 130, x: 10 },
      { at: FLICK, x: 10, rot: 2 },
      { at: DROP, x: 26, rot: 90, slam: true },
    ],
    hits: [],
    kill: { at: STRIKE, style: 'stays', stop: 18 },
    end: 328,
  },
  secret: {
    name: 'BALLPARK FRANK',
    room: [260, 300],
    own: [
      { at: 0, x: -112 },
      { at: 24, x: -112 },
      { at: 48, x: -230 },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: TOSS, x: 0 },
      { at: 34, x: 180, y: -230, rot: -90 },
      { at: CLAP, x: 180, y: -160, rot: -90 },
    ],
    hits: [{ at: TOSS, dmg: 5, y: -270, gore: 3, kind: 'blunt', stop: 6 }],
    kill: { at: CLAP, style: 'gone', stop: 10 },
    end: 346,
  },
};

const set: Pose = [2, -6, 60, 150, 70, 150, -10, -14, 14, 0, 0, 0],
  kick: Pose = [-22, 0, -110, -170, 80, 110, -8, -14, 98, -10, 0, 0],
  hurl: Pose = [46, -16, 84, 60, -50, 20, -50, -70, 68, -4, 0, 0],
  gaze: Pose = [-6, -14, -20, 4, 100, 196, -16, -14, 18, 0, 0, 0],
  called: Pose = [-14, -34, 150, 158, 20, 90, -16, -14, 18, 0, 0, 0],
  admire: Pose = [-2, 8, 64, 140, 16, 84, -16, -14, 18, 0, 0, 0],
  puff: Pose = [16, -12, 50, 148, -20, 20, -24, -30, 30, -6, 0, 0],
  // whoever is at the plate
  hollow: Pose = [22, -4, 30, 60, 40, 70, 8, -10, -12, -26, 0, 0],
  lookDown: Pose = [14, 48, 34, 64, 26, 60, 6, -8, -10, -20, 0, 0],
  reach: Pose = [10, 52, 34, 104, 16, 40, 6, -8, -10, -20, 0, 0],
  oh: Pose = [-8, -20, 60, 110, 50, 100, 8, -6, -10, -18, 0, 0],
  // lunch
  shake: Pose = [-4, -10, 120, 128, 60, 80, -16, -14, 18, 0, 0, 0],
  hold: Pose = [0, -6, 62, 118, 58, 112, -16, -14, 18, 0, 0, 0],
  chewing = (k: number): Pose => [4, k, 44, 96, 40, 92, -16, -14, 18, 0, 0, 0],
  pick = (k: number): Pose => [2, -8 + k * 8, 56 + k * 5, 158 - k * 9, 16, 70, -16, -14, 18, 0, 0, 0],
  munch: Pose = [8, 0, 58, 142, 54, 136, -16, -14, 18, 0, 0, 0];

const belly = ({ hip, chest }: Prop['foe']['j']) => between(hip, chest, 0.5);

const middle: Cut = {
  dye: [0.45, 0.62, 0.95],
  wash: 0.6,
  kal: 0,
  act: {
    poses: [
      [12, called, 0.3],
      [34, [30, -14, -40, 40, 60, 110, -40, -60, 50, -30, 0, 0], 0.3],
      [54, set, 0.2],
      [PITCH - 6, kick, 0.18],
      [PITCH + 40, hurl, 0.85],
      [190, gaze, 0.12],
      [FLICK - 4, set, 0.14],
      [DROP + 4, puff, 0.35],
      // without looking
      [BACK, called, 0.2],
      [BACK + 7, [18, 10, 110, 128, 20, 90, -26, -34, 30, -6, 0, 0], 0.7],
      [420, admire, 0.16],
    ],
    foe: [
      [STRIKE, LIMP, 0.2],
      [STRIKE + 18, hollow, 0.7],
      [146, oh, 0.12],
      [172, lookDown, 0.12],
      [204, reach, 0.14],
      [FLICK, oh, 0.14],
      [330, FLOORED, 0.3],
    ],
    faces: [
      [34, 'smug'],
      [PITCH - 6, 'cool'],
      [PITCH + 40, 'rage'],
      [BACK, 'cool'],
      [BACK + 8, 'strain'],
      [420, 'smug'],
    ],
    foeFaces: [
      [44, 'hurt'],
      [STRIKE, 'terror'],
      // did it miss?
      [146, 'cool'],
      [FLICK, 'terror'],
      [DROP, 'dead'],
    ],
    shots: [
      { at: 0, zoom: 1.2, orbit: -0.3, on: 0.4, h: 210, to: { zoom: 1.05, orbit: 0 } },
      {
        at: 36,
        zoom: 3.2,
        orbit: 0.45,
        on: 0,
        look: 'head',
        h: -6,
        cut: true,
        ease: 0.4,
        to: { zoom: 3.8, orbit: 0.3 },
      },
      {
        at: 52,
        zoom: 3.6,
        orbit: -0.45,
        on: 1,
        look: 'head',
        h: -6,
        cut: true,
        ease: 0.4,
        to: { zoom: 4.6 },
      },
      {
        at: 64,
        zoom: 1.35,
        orbit: 0.4,
        on: 0,
        h: 210,
        rise: -160,
        cut: true,
        to: { orbit: 0.15, zoom: 1.5 },
      },
      // along with the ball
      {
        at: PITCH,
        zoom: 1.85,
        orbit: -0.35,
        on: 0.12,
        h: 235,
        cut: true,
        ease: 0.6,
        to: { on: 0.93, orbit: -0.6, zoom: 2.2 },
      },
      { at: STRIKE, zoom: 1.45, orbit: -0.5, on: 1, h: 215, cut: true, ease: 0.3, to: { zoom: 1.6 } },
      // from behind them, he is easy to see
      {
        at: PEEP,
        zoom: 2.3,
        orbit: 1.21,
        on: 1,
        look: 'belly',
        h: 4,
        cut: true,
        ease: 0.5,
        to: { zoom: 4.6 },
      },
      {
        at: PEEP + 26,
        zoom: 3.6,
        orbit: -0.4,
        on: 1,
        look: 'head',
        h: -6,
        cut: true,
        ease: 0.4,
        to: { zoom: 4.1, orbit: -0.25 },
      },
      {
        at: 172,
        zoom: 2.4,
        orbit: -0.85,
        on: 1,
        look: 'belly',
        h: 26,
        cut: true,
        ease: 0.4,
        to: { zoom: 3.1, orbit: -0.7 },
      },
      { at: FLICK - 8, zoom: 1.1, orbit: -0.3, on: 0.5, h: 200, cut: true, to: { zoom: 1.02, orbit: 0 } },
      // from under his boots, with something on its way
      {
        at: DROP + 10,
        zoom: 1.5,
        orbit: 0.45,
        on: 0.02,
        h: 330,
        rise: -290,
        cut: true,
        ease: 0.4,
        to: { orbit: 0.3, h: 280, zoom: 1.6 },
      },
      {
        at: BACK + 11,
        zoom: 2.7,
        orbit: 0.4,
        on: 0,
        ahead: 26,
        look: 'head',
        h: -22,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.1, orbit: 0.2 },
      },
      { at: RAIN[2] + 2, zoom: 1.5, orbit: 0.25, on: 0.04, h: 190, cut: true, ease: 0.3, to: { zoom: 1.75 } },
    ],
    cues: [
      [20, (q) => q.snd.cheer()],
      [44, (q) => (q.snd.hush(0.6), q.snd.play([['flame', 0.5]]))],
      ...times([50, 62, 72], (q) => q.snd.beat()),
      [
        PITCH,
        (q) => {
          q.snd.play([
            ['heave', 0.9],
            ['flame', 0.7],
          ]);
          q.slow(24);
        },
      ],
      build(PITCH + 1, STRIKE),
      [PITCH + 8, (q) => q.cry('foe', 'gasp')],
      [
        STRIKE,
        (q) => {
          const { x, y } = q.gut;
          q.foe.hollow = true;
          q.cry('foe', null);
          q.blow('flesh', 1, [
            ['thud', 1],
            ['stab', 1],
            ['crunch', 1, 0.01],
            ['sub', 1],
            ['splat', 1, 0.04],
            ['spine', 0.5, 0.05],
          ]);
          // all of it out of the back
          erupt(q, { x: x + q.dir * 30, y }, 0.7);
          q.fx.burst(x + q.dir * 40, y, q.dir, 460);
          q.fx.blood(x + q.dir * 40, y, q.dir, 90, 1.7, 0.8);
          q.fx.gore.spill(x + q.dir * 40, y, q.dir, 11, 1.8, [
            'spine',
            'liver',
            'stomach',
            'kidney',
            'meat',
            'strip',
            'kidney',
            'ribs',
          ]);
          q.fx.sparks(x, y, q.dir, 40, ['#ff8a1f', '#ffe14a', '#fff']);
        },
      ],
      // whatever was behind them
      [STRIKE + 20, (q) => (q.snd.play([['shatter', 0.5]]), q.shake(8))],
      [138, (q) => (q.snd.hush(0.9), q.cry('foe', 'gasp'))],
      ...times([150, 166], (q) => q.snd.beat()),
      // a look, and then a hand
      [160, (q) => q.snd.play([['drip', 0.6]])],
      [180, (q) => q.snd.play([['squish', 0.7]])],
      [192, (q) => q.snd.play([['slurp', 0.5]])],
      [200, (q) => q.cry('foe', 'gurgle')],
      [FLICK, (q) => q.snd.play([['whoosh', 0.35]])],
      [
        DROP,
        (q) => {
          q.cry('foe', null);
          q.blow(
            'blunt',
            0.45,
            [
              ['fall', 1],
              ['squish', 0.9, 0.02],
            ],
            { x: q.gut.x, y: -20 },
          );
          thump(q, q.gut.x, 0.6);
        },
      ],
      [BACK - 18, (q) => q.snd.play([['whoosh', 0.6]])],
      [
        BACK,
        (q) => {
          const at = palm(q.own);
          q.blow(
            'flesh',
            0.7,
            [
              ['smack', 1],
              ['squish', 1, 0.01],
              ['pop', 0.6, 0.02],
              ['gush', 0.8, 0.04],
            ],
            at,
          );
          for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 44, 1, 1.7);
          q.fx.burst(at.x, at.y, -q.dir, 160);
          q.fx.gore.spill(at.x, at.y, q.dir, 5, 0.8, ['meat', 'strip', 'tooth', 'strip', 'kidney']);
          q.fx.splatLens(5, 1);
        },
      ],
      [BACK + 14, (q) => q.snd.cheer()],
      // and the rest of the order. He doesn't move
      ...times(
        RAIN.map((at) => at - 24),
        (q, i) => {
          const { hip } = q.own.j;
          for (const [k, kind] of RAINED[i].entries())
            q.fx.gore.add(kind, hip.x + q.dir * [95, -70, 60, 130][(i + k) % 4], -760 - k * 70, 0, 15);
        },
      ),
      ...times(RAIN, (q, i) => {
        const x = q.own.j.hip.x + q.dir * [95, -70, 60, 130][i];
        q.blow(
          'flesh',
          0.3 + i * 0.05,
          [
            ['splat', 0.9],
            [(['wet', 'squish', 'thud', 'crunch'] as const)[i], 0.8, 0.01],
          ],
          { x, y: -12 },
        );
        q.fx.splash(x, 26, 1.4);
      }),
    ],
  },
  each(q, n) {
    if (n > STRIKE && n < DROP && n % 5 === 0)
      q.fx.blood(q.gut.x, q.gut.y + 30, n % 2 ? 1 : -1, 5, 0.35, 0.8);
    // turned so that the hole lines up with whoever made it
    q.foe.warp.turn = n >= PEEP && n < PEEP + 26 ? -q.dir * 1.02 : 0;
    if (n >= 44 && n < STRIKE) {
      const at = pitched(q, n);
      if (n % 3 === 0) q.fx.mist(at.x, at.y - 8, 1, n < PITCH ? 0.25 : 0.4, 24);
      if (n >= PITCH) q.fx.sparks(at.x, at.y, -q.dir, 3, ['#ff8a1f', '#ffe14a', '#fff']);
    }
  },
  // smoking in his hand, then on its way, then somewhere over the fence
  set({ own, foe, n, t, dir }) {
    if (n > BACK - 22) {
      // what goes up
      const at = landing(own, dir, n);
      return [{ id: 'ball', x: at.x, y: at.y, z: at.z, rz: Math.min(n, BACK) * 0.5 }];
    }
    if (n < 40 || n > STRIKE + 20) return [];
    const at = pitched({ own, foe, dir }, n);
    return [{ id: 'ball', ...at, rz: n < PITCH ? 0.4 : -dir * t * 0.8, ry: 0.5 }];
  },
  draw(c, { own, foe, n, t, dir }) {
    if (n < STRIKE) return;
    if (n > BACK - 22) {
      // somebody's eye went with it, and a good length of the rest
      const at = landing(own, dir, n),
        held = ramp(n, BACK, BACK + 6);
      organ(c, 'eye', { x: at.x + dir * 5, y: at.y - 9, z: at.z + 13 }, 0.95, 0.2);
      for (const s of [1, -1])
        guts(
          c,
          Array.from({ length: 9 }, (_, i) => ({
            x: at.x + s * (4 + Math.min(i, 3) * 5) * held + Math.sin(t * 0.13 + i * 0.8 + s) * i * 1.6,
            y: at.y + i * (s > 0 ? 17 : 12) * (held * 2 - 1),
            z: at.z + s * 9,
          })),
          13,
        );
    }
    const gut = belly(foe.j),
      down = ramp(n, DROP - 12, DROP);
    for (const [x, l, z] of [
      [-12, 46, 30],
      [9, 70, 34],
      [-2, 58, 27],
    ])
      guts(
        c,
        Array.from({ length: 8 }, (_, i) => ({
          x: gut.x + x + Math.sin(i * 0.9 + t * 0.08 + x) * 5 + (i / 7) * l * down,
          y: gut.y + 16 + (i / 7) * l * (1 - down),
          z,
        })),
        10,
      );
  },
};
/** Where it comes down. */
function landing(own: Prop['own'], dir: number, n: number): Required<Place> {
  const hand = palm(own),
    k = Math.min(1, (n - BACK + 22) / 22);
  return { x: hand.x + dir * (1 - k) * 130, y: hand.y - 10 - (1 - k * k) * 700, z: hand.z };
}
/** What else does. */
const RAINED: PieceKind[][] = [
  ['liver'],
  ['lung', 'kidney'],
  ['stomach', 'bone'],
  ['spine', 'meat', 'heart'],
];
/** Where the ball is. */
function pitched({ own, foe, dir }: Pick<Prop, 'own' | 'foe' | 'dir'>, n: number) {
  const hand = palm(own),
    gut = belly(foe.j),
    k = (n - PITCH) / (STRIKE - PITCH);
  if (n < PITCH) return hand;
  return k < 1
    ? { ...between(hand, gut, k), z: hand.z * (1 - k) }
    : { x: gut.x + dir * (n - STRIKE) * 60, y: gut.y - (n - STRIKE) * 4, z: 0 };
}

const frank = (A: Attacks): Cut => ({
  dye: [1.05, 0.9, 0.62],
  wash: 0.35,
  kal: 0.2,
  act: {
    poses: [
      [TOSS - 2, A.chp.wind, 0.5],
      [TOSS + 16, A.chp.hit, 0.85],
      [CLAP + 6, gaze, 0.2],
      [MUSTARD + 44, shake, 0.25],
      [SERVED + 4, hold, 0.14],
      ...BITES.flatMap((at): [number, Pose, number][] => [
        [at - 8, hold, 0.2],
        [at + 6, munch, 0.4],
      ]),
      ...[230, 238, 246].map((at, i): [number, Pose, number] => [at, i % 2 ? chewing(8) : chewing(-6), 0.3]),
      ...PICKS.map((at, i): [number, Pose, number] => [at + 6, pick(i % 2), 0.35]),
      [BURP - 1, [-12, 8, 20, 70, 16, 70, -16, -14, 18, 0, 0, 0], 0.2],
      [BURP + 10, [18, -22, 58, 118, 16, 60, -20, -30, 24, -4, 0, 0], 0.7],
      [FLIP - 3, [4, 24, 48, 116, 16, 70, -16, -14, 18, 0, 0, 0], 0.25],
      [FLIP + 6, [-6, -20, 84, 128, 16, 60, -16, -14, 18, 0, 0, 0], 0.6],
      [GOT, [-16, -42, 20, 60, 20, 60, -22, -24, 26, -4, 0, 0], 0.25],
      [GOT + 5, [8, 12, 24, 70, 20, 70, -16, -14, 18, 0, 0, 0], 0.7],
      [420, called, 0.12],
    ],
    foe: [
      [TOSS, LIMP, 0.3],
      [CLAP, [-10, -30, 150, 170, -40, -60, 30, 10, -10, -40, 0, 0], 0.3],
    ],
    faces: [
      [TOSS + 16, 'rage'],
      [SERVED, 'cool'],
      ...BITES.flatMap((at): [number, 'terror' | 'rage'][] => [
        [at - 2, 'rage'],
        [at + 6, 'rage'],
      ]),
      [PICKS[0], 'strain'],
      [PICKS[2] + 6, 'rage'],
      [BURP, 'strain'],
      [BURP + 10, 'yawn'],
      [GOT - 6, 'cool'],
      [GOT, 'yawn'],
      [GOT + 6, 'strain'],
      [420, 'smug'],
    ],
    foeFaces: [
      [TOSS, 'terror'],
      [32, null],
      [CLAP, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.25, orbit: -0.3, on: 0.5, h: 220, to: { orbit: -0.1, h: 260 } },
      {
        at: 24,
        zoom: 1.05,
        orbit: 0.35,
        on: 0.8,
        h: 190,
        rise: 120,
        cut: true,
        to: { orbit: 0.1, zoom: 1.15 },
      },
      // it closes on a scream
      { at: 41, zoom: 1.9, orbit: 0.12, on: 1, h: 190, rise: 330, cut: true, ease: 0.6, to: { zoom: 2.5 } },
      { at: CLAP - 3, zoom: 1.3, orbit: 0.15, on: 1, h: 180, rise: 90, cut: true, ease: 0.2 },
      {
        at: CLAP + 12,
        zoom: 1.5,
        orbit: -0.35,
        on: 1,
        ahead: -10,
        h: 170,
        rise: 190,
        cut: true,
        to: { orbit: 0.3, zoom: 1.7 },
      },
      { at: MUSTARD + 40, zoom: 1.1, orbit: 0.2, on: 0.4, h: 210, cut: true, to: { on: 0, zoom: 1.5 } },
      {
        at: SERVED + 6,
        zoom: 2.6,
        orbit: 0.4,
        on: 0,
        look: 'head',
        h: -16,
        ahead: 26,
        cut: true,
        ease: 0.4,
        to: { zoom: 3.3, orbit: 0.25 },
      },
      {
        at: BITES[1] - 8,
        zoom: 3.4,
        orbit: 0.1,
        on: 0,
        look: 'head',
        h: -8,
        ahead: 26,
        cut: true,
        ease: 0.4,
        to: { zoom: 3.7, orbit: 0.45 },
      },
      {
        at: 238,
        zoom: 3,
        orbit: 0.45,
        on: 0,
        look: 'head',
        h: -12,
        ahead: 12,
        cut: true,
        ease: 0.4,
        to: { zoom: 3.5, orbit: 0.2 },
      },
      {
        at: BURP - 6,
        zoom: 2.3,
        orbit: 0.3,
        on: 0,
        look: 'head',
        h: -26,
        ahead: 34,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.5 },
      },
      // up it goes
      {
        at: FLIP - 1,
        zoom: 1.85,
        orbit: 0.35,
        on: 0,
        h: 330,
        rise: -210,
        cut: true,
        ease: 0.4,
        to: { h: 305 },
      },
      {
        at: GOT - 3,
        zoom: 3.2,
        orbit: 0.4,
        on: 0,
        look: 'head',
        h: -10,
        cut: true,
        ease: 0.6,
        to: { zoom: 3.5, orbit: 0.2 },
      },
    ],
    cues: [
      [
        TOSS,
        (q) => {
          q.blow(
            'blunt',
            0.5,
            [
              ['smack', 1],
              ['crack', 0.8],
              ['thud', 0.7],
              ['heave', 0.6, 0.03],
            ],
            q.foe.j.head,
          );
          q.cry('foe', 'yell');
        },
      ],
      [32, (q) => q.snd.hush(0.4)],
      [44, (q) => (q.snd.play([['heave', 0.6]]), q.cry('foe', 'scream'))],
      [
        CLAP,
        (q) => {
          // squeezed out at both ends of something soft
          q.blow('flesh', 1, [
            ['cloth', 0.9],
            ['thud', 0.9],
            ['squish', 1],
            ['crunch', 1, 0.01],
            ['sub', 1],
            ['gush', 0.9, 0.05],
          ]);
          for (const s of [1, -1]) {
            const x = q.gut.x + s * 230;
            q.fx.burst(x, q.gut.y, s, 300);
            q.fx.blood(x, q.gut.y, s, 60, 1.3, 1);
            q.fx.gore.spill(x, q.gut.y, s, 6, 1.4, ['eye', 'strip', 'meat', 'kidney', 'tooth', 'liver']);
          }
          q.fx.splatLens(6, 1.1);
          q.wave(q.gut, 1.6);
          q.shake(28);
        },
      ],
      // it is not quite dead
      [CLAP + 12, (q) => q.cry('foe', 'muffled')],
      ...times([MUSTARD, MUSTARD + 12, MUSTARD + 24], (q) => q.snd.play([['squirt', 0.8]])),
      [MUSTARD + 38, (q) => q.cry('foe', 'whimper')],
      [
        SERVED,
        (q) => {
          q.snd.play([
            ['cloth', 0.7],
            ['smack', 0.4],
          ]);
          q.snd.ching();
        },
      ],
      [SERVED + 12, (q) => q.cry('foe', 'muffled')],
      ...times(BITES, (q, i) => {
        const { head } = q.own.j,
          at = { x: head.x + q.dir * 34, y: head.y + 14 };
        if (!i) q.cry('foe', null);
        q.blow(
          'bone',
          0.36,
          [
            [i === 1 ? 'crunch' : 'snap', 0.9],
            ['chew', 1, 0.02],
            ['squish', 0.6],
          ],
          at,
        );
        for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 26 + i * 14, 0.8, 1.8);
        q.fx.gore.spill(at.x, at.y, q.dir, 3 + i, 0.7, ['meat', 'strip', 'tooth']);
      }),
      ...times([232, 240], (q) => q.snd.play([['chew', 0.7]])),
      [BITES[2] + 30, (q) => q.snd.play([['gulp', 0.9]])],
      // there is a bit of somebody between his teeth
      ...times(PICKS, (q, i) => {
        const at = bite(q.own);
        q.snd.play([[i === 1 ? 'pop' : 'click', 0.5], ...(i === 2 ? ([['squish', 0.6]] as Layer[]) : [])]);
        q.fx.gore.spill(at.x, at.y, q.dir, 1, 0.5, [i === 1 ? 'strip' : 'tooth']);
        q.fx.blood(at.x, at.y, q.dir, 5, 0.4, 0.8);
      }),
      // and not all of them agrees with him
      [
        BURP,
        (q) => {
          const at = bite(q.own);
          q.blow(
            'flesh',
            0.4,
            [
              ['gulp', 0.7],
              ['pop', 0.7, 0.1],
              ['slurp', 0.5, 0.12],
            ],
            at,
          );
          q.cry('own', 'burp');
          q.fx.mist(at.x + q.dir * 20, at.y, 6, 0.9, 40);
          q.fx.gore.spill(at.x, at.y, q.dir, 5, 0.9, ['bone', 'tooth', 'strip', 'tooth', 'meat']);
          q.fx.blood(at.x, at.y, q.dir, 24, 0.9, 1);
        },
      ],
      [FLIP, (q) => q.snd.play([['whoosh', 0.4]])],
      [
        GOT,
        (q) => {
          const at = bite(q.own);
          q.blow(
            'flesh',
            0.45,
            [
              ['pop', 1],
              ['crunch', 0.7, 0.02],
              ['squirt', 0.8, 0.03],
            ],
            at,
          );
          for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 22, 0.8, 1.3);
          q.fx.splatLens(3, 0.7);
        },
      ],
      [GOT + 10, (q) => q.snd.cheer()],
    ],
  },
  set({ own, foe, n, t, dir }): Placed[] {
    if (n < 28 || n >= BITES[2]) return [];
    const h1 = palm(own),
      h2 = palm(own, true),
      x0 = foe.j.hip.x + (n < CLAP ? -(foe.j.hip.x - (foe.j.hip.x + foe.j.chest.x) / 2) : 0),
      shut = ramp(n, 30, CLAP),
      served = ramp(n, MUSTARD + 40, SERVED),
      wriggle = n > CLAP && n < BITES[0] ? Math.sin(t * 0.9) * 0.05 * (Math.sin(t * 0.13) > 0 ? 1 : 0.2) : 0,
      s = 1 - served * 0.76,
      { head } = own.j,
      bite = Math.max(0, ...BITES.map((at) => ramp(n, at - 9, at - 1) * (1 - ramp(n, at + 4, at + 12)))),
      long = n >= BITES[1] ? 34 : 54,
      // between his hands, and with one end between his teeth
      hand = between(
        { x: (h1.x + h2.x) / 2 + dir * 16, y: (h1.y + h2.y) / 2 - 6 },
        { x: head.x + dir * (20 + long), y: head.y + 14 },
        bite,
      ),
      x = x0 + (hand.x - x0) * served,
      y = -165 + (hand.y + 165) * served - Math.sin(served * Math.PI) * 130,
      apart = 46 + (1 - shut) * 560,
      turn = served * Math.PI * 2 * dir,
      z = (served * (h1.z + h2.z)) / 2,
      all: Placed[] = [
        {
          id: 'bun',
          x: x - Math.sin(turn) * apart * s,
          y,
          z: z - Math.cos(turn) * apart * s,
          ry: turn,
          rx: (1 - shut) * -1.2,
          rz: wriggle,
          s,
        },
        {
          id: 'bun',
          x: x + Math.sin(turn) * apart * s,
          y,
          z: z + Math.cos(turn) * apart * s,
          ry: turn + Math.PI,
          rx: (1 - shut) * -1.2,
          rz: -wriggle,
          s,
        },
      ];
    if (n < CLAP) return all;
    const eaten = n >= BITES[0];
    all.push({
      id: eaten ? 'stump' : 'frank',
      x,
      y: y - 26 * s,
      z,
      ry: eaten ? (dir > 0 ? Math.PI : 0) : turn,
      rz: wriggle,
      s: s * (n >= BITES[1] ? 0.7 : eaten ? 1.05 : 1.2),
    });
    const squeezed = ramp(n, MUSTARD, MUSTARD + 36);
    if (squeezed > 0 && !eaten)
      all.push({
        id: 'mustard',
        x: x - dir * (1 - squeezed) * 176 * s,
        y: y - 78 * s,
        z,
        ry: turn,
        rz: wriggle,
        s: [Math.max(0.02, squeezed) * s, s, s],
      });
    return all;
  },
  // the toothpick, and then the one that got away
  draw(c, { own, n }) {
    const hand = palm(own),
      lip = bite(own);
    if (n >= PICKS[0] - 6 && n < BURP - 4)
      organ(
        c,
        'bone',
        { x: (hand.x + lip.x) / 2, y: (hand.y + lip.y) / 2, z: hand.z + 8 },
        0.42,
        Math.atan2(lip.y - hand.y, lip.x - hand.x),
      );
    if (n < BURP + 2 || n >= GOT) return;
    const out = ramp(n, BURP + 2, BURP + 8),
      k = Math.max(0, (n - FLIP) / (GOT - FLIP)),
      from = between(lip, { x: hand.x, y: hand.y - 14 }, out),
      at = between(from, lip, k);
    organ(
      c,
      'eye',
      { x: at.x, y: at.y - Math.sin(k * Math.PI) * 190, z: hand.z + (lip.z - hand.z) * k + 6 },
      0.9,
      k * 9,
    );
  },
});
/** His mouth. */
function bite({ j: { head }, face }: Prop['own']): Required<Place> {
  return { x: head.x + face * 20, y: head.y + 16, z: 24 };
}

export const cuts: Cuts = (A) => ({
  first: {
    dye: [0.7, 0.85, 1.15],
    wash: 0.4,
    kal: 0.4,
    // one for each strike
    draw(c, { own, n }) {
      if (n < JUGGLE) return;
      (['heart', 'brain', 'liver'] as const).forEach((kind, i) => {
        const u = (n - JUGGLE) / 26 + (i * 2) / 3,
          k = u % 1,
          far = Math.floor(u) % 2 === 1,
          a = palm(own, far),
          b = palm(own, !far);
        organ(
          c,
          kind,
          {
            x: a.x + (b.x - a.x) * k,
            y: a.y + (b.y - a.y) * k - 12 - Math.sin(k * Math.PI) * 124,
            z: a.z + (b.z - a.z) * k,
          },
          kind === 'liver' ? 0.8 : 1,
          u * 2.4,
        );
      });
    },
    act: {
      poses: [],
      foeFaces: [
        [34, 'terror'],
        [84, null],
        // where did he go?
        [94, 'cool'],
        [104, null],
        [128, 'terror'],
      ],
      faces: [
        [150, 'rage'],
        [300, 'smug'],
      ],
      shots: [
        { at: 0, zoom: 1.2, orbit: -0.35, on: 0.5, h: 220, to: { zoom: 1.35, orbit: -0.2 } },
        { at: 9, zoom: 3.8, orbit: 0.4, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4.4 } },
        { at: 27, zoom: 1.7, orbit: 0.4, on: 0.9, h: 170, cut: true, to: { zoom: 1.9, orbit: 0.25 } },
        { at: 52, zoom: 1.6, orbit: -0.38, on: 0.9, h: 220, cut: true, to: { zoom: 1.8, orbit: -0.2 } },
        { at: 80, zoom: 1.9, orbit: 0.3, on: 1, h: 250, cut: true, to: { zoom: 2 } },
        {
          at: 92,
          zoom: 1.4,
          orbit: 0.35,
          on: 0.6,
          h: 250,
          rise: -210,
          cut: true,
          to: { orbit: 0.2, h: 290 },
        },
        {
          at: 106,
          zoom: 3.6,
          orbit: 0.2,
          on: 1,
          look: 'head',
          h: -8,
          cut: true,
          ease: 0.5,
          to: { zoom: 4.6, roll: 0.08 },
        },
        { at: 123, zoom: 1.35, orbit: 0.1, on: 0.75, h: 230, cut: true, ease: 0.12, to: { zoom: 1.08 } },
        {
          at: 168,
          zoom: 1.5,
          orbit: -0.5,
          on: 0.7,
          h: 110,
          rise: 120,
          cut: true,
          to: { orbit: 0.2, zoom: 1.7 },
        },
        {
          at: JUGGLE - 4,
          zoom: 1.9,
          orbit: 0.4,
          on: 0,
          h: 270,
          rise: -90,
          cut: true,
          to: { orbit: 0.1, zoom: 2.3 },
        },
      ],
      cues: [
        snaps(34, 'leg', { force: 0.8 }),
        snaps(62, 'ribs'),
        // a knee, a rib or six, and a face
        ...times([34, 62, 96], (q, i) => {
          q.blow(
            'bone',
            0.45 + i * 0.08,
            (
              [
                [
                  ['smack', 0.9],
                  ['snap', 0.9],
                ],
                [
                  ['thud', 1],
                  ['smack', 0.6],
                  ['crunch', 1, 0.01],
                ],
                [
                  ['smack', 1],
                  ['thud', 0.7],
                  ['skull', 1],
                  ['teeth', 0.9, 0.06],
                ],
              ] as Layer[][]
            )[i],
            i < 2 ? { x: q.gut.x, y: q.gut.y - 40 * i } : q.foe.j.head,
          );
          q.cry('foe', (['yell', 'scream', 'choke'] as const)[i]);
          if (i) q.hang();
          q.fx.gore.spill(q.gut.x, q.gut.y - 40 * i, q.dir, 2 + i, 1.1, ['tooth', 'meat', 'eye']);
        }),
        build(98, 128),
        [114, (q) => q.cry('foe', 'whimper')],
        [
          128,
          (q) => {
            // in three
            q.blow('bone', 1, [
              ['snap', 1],
              ['pop', 1, 0.02],
              ['spine', 0.7, 0.03],
              ['rip', 0.8, 0.02],
              ['sub', 1],
              ['splat', 1, 0.08],
            ]);
            q.snd.cheer();
          },
        ],
        // nothing like a fresh one
        ...times([JUGGLE, JUGGLE + 17, JUGGLE + 34, JUGGLE + 52, JUGGLE + 69], (q) =>
          q.snd.play([['squish', 0.45]]),
        ),
      ],
    },
  },
  second: middle,
  secret: frank(A),
});
