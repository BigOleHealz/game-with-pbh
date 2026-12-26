// HALO GOODBYE: it comes off, it turns out to have an edge, and it always comes back. Something comes back with it.
import { Quaternion, Vector3 } from 'three';
import type { Encore, Fatality, Finisher, Spot } from '../moves.ts';
import type { Pose } from '../poses.ts';
import type { Prop } from '../ultimates/show.ts';
import type { Flown } from '../world/regalia.ts';
import { between, build, palm, type Cue, type Cut, type Poses } from '../ultimates/show.ts';
import type { Layer } from '../audio.ts';
import type { Place } from '../shown.ts';
import { cuts as oni, endings as scenes } from './gozan.ts';
import type { Cuts } from './index.ts';
import { erupt, give, guts, ramp, thump, times } from './kit.ts';

/** The bump, the halo in his hoof, how fast it goes round by then, and off it goes. */
const BUMP = 24,
  OFF = 48,
  SPUN = 92,
  THROW = 106,
  /** Through the belly, as far away as it gets, and all the way through on its way home. */
  PASS = 111,
  HOME = 160,
  CATCH = 167,
  /** Back where it belongs. Something hangs in his eyes, and goes the way of everything else. */
  WORN = 224,
  SLURP = [246, 252, 258, 264, 270],
  GONE = 276;

export const first: Finisher = {
  name: 'HALO GOODBYE',
  zoom: 0.95,
  beats: [
    { do: 'close', to: 23, gap: 118 },
    { do: 'hit', at: BUMP, y: -200, gore: 3, kind: 'blunt' },
    // he needs some room for this
    { do: 'close', from: 32, to: 70, gap: 345, room: 130 },
    // and at his own wall they are the one who has to go
    { do: 'fly', from: 34, to: 72, x: 345, height: 0, turn: 0, room: 190 },
    { do: 'hit', at: PASS, y: -190, gore: 5, kind: 'slash' },
  ],
  kill: { at: HOME, style: 'split', stop: 16 },
  end: 314,
};

const taller = (s: Spot): Spot => ({ ...s, x: s.x * 1.2, y: s.y && s.y * 1.28 });
const grown = (name: string, e: Fatality): Fatality => ({
  ...e,
  name,
  own: e.own.map(taller),
  foe: e.foe.map(taller),
});
export const endings: Record<Encore, Fatality> = {
  second: grown('SPARE RIBS', scenes.second),
  secret: grown('WHOLE HOG', scenes.secret),
};

/** The same scene, further away and in the colours of a pink neon church. */
const holy = (c: Cut): Cut => ({
  ...c,
  dye: [1.2, 0.5, 0.75],
  act: {
    ...c.act,
    shots: c.act.shots.map((s) => ({
      ...s,
      zoom: s.zoom * 0.86,
      h: s.look ? s.h : s.h && s.h * 1.18,
      to: s.to && { ...s.to, ...(s.to.zoom && { zoom: s.to.zoom * 0.86 }) },
    })),
  },
});

const bump: Pose = [-26, -16, -70, -40, -90, -60, -46, -62, 56, 4, 0, 0],
  proud: Pose = [-8, -10, 34, 96, -26, 62, -28, -42, 32, -8, 0, 0],
  /** Behind his own head, for it. */
  reach: Pose = [-2, 12, 176, 262, -40, 50, -28, -42, 32, -8, 0, 0],
  /** One hoof up, and it goes round on that. */
  spin = (k: number): Pose => [-10 - k * 3, -22, 150 + k * 6, 170 + k * 5, -44, 54, -30, -44, 34, -8, 0, 0],
  wind: Pose = [-30, -8, 214, 262, 64, 96, -20, -40, 30, -22, 0, 0],
  fling: Pose = [44, -14, 86, 66, -96, -56, -44, -62, 70, -6, 0, 0],
  /** It will be a moment. He looks at his hoof. */
  waits: Pose = [-6, 16, 58, 138, -30, 64, -26, -40, 30, -10, 0, 0],
  ready: Pose = [8, -6, 92, 118, -50, 30, -34, -50, 42, -8, 0, 0],
  caught: Pose = [-18, -14, 118, 150, -70, -20, -20, -34, 26, -14, 0, 0],
  admire: Pose = [-4, 4, 84, 128, -30, 60, -26, -40, 30, -10, 0, 0],
  /** With something in front of his eyes. */
  what = (k: number): Pose => [4, 10 + k * 5, 30, 86, -20, 74, -26, -40, 30, -10, 0, 0],
  slurp = (i: number): Pose => [i % 2 ? -14 : -4, i % 2 ? -26 : -6, 40, 104, 20, 92, -26, -40, 30, -10, 0, 0],
  burp: Pose = [26, -30, -50, -20, -74, -44, -40, -56, 50, -6, 0, 0];
const HALO: Poses = [
  [BUMP - 6, [10, 0, -30, 30, -50, 10, -32, -56, 46, -20, 0, 0], 0.3],
  [BUMP + 8, bump, 0.8],
  [36, proud, 0.2],
  [OFF + 2, reach, 0.3],
  ...Array.from({ length: 5 }, (_, i): Poses[number] => [OFF + 10 + i * 9, spin(i % 2), 0.28]),
  [THROW - 3, wind, 0.4],
  [PASS + 8, fling, 0.85],
  [HOME - 14, waits, 0.14],
  [CATCH - 2, ready, 0.35],
  [CATCH + 10, caught, 0.8],
  [CATCH + 26, admire, 0.16],
  [WORN, reach, 0.24],
  [SLURP[0] - 14, what(0), 0.2],
  [SLURP[0] - 3, what(1), 0.3],
  ...SLURP.map((at, i): Poses[number] => [at + 3, slurp(i), 0.5]),
  [GONE + 6, slurp(1), 0.3],
  [GONE + 26, burp, 0.6],
  [400, [-12, -22, 124, 158, -118, -154, -24, -20, 24, 0, 0, 0], 0.12],
];
/** His part in it, for his Look. */
export const goodbye = (t: number): [Pose, number] => {
  const [, pose, rate] = HALO.find(([until]) => t < until) ?? HALO.at(-1)!;
  return [pose, rate];
};

/** Lying flat, or standing on its edge, the way it is thrown. */
const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2 + 0.16),
  EDGE = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.12),
  UP = new Vector3(0, 0, 1);
/** How far away the walls are from the middle. */
let half = Infinity;
/** Everywhere it goes, and how fast it goes round there. */
function flight({ own, foe, n, dir }: Pick<Prop, 'own' | 'foe' | 'n' | 'dir'>): Flown | null {
  if (n < OFF - 8 || n >= WORN) return null;
  const hoof = palm(own),
    held = { x: hoof.x, y: hoof.y - 34, z: hoof.z },
    gut = between(foe.j.hip, foe.j.chest, 0.4),
    // it goes round once more for every so many frames
    a = n < THROW ? 0.004 * (n - OFF) ** 2 : 0.004 * (THROW - OFF) ** 2 + (Math.min(n, CATCH) - THROW) * 0.62,
    round = new Quaternion().setFromAxisAngle(UP, -a),
    turned = (k: number) => FLAT.clone().slerp(EDGE, k).multiply(round);
  if (n < THROW)
    return {
      ...held,
      turn: turned(0),
      k: ramp(n, OFF - 8, OFF + 4),
      heat: 1 + 3.4 * ramp(n, OFF + 4, SPUN),
      blood: 0,
    };
  if (n < PASS) {
    const k = (n - THROW) / (PASS - THROW);
    return { ...between(held, gut, k), z: held.z * (1 - k), turn: turned(0), k: 1, heat: 4.4, blood: 0 };
  }
  if (n < HOME) {
    // out past them, round in front of the lens, and home behind it
    const k = ((n - PASS) / (HOME - PASS)) * Math.PI,
      room = Math.max(120, Math.min(430, half - 40 - dir * gut.x));
    return {
      x: gut.x + dir * Math.sin(k) * room,
      y: gut.y - Math.sin(k) * 70 - ramp(n, PASS, HOME) * 20,
      z: Math.sin(k * 2) * 190,
      turn: turned(ramp(n, PASS + 8, HOME - 12)),
      k: 1,
      heat: 4.4,
      blood: 0.5,
    };
  }
  if (n < CATCH) {
    const k = (n - HOME) / (CATCH - HOME);
    return { ...between(gut, held, k), z: held.z * k, turn: turned(1), k: 1, heat: 4, blood: 0.8 };
  }
  return {
    ...held,
    turn: EDGE.clone().multiply(round),
    k: 1 - ramp(n, WORN - 12, WORN),
    heat: 1 + 3 * (1 - ramp(n, CATCH, CATCH + 24)),
    blood: 0.85,
  };
}
/** Lengths that hang from it: where on it, and how long. */
const HANGS = [
  [-0.6, 120],
  [0.1, 170],
  [0.7, 90],
];

const haloCut: Cut = {
  dye: [1.25, 0.6, 0.8],
  wash: 0.5,
  kal: 0.25,
  each(q, n) {
    half = q.fx.gore.half;
    if (n >= SPUN - 20 && n < THROW && n % 4 === 0) {
      const at = palm(q.own);
      q.fx.sparks(at.x, at.y - 34, n % 8 ? 1 : -1, 5, ['#fff', '#ffe14a']);
    }
  },
  draw(c, p) {
    const { own, foe, n, dir, t } = p,
      at = flight(p);
    own.halo = at;
    if (at && n >= PASS && n < HOME) {
      // whatever it caught on comes along, as far as it goes
      const from = between(foe.j.hip, foe.j.chest, 0.4),
        far = Math.hypot(at.x - from.x, at.z);
      for (const s of [-1, 1])
        guts(
          c,
          Array.from({ length: 9 }, (_, i): Place => {
            const k = i / 8,
              sag = Math.sin(k * Math.PI) * Math.min(90, 40 + far * 0.12);
            return {
              x: from.x + (at.x - from.x) * k + Math.sin(i * 2.1 + s + t * 0.2) * 9,
              y: from.y + (at.y - from.y) * k + sag + s * 9 + Math.cos(i * 1.7 + s) * 7,
              z: at.z * k + s * 8 + 6 * Math.sin(i * 1.3 + t * 0.15),
            };
          }),
          15,
        );
    }
    if (at && n >= CATCH && n < WORN) {
      const k = ramp(n, CATCH, CATCH + 6);
      for (const [side, long] of HANGS)
        strand(c, { x: at.x + side * 80, y: at.y + 60, z: at.z + 6 }, long * k, t);
    }
    if (n >= WORN - 4 && n < GONE) {
      // over his brow, down his snout, and in
      const { head } = own.j,
        left = 1 - ramp(n, SLURP[0], GONE),
        z = 74;
      strand(c, { x: head.x - dir * 34, y: head.y - 66, z: 40 }, 96 * left, t);
      const over: Place[] = [
        { x: head.x - dir * 6, y: head.y - 92, z: 34 },
        { x: head.x + dir * 22, y: head.y - 62, z },
        { x: head.x + dir * 40, y: head.y - 24, z: z + 10 },
        { x: head.x + dir * 50, y: head.y + 22, z: z + 4 },
      ];
      guts(c, over.slice(Math.min(2, Math.floor((1 - left) * 3))), 17);
      if (n < SLURP[0]) strand(c, over[3], 110, t);
      else strand(c, over[3], 110 * left, t * 3);
    }
  },
  act: {
    poses: [],
    foe: [
      [BUMP, [-4, 20, 20, 50, -10, 30, 10, -10, -12, -26, 0, 0], 0.2],
      [44, [30, 30, 60, 96, 40, 80, -10, -30, 24, -20, 0, 0], 0.5],
      [66, [-4, -10, 20, 40, 0, 30, 10, -14, -12, -30, 0, 0], 0.14],
      // arms up in front of it, for what that is worth
      [PASS, [-14, -16, 120, 160, 110, 152, 16, -14, -16, -34, 0, 0], 0.3],
      [PASS + 10, [34, 34, 70, 40, 60, 30, -8, -24, 14, -30, 0, 0], 0.7],
      // down at the hole, and up at what is coming
      [HOME - 18, [14, 46, 40, 96, 28, 88, 6, -20, -8, -30, 0, 0], 0.16],
      [HOME, [-8, -14, 30, 70, 16, 60, 10, -16, -12, -28, 0, 0], 0.3],
    ],
    faces: [
      [BUMP - 6, 'smug'],
      [36, 'rage'],
      [SPUN, 'smug'],
      [THROW + 12, 'rage'],
      [HOME - 14, 'cool'],
      [CATCH + 10, 'rage'],
      [WORN + 4, 'smug'],
      [SLURP[0], 'cool'],
      [GONE, 'strain'],
      [GONE + 26, 'rage'],
      [999, 'smug'],
    ],
    foeFaces: [
      [BUMP, 'cool'],
      [62, 'hurt'],
      [PASS + 6, 'terror'],
      [HOME - 24, 'hurt'],
      [HOME, 'terror'],
    ],
    shots: [
      { at: 0, zoom: 1.05, orbit: -0.35, on: 0.5, h: 230, to: { zoom: 1.2, orbit: -0.15 } },
      // off it comes
      {
        at: 36,
        zoom: 1.9,
        orbit: 0.4,
        on: 0,
        look: 'head',
        h: 30,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.2, orbit: 0.2 },
      },
      {
        at: 64,
        zoom: 1.15,
        orbit: 0.45,
        on: 0.35,
        h: 300,
        rise: -230,
        cut: true,
        to: { orbit: 0.2, zoom: 1.3 },
      },
      {
        at: 84,
        zoom: 3.7,
        orbit: -0.35,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 4.3 },
      },
      {
        at: THROW - 6,
        zoom: 1.1,
        orbit: 0.25,
        on: 0.6,
        h: 230,
        cut: true,
        ease: 0.4,
        to: { on: 1, zoom: 1.2 },
      },
      // the hole, and through it, whoever made it
      {
        at: PASS + 12,
        zoom: 2.1,
        orbit: -0.45,
        on: 1,
        look: 'belly',
        h: 10,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.4, orbit: -0.2 },
      },
      {
        at: PASS + 32,
        zoom: 3.6,
        orbit: 0.35,
        on: 1,
        look: 'head',
        h: -8,
        cut: true,
        ease: 0.5,
        to: { zoom: 4 },
      },
      {
        at: HOME - 6,
        zoom: 1.02,
        orbit: -0.3,
        on: 0.7,
        h: 210,
        rise: -110,
        cut: true,
        ease: 0.4,
        to: { orbit: -0.1, zoom: 1.12 },
      },
      // it takes them a moment to fall open, and there he is
      {
        at: HOME + 20,
        zoom: 1.45,
        orbit: 0.4,
        on: 0.92,
        h: 175,
        rise: -90,
        cut: true,
        ease: 0.4,
        to: { orbit: 0.15, zoom: 1.6 },
      },
      {
        at: CATCH + 44,
        zoom: 1.5,
        orbit: 0.35,
        on: 0,
        look: 'head',
        h: -20,
        cut: true,
        ease: 0.4,
        to: { zoom: 2 },
      },
      {
        at: SLURP[0] - 12,
        zoom: 2.7,
        orbit: 0.4,
        on: 0,
        look: 'head',
        h: -26,
        cut: true,
        ease: 0.5,
        to: { zoom: 3.1, orbit: 0.2 },
      },
      {
        at: GONE + 4,
        zoom: 1.5,
        orbit: 0.2,
        on: 0.15,
        h: 280,
        rise: -140,
        cut: true,
        ease: 0.3,
        to: { zoom: 1.25, on: 0.4 },
      },
    ],
    cues: [
      [12, (q) => q.cry('foe', 'whimper')],
      [
        BUMP,
        (q) => {
          q.blow('flesh', 0.5, [
            ['thud', 1],
            ['stretch', 0.8],
            ['crack', 0.7, 0.01],
          ]);
          q.cry('foe', 'choke');
          q.wave(q.gut, 0.8);
        },
      ],
      [OFF - 6, (q) => q.snd.play([['clink', 0.8]])],
      ...times([60, 70, 78, 85, 91, 96, 100], (q, i) =>
        q.snd.play([['whoosh', 0.35 + i * 0.07], ...(i > 2 ? [['clink', 0.12 * i] as Layer] : [])]),
      ),
      build(64, PASS),
      [86, (q) => q.cry('foe', 'plea')],
      [
        THROW,
        (q) => {
          q.cry('own', 'yell');
          q.snd.play([
            ['whoosh', 1],
            ['clang', 0.6],
          ]);
        },
      ],
      [
        PASS,
        (q) => {
          q.foe.hollow = true;
          q.blow('flesh', 0.85, [
            ['cleave', 1],
            ['saw', 0.8],
            ['rip', 1, 0.02],
            ['splat', 0.8, 0.05],
          ]);
          q.cry('foe', 'scream');
          for (const s of [1, 1, -1]) q.fx.gutSpill(q.gut.x, q.gut.y, s * q.dir, 1);
          q.fx.gore.spill(q.gut.x, q.gut.y, q.dir, 8, 1.4, ['stomach', 'kidney', 'liver', 'meat', 'strip']);
          q.hang();
        },
      ],
      ...times([PASS + 14, PASS + 24, PASS + 33], (q, i) => {
        give(q, q.gut, 0.25 + i * 0.05, [
          ['gush', 0.6 - i * 0.1],
          ['slurp', 0.6],
        ]);
        if (i === 1) q.cry('foe', 'gurgle');
      }),
      ...times([PASS + 20, PASS + 30, PASS + 39], (q, i) => q.snd.play([['whoosh', 0.3 + i * 0.25]])),
      [
        HOME,
        (q) => {
          q.cry('foe', null);
          q.blow('bone', 1, [
            ['saw', 1],
            ['cleave', 1],
            ['skull', 0.9, 0.01],
            ['spine', 1, 0.03],
            ['sub', 1],
          ]);
          erupt(q, q.gut, 0.8);
        },
      ],
      [
        CATCH,
        (q) => (
          q.snd.play([
            ['clang', 1],
            ['grab', 0.8],
          ]),
          q.shake(12)
        ),
      ],
      // and only now does the rest of them hear of it
      [
        HOME + 26,
        (q) =>
          q.snd.play([
            ['rip', 1],
            ['gush', 1, 0.04],
          ]),
      ],
      [HOME + 48, (q) => thump(q, q.gut.x, 0.6)],
      [
        WORN,
        (q) =>
          q.snd.play([
            ['clink', 0.9],
            ['squish', 0.8, 0.03],
          ]),
      ],
      [SLURP[0] - 12, (q) => q.snd.hush(0.4)],
      ...times(SLURP, (q, i) => {
        const at = snout(q);
        q.snd.play([
          ['slurp', 1],
          [i % 2 ? 'squish' : 'chew', 0.5, 0.04],
        ]);
        q.fx.blood(at.x, at.y, i % 2 ? 1 : -1, 10, 0.6, 1.1);
      }),
      [GONE, (q) => q.snd.play([['gulp', 1]])],
      [
        GONE + 10,
        (q) => {
          const at = snout(q);
          q.cry('own', 'burp');
          q.fx.gore.spill(at.x, at.y, q.dir, 3, 1.1, ['tooth', 'eye', 'strip']);
          q.fx.mist(at.x + q.dir * 30, at.y, 5, 1);
        },
      ],
    ],
  },
};
const snout = ({ own, dir }: Cue) => ({ x: own.j.head.x + dir * 50, y: own.j.head.y + 26 });
/** A length of gut, hanging and swinging. */
function strand(c: Parameters<typeof guts>[0], from: Place, long: number, t: number) {
  if (long < 6) return;
  guts(
    c,
    Array.from({ length: 6 }, (_, i) => ({
      x: from.x + Math.sin(t * 0.09 + i * 0.5 + from.x) * i * 2.4 + Math.sin(i * 2.4) * 5,
      y: from.y + (i / 5) * long,
      z: (from.z ?? 0) + Math.cos(i * 1.9) * 5,
    })),
    14,
  );
}

export const cuts: Cuts = (attacks, poses) => {
  const { second, secret } = oni(attacks, poses);
  return { first: haloCut, second: holy(second), secret: holy(secret) };
};
