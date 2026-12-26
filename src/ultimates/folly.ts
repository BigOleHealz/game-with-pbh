// PICK A CARD. They are never where you look, and the whole deck comes back at the end. If it kills them, their card is
// still in there somewhere, and no trick is over until it has been found.
import type { Layer } from '../audio.ts';
import { guts, organ, times } from '../finishers/kit.ts';
import type { MoveId, Ultra } from '../moves.ts';
import type { Atk, Pose } from '../poses.ts';
import type { Placed } from '../world/props.ts';
import { between, build, palm, STANCE, type Cue, type Show, snaps } from './show.ts';

/** Gone, and somewhere else, and what arrives from there. */
const TRICKS: [out: number, hit: number][] = [
    [20, 30],
    [42, 54],
    [66, 78],
  ],
  /** The deck goes up, hangs there, and comes down. */
  DEAL = 96,
  LAST = 132,
  /** Of the killing: the card is shown, flicked, and only then does anything happen. */
  SHOWN = 14,
  FLICK = 44,
  FALL = 82,
  /** Not this one. Not this one either. */
  DIGS = [130, 149],
  FOUND = 168,
  THIS = 184,
  SQUIRT = 214;

export const ultra: Ultra = {
  name: 'PICK A CARD',
  room: [260, 260],
  own: [
    { at: 0, x: -105 },
    { at: 14, x: -105 },
    { at: TRICKS[0][0], x: 150, blink: true },
    { at: TRICKS[1][0], x: -190, y: -230, blink: true },
    { at: TRICKS[1][1] + 6, x: -170, y: -190 },
    { at: TRICKS[2][0], x: 125, blink: true },
    { at: TRICKS[2][1] + 6, x: 118 },
    { at: DEAL - 6, x: -215, blink: true },
    { at: 220, x: -215 },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: 4, x: 0 },
    { at: 30, x: 10, y: 0, rot: -4 },
    { at: 38, x: -18, y: -20, rot: 14 },
    { at: 54, x: 0, y: -10, rot: 0 },
    { at: 62, x: 26, y: -46, rot: -20 },
    { at: 78, x: 0, y: -30, rot: 0 },
    { at: DEAL, x: 0, y: -120, rot: -8 },
    { at: LAST, x: 0, y: -160, rot: -14 },
  ],
  hits: [
    { at: 4, dmg: 3, y: -270, gore: 2, kind: 'slash', stop: 6 },
    { at: TRICKS[0][1], dmg: 4, y: -240, gore: 4, kind: 'slash', stop: 5 },
    { at: TRICKS[1][1], dmg: 4, y: -270, gore: 4, kind: 'slash', stop: 6 },
    { at: TRICKS[2][1], dmg: 6, y: -180, gore: 6, kind: 'slash', power: 'special', stop: 10 },
  ],
  end: { at: LAST, dmg: 20, y: -300, gore: 8, kind: 'slash', vx: 7, vy: -13 },
  fatal: {
    own: [
      { at: 0, x: -215 },
      { at: 8, x: -215 },
      { at: 12, x: -118, blink: true },
    ],
    foe: [
      { at: 0, x: 0, y: -160, rot: -14 },
      { at: 10, x: 0, rot: 0, slam: true },
    ],
    hits: [],
    kill: { at: FALL, style: 'petals', stop: 18 },
    end: 244,
  },
};

const flourish: Pose = [-8, -18, 126, 150, 104, 176, -16, -14, 18, 0, 0, 0],
  toss: Pose = [28, -14, 94, 86, -60, -20, ...STANCE, 0, 0],
  cock: Pose = [-10, 4, 60, 196, -40, 20, -28, -44, 34, -14, 0, 0],
  dive: Pose = [52, -20, 74, 66, -80, -40, 40, -60, 80, -40, 0, 0],
  gut: Pose = [38, -14, 78, 90, -30, 60, -46, -58, 64, -4, 0, 0],
  up: Pose = [-18, -40, 164, 172, 152, 164, -16, -16, 20, 0, 0, 0],
  down: Pose = [34, -4, 52, 30, 46, 24, -42, -58, 60, -4, 0, 0],
  show_: Pose = [4, 4, 92, 118, -34, 60, -16, -16, 20, 0, 0, 0],
  shrug: Pose = [-6, 16, 40, 118, 36, 114, -14, -14, 18, 0, 0, 0],
  tap: Pose = [16, 6, 88, 90, -20, 40, -26, -40, 34, -6, 0, 0],
  dig: Pose = [66, 10, 34, 30, 44, 40, -40, -70, 64, -10, 0, 0],
  look: Pose = [12, 14, 70, 140, 20, 60, -30, -46, 40, -10, 0, 0],
  over: Pose = [-8, 10, 150, 236, 20, 60, -30, -46, 40, -10, 0, 0],
  yours: Pose = [-4, 6, 74, 148, -44, 60, -16, -16, 20, 0, 0, 0],
  stuck: Pose = [-14, -26, -40, -70, 60, 110, 8, -20, -12, -40, 0, 0],
  strung: Pose = [-10, -34, -110, -130, 110, 130, 14, -14, -14, -36, 0, 0];

/** Cards that have already found somewhere to stay. */
const STUCK: [k: number, dy: number, z: number, turn: number, from: number][] = [
  [0.9, 4, 26, 0.5, TRICKS[0][1]],
  [0.72, -8, 30, -0.7, TRICKS[0][1]],
  [1.05, 0, 20, 1.2, TRICKS[1][1]],
  [0.5, 6, 34, 0.2, TRICKS[1][1]],
  [0.3, 0, 32, -0.4, TRICKS[2][1]],
];
const spread = (i: number) => i * 2.39996;

export const show = (A: Record<MoveId, Atk>, P: Record<string, Pose>): Show => ({
  dye: [0.35, 1.05, 0.72],
  wash: 0.66,
  kal: 0,
  world: { id: 'cards', fatal: true },
  omen: { pose: flourish, zoom: 1.8, h: 240, orbit: 0.32 },
  scene: {
    poses: [
      [10, A.lp.hit, 0.8],
      [TRICKS[0][0], flourish, 0.4],
      [TRICKS[0][1] - 4, cock, 0.7],
      [TRICKS[1][0], toss, 0.85],
      [TRICKS[1][1] - 5, cock, 0.7],
      [TRICKS[2][0], dive, 0.8],
      [TRICKS[2][1] - 3, A.hp.wind, 0.7],
      [DEAL - 6, gut, 0.85],
      [LAST - 5, up, 0.25],
      [LAST + 40, down, 0.85],
      [230, P.idle, 0.15],
    ],
    foe: [
      [DEAL - 6, stuck, 0.3],
      [220, strung, 0.25],
    ],
    faces: [
      [TRICKS[2][0], 'smug'],
      [DEAL, 'rage'],
      [LAST - 4, 'smug'],
      [230, 'rage'],
    ],
    foeFaces: [
      [4, 'terror'],
      [TRICKS[0][0] + 6, 'cool'],
      [DEAL, null],
      [LAST, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.25, orbit: -0.25, on: 0.6, h: 240, ease: 0.2 },
      { at: 16, zoom: 1.5, orbit: 0.3, on: 0.7, h: 230, cut: true, to: { orbit: 0.45, zoom: 1.7 } },
      { at: 41, zoom: 1.3, orbit: -0.4, on: 0.6, h: 270, rise: -120, cut: true, to: { zoom: 1.5 } },
      { at: 65, zoom: 1.9, orbit: 0.4, on: 0.7, h: 210, cut: true, ease: 0.3, to: { zoom: 2.3, orbit: 0.2 } },
      // the whole deck, and a face that has understood
      { at: DEAL - 5, zoom: 1.05, orbit: 0.15, on: 0.6, h: 280, rise: -190, cut: true, to: { zoom: 1.15 } },
      {
        at: DEAL + 14,
        zoom: 3.7,
        orbit: -0.35,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 4.3 },
      },
      { at: LAST - 6, zoom: 1.35, orbit: 0.2, on: 0.8, h: 280, cut: true, ease: 0.3 },
    ],
    cues: [
      [
        4,
        (q) => {
          q.blow(
            'blade',
            0.45,
            [
              ['stab', 1],
              ['squish', 0.8, 0.02],
              ['pop', 0.5, 0.05],
            ],
            q.foe.j.head,
          );
          q.cry('foe', 'yell');
        },
      ],
      ...TRICKS.map(([out], i): [number, (q: Cue) => void] => [
        out,
        (q) => {
          q.snd.play([
            ['whoosh', 0.7],
            ['click', 0.6],
          ]);
          q.fx.mist(q.own.j.hip.x, q.own.j.hip.y - 40, 8, 1);
          if (i) q.cry('own', 'laugh');
        },
      ]),
      ...TRICKS.map(([, at], i): [number, (q: Cue) => void] => [
        at,
        (q) => {
          const mixes: Layer[][] = [
            [
              ['slice', 1],
              ['stab', 0.8, 0.02],
              ['wet', 0.6, 0.04],
            ],
            [
              ['lash', 0.9],
              ['cleave', 0.9, 0.01],
              ['teeth', 0.6, 0.05],
            ],
            [
              ['stab', 1],
              ['rip', 1, 0.02],
              ['gush', 0.8, 0.05],
            ],
          ];
          q.blow(i === 2 ? 'flesh' : 'blade', 0.5 + i * 0.1, mixes[i]);
          q.cry('foe', (['scream', 'choke', 'shriek'] as const)[i]);
          q.fx.gore.spill(q.gut.x, q.gut.y, i % 2 ? 1 : -1, 2 + i * 2, 1.1, [
            'strip',
            'meat',
            'kidney',
            'eye',
          ]);
          if (i === 2) q.hang();
        },
      ]),
      snaps(TRICKS[2][1], 'ribs', { hold: 10 }),
      [
        DEAL,
        (q) => (
          q.snd.play([
            ['cloth', 0.8],
            ['shred', 0.5],
          ]),
          q.cry('foe', 'whimper')
        ),
      ],
      build(DEAL + 2, LAST),
      [
        LAST,
        (q) => {
          q.cry('foe', null);
          q.blow('blade', 1, [
            ['slice', 1],
            ['cleave', 1, 0.02],
            ['shred', 1, 0.05],
            ['sub', 1],
            ['splat', 1, 0.08],
          ]);
          for (const s of [1, -1]) {
            q.fx.gutSpill(q.gut.x, q.gut.y, s, 1);
            q.fx.blood(q.gut.x, q.gut.y - 60, s, 40, 1.3, 2.2);
          }
          q.fx.gore.spill(q.gut.x, q.gut.y, 1, 6, 1.4, ['strip', 'liver', 'meat', 'bone', 'kidney', 'strip']);
          q.wave(q.gut, 1.6);
        },
      ],
    ],
  },
  fatal: {
    poses: [
      [SHOWN, show_, 0.5],
      [FLICK - 6, show_, 0.2],
      [FLICK, cock, 0.6],
      [FLICK + 14, toss, 0.85],
      [66, shrug, 0.2],
      [FALL - 3, [2, 4, 60, 130, -20, 40, -16, -16, 20, 0, 0, 0], 0.25],
      [FALL + 26, tap, 0.6],
      ...DIGS.flatMap((at): [number, Pose, number][] => [
        [at, dig, 0.28],
        [at + 9, look, 0.4],
        [at + 14, over, 0.55],
      ]),
      [FOUND, dig, 0.3],
      [FOUND + 7, [62, 16, 24, 40, 50, 30, -40, -70, 64, -10, 0, 0], 0.5],
      [260, yours, 0.22],
    ],
    foe: [
      [FLICK, [-4, 6, -8, 10, 12, 30, 4, -14, -8, -24, 0, 0], 0.4],
      [FALL, [2, 26, -6, 20, 10, 30, 2, -10, -8, -20, 0, 0], 0.15],
    ],
    faces: [
      [FLICK, 'smug'],
      [FLICK + 12, 'rage'],
      [FALL, 'cool'],
      [FOUND, 'cool'],
      [SQUIRT, 'smug'],
      [260, 'rage'],
    ],
    foeFaces: [
      [FLICK - 14, 'hurt'],
      [FLICK + 2, 'terror'],
      // it seems to have missed
      [FALL - 14, 'cool'],
      [FALL, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.3, orbit: -0.3, on: 0.6, h: 230, cut: true, to: { zoom: 1.6, orbit: -0.45 } },
      { at: 22, zoom: 3.7, orbit: -0.4, on: 1, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4.4 } },
      { at: FLICK - 6, zoom: 1.6, orbit: 0.4, on: 0.4, h: 230, rise: -120, cut: true, to: { orbit: 0.2 } },
      { at: 56, zoom: 3.6, orbit: 0.4, on: 0, look: 'head', h: -8, cut: true, ease: 0.5, to: { zoom: 4 } },
      { at: FALL - 10, zoom: 1.45, orbit: 0.12, on: 0.8, h: 210, cut: true, ease: 0.3, to: { zoom: 1.25 } },
      // up to the elbows
      {
        at: DIGS[0] - 6,
        zoom: 1.6,
        orbit: 0.45,
        on: 0.35,
        h: 165,
        rise: -90,
        cut: true,
        to: { orbit: 0.25, zoom: 1.75 },
      },
      {
        at: DIGS[1] - 2,
        zoom: 1.6,
        orbit: -0.4,
        on: 0.3,
        h: 150,
        rise: 60,
        cut: true,
        to: { orbit: -0.2, zoom: 1.8 },
      },
      {
        at: FOUND + 6,
        zoom: 2,
        orbit: 0.4,
        on: 0.15,
        h: 130,
        cut: true,
        ease: 0.3,
        to: { h: 240, zoom: 2.4, orbit: 0.25 },
      },
      {
        at: THIS + 6,
        zoom: 3.3,
        orbit: 0.4,
        on: 0,
        ahead: 34,
        look: 'head',
        h: -6,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.7, orbit: 0.2 },
      },
    ],
    cues: [
      [10, (q) => (q.snd.play([['fall', 0.8]]), q.cry('foe', 'choke'))],
      [24, (q) => q.cry('foe', 'gasp')],
      [
        FLICK,
        (q) =>
          q.snd.play([
            ['slice', 0.7],
            ['whoosh', 0.7],
          ]),
      ],
      [56, (q) => q.snd.hush(0.4)],
      build(60, FALL),
      [
        FALL,
        (q) => {
          q.cry('foe', null);
          q.blow('blade', 1, [
            ['click', 0.8],
            ['slice', 1, 0.02],
            ['squish', 1, 0.05],
            ['gush', 1, 0.08],
            ['sub', 1],
          ]);
          q.fx.gore.spill(q.gut.x, q.gut.y, 1, 8, 1.1, [
            'liver',
            'stomach',
            'kidney',
            'heart',
            'strip',
            'strip',
            'brain',
            'spine',
          ]);
        },
      ],
      ...times(DIGS, (q, i) => {
        const at = palm(q.own);
        q.blow(
          'flesh',
          0.25 + i * 0.05,
          [
            [i ? 'slurp' : 'squish', 1],
            [i ? 'pop' : 'gush', 0.6, 0.02],
          ],
          at,
        );
        q.fx.blood(at.x, at.y, -q.dir, 20, 0.7, 1.4);
        q.fx.gore.spill(at.x, at.y, q.dir, 3, 0.7, ['strip', 'meat', 'strip']);
      }),
      // over the shoulder
      ...times(
        DIGS.map((at) => at + 13),
        (q, i) => {
          const at = palm(q.own);
          q.snd.play([
            ['whoosh', 0.6],
            ['wet', 0.7, 0.3],
          ]);
          q.fx.gore.spill(at.x - q.dir * 20, at.y - 10, -q.dir, 1, 1.2, [i ? 'lung' : 'liver']);
          q.cry('own', 'effort');
        },
      ),
      [
        FOUND,
        (q) => {
          const at = palm(q.own);
          q.blow(
            'flesh',
            0.4,
            [
              ['squish', 1],
              ['stretch', 0.8, 0.02],
            ],
            at,
          );
          q.fx.gore.spill(at.x, at.y, q.dir, 4, 0.8, ['meat', 'kidney', 'strip', 'bone']);
        },
      ],
      [
        FOUND + 9,
        (q) => {
          const at = palm(q.own);
          q.blow(
            'flesh',
            0.6,
            [
              ['rip', 0.9],
              ['pop', 0.9, 0.01],
              ['slurp', 0.7, 0.03],
            ],
            at,
          );
          for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 26, 0.9, 1.8);
        },
      ],
      [THIS + 6, (q) => q.snd.play([['fanfare', 0.9]])],
      ...times([THIS + 10, THIS + 20], (q) => q.snd.beat()),
      [THIS + 16, (q) => q.snd.cheer()],
      // it has one left in it
      [
        SQUIRT,
        (q) => {
          const at = palm(q.own);
          q.blow(
            'flesh',
            0.35,
            [
              ['gush', 0.9],
              ['squish', 0.8],
            ],
            at,
          );
          q.fx.blood(at.x, at.y - 30, q.dir, 34, 0.8, 1.6);
          q.fx.splatLens(4, 0.8);
        },
      ],
      [SQUIRT + 6, (q) => q.cry('own', 'laugh')],
    ],
  },
  set({ own, foe, part, n, t }) {
    const all: Placed[] = [],
      gutAt = between(foe.j.hip, foe.j.chest, 0.6);
    if (part === 'move' || part === 'finale') return all;
    if (part === 'scene') {
      for (const [out, hit] of TRICKS.slice(0, 2)) {
        // three at a time, fanned
        if (n < out + 4 || n >= hit) continue;
        const k = Math.max(0, (n - hit + 7) / 7),
          from = palm(own);
        for (const i of [-1, 0, 1]) {
          const p = between(from, { x: gutAt.x, y: gutAt.y - 40 + i * 34 }, k);
          all.push({
            id: 'card',
            x: p.x,
            y: p.y + i * 7,
            z: from.z * (1 - k) + 14 + i * 5,
            rx: 1.1 + t * 0.5 * k,
            rz: i * 0.35 + t * 0.9 * k,
            s: 1,
          });
        }
      }
      for (const [k, dy, z, turn, from] of STUCK) {
        if (n < from || n > LAST) continue;
        const p = between(foe.j.hip, foe.j.chest, k);
        all.push({ id: 'card', x: p.x + dy, y: p.y, z, rx: 0.4, ry: 1.2, rz: turn, s: 0.95 });
      }
      if (n >= DEAL - 4 && n < LAST + 3) {
        // out of both sleeves, round and round, and then all at once
        const open = Math.min(1, (n - DEAL + 4) / 16),
          shut = Math.max(0, (n - LAST + 6) / 6);
        for (let i = 0; i < 40; i++) {
          // one side is left open, to see who it is about
          const a = 2.4 + ((spread(i) + t * 0.05) % (Math.PI * 2)) * 0.72,
            h = ((i * 37) % 40) / 40,
            r = (150 + (i % 5) * 34) * open * (1 - shut * 0.9);
          all.push({
            id: 'card',
            x: gutAt.x + Math.cos(a) * r,
            y: gutAt.y + 130 - h * 330,
            z: Math.sin(a) * r * 0.8,
            ry: -a + Math.PI / 2,
            rx: 0.3 + shut,
            rz: 1.57 * shut + i,
            s: 1.15,
          });
        }
      }
      return all;
    }
    const hand = palm(own);
    if (n > FOUND + 6)
      all.push({ id: 'card', x: hand.x, y: hand.y - 44, z: hand.z + 2, ry: 0.5, rz: 0.12, s: 1.35 });
    else if (n >= 12 && n < FLICK)
      all.push({ id: 'card', x: hand.x, y: hand.y - 30, z: hand.z + 4, ry: 0.5, rz: 0.12, s: 1.35 });
    else if (n >= FLICK && n < FLICK + 12) {
      const k = (n - FLICK) / 4;
      all.push({
        id: 'card',
        x: hand.x + (foe.j.hip.x - hand.x) * k,
        y: hand.y - 6,
        z: 10,
        rx: 1.57,
        rz: t * 0.9,
        s: 1.3,
      });
    }
    return all;
  },
  keeps: true,
  // what comes up with the hand, and in the end what the card went through
  draw(c, { own, part, n, t }) {
    if (part !== 'fatal') return;
    const hand = palm(own),
      dug = DIGS.findIndex((at) => n >= at && n < at + 13);
    if (dug >= 0) organ(c, dug ? 'lung' : 'liver', { x: hand.x, y: hand.y - 10, z: hand.z + 6 }, 1.1, 0.4);
    if (n <= FOUND + 6) return;
    const beat = 1 + 0.14 * Math.max(0, Math.sin(t * 0.3)) ** 4 + (n >= SQUIRT && n < SQUIRT + 8 ? 0.25 : 0);
    organ(c, 'heart', { x: hand.x + own.face * 3, y: hand.y - 38, z: hand.z + 12 }, 0.72 * beat, 0.15);
    for (const s of [1, -1])
      guts(
        c,
        Array.from({ length: 6 }, (_, i) => ({
          x: hand.x + s * (9 + i * 2) + Math.sin(t * 0.12 + i * 0.9 + s) * i * 1.6,
          y: hand.y - 24 + i * (s > 0 ? 15 : 11),
          z: hand.z + 9,
        })),
        8,
      );
  },
});
