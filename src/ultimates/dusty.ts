// HIGH NOON. Roped, reeled in on to a boot, beaten against the floor on both sides, branded, and kicked out.
// If that kills them, the half that crawls away is a calf, and this is a rodeo.
import type { MoveId, Spot, Ultra } from '../moves.ts';
import { wrestle, type Atk, type Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { thump, times } from '../finishers/kit.ts';
import { severed, type Piece } from '../gore.ts';
import {
  bound,
  between,
  build,
  FLOORED,
  loop,
  palm,
  roped,
  STANCE,
  type Cue,
  type Show,
  snaps,
} from './show.ts';

/** Where he stands, and the frames on which the victim meets the floor: behind him, in front, and again. */
const POST = -265,
  SLAMS = [46, 60, 72, 82],
  BRAND = 97,
  /** The top half gets its hands under it, and is let go for a bit, roped, hauled back, and trodden on. */
  HEAVES = [98, 106, 114, 121],
  THROW = 122,
  CAUGHT = 130,
  YANKS = [136, 143, 150],
  BOOT = 160,
  TIME = 172;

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
    { at: 120, x: POST + 108, y: 0, rot: -4 },
    { at: 200, x: POST + 108, y: 0, rot: -4 },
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
    end: 228,
  },
};

const { hoist, slam } = wrestle(STANCE),
  heave: Pose = [-26, -10, 76, 120, 60, 116, -40, -60, 56, 4, 0, 0],
  strain: Pose = [-34, -20, 70, 124, 56, 118, -52, -66, 70, 10, 0, 0],
  brand: Pose = [24, -12, 86, 94, -40, 40, ...STANCE, 0, 0],
  draw: Pose = [-8, 0, -40, 20, 30, 90, ...STANCE, 0, 0],
  watch: Pose = [6, 10, 20, 70, -10, 20, -16, -14, 16, 2, 0, 0],
  twirl: Pose = [-6, 4, 152, 178, 16, 60, ...STANCE, 0, 0],
  cast: Pose = [26, -8, 96, 88, -30, 30, ...STANCE, 0, 0],
  stand: Pose = [10, 26, 46, 100, 20, 80, 62, -18, -14, -20, 0, 0],
  stomp: Pose = [18, 30, 40, 90, 30, 90, 42, 2, -20, -26, 0, 0],
  /** Hands off the rope, as the clock wants to see them. */
  done: Pose = [-10, -16, 168, 184, 160, 178, 42, 2, -20, -26, 0, 0],
  proud: Pose = [4, 14, 24, 78, 100, 196, 42, 2, -20, -26, 0, 0],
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
/** The half with the head, from when they come apart. */
let top: Piece | undefined,
  /** Where he wants it: at his boot. */
  heel = 0;
/** Drag it along the floor at this speed. The arm on side i, if any, reaches out ahead. */
function drag(speed: number, i = -1) {
  if (!top) return;
  top.rest = false;
  if (!top.part) {
    top.vx += (speed - top.vx) * 0.5;
    if (i >= 0) top.vy = -1.6;
    return;
  }
  const { limp } = top.part;
  limp.wake();
  for (const s of limp.solids) {
    const reach = i >= 0 && s.limb.endsWith(i % 2 ? 'L' : 'R');
    s.v.x += (speed * (reach ? 2.2 : 1) - s.v.x) * 0.5;
    if (reach) s.v.y += 1.6;
    else if (i >= 0 && s.limb === 'head') s.v.y += 0.8;
  }
}
const waist = ({ hip, chest }: Cue['foe']['j']) => between(hip, chest, 0.3);

export const show = (A: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [1.35, 0.78, 0.26],
  wash: 0.72,
  kal: 0,
  world: { id: 'noon', fatal: true },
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
      // from high up, as the shadow comes round
      {
        at: 49,
        zoom: 1.12,
        orbit: -0.35,
        on: 0,
        ahead: 60,
        h: 150,
        rise: 330,
        cut: true,
        to: { orbit: -0.05, zoom: 1.25 },
      },
      // where they are about to land
      {
        at: 63,
        zoom: 1.22,
        orbit: 0.5,
        on: 0,
        ahead: -70,
        h: 170,
        rise: -70,
        cut: true,
        to: { zoom: 1.34, orbit: 0.36 },
      },
      {
        at: 74,
        zoom: 1.18,
        orbit: -0.2,
        on: 0,
        ahead: 90,
        h: 170,
        rise: -120,
        roll: 0.12,
        cut: true,
        to: { roll: -0.06, zoom: 1.4 },
      },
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
      [HEAVES[1], watch, 0.09],
      [THROW - 2, twirl, 0.2],
      [CAUGHT + 1, cast, 0.6],
      ...YANKS.flatMap((at): [number, Pose, number][] => [
        [at, cast, 0.35],
        [at + 5, strain, 0.5],
      ]),
      [BOOT - 2, stand, 0.4],
      [TIME - 2, stomp, 0.85],
      [198, done, 0.4],
      [216, proud, 0.16],
      [228, watch, 0.14],
    ],
    faces: [
      [52, 'strain'],
      [78, 'rage'],
      [CAUGHT, 'smug'],
      [TIME, 'strain'],
      [198, 'rage'],
      [228, 'smug'],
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
      // past the calf, to the man with the rope
      {
        at: 109,
        zoom: 1.3,
        orbit: 0.55,
        on: 1.1,
        h: 180,
        rise: -110,
        cut: true,
        ease: 0.3,
        to: { zoom: 1.4, orbit: 0.42 },
      },
      { at: CAUGHT + 2, zoom: 1.5, orbit: -0.2, on: 1.2, h: 140, cut: true, to: { on: 0.35, orbit: 0.1 } },
      {
        at: BOOT - 8,
        zoom: 1.9,
        orbit: 0.5,
        on: 0.25,
        h: 110,
        rise: -70,
        cut: true,
        ease: 0.35,
        to: { zoom: 2.1 },
      },
      { at: TIME - 1, zoom: 1.35, orbit: 0.2, on: 0.15, h: 210, rise: -150, cut: true, to: { zoom: 1.5 } },
      {
        at: 197,
        zoom: 2.6,
        orbit: 0.45,
        on: 0,
        look: 'head',
        h: -30,
        cut: true,
        ease: 0.4,
        to: { zoom: 3, orbit: 0.25 },
      },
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
      [
        54,
        (q) => {
          top = q.fx.gore.pieces.filter(severed).sort((a, b) => a.y - b.y)[0];
        },
      ],
      [74, (q) => q.cry('foe', 'gurgle')],
      ...times(HEAVES, (q, i) => {
        if (!top) return;
        q.blow(
          'flesh',
          0.16 + i * 0.03,
          [
            [i % 2 ? 'squish' : 'slurp', 0.8],
            ['stretch', 0.3 + i * 0.1, 0.02],
          ],
          { x: top.x, y: -14 },
        );
        q.fx.gore.spill(
          top.x - q.dir * 40,
          -20,
          -q.dir,
          2,
          0.5,
          i % 2 ? ['strip', 'meat'] : ['kidney', 'liver'],
        );
        q.fx.blood(top.x - q.dir * 40, -14, -q.dir, 12, 0.5);
        if (i === 0) q.cry('foe', 'whimper');
        if (i === 2) q.cry('foe', 'plea');
      }),
      // it lands, and a hand goes out, and the rest follows
      ...times(
        Array.from({ length: CAUGHT - 90 }, (_, i) => 90 + i),
        (q, k) => {
          const i = HEAVES.findIndex((at) => 90 + k >= at && 90 + k < at + 5);
          drag(q.dir * (i < 0 ? 0.6 : 3.4), i);
        },
      ),
      [HEAVES[1], (q) => void (heel = q.own.j.hip.x + q.dir * 145)],
      ...times([108, 114, 120], (q) => q.snd.play([['whoosh', 0.5]])),
      [
        CAUGHT,
        (q) => {
          q.blow(
            'cloth',
            0.7,
            [
              ['lash', 1],
              ['rope', 0.9, 0.02],
              ['crack', 0.6, 0.02],
            ],
            top,
          );
          q.cry('foe', 'choke');
        },
      ],
      ...times(YANKS, (q, i) => {
        q.blow(
          'flesh',
          0.3 + i * 0.06,
          [
            ['rope', 0.8],
            [(['splat', 'wet', 'gush'] as const)[i], 0.9, 0.02],
          ],
          top,
        );
        if (top) q.fx.blood(top.x, -14, q.dir, 18, 0.7);
      }),
      // back to his feet, face up or not
      ...times(
        Array.from({ length: BOOT - YANKS[0] }, (_, i) => YANKS[0] + i),
        (_, i) => {
          if (!top) return;
          const far = heel - top.x;
          drag(i % 7 > 4 && Math.abs(far) > 60 ? 0 : Math.max(-24, Math.min(24, far * 0.3)));
        },
      ),
      [
        BOOT,
        (q) => {
          q.cry('foe', null);
          q.blow(
            'bone',
            0.85,
            [
              ['crunch', 1],
              ['spine', 0.9, 0.01],
              ['squish', 0.8, 0.03],
              ['pop', 0.7, 0.05],
            ],
            top,
          );
          if (!top) return;
          thump(q, top.x, 0.7);
          q.fx.burst(top.x, -20, q.dir, 240);
          for (const s of [1, -1]) q.fx.blood(top.x, -20, s, 40, 1, 1.8);
          q.fx.gore.spill(top.x, -24, q.dir, 6, 1, ['eye', 'eye', 'brain', 'tooth', 'jaw', 'tooth']);
        },
      ],
      [
        TIME,
        (q) => {
          q.snd.bell(1);
          q.snd.cheer();
          q.cry('own', 'yell');
        },
      ],
    ],
  },
  set({ own, foe, part, n, t }) {
    const { hip, chest } = foe.j,
      hand = palm(own),
      at = { ...waist(foe.j), z: 0 },
      turn = Math.atan2(chest.y - hip.y, chest.x - hip.x) + Math.PI / 2;
    // render.ts throws the rope, as for any move that pulls
    if (part === 'scene' && n < 92) return [...roped(hand, at, n < 9 ? 30 - n * 3 : 0), bound(foe, at, turn)];
    if (part === 'fatal') {
      const cut = n >= 52,
        out = Math.min(1, Math.max(0, (n - 8) / 6)),
        spin = { x: hand.x + Math.cos(t * 0.55) * 46, y: hand.y - 34 + Math.sin(t * 0.55) * 12 },
        tight = Math.min(1, Math.max(0, (n - 18) / 32)),
        // once there is nobody in it, it drops, and he has it back
        fall = Math.min(1, (n - 52) / 16);
      if (n >= HEAVES[1] && top) {
        // round over his head, out, and tight about what is left of the chest
        const up = Math.min(1, (n - HEAVES[1]) / 8),
          fly = Math.min(1, Math.max(0, (n - THROW) / (CAUGHT - THROW))),
          a = t * 0.5,
          over = { x: hand.x + Math.cos(a) * 62, y: hand.y - 40 * up + Math.sin(a) * 14 },
          body = { x: top.x, y: Math.min(-16, top.y) },
          at = between(over, body, fly),
          shut = Math.min(1, Math.max(0, (n - CAUGHT) / 5)),
          wide = 26 + 26 * up - 16 * shut;
        at.y -= Math.sin(fly * Math.PI) * 90;
        return [
          // let go of, it lies where it is
          ...(n < TIME ? roped(hand, { ...at, z: 10 }, n > CAUGHT ? 6 : 18) : []),
          loop({ ...at, z: fly < 1 ? 20 : 10 }, wide, wide * 0.85, fly < 1 ? 0.15 : 1.35),
        ];
      }
      const to = cut
        ? { x: hand.x + own.face * 60 * (1 - fall), y: hand.y + 30 + 130 * fall, z: 20 }
        : { ...between(spin, at, out), z: 0 };
      return [
        ...roped(hand, to, cut ? 26 : 24 * (1 - tight)),
        loop(to, cut ? 26 : 44 - tight * 32, cut ? 22 : 36 - tight * 25, cut ? 1.4 : 0),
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
