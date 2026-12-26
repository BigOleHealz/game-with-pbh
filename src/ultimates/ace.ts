// PERFECT GAME. A pop fly, three strikes, and one that leaves the park. It comes down eventually.
// If that is the end of them, their head goes the same way, and he has time to run the bases before it comes back. What
// is left of them is the umpire.
import type { MoveId, Ultra } from '../moves.ts';
import type { Atk, Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { severed } from '../finishers/kit.ts';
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
  EYE = 100,
  DOWN = 146;
const KILL = 54,
  FLIP = 82,
  /** Off to third, which is somebody's ribs. */
  GOES = 88,
  THIRD = 118,
  SLIDES = 142,
  HOME = 158,
  /** The umpire crosses his arms and throws them wide, and once more. */
  CALLS = [176, 192],
  /** The ball is back. */
  LANDS = 214,
  FEELS = 226,
  FALLS = 262;
/** Where the umpire stands. */
const PLATE = 190;

export const ultra: Ultra = {
  name: 'PERFECT GAME',
  room: [470, 380],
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
      { at: GOES, x: 78 },
      { at: GOES + 1, x: 74, away: true },
      { at: THIRD, x: -390, away: true },
      { at: THIRD + 4, x: -390, away: true },
      { at: THIRD + 5, x: -390 },
      { at: SLIDES, x: -150 },
      { at: HOME, x: 36 },
      { at: LANDS, x: 36 },
      { at: FALLS, x: 60 },
    ],
    foe: [
      { at: 0, x: PLATE, rot: -90 },
      { at: 8, x: PLATE, rot: -90 },
      { at: 26, x: PLATE, rot: -3 },
      { at: GOES + 20, x: PLATE, rot: 0 },
      // out of the way
      { at: SLIDES - 6, x: PLATE + 75, rot: 0 },
      { at: FALLS - 12, x: PLATE + 75, rot: 0 },
      { at: FALLS, x: PLATE + 95, rot: 90, slam: true },
    ],
    hits: [],
    kill: { at: KILL, style: 'stays', stop: 18 },
    end: 296,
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
  slide: Pose = [-58, 26, -100, -70, 130, 160, 88, 92, 96, 58, 0, 0],
  safe: Pose = [10, -16, 160, 172, 150, 176, -24, -30, 30, 0, 0, 0],
  /** An umpire has to see it from close up. */
  squat: Pose = [34, 0, 40, 70, 30, 76, 62, -46, 24, -72, 0, 0],
  crossed: Pose = [18, 0, 40, 128, 36, 120, 26, -24, -10, -40, 0, 0],
  wide: Pose = [4, 0, 92, 94, -92, -94, 34, -6, -26, -34, 0, 0],
  /** Is that... ? */
  feel: Pose = [0, 0, 120, 200, 104, 196, 8, -4, -8, -14, 0, 0],
  daze: Pose = [8, 26, 4, 14, -8, 6, -14, -30, 18, -8, 0, 0];

export const show = (A: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [0.4, 0.72, 1.35],
  wash: 0.66,
  kal: 0,
  world: { id: 'ballpark' },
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
      // under whoever has to catch them, and back to the pitcher
      {
        at: 36,
        zoom: 1.5,
        orbit: 0.5,
        on: 1,
        look: 'belly',
        rise: -190,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.65, orbit: 0.35 },
      },
      {
        at: 51,
        zoom: 1.2,
        orbit: -0.5,
        on: 0.6,
        h: 215,
        rise: 120,
        cut: true,
        to: { orbit: -0.3, zoom: 1.3 },
      },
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
      [FLIP, gaze, 0.12],
      [GOES, [-10, -20, 96, 110, 20, 60, -16, -14, 18, 0, 0, 0], 0.5],
      ...Array.from({ length: 9 }, (_, i): [number, Pose, number] => [
        GOES + (i + 1) * 6,
        i % 2
          ? [18, -16, -46, 40, 150, 172, 66, -26, -36, -86, 0, 0]
          : [18, -16, 64, 140, 160, 178, -36, -86, 66, -26, 0, 0],
        0.45,
      ]),
      [HOME + 26, slide, 0.4],
      [CALLS[1] + 6, [-8, -20, 60, 120, 40, 110, 50, -40, 30, -70, 0, 0], 0.2],
      [LANDS + 6, safe, 0.3],
      [FALLS, [-6, 14, 40, 60, -20, 40, -16, -14, 18, 0, 0, 0], 0.2],
      [400, safe, 0.2],
    ],
    foe: [
      [18, [2, -10, -34, -12, 40, 60, 14, -4, -12, -30, 0, 0], 0.4],
      [KILL + 26, [-10, 0, -30, -20, 50, 40, 10, -6, -10, -20, 0, 0], 0.4],
      [GOES + 20, daze, 0.15],
      [CALLS[0] - 6, squat, 0.2],
      ...CALLS.flatMap((at): [number, Pose, number][] => [
        [at, crossed, 0.4],
        [at + 12, wide, 0.7],
      ]),
      [LANDS, wide, 0.3],
      [LANDS + 8, squat, 0.5],
      [FEELS + 12, [0, 0, 20, 40, -20, 10, 8, -4, -8, -14, 0, 0], 0.2],
      [FALLS - 12, feel, 0.2],
      [400, [0, 0, 150, 170, -30, -20, 10, 4, -8, -20, 0, 0], 0.3],
    ],
    faces: [
      [44, 'smug'],
      [72, 'rage'],
      [FLIP, 'smug'],
      [SLIDES, 'rage'],
      [CALLS[0], 'strain'],
      [LANDS, 'rage'],
      [FALLS, 'terror'],
      [400, 'rage'],
    ],
    foeFaces: [
      [30, null],
      [LANDS + 20, 'terror'],
      [FALLS, 'cool'],
      [400, 'terror'],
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
      {
        at: FLIP - 4,
        zoom: 1.7,
        orbit: 0.4,
        on: 0.2,
        h: 240,
        rise: -70,
        cut: true,
        to: { zoom: 1.85, orbit: 0.25 },
      },
      // it went a long way
      { at: EYE - 5, zoom: 0.9, orbit: 0, on: 0.4, h: 330, rise: -190, cut: true, to: { zoom: 1 } },
      {
        at: THIRD - 6,
        zoom: 1.6,
        orbit: -0.3,
        on: 0,
        h: 150,
        rise: -80,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.75 },
      },
      // from behind the umpire
      {
        at: SLIDES - 4,
        zoom: 1.35,
        orbit: 0.55,
        on: 0.7,
        h: 130,
        rise: -90,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.7, orbit: 0.35 },
      },
      { at: CALLS[0] - 8, zoom: 1.6, orbit: -0.2, on: 0.8, h: 200, cut: true, ease: 0.4, to: { zoom: 1.75 } },
      { at: LANDS - 6, zoom: 1.5, orbit: 0.2, on: 1, h: 260, cut: true, ease: 0.4, to: { zoom: 1.7 } },
      {
        at: FEELS,
        zoom: 3.4,
        orbit: 0.25,
        on: 1,
        look: 'head',
        h: -4,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.7 },
      },
      { at: FALLS - 16, zoom: 1.3, orbit: -0.15, on: 0.5, h: 190, cut: true, ease: 0.4, to: { zoom: 1.45 } },
    ],
    cues: [
      // the ball comes down, and so do they
      [
        1,
        (q) =>
          q.snd.play([
            ['fall', 1],
            ['crack', 0.6, 0.01],
            ['squish', 0.8, 0.03],
          ]),
      ],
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
          const { x, y } = q.foe.j.head;
          q.fx.fountain(x, y + 30, 70);
          for (const s of [1, -1]) q.fx.blood(x, y, s, 50, 1.2, 2);
          q.fx.gore.spill(x, y, q.dir, 8, 1.3, ['tooth', 'tooth', 'meat', 'bone', 'strip']);
          q.fx.splatLens(8, 1.2);
          q.wave({ x, y }, 1.8);
        },
      ],
      [FLIP + 2, (q) => q.snd.play([['whoosh', 0.6]])],
      [
        FLIP + 26,
        (q) =>
          q.snd.play([
            ['wood', 0.7],
            ['wood', 0.4, 0.12],
          ]),
      ],
      // round he goes
      ...Array.from({ length: 9 }, (_, i): [number, (q: Cue) => void] => [
        GOES + 4 + i * 6,
        (q) => (q.snd.play([[i % 2 ? 'squish' : 'splat', 0.5]]), q.fx.splash(q.own.j.f1.x, 6, 0.8)),
      ]),
      [
        THIRD,
        (q) => {
          const at = { x: q.own.j.hip.x, y: -10 };
          q.blow(
            'bone',
            0.4,
            [
              ['crunch', 1],
              ['snap', 0.8, 0.03],
              ['splat', 0.7, 0.02],
            ],
            at,
          );
          q.fx.gore.spill(at.x, -20, -q.dir, 4, 1.1, ['bone', 'meat', 'bone', 'eye']);
          q.cry('own', 'yell');
        },
      ],
      [SLIDES, (q) => q.cry('own', 'effort')],
      ...Array.from({ length: 8 }, (_, i): [number, (q: Cue) => void] => [
        SLIDES + 2 + i * 2,
        (q) => {
          // straight through everything that came out of them
          const { x } = q.own.j.f1;
          if (i % 3 === 0)
            q.snd.play([
              ['slurp', 0.8],
              ['drag', 0.7],
            ]);
          q.fx.blood(x, -8, q.dir, 14, 1, 1.3);
          q.fx.gore.jolt(x, 90, 12);
          q.fx.gore.spill(x, -14, q.dir, 1, 1.2, ['meat', 'strip', 'liver', 'eye']);
        },
      ]),
      [
        HOME,
        (q) => {
          q.blow(
            'flesh',
            0.6,
            [
              ['splat', 1],
              ['squish', 1, 0.02],
              ['thud', 0.9],
            ],
            { x: q.own.j.f1.x, y: -12 },
          );
          q.fx.splash(q.own.j.f1.x, 44, 1.9);
        },
      ],
      ...CALLS.map((at, i): [number, (q: Cue) => void] => [
        at + 1,
        (q) => {
          q.snd.play([
            ['whoosh', 1],
            ['crack', 0.6, 0.05],
          ]);
          for (const s of [1, -1]) q.fx.blood(q.foe.j.chest.x + s * 90, q.foe.j.chest.y, s, 12, 0.9, 1.2);
          q.fx.fountain(q.foe.j.chest.x, q.foe.j.chest.y - 40, 16);
          if (i) q.snd.cheer();
        },
      ]),
      [LANDS - 14, (q) => q.snd.whistle()],
      [
        LANDS,
        (q) => {
          q.blow(
            'flesh',
            0.7,
            [
              ['splat', 1],
              ['spine', 0.9, 0.01],
              ['pop', 0.8, 0.03],
            ],
            q.foe.j.head,
          );
          for (const s of [1, -1]) q.fx.blood(q.foe.j.head.x, q.foe.j.head.y + 30, s, 24, 1, 1.4);
        },
      ],
      [LANDS + 16, (q) => q.cry('foe', 'gasp')],
      [FALLS - 20, (q) => q.cry('foe', 'whimper')],
      [
        FALLS,
        (q) => {
          q.cry('foe', null);
          q.blow(
            'flesh',
            0.5,
            [
              ['fall', 1],
              ['splat', 0.9, 0.02],
              ['crunch', 0.7],
            ],
            { x: q.foe.j.hip.x, y: -14 },
          );
          q.fx.splash(q.foe.j.hip.x, 26, 1.5);
        },
      ],
      [FALLS + 8, (q) => (q.cry('own', 'yell'), q.snd.cheer())],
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
      ...Array.from({ length: 40 }, (_, i): [number, (q: Cue) => void] => [EYE + 1 + i, (q) => q.stare(1)]),
    ],
  },
  keeps: true,
  // where the head has got to, once it has come off
  draw(c, { foe, part, n, mark, dir }) {
    if (part !== 'fatal' || n < KILL) return;
    const { chest } = foe.j,
      // on the neck, which is further back now that the face is there
      head = { x: foe.j.head.x - foe.face * 18, y: foe.j.head.y },
      out = n - KILL,
      down = LANDS - n;
    if (down > 26) {
      if (out < 60)
        severed(
          c,
          foe,
          { x: mark + dir * (PLATE + out * 19), y: -300 - out * 21, z: -out * 5 },
          dir * out * 0.4,
        );
      return;
    }
    // and back, the wrong way round
    if (down > 0)
      severed(c, foe, { x: head.x, y: head.y - down * 34, z: 0 }, down * 0.34 * dir, 1, -foe.face);
    else
      severed(c, foe, { ...head, z: 0 }, Math.atan2(foe.j.head.x - chest.x, chest.y - head.y), 1, -foe.face);
  },
  set({ own, foe, part, n, t, dir, mark }) {
    const hand = palm(own);
    if (part === 'fatal') {
      if (n >= KILL) foe.warp.head = 0;
      if (n >= FLIP) {
        // thrown away without a look
        const k = Math.min(1, (n - FLIP) / 26);
        return [
          {
            id: 'bat',
            x: mark + dir * (70 - k * 150),
            y: -230 * (1 - k) - Math.sin(k * Math.PI) * 190 - 9,
            z: 60 + k * 40,
            rz: k * Math.PI * 3 * -dir,
          },
        ];
      }
    }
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
