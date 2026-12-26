// HAMAGEDDON. A belly bump, four bounces with nowhere to go but down, a word with the heavens, and the answer.
import type { Layer } from '../audio.ts';
import type { MoveId, Ultra } from '../moves.ts';
import { CROUCH, type Atk, type Pose } from '../poses.ts';
import { piglet } from '../piglet.ts';
import { build, FLOORED, type Cue, type Show, snaps } from './show.ts';

const BUMP = 20,
  BOUNCES = [62, 82, 100, 116],
  SKY = 140,
  DROP = 164,
  KILL = 64;

export const ultra: Ultra = {
  name: 'HAMAGEDDON',
  room: [230, 240],
  own: [
    { at: 0, x: -128 },
    { at: 11, x: -150 },
    { at: BUMP, x: -100, slam: true },
    { at: 40, x: -60 },
    { at: 53, x: 0, y: -210 },
    ...BOUNCES.flatMap((at, i) => [
      { at, x: 8, y: -34, slam: true },
      { at: at + 3, x: 8, y: -30 },
      ...(i < 3 ? [{ at: Math.round((at + BOUNCES[i + 1]) / 2) + 1, x: 8, y: -190 - i * 45 }] : []),
    ]),
    { at: SKY, x: 6, y: -640 },
    { at: DROP - 8, x: 6, y: -660 },
    { at: DROP, x: -30, y: 0, slam: true },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: BUMP, x: 0 },
    { at: 31, x: 46, y: -150, rot: -60 },
    { at: 42, x: 10, y: 0, rot: -90, slam: true },
    ...BOUNCES.flatMap((at, i) => [
      { at: at - 1, x: 8, y: 0, rot: -90 },
      { at: at + 6, x: 8, y: -10 - i * 5, rot: -84 },
      { at: at + 11, x: 8, y: 0, rot: -90 },
    ]),
    { at: DROP, x: 4, y: 0, rot: -90 },
  ],
  hits: [
    { at: BUMP, dmg: 5, y: -170, gore: 3, kind: 'blunt', power: 'heavy', stop: 7 },
    ...BOUNCES.map((at, i) => ({
      at,
      dmg: 4.4,
      y: -40,
      gore: 2 + Math.floor(i / 2),
      kind: 'blunt' as const,
      stop: 5,
    })),
  ],
  end: { at: DROP, dmg: 16.5, y: -50, gore: 7, kind: 'blunt', vx: 6, vy: -20 },
  fatal: {
    own: [
      { at: 0, x: -30 },
      { at: 24, x: -30 },
      { at: 42, x: 0, y: -640 },
      { at: KILL - 9, x: 4, y: -660 },
      { at: KILL, x: 0, y: 0, slam: true },
    ],
    foe: [{ at: 0, x: 4, y: 0, rot: -90 }],
    hits: [
      { at: 9, dmg: 5, y: -40, gore: 4, kind: 'blunt', stop: 4 },
      { at: 18, dmg: 5, y: -40, gore: 5, kind: 'blunt', stop: 5 },
    ],
    kill: { at: KILL, style: 'flat', stop: 18 },
    end: 220,
  },
};

const suck: Pose = [-26, -10, -40, 20, -60, 0, 30, -10, -26, -40, 0, 0],
  bump: Pose = [-34, -20, -70, -40, -90, -60, 44, -4, -40, -54, 0, 0],
  /** Legs out in front, arms up, having the time of their life. */
  wheee: Pose = [-8, -20, 140, 170, -140, -170, 84, 70, 66, 58, 0, 0],
  sat: Pose = [12, 10, 60, 40, -60, -40, 88, 74, 72, 60, 0, 0],
  /** Hands together. */
  pray: Pose = [4, 14, 60, 150, 56, 146, 60, -50, 50, -62, 0, 0],
  squat: Pose = [38, 10, 20, 10, 20, 10, ...CROUCH, 0, 0],
  bless: Pose = [-18, -30, 120, 150, -120, -150, 24, 0, -24, -20, 0, 0];

const land = (q: Cue, k: number, layers: Layer[]) => {
  q.blow('flesh', 0.3 + k * 0.4, layers);
  q.fx.ring(q.gut.x, 0, 160 + k * 200, '#ffb3d1');
  q.fx.splash(q.gut.x, 14 + k * 20, 1.3);
};
/** Up in the air with their hands together, seen from the floor. */
const above = { zoom: 0.85, orbit: 0.15, on: 0, h: 560, rise: -430, ease: 0.2 };

export const show = (_: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [1.3, 0.62, 0.9],
  wash: 0.65,
  kal: 0.35,
  omen: { pose: bless, zoom: 1.35, h: 290, orbit: 0.3 },
  scene: {
    poses: [
      [12, suck, 0.4],
      [34, bump, 0.8],
      [44, squat, 0.4],
      ...BOUNCES.flatMap((at): [number, Pose, number][] => [
        [at - 3, wheee, 0.4],
        [at + 5, sat, 0.7],
      ]),
      [DROP - 9, pray, 0.25],
      [DROP + 50, sat, 0.7],
    ],
    foe: [
      [BUMP, [-6, -10, 20, 60, -10, 40, 16, -10, -14, -34, 0, 0], 0.4],
      [200, FLOORED, 0.4],
    ],
    shots: [
      { at: 0, zoom: 1, orbit: -0.25, on: 0.5, h: 240, ease: 0.25 },
      { at: 36, zoom: 1.05, orbit: 0.3, on: 0.6, h: 210, ease: 0.2 },
      { at: BOUNCES[1] - 8, zoom: 1.08, orbit: -0.35, on: 0.7, h: 230, cut: true, ease: 0.05 },
      { at: BOUNCES[2] - 6, zoom: 1.2, orbit: 0.4, on: 0.7, h: 200, cut: true, ease: 0.05 },
      { at: BOUNCES[3] + 6, ...above },
      { at: DROP - 7, zoom: 0.95, orbit: 0, on: 1, h: 220, ease: 0.5 },
    ],
    cues: [
      [4, (q) => q.snd.play([['heave', 0.9]])],
      [
        BUMP,
        (q) => {
          land(q, 0.6, [
            ['thud', 1],
            ['stretch', 0.7],
            ['crunch', 0.6, 0.02],
          ]);
          q.cry('foe', 'yell');
          q.wave(q.gut, 1);
        },
      ],
      [42, (q) => q.snd.play([['fall', 0.8]])],
      ...BOUNCES.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          land(q, 0.2 + i * 0.15, [
            ['thud', 0.9],
            ['squish', 0.6 + i * 0.12],
            [(['crack', 'crunch', 'spine', 'pop'] as const)[i], 0.9, 0.01],
          ]);
          q.cry('foe', (['yell', 'scream', 'choke', 'gurgle'] as const)[i]);
          if (i === 1) q.cry('own', 'laugh');
          if (i > 1) q.hang();
        },
      ]),
      [SKY - 14, (q) => q.snd.play([['heave', 1]])],
      snaps(BOUNCES[3], 'ribs', { way: { x: 0, y: 1 } }),
      build(SKY - 12, DROP),
      [
        DROP,
        (q) => {
          q.cry('foe', null);
          land(q, 1.6, [
            ['shatter', 1],
            ['splat', 1],
            ['sub', 1],
            ['crunch', 1],
          ]);
          q.wave(q.gut, 2);
          q.fx.gutSpill(q.gut.x, -30, 1, 1);
          q.fx.gutSpill(q.gut.x, -30, -1, 1);
        },
      ],
    ],
  },
  fatal: {
    poses: [
      [4, wheee, 0.5],
      [14, sat, 0.7],
      [16, wheee, 0.5],
      [24, sat, 0.7],
      [28, squat, 0.5],
      [KILL - 9, pray, 0.25],
      [130, sat, 0.75],
      [170, bless, 0.12],
      [230, P.win, 0.1],
    ],
    foe: [[KILL + 4, FLOORED, 0.4]],
    shots: [
      { at: 0, zoom: 1.4, orbit: -0.3, on: 0.8, h: 170, ease: 0.2 },
      { at: 25, ...above },
      { at: KILL - 7, zoom: 0.92, orbit: 0, on: 1, h: 210, ease: 0.5 },
      { at: 112, zoom: 1.05, orbit: 0.3, on: 0.2, h: 260, rise: -150, ease: 0.03 },
    ],
    cues: [
      [2, (q) => q.cry('foe', 'plea')],
      [
        9,
        (q) => {
          land(q, 0.4, [
            ['thud', 1],
            ['snap', 1],
          ]);
          q.cry('foe', 'scream');
        },
      ],
      [
        18,
        (q) => {
          land(q, 0.6, [
            ['thud', 1],
            ['pop', 1],
            ['squish', 1, 0.02],
          ]);
          q.cry('foe', 'gurgle');
        },
      ],
      build(28, KILL),
      [
        KILL,
        (q) => {
          q.cry('foe', null);
          land(q, 1.7, [
            ['shatter', 1],
            ['skull', 1],
            ['splat', 1],
            ['sub', 1],
            ['gush', 0.9, 0.05],
          ]);
          q.flash(0.7, [1, 0.55, 0.8]);
        },
      ],
      [132, (q) => (q.snd.boom(), q.cry('own', 'burp'))],
    ],
  },
  // the faithful come down with them
  set({ foe, f, part, n, t, dir }) {
    const from = part === 'scene' ? SKY - 6 : part === 'fatal' ? 30 : Infinity,
      hit = part === 'scene' ? DROP : KILL;
    if (n < from) return [];
    const x0 = f.x + (foe.j.hip.x - f.x) * 0.9;
    return Array.from({ length: 9 }, (_, i) => {
      const side = (i % 2 ? 1 : -1) * dir,
        lands = hit - 10 + ((i * 7) % 26),
        x = x0 + side * (110 + ((i * 97) % 330)),
        k = n - lands;
      // they fall, bounce once, and run for it
      const y = k < 0 ? k * 24 : k < 16 ? -4 * k * (16 - k) * 0.35 : 0;
      if (y < -900) return [];
      return piglet({
        x: x + (k > 0 ? side * k * (k < 16 ? 3 : 9) - (k < 16 ? 0 : side * 96) : 0),
        y,
        // some in front of the two of them, and some behind
        z: ((i * 53) % 190) - 105,
        size: 0.8 + (i % 3) * 0.12,
        dir: side,
        t: t + i * 5,
        falling: k < 0,
      });
    }).flat();
  },
});
