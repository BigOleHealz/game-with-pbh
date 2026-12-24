// GRAND PRIZE: the loser is what everyone wants out of the claw machine. Like all of them it lets go the first time.
// Then somebody thumps it, and it sends two claws. `grab` is what happens and when, `cut` is how it looks and sounds,
// and the claws are in ../carnival.ts.
import type { FighterView } from '../fighterView.ts';
import { severed, type Piece } from '../gore.ts';
import type { Finisher } from '../moves.ts';
import type { Pt } from '../rig.ts';
import { build, type Cut, LIMP, type Poses, snaps } from '../ultimates/show.ts';
import { erupt, give, ramp, thump, times } from './kit.ts';

/** When things happen, which the claws have to know as well. */
export const PRIZE = {
  hit: 20,
  /** The first claw shuts on them, takes them up, and loses its grip. */
  grab: 50,
  up: 90,
  slip: 104,
  land: 114,
  /** The winner thumps the machine. */
  thump: 142,
  /** One for the chest and one for the legs. */
  both: 176,
  high: 208,
  pull: 214,
  kill: 276,
  /** The half with the face is handed over. */
  over: 336,
  drop: 372,
  end: 440,
} as const;
/** How far in front of the winner it happens, first standing and then lying with the head towards them. */
const REACH = 240,
  LONG = 400,
  /** The legs, and the second claw, need this much between that and the wall. */
  ROOM = 330,
  /** The winner stays out of the clown's mouth. */
  BACK = 170;
const P = PRIZE;

export const grab: Finisher = {
  name: 'GRAND PRIZE',
  zoom: 1,
  beats: [
    { do: 'close', to: P.hit, gap: 105 },
    { do: 'act', at: 8, st: 'hurl' },
    { do: 'hit', at: P.hit, y: -190, gore: 3, kind: 'blunt' },
    { do: 'fly', from: P.hit + 1, to: P.grab - 8, x: REACH, height: 0, turn: 0 },
    // next to a wall there is no room behind them, so the winner makes some
    { do: 'close', from: P.hit + 14, to: P.slip - 1, gap: REACH, room: BACK },
    { do: 'close', from: P.slip, to: P.kill, gap: LONG, room: BACK },
    { do: 'fly', from: P.grab + 5, to: P.up, x: REACH, height: 290, turn: 6 },
    { do: 'strain', from: P.grab + 9, to: P.up, every: 10, y: -470 },
    { do: 'fly', from: P.slip, to: P.land, x: LONG, height: 26, turn: 86, room: ROOM },
    { do: 'act', at: P.thump - 9, st: 'hurl' },
    { do: 'fly', from: P.both + 5, to: P.high, x: LONG, height: 200, turn: 90, room: ROOM },
    { do: 'act', at: P.pull + 4, st: 'win' },
    { do: 'strain', from: P.pull, to: P.kill - 8, every: 9, y: -200 },
  ],
  kill: { at: P.kill, style: 'tear', stop: 20 },
  end: P.end,
  shots: [
    { at: 0, zoom: 1.2, orbit: -0.25, on: 0.5, h: 210, to: { zoom: 1.35, orbit: -0.1 } },
    // up to what is coming down
    {
      at: P.hit + 6,
      zoom: 0.95,
      orbit: 0.25,
      on: 0.9,
      h: 330,
      rise: -250,
      cut: true,
      to: { orbit: 0.1, h: 300 },
    },
    { at: P.grab - 4, zoom: 1.6, orbit: -0.35, on: 1, h: 250, cut: true, to: { zoom: 1.75, orbit: -0.2 } },
    { at: P.up - 26, zoom: 0.92, orbit: 0.12, on: 0.7, h: 330, rise: -190, cut: true, to: { h: 390 } },
    { at: P.slip - 8, zoom: 2.1, orbit: 0.3, on: 1, look: 'head', cut: true, ease: 0.3 },
    { at: P.slip + 3, zoom: 1.1, orbit: -0.1, on: 0.65, h: 200, rise: -110, cut: true },
    // well?
    { at: P.land + 12, zoom: 1.5, orbit: 0.35, on: 0, h: 240, cut: true, to: { zoom: 1.65, orbit: 0.25 } },
    { at: P.thump + 5, zoom: 1.05, orbit: -0.15, on: 0.65, h: 260, rise: 120, cut: true, to: { h: 170 } },
    { at: P.both - 3, zoom: 1.45, orbit: 0.3, on: 0.75, h: 110, cut: true, to: { h: 230, orbit: 0.1 } },
    {
      at: P.pull + 2,
      zoom: 2.2,
      orbit: -0.3,
      on: 1,
      look: 'head',
      cut: true,
      ease: 0.3,
      to: { zoom: 2.5, roll: 0.1 },
    },
    {
      at: P.pull + 26,
      zoom: 1.75,
      orbit: 0.28,
      on: 1,
      look: 'belly',
      cut: true,
      ease: 0.4,
      to: { zoom: 2.1 },
    },
    { at: P.kill - 8, zoom: 1.3, orbit: -0.08, on: 0.65, h: 240, rise: -80, cut: true, to: { zoom: 1.12 } },
    {
      at: P.kill + 30,
      zoom: 1.35,
      orbit: 0.32,
      on: 0.65,
      h: 260,
      rise: -150,
      cut: true,
      to: { orbit: 0.12 },
    },
    { at: P.over, zoom: 1.12, orbit: -0.2, on: 0.35, h: 230, cut: true, to: { h: 170, orbit: -0.05 } },
    { at: P.drop + 14, zoom: 1.45, orbit: 0.3, on: 0.15, h: 190, rise: -110, cut: true, to: { orbit: 0.05 } },
  ],
};

/** Where the two claws have what is left of them, from the kill until the second is dropped. y is up. The first has
 *  the chest and the second the legs. */
export function halves(own: FighterView, foe: FighterView, n: number, dir: number): [Pt, Pt] {
  const { hip, chest } = foe.j,
    apart = ramp(n, P.kill, P.kill + 12) * 40 + ramp(n, P.kill + 12, P.over - 8) * 50,
    up = ramp(n, P.kill, P.kill + 40) * 45,
    give = ramp(n, P.over, P.drop - 6),
    x = chest.x - dir * apart;
  return [
    {
      x: x + (own.j.hip.x + dir * 100 - x) * give,
      y: -chest.y + up + (185 + chest.y - up) * give,
    },
    { x: hip.x + dir * (apart + 40), y: -hip.y + up * 0.7 },
  ];
}
/** The two halves of the body among everything loose, the one with the head first. Who is who is settled when they
 *  come apart, because they swing past each other later. */
let held: Piece[] = [];
function sides(pieces: Piece[], dir: number) {
  if (!held.length || !held.every((p) => pieces.includes(p)))
    held = pieces.filter((p) => severed(p)).sort((a, b) => (a.x - b.x) * dir);
  return held;
}
/** Pull a piece to a place, and let the rest of it hang. */
function haul(p: Piece, to: Pt) {
  const pull = (d: number) => Math.max(-26, Math.min(26, d * 0.22));
  p.rest = false;
  if (p.part) {
    const { limp } = p.part,
      s = limp.solids[0];
    limp.wake();
    // weightless enough for its joints to hold
    for (const q of limp.solids) q.v.multiplyScalar(0.94).setY(q.v.y + 0.3);
    s.v.set(pull(to.x - s.at.x), pull(to.y - s.at.y), pull(-s.at.z));
    s.w.multiplyScalar(0.8);
  } else {
    p.vx = pull(to.x - p.x);
    p.vy = pull(-to.y - p.y) - 0.6;
    p.spin.multiplyScalar(0.8);
  }
}

/** Arms and legs going, with nothing under them. */
const kicks = (from: number, to: number): Poses =>
  Array.from({ length: Math.ceil((to - from) / 6) }, (_, i) => {
    const k = i % 2 ? 1 : -1;
    return [
      Math.min(to, from + (i + 1) * 6),
      [0, -10, 60 + 30 * k, 40, -60 + 30 * k, -40, 30 * k, 30 * k - 34, -28 * k, -28 * k - 30, 0, 0],
      0.4,
    ];
  });

export const cut: Cut = {
  dye: [1.2, 0.75, 0.6],
  wash: 0.2,
  kal: 0,
  act: {
    poses: [],
    shots: grab.shots!,
    foe: [
      [P.grab, [6, 14, 20, 30, -10, 10, 8, -10, -8, -16, 0, 6], 0.2],
      ...kicks(P.grab, P.slip),
      [P.land, [0, 20, 150, 140, -150, -140, 40, 20, -40, -60, 0, 0], 0.4],
      [P.both - 6, [2, -10, 60, 80, -60, -80, 14, -4, -12, -30, 0, 0], 0.3],
      ...kicks(P.both - 6, P.pull),
      // as long as they will go
      [P.kill, [0, -16, 170, 172, -170, -172, 3, 0, -3, 0, 0, 0], 0.25],
      [P.kill + 1, LIMP, 0.4],
    ],
    foeFaces: [
      [P.grab, 'terror'],
      [P.slip, 'hurt'],
      [P.land, 'terror'],
      [P.kill, 'hurt'],
    ],
    cues: [
      [
        P.hit,
        (q) => {
          q.blow('blunt', 0.45, [
            ['thud', 1],
            ['smack', 0.6],
            ['heave', 0.7, 0.03],
          ]);
          q.cry('foe', 'grunt');
        },
      ],
      [P.hit + 6, (q) => q.snd.play([['winch', 0.8]])],
      [P.grab - 9, (q) => q.cry('foe', 'whimper')],
      snaps(P.grab, 'ribs', { way: { x: 0, y: -1 } }),
      [
        P.grab,
        (q) => {
          q.blow(
            'steel',
            0.7,
            [
              ['clang', 0.7],
              ['stab', 0.9, 0.01],
              ['crunch', 0.8, 0.02],
            ],
            q.foe.j.chest,
          );
          q.cry('foe', 'shriek');
          for (const s of [1, -1]) q.fx.blood(q.foe.j.chest.x, q.foe.j.chest.y, s, 26, 0.9, 1.5);
        },
      ],
      ...times([P.grab + 9, P.grab + 19, P.grab + 29, P.grab + 39], (q, i) => {
        q.blow('flesh', 0.18 + i * 0.03, [
          [i % 2 ? 'rope' : 'winch', 0.4 + i * 0.05],
          [i % 2 ? 'squish' : 'stretch', 0.6],
        ]);
        if (i === 2) q.cry('foe', 'plea');
      }),
      [P.up + 4, (q) => q.snd.play([['stretch', 0.8]])],
      // there is always one more coin
      [
        P.slip,
        (q) => {
          q.snd.play([
            ['clink', 0.9],
            ['springs', 0.5],
          ]);
          q.cry('foe', 'yell');
        },
      ],
      [
        P.land,
        (q) => {
          q.blow('wood', 0.6, [
            ['thud', 1],
            ['wood', 0.9],
            ['splat', 0.6, 0.02],
          ]);
          thump(q, q.foe.j.hip.x, 0.6);
          q.fx.gore.spill(q.foe.j.head.x, -20, -q.dir, 3, 0.9, ['tooth', 'tooth', 'tooth']);
          q.cry('foe', 'grunt');
        },
      ],
      [P.land + 14, (q) => q.snd.play([['sad', 0.8]])],
      [
        P.thump,
        (q) => {
          q.blow(
            'steel',
            0.5,
            [
              ['clang', 1],
              ['thud', 0.7],
              ['sweets', 0.5, 0.08],
            ],
            q.own.j.h1,
          );
          q.shake(10);
        },
      ],
      [P.thump + 8, (q) => q.snd.play([['winch', 1]])],
      [P.thump + 20, (q) => q.cry('foe', 'whimper')],
      [
        P.both,
        (q) => {
          for (const at of [q.foe.j.chest, q.foe.j.k1]) {
            q.fx.blood(at.x, at.y, q.dir, 22, 0.9, 1.6);
            q.fx.burst(at.x, at.y, -q.dir, 120);
          }
          q.blow('steel', 0.65, [
            ['clang', 0.8],
            ['stab', 0.9],
            ['snap', 0.9, 0.03],
          ]);
          q.cry('foe', 'scream');
        },
      ],
      ...times(
        [P.pull, P.pull + 9, P.pull + 18, P.pull + 27, P.pull + 36, P.pull + 45, P.pull + 54],
        (q, i) => {
          // tug of war
          give(q, q.gut, 0.25 + i * 0.09, [
            ['stretch', 0.6 + i * 0.06],
            [(['pop', 'rope', 'shred'] as const)[i % 3], 0.5 + i * 0.07, 0.01],
          ]);
          q.wound(q.gut, 0.5 + i * 0.07, true);
          q.shake(4 + i * 2);
          if (i === 1) q.cry('foe', 'plea');
          if (i === 3) q.hang();
          if (i === 4) q.cry('foe', 'shriek');
        },
      ),
      build(P.pull + 6, P.kill),
      snaps(P.kill - 17, 'spine', { size: 1.2 }),
      [
        P.kill - 17,
        (q) =>
          q.blow('bone', 0.7, [
            ['spine', 1],
            ['pop', 0.8, 0.01],
          ]),
      ],
      [
        P.kill,
        (q) => {
          q.cry('foe', null);
          q.blow('flesh', 1, [
            ['rip', 1],
            ['stretch', 0.8],
            ['pop', 1],
            ['spine', 0.8, 0.01],
            ['sub', 1],
            ['splat', 1, 0.05],
          ]);
          erupt(q, q.gut, 0.7);
          q.fx.gore.spill(q.gut.x, q.gut.y, 1, 9, 1.2);
          for (const s of [1, -1]) q.fx.gore.rope(q.gut.x, q.gut.y, 20, s * 5, -7);
        },
      ],
      ...times([P.kill + 24, P.kill + 42], (q, i) =>
        q.snd.play([
          [i ? 'slurp' : 'squish', 0.8],
          ['drip', 0.7],
        ]),
      ),
      [P.kill + 32, (q) => q.snd.play([['fanfare', 0.9]])],
      [P.over, (q) => q.snd.play([['winch', 0.7]])],
      [P.drop, (q) => q.snd.play([['clink', 0.8]])],
      [
        P.drop + 12,
        (q) => {
          q.blow(
            'flesh',
            0.5,
            [
              ['splat', 1],
              ['fall', 0.7],
            ],
            { x: q.own.j.hip.x + q.dir * 100, y: -20 },
          );
          thump(q, q.own.j.hip.x + q.dir * 100, 0.4);
        },
      ],
    ],
  },
  each(q, n) {
    if (n <= P.kill || n >= P.drop) return;
    const [a, b] = sides(q.fx.gore.pieces, q.dir),
      [top, legs] = halves(q.own, q.foe, n, q.dir);
    if (a) haul(a, top);
    if (b) haul(b, legs);
    // the prize comes with everything that was in it
    if (n % 4 === 0 && n < P.over) q.fx.blood(b?.x ?? q.gut.x, b?.y ?? q.gut.y, n % 8 ? 1 : -1, 4, 0.3, 2);
  },
};
