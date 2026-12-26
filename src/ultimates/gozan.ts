// NINE PITS POUNDING. One slam to open the ground, seven fists faster and faster, and one from the sky.
// If that is the end of them, whoever lives in the ninth pit comes to collect, and is very pleased with him.
import { Vector3 } from 'three';
import type { MoveId, Ultra } from '../moves.ts';
import { CROUCH, wrestle, type Atk, type Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import type { Placed } from '../world/props.ts';
import type { Pressed } from '../fighterView.ts';
import { ramp, sheet } from '../finishers/kit.ts';
import { build, FLOORED, flurry, type Cue, type Poses, type Prop, type Show, snaps } from './show.ts';

const FISTS = [46, 55, 63, 70, 76, 81, 85];
const DROP = 122;
/** What happens after the kill. The pit is this far past the victim. */
const PIT = 230,
  HUGE = 1.16,
  OPENS = 96,
  SLAP = 128,
  LIFT = 138,
  SQUEEZE = 164,
  SINK = 176,
  BURP = 200,
  AGAIN = 212,
  BUMP = 238,
  THUMB = 250;

export const ultra: Ultra = {
  name: 'NINE PITS POUNDING',
  room: [200, 220],
  own: [
    { at: 0, x: -96 },
    { at: 34, x: -96 },
    { at: 42, x: -74 },
    { at: 88, x: -74 },
    { at: 96, x: -74 },
    { at: 112, x: -40, y: -520 },
    { at: 115, x: -34, y: -530 },
    { at: DROP, x: -66, y: 0, slam: true },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: 9, x: 0 },
    { at: 21, x: -96, y: -330, rot: -90 },
    { at: 26, x: -110, y: -345, rot: -84 },
    { at: 33, x: 0, y: 0, rot: -90, slam: true },
    { at: 38, x: 4, y: -26, rot: -84 },
    { at: 43, x: 4, y: 0, rot: -90 },
    // jumps under every fist
    ...FISTS.flatMap((at, i) => [
      { at, x: 4, y: 0, rot: -90 },
      { at: at + 2, x: 4, y: -12 - i * 2, rot: -86 },
    ]),
    { at: 92, x: 4, y: 0, rot: -90 },
    { at: DROP, x: 4, y: 0, rot: -90 },
  ],
  hits: [
    { at: 33, dmg: 6, y: -24, gore: 4, kind: 'blunt', power: 'heavy', stop: 9 },
    ...FISTS.map((at, i) => ({
      at,
      dmg: 2.5,
      y: -40,
      gore: i < 3 ? 2 : 3,
      kind: 'blunt' as const,
      stop: i < 4 ? 4 : 2,
    })),
  ],
  end: { at: DROP, dmg: 16.5, y: -50, gore: 7, kind: 'blunt', vx: 5, vy: -20 },
  fatal: {
    own: [
      { at: 0, x: -66 },
      { at: 26, x: -66 },
      { at: 44, x: -20, y: -470 },
      { at: 48, x: -14, y: -480 },
      { at: 56, x: -40, y: 0, slam: true },
      { at: 84, x: -46 },
      { at: OPENS, x: -84 },
      { at: AGAIN + 6, x: -84 },
      { at: BUMP - 5, x: -122 },
      { at: BUMP, x: -92 },
    ],
    foe: [{ at: 0, x: 4, y: 0, rot: -90 }],
    hits: [
      { at: 10, dmg: 5, y: -40, gore: 4, kind: 'blunt', stop: 4 },
      { at: 18, dmg: 5, y: -40, gore: 5, kind: 'blunt', stop: 5 },
    ],
    kill: { at: 56, style: 'flat', stop: 26 },
    end: 310,
  },
};

const legs: Pose = [-36, -54, 50, -6],
  { clinch, hoist, slam } = wrestle(legs),
  left: Atk = {
    wind: [30, -10, 150, 200, 50, 40, ...CROUCH, 0, 0],
    hit: [62, -20, 26, 8, 150, 190, ...CROUCH, 0, 0],
  },
  right: Atk = {
    wind: [30, -10, 50, 40, 150, 200, ...CROUCH, 0, 0],
    hit: [62, -20, 150, 190, 26, 8, ...CROUCH, 0, 0],
  },
  /** Both fists over his head, knees up. */
  sky: Pose = [-26, -18, 196, 226, 188, 218, 30, -70, 66, -50, 0, 0],
  landed: Pose = [74, -14, 26, 6, 34, 12, ...CROUCH, 0, 0],
  roar: Pose = [-24, -40, 118, 196, -112, -190, -34, -30, 36, 2, 0, 0];

/** The ground breaks, and burns. */
const quake = (q: Cue, k: number, layers: Layer[]) => {
  q.blow('stone', 0.3 + k * 0.43, layers);
  for (const s of [1, -1])
    q.fx.sparks(q.gut.x, -12, s, Math.round(6 + k * 22), ['#ff8a1f', '#ff2a2a', '#ffe14a']);
};
/** What each fist breaks. */
const BREAKS: Layer[][] = [
  [['crack', 1]],
  [
    ['squish', 1],
    ['crack', 0.4],
  ],
  [['crunch', 1]],
  [
    ['snap', 1],
    ['wet', 0.6],
  ],
  [
    ['skull', 1],
    ['teeth', 0.6, 0.03],
  ],
  [
    ['pop', 1],
    ['squish', 0.8],
  ],
  [
    ['spine', 1],
    ['crunch', 0.8],
  ],
];
/** The arm from the pit: which shape it has, how much of it is still down there, and how far it leans to the victim. */
function collector(
  n: number,
): { id: 'Reach' | 'Grab' | 'Fist' | 'Thumb'; sunk: number; lean: number } | null {
  if (n < OPENS || n > THUMB + 62) return null;
  if (n < SLAP - 5) {
    // out, and where is it?
    const up = ramp(n, OPENS, OPENS + 9);
    return { id: 'Reach', sunk: 500 * (1 - up) ** 2, lean: Math.sin((n - OPENS) * 0.24) * 0.24 * up };
  }
  if (n < LIFT) {
    const k = ramp(n, SLAP - 5, SLAP);
    return { id: 'Grab', sunk: 70 * k, lean: 0.1 + 0.72 * k * k };
  }
  if (n < AGAIN) {
    const up = ramp(n, LIFT, LIFT + 16),
      squeeze = n >= SQUEEZE ? Math.sin(n * 2.4) * Math.exp(-(n - SQUEEZE) * 0.2) * 0.05 : 0;
    return {
      id: 'Fist',
      sunk: 150 * (1 - up) + 620 * ramp(n, SINK, SINK + 14) ** 2,
      lean: 0.95 - 0.8 * up + squeeze,
    };
  }
  if (n < THUMB) {
    // a bit further out for the blow, and shaken by it
    const up = ramp(n, AGAIN, AGAIN + 14),
      hit = n >= BUMP ? Math.exp(-(n - BUMP) * 0.25) : 0;
    return {
      id: 'Fist',
      sunk: 500 * (1 - up) + 24 + 26 * (1 - ramp(n, BUMP - 5, BUMP)) + 34 * hit,
      lean: 0.66 * up,
    };
  }
  return { id: 'Thumb', sunk: 20 + 520 * ramp(n, THUMB + 14, THUMB + 60), lean: 0.06 };
}
/** Where something is that is this far up the arm. */
function along(n: number, far: number, mark: number, dir: number) {
  const { sunk, lean } = collector(n) ?? { sunk: 700, lean: 0 },
    out = (far - sunk) * HUGE;
  return new Vector3(mark + dir * (PIT - Math.sin(lean) * out), Math.cos(lean) * out, 26);
}
/** What is left of the victim, from the blow on. */
function rag({ n, t, dir, mark }: Prop): Pressed {
  const floor = new Vector3(mark, 9, 20);
  if (n < LIFT) {
    const hit = n >= SLAP ? Math.exp(-(n - SLAP) * 0.3) : 0;
    return sheet(
      floor,
      { ry: 0.1 * dir, rx: -Math.PI / 2 },
      (x, y) => Math.abs(Math.sin(x * 0.03 + y * 0.02)) * (5 + hit * 60),
    );
  }
  const up = ramp(n, LIFT, LIFT + 14),
    // held by the neck
    held = along(n, 300, mark, dir).add(new Vector3(-10 * dir, -84, n < SINK + 14 ? -14 : -9e3)),
    crushed = ramp(n, SQUEEZE, SQUEEZE + 3);
  return sheet(
    floor.lerp(held, up),
    { ry: 0.35 * dir * up, rx: (-Math.PI / 2) * (1 - up), rz: Math.sin(t * 0.11) * 0.08 * up },
    (x, y) =>
      Math.sin((130 - y) * 0.022 - t * 0.13) * Math.max(0, 130 - y) * 0.16 * up -
      crushed * 46 * Math.exp(-(((y - 130) / 60) ** 2)) * Math.cos(x * 0.09),
  );
}

/** From the floor, as he hangs in the air. */
const leap = { zoom: 1.1, orbit: 0.2, on: 0, h: 300, rise: -230, ease: 0.2 };

export const show = (A: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [1.25, 0.34, 0.1],
  wash: 0.7,
  kal: 0,
  omen: { pose: roar, zoom: 1.7, h: 220, orbit: 0.3 },
  scene: {
    poses: [
      [10, clinch, 0.5],
      [27, hoist, 0.3],
      [40, slam, 0.65],
      ...flurry(FISTS, [left, right], 4, 5),
      [96, [40, 10, 20, 10, 20, 10, ...CROUCH, 0, 0], 0.4],
      [117, sky, 0.35],
      [180, landed, 0.85],
    ],
    foe: [
      [33, [-14, -30, -30, -10, 30, 20, -10, -30, 16, -10, 0, 0], 0.4],
      // folds up round every fist
      ...FISTS.flatMap((at): Poses => [
        [at, FLOORED, 0.4],
        [at + 4, [34, 26, 60, 40, 74, 60, 60, 20, 44, 0, 0, 150], 0.8],
      ]),
      // sees him come down, and puts up a hand
      [DROP, [8, 20, 96, 104, 84, 96, 20, -10, 6, -24, 0, 150], 0.14],
      [140, FLOORED, 0.6],
    ],
    faces: [
      [26, 'smug'],
      [96, 'rage'],
      [116, 'smug'],
      [180, 'rage'],
    ],
    foeFaces: [
      [32, 'hurt'],
      [44, 'terror'],
      [90, 'hurt'],
      [DROP, 'terror'],
    ],
    grips: [
      [0, 11, 'neck', 'both'],
      [13, 33, 'waist', 'both'],
    ],
    shots: [
      { at: 0, zoom: 1.12, orbit: -0.2, on: 0.4, rise: -60, h: 230, ease: 0.2 },
      { at: 30, zoom: 1.3, orbit: 0.25, on: 0.8, h: 130, ease: 0.3 },
      { at: 46, zoom: 1.45, orbit: 0.36, on: 0.7, h: 150, cut: true, ease: 0.02 },
      {
        at: 62,
        zoom: 3,
        orbit: -0.35,
        on: 1,
        look: 'head',
        cut: true,
        ease: 0.6,
        to: { zoom: 3.5, roll: 0.1 },
      },
      { at: 75, zoom: 1.75, orbit: 0.3, on: 0.7, h: 140, cut: true, ease: 0.04 },
      { at: 96, ...leap, cut: true },
      // what they see
      {
        at: 106,
        zoom: 2.4,
        orbit: -0.3,
        on: 1,
        look: 'head',
        h: 10,
        cut: true,
        ease: 0.5,
        to: { zoom: 2.7 },
      },
      { at: 116, zoom: 1.05, orbit: 0, on: 1, h: 200, ease: 0.5 },
    ],
    cues: [
      [
        11,
        (q) => {
          q.snd.play([
            ['grab', 1],
            ['cloth', 0.6, 0.04],
          ]);
          q.cry('foe', 'yell');
        },
      ],
      [24, (q) => q.snd.play([['heave', 0.8]])],
      [
        33,
        (q) => {
          quake(q, 0.8, [
            ['shatter', 0.8],
            ['thud', 1],
            ['crunch', 0.9, 0.01],
          ]);
          q.cry('foe', 'choke');
          q.wave(q.gut, 0.9);
        },
      ],
      snaps(FISTS[4], 'ribs', { way: { x: 0, y: 1 } }),
      ...FISTS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          quake(q, 0.1 + i * 0.07, [['thud', 0.7 + i * 0.04], ...BREAKS[i]]);
          if (i % 2) q.hang();
          if (i === 1) q.cry('foe', 'scream');
          if (i === 5) q.cry('foe', 'gurgle');
          if (i > 2) q.fx.gore.spill(q.gut.x, -30, i % 2 ? 1 : -1, 2, 1.1);
        },
      ]),
      [
        96,
        (q) =>
          q.snd.play([
            ['heave', 1],
            ['thud', 0.5],
          ]),
      ],
      build(97, DROP),
      [
        DROP,
        (q) => {
          q.cry('foe', null);
          quake(q, 1.65, [
            ['shatter', 1],
            ['crunch', 1],
            ['sub', 1],
            ['flame', 0.7, 0.04],
            ['splat', 1, 0.06],
          ]);
          q.wave(q.gut, 2);
          q.fx.ring(q.gut.x, 0, 420, '#ff8a1f');
          q.fx.ring(q.gut.x, 0, 260, '#ffffff');
          q.fx.gutSpill(q.gut.x, -30, 1, 1);
          q.fx.gutSpill(q.gut.x, -30, -1, 1);
        },
      ],
    ],
  },
  fatal: {
    poses: [
      ...flurry([10, 18], [left, right], 4, 6),
      [26, [40, 10, 20, 10, 20, 10, ...CROUCH, 0, 0], 0.4],
      [50, sky, 0.35],
      [110, landed, 0.85],
      // steps back, and waits
      [OPENS + 4, [24, -10, 30, 60, 20, 50, -30, -50, 46, 0, 0, 0], 0.2],
      [SLAP, [-10, -30, 24, 60, -30, 20, -30, -40, 34, -4, 0, 0], 0.25],
      [SQUEEZE, [-6, -34, 30, 110, 24, 104, -20, -28, 26, -6, 0, 0], 0.12],
      // a bow to whoever that is
      [BURP - 4, [46, 30, 4, 10, -4, 4, -12, -18, 14, -8, 0, 0], 0.14],
      [AGAIN + 8, [-8, -26, 30, 110, 24, 104, -20, -28, 26, -6, 0, 0], 0.16],
      [BUMP - 5, [-22, 8, -50, 60, 60, 120, -34, -46, 42, -8, 0, 0], 0.3],
      [BUMP + 7, [24, -10, 88, 90, -40, 60, 44, 4, -26, -52, 0, 0], 0.85],
      [THUMB + 4, [-4, -10, 60, 120, -30, 40, -20, -28, 26, -6, 0, 0], 0.2],
      [THUMB + 34, roar, 0.14],
      [400, P.win, 0.1],
    ],
    foe: [
      [26, FLOORED, 0.4],
      [60, [8, 20, 96, 104, 84, 96, 20, -10, 6, -24, 0, 150], 0.14],
    ],
    faces: [
      [26, 'rage'],
      [44, 'smug'],
      [90, 'rage'],
      [SLAP + 4, 'cool'],
      [AGAIN + 14, 'smug'],
      [BUMP + 6, 'rage'],
      [THUMB + 8, 'smug'],
      [THUMB + 34, 'rage'],
      [400, 'smug'],
    ],
    foeFaces: [[56, 'terror']],
    shots: [
      { at: 0, zoom: 3, orbit: -0.35, on: 1, look: 'head', cut: true, ease: 0.5, to: { zoom: 3.3 } },
      { at: 14, zoom: 1.7, orbit: 0.3, on: 0.8, h: 130, cut: true, ease: 0.2 },
      { at: 26, ...leap, cut: true },
      { at: 50, zoom: 1, orbit: 0, on: 1, h: 190, ease: 0.5 },
      {
        at: OPENS - 12,
        zoom: 1.3,
        orbit: 0.25,
        on: 1,
        h: 170,
        ahead: 120,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.15, orbit: 0.1 },
      },
      // from down here it is even bigger
      {
        at: OPENS + 14,
        zoom: 0.95,
        orbit: -0.3,
        on: 1,
        h: 330,
        rise: -260,
        ahead: 110,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.05 },
      },
      {
        at: SLAP - 4,
        zoom: 1.4,
        orbit: 0.3,
        on: 1,
        h: 165,
        ahead: 60,
        cut: true,
        ease: 0.5,
        to: { zoom: 1.55 },
      },
      {
        at: LIFT + 3,
        zoom: 1.05,
        orbit: -0.2,
        on: 0.7,
        h: 260,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.2, on: 0.9 },
      },
      {
        at: SQUEEZE - 5,
        zoom: 1.75,
        orbit: 0.3,
        on: 1,
        h: 300,
        ahead: 190,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.95 },
      },
      {
        at: SINK - 1,
        zoom: 1.2,
        orbit: -0.15,
        on: 0.6,
        h: 200,
        ahead: 40,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.35 },
      },
      { at: AGAIN + 2, zoom: 1.25, orbit: 0.25, on: 0.6, h: 210, cut: true, ease: 0.4, to: { zoom: 1.4 } },
      { at: BUMP - 4, zoom: 2, orbit: -0.3, on: 0.7, h: 230, cut: true, ease: 0.5, to: { zoom: 2.15 } },
      {
        at: THUMB - 1,
        zoom: 1.2,
        orbit: 0.2,
        on: 1,
        h: 240,
        ahead: 200,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.45, h: 150 },
      },
      { at: THUMB + 38, zoom: 1.15, orbit: -0.15, on: 0.4, h: 200, cut: true, ease: 0.4, to: { zoom: 1.25 } },
    ],
    cues: [
      [2, (q) => q.cry('foe', 'plea')],
      [
        10,
        (q) => {
          quake(q, 0.3, [
            ['thud', 1],
            ['snap', 1],
          ]);
          q.cry('foe', 'scream');
        },
      ],
      [
        18,
        (q) => {
          quake(q, 0.5, [
            ['thud', 1],
            ['pop', 1],
            ['squish', 1, 0.02],
          ]);
          q.cry('foe', 'gurgle');
        },
      ],
      [28, (q) => q.snd.play([['heave', 1]])],
      build(30, 56),
      [
        56,
        (q) => {
          // through them, and into the floor
          q.cry('foe', null);
          quake(q, 1.7, [
            ['shatter', 1],
            ['skull', 1],
            ['squish', 1],
            ['sub', 1],
            ['gush', 0.9, 0.05],
          ]);
          q.fx.ring(q.gut.x, 0, 480, '#ff8a1f');
          q.flash(0.7, [1, 0.35, 0.05]);
        },
      ],
      [70, (q) => q.cry('own', 'grunt')],
      build(82, OPENS + 2),
      [
        OPENS + 2,
        (q) => {
          // somebody has been waiting for this
          const at = { x: q.gut.x + q.dir * PIT, y: 0 };
          q.blow(
            'stone',
            0.9,
            [
              ['shatter', 1],
              ['sub', 1],
              ['flame', 1, 0.03],
              ['herd', 0.6, 0.05],
            ],
            at,
          );
          for (const s of [1, -1]) q.fx.sparks(at.x, -20, s, 34, ['#ff8a1f', '#ff2a2a', '#ffe14a']);
          q.fx.ring(at.x, 0, 420, '#ff8a1f');
          q.wave(at, 1.4);
        },
      ],
      [
        OPENS + 16,
        (q) =>
          q.snd.play([
            ['grind', 0.7],
            ['stretch', 0.6],
          ]),
      ],
      [SLAP - 6, (q) => q.snd.play([['whoosh', 1]])],
      [
        SLAP,
        (q) => {
          q.blow('flesh', 0.8, [
            ['smack', 1],
            ['splat', 1],
            ['sub', 1],
            ['crunch', 0.8, 0.02],
          ]);
          q.fx.ring(q.gut.x, 0, 300, '#ff8a1f');
          for (const s of [1, -1]) {
            q.fx.blood(q.gut.x, -20, s, 30, 1.4, 1.6);
            q.fx.gore.spill(q.gut.x, -30, s, 3, 1.5, ['eye', 'liver', 'bone', 'tooth', 'meat']);
          }
        },
      ],
      [
        LIFT + 2,
        (q) =>
          q.snd.play([
            ['rip', 0.9],
            ['squish', 0.9, 0.04],
          ]),
      ],
      [
        LIFT + 12,
        (q) =>
          q.snd.play([
            ['drip', 0.9],
            ['grind', 0.6],
          ]),
      ],
      [
        SQUEEZE,
        (q) => {
          // to the last drop
          const at = { x: q.gut.x + q.dir * (PIT - 50), y: -290 };
          q.blow(
            'bone',
            0.7,
            [
              ['crunch', 1],
              ['snap', 1, 0.03],
              ['gush', 1, 0.05],
              ['squirt', 0.8, 0.08],
            ],
            at,
          );
          for (const s of [1, -1]) {
            q.fx.blood(at.x, at.y, s, 40, 1.3, 2);
            q.fx.gutSpill(at.x, at.y + 60, s, 1);
          }
          q.fx.gore.spill(at.x, at.y, -q.dir, 4, 1.2, ['heart', 'lung', 'eye', 'bone']);
        },
      ],
      [
        SINK + 2,
        (q) =>
          q.snd.play([
            ['whoosh', 0.8],
            ['grind', 0.9],
          ]),
      ],
      [
        SINK + 13,
        (q) => (
          q.snd.play([
            ['thud', 1],
            ['flame', 0.9, 0.02],
          ]),
          q.shake(12)
        ),
      ],
      [
        BURP,
        (q) => {
          const at = { x: q.gut.x + q.dir * PIT, y: -10 };
          q.snd.play([
            ['gulp', 1],
            ['sub', 0.9, 0.08],
            ['flame', 1, 0.1],
          ]);
          q.shake(10);
          for (const s of [1, -1]) q.fx.sparks(at.x, at.y, s, 20, ['#ff8a1f', '#ff2a2a', '#ffe14a']);
          q.fx.gore.spill(at.x, at.y - 20, -q.dir, 5, 1.8, ['bone', 'bone', 'tooth', 'eye', 'ribs']);
        },
      ],
      [
        AGAIN + 3,
        (q) => (
          q.snd.play([
            ['shatter', 0.7],
            ['grind', 0.8],
          ]),
          q.shake(8)
        ),
      ],
      [
        BUMP,
        (q) => {
          const at = { x: q.gut.x + q.dir * 40, y: -232 };
          q.blow(
            'stone',
            0.75,
            [
              ['knock', 1],
              ['thud', 1],
              ['sub', 1],
              ['flame', 0.8, 0.02],
            ],
            at,
          );
          for (const s of [1, -1]) q.fx.sparks(at.x, at.y, s, 26, ['#ff8a1f', '#ffe14a', '#ffffff']);
          q.wave(at, 1.6);
        },
      ],
      [THUMB, (q) => q.snd.play([['fanfare', 0.7]])],
      [THUMB + 16, (q) => (q.snd.boom(), q.cry('own', 'yell'), q.snd.play([['grind', 0.6]]))],
    ],
  },
  keeps: true,
  // the floor comes up round them, more of it with every pit, and glows underneath
  set(p): Placed[] {
    const { foe, f, part, n, dir, mark } = p;
    if (part === 'move' || (part === 'scene' && n < 33)) return [];
    const blows = [33, ...FISTS, DROP],
      fatal = part === 'fatal',
      pits = fatal ? (n < 56 ? 9 : 12) : blows.filter((at) => at <= n).length,
      last = fatal ? (n < 56 ? 0 : 56) : blows.filter((at) => at <= n).at(-1)!,
      kick = Math.max(0, 1 - (n - last) / 12),
      x0 = f.x + (foe.j.hip.x - f.x) * 0.9;
    const arm: Placed[] = [];
    if (fatal && n >= 56) {
      foe.pressed = rag(p);
      foe.gnawed = { k: 0, fell: n - 55 };
      const open = ramp(n, OPENS - 8, OPENS + 4),
        there = mark + dir * PIT,
        it = collector(n);
      if (open)
        arm.push(
          { id: 'crack', x: there, y: -2.4, z: 8, s: 1.5 * open + Math.sin(n * 0.4) * 0.04, ry: 0.8 },
          ...Array.from({ length: 9 }, (_, i): Placed => {
            const a = i * 0.698 + 0.2,
              front = Math.sin(a) > 0.2;
            return {
              id: 'flag',
              x: there + Math.cos(a) * 98,
              y: -6 * open,
              z: 8 + Math.sin(a) * 66,
              s: (0.62 + (i % 3) * 0.12) * open * (front ? 0.7 : 1),
              rx: Math.sin(a) * (front ? 0.35 : 0.8),
              ry: i * 1.9,
              rz: Math.cos(a) * -0.75,
            };
          }),
        );
      if (it) {
        const foot = along(n, 0, mark, dir),
          turned = { x: foot.x, y: -foot.y, z: 8, s: HUGE, ry: dir > 0 ? Math.PI : 0, rz: -it.lean };
        arm.push({ id: `pit${it.id}`, ...turned }, { id: `heat${it.id}`, ...turned });
      }
    }
    const floor = Array.from({ length: pits }, (_, i): Placed[] => {
      const a = i * 2.4 + 0.5,
        far = 62 + i * 13,
        x = Math.cos(a) * far * 1.25,
        // those in front stay low, so nobody loses sight of what is being hit
        z = Math.sin(a) * far * 0.72 - 26,
        front = z > 10,
        s = (0.55 + ((i * 7) % 5) * 0.1) * (front ? 0.7 : 1);
      return [
        {
          id: 'flag',
          x: x0 + x * dir,
          y: -5 - kick * 14 * ((i % 3) / 2),
          z,
          s,
          rx: Math.sin(a) * (front ? 0.2 : 0.55) - kick * 0.1,
          ry: i * 1.9,
          rz: Math.cos(a) * -(front ? 0.25 : 0.6) * dir,
        },
        {
          id: 'crack',
          x: x0 + x * 0.62 * dir,
          y: -1.6 - i * 0.05,
          z: z * 0.7,
          s: 0.5 + kick * 0.25 + (i % 3) * 0.16,
          ry: i * 1.1,
        },
      ];
    }).flat();
    return [...floor, ...arm];
  },
});
