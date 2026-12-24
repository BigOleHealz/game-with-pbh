// RUDE AWAKENING. He falls asleep on them. The alarm goes off, and their face is the snooze button.
import type { MoveId, Ultra } from '../moves.ts';
import { CROUCH, wrestle, type Atk, type Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { build, FLOORED, flurry, shape, snore, STANCE, type Cue, type Show, snaps } from './show.ts';

const FLOP = 25,
  TOSSES = [40, 53],
  ALARM = 64,
  SLAPS = [84, 93, 101],
  STOMP = 122;
/** How far off the floor he is on top of someone. */
const BED = -58;

export const ultra: Ultra = {
  name: 'RUDE AWAKENING',
  room: [170, 230],
  own: [
    { at: 0, x: -88 },
    { at: 15, x: -84 },
    { at: 20, x: -40, y: -80 },
    { at: FLOP, x: -6, y: BED, slam: true },
    { at: 33, x: -6, y: BED },
    { at: 36, x: -4, y: BED - 80 },
    { at: TOSSES[0], x: -6, y: BED, slam: true },
    { at: 46, x: -6, y: BED },
    { at: 49, x: -4, y: BED - 95 },
    { at: TOSSES[1], x: -6, y: BED, slam: true },
    { at: ALARM + 2, x: -6, y: BED },
    { at: 74, x: 26, y: 0, away: true },
    { at: 104, x: 26, away: true },
    { at: 112, x: 44, away: true },
    { at: 117, x: 50, y: -60, away: true },
    { at: STOMP, x: 50, slam: true, away: true },
    { at: 200, x: 50, away: true },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: 14, x: 0, rot: -8 },
    { at: FLOP, x: 0, rot: -90, slam: true },
    { at: 200, x: 0, rot: -90 },
  ],
  hits: [
    { at: FLOP, dmg: 6, y: -40, gore: 4, kind: 'blunt', power: 'heavy', stop: 8 },
    ...TOSSES.map((at) => ({ at, dmg: 3, y: -40, gore: 3, kind: 'blunt' as const, stop: 5 })),
    ...SLAPS.map((at, i) => ({ at, dmg: 4, y: -40, gore: 2 + i, kind: 'blunt' as const, stop: 5 + i })),
  ],
  end: { at: STOMP, dmg: 16, y: -40, gore: 7, kind: 'blunt', vx: -5, vy: -17 },
  fatal: {
    own: [
      { at: 0, x: 50, away: true },
      { at: 34, x: 50, away: true },
      { at: 41, x: 46, y: -50, away: true },
      { at: 46, x: 46, slam: true, away: true },
      { at: 96, x: 46, away: true },
      { at: 116, x: -6, y: -14, away: true },
      { at: 220, x: -6, y: -14, away: true },
    ],
    foe: [{ at: 0, x: 0, rot: -90 }],
    hits: [],
    kill: { at: 46, style: 'pop', stop: 18 },
    end: 210,
  },
};

const { clinch } = wrestle(STANCE),
  asleep: Pose = [0, 26, 60, 110, -20, 10, 14, -10, -10, -30, 86, 0],
  sprawl: Pose = [0, 40, 150, 170, 40, 80, 40, -30, -16, -20, 86, 0],
  /** Bolt upright on top of them. */
  what: Pose = [-10, -26, 40, 150, 50, 150, ...CROUCH, 0, 0],
  slap: Atk = {
    wind: [-6, -10, 140, 190, 40, 90, ...CROUCH, 0, 0],
    hit: [60, 0, 50, 50, 10, 60, ...CROUCH, 0, 0],
  },
  raise: Pose = [-14, -10, 70, 130, 40, 110, 108, 20, -4, -20, 0, 0],
  stomp: Pose = [18, 6, 20, 70, 0, 60, 50, 16, -16, -44, 0, 0],
  both: Pose = [-22, -20, 170, 205, 160, 200, ...STANCE, 0, 0],
  smash: Pose = [74, 0, 40, 26, 34, 24, ...CROUCH, 0, 0],
  drowsy: Pose = [10, 30, -4, 6, 8, 16, -12, -22, 14, -4, 0, 0];

const face = (q: Cue) => q.foe.j.head;
const ring = (q: Cue) => {
  q.snd.alarm();
  q.shake(5);
};

export const show = (_: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [0.62, 0.36, 1.25],
  wash: 0.7,
  kal: 0.5,
  omen: { pose: P.win, zoom: 1.65, h: 226, orbit: 0.3 },
  scene: {
    poses: [
      [14, clinch, 0.4],
      [18, [26, 20, 80, 110, 80, 110, ...STANCE, 20, 0], 0.3],
      [35, asleep, 0.4],
      [48, sprawl, 0.35],
      [ALARM + 1, asleep, 0.3],
      [78, what, 0.5],
      ...flurry(SLAPS, [slap], 5, 5),
      [118, raise, 0.35],
      [160, stomp, 0.85],
    ],
    foe: [
      [18, [-10, -30, 40, 80, 50, 90, 12, -10, -10, -30, 0, 0], 0.3],
      [70, [2, -10, 60, 100, 90, 120, 30, -30, 10, -40, 0, 0], 0.3],
      [200, FLOORED, 0.3],
    ],
    grips: [[0, 17, 'neck', 'both']],
    shots: [
      { at: 0, zoom: 1.5, orbit: -0.3, on: 0.5, h: 230, ease: 0.12 },
      { at: 20, zoom: 1.45, orbit: 0.2, on: 0.8, h: 120, ease: 0.14 },
      { at: ALARM, zoom: 1.75, orbit: 0.36, on: 0.5, h: 150, cut: true, ease: 0.03 },
      { at: 80, zoom: 1.6, orbit: -0.25, on: 1.6, h: 140, ease: 0.2 },
      { at: 106, zoom: 1.2, orbit: 0, on: 0.8, h: 190, rise: -60, ease: 0.2 },
    ],
    cues: [
      [6, (q) => q.cry('own', 'grunt')],
      [28, (q) => q.snd.snore()],
      [54, (q) => q.snd.snore()],
      ...[FLOP, ...TOSSES].map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          q.blow('blunt', 0.6 + i * 0.05, [
            ['fall', 1],
            ['cloth', 0.6],
            [(['crunch', 'pop', 'crack'] as const)[i], 0.9, 0.01],
            ['squish', 0.8, 0.03],
          ]);
          if (i < 2) q.cry('foe', i ? 'muffled' : 'choke');
          q.fx.splash(q.gut.x, 26, 1.4);
          // squeezed out at both ends
          q.fx.gutSpill(face(q).x, -30, q.dir, i ? 1 : 0);
          if (i) q.fx.gutSpill(q.gut.x, -30, -q.dir, 1);
        },
      ]),
      ...[ALARM, ALARM + 9, ALARM + 18, ALARM + 27].map((at): [number, (q: Cue) => void] => [at, ring]),
      ...SLAPS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          const { x } = face(q),
            layers: Layer[] = [
              ['smack', 1],
              [(['crack', 'skull', 'snap'] as const)[i], 0.9, 0.005],
              [(['teeth', 'wet', 'squish'] as const)[i], 0.8, 0.04],
            ];
          q.blow('bone', 0.45 + i * 0.1, layers, { x, y: -40 });
          if (i < 2) q.cry('foe', i ? 'gurgle' : 'yell');
          q.fx.gore.spill(x, -30, i % 2 ? -1 : 1, 2, 1, ['tooth', 'eye', 'tooth', 'meat']);
          q.fx.blood(x, -30, i % 2 ? -1 : 1, 20, 0.9, 2);
          q.wave(face(q), 0.6);
        },
      ]),
      snaps(SLAPS[1], 'skull', { way: { x: 0, y: 1 } }),
      build(102, STOMP),
      [
        STOMP,
        (q) => {
          q.cry('foe', null);
          q.blow(
            'stone',
            1,
            [
              ['skull', 1],
              ['shatter', 0.7],
              ['sub', 1],
              ['squish', 1, 0.02],
              ['teeth', 0.8, 0.1],
            ],
            { x: face(q).x, y: -20 },
          );
          q.fx.gutSpill(q.gut.x, -30, -q.dir, 2);
          q.wave(face(q), 1.6);
        },
      ],
    ],
  },
  fatal: {
    poses: [
      [14, drowsy, 0.12],
      [30, what, 0.5],
      [43, both, 0.4],
      [70, smash, 0.9],
      [96, drowsy, 0.08],
      [220, asleep, 0.14],
    ],
    foe: [[60, FLOORED, 0.3]],
    shots: [
      { at: 0, zoom: 1.4, orbit: 0.2, on: 0.4, h: 170, ease: 0.12 },
      { at: 16, zoom: 1.75, orbit: -0.3, on: 0.2, h: 190, cut: true, ease: 0.03 },
      { at: 40, zoom: 1.15, orbit: 0, on: 1, h: 170, ease: 0.3 },
      { at: 96, zoom: 1.5, orbit: 0.3, on: 0.5, h: 110, ease: 0.03 },
    ],
    cues: [
      [2, (q) => q.snd.hush(0.3)],
      ...[16, 23, 30].map((at): [number, (q: Cue) => void] => [at, ring]),
      [20, (q) => q.cry('foe', 'plea')],
      [36, (q) => q.snd.hush(0.12)],
      [
        46,
        (q) => {
          // off
          q.cry('foe', null);
          q.blow(
            'flesh',
            1,
            [
              ['pop', 1],
              ['skull', 1],
              ['squish', 1, 0.01],
              ['sub', 1],
              ['splat', 1, 0.04],
            ],
            { x: face(q).x, y: -30 },
          );
        },
      ],
      [112, (q) => q.snd.play([['cloth', 0.7]])],
      [130, (q) => q.snd.snore()],
      [175, (q) => q.snd.snore()],
    ],
  },
  draw(c, { own, foe, part, n, t, dir }) {
    const dozing = part === 'scene' ? n > 14 && n < ALARM : part === 'fatal' && (n < 14 || n > 104);
    if (dozing) snore(c, own.j.head, t);
    const since = part === 'scene' ? n - ALARM + 8 : part === 'fatal' ? n - 8 : -1,
      gone = part === 'scene' ? n - SLAPS[2] : n - 46;
    if (since < 0 || gone > 16) return;
    // the alarm clock, just out of his reach
    const loud = since > 8 && gone < 0,
      k = Math.min(1, since / 6),
      hop = loud ? Math.abs(Math.sin(t * 0.9)) * 12 : 0;
    c.translate(foe.j.head.x + dir * (66 + Math.max(0, gone) * 14), -30 - hop - Math.max(0, gone) * 12);
    c.rotate((loud ? Math.sin(t * 2.2) * 0.22 : 0) + Math.max(0, gone) * 0.4);
    c.scale(k, k);
    const dial = new Path2D();
    dial.arc(0, 0, 25, 0, 7);
    shape(c, new Path2D('M-20,18 L-26,30 L-14,24 Z M20,18 L26,30 L14,24 Z'), '#5a3aff');
    shape(c, new Path2D('M-26,-14 A14,14 0 0 1 -6,-28 Z M26,-14 A14,14 0 0 0 6,-28 Z'), '#ffb43a');
    shape(c, dial, '#ff3a5a');
    c.fillStyle = '#fff8ec';
    c.beginPath();
    c.arc(0, 0, 18, 0, 7);
    c.fill();
    c.strokeStyle = '#07020f';
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.stroke(new Path2D('M0,0 L0,-12 M0,0 L8,4'));
  },
});
