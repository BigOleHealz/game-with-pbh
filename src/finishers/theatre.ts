// SECOND OPINION: the loser is next. Two clamps, one injection, one long cut, and then everything comes out, some of
// which was never theirs. `operate` is what happens and when, `cut` is how it looks and sounds, and the instruments
// are in ../theatre.ts.
import type { FighterView } from '../fighterView.ts';
import { severed, type Piece } from '../gore.ts';
import type { Finisher } from '../moves.ts';
import type { C2, Pt } from '../rig.ts';
import { between, build, type Cut, LIMP, palm, type Poses, snaps } from '../ultimates/show.ts';
import type { Organ } from '../world/organs.ts';
import { erupt, give, guts, haul, organ, ramp, thump, times } from './kit.ts';

/** When things happen, which the instruments have to know as well. */
export const OP = {
  hit: 20,
  /** A clamp on each wrist, and up. */
  grab: 50,
  up: 92,
  /** The needle goes in, and is emptied. */
  jab: 124,
  empty: 146,
  /** The blade runs from the throat down. */
  cut: 158,
  cutTo: 186,
  /** Hooks on both sides, and two pulls. */
  hooks: 198,
  crack: 214,
  open: 230,
  /** What is taken out, each into the dish `carry` frames later. */
  take: [246, 266, 286],
  carry: 15,
  /** The saw comes down, and goes all the way. */
  saw: 314,
  kill: 356,
  drop: 424,
  /** All better. */
  plaster: 446,
  end: 500,
} as const;
/** How far in front of the winner it happens, and the room it needs behind. */
const REACH = 265,
  ROOM = 230,
  HIGH = 205;
const P = OP;

export const operate: Finisher = {
  name: 'SECOND OPINION',
  zoom: 1,
  beats: [
    { do: 'close', to: P.hit, gap: 105 },
    { do: 'act', at: 8, st: 'hurl' },
    { do: 'hit', at: P.hit, y: -190, gore: 3, kind: 'blunt' },
    { do: 'fly', from: P.hit + 1, to: P.grab - 8, x: REACH, height: 0, turn: 0, room: ROOM },
    // next to a wall there is no room behind them, so the winner makes some
    { do: 'close', from: P.hit + 14, to: P.up, gap: REACH },
    { do: 'fly', from: P.grab + 5, to: P.up, x: REACH, height: HIGH, turn: 0, room: ROOM },
    { do: 'act', at: P.up + 4, st: 'win' },
    { do: 'fly', from: P.up + 1, to: P.kill - 1, x: REACH, height: HIGH, turn: 0, room: ROOM },
    { do: 'hit', at: P.jab, y: -330, gore: 3, kind: 'slash' },
    { do: 'strain', from: P.cut, to: P.cutTo, every: 7, y: -350 },
    { do: 'hit', at: P.crack, y: -350, gore: 6, kind: 'slash' },
    { do: 'hit', at: P.open, y: -350, gore: 7, kind: 'slash' },
    { do: 'strain', from: P.saw, to: P.kill - 6, every: 6, y: -400 },
  ],
  kill: { at: P.kill, style: 'split', stop: 20 },
  end: P.end,
  shots: [
    { at: 0, zoom: 1.2, orbit: -0.25, on: 0.5, h: 210, to: { zoom: 1.35, orbit: -0.1 } },
    // up to what is reaching down
    {
      at: P.hit + 6,
      zoom: 0.92,
      orbit: 0.25,
      on: 0.9,
      h: 340,
      rise: -250,
      cut: true,
      to: { orbit: 0.1, h: 300 },
    },
    { at: P.grab - 4, zoom: 1.6, orbit: -0.3, on: 1, h: 250, cut: true, to: { zoom: 1.7, orbit: -0.15 } },
    { at: P.up - 26, zoom: 0.88, orbit: 0.08, on: 0.75, h: 330, rise: -190, cut: true, to: { h: 370 } },
    // this won't hurt a bit
    {
      at: P.jab - 16,
      zoom: 1.75,
      orbit: 0.32,
      on: 1,
      look: 'head',
      cut: true,
      ease: 0.3,
      to: { zoom: 2, orbit: 0.2 },
    },
    {
      at: P.cut - 4,
      zoom: 2,
      orbit: -0.28,
      on: 1,
      look: 'belly',
      cut: true,
      ease: 0.35,
      to: { zoom: 2.2, orbit: -0.12 },
    },
    {
      at: P.hooks - 4,
      zoom: 1.6,
      orbit: 0.12,
      on: 1,
      h: 430,
      cut: true,
      to: { zoom: 1.85, orbit: 0.2, h: 450 },
    },
    { at: P.open - 5, zoom: 2.15, orbit: 0.26, on: 1, look: 'belly', cut: true, ease: 0.4 },
    // one for the dish, one for the dish, and what is that?
    {
      at: P.take[0] - 7,
      zoom: 1.12,
      orbit: -0.2,
      on: 0.7,
      h: 285,
      rise: 60,
      cut: true,
      to: { h: 265, orbit: -0.08 },
    },
    { at: P.take[2] - 6, zoom: 1.24, orbit: 0.22, on: 0.75, h: 320, cut: true, to: { zoom: 1.3, h: 285 } },
    { at: P.saw - 10, zoom: 1, orbit: 0.2, on: 0.85, h: 430, rise: -270, cut: true, to: { h: 400 } },
    {
      at: P.saw + 8,
      zoom: 1.9,
      orbit: -0.25,
      on: 1,
      look: 'head',
      cut: true,
      ease: 0.3,
      to: { zoom: 2.2, roll: 0.08 },
    },
    {
      at: P.kill - 14,
      zoom: 1.4,
      orbit: 0.06,
      on: 0.9,
      h: 420,
      rise: -90,
      cut: true,
      to: { zoom: 1.15, h: 390 },
    },
    {
      at: P.kill + 34,
      zoom: 1.2,
      orbit: 0.25,
      on: 0.85,
      h: 400,
      rise: -140,
      cut: true,
      to: { orbit: 0.05 },
    },
    { at: P.drop - 4, zoom: 1.02, orbit: -0.2, on: 0.65, h: 270, cut: true, to: { h: 160, orbit: -0.08 } },
    {
      at: P.plaster + 14,
      zoom: 1.4,
      orbit: 0.26,
      on: 0.2,
      h: 200,
      rise: -70,
      cut: true,
      to: { orbit: 0.06 },
    },
  ],
};

/** Where the dish stands. y is up. */
export const dishAt = (own: FighterView, dir: number): Pt => ({ x: own.j.hip.x + dir * 118, y: 0 });
/** What is taken out: innards, more innards, and what the last surgeon was looking for. */
export const TAKEN = ['heart', 'liver', 'clock'] as const;
/** Where the i-th thing that is taken out is, with y down as in the fight, or null while it is still inside.
 *  `held` is whether the forceps have it. */
export function taken(own: FighterView, foe: FighterView, n: number, i: number, dir: number) {
  const from = P.take[i];
  if (n < from) return null;
  const { chest, hip } = foe.j,
    gut = between(chest, hip, 0.4),
    to = dishAt(own, dir),
    k = ramp(n, from + 2, from + P.carry - 4),
    fall = Math.max(0, n - (from + P.carry - 4)),
    rest = -24 - i * 9,
    over = -178,
    y = gut.y + (over - gut.y) * k - Math.sin(k * Math.PI) * 60;
  return {
    x: gut.x + (to.x + (i - 1) * 34 - gut.x) * k,
    y: fall ? Math.min(rest, over + fall * fall * 9) : y,
    z: 34 + 14 * k,
    held: !fall,
    rot: fall ? 0.7 * i : Math.sin(n * 0.6) * 0.3,
  };
}
/** Where the clamps have the two halves, from the kill until they are dropped: the one closer to the winner first.
 *  y is up. */
export function halves(foe: FighterView, n: number, dir: number): [Pt, Pt] {
  const { hip, chest } = foe.j,
    x = (hip.x + chest.x) / 2,
    apart = ramp(n, P.kill + 24, P.kill + 48) * 128 + 26,
    y = -chest.y + 46 + Math.sin(n * 0.08) * 6;
  return [
    { x: x - dir * apart, y },
    { x: x + dir * apart, y },
  ];
}
let held: Piece[] = [];
/** The two halves of the body among everything loose, the one closer to the winner first. */
function sides(pieces: Piece[], dir: number) {
  if (!held.length || !held.every((p) => pieces.includes(p)))
    held = pieces.filter((p) => severed(p)).sort((a, b) => (a.x - b.x) * dir);
  return held;
}
/** Wrists as far apart as they go, and legs that would like to leave. */
const strung = (from: number, to: number, wild: number): Poses =>
  Array.from({ length: Math.ceil((to - from) / 7) }, (_, i) => {
    const k = (i % 2 ? 1 : -1) * wild;
    return [
      Math.min(to, from + (i + 1) * 7),
      [0, -6, 128, 150, -128, -150, 10 + 24 * k, 24 * k - 24, -10 - 22 * k, -22 * k - 26, 0, 8 * k],
      0.35,
    ];
  });

export const cut: Cut = {
  dye: [0.7, 1.15, 1.05],
  wash: 0.16,
  kal: 0,
  act: {
    poses: [],
    shots: operate.shots!,
    foe: [
      [P.grab, [6, 14, 60, 80, -60, -80, 8, -10, -8, -16, 0, 6], 0.2],
      ...strung(P.grab, P.jab, 1),
      // it is working. It is not working
      [P.cut - 5, [0, 22, 126, 146, -126, -146, 6, -10, -6, -12, 0, 16], 0.16],
      ...strung(P.cut - 5, P.take[0], 0.8),
      ...strung(P.take[0], P.saw, 0.3),
      ...strung(P.saw, P.kill, 1.2),
      [P.kill + 1, LIMP, 0.4],
    ],
    foeFaces: [
      [P.grab, 'terror'],
      [P.up, 'hurt'],
      [P.jab, 'terror'],
      [P.cut - 5, null],
      [P.crack, 'terror'],
      [P.take[0], 'hurt'],
      [P.kill, 'terror'],
    ],
    cues: [
      [
        P.hit,
        (q) => {
          q.blow('blunt', 0.45, [
            ['thud', 1],
            ['smack', 0.7],
            ['clink', 0.4, 0.04],
          ]);
          q.cry('foe', 'grunt');
        },
      ],
      [P.hit + 8, (q) => q.snd.play([['slide', 0.8]])],
      [P.grab - 14, (q) => q.cry('foe', 'whimper')],
      [
        P.grab,
        (q) => {
          for (const at of [q.foe.j.h1, q.foe.j.h2]) q.fx.blood(at.x, at.y, q.dir, 14, 0.8, 1.3);
          q.blow(
            'steel',
            0.55,
            [
              ['clang', 0.7],
              ['snap', 0.8, 0.02],
              ['click', 0.8, 0.07],
            ],
            q.foe.j.h1,
          );
          q.cry('foe', 'yell');
        },
      ],
      [P.grab + 20, (q) => q.snd.play([['stretch', 0.7]])],
      [P.up + 10, (q) => q.cry('foe', 'plea')],
      [
        P.jab,
        (q) => {
          q.blow('flesh', 0.5, [
            ['stab', 1],
            ['squish', 0.6, 0.03],
          ]);
          q.cry('foe', 'shriek');
        },
      ],
      [
        P.jab + 7,
        (q) =>
          q.snd.play([
            ['squirt', 0.8],
            ['gulp', 0.6, 0.12],
          ]),
      ],
      [P.empty + 2, (q) => q.snd.play([['sad', 0.5]])],
      ...times([P.cut, P.cut + 7, P.cut + 14, P.cut + 21, P.cutTo], (q, i) => {
        const { chest, hip } = q.foe.j,
          at = between(chest, hip, i / 4 - 0.1);
        q.blow(
          'flesh',
          0.22 + i * 0.05,
          [
            [i % 2 ? 'slice' : 'zip', 0.7 + i * 0.05],
            [(['squish', 'gush', 'rip'] as const)[i % 3], 0.5 + i * 0.05, 0.02],
          ],
          at,
        );
        q.wound(at, 0.7, true);
        q.fx.blood(at.x, at.y, i % 2 ? 1 : -1, 9, 0.5, 1.2);
        if (i === 0) q.cry('foe', 'scream');
        if (i === 3) q.cry('foe', 'shriek');
      }),
      [P.hooks, (q) => q.snd.play([['clink', 0.9]])],
      snaps(P.crack, 'ribs'),
      [
        P.crack,
        (q) => {
          q.blow('bone', 0.65, [
            ['crack', 1],
            ['clang', 0.5],
            ['stretch', 0.7, 0.02],
          ]);
          q.cry('foe', 'scream');
          q.hang();
        },
      ],
      [
        P.open,
        (q) => {
          q.blow('bone', 0.75, [
            ['crunch', 1],
            ['crack', 0.8, 0.03],
            ['rip', 0.8, 0.02],
          ]);
          q.fx.gutSpill(q.gut.x, q.gut.y, q.dir, 2);
          q.wound(q.gut, 1, true);
          q.hang();
        },
      ],
      ...times([...P.take], (q, i) => {
        give(q, q.gut, 0.45 + i * 0.12, [
          [i === 2 ? 'pop' : 'slurp', 0.9],
          [i ? 'rip' : 'stretch', 0.7, 0.02],
        ]);
        if (i === 0) q.cry('foe', 'shriek');
        if (i === 1) q.cry('foe', 'whimper');
      }),
      ...times(
        P.take.map((n) => n + P.carry),
        (q, i) =>
          q.snd.play(
            i === 2
              ? [
                  ['clang', 0.6],
                  ['springs', 0.6],
                  ['jingle', 0.8, 0.08],
                ]
              : [
                  ['clink', 0.9],
                  ['splat', 0.7, 0.01],
                ],
          ),
      ),
      build(P.saw - 8, P.kill),
      [P.saw - 9, (q) => q.snd.saw()],
      ...times([P.saw, P.saw + 6, P.saw + 12, P.saw + 18, P.saw + 24, P.saw + 30, P.saw + 36], (q, i) => {
        const at = between(q.foe.j.head, q.gut, i / 7);
        q.blow(
          i % 2 ? 'bone' : 'flesh',
          0.3 + i * 0.06,
          [
            [(['saw', 'grind', 'shred'] as const)[i % 3], 0.7 + i * 0.03],
            [(['teeth', 'crack', 'gush'] as const)[i % 3], 0.5 + i * 0.05, 0.02],
          ],
          at,
        );
        for (const s of [1, -1]) q.fx.blood(at.x, at.y, s, 10 + i * 2, 0.8, 1.7);
        q.wound(at, 0.8, true);
        q.shake(4 + i * 2);
        if (i === 0) q.cry('foe', 'scream');
        if (i === 3) q.cry('foe', 'shriek');
      }),
      [
        P.kill,
        (q) => {
          q.cry('foe', null);
          q.blow('flesh', 1, [
            ['saw', 0.8],
            ['cleave', 1],
            ['skull', 0.9, 0.01],
            ['spine', 0.9, 0.02],
            ['sub', 1],
            ['splat', 1, 0.06],
          ]);
          erupt(q, q.gut, 0.7);
        },
      ],
      [
        P.kill + 27,
        (q) => {
          q.snd.play([
            ['stretch', 1],
            ['rip', 0.8, 0.08],
            ['splat', 0.9, 0.3],
          ]);
          q.fx.gore.spill(q.gut.x, q.gut.y, 1, 7, 1);
        },
      ],
      [P.kill + 48, (q) => q.snd.play([['drip', 0.8]])],
      [P.drop, (q) => q.snd.play([['click', 0.9]])],
      [
        P.drop + 13,
        (q) => {
          q.snd.play([
            ['splat', 1],
            ['fall', 0.7],
          ]);
          thump(q, q.gut.x, 0.4);
        },
      ],
      [
        P.plaster,
        (q) => {
          q.blow(
            'flesh',
            0.45,
            [
              ['slap', 1],
              ['squish', 0.8, 0.02],
            ],
            { x: q.gut.x, y: -20 },
          );
          thump(q, q.gut.x, 0.5);
        },
      ],
      [P.plaster + 16, (q) => q.snd.play([['fanfare', 0.8]])],
    ],
  },
  // somebody was very brave
  set({ own, n, t }) {
    const out: ReturnType<NonNullable<Cut['set']>> = [];
    return n > P.plaster + 12
      ? [{ id: 'candy', ...palm(own), s: 1.1, rz: 0.3 + Math.sin(t * 0.1) * 0.1 }]
      : out;
  },
  draw(c: C2, { own, foe, n, dir }) {
    TAKEN.forEach((kind, i) => {
      if (kind === 'clock') return;
      const at = taken(own, foe, n, i, dir);
      if (!at) return;
      organ(c, kind as Organ, at, 1.15, at.rot);
      // still attached, for a while
      const from = between(foe.j.chest, foe.j.hip, 0.4);
      if (at.held && n < P.take[i] + 9)
        guts(c, [{ ...from, z: 14 }, { x: (from.x + at.x) / 2, y: (from.y + at.y) / 2 + 26, z: 24 }, at], 9);
    });
  },
  each(q, n) {
    if (n > P.grab && n < P.kill) q.stare(0.5);
    if (n > P.kill + 24 && n < P.drop) {
      const [a, b] = sides(q.fx.gore.pieces, q.dir),
        [near, far] = halves(q.foe, n, q.dir);
      if (a) haul(a, near);
      if (b) haul(b, far);
      if (n % 5 === 0) q.fx.blood((n % 2 ? a : b)?.x ?? q.gut.x, q.gut.y, n % 2 ? 1 : -1, 4, 0.3, 2);
    }
  },
};
