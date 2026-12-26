// CATTLE DRIVE: he whistles, and what comes is long dead and in a hurry.
// PINATA: a rope, a stick, and somebody full of surprises.
import type { Encore, Fatality } from '../moves.ts';
import type { Pose } from '../poses.ts';
import {
  aimed,
  between,
  bound,
  build,
  FLOORED,
  LIMP,
  loop,
  palm,
  roped,
  STANCE,
  type Cut,
  snaps,
} from '../ultimates/show.ts';
import type { Placed } from '../world/props.ts';
import type { Cuts } from './index.ts';
import { erupt, guts, organ, ramp, thump, times, type Attacks, type Poses } from './kit.ts';

const BOOT = 16,
  WHISTLE = 40,
  /** How fast the herd runs, and when each of them reaches the victim. */
  RUN = 21,
  HERD: [when: number, lane: number, wander: number][] = [
    [96, -14, 0],
    [100, -150, 0.4],
    [107, -40, 1],
    [113, -8, 2],
    [119, -190, 0.8],
    [126, -120, 1.4],
    [133, -30, 2.2],
    [146, -30, 0.2],
    [156, -170, 1.7],
  ],
  TRAMPLES = [96, 107, 113, 121, 133],
  GORE = 148,
  /** How far from him the last of them stops. */
  SNACK = 318,
  /** Out of sight, something is in the way. */
  CRASH = 184;
/** Of the first one: when he gets their skull back, and has seen enough of it. */
const CATCH = 214,
  CRUSH = 266;
const HOIST = 30,
  MISS = 60,
  WHACKS = [84, 104, 122],
  BURST = 150;

export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'CATTLE DRIVE',
    room: [330, 660],
    own: [
      { at: 0, x: -112 },
      { at: 20, x: -104 },
      { at: 44, x: -285 },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: BOOT, x: 0 },
      { at: 30, x: 44, y: -34, rot: -30 },
      { at: 38, x: 60, y: 0, rot: -86, slam: true },
      { at: 60, x: 60, y: 0, rot: -80 },
      // sits up, and wishes they hadn't
      { at: 80, x: 60, y: 0, rot: -24 },
      { at: TRAMPLES[0], x: 60, y: 0, rot: -20 },
      ...TRAMPLES.flatMap((at, i) => [
        { at: at + 3, x: 66 + i * 6, y: -34 - i * 6, rot: -90 + (i % 2 ? 26 : -20) },
        { at: at + 6, x: 70 + i * 6, y: 0, rot: -90, slam: true },
      ]),
      { at: GORE - 1, x: 96, y: 0, rot: -90 },
      { at: GORE + 4, x: 170, y: -200, rot: -130 },
      { at: CRASH, x: 640, y: -230, rot: -118 },
    ],
    hits: [
      { at: BOOT, dmg: 5, y: -190, gore: 3, kind: 'blunt', stop: 7 },
      ...TRAMPLES.map((at) => ({ at, dmg: 4, y: -50, gore: 4, kind: 'blunt' as const, stop: 2 })),
      { at: GORE, dmg: 6, y: -90, gore: 7, kind: 'slash', stop: 5 },
    ],
    kill: { at: CRASH, style: 'gone', stop: 12 },
    end: 330,
  },
  secret: {
    name: 'PINATA',
    room: [240, 240],
    own: [
      { at: 0, x: -118 },
      { at: 20, x: -118 },
      { at: 44, x: -156 },
      { at: 70, x: -140 },
      { at: 142, x: -148 },
      { at: BURST, x: -118 },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: 18, x: 0 },
      { at: HOIST + 6, x: 0, y: -170 },
      { at: 48, x: 8, y: -150, rot: 4 },
      { at: MISS + 12, x: -6, y: -152, rot: -3 },
      ...WHACKS.flatMap((at, i) => [
        { at, x: -8, y: -152, rot: -2 },
        { at: at + 6, x: 70 + i * 26, y: -186 - i * 14, rot: -22 - i * 9 },
        { at: at + 14, x: 0, y: -150, rot: 8 },
      ]),
      { at: BURST, x: -8, y: -152 },
    ],
    hits: WHACKS.map((at, i) => ({ at, dmg: 5, y: -330, gore: 4 + i, kind: 'blunt' as const, stop: 6 })),
    kill: { at: BURST, style: 'gone', stop: 12 },
    end: 322,
  },
};

const blow: Pose = [-6, -10, 40, 160, 20, 60, -16, -14, 16, 2, 0, 0],
  wait: Pose = [-4, -4, 30, 100, 10, 40, -16, -14, 16, 2, 0, 0],
  hat: Pose = [4, 14, 20, 60, 100, 196, -16, -14, 16, 2, 0, 0],
  pet: Pose = [-2, -10, 100, 96, 10, 40, -16, -14, 16, 2, 0, 0],
  sitting: Pose = [16, 4, -40, -20, -60, -30, 74, 60, 60, 30, 0, 0],
  mangled: Pose = [30, 40, 120, 170, -100, -50, 60, -30, -40, -90, 0, 0],
  hauled: Pose = [-50, -50, -120, -150, 150, 170, -40, -80, 50, 10, 0, 0],
  // party games
  reel: Pose = [-20, -20, 150, 170, 100, 120, ...STANCE, 0, 0],
  ready: Pose = [-8, -6, 60, 160, 70, 156, ...STANCE, 0, 205],
  load: Pose = [-20, -10, 10, 190, 40, 176, -20, -46, 44, 10, 0, 240],
  swung: Pose = [18, -18, 130, 144, 116, 134, -46, -60, 66, 2, 0, 142],
  lost: Pose = [30, 10, 60, 40, 40, 30, -46, -60, 66, 2, 0, 40],
  squirm: Pose = [6, -30, 14, 40, -10, -40, 60, -30, -20, -70, 0, 0],
  squirm2: Pose = [-6, 20, -16, -36, 14, 36, -26, -70, 50, 10, 0, 0],
  snack: Pose = [-8, -10, 60, 158, 10, 40, -16, -14, 16, 2, 0, 60];

const cattle = (A: Attacks): Cut => ({
  dye: [0.75, 0.6, 0.5],
  wash: 0.6,
  kal: 0,
  act: {
    poses: [
      [BOOT - 3, A.lk.wind, 0.5],
      [BOOT + 10, A.lk.hit, 0.8],
      [WHISTLE - 4, wait, 0.2],
      [WHISTLE + 26, blow, 0.3],
      [128, wait, 0.12],
      [176, hat, 0.12],
      [250, wait, 0.1],
      [340, pet, 0.1],
    ],
    foe: [
      [BOOT, LIMP, 0.3],
      [36, [-30, -20, 60, 80, 70, 90, 60, 40, 50, 20, 0, 0], 0.5],
      [62, FLOORED, 0.3],
      [TRAMPLES[0], sitting, 0.18],
      ...TRAMPLES.map((at, i): [number, Pose, number] => [at + 8, i % 2 ? hauled : mangled, 0.5]),
      [GORE, mangled, 0.4],
      [CRASH, hauled, 0.4],
    ],
    faces: [
      [WHISTLE - 4, 'rage'],
      [WHISTLE + 26, 'cool'],
      [340, 'smug'],
    ],
    foeFaces: [
      [BOOT, 'terror'],
      [40, null],
      [66, 'hurt'],
      [TRAMPLES[0], 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.25, orbit: -0.3, on: 0.5, h: 210, to: { zoom: 1.4, orbit: -0.1 } },
      {
        at: 26,
        zoom: 1.3,
        orbit: 0.5,
        on: 0.8,
        h: 100,
        rise: -80,
        cut: true,
        to: { orbit: 0.35, zoom: 1.4 },
      },
      {
        at: WHISTLE - 2,
        zoom: 3.6,
        orbit: 0.45,
        on: 0,
        look: 'head',
        h: 8,
        cut: true,
        ease: 0.4,
        to: { zoom: 4.2, orbit: 0.3 },
      },
      // something is coming, and they are the first to see it
      {
        at: 62,
        zoom: 3,
        orbit: 0.4,
        on: 1,
        look: 'head',
        cut: true,
        ease: 0.5,
        to: { zoom: 4.8 },
      },
      {
        at: 80,
        zoom: 1.1,
        orbit: 0.62,
        on: 0,
        ahead: -80,
        h: 160,
        rise: -110,
        cut: true,
        to: { orbit: 0.4, ahead: 190 },
      },
      // down there with them
      {
        at: TRAMPLES[0] - 2,
        zoom: 1.75,
        orbit: -0.25,
        on: 1,
        h: 70,
        rise: -40,
        cut: true,
        ease: 0.4,
        to: { orbit: 0.15, zoom: 1.95 },
      },
      { at: 119, zoom: 2.1, orbit: 0.4, on: 1, h: 60, rise: 120, cut: true, ease: 0.4, to: { orbit: 0.1 } },
      { at: GORE - 4, zoom: 1.1, orbit: 0.25, on: 1, h: 210, rise: -150, cut: true, ease: 0.4 },
      // what is left of them runs on for a while, and he doesn't even look
      { at: 166, zoom: 1.7, orbit: 0.55, on: 1, h: 220, ahead: -40, cut: true, ease: 0.5 },
      {
        at: CRASH - 1,
        zoom: 1.7,
        orbit: 0.35,
        on: 0,
        h: 235,
        ahead: 40,
        cut: true,
        to: { zoom: 2.1, orbit: 0.15 },
      },
      {
        at: 232,
        zoom: 1.15,
        orbit: -0.35,
        on: 0,
        ahead: 130,
        h: 170,
        rise: -60,
        cut: true,
        to: { orbit: 0.1, zoom: 1.35 },
      },
      {
        at: 278,
        zoom: 2.2,
        orbit: 0.3,
        on: 0,
        ahead: 62,
        h: 262,
        cut: true,
        to: { orbit: 0.12, zoom: 2.45 },
      },
    ],
    cues: [
      snaps(BOOT, 'ribs'),
      [
        BOOT,
        (q) => {
          q.blow('blunt', 0.5, [
            ['thud', 1],
            ['cloth', 0.6],
            ['smack', 0.5],
            ['crack', 0.5, 0.015],
          ]);
          q.cry('foe', 'grunt');
        },
      ],
      [
        38,
        (q) => {
          q.snd.play([
            ['fall', 0.9],
            ['cloth', 0.4],
          ]);
          thump(q, q.gut.x, 0.2);
        },
      ],
      [WHISTLE, (q) => q.snd.whistle()],
      [62, (q) => q.snd.play([['herd', 0.9]])],
      ...times([58, 64, 70, 75, 80, 84, 88, 91, 94], (q, i) => {
        q.snd.play([['hoof', 0.15 + i * 0.05]]);
        q.fx.gore.jolt(q.gut.x, 300, 2 + i * 0.8);
        q.shake(3 + i * 1.4);
      }),
      [68, (q) => q.cry('foe', 'gasp')],
      [82, (q) => q.cry('foe', 'plea')],
      // no two hooves land on the same thing
      ...times(TRAMPLES, (q, i) => {
        q.blow(
          i % 2 ? 'bone' : 'blunt',
          0.5 + i * 0.03,
          [
            ['hoof', 1],
            ['thud', 0.7],
            [(['snap', 'crunch', 'pop', 'crack', 'skull'] as const)[i], 1, 0.01],
            ['squish', 0.6, 0.03],
          ],
          { x: q.gut.x, y: -40 },
        );
        q.fx.gutSpill(q.gut.x, -24, i % 2 ? 1 : -1, i % 2);
        thump(q, q.gut.x, 0.5);
        if (i === 0) q.cry('foe', 'scream');
        if (i === 3) q.cry('foe', 'choke');
      }),
      [130, (q) => q.snd.play([['herd', 0.8]])],
      [
        139,
        (q) =>
          q.snd.play([
            ['fall', 0.7],
            ['wet', 0.6, 0.02],
          ]),
      ],
      [
        GORE,
        (q) => {
          q.blow('flesh', 0.75, [
            ['stab', 1],
            ['pop', 0.7, 0.01],
            ['rip', 0.8, 0.02],
            ['gush', 0.7, 0.06],
          ]);
          q.cry('foe', 'shriek');
          q.hang();
          q.fx.burst(q.gut.x, q.gut.y, q.dir, 320);
          q.shake(20);
        },
      ],
      build(GORE + 4, CRASH),
      [
        CRASH,
        (q) => {
          // it comes back in pieces
          const at = { x: q.gut.x, y: q.gut.y };
          q.cry('foe', null);
          q.blow('stone', 1, [
            ['shatter', 1],
            ['crunch', 1],
            ['sub', 1],
            ['splat', 1, 0.05],
          ]);
          erupt(q, at, 0.8);
          for (const pow of [1.1, 1.6, 2.1])
            q.fx.gore.spill(at.x, at.y, -q.dir, 6, pow, ['ribs', 'spine', 'bone', 'eye', 'meat', 'liver']);
          q.fx.fountain(at.x, at.y, 60, -q.dir);
        },
      ],
      [234, (q) => q.snd.hush(0.8)],
      ...times([238, 250], (q) => q.snd.play([['hoof', 0.4]])),
      ...times([266, 290], (q) => q.snd.play([['chew', 0.6]])),
      [282, (q) => q.cry('own', 'moo')],
      [312, (q) => q.snd.play([['slurp', 0.6]])],
    ],
  },
  set({ own, foe, n, t, dir }) {
    const all: Placed[] = [],
      here = own.j.hip.x + dir * 345;
    if (n > 44 && n < 230)
      HERD.forEach(([when, lane, seed], i) => {
        // the one with the victim on its horns runs on the fight line
        const lead = i === 7,
          x =
            lead && n > GORE + 3 && n < CRASH
              ? foe.j.hip.x - dir * 165
              : here + dir * ((n - when) * RUN - 130);
        if (Math.abs(x - here) > 1500) return;
        const step = t * 0.62 + seed * 2;
        all.push({
          id: Math.sin(step) > 0 ? 'steerA' : 'steerB',
          x,
          y: -Math.abs(Math.sin(step)) * 26,
          // round behind him, and back to where the victim is
          z:
            Math.min(lane, -95 * (1 - Math.min(1, Math.abs(own.j.hip.x - x) / 260))) -
            (lane < -60 ? Math.sin(n * 0.05 + seed) * 16 : 0),
          ry: dir > 0 ? 0 : Math.PI,
          rz: dir * Math.sin(step * 1.1) * 0.09,
          s: 1.05,
        });
      });
    // one of them stays for a bite
    if (n >= 230) {
      const stroll = 1 - ramp(n, 230, 268);
      all.push({
        id: n < 262 && Math.sin(t * 0.25) > 0 ? 'steerA' : 'steerB',
        x: own.j.hip.x + dir * (SNACK + stroll * 420),
        y: 0,
        z: -20,
        ry: (dir > 0 ? Math.PI : 0) + dir * 0.2,
        rz: n > 268 ? -dir * Math.max(0, Math.sin(t * 0.14)) * 0.05 : 0,
      });
    }
    return all;
  },
  each(q, n) {
    if (n > 88 && n < 190 && n % 3 === 0)
      q.fx.splash(q.own.j.hip.x + q.dir * (Math.random() * 900 - 200), 7, 1.1);
  },
  draw(c, { own, n, t, dir }) {
    if (n < 230) return;
    // chewing
    const x = own.j.hip.x + dir * (SNACK + (1 - ramp(n, 230, 268)) * 420 - 214),
      chew = n > 268 ? Math.sin(t * 0.28) * 7 : 0;
    guts(
      c,
      Array.from({ length: 12 }, (_, i) => ({
        x: x + dir * Math.sin(i * 0.9 + t * 0.05) * 9,
        y: -196 + i * 13 + chew,
      })),
      15,
    );
  },
});

const pinata = (P: Poses): Cut => ({
  dye: [1.05, 0.8, 0.95],
  wash: 0.35,
  kal: 0.25,
  act: {
    poses: [
      [8, [-8, -6, 172, 200, 50, 110, -24, -38, 30, -10, 0, 0], 0.5],
      [18, [32, -10, 96, 92, 60, 90, -42, -56, 60, -4, 0, 0], 0.6],
      [44, reel, 0.35],
      [MISS - 5, ready, 0.25],
      [MISS + 12, lost, 0.6],
      ...WHACKS.flatMap((at): [number, Pose, number][] => [
        [at - 6, ready, 0.3],
        [at - 1, load, 0.5],
        [at + 7, swung, 0.85],
      ]),
      [BURST - 12, ready, 0.25],
      [BURST - 1, load, 0.3],
      [BURST + 26, swung, 0.9],
      [222, wait, 0.12],
      [274, snack, 0.14],
      [340, P.win, 0.12],
    ],
    foe: [
      [18, LIMP, 0.3],
      ...Array.from({ length: 13 }, (_, i): [number, Pose, number] => [
        24 + i * 10,
        i % 2 ? squirm : squirm2,
        0.3,
      ]),
    ],
    faces: [
      [MISS + 14, 'strain'],
      [WHACKS[0], 'rage'],
      [BURST - 14, 'strain'],
      [BURST - 2, 'smug'],
      [190, 'rage'],
      [340, 'smug'],
    ],
    foeFaces: [
      [MISS + 8, 'terror'],
      // he missed!
      [WHACKS[0] - 5, 'smug'],
      [WHACKS[0], 'terror'],
      [BURST - 16, null],
      [BURST, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.2, orbit: -0.25, on: 0.5, h: 220, to: { zoom: 1.1, h: 270 } },
      {
        at: 30,
        zoom: 1.12,
        orbit: 0.45,
        on: 0.6,
        h: 290,
        rise: -230,
        cut: true,
        to: { orbit: 0.2, zoom: 1.25 },
      },
      {
        at: MISS - 10,
        zoom: 1.35,
        orbit: -0.35,
        on: 0.4,
        h: 270,
        cut: true,
        to: { zoom: 1.45, orbit: -0.1 },
      },
      {
        at: MISS + 9,
        zoom: 4,
        orbit: 0.4,
        on: 1,
        look: 'head',
        h: -6,
        cut: true,
        ease: 0.5,
        to: { zoom: 4.4 },
      },
      {
        at: WHACKS[0] - 4,
        zoom: 1.35,
        orbit: 0.35,
        on: 0.65,
        h: 290,
        cut: true,
        to: { orbit: 0.2, zoom: 1.45 },
      },
      {
        at: WHACKS[1] - 4,
        zoom: 1.85,
        orbit: -0.35,
        on: 0.95,
        h: 330,
        cut: true,
        to: { zoom: 2, orbit: -0.2 },
      },
      {
        at: WHACKS[2] - 4,
        zoom: 1.4,
        orbit: 0.3,
        on: 0.75,
        h: 290,
        rise: -230,
        cut: true,
        to: { roll: 0.08 },
      },
      {
        at: BURST - 15,
        zoom: 3.8,
        orbit: 0.35,
        on: 1,
        look: 'head',
        h: -6,
        cut: true,
        ease: 0.5,
        to: { zoom: 4.6 },
      },
      {
        at: BURST - 3,
        zoom: 1.05,
        orbit: 0.1,
        on: 0.7,
        h: 270,
        cut: true,
        ease: 0.2,
        to: { zoom: 1.15, orbit: 0.3 },
      },
      { at: 192, zoom: 1.6, orbit: 0.45, on: 1, h: 90, rise: 150, cut: true, to: { orbit: 0, zoom: 1.75 } },
      { at: 230, zoom: 2, orbit: 0.35, on: 0, h: 275, cut: true, to: { orbit: 0.1, zoom: 2.5 } },
      { at: 278, zoom: 1.35, orbit: -0.3, on: 0.3, h: 200, rise: -120, cut: true, to: { orbit: 0.1 } },
    ],
    cues: [
      [1, (q) => q.snd.play([['whoosh', 0.45]])],
      [
        18,
        (q) =>
          q.blow('cloth', 0.7, [
            ['lash', 0.9],
            ['cloth', 0.8],
            ['rope', 0.6, 0.05],
          ]),
      ],
      [
        26,
        (q) => {
          q.snd.play([
            ['heave', 0.6],
            ['rope', 0.9],
          ]);
          q.cry('foe', 'yell');
        },
      ],
      [48, (q) => q.snd.play([['rope', 0.6]])],
      [MISS, (q) => q.snd.play([['heave', 0.8]])],
      [MISS + 8, (q) => q.cry('own', 'grunt')],
      // it is not that kind of party
      [MISS + 6, (q) => q.cry('foe', 'laugh')],
      ...times(WHACKS, (q, i) => {
        q.blow('wood', 0.5 + i * 0.12, [
          ['wood', 1],
          ['thud', 0.6],
          [(['crack', 'crunch', 'snap'] as const)[i], 0.9, 0.008],
          ['squish', 0.3 + i * 0.2, 0.03],
          ['sweets', 0.5, 0.12],
        ]);
        q.cry('foe', (['yell', 'scream', 'choke'] as const)[i]);
        q.fx.gore.spill(q.gut.x, q.gut.y, i % 2 ? -1 : 1, 2 + i, 1, [
          'tooth',
          'kidney',
          'meat',
          'eye',
          'strip',
        ]);
        q.fx.petals(q.gut.x, q.gut.y - 60, 14 + i * 8);
        if (i) q.hang();
        q.wave(q.gut, 0.6 + i * 0.2);
      }),
      ...times([94, 113], (q) => q.snd.play([['rope', 0.7]])),
      build(BURST - 22, BURST),
      [BURST - 14, (q) => q.cry('foe', 'whimper')],
      [
        BURST,
        (q) => {
          q.cry('foe', null);
          q.blow('flesh', 1, [
            ['wood', 1],
            ['rip', 1, 0.01],
            ['sub', 1],
            ['splat', 1, 0.04],
            ['sweets', 0.8, 0.1],
          ]);
          q.snd.cheer();
          q.fx.butcher(q.gut.x, q.gut.y + 40, 3);
          erupt(q, q.gut);
          q.fx.petals(q.gut.x, q.gut.y - 80, 160);
          q.flash(0.4, [1, 0.8, 0.3]);
        },
      ],
      // the sweets, coming down
      ...times([194, 206], (q) => q.snd.play([['sweets', 0.7]])),
      ...times([184, 216], (q) => q.snd.play([['rope', 0.5]])),
      ...times([238, 248], (q) => q.snd.beat()),
      [
        258,
        (q) => {
          const { head } = q.own.j;
          q.snd.play([
            ['squish', 0.9],
            ['chew', 0.8, 0.05],
          ]);
          q.fx.blood(head.x + q.dir * 20, head.y + 14, q.dir, 12, 0.5, 1.4);
        },
      ],
      [296, (q) => q.snd.play([['gulp', 0.7]])],
    ],
  },
  set({ own, foe, n, t, dir }) {
    const all: Placed[] = [],
      { hip, chest } = foe.j,
      hand = palm(own);
    if (n > 8 && n < 20) {
      const at = between(hand, between(hip, chest, 0.72), Math.min(1, (n - 8) / 8));
      all.push(...roped(hand, at, 12), bound(foe, at));
    } else if (n >= 20) {
      // over something high up, out of sight, and round the waist, like any other party decoration
      const held = n < BURST,
        sway = held ? 0 : Math.sin((n - BURST) * 0.09) * 60 * Math.exp(-(n - BURST) / 120),
        at = held ? { ...between(hip, chest, 0.72), z: 0 } : { x: hip.x + sway, y: -330, z: 0 };
      all.push(
        ...roped({ x: hip.x * 0.98, y: -1100, z: -60 }, { ...at, z: held ? -30 : 0 }),
        held ? bound(foe, at, foe.pose[10] * 0.017) : loop(at, 22, 18),
      );
    }
    if (n >= 46 && n <= 214) all.push({ id: 'stick', ...hand, rz: aimed(own), rx: t * 0.02 });
    // sweets, among other things
    const wave = (from: number, count: number, x0: number, seed: number) => {
      if (n < from) return;
      for (let i = 0; i < count; i++) {
        const a = seed + i * 2.4,
          k = n - from,
          far = 60 + ((i * 53) % 260),
          up = 9 + ((i * 37) % 11),
          fall = (up + Math.sqrt(up * up + 2 * 0.62 * 330)) / 0.62,
          q = Math.min(1, k / fall),
          m = Math.min(k, fall);
        all.push({
          id: 'candy',
          x: x0 + Math.cos(a) * far * q,
          y: Math.min(-13, -330 - up * m + 0.31 * m * m),
          // never between the camera and a face
          z: (from < BURST ? -30 - Math.abs(Math.sin(a)) * 110 : Math.sin(a) * 110) * q,
          rx: a + q * 6,
          ry: a * 2,
          rz: q < 1 ? k * 0.3 : a,
        });
      }
    };
    WHACKS.forEach((at, i) => wave(at, 3, foe.j.hip.x + dir * 10 * i, i * 1.7));
    wave(BURST, 26, foe.j.hip.x, 0.4);
    return all;
  },
  draw(c, { own, foe, n, t }) {
    if (n >= BURST) {
      // what the rope still has hold of
      const swing = Math.sin((n - BURST) * 0.09) * 60 * Math.exp(-(n - BURST) / 120),
        x = foe.j.hip.x + swing;
      organ(c, 'ribs', { x, y: -296, z: 0 }, 1.5, swing * 0.005);
      organ(c, 'spine', { x: x - swing * 0.05, y: -244, z: 0 }, 1.2, Math.PI / 2 + swing * 0.006);
    }
    if (n > 224 && n < 258) {
      const at = palm(own);
      organ(c, 'heart', { ...at, y: at.y - 12 }, 1.2 + Math.max(0, Math.sin(t * 0.32)) * 0.15);
    }
  },
});

export const cuts: Cuts = (A, P) => ({
  first: {
    dye: [1.1, 0.75, 0.4],
    wash: 0.4,
    kal: 0.4,
    set({ own, n, dir }) {
      if (n < CATCH - 22 || n > CRUSH) return [];
      const hand = palm(own),
        up = Math.max(0, CATCH - n);
      return [
        {
          id: 'skull',
          x: hand.x + dir * 4,
          y: hand.y - 26 - up * 34,
          z: hand.z,
          ry: dir > 0 ? -2.3 : -0.8,
          rz: up * 0.35,
          s: 0.88,
        },
      ];
    },
    act: {
      poses: [],
      foeFaces: [
        [30, 'terror'],
        [44, 'hurt'],
        [62, 'terror'],
      ],
      faces: [
        [CATCH - 24, 'rage'],
        [CATCH + 4, 'cool'],
        [CRUSH - 6, 'smug'],
        [300, 'rage'],
      ],
      shots: [
        { at: 0, zoom: 1.2, orbit: -0.4, on: 0.5, h: 220, to: { zoom: 1.35, orbit: -0.2 } },
        { at: 9, zoom: 4, orbit: 0.45, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4.6 } },
        { at: 27, zoom: 1.5, orbit: 0.4, on: 0.8, h: 170, cut: true, to: { orbit: 0.25, zoom: 1.65 } },
        {
          at: 56,
          zoom: 1.4,
          orbit: -0.3,
          on: 0.6,
          h: 260,
          rise: -170,
          cut: true,
          to: { orbit: -0.1, h: 290 },
        },
        {
          at: 76,
          zoom: 2.5,
          orbit: 0.35,
          on: 1,
          look: 'head',
          cut: true,
          ease: 0.3,
          to: { zoom: 3, roll: 0.09 },
        },
        { at: 98, zoom: 1.75, orbit: 0.3, on: 0.55, h: 270, rise: -150, cut: true, to: { zoom: 1.95 } },
        {
          at: 108,
          zoom: 4.2,
          orbit: 0.3,
          on: 1,
          look: 'head',
          h: -8,
          cut: true,
          ease: 0.5,
          to: { zoom: 4.8 },
        },
        {
          at: 119,
          zoom: 1.3,
          orbit: 0.12,
          on: 0.65,
          h: 230,
          rise: -60,
          cut: true,
          ease: 0.2,
          to: { zoom: 1.12, orbit: -0.1 },
        },
        {
          at: 162,
          zoom: 1.25,
          orbit: -0.6,
          on: 0.4,
          h: 185,
          rise: 60,
          cut: true,
          to: { orbit: 0.1, zoom: 1.7 },
        },
        // one of the pieces takes its time
        {
          at: CATCH - 14,
          zoom: 1.6,
          orbit: 0.45,
          on: 0,
          h: 250,
          ahead: 30,
          rise: -170,
          cut: true,
          to: { orbit: 0.15, zoom: 1.9 },
        },
        {
          at: CATCH + 20,
          zoom: 2.4,
          orbit: 0.3,
          on: 0,
          h: 265,
          ahead: 34,
          cut: true,
          to: { zoom: 2.6, orbit: 0.1 },
        },
      ],
      cues: [
        snaps(30, 'leg', { force: 0.8 }),
        // the fist stays in there
        snaps(80, 'skull'),
        [
          30,
          (q) => {
            // a boot to the shin
            q.blow(
              'bone',
              0.5,
              [
                ['thud', 0.9],
                ['snap', 1],
                ['cloth', 0.4],
              ],
              { x: q.gut.x, y: -120 },
            );
            q.cry('foe', 'yell');
          },
        ],
        [
          62,
          (q) => {
            q.blow(
              'bone',
              0.65,
              [
                ['smack', 1],
                ['skull', 1],
                ['teeth', 0.8, 0.07],
              ],
              q.foe.j.head,
            );
            q.fx.gore.spill(q.foe.j.head.x, q.foe.j.head.y, q.dir, 3, 1.1, ['tooth', 'tooth', 'eye']);
          },
        ],
        // a face with a fist in it, giving way
        ...times(
          Array.from({ length: 9 }, (_, i) => 68 + i * 6),
          (q, i) =>
            q.blow(
              i % 2 ? 'flesh' : 'bone',
              0.18 + i * 0.02,
              [
                [i % 2 ? 'squish' : 'grind', 0.5 + i * 0.04],
                [i % 3 === 2 ? 'pop' : 'crack', 0.3 + i * 0.05, 0.02],
              ],
              q.foe.j.head,
            ),
        ),
        [70, (q) => q.cry('foe', 'muffled')],
        build(80, 124),
        [106, (q) => q.cry('foe', 'gurgle')],
        [112, (q) => q.hang()],
        [
          124,
          (q) =>
            q.blow('blunt', 1, [
              ['smack', 1],
              ['thud', 1],
              ['crunch', 1, 0.01],
              ['sub', 1],
              ['splat', 1, 0.03],
              ['gush', 0.7, 0.1],
            ]),
        ],
        [
          CATCH,
          (q) =>
            q.snd.play([
              ['smack', 0.5],
              ['thud', 0.4],
            ]),
        ],
        [
          CRUSH,
          (q) => {
            const at = palm(q.own);
            q.blow(
              'bone',
              0.5,
              [
                ['skull', 1],
                ['shatter', 0.5, 0.01],
              ],
              at,
            );
            q.fx.gore.spill(at.x, at.y, q.dir, 5, 0.7, ['tooth', 'bone', 'brain', 'eye', 'tooth']);
          },
        ],
      ],
    },
  },
  second: cattle(A),
  secret: pinata(P),
});
