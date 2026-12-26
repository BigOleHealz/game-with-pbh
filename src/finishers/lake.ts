// The Blood Lake's own finisher. The loser is thrown to the mouth in the floor, the eye takes a good look at them,
// and then it eats. `feast` is what happens and when, `cut` is how it looks and sounds, and the mouth and its feelers
// are in ../maw.ts.
import type { Finisher } from '../moves.ts';
import { build, LIMP, type Cue, type Cut, type Poses, snaps } from '../ultimates/show.ts';
import type { Placed } from '../world/props.ts';
import { erupt, give, ramp, thump, times } from './kit.ts';

/** When things happen, which the mouth has to know as well. */
export const EAT = {
  /** The shove, the feelers closing on the ankles, and the end of the way up. */
  hit: 20,
  grab: 37,
  up: 76,
  /** Two more take the wrists, and one has an eye on its end. */
  look: 88,
  pull: 122,
  open: 152,
  /** Headfirst into the mouth, chewed, and tossed up to be caught again. */
  drop: 178,
  bites: [187, 204, 221],
  toss: 226,
  kill: 260,
  /** The leftovers are dragged in, swallowed, and what it doesn't like comes back up. */
  drag: 298,
  gulp: 362,
  burp: 382,
  end: 440,
} as const;
/** How far in front of the winner the mouth is. */
export const REACH = 255;
const E = EAT,
  [B1, B2, B3] = E.bites;

export const feast: Finisher = {
  name: 'FEED THE EYE',
  zoom: 1,
  beats: [
    { do: 'close', to: E.hit, gap: 105 },
    { do: 'act', at: 8, st: 'hurl' },
    { do: 'hit', at: E.hit, y: -190, gore: 4, kind: 'blunt' },
    { do: 'fly', from: E.hit + 1, to: E.grab - 1, x: REACH, height: 80, turn: -70 },
    // next to a wall there is no room behind them, so the winner makes some
    { do: 'close', from: E.grab, to: E.drop, gap: REACH },
    { do: 'fly', from: E.grab, to: E.up, x: REACH, height: 300, turn: -180 },
    { do: 'act', at: E.up + 6, st: 'win' },
    { do: 'fly', from: E.up + 1, to: E.open, x: REACH, height: 325, turn: -180 },
    { do: 'strain', from: E.pull, to: E.open, every: 9, y: -480 },
    { do: 'fly', from: E.open + 1, to: E.drop - 1, x: REACH, height: 350, turn: -180 },
    { do: 'fly', from: E.drop, to: B1, x: REACH, height: -120, turn: -180 },
    { do: 'fly', from: B1 + 4, to: B2 - 5, x: REACH, height: -70, turn: -172 },
    { do: 'fly', from: B2 - 4, to: B2, x: REACH, height: -130, turn: -184 },
    { do: 'fly', from: B2 + 4, to: B3 - 5, x: REACH, height: -80, turn: -190 },
    { do: 'fly', from: B3 - 4, to: B3, x: REACH, height: -140, turn: -180 },
    { do: 'fly', from: E.toss, to: E.toss + 11, x: REACH, height: 330, turn: -330 },
    { do: 'fly', from: E.toss + 12, to: E.toss + 23, x: REACH, height: 400, turn: -410 },
    { do: 'fly', from: E.toss + 24, to: E.kill, x: REACH, height: 170, turn: -450 },
  ],
  kill: { at: E.kill, style: 'waist', stop: 20 },
  end: E.end,
  shots: [
    { at: 0, zoom: 1.2, orbit: -0.25, on: 0.5, h: 210, to: { zoom: 1.35, orbit: -0.1 } },
    { at: E.hit - 2, zoom: 1.45, orbit: 0.38, on: 0.6, h: 190, cut: true, to: { on: 0.9, orbit: 0.25 } },
    // from the floor, as it comes alive
    {
      at: E.grab - 2,
      zoom: 1.15,
      orbit: -0.3,
      on: 0.9,
      h: 150,
      rise: -130,
      cut: true,
      to: { h: 330, orbit: -0.1 },
    },
    // hung up right in front of the eye
    {
      at: E.up,
      zoom: 0.92,
      orbit: -0.1,
      on: 1,
      h: 400,
      rise: -245,
      cut: true,
      to: { zoom: 1.12, orbit: 0.04 },
    },
    {
      at: E.look + 22,
      zoom: 2.1,
      orbit: 0.3,
      on: 1,
      look: 'head',
      cut: true,
      ease: 0.3,
      to: { zoom: 2.5, roll: 0.12 },
    },
    {
      at: E.open - 6,
      zoom: 1.5,
      orbit: -0.34,
      on: 1,
      look: 'belly',
      h: -30,
      cut: true,
      ease: 0.4,
      to: { zoom: 1.3, orbit: -0.15 },
    },
    // down its throat
    { at: E.drop - 4, zoom: 1.15, orbit: 0.25, on: 1, h: 120, rise: 330, cut: true, to: { zoom: 1.4 } },
    { at: B1 + 8, zoom: 1.65, orbit: -0.32, on: 0.95, h: 150, rise: -70, cut: true, to: { zoom: 1.85 } },
    { at: E.toss - 1, zoom: 0.86, orbit: 0.08, on: 0.8, h: 330, rise: -240, cut: true },
    { at: E.kill - 6, zoom: 1.3, orbit: -0.25, on: 1, h: 230, rise: -60, cut: true, ease: 0.3 },
    { at: E.kill + 14, zoom: 0.95, orbit: 0.2, on: 0.75, h: 220, cut: true, to: { orbit: 0.05 } },
    {
      at: E.drag,
      zoom: 1.12,
      orbit: 0.34,
      on: 1,
      h: 120,
      rise: 90,
      cut: true,
      to: { orbit: 0.1, zoom: 1.4 },
    },
    { at: E.gulp - 8, zoom: 1.05, orbit: -0.08, on: 0.85, h: 210, rise: -190, cut: true, to: { on: 0.6 } },
    {
      at: E.burp + 26,
      zoom: 1.45,
      orbit: 0.32,
      on: 0.12,
      h: 200,
      rise: -120,
      cut: true,
      to: { orbit: 0.05 },
    },
  ],
};

/** Legs in the air, kicking. */
const kicks = (from: number, to: number): Poses =>
  Array.from({ length: Math.ceil((to - from) / 5) }, (_, i) => {
    const k = i % 2 ? 1 : -1;
    return [
      Math.min(to, from + (i + 1) * 5),
      [0, 10, 20, 40, -20, -40, 34 * k, 34 * k - 30, -30 * k, -30 * k - 34, 0, 0],
      0.45,
    ];
  });

/** Everything loose on the floor is pulled to the mouth, and goes in. */
function drag({ fx, foe }: Cue, k: number) {
  const { gore } = fx,
    x = foe.j.hip.x;
  for (const p of gore.pieces) {
    const d = x - p.x;
    if (p.wait > 0 || Math.abs(d) > 460) continue;
    p.rest = false;
    p.vx = Math.sign(d) * Math.min(Math.abs(d) * 0.14, 2 + k * 15);
    if (Math.abs(d) < 105) p.s *= 0.84;
    else if (Math.random() < 0.2) fx.blood(p.x, p.y - 6, Math.sign(d), 1, 0.3);
  }
  gore.pieces = gore.pieces.filter((p) => p.s > 0.1);
  for (const r of gore.ropes) {
    r.a = r.b = r.who = undefined;
    r.still = 0;
    r.hidden = false;
    for (const n of r.p)
      if (Math.abs(x - n.x) < 520) n.x += Math.sign(x - n.x) * Math.min(Math.abs(x - n.x), 1 + k * 9);
  }
  gore.ropes = gore.ropes.filter((r) => r.p.some((n) => Math.abs(x - n.x) > 40));
}

export const cut: Cut = {
  dye: [1.2, 0.5, 0.55],
  wash: 0.3,
  // the sky must not fold over the eye
  kal: 0,
  act: {
    poses: [],
    shots: feast.shots!,
    foe: [
      [E.look + 8, [10, 30, 150, 130, -140, -110, 10, -10, -10, -20, 0, 0], 0.12],
      // held by the wrists as well, and pulled
      [E.pull, [0, -20, 95, 95, -95, -95, 4, 0, -4, 0, 0, 150], 0.25],
      [E.open, [-14, -40, 104, 100, -104, -100, 2, 0, -2, 0, 0, 150], 0.3],
      [E.drop, LIMP, 0.25],
      ...kicks(E.drop, E.toss),
      [E.kill + 1, LIMP, 0.4],
    ],
    cues: [
      [2, (q) => q.snd.beat()],
      [
        E.hit,
        (q) => {
          q.blow('blunt', 0.45, [
            ['thud', 1],
            ['smack', 0.6],
            ['heave', 0.8, 0.02],
          ]);
          q.cry('foe', 'grunt');
        },
      ],
      [
        E.grab - 5,
        (q) => {
          // it breaks through behind them
          const { x } = q.foe.j.hip;
          q.blow('stone', 0.8, [
            ['shatter', 0.9],
            ['thud', 0.8],
            ['slurp', 0.9, 0.04],
          ]);
          q.fx.fountain(x, -10, 26);
          thump(q, x, 0.8);
          q.cry('foe', 'yell');
        },
      ],
      [
        E.grab,
        (q) =>
          q.blow('flesh', 0.45, [
            ['lash', 1],
            ['grab', 0.8],
            ['squish', 0.6, 0.02],
          ]),
      ],
      [E.grab + 8, (q) => q.snd.whoosh(true)],
      [E.up - 10, (q) => q.cry('foe', 'scream')],
      [E.up + 2, (q) => (q.snd.boom(), q.shake(12))],
      ...times([E.look, E.look + 5], (q, i) =>
        q.blow('flesh', 0.3, [
          ['lash', 0.8 + i * 0.1],
          [i ? 'squish' : 'grab', 0.6],
        ]),
      ),
      // it opens its eye
      [E.look + 12, (q) => (q.snd.play([['slurp', 0.8]]), q.snd.hush(0.7))],
      ...times([E.look + 18, E.look + 28], (q) => q.snd.beat()),
      [E.look + 20, (q) => q.cry('foe', 'whimper')],
      ...times([E.pull, E.pull + 9, E.pull + 18, E.pull + 27], (q, i) => {
        // four arms, and one body
        q.blow('flesh', 0.25 + i * 0.07, [
          ['stretch', 0.6 + i * 0.12],
          [i % 2 ? 'pop' : 'rope', 0.5 + i * 0.1, 0.01],
        ]);
        if (!i) q.cry('foe', 'scream');
      }),
      [
        E.open,
        (q) => {
          // pulled until something gives. Upside down, it all falls past their face
          q.blow('flesh', 0.85, [
            ['rip', 1],
            ['pop', 0.8],
            ['crunch', 0.6, 0.01],
            ['gush', 1, 0.04],
          ]);
          q.cry('foe', 'shriek');
          erupt(q, q.gut, 0.5);
          q.hang();
          q.wound(q.gut, 1, true);
          q.fx.gore.spill(q.gut.x, q.gut.y, q.dir, 7, 0.55, [
            'liver',
            'stomach',
            'kidney',
            'strip',
            'meat',
            'heart',
          ]);
          for (const s of [1, -1]) q.fx.gore.rope(q.gut.x, q.gut.y, 16, s * 3, -3);
        },
      ],
      ...times([E.open + 9, E.open + 17], (q, i) =>
        give(q, q.gut, 0.5, [
          [i ? 'slurp' : 'squish', 0.9],
          ['drip', 0.5],
        ]),
      ),
      [E.drop - 6, (q) => q.cry('foe', 'yell')],
      [E.drop, (q) => q.snd.whoosh(true)],
      ...times([...E.bites], (q, i) => {
        const at = { x: q.foe.j.hip.x, y: -40 };
        q.blow(
          'bone',
          0.6 + i * 0.08,
          [
            ['chew', 1],
            [(['snap', 'crunch', 'skull'] as const)[i], 1, 0.01],
            ['squish', 0.8, 0.03],
          ],
          at,
        );
        for (const s of [1, -1]) {
          q.fx.blood(at.x + s * 60, at.y, s, 34 + i * 12, 1, 1.8);
          q.fx.burst(at.x + s * 40, at.y - 30, s, 90 + i * 25);
        }
        q.fx.gore.spill(at.x, at.y - 40, i % 2 ? 1 : -1, 3 + i, 1.1, [
          'tooth',
          'meat',
          'eye',
          'strip',
          'jaw',
          'bone',
        ]);
        q.fx.splatLens(3, 0.9);
        q.shake(14 + i * 5);
        // the first two go through whatever they scream with
        if (i < 2) q.cry('foe', i ? 'choke' : 'muffled');
      }),
      ...times([B1 + 8, B2 + 8], (q, i) => q.snd.play([[i ? 'grind' : 'chew', 0.7]])),
      [
        E.toss,
        (q) => {
          q.snd.play([
            ['heave', 1],
            ['gush', 0.7],
          ]);
          q.fx.fountain(q.foe.j.hip.x, -20, 40);
          thump(q, q.foe.j.hip.x, 0.7);
          q.cry('foe', 'gurgle');
        },
      ],
      build(E.toss + 3, E.kill),
      // the teeth close on the spine
      snaps(E.kill - 14, 'spine', { size: 1.2 }),
      [
        E.kill - 14,
        (q) =>
          q.blow('bone', 0.7, [
            ['chew', 0.9],
            ['spine', 0.8, 0.01],
            ['wet', 0.5, 0.04],
          ]),
      ],
      [
        E.kill,
        (q) => {
          q.cry('foe', null);
          q.blow('bone', 1, [
            ['crunch', 1],
            ['spine', 1],
            ['chew', 0.8, 0.01],
            ['sub', 1],
            ['splat', 1, 0.05],
          ]);
          erupt(q, q.gut, 0.45);
          q.fx.fountain(q.gut.x, q.gut.y, 26);
          q.fx.gore.spill(q.gut.x, q.gut.y, 1, 10, 1.3);
          for (const s of [1, -1]) q.fx.gore.rope(q.gut.x, q.gut.y, 20, s * 7, -9);
        },
      ],
      [
        E.drag - 8,
        (q) =>
          q.snd.play([
            ['lash', 0.9],
            ['slurp', 0.6, 0.05],
          ]),
      ],
      ...times([E.drag, E.drag + 16, E.drag + 32, E.drag + 46], (q, i) => {
        q.snd.play([
          ['drag', 0.7],
          [i % 2 ? 'slurp' : 'squish', 0.6 + i * 0.1],
        ]);
        q.fx.blood(q.foe.j.hip.x, -20, i % 2 ? 1 : -1, 9, 0.6, 1.6);
        q.shake(5);
      }),
      [
        E.gulp,
        (q) => {
          q.blow('flesh', 0.6, [
            ['gulp', 1],
            ['thud', 0.6],
            ['slurp', 0.6, 0.04],
          ]);
          thump(q, q.foe.j.hip.x, 0.6);
        },
      ],
      [
        E.burp,
        (q) => {
          const { x } = q.foe.j.hip;
          q.blow('flesh', 0.8, [
            ['thud', 1],
            ['gush', 1],
            ['splat', 0.9, 0.03],
            ['teeth', 0.7, 0.1],
          ]);
          q.fx.fountain(x, -20, 34);
          for (const s of [1, -1]) q.fx.blood(x, -40, s, 50, 1.3, 1.6);
          q.fx.gore.spill(x, -50, -q.dir, 6, 1.2, ['bone', 'ribs', 'tooth', 'spine', 'bone', 'tooth']);
          q.fx.splatLens(4, 1);
          thump(q, x, 0.8);
        },
      ],
      ...times([E.burp + 25, E.burp + 37], (q, i) => q.snd.play([['skull', 0.7 - i * 0.3]])),
    ],
  },
  each(q, n) {
    // it stares, and stares harder as it is fed
    if (n > 12 && n < E.drop) q.stare(0.3 + 0.55 * ramp(n, E.up, E.open));
    else if (n < E.gulp) q.stare(0.45);
    if (n >= E.drag && n < E.gulp) drag(q, ramp(n, E.drag, E.gulp - 14));
    // blood runs down the feelers, and into the mouth
    if (n > E.open && n < E.drop && n % 3 === 0)
      q.fx.blood(q.foe.j.head.x, q.foe.j.head.y, n % 2 ? 1 : -1, 3, 0.2, 2);
  },
  /** The skull comes to rest at the winner's feet. */
  set({ own, foe, n, dir }): Placed[] {
    const from = foe.j.hip.x,
      to = own.j.hip.x + dir * 105,
      a = (n - E.burp) / 25,
      b = (n - E.burp - 25) / 12;
    if (a < 0) return [];
    const k = a < 1 ? a * 0.86 : 0.86 + 0.14 * Math.min(1, b),
      y = a < 1 ? 30 + 1100 * a * (1 - a) : 30 + 90 * Math.max(0, b * (1 - b));
    return [
      {
        id: 'skull',
        x: from + (to - from) * k,
        y: -y,
        z: 40,
        rz: k * -dir * 12.4,
        ry: 0.5 - dir * 0.9,
        s: 1.1,
      },
    ];
  },
};
