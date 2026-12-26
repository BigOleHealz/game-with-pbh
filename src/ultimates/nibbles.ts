// CHEW TOY. The smallest one in the room picks the biggest one up by the ankle, beats the floor with them, and
// catches them on the way down. In the mouth. What went up has to come down, so there are seconds.
import { Vector3 } from 'three';
import type { MoveId, Spot, Ultra } from '../moves.ts';
import { CROUCH, wrestle, type Atk, type Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { severed, type Piece } from '../gore.ts';
import { times } from '../finishers/kit.ts';
import { build, STANCE, type Cue, type Show, snaps } from './show.ts';

/** Where they stand, and the frames on which the victim meets the floor: behind, in front, and again. */
const POST = -150,
  ANKLE = 9,
  SLAMS = [40, 53, 64, 74],
  TOSS = 80,
  CATCH = 108,
  CHEWS = [CATCH, 117, 126],
  SPIT = 138;
/** Of the killing. */
const GULPS = [16, 30],
  SNAP = 48,
  BURP = 104,
  /** The legs went a long way up. */
  FALLS = 128,
  LAND = 146,
  KICK = 180,
  LUNGE = 196,
  SLURPS = [200, 209, 218, 226],
  DOWN = 234,
  AGAIN = 256;

/** Over their head by one foot, and down on the other side. */
function swing(from: number, to: number, back: boolean): Spot[] {
  const n = Math.ceil((to - from) / 2);
  return Array.from({ length: n }, (_, i) => {
    const k = ((i + 1) / n) ** 1.7,
      a = Math.PI * (back ? k : 1 - k);
    return {
      at: from + Math.round(((i + 1) / n) * (to - from)),
      x: POST + Math.cos(a) * 172,
      y: -Math.sin(a) * 235,
      rot: -90 + (a * 180) / Math.PI,
    };
  });
}

export const ultra: Ultra = {
  name: 'CHEW TOY',
  room: [420, 80],
  own: [
    { at: 0, x: -84 },
    { at: 6, x: -62 },
    { at: 14, x: -62 },
    { at: 24, x: POST },
    { at: 300, x: POST },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: ANKLE, x: 0 },
    { at: 18, x: 24, rot: -90, slam: true },
    { at: 26, x: POST + 172, rot: -90 },
    ...swing(28, SLAMS[0], true),
    ...swing(SLAMS[0] + 1, SLAMS[1], false),
    ...swing(SLAMS[1] + 1, SLAMS[2], true),
    ...swing(SLAMS[2] + 1, SLAMS[3], false),
    { at: TOSS, x: POST + 150, y: -40, rot: -60 },
    { at: 94, x: POST + 60, y: -600, rot: 60 },
    { at: CATCH, x: POST + 16, y: -128, rot: 180, slam: true },
    { at: 112, x: POST + 16, y: -122, rot: 176 },
    { at: 121, x: POST + 16, y: -114, rot: 184 },
    { at: 130, x: POST + 16, y: -108, rot: 178 },
    { at: 300, x: POST + 16, y: -108, rot: 180 },
  ],
  hits: [
    { at: ANKLE, dmg: 3, y: -30, gore: 4, kind: 'slash', power: 'heavy', stop: 8 },
    ...SLAMS.map((at, i) => ({ at, dmg: 4, y: -30, gore: 3 + (i >> 1), kind: 'blunt' as const, stop: 5 })),
    ...CHEWS.map((at, i) => ({ at, dmg: 3, y: -140, gore: 5, kind: 'slash' as const, stop: i ? 4 : 10 })),
  ],
  end: { at: SPIT, dmg: 12, y: -170, gore: 7, kind: 'blunt', vx: 14, vy: -13 },
  fatal: {
    own: [
      { at: 0, x: POST },
      { at: LAND, x: POST },
      // straight up
      { at: LAND + 7, x: POST - 26, y: -96 },
      { at: LAND + 15, x: POST - 44, slam: true },
      { at: LAND + 22, x: POST - 44 },
      { at: KICK - 4, x: POST - 8 },
      { at: KICK, x: POST - 8 },
      { at: KICK + 5, x: POST - 34, y: -30 },
      { at: KICK + 9, x: POST - 34 },
      { at: LUNGE - 4, x: POST - 34 },
      { at: LUNGE, x: POST + 14 },
      { at: 300, x: POST + 14 },
    ],
    foe: [
      { at: 0, x: POST + 16, y: -108, rot: 180 },
      { at: GULPS[0], x: POST + 16, y: -108, rot: 180 },
      { at: GULPS[0] + 5, x: POST + 14, y: -72, rot: 180 },
      { at: GULPS[1], x: POST + 14, y: -72, rot: 180 },
      { at: GULPS[1] + 5, x: POST + 12, y: -36, rot: 180 },
      { at: 60, x: POST + 12, y: -36, rot: 180 },
    ],
    hits: GULPS.map((at) => ({ at, dmg: 1, y: -150, gore: 4, kind: 'slash' as const, stop: 3 })),
    kill: { at: SNAP, style: 'thirds', stop: 18 },
    end: 284,
  },
};

const { hoist } = wrestle(STANCE),
  bite: Pose = [70, -50, 40, 20, 34, 14, -44, -70, 40, -60, 0, 0],
  drag: Pose = [20, -20, 70, 60, 64, 54, 30, -40, -30, -60, 0, 0],
  over: Pose = [-30, -20, 206, 226, 200, 220, -20, -40, 36, -10, 0, 0],
  down: Pose = [44, -10, 66, 54, 60, 48, ...CROUCH, 0, 0],
  fling: Pose = [-26, -40, 172, 186, 166, 180, -30, -44, 40, -4, 0, 0],
  gape: Pose = [-34, -70, 120, 150, 114, 146, -26, -34, 30, -6, 0, 0],
  chew = (i: number): Pose => [i % 2 ? -26 : -34, i % 2 ? -44 : -62, 150, 172, 146, 168, ...STANCE, 0, 0],
  spit: Pose = [44, -30, -40, -10, -50, -20, -44, -58, 60, -4, 0, 0],
  full: Pose = [-12, -6, 20, 70, 16, 66, -20, -22, 24, -4, 0, 0],
  pat: Pose = [-10, -14, 34, 100, 30, 96, -20, -22, 24, -4, 0, 0];

/** The half with the feet, once it has been bitten off. */
let legs: Piece | undefined;
/** Where they come down, this far in front. */
const lunch = (q: Cue) => q.own.j.hip.x + q.dir * 112;
/** Bring every part of the legs this much nearer to somewhere, in world units with y down. The feet come last. */
function pull(to: { x: number; y: number }, k: number, late = 0) {
  if (!legs) return;
  legs.rest = false;
  if (!legs.part) {
    legs.vx = (to.x - legs.x) * k;
    legs.vy = (to.y - legs.y) * k;
    return;
  }
  const { limp } = legs.part;
  limp.wake();
  for (const s of limp.solids) {
    const slow = /foot/.test(s.limb) ? 1 - late : /shin/.test(s.limb) ? 1 - late * 0.5 : 1;
    s.v.set((to.x - s.at.x) * k * slow, (-to.y - s.at.y) * k * slow, (24 - s.at.z) * k * slow);
  }
}
/** Put a part somewhere, still. */
function put(p: Piece, x: number, y: number, z = 0) {
  p.rest = false;
  p.wait = 0;
  p.gone = true;
  if (!p.part) {
    Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0 });
    return;
  }
  const { limp } = p.part;
  limp.wake();
  const mid = limp.middle(new Vector3());
  for (const s of limp.solids) {
    s.at.add(new Vector3(x, -y, z).sub(mid));
    s.v.set(0, 0, 0);
    s.w.set(0, 0, 0);
  }
}
const maw = ({ j: { head }, face }: Cue['own']) => ({ x: head.x + face * 34, y: head.y + 20 });

const teeth = (q: Cue, k: number, layers: Layer[]) => {
  const at = { x: q.own.j.head.x, y: q.own.j.head.y - 20 };
  q.blow('flesh', k, layers, at);
  for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 26, 1, 1.4);
  q.fx.gore.spill(at.x, at.y, Math.random() < 0.5 ? 1 : -1, 3, 1.1, ['meat', 'strip', 'tooth', 'kidney']);
  q.wave(at, 0.6);
};

export const show = (_: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [1.25, 0.5, 0.85],
  wash: 0.65,
  kal: 0,
  world: { id: 'jaws', fatal: true },
  omen: { pose: P.win, zoom: 2.3, h: 150, orbit: 0.3 },
  scene: {
    poses: [
      [6, [30, -30, -50, -10, -40, 0, -40, -84, 44, -60, 0, 0], 0.5],
      [16, bite, 0.8],
      [28, drag, 0.4],
      ...SLAMS.flatMap((at, i): [number, Pose, number][] => [
        [at - 5, hoist, 0.45],
        [at + 1, i % 2 ? down : over, 0.7],
      ]),
      [TOSS - 1, down, 0.5],
      [TOSS + 9, fling, 0.75],
      [CATCH - 1, gape, 0.3],
      ...CHEWS.map((at, i): [number, Pose, number] => [at + 8, chew(i), 0.7]),
      [SPIT - 3, gape, 0.4],
      [220, spit, 0.8],
    ],
    foe: [
      [10, [10, 40, 20, 40, -10, 20, -6, -14, 12, -8, 0, 0], 0.3],
      [28, [-10, -30, 120, 150, 60, 100, 40, -20, 10, -40, 0, 0], 0.4],
      [TOSS, [-20, -40, 168, 176, 150, 170, 6, -4, 60, -30, 0, 0], 0.35],
      [CATCH, [10, 10, 100, 60, -90, -60, 60, -30, -30, -70, 0, 0], 0.3],
      ...CHEWS.map((at, i): [number, Pose, number] => [
        at + 9,
        [
          i % 2 ? 14 : -14,
          0,
          i % 2 ? 60 : 110,
          90,
          i % 2 ? -100 : -50,
          -70,
          i % 2 ? 70 : 20,
          -20,
          i % 2 ? -30 : 40,
          -60,
          0,
          0,
        ],
        0.5,
      ]),
    ],
    grips: [[24, TOSS + 2, 'foot', 'both']],
    faces: [
      [4, 'cool'],
      [CATCH - 14, 'rage'],
      [CATCH, 'yawn'],
      [CATCH + 4, 'strain'],
      [115, 'rage'],
      [120, 'strain'],
      [124, 'rage'],
      [SPIT - 4, 'strain'],
      [SPIT + 12, 'rage'],
      [300, 'cool'],
    ],
    foeFaces: [
      [18, null],
      [30, 'terror'],
      [TOSS, null],
      [CATCH, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 2.3, orbit: 0.25, on: 0.3, h: 70, rise: -30, ease: 0.2, to: { zoom: 2.6 } },
      { at: 17, zoom: 1.3, orbit: -0.25, on: 0.3, h: 180, cut: true, ease: 0.2 },
      {
        at: SLAMS[0] - 3,
        zoom: 1.05,
        orbit: 0.15,
        on: 0,
        h: 230,
        rise: -120,
        cut: true,
        ease: 0.2,
        to: { orbit: -0.15 },
      },
      { at: TOSS - 1, zoom: 0.92, orbit: 0.2, on: 0, h: 330, rise: -250, cut: true, ease: 0.3 },
      {
        at: CATCH - 14,
        zoom: 3.1,
        orbit: 0.3,
        on: 0,
        look: 'head',
        h: 30,
        rise: 120,
        cut: true,
        ease: 0.5,
        to: { zoom: 2.4 },
      },
      {
        at: CATCH + 4,
        zoom: 1.6,
        orbit: -0.2,
        on: 0,
        h: 230,
        cut: true,
        ease: 0.3,
        to: { zoom: 1.8, orbit: 0.1 },
      },
      { at: SPIT - 4, zoom: 1.35, orbit: 0.2, on: 0.4, h: 190, ease: 0.2 },
    ],
    cues: [
      snaps(ANKLE, 'leg', { hold: 8 }),
      [
        ANKLE,
        (q) => {
          q.blow(
            'bone',
            0.6,
            [
              ['chew', 1],
              ['snap', 1, 0.01],
              ['rip', 0.7, 0.03],
            ],
            { x: q.foe.j.f1.x, y: -24 },
          );
          q.cry('foe', 'scream');
          q.fx.blood(q.foe.j.f1.x, -30, -q.dir, 34, 1, 1);
        },
      ],
      [
        19,
        (q) =>
          q.snd.play([
            ['fall', 0.8],
            ['wet', 0.5, 0.02],
          ]),
      ],
      ...SLAMS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          const { x } = q.gut;
          q.blow(
            'stone',
            0.6 + i * 0.08,
            [
              ['fall', 1],
              [(['crack', 'crunch', 'spine', 'shatter'] as const)[i], 1, 0.005],
              [(['wet', 'squish', 'splat', 'gush'] as const)[i], 0.8, 0.03],
            ],
            { x, y: -24 },
          );
          if (i !== 2) q.cry('foe', (['yell', 'grunt', null, 'gurgle'] as const)[i]);
          if (i < 3) q.cry('own', 'effort');
          q.fx.splash(x, 24, 1.5);
          q.fx.gore.jolt(x, 260, 12);
          q.fx.gore.spill(x, -30, i % 2 ? 1 : -1, 2 + i, 1.1, ['tooth', 'meat', 'eye', 'strip']);
          if (i > 1) q.fx.gutSpill(x, -30, i % 2 ? 1 : -1, 1);
        },
      ]),
      [
        TOSS,
        (q) => (
          q.snd.play([
            ['heave', 1],
            ['whoosh', 1, 0.05],
          ]),
          q.cry('own', 'effort')
        ),
      ],
      [TOSS + 8, (q) => (q.cry('foe', 'scream'), q.snd.whistle())],
      ...CHEWS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          teeth(
            q,
            0.65 + i * 0.1,
            (
              [
                [
                  ['chew', 1],
                  ['skull', 0.9],
                  ['sub', 0.8],
                ],
                [
                  ['chew', 0.9],
                  ['grind', 0.9, 0.01],
                  ['squish', 1, 0.02],
                ],
                [
                  ['crunch', 1],
                  ['teeth', 0.8, 0.02],
                  ['slurp', 0.9, 0.04],
                ],
              ] as Layer[][]
            )[i],
          );
          if (i !== 1) q.cry('foe', i ? 'muffled' : 'shriek');
        },
      ]),
      build(118, SPIT),
      [
        SPIT,
        (q) => {
          teeth(q, 0.95, [
            ['splat', 1],
            ['gush', 1, 0.01],
            ['pop', 0.9],
            ['sub', 1],
          ]);
          q.fx.gutSpill(q.gut.x, q.gut.y, q.dir, 2);
        },
      ],
    ],
  },
  fatal: {
    poses: [
      [GULPS[0], gape, 0.3],
      [GULPS[0] + 7, chew(0), 0.7],
      [GULPS[1], gape, 0.3],
      [GULPS[1] + 7, chew(0), 0.7],
      [SNAP - 2, gape, 0.3],
      [SNAP + 12, [8, 14, 150, 172, 146, 168, ...STANCE, 0, 0], 0.9],
      [BURP - 14, full, 0.12],
      [BURP - 4, pat, 0.2],
      [BURP + 12, [16, -50, 20, 70, 16, 66, -20, -22, 24, -4, 0, 0], 0.7],
      [FALLS + 6, pat, 0.12],
      // what is that noise
      [LAND, [-24, -58, 24, 70, 20, 66, -20, -22, 24, -4, 0, 0], 0.2],
      [LAND + 14, [-14, -20, 150, 196, 140, 190, 50, -40, -40, -90, 0, 0], 0.8],
      [LAND + 24, [16, 20, 60, 130, 54, 126, ...CROUCH, 0, 0], 0.5],
      [KICK, [44, -34, 20, 60, 14, 54, -30, -50, 40, -20, 0, 0], 0.2],
      [KICK + 10, [-24, -10, 110, 170, 100, 164, 30, -30, -20, -60, 0, 0], 0.8],
      [LUNGE - 5, [-20, -30, -40, 10, -50, 0, -20, -60, 30, -40, 0, 0], 0.3],
      [LUNGE + 3, bite, 0.85],
      ...SLURPS.map((at, i): [number, Pose, number] => [at + 6, chew(i), 0.55]),
      [DOWN + 8, [-30, -70, 30, 80, 26, 76, -20, -22, 24, -4, 0, 0], 0.4],
      [AGAIN - 3, pat, 0.2],
      [AGAIN + 12, [18, -46, 20, 70, 16, 66, -20, -22, 24, -4, 0, 0], 0.7],
      [400, P.win, 0.12],
    ],
    foe: [
      [GULPS[0], [6, 0, 100, 80, -80, -60, 70, -20, -30, -60, 0, 0], 0.3],
      [GULPS[1], [-6, 0, 60, 110, -110, -80, 10, -50, 50, 0, 0, 0], 0.4],
      [60, [6, 0, 40, 60, -40, -30, 60, -10, -40, -60, 0, 0], 0.4],
    ],
    faces: [
      [GULPS[0], 'yawn'],
      [GULPS[0] + 6, 'strain'],
      [GULPS[1], 'yawn'],
      [GULPS[1] + 6, 'strain'],
      [SNAP - 1, 'yawn'],
      [SNAP + 30, 'strain'],
      [BURP - 1, 'cool'],
      [BURP + 14, 'yawn'],
      [FALLS, 'cool'],
      [LAND, 'hurt'],
      [LAND + 26, 'terror'],
      [KICK, 'cool'],
      [KICK + 10, 'terror'],
      [LUNGE - 6, 'rage'],
      [LUNGE + 2, 'yawn'],
      ...SLURPS.flatMap((at): [number, 'strain' | 'yawn'][] => [
        [at + 4, 'strain'],
        [at + 7, 'yawn'],
      ]),
      [AGAIN - 1, 'cool'],
      [AGAIN + 12, 'yawn'],
      [440, 'cool'],
    ],
    foeFaces: [[SNAP, 'terror']],
    shots: [
      { at: 0, zoom: 1.5, orbit: 0.3, on: 0, h: 240, ease: 0.2, to: { zoom: 1.7 } },
      {
        at: GULPS[1] - 5,
        zoom: 3,
        orbit: 0.35,
        on: 0,
        look: 'head',
        h: 20,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.5 },
      },
      {
        at: SNAP - 4,
        zoom: 1.25,
        orbit: 0,
        on: 0,
        h: 220,
        rise: -120,
        cut: true,
        ease: 0.3,
        to: { zoom: 1.4 },
      },
      { at: 78, zoom: 1.6, orbit: -0.35, on: 0, h: 130, cut: true, to: { orbit: -0.05, zoom: 1.9 } },
      {
        at: BURP - 8,
        zoom: 3.3,
        orbit: 0.3,
        on: 0,
        look: 'head',
        h: 0,
        cut: true,
        ease: 0.5,
        to: { zoom: 3 },
      },
      // up, and what is up there
      {
        at: FALLS,
        zoom: 1.5,
        orbit: 0.25,
        on: 0,
        h: 200,
        rise: -170,
        ahead: 50,
        cut: true,
        ease: 0.4,
        to: { h: 170 },
      },
      {
        at: LAND + 20,
        zoom: 2.5,
        orbit: 0.35,
        on: 0,
        h: 84,
        rise: -40,
        ahead: 56,
        cut: true,
        ease: 0.3,
        to: { zoom: 2.8 },
      },
      {
        at: LUNGE - 3,
        zoom: 2.3,
        orbit: -0.35,
        on: 0,
        look: 'head',
        h: -14,
        ahead: 30,
        cut: true,
        ease: 0.5,
        to: { zoom: 2.9, orbit: -0.1 },
      },
      {
        at: DOWN + 4,
        zoom: 1.9,
        orbit: 0.3,
        on: 0,
        h: 130,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.3, orbit: 0.1 },
      },
    ],
    cues: [
      ...GULPS.map((at, i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          teeth(q, 0.4 + i * 0.12, [
            ['gulp', 1],
            [i ? 'crunch' : 'chew', 0.9],
            ['squish', 0.7, 0.05],
          ]);
          q.cry('foe', 'muffled');
        },
      ]),
      build(20, SNAP),
      [
        SNAP,
        (q) => {
          q.cry('foe', null);
          teeth(q, 1, [
            ['crunch', 1],
            ['spine', 1],
            ['cleave', 0.8],
            ['sub', 1],
            ['gush', 1, 0.05],
            ['splat', 0.9, 0.1],
          ]);
          const at = q.own.j.head;
          for (const s of [1, -1]) q.fx.gutSpill(at.x, at.y - 60, s, 2);
          q.fx.fountain(at.x, at.y - 40, 60);
          q.fx.splatLens(6, 1.1);
        },
      ],
      [
        SNAP + 6,
        (q) => {
          const all = q.fx.gore.pieces.filter(severed);
          legs =
            all.find((p) => p.part?.limp.solids.some((s) => /foot/.test(s.limb))) ??
            all.sort((a, b) => a.y - b.y)[0];
        },
      ],
      [80, (q) => q.snd.play([['gulp', 1]])],
      [
        BURP,
        (q) => {
          q.cry('own', 'burp');
          const at = q.own.j.head;
          q.fx.gore.spill(at.x + q.dir * 20, at.y, q.dir, 5, 1.2, ['tooth', 'eye', 'bone', 'tooth', 'strip']);
          q.fx.mist(at.x + q.dir * 40, at.y, 6, 1);
        },
      ],
      // seconds
      [
        FALLS,
        (q) => {
          q.snd.whistle();
          if (legs) put(legs, lunch(q), -860);
          // nothing else that is lying about gets in the way of the view
          const { x } = q.own.j.hip;
          for (const p of q.fx.gore.pieces.filter(severed))
            if (p !== legs && Math.abs(p.x - x) < 330 && p.z > -40) put(p, x - q.dir * 150, p.y, -70);
        },
      ],
      ...times(
        Array.from({ length: LAND - FALLS }, (_, i) => FALLS + i),
        (q, i) => pull({ x: lunch(q), y: -30 }, 1 / Math.max(1.5, LAND - FALLS - i)),
      ),
      [
        LAND,
        (q) => {
          const x = lunch(q);
          q.blow(
            'stone',
            0.6,
            [
              ['fall', 1],
              ['crack', 0.8],
              ['splat', 1, 0.02],
            ],
            { x, y: -16 },
          );
          q.cry('own', 'yell');
          q.fx.splash(x, 26, 1.6);
          q.fx.gore.jolt(x, 260, 12);
          for (const s of [1, -1]) q.fx.blood(x, -30, s, 24, 0.9, 1.4);
        },
      ],
      ...times([LAND + 26, LAND + 31], (q) => q.snd.play([['click', 0.4]])),
      // it isn't quite dead
      [
        KICK,
        (q) => {
          for (const s of legs?.part?.limp.solids ?? [])
            if (/foot|shin/.test(s.limb)) s.v.set(q.dir * -3, s.limb.endsWith('L') ? 11 : 5, 0);
          legs?.part?.limp.wake();
          q.blow(
            'flesh',
            0.25,
            [
              ['smack', 0.7],
              ['squish', 0.6, 0.02],
            ],
            { x: lunch(q), y: -30 },
          );
          q.cry('own', 'grunt');
        },
      ],
      [
        LUNGE,
        (q) => {
          q.cry('own', 'effort');
          q.blow(
            'flesh',
            0.6,
            [
              ['chew', 1],
              ['snap', 0.9, 0.01],
              ['squish', 1, 0.02],
            ],
            maw(q.own),
          );
          q.fx.blood(maw(q.own).x, maw(q.own).y, q.dir, 26, 1, 1.3);
        },
      ],
      ...times(
        Array.from({ length: DOWN - LUNGE }, (_, i) => LUNGE + i),
        (q, i) => {
          // at the end it is all in there
          const k = i / (DOWN - LUNGE),
            to = maw(q.own);
          to.x -= q.dir * Math.max(0, k - 0.6) * 90;
          pull(to, 0.12 + k * 0.4, Math.max(0, 0.9 - k * 1.1));
        },
      ),
      ...times(SLURPS, (q, i) => {
        const at = maw(q.own);
        q.blow(
          'flesh',
          0.3 + i * 0.06,
          [
            [i % 2 ? 'crunch' : 'slurp', 1],
            [i % 2 ? 'gulp' : 'chew', 0.9, 0.03],
          ],
          at,
        );
        q.own.warp.wide = 1.04 + i * 0.05;
        for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 14, 0.8, 1.2);
        q.fx.gore.spill(at.x, at.y, i % 2 ? 1 : -1, 2, 0.8, ['strip', 'meat', 'bone']);
      }),
      [
        DOWN,
        (q) => {
          const at = maw(q.own),
            { pieces } = q.fx.gore,
            i = legs ? pieces.indexOf(legs) : -1;
          if (i >= 0) pieces.splice(i, 1);
          legs = undefined;
          q.own.warp.wide = 1.24;
          q.blow(
            'flesh',
            0.5,
            [
              ['gulp', 1],
              ['pop', 0.8],
              ['gush', 0.6, 0.03],
            ],
            at,
          );
          for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 26, 0.9, 1.4);
        },
      ],
      [
        AGAIN,
        (q) => {
          const at = maw(q.own);
          q.cry('own', 'burp');
          q.fx.gore.spill(at.x, at.y, q.dir, 6, 1.3, ['bone', 'tooth', 'bone', 'strip', 'kidney', 'tooth']);
          q.fx.mist(at.x + q.dir * 20, at.y, 6, 1);
          q.fx.splatLens(4, 0.9);
        },
      ],
    ],
  },
});
