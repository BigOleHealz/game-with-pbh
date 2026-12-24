// PERFECT GAME. A pop fly, three strikes, and one that leaves the park. It comes down eventually.
import type { MoveId, Ultra } from '../moves.ts';
import type { Atk, Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { between, build, shape, STANCE, type Cue, type Show, snaps } from './show.ts';

const MOUND = -430,
  /** When each ball leaves his hand, and when it arrives. */
  PITCHES: [out: number, hit: number][] = [
    [25, 32],
    [43, 50],
    [59, 65],
  ],
  SWING = 96,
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
    shots: [
      { at: 0, zoom: 1.1, orbit: -0.2, on: 0.6, h: 260, ease: 0.2 },
      // over the pitcher's shoulder
      { at: 18, zoom: 1.02, orbit: -0.55, on: 0.55, h: 210, ease: 0.2 },
      { at: 43, zoom: 1.12, orbit: -0.42, on: 0.72, h: 215, ease: 0.08 },
      { at: 72, zoom: 1.3, orbit: 0.3, on: 0.3, h: 220, ease: 0.14 },
      { at: SWING - 4, zoom: 1.45, orbit: 0.36, on: 0.4, h: 210, ease: 0.3 },
      { at: SWING + 1, zoom: 1.05, orbit: 0.2, on: 0.1, h: 330, rise: -200, ease: 0.25 },
      { at: DOWN - 14, zoom: 0.98, orbit: 0, on: 0.6, ease: 0.3 },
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
          q.fx.ring(q.gut.x, q.gut.y, 120 + i * 40, '#ff8a1f');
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
          q.fx.ring(q.gut.x, q.gut.y, 280, '#ffffff');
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
      [120, gaze, 0.1],
      [210, called, 0.1],
    ],
    foe: [
      [18, [2, -10, -34, -12, 40, 60, 14, -4, -12, -30, 0, 0], 0.4],
      [80, daze, 0.2],
    ],
    shots: [
      { at: 0, zoom: 1.2, orbit: 0.1, on: 0.7, ease: 0.1 },
      { at: 26, zoom: 1.7, orbit: 0.36, on: 0.55, h: 250, ease: 0.07 },
      { at: 54, zoom: 1.0, orbit: 0.2, on: 0.8, h: 330, rise: -120, ease: 0.2 },
      { at: 96, zoom: 1.15, orbit: 0, on: 0.6, h: 200, ease: 0.05 },
      { at: 140, zoom: 1.35, orbit: 0.34, on: 0.2, h: 220, rise: -90, ease: 0.03 },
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
          q.flash(0.5, [0.8, 0.9, 1]);
        },
      ],
    ],
  },
  draw(c, { own, foe, part, n, t }) {
    const { h1, tip } = own.j;
    if (part === 'scene') {
      const ball = PITCHES.find(([out, hit]) => n >= out && n < hit);
      if (ball) {
        const at = between(h1, between(foe.j.hip, foe.j.chest, 0.6), (n - ball[0] + 1) / (ball[1] - ball[0]));
        c.save();
        c.translate(at.x, at.y);
        c.scale(own.face * 1.3, 1.3);
        own.look.drawShot(c, own.pal, t, { mv: 'sp', t: n });
        c.restore();
      }
    }
    if (part === 'move' || (part === 'scene' && n < 70)) return;
    const a = Math.atan2(tip.y - h1.y, tip.x - h1.x);
    c.translate(h1.x, h1.y);
    c.rotate(a);
    shape(
      c,
      new Path2D(
        'M-22,-9 L-15,-5 L40,-6 C80,-9 110,-14 158,-14 Q172,0 158,14 C110,14 80,9 40,6 L-15,5 L-22,9 Z',
      ),
      '#d9a35a',
    );
    c.fillStyle = '#8a4a20';
    c.fill(new Path2D('M-15,-5 L34,-6 L34,6 L-15,5 Z'));
    if (part === 'scene' && n < SWING) return;
    c.fillStyle = '#c4001f';
    c.fill(new Path2D('M98,-12 Q130,-16 158,-14 Q172,0 158,14 Q132,8 118,13 Q124,0 98,-12 Z'));
  },
});
