// HAMAGEDDON. A belly bump, four bounces with nowhere to go but down, a word with the heavens, and the answer.
// If that is the end of them, he comes down again, on his belly, and has no idea where they went.
import { Matrix4, Vector3 } from 'three';
import type { Layer } from '../audio.ts';
import type { Pressed } from '../fighterView.ts';
import type { MoveId, Ultra } from '../moves.ts';
import { CROUCH, type Atk, type Pose } from '../poses.ts';
import { piglet } from '../piglet.ts';
import { ramp, times } from '../finishers/kit.ts';
import { build, FLOORED, palm, type Cue, type Prop, type Show, snaps } from './show.ts';

const BUMP = 20,
  BOUNCES = [62, 82, 100, 116],
  SKY = 140,
  DROP = 164,
  /** Belly first. */
  KILL = 84,
  /** He enjoys himself down there, gets up, and looks for them. */
  ANGEL = [104, 118, 132, 146],
  RISE = 160,
  LOOKS = [186, 204],
  FOUND = 220,
  PEEL = 236,
  OFF = 252,
  SHAKE = [262, 269, 276],
  /** Just what he needed. */
  HONK = [296, 312],
  TOSS = 330,
  LIES = 350;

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
      { at: KILL - 11, x: -20, y: -760 },
      { at: KILL, x: -20, y: 0, slam: true },
      { at: KILL + 5, x: -20, y: -26 },
      { at: KILL + 10, x: -20, y: 0, slam: true },
      { at: RISE, x: -20, y: 0 },
      { at: RISE + 9, x: -30, y: -90 },
      { at: RISE + 16, x: -40, y: 0, slam: true },
    ],
    foe: [{ at: 0, x: 4, y: 0, rot: -90 }],
    hits: [
      { at: 9, dmg: 5, y: -40, gore: 4, kind: 'blunt', stop: 4 },
      { at: 18, dmg: 5, y: -40, gore: 5, kind: 'blunt', stop: 5 },
    ],
    kill: { at: KILL, style: 'flat', stop: 18 },
    end: 400,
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
/** Arms and legs, out and in. */
const PRONE = [90, 10],
  angel = (k: number): Pose =>
    k
      ? [0, -24, 150, 168, -150, -168, 40, 46, -40, -46, ...PRONE]
      : [0, -24, 60, 50, -60, -50, 10, 8, -10, -8, ...PRONE],
  dive: Pose = [-8, -30, 120, 140, -120, -140, 34, 30, -34, -30, ...PRONE],
  peers = (side: number): Pose => [8, side * 26, 96, 160, -50, 30, -26, -40, 32, -12, 0, 0],
  down: Pose = [6, 44, 40, 60, -40, 10, -26, -40, 32, -12, 0, 0],
  grabs: Pose = [16, 40, 40, 110, 30, 100, -28, -44, 34, -12, 0, 0],
  held = (k: number): Pose => [-12 - k * 6, -8, 96 + k * 30, 104 + k * 40, -40, 40, -26, -40, 32, -12, 0, 0],
  blows = (k: number): Pose => [4 + k * 22, 6 + k * 24, 74, 152, 66, 150, -26, -42, 34, -12, 0, 0],
  flings: Pose = [-16, -20, -120, -150, 40, 80, -26, -40, 32, -12, 0, 0];

/** How far the piglets have pulled what is left of them. */
const dragged = (n: number) => Math.min(900, Math.max(0, n - LIES - 30) * 2.4);
/** The victim, from when he gets up. */
function sheet({ own, n, t, dir, mark }: Prop): Pressed | null {
  if (n < KILL) return null;
  const { hip, head } = own.j,
    hoof = palm(own),
    // on his belly, whichever way that is
    lying = 1 - ramp(n, RISE, RISE + 14),
    round = 150,
    turn = 0.75 * dir,
    mid = { x: hip.x, y: hip.y + 20 },
    stuck = {
      p: new Vector3(mid.x + Math.sin(turn) * round, -mid.y, Math.cos(turn) * round),
      ry: turn,
      rz: 0.12 * dir + Math.sin(t * 1.7) * 0.012,
    },
    // from his hoof, by the scruff of the neck
    swing = SHAKE.reduce(
      (a, at) => a + (n >= at && n < at + 7 ? Math.sin(((n - at) / 7) * Math.PI * 2) : 0),
      0,
    ),
    hung = { p: new Vector3(hoof.x, -hoof.y - 150, (hoof.z ?? 0) + 24), ry: 0.25 * dir, rz: swing * 0.25 },
    face = { p: new Vector3(head.x + dir * 86, -head.y - 120, 60), ry: 0.7 * dir, rz: 0 },
    floor = { p: new Vector3(mark - dir * (330 + dragged(n)), 7, 120), ry: 0.2 * dir, rz: 0 },
    off = ramp(n, PEEL, OFF),
    up = ramp(n, HONK[0] - 14, HONK[0] - 2),
    away = ramp(n, TOSS, LIES);
  if (lying > 0.4) return null;
  const p = stuck.p.clone().lerp(hung.p, off).lerp(face.p, up).lerp(floor.p, away);
  p.y += Math.sin(away * Math.PI) * 330;
  const mix = (k: 'ry' | 'rz') => {
      const a = stuck[k] + (hung[k] - stuck[k]) * off,
        b = a + (face[k] - a) * up;
      return b + (floor[k] - b) * away;
    },
    blow = HONK.reduce((a, at) => a + (n >= at ? Math.exp(-(n - at) * 0.16) : 0), 0);
  return {
    at: new Matrix4()
      .makeTranslation(p)
      .multiply(new Matrix4().makeRotationY(mix('ry') + away * Math.PI * 2 * dir))
      .multiply(new Matrix4().makeRotationX((-Math.PI / 2) * away))
      .multiply(new Matrix4().makeRotationZ(mix('rz'))),
    bend: (x, y) => {
      const wraps = -Math.min(170, (x * x + y * y * 0.7) / (round * 2)) * (1 - off),
        // more and more of it comes loose, from the top
        loose = Math.max(0, 1 - Math.max(0, 150 - y) / 260),
        cloth = Math.sin((150 - y) * 0.02 - t * 0.12 + swing * 2) * (10 + Math.abs(swing) * 40) * loose,
        flaps = Math.sin((y - 100) * 0.03 - n * 1.3) * 60 * blow * Math.min(1, Math.max(0, 130 - y) / 200);
      return wraps + (cloth * off + flaps + 30 * up * Math.cos(x * 0.05)) * (1 - away);
    },
  };
}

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
            ['skull', 0.9, 0.01],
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
  keeps: true,
  fatal: {
    poses: [
      [4, wheee, 0.5],
      [14, sat, 0.7],
      [16, wheee, 0.5],
      [24, sat, 0.7],
      [28, squat, 0.5],
      [KILL - 14, pray, 0.25],
      [KILL + 12, dive, 0.6],
      ...ANGEL.map((at, i): [number, Pose, number] => [at, angel((i + 1) % 2), 0.16]),
      [RISE, angel(1), 0.2],
      [RISE + 18, squat, 0.3],
      [LOOKS[0], peers(-1), 0.16],
      [LOOKS[1], peers(1), 0.16],
      [FOUND + 4, down, 0.16],
      [PEEL, grabs, 0.3],
      [OFF + 4, held(0), 0.3],
      ...SHAKE.flatMap((at): [number, Pose, number][] => [
        [at + 3, held(1), 0.6],
        [at + 7, held(0), 0.5],
      ]),
      [HONK[0] - 3, blows(0), 0.25],
      ...HONK.flatMap((at): [number, Pose, number][] => [
        [at + 6, blows(1), 0.6],
        [at + 15, blows(0), 0.2],
      ]),
      [TOSS + 8, flings, 0.5],
      [999, P.win, 0.12],
    ],
    foe: [[KILL + 4, FLOORED, 0.4]],
    faces: [
      [24, 'rage'],
      [KILL - 11, 'cool'],
      [KILL + 6, 'rage'],
      [RISE, 'smug'],
      [FOUND - 8, 'cool'],
      [PEEL, 'terror'],
      [HONK[0] - 4, 'smug'],
      [TOSS, 'strain'],
      [999, 'smug'],
    ],
    foeFaces: [
      [30, 'hurt'],
      [KILL, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.4, orbit: -0.3, on: 0.8, h: 170, ease: 0.2 },
      { at: 25, ...above },
      // a shadow falls on them
      { at: 50, zoom: 3, orbit: 0.35, on: 1, look: 'head', h: 6, cut: true, ease: 0.4, to: { zoom: 3.6 } },
      {
        at: KILL - 13,
        zoom: 1.05,
        orbit: -0.2,
        on: 1,
        h: 200,
        rise: -110,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.2 },
      },
      {
        at: KILL + 16,
        zoom: 1.3,
        orbit: 0.35,
        on: 0.5,
        h: 110,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.5, orbit: 0.1 },
      },
      {
        at: RISE + 2,
        zoom: 1.15,
        orbit: -0.15,
        on: 0,
        h: 220,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.4, orbit: 0.2 },
      },
      { at: FOUND - 4, zoom: 1.4, orbit: 0.35, on: 0, h: 235, cut: true, ease: 0.4, to: { zoom: 1.55 } },
      {
        at: OFF - 2,
        zoom: 1.25,
        orbit: 0.1,
        on: 0,
        h: 230,
        ahead: 60,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.35 },
      },
      {
        at: HONK[0] - 6,
        zoom: 1.7,
        orbit: 0.3,
        on: 0,
        h: 270,
        ahead: 50,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.9 },
      },
      {
        at: TOSS + 2,
        zoom: 1.05,
        orbit: -0.1,
        on: 0,
        h: 190,
        ahead: -150,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.2 },
      },
      {
        at: LIES + 8,
        zoom: 1.5,
        orbit: 0.2,
        on: 0,
        h: 90,
        rise: 60,
        ahead: -360,
        cut: true,
        ease: 0.4,
        to: { zoom: 1.6, orbit: 0 },
      },
    ],
    cues: [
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
        },
      ],
      [26, (q) => q.cry('foe', 'gurgle')],
      [50, (q) => q.cry('foe', 'whimper')],
      [KILL - 18, (q) => q.cry('foe', 'shriek')],
      [KILL - 12, (q) => q.snd.play([['fall', 1]])],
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
          const { chest, hip, head, s1, k1, k2, e1, e2, h1 } = q.foe.j;
          for (const at of [chest, hip, head, s1, k1, k2, e1, e2, h1]) q.wound(at, 1);
          // it has to go somewhere
          for (const side of [1, -1]) {
            const x = q.gut.x + side * 120;
            q.fx.gutSpill(x, -30, side, 1);
            q.fx.gore.spill(x, -40, side, 6, 1.7, [
              'eye',
              'liver',
              'heart',
              'lung',
              'kidney',
              'stomach',
              'tooth',
            ]);
            q.fx.blood(x, -30, side, 46, 1.6, 1.8);
          }
        },
      ],
      [
        KILL + 10,
        (q) =>
          q.blow(
            'flesh',
            0.4,
            [
              ['thud', 1],
              ['squish', 1, 0.02],
              ['squirt', 0.7, 0.04],
            ],
            { x: q.gut.x, y: -20 },
          ),
      ],
      [KILL + 16, (q) => q.cry('own', 'laugh')],
      ...times(ANGEL, (q, i) => {
        q.snd.play([
          ['slide', 0.8],
          [i % 2 ? 'squish' : 'splat', 0.7, 0.03],
        ]);
        for (const side of [1, -1]) q.fx.blood(q.gut.x + side * 190, -12, side, 9, 0.7, 1);
      }),
      [
        RISE + 1,
        (q) => (
          q.snd.play([
            ['stretch', 1],
            ['squish', 1],
          ]),
          q.cry('own', 'grunt')
        ),
      ],
      [
        RISE + 16,
        (q) =>
          q.blow(
            'flesh',
            0.3,
            [
              ['thud', 1],
              ['drip', 0.7, 0.1],
            ],
            { x: q.gut.x, y: 0 },
          ),
      ],
      [LOOKS[1] - 4, (q) => q.cry('own', 'grunt')],
      [FOUND, (q) => (q.snd.play([['drip', 1]]), q.cry('own', 'gasp'))],
      [
        PEEL,
        (q) => {
          const at = { x: q.own.j.chest.x + q.dir * 100, y: q.own.j.chest.y };
          q.blow(
            'flesh',
            0.5,
            [
              ['rip', 1],
              ['stretch', 1],
              ['squish', 0.8, 0.1],
            ],
            at,
          );
          q.fx.gore.spill(at.x, at.y, q.dir, 5, 1, ['strip', 'meat', 'tooth', 'bone']);
        },
      ],
      [
        OFF,
        (q) =>
          q.snd.play([
            ['pop', 1],
            ['rip', 0.8],
          ]),
      ],
      ...times(SHAKE, (q) => {
        const at = palm(q.own);
        q.snd.play([
          ['cloth', 1],
          ['splat', 0.8, 0.02],
        ]);
        q.fx.blood(at.x, at.y + 130, q.dir, 16, 1.1, 1.2);
        q.fx.gore.spill(at.x, at.y + 150, q.dir, 1, 0.9, ['tooth', 'eye', 'bone', 'strip']);
      }),
      ...times(HONK, (q, i) => {
        const { head } = q.own.j;
        q.snd.play([
          ['honk', 1],
          ['squirt', 0.9, 0.02],
          ['splat', 0.9, 0.12],
        ]);
        q.shake(8 + i * 5);
        for (const side of [1, -1]) q.fx.blood(head.x + q.dir * 90, head.y + 30, side, 18, 1.2, 1.4);
        q.fx.gore.spill(head.x + q.dir * 100, head.y + 40, q.dir, 2, 1.2, ['strip', 'meat', 'eye']);
      }),
      [TOSS, (q) => q.snd.play([['whoosh', 0.9]])],
      [
        LIES,
        (q) =>
          q.blow(
            'flesh',
            0.35,
            [
              ['splat', 1],
              ['smack', 1],
            ],
            { x: q.gut.x - q.dir * 330, y: 0 },
          ),
      ],
      [LIES + 34, (q) => q.snd.play([['slide', 0.8]])],
      [LIES + 16, (q) => (q.snd.boom(), q.cry('own', 'burp'))],
    ],
  },
  // the faithful come down with them
  set(p) {
    const { foe, f, part, n, t, dir, mark } = p;
    if (part === 'fatal' && n >= KILL) {
      foe.pressed = sheet(p);
      // nobody has hold of their sword any more
      foe.gnawed = { k: 0, fell: n - KILL + 1 };
    }
    const from = part === 'scene' ? SKY - 6 : part === 'fatal' ? 30 : Infinity,
      hit = part === 'scene' ? DROP : KILL;
    if (n < from) return [];
    const x0 = f.x + (foe.j.hip.x - f.x) * 0.9;
    if (part === 'fatal' && n > LIES)
      // and that is their new blanket
      return [0, 1].flatMap((i) => {
        const k = ramp(n, LIES + 2 + i * 5, LIES + 24 + i * 5),
          pulls = k === 1;
        return piglet({
          x: mark - dir * (450 + (1 - k) * 560 + dragged(n) + (pulls ? Math.sin(n * 0.4 + i) * 5 : 0)),
          y: pulls ? 0 : -Math.abs(Math.sin(n * 0.5 + i)) * 9,
          z: 92 + i * 62,
          size: 0.84 + i * 0.12,
          dir: pulls ? -dir : dir,
          t: t * (pulls ? 1 : 1.5) + i * 5,
          falling: false,
        });
      });
    if (part === 'fatal' && n > RISE) return [];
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
