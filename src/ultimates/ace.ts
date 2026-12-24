// PERFECT GAME. A pop fly, three strikes, and one that leaves the park. It comes down eventually.
import type { MoveId, Ultra } from '../moves.ts';
import type { Atk, Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { aimed, between, build, palm, STANCE, type Cue, type Show, snaps } from './show.ts';

const MOUND = -430,
  /** When each ball leaves his hand, and when it arrives. */
  PITCHES: [out: number, hit: number][] = [
    [25, 32],
    [43, 50],
    [59, 65],
  ],
  SWING = 96,
  /** Of the killing: when the head comes down on whatever watches from the sky. */
  EYE = 122,
  DOWN = 146;

export const ultra: Ultra = {
  name: 'PERFECT GAME',
  room: [470, 330],
  own: [
    { at: 0, x: -100 },
    { at: 7, x: -100 },
    { at: 13, x: -270, y: -70 },
    { at: 19, x: MOUND },
    { at: 72, x: MOUND },
    { at: 90, x: -112 },
    { at: 200, x: -112 },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: 3, x: 0 },
    { at: 17, x: 30, y: -330, rot: -50 },
    { at: 32, x: 20, y: -130, rot: -20 },
    { at: 40, x: 60, y: -240, rot: -130 },
    { at: 50, x: 40, y: -120, rot: -200 },
    { at: 57, x: 75, y: -250, rot: -300 },
    { at: 65, x: 55, y: -120, rot: -370 },
    { at: 78, x: 60, y: -330, rot: -560 },
    { at: SWING, x: 0, y: -110, rot: -800 },
    { at: SWING + 15, x: 230, y: -1150, rot: -1300 },
    { at: DOWN - 16, x: 190, y: -1150, rot: -1500 },
    { at: DOWN, x: 190, y: 0, rot: -1530, slam: true },
  ],
  hits: [
    { at: 3, dmg: 3, y: -270, gore: 2, kind: 'blunt', stop: 6 },
    ...PITCHES.map(([, at], i) => ({
      at,
      dmg: 3,
      y: -230,
      gore: 3,
      kind: 'blunt' as const,
      stop: 4 + i * 2,
    })),
    { at: SWING, dmg: 12, y: -190, gore: 6, kind: 'blunt', power: 'special', stop: 14 },
  ],
  end: { at: DOWN, dmg: 16, y: -40, gore: 7, kind: 'blunt', vx: 4, vy: -15 },
  fatal: {
    own: [
      { at: 0, x: -112 },
      { at: 6, x: -112 },
      { at: 26, x: 78 },
      { at: 200, x: 78 },
    ],
    foe: [
      { at: 0, x: 190, rot: -90 },
      { at: 8, x: 190, rot: -90 },
      { at: 26, x: 190, rot: -3 },
    ],
    hits: [],
    kill: { at: 54, style: 'head', stop: 18 },
    end: 210,
  },
};

const run: Pose = [34, -20, -50, 50, 70, 120, 60, -40, -40, -80, 0, 100],
  /** At the plate: bat up behind his shoulder. */
  stance: Pose = [6, -4, 60, 150, 70, 150, ...STANCE, 0, 205],
  load: Pose = [-14, -8, 20, 170, 40, 160, -20, -46, 44, 10, 0, 235],
  swung: Pose = [18, -16, 110, 120, 96, 110, -46, -60, 66, 2, 0, 118],
  /** A hand over his eyes, following it out. */
  gaze: Pose = [-14, -36, -20, 4, 100, 196, -16, -14, 18, 0, 0, 14],
  called: Pose = [-14, -34, 150, 158, 20, 90, -16, -14, 18, 0, 0, 150],
  daze: Pose = [8, 26, 4, 14, -8, 6, -14, -30, 18, -8, 0, 0];

export const show = (A: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [0.4, 0.72, 1.35],
  wash: 0.66,
  kal: 0,
  omen: { pose: called, zoom: 1.7, h: 228, orbit: 0.3 },
  scene: {
    poses: [
      [2, A.chp.wind, 0.7],
      [12, A.chp.hit, 0.85],
      [18, P.jump, 0.4],
      ...PITCHES.flatMap(([out], i): [number, Pose, number][] => [
        [out, A.sp.wind, 0.4],
        [out + 9 - i, A.sp.hit, 0.8],
      ]),
      [72, stance, 0.3],
      [88, run, 0.35],
      [SWING - 1, load, 0.5],
      [SWING + 11, swung, 0.85],
      [DOWN + 20, gaze, 0.14],
    ],
    foe: [[200, [-24, -34, -110, -140, 140, 170, 60, -10, 20, -50, 0, 0], 0.3]],
    foeFaces: [
      [3, 'terror'],
      [SWING - 14, null],
      [SWING, 'terror'],
      [SWING + 8, null],
      [DOWN, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.1, orbit: -0.2, on: 0.6, h: 260, ease: 0.2 },
      // over the pitcher's shoulder
      { at: 18, zoom: 1.02, orbit: -0.55, on: 0.55, h: 210, ease: 0.2 },
      { at: 43, zoom: 1.12, orbit: -0.42, on: 0.72, h: 215, ease: 0.08 },
      {
        at: 70,
        zoom: 1.25,
        orbit: 0.45,
        on: 0.3,
        h: 200,
        rise: -120,
        cut: true,
        to: { orbit: 0.3, zoom: 1.4 },
      },
      { at: SWING - 3, zoom: 1.5, orbit: 0.36, on: 0.4, h: 215, ease: 0.4 },
      // all the way up with them, and a look at the bottom
      {
        at: SWING + 6,
        zoom: 1.5,
        orbit: 0.3,
        on: 1,
        look: 'belly',
        rise: -160,
        cut: true,
        ease: 0.7,
        to: { zoom: 2.1, rise: 120 },
      },
      { at: SWING + 24, zoom: 2.4, orbit: 0.4, on: 0, h: 285, rise: -70, cut: true, to: { zoom: 2.6 } },
      { at: DOWN - 12, zoom: 1.1, orbit: 0.1, on: 0.7, h: 200, rise: -120, cut: true, ease: 0.3 },
    ],
    cues: [
      [
        3,
        (q) => {
          q.blow(
            'bone',
            0.5,
            [
              ['smack', 1],
              ['crack', 0.9],
              ['teeth', 0.8, 0.04],
            ],
            q.foe.j.head,
          );
          q.cry('foe', 'yell');
        },
      ],
      ...PITCHES.map(([out]): [number, (q: Cue) => void] => [
        out,
        (q) =>
          q.snd.play([
            ['heave', 0.7],
            ['flame', 0.35],
          ]),
      ]),
      ...PITCHES.map(([, at], i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          q.blow('bone', 0.5 + i * 0.08, [
            ['thud', 1],
            [(['snap', 'crunch', 'skull'] as const)[i], 1, 0.005],
            [(['wet', 'squish', 'teeth'] as const)[i], 0.7, 0.03],
          ]);
          if (i) q.cry('foe', i > 1 ? 'choke' : 'scream');
          q.fx.sparks(q.gut.x, q.gut.y, q.dir, 18, ['#ff8a1f', '#ffe14a', '#fff']);
          q.fx.gore.spill(q.gut.x, q.gut.y, q.dir, 2, 1.1, ['tooth', 'meat']);
          if (i === 2) q.hang();
          q.wave(q.gut, 0.5);
        },
      ]),
      snaps(PITCHES[1][1], 'ribs', { hold: 11 }),
      build(74, SWING),
      [
        SWING,
        (q) => {
          q.blow('wood', 0.95, [
            ['wood', 1],
            ['thud', 1],
            ['spine', 0.9, 0.01],
            ['sub', 1],
            ['splat', 0.6, 0.04],
          ]);
          q.snd.cheer();
          q.fx.sparks(q.gut.x, q.gut.y, q.dir, 50, ['#fff', '#ffe14a', '#8ff4ff']);
          q.wave(q.gut, 1.6);
        },
      ],
      [SWING + 4, (q) => q.cry('foe', 'shriek')],
      [DOWN - 32, (q) => q.snd.drop(0.5)],
      [
        DOWN,
        (q) => {
          q.cry('foe', null);
          q.blow('stone', 1, [
            ['fall', 1],
            ['shatter', 0.8],
            ['crunch', 1, 0.01],
            ['sub', 1],
            ['splat', 1, 0.03],
          ]);
          for (const s of [1, -1]) q.fx.gutSpill(q.gut.x, -30, s, 1);
          q.wave(q.gut, 1.8);
        },
      ],
    ],
  },
  fatal: {
    poses: [
      [6, gaze, 0.2],
      [26, run, 0.3],
      [44, stance, 0.25],
      [53, load, 0.3],
      [72, swung, 0.9],
      [EYE + 6, gaze, 0.1],
      // that was somebody's eye
      [EYE + 30, [-18, -6, 70, 150, 64, 146, -16, -14, 18, 0, 0, 200], 0.3],
      [210, [0, 10, 30, 90, 34, 96, -16, -14, 18, 0, 0, 200], 0.1],
    ],
    foe: [
      [18, [2, -10, -34, -12, 40, 60, 14, -4, -12, -30, 0, 0], 0.4],
      [80, daze, 0.2],
    ],
    faces: [
      [44, 'smug'],
      [72, 'rage'],
      [EYE, 'smug'],
      [EYE + 26, 'terror'],
      [210, 'smug'],
    ],
    foeFaces: [
      [30, null],
      [54, 'terror'],
    ],
    shots: [
      {
        at: 0,
        zoom: 1.4,
        orbit: -0.35,
        on: 0.9,
        h: 90,
        rise: -50,
        cut: true,
        to: { zoom: 1.6, orbit: -0.1 },
      },
      {
        at: 22,
        zoom: 1.5,
        orbit: 0.45,
        on: 0.4,
        h: 200,
        rise: -140,
        cut: true,
        to: { orbit: 0.3, zoom: 1.7 },
      },
      { at: 37, zoom: 3.8, orbit: 0.4, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4.5 } },
      {
        at: 50,
        zoom: 1.5,
        orbit: 0.25,
        on: 0.7,
        h: 250,
        rise: -90,
        cut: true,
        ease: 0.15,
        to: { zoom: 1.2 },
      },
      { at: 84, zoom: 2.3, orbit: 0.4, on: 0, h: 290, rise: -70, cut: true, to: { zoom: 2.6, orbit: 0.25 } },
      // it went a long way
      { at: EYE - 4, zoom: 0.86, orbit: 0, on: 0.5, h: 330, rise: -190, cut: true, to: { zoom: 1 } },
      { at: EYE + 32, zoom: 2.4, orbit: 0.35, on: 0, h: 280, cut: true, to: { orbit: 0.15, zoom: 2.8 } },
    ],
    cues: [
      [22, (q) => q.cry('foe', 'whimper')],
      build(28, 54),
      [
        54,
        (q) => {
          const layers: Layer[] = [
            ['wood', 1],
            ['skull', 1],
            ['pop', 0.9, 0.01],
            ['sub', 1],
            ['gush', 0.9, 0.06],
          ];
          q.cry('foe', null);
          q.blow('wood', 1, layers, q.foe.j.head);
          q.snd.cheer();
        },
      ],
      [
        EYE,
        (q) => {
          q.snd.play([
            ['splat', 0.7],
            ['pop', 0.6, 0.02],
          ]);
          q.snd.hush(0.8);
          q.shake(14);
        },
      ],
      ...Array.from({ length: 40 }, (_, i): [number, (q: Cue) => void] => [EYE + 2 + i, (q) => q.stare(1)]),
    ],
  },
  set({ own, foe, part, n, t }) {
    const hand = palm(own);
    if (part === 'scene' && n < 70) {
      const pitch = PITCHES.find(([out, hit]) => n >= out - 8 && n < hit);
      if (!pitch) return [];
      const k = Math.max(0, (n - pitch[0] + 1) / (pitch[1] - pitch[0])),
        at = between(hand, between(foe.j.hip, foe.j.chest, 0.6), k);
      return [{ id: 'ball', ...at, z: hand.z * (1 - k), rz: t * 0.9, ry: t * 0.4, s: 0.95 }];
    }
    if (part === 'move') return [];
    return [{ id: 'bat', ...hand, rz: aimed(own) }];
  },
});
