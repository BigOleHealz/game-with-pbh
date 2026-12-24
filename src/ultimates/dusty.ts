// HIGH NOON. Roped, reeled in on to a boot, beaten against the floor on both sides, branded, and kicked out.
import type { MoveId, Spot, Ultra } from '../moves.ts';
import { wrestle, type Atk, type Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { between, build, FLOORED, noose, palm, roped, STANCE, type Cue, type Show, snaps } from './show.ts';

/** Where he stands, and the frames on which the victim meets the floor: behind him, in front, and again. */
const POST = -265,
  SLAMS = [46, 60, 72, 82],
  BRAND = 97;

/** Over his head at the end of the rope and down on the other side, faster and faster. */
function swing(from: number, to: number, back: boolean): Spot[] {
  const n = Math.ceil((to - from) / 2);
  return Array.from({ length: n }, (_, i) => {
    const k = ((i + 1) / n) ** 1.7,
      a = Math.PI * (back ? k : 1 - k);
    return {
      at: from + Math.round(((i + 1) / n) * (to - from)),
      x: POST + Math.cos(a) * 205,
      y: -Math.sin(a) * 400,
      rot: -90 + (a * 180) / Math.PI,
    };
  });
}

export const ultra: Ultra = {
  name: 'HIGH NOON',
  room: [540, 60],
  own: [
    { at: 0, x: POST },
    { at: 200, x: POST },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: 10, x: 0 },
    { at: 19, x: POST + 118, y: -70, rot: 16, slam: true },
    { at: 27, x: POST + 128, y: -60, rot: 24 },
    { at: 32, x: POST + 205, y: -30, rot: -80 },
    ...swing(32, SLAMS[0], true),
    ...swing(SLAMS[0] + 1, SLAMS[1], false),
    ...swing(SLAMS[1] + 1, SLAMS[2], true),
    ...swing(SLAMS[2] + 1, SLAMS[3], false),
    { at: 85, x: POST + 205, y: 0, rot: -90 },
    { at: 94, x: POST + 178, y: -4, rot: -6 },
    { at: 112, x: POST + 178, y: -4, rot: -6 },
    { at: 120, x: POST + 112, y: 0, rot: -4 },
    { at: 200, x: POST + 112, y: 0, rot: -4 },
  ],
  hits: [
    { at: 20, dmg: 4, y: -170, gore: 3, kind: 'blunt', power: 'heavy', stop: 8 },
    ...SLAMS.map((at) => ({ at, dmg: 4, y: -30, gore: 4, kind: 'blunt' as const, stop: 6 })),
    { at: BRAND, dmg: 2, y: -210, gore: 1, kind: 'blunt', stop: 4 },
    { at: BRAND + 10, dmg: 2, y: -210, gore: 1, kind: 'blunt', stop: 0 },
  ],
  end: { at: 124, dmg: 16, y: -200, gore: 7, kind: 'blunt', vx: 15, vy: -12 },
  fatal: {
    own: [{ at: 0, x: POST }],
    foe: [
      { at: 0, x: POST + 110 },
      { at: 12, x: POST + 175 },
      { at: 20, x: POST + 175 },
      { at: 48, x: POST + 158, y: -46, rot: 0 },
    ],
    hits: [],
    kill: { at: 52, style: 'waist', stop: 16 },
    end: 200,
  },
};

const { hoist, slam } = wrestle(STANCE),
  heave: Pose = [-26, -10, 76, 120, 60, 116, -40, -60, 56, 4, 0, 0],
  strain: Pose = [-34, -20, 70, 124, 56, 118, -52, -66, 70, 10, 0, 0],
  brand: Pose = [24, -12, 86, 94, -40, 40, ...STANCE, 0, 0],
  draw: Pose = [-8, 0, -40, 20, 30, 90, ...STANCE, 0, 0],
  watch: Pose = [6, 10, 20, 70, -10, 20, -16, -14, 16, 2, 0, 0],
  tip: Pose = [2, 18, 20, 70, 100, 196, -16, -14, 16, 2, 0, 0],
  tied: Pose = [6, 20, 12, 20, -12, 4, 4, -20, -10, -34, 0, 0];

/** Red-hot iron on skin. */
const press = (q: Cue, k: number) => {
  const at = { x: q.own.j.h1.x + q.dir * 96, y: q.own.j.h1.y + 10 };
  q.snd.sizzle();
  q.blow('flesh', 0.35, [['stretch', 0.3 + k * 0.3]], at);
  q.wound(q.gut, 0.9);
  for (const s of [1, -1]) q.fx.sparks(at.x, at.y, s, 12, ['#ff8a1f', '#ffe14a', '#fff']);
  q.fx.mist(at.x, at.y - 30, 3, 0.7, 40);
};
const waist = ({ hip, chest }: Cue['foe']['j']) => between(hip, chest, 0.3);

export const show = (A: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [1.35, 0.78, 0.26],
  wash: 0.72,
  kal: 0,
  omen: { pose: P.win, zoom: 1.75, h: 232, orbit: 0.3 },
  scene: {
    poses: [
      [9, heave, 0.4],
      [17, A.lk.wind, 0.55],
      [29, A.lk.hit, 0.8],
      ...SLAMS.flatMap((at, i): [number, Pose, number][] => [
        [at - 4 + i, hoist, 0.4],
        [at + 3 - (i ? 1 : 0), slam, 0.6],
      ]),
      [93, draw, 0.35],
      [115, brand, 0.55],
      [122, A.lk.wind, 0.5],
      [150, A.lk.hit, 0.85],
    ],
    foe: [
      [19, [30, 10, 40, 50, 50, 60, 60, 20, 50, 10, 0, 0], 0.4],
      [84, FLOORED, 0.25],
      [96, tied, 0.3],
      [200, [-16, -44, 20, 30, -20, 4, 10, -20, -14, -40, 0, 0], 0.35],
    ],
    foeFaces: [
      [18, 'terror'],
      [84, null],
      [BRAND, 'terror'],
      [112, null],
      [124, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.05, orbit: -0.2, on: 0.5, ease: 0.2 },
      { at: 18, zoom: 1.45, orbit: 0.32, on: 0.6, h: 170, ease: 0.3 },
      // under them as they come over the top, then at the height of the floor
      { at: 32, zoom: 0.94, orbit: 0.2, on: 0, h: 250, rise: -190, cut: true, to: { orbit: -0.15 } },
      { at: 58, zoom: 1.05, orbit: -0.3, on: 0, h: 190, rise: -120, cut: true, to: { orbit: 0.25 } },
      // the iron, and whoever it is for
      {
        at: 86,
        zoom: 3.3,
        orbit: 0.45,
        on: 1,
        look: 'head',
        h: -14,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.8 },
      },
      { at: BRAND - 2, zoom: 2.15, orbit: 0.3, on: 1, look: 'belly', h: 34, cut: true, to: { zoom: 2.35 } },
      { at: 116, zoom: 1.2, orbit: 0.15, on: 0.8, h: 200, rise: -90, cut: true, to: { zoom: 1.1 } },
    ],
    cues: [
      [1, (q) => q.snd.play([['whoosh', 0.6]])],
      [
        10,
        (q) => {
          // it goes tight, and off they go
          q.blow('cloth', 0.8, [
            ['lash', 1],
            ['rope', 0.8, 0.03],
          ]);
          q.cry('foe', 'choke');
        },
      ],
      snaps(20, 'ribs'),
      [
        20,
        (q) => {
          q.blow('bone', 0.65, [
            ['thud', 1],
            ['smack', 0.7],
            ['crunch', 1, 0.01],
          ]);
          q.hang();
        },
      ],
      [32, (q) => (q.snd.play([['heave', 0.9]]), q.cry('foe', 'yell'))],
      ...SLAMS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          q.blow('stone', 0.55 + i * 0.09, [
            ['fall', 1],
            [(['crack', 'crunch', 'snap', 'spine'] as const)[i], 1, 0.01],
            [(['wet', 'squish', 'splat', 'gush'] as const)[i], 0.9, 0.03],
          ]);
          if (i === 1) q.cry('foe', 'scream');
          if (i === 3) q.cry('foe', 'choke');
          q.fx.gutSpill(q.gut.x, -24, i % 2 ? 1 : -1, i > 1 ? 1 : 0);
          q.wave(q.gut, 0.6 + i * 0.2);
        },
      ]),
      ...SLAMS.slice(0, 3).map((at): [number, (q: Cue) => void] => [
        at + 4,
        (q) =>
          q.snd.play([
            ['whoosh', 0.7],
            ['rope', 0.4],
          ]),
      ]),
      [86, (q) => q.snd.hush(0.25)],
      [90, (q) => q.cry('foe', 'whimper')],
      [BRAND, (q) => (press(q, 0), q.cry('foe', 'scream'))],
      [BRAND + 10, (q) => press(q, 1)],
      build(BRAND + 11, 124),
      [
        124,
        (q) => {
          q.cry('foe', 'shriek');
          q.blow('blunt', 1, [
            ['smack', 0.8],
            ['thud', 1],
            ['pop', 0.9, 0.01],
            ['spine', 0.8, 0.01],
            ['sub', 1],
            ['splat', 0.8, 0.05],
          ]);
        },
      ],
    ],
  },
  fatal: {
    poses: [
      [8, A.bsp.wind, 0.4],
      [16, A.bsp.hit, 0.6],
      [30, heave, 0.4],
      [52, strain, 0.12],
      [78, heave, 0.6],
      [118, watch, 0.09],
      [172, tip, 0.12],
      [200, watch, 0.1],
    ],
    faces: [
      [52, 'strain'],
      [78, 'rage'],
      [200, 'smug'],
    ],
    foe: [
      [18, tied, 0.3],
      [80, [-20, -50, -60, -70, 70, 60, 20, -20, -20, -50, 0, 0], 0.2],
    ],
    foeFaces: [[52, 'terror']],
    shots: [
      { at: 0, zoom: 1.25, orbit: -0.3, on: 0.5, ease: 0.15 },
      { at: 16, zoom: 3.8, orbit: 0.4, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4.4 } },
      { at: 34, zoom: 2.2, orbit: 0.3, on: 1, look: 'belly', cut: true, to: { zoom: 2.5, orbit: 0.1 } },
      { at: 48, zoom: 1.3, orbit: 0.12, on: 0.72, h: 215, cut: true, ease: 0.2, to: { zoom: 1.12 } },
      // the half that can still look
      {
        at: 84,
        zoom: 1.5,
        orbit: -0.3,
        on: 1,
        ahead: 110,
        h: 50,
        rise: 90,
        cut: true,
        to: { orbit: 0.2, zoom: 1.8, ahead: 150 },
      },
      { at: 122, zoom: 1.9, orbit: 0.5, on: 0, h: 250, rise: -90, cut: true, to: { orbit: 0.25, zoom: 2.7 } },
    ],
    cues: [
      [
        8,
        (q) => {
          q.blow('cloth', 0.8, [
            ['lash', 1],
            ['cloth', 0.6],
          ]);
          q.cry('foe', 'gasp');
        },
      ],
      build(16, 52),
      ...[24, 30, 35, 39, 43, 46, 49].map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          const at = waist(q.foe.j),
            layers: Layer[] = [
              ['rope', 0.8],
              [i > 3 ? 'pop' : 'stretch', 0.4 + i * 0.08],
              [i % 2 ? 'squish' : 'grind', 0.3 + i * 0.06, 0.01],
            ];
          q.blow('flesh', 0.3 + i * 0.03, layers, at);
          if (i === 1) q.cry('foe', 'choke');
          q.fx.gore.spill(at.x, at.y, i % 2 ? 1 : -1, 1, 0.7, ['meat', 'strip']);
        },
      ]),
      [
        52,
        (q) => {
          q.cry('foe', null);
          q.blow(
            'flesh',
            1,
            [
              ['lash', 1],
              ['snap', 1],
              ['rip', 1, 0.01],
              ['sub', 1],
              ['gush', 1, 0.05],
            ],
            waist(q.foe.j),
          );
        },
      ],
      // the top half has not noticed yet
      [74, (q) => q.cry('foe', 'gurgle')],
      [104, (q) => q.cry('foe', null)],
    ],
  },
  set({ own, foe, part, n, t }) {
    const { hip, chest } = foe.j,
      hand = palm(own),
      at = { ...waist(foe.j), z: 0 },
      turn = Math.atan2(chest.y - hip.y, chest.x - hip.x) + Math.PI / 2;
    // render.ts throws the rope, as for any move that pulls
    if (part === 'scene' && n < 92)
      return [...roped(hand, at, n < 9 ? 30 - n * 3 : 0), noose(at, 38, 32, turn)];
    if (part === 'fatal') {
      const cut = n >= 52,
        out = Math.min(1, Math.max(0, (n - 8) / 6)),
        spin = { x: hand.x + Math.cos(t * 0.55) * 46, y: hand.y - 34 + Math.sin(t * 0.55) * 12 },
        tight = Math.min(1, Math.max(0, (n - 18) / 32)),
        // once there is nobody in it, it drops, and he has it back
        fall = Math.min(1, (n - 52) / 16),
        to = cut
          ? { x: hand.x + own.face * 60 * (1 - fall), y: hand.y + 30 + 130 * fall, z: 20 }
          : { ...between(spin, at, out), z: 0 };
      return [
        ...roped(hand, to, cut ? 26 : 24 * (1 - tight)),
        noose(to, cut ? 26 : 44 - tight * 32, cut ? 22 : 36 - tight * 25, cut ? 1.4 : 0),
      ];
    }
    if (part !== 'scene' || n < 84 || n > 121) return [];
    const rz = own.face > 0 ? -0.12 : Math.PI + 0.12,
      tip = 96;
    return [
      { id: 'iron', ...hand, rz },
      { id: 'shoe', x: hand.x + own.face * tip, y: hand.y + tip * 0.12, z: hand.z, rz, s: 1.05 },
    ];
  },
});
