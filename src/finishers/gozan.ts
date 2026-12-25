// WISHBONE: overhead, and then in two. Among what comes down is a small one, and that he gets to make a wish on.
// BACKBONE: he takes the head, and everything it is attached to. The rest of them goes looking for it.
// It turns out to be just the thing for an itch.
// SECOND HELPING: he swallows them whole. It repeats on him. One of the bones that come back
// makes a fine flute.
import type { Encore, Fatality } from '../moves.ts';
import { CROUCH, wrestle, type Pose } from '../poses.ts';
import type { Expr } from '../acting.ts';
import { between, build, FLOORED, LIMP, palm, type Cut, snaps } from '../ultimates/show.ts';
import { backbone, erupt, give, neck, ramp, severed, stump, thump, times, type Cues } from './kit.ts';
import type { Layer } from '../audio.ts';
import type { Placed } from '../world/props.ts';
import type { Cuts } from './index.ts';

/** When he picks up the small wishbone, and when it snaps. */
export const WISHES = 184,
  WISHED = 246;
const PULLS = [46, 56, 65, 72, 78],
  RIP = 88,
  CRACK = 176,
  DROP = 238;
const HEAVES = [52, 66, 78, 88],
  GULP = 100,
  RUMBLES = [142, 160, 174, 186],
  BURP = 206,
  /** He starts to play, and the last note, which goes wrong. */
  TUNE = 266,
  SOUR = 316;

export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'BACKBONE',
    room: [200, 200],
    own: [
      { at: 0, x: -92 },
      { at: RIP, x: -92 },
      { at: RIP + 10, x: -122 },
      { at: 150, x: -170 },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: 22, x: 0 },
      { at: 40, x: -4, y: -62 },
      ...PULLS.flatMap((at, i) => [
        { at, x: -4, y: -66 - i * 5 },
        { at: at + 3, x: -4, y: -52 - i * 5 },
      ]),
      { at: RIP - 2, x: -4, y: -84 },
      { at: RIP + 8, x: 4, y: 0, slam: true },
      { at: 128, x: 0 },
      { at: 150, x: 22 },
      { at: 178, x: -6 },
      { at: 214, x: 12 },
      { at: DROP, x: 44, rot: -90, slam: true },
    ],
    hits: [{ at: 26, dmg: 5, y: -170, gore: 3, kind: 'blunt', stop: 6 }],
    kill: { at: RIP, style: 'stays', stop: 16 },
    end: 312,
  },
  secret: {
    name: 'SECOND HELPING',
    room: [220, 260],
    own: [{ at: 0, x: -92 }],
    foe: [
      { at: 0, x: 0 },
      { at: 14, x: 0 },
      { at: 40, x: -70, y: -330, rot: 168 },
      { at: HEAVES[0] - 2, x: -76, y: -330, rot: 180 },
      ...HEAVES.flatMap((at, i) => [
        { at, x: -76, y: -322 + i * 6, rot: 180 },
        { at: at + 5, x: -76, y: -300 + i * 10, rot: 180, slam: true },
      ]),
      { at: GULP, x: -76, y: -250, rot: 180, slam: true },
    ],
    hits: [],
    kill: { at: GULP, style: 'gone', stop: 8 },
    end: 350,
  },
};

const legs: Pose = [-34, -48, 40, -8],
  { clinch } = wrestle(legs),
  /** Both hands round a head, and up. */
  prise: Pose = [-6, -16, 112, 136, 116, 142, ...legs, 0, 0],
  prised: Pose = [-22, -30, 138, 160, 124, 160, ...legs, 0, 0],
  prize: Pose = [-16, -34, 150, 166, -48, -20, -30, -36, 34, -4, 0, 0],
  study: Pose = [-2, 2, 72, 148, -30, 40, -24, -34, 28, -4, 0, 0],
  wind: Pose = [-26, -14, 190, 236, -60, -20, -34, -44, 36, -6, 0, 0],
  lash: Pose = [38, -14, 88, 76, -70, -40, -42, -58, 58, -4, 0, 0],
  roar: Pose = [-24, -40, 118, 196, -112, -190, -34, -28, 34, 2, 0, 0],
  /** Hand over his shoulder, as far down his back as it goes. */
  itch = (k: number): Pose => [
    12 + k * 3,
    16 - k * 6,
    170 + k * 6,
    316 + k * 14,
    6,
    40,
    -22,
    -36,
    26,
    -8,
    0,
    0,
  ],
  // the victim, before and after
  hung: Pose = [4, -26, 150, 200, -140, -190, 20, -34, -8, -44, 0, 0],
  kicking: Pose = [-4, -30, 128, 190, -120, -176, -24, -70, 46, -10, 0, 0],
  still: Pose = [-2, 0, 14, 8, -12, 6, 10, -6, -10, -16, 0, 0],
  pat: Pose = [8, 0, 130, 196, 20, 70, 14, -10, -12, -24, 0, 0],
  patpat: Pose = [-6, 0, 60, 110, 140, 200, 10, -10, -10, -20, 0, 0],
  grope: Pose = [22, 0, 96, 84, 70, 96, 26, -8, -22, -34, 0, 0],
  buckle: Pose = [26, 0, 20, 30, -10, 10, 60, -48, 22, -70, 0, 0],
  // dinner
  open: Pose = [-26, -46, 158, 184, 146, 176, ...legs, 0, 0],
  stuff: Pose = [-16, -42, 132, 176, 122, 168, ...legs, 0, 0],
  full: Pose = [-18, -6, 34, 78, -20, 60, -24, -14, 24, 0, 0, 0],
  queasy: Pose = [22, 10, 40, 96, 26, 88, -20, -36, 30, -12, 0, 0],
  burp: Pose = [30, -34, -60, -30, -80, -50, -40, -56, 52, -6, 0, 0],
  /** Playing the bone, and swaying along. */
  play = (k: number): Pose => [
    2 + k * 7,
    8 - k * 6,
    30,
    128 + k * 4,
    -4,
    122 + k * 5,
    -18,
    -26,
    22,
    -2,
    0,
    0,
  ];

const backboneCut = (P: Record<string, Pose>): Cut => {
  const strains: Cues = times(PULLS, (q, i) => {
    // skin first, then the joints of the neck, one by one
    give(q, neck(q.foe), 0.25 + i * 0.17, [
      ['stretch', 0.6 + i * 0.1],
      ['pop', 0.4 + i * 0.15, 0.02],
      ...(i > 2 ? [['rip', 0.3 + i * 0.1] as Layer] : []),
    ]);
    q.foe.warp.tall = 1.02 + i * 0.025;
    if (i === 0) q.cry('foe', 'scream');
    if (i === 2) q.cry('foe', 'choke');
  });
  return {
    dye: [0.62, 0.5, 0.78],
    wash: 0.55,
    kal: 0,
    act: {
      poses: [
        [20, clinch, 0.3],
        [30, [30, -10, 30, 100, 96, 110, ...CROUCH, 0, 0], 0.7],
        [44, prise, 0.4],
        ...PULLS.flatMap((at, i): [number, Pose, number][] => [
          [at, prise, 0.3],
          [(PULLS[i + 1] ?? RIP) - 4, prised, 0.75],
        ]),
        [RIP - 1, prise, 0.5],
        [116, prize, 0.75],
        [158, study, 0.12],
        [CRACK - 5, wind, 0.3],
        [CRACK + 16, lash, 0.85],
        [DROP + 8, prize, 0.14],
        [252, study, 0.2],
        // now that he has it anyway
        ...Array.from({ length: 7 }, (_, i): [number, Pose, number] => [260 + i * 7, itch(i % 2), 0.34]),
        [330, roar, 0.16],
      ],
      faces: [
        [40, 'smug'],
        [RIP + 14, 'strain'],
        [158, 'smug'],
        [CRACK + 18, 'rage'],
        [252, 'smug'],
        [302, 'yawn'],
        [330, 'rage'],
      ],
      foeFaces: [
        [24, 'cool'],
        [46, 'hurt'],
        [RIP, 'terror'],
        [120, 'terror'],
        [330, 'dead'],
      ],
      foe: [
        [32, [20, 20, 20, 60, 10, 50, 14, -10, -14, -34, 0, 0], 0.5],
        ...Array.from({ length: 9 }, (_, i): [number, Pose, number] => [
          38 + i * 6,
          i % 2 ? hung : kicking,
          0.4,
        ]),
        [118, still, 0.5],
        [136, pat, 0.2],
        [148, patpat, 0.3],
        [160, pat, 0.35],
        [200, grope, 0.14],
        [218, buckle, 0.2],
        [330, FLOORED, 0.3],
      ],
      grips: [[0, RIP, 'neck', 'both']],
      shots: [
        { at: 0, zoom: 1.2, orbit: -0.35, on: 0.5, h: 220, to: { zoom: 1.45, orbit: -0.1 } },
        // up with them, from the floor
        {
          at: 24,
          zoom: 1.25,
          orbit: 0.45,
          on: 0.6,
          h: 260,
          rise: -230,
          cut: true,
          to: { orbit: 0.2, h: 300 },
        },
        // the face, as it dawns on them
        {
          at: 48,
          zoom: 3.2,
          orbit: -0.42,
          on: 0.8,
          look: 'head',
          cut: true,
          ease: 0.3,
          to: { zoom: 3.8, orbit: -0.3, roll: 0.1 },
        },
        {
          at: 68,
          zoom: 2.4,
          orbit: 0.35,
          on: 0.6,
          look: 'head',
          h: -40,
          cut: true,
          ease: 0.4,
          to: { zoom: 2.5, orbit: -0.25 },
        },
        { at: RIP - 3, zoom: 1.05, orbit: 0.1, on: 0.4, h: 290, rise: -120, cut: true, ease: 0.4 },
        // face to face with what he took
        {
          at: 116,
          zoom: 2.1,
          orbit: 0.3,
          on: 0,
          look: 'hand',
          cut: true,
          ease: 0.25,
          to: { zoom: 2.5, orbit: 0.05 },
        },
        // and the rest of them, looking for it
        { at: 138, zoom: 1.55, orbit: -0.3, on: 1, h: 210, cut: true, to: { orbit: 0.25, zoom: 1.75 } },
        { at: CRACK - 8, zoom: 1.2, orbit: 0.25, on: 0.5, h: 230, cut: true, ease: 0.3 },
        { at: 206, zoom: 1.3, orbit: -0.15, on: 0.9, h: 150, rise: -110, ease: 0.12 },
        {
          at: 251,
          zoom: 1.75,
          orbit: 0.4,
          on: 0,
          h: 270,
          rise: -60,
          cut: true,
          to: { orbit: 0.15, zoom: 2.1 },
        },
      ],
      cues: [
        [
          10,
          (q) =>
            q.snd.play([
              ['grab', 0.9],
              ['cloth', 0.5, 0.04],
            ]),
        ],
        [26, (q) => (q.hang(), q.snd.play([['heave', 0.5]]), q.cry('foe', 'choke'))],
        ...strains,
        snaps(PULLS[2], 'spine', { way: { x: 0, y: -1 } }),
        build(48, RIP),
        [
          RIP,
          (q) => {
            const at = neck(q.foe);
            q.foe.warp.head = 0;
            q.foe.warp.tall = 1;
            q.cry('foe', null);
            q.blow(
              'bone',
              1,
              [
                ['pop', 1],
                ['spine', 1],
                ['rip', 0.8],
                ['sub', 1],
                ['splat', 0.8, 0.06],
              ],
              at,
            );
            erupt(q, at);
            q.fx.gore.spill(at.x, at.y, q.dir, 5, 1.1, ['meat', 'strip', 'tooth', 'bone', 'meat']);
          },
        ],
        [
          RIP + 9,
          (q) => {
            q.snd.play([
              ['fall', 0.8],
              ['squish', 0.5, 0.02],
            ]);
            thump(q, q.gut.x, 0.3);
          },
        ],
        // it goes on pumping, for as long as there is anything to pump
        ...times([RIP + 20, 150, 190], (q, i) => q.snd.play([['gush', 0.5 - i * 0.12]])),
        ...times([122, 140], (q) => q.snd.beat()),
        // patting where it was
        ...times([136, 148, 160], (q) => q.snd.play([['squish', 0.55]])),
        [
          CRACK,
          (q) => {
            // with their own spine
            q.blow('bone', 0.85, [
              ['lash', 1],
              ['spine', 0.7],
              ['cleave', 0.6],
              ['thud', 0.8],
              ['squish', 0.8, 0.04],
            ]);
            q.fx.slash(q.gut.x, q.gut.y, 0.5, 330, '#ff1f4b', 20);
            q.fx.gutSpill(q.gut.x, q.gut.y, q.dir, 3);
            q.wound(q.gut, 1, true);
            q.wave(q.gut, 1);
          },
        ],
        [
          DROP,
          (q) => {
            q.blow(
              'blunt',
              0.45,
              [
                ['fall', 1],
                ['crack', 0.4, 0.02],
                ['squish', 0.8, 0.03],
              ],
              { x: q.gut.x, y: -20 },
            );
            thump(q, q.gut.x, 0.6);
          },
        ],
        ...times([260, 274, 288], (q) =>
          q.snd.play([
            ['spine', 0.45],
            ['saw', 0.2, 0.03],
          ]),
        ),
        [266, (q) => q.cry('own', 'grunt')],
        [303, (q) => q.cry('own', 'yell')],
      ],
    },
    each(q, n) {
      // a neck goes on pumping for as long as there is anything to pump
      if (n < RIP || n > DROP + 40) return;
      const at = neck(q.foe),
        beat = Math.max(0, Math.sin((n - RIP) * 0.21)) * (1 - ramp(n, 200, DROP + 40) * 0.8);
      if (beat > 0.3)
        q.fx.blood(at.x, at.y, n % 4 < 2 ? 1 : -1, Math.round(beat * 9), 0.55 + beat * 0.5, 0.7);
    },
    draw(c, { own, foe, n, t }) {
      if (n < RIP) return;
      stump(c, foe);
      const { h1, e1 } = own.j,
        whip = n > CRACK - 6 && n < CRACK + 18,
        out = Math.atan2(h1.x - e1.x, h1.y - e1.y),
        swing = Math.sin(t * 0.11) * (0.05 + 0.12 * (1 - ramp(n, RIP, 150))),
        hand = { x: h1.x, y: h1.y - 4 };
      if (foe.look.actor) {
        // held up by the hair, with all of it hanging from there
        const itchy = n > 254 && n < 302;
        if (itchy) {
          // down his back, and up again
          const back = { x: hand.x - own.face * 6, y: hand.y - 8, z: -34 };
          backbone(c, back, -own.face * 0.12, 13, own.face * 0.02 * Math.sin(n * 0.45), 0.95);
          severed(c, foe, { ...hand, y: hand.y - 34, z: 6 }, own.face * 0.3, 1.02, own.face);
          return;
        }
        const a = whip ? out : swing * 1.5,
          down = (d: number) => ({ x: hand.x + Math.sin(a) * d, y: hand.y + Math.cos(a) * d, z: 58 });
        backbone(
          c,
          down(74),
          a,
          whip ? 19 : 14,
          whip ? own.face * 0.05 * Math.sin((n - CRACK) * 0.5) : swing,
        );
        severed(c, foe, down(34), -a, 1.02, -own.face);
        return;
      }
      if (whip) backbone(c, hand, out, 21, own.face * 0.05 * Math.sin((n - CRACK) * 0.5), 1.05);
      else backbone(c, { x: hand.x, y: hand.y + 34 }, swing * 2, 15, swing);
      severed(c, foe, { x: hand.x, y: hand.y + (whip ? 0 : 12) }, whip ? 0.4 : swing * 1.5, 1.02, -own.face);
    },
  };
  void P;
};

const helping = (P: Record<string, Pose>): Cut => ({
  dye: [0.62, 0.5, 0.78],
  wash: 0.55,
  kal: 0,
  act: {
    poses: [
      [18, clinch, 0.3],
      [HEAVES[0] - 3, open, 0.25],
      ...HEAVES.flatMap((at): [number, Pose, number][] => [
        [at, open, 0.35],
        [at + 7, stuff, 0.6],
      ]),
      [GULP + 10, stuff, 0.5],
      [RUMBLES[0] - 6, full, 0.12],
      ...RUMBLES.flatMap((at): [number, Pose, number][] => [
        [at, full, 0.2],
        [at + 7, queasy, 0.4],
      ]),
      [BURP - 2, [-30, -30, 10, 60, -10, 50, -34, -30, 34, -4, 0, 0], 0.3],
      [BURP + 26, burp, 0.7],
      [254, full, 0.12],
      ...Array.from({ length: 5 }, (_, i): [number, Pose, number] => [256 + i * 14, play(i % 2), 0.12]),
      // what was that?
      [SOUR + 4, [-10, 18, 34, 112, 10, 40, -18, -26, 22, -2, 0, 0], 0.4],
      [SOUR + 18, [-14, -28, 20, 60, -20, 40, -18, -26, 22, -2, 0, 0], 0.16],
    ],
    faces: [
      [HEAVES[0] - 4, 'smug'],
      [GULP + 8, 'rage'],
      [RUMBLES[0], 'smug'],
      ...RUMBLES.flatMap((at): [number, Expr][] => [
        [at, 'cool'],
        [at + 9, 'hurt'],
      ]),
      [BURP - 1, 'terror'],
      [BURP + 26, 'rage'],
      // eyes shut: it is a sad one
      [TUNE - 8, 'asleep'],
      [SOUR + 2, 'terror'],
      [SOUR + 18, 'smug'],
    ],
    foeFaces: [
      [16, 'hurt'],
      // they can see where this is going
      [330, 'terror'],
    ],
    foe: [
      [20, LIMP, 0.3],
      ...Array.from({ length: 14 }, (_, i): [number, Pose, number] => [
        26 + i * 6,
        i % 2 ? hung : kicking,
        0.45,
      ]),
    ],
    grips: [[0, HEAVES[0], 'waist', 'both']],
    shots: [
      { at: 0, zoom: 1.2, orbit: 0.35, on: 0.5, h: 220, to: { orbit: 0.1, zoom: 1.05, h: 280 } },
      // their face, upside down, on the way up
      {
        at: 22,
        zoom: 3,
        orbit: -0.4,
        on: 1,
        look: 'head',
        cut: true,
        ease: 0.6,
        to: { zoom: 3.5, roll: 0.12 },
      },
      { at: 38, zoom: 1, orbit: -0.35, on: 0.3, h: 360, rise: -260, cut: true, to: { h: 400, orbit: -0.15 } },
      // the last thing they see
      {
        at: HEAVES[0] - 2,
        zoom: 2.4,
        orbit: 0.45,
        on: 0,
        look: 'head',
        h: 26,
        cut: true,
        ease: 0.4,
        to: { zoom: 2.9, orbit: 0.15 },
      },
      {
        at: HEAVES[2] - 2,
        zoom: 1.5,
        orbit: 0.6,
        on: 0,
        look: 'head',
        h: 70,
        rise: 90,
        cut: true,
        ease: 0.3,
        to: { zoom: 1.8 },
      },
      {
        at: GULP + 14,
        zoom: 1.9,
        orbit: 0.3,
        on: 0,
        look: 'belly',
        cut: true,
        ease: 0.2,
        to: { zoom: 2.2, orbit: -0.2 },
      },
      {
        at: 158,
        zoom: 2.4,
        orbit: 0.62,
        on: 0,
        look: 'head',
        // he is bent over it
        rise: -90,
        cut: true,
        ease: 0.3,
        to: { zoom: 2.7, roll: 0.08 },
      },
      { at: BURP - 8, zoom: 1.05, orbit: 0.2, on: 0, ahead: 190, h: 200, rise: -60, cut: true, ease: 0.3 },
      {
        at: 254,
        zoom: 2.3,
        orbit: 0.6,
        on: 0,
        look: 'head',
        h: -22,
        ahead: 26,
        cut: true,
        ease: 0.03,
        to: { zoom: 2.7, orbit: 0.45 },
      },
      {
        at: SOUR + 16,
        zoom: 1.2,
        orbit: 0.3,
        on: 0,
        ahead: 130,
        h: 200,
        rise: -130,
        cut: true,
        to: { orbit: 0.1 },
      },
    ],
    cues: [
      [10, (q) => q.snd.play([['grab', 0.9]])],
      [
        22,
        (q) => {
          q.snd.play([
            ['heave', 0.7],
            ['cloth', 0.5],
          ]);
          q.cry('foe', 'plea');
        },
      ],
      ...times(HEAVES, (q, i) => {
        const at = q.own.j.head;
        q.blow(
          'bone',
          0.42 + i * 0.08,
          [
            [i % 2 ? 'crunch' : 'chew', 1],
            ['squish', 0.7],
            ['snap', 0.3 + i * 0.15, 0.03],
            ['gulp', 0.6, 0.1],
          ],
          at,
        );
        if (!i) q.cry('foe', 'scream');
        if (i === 1) q.cry('foe', 'muffled');
        for (const s of [1, -1]) q.fx.blood(at.x, at.y - 20, s, 16 + i * 5, 0.7, 2);
        q.fx.gore.spill(at.x, at.y - 20, q.dir, 1 + i, 0.9, ['strip', 'meat', 'bone']);
      }),
      build(54, GULP),
      [
        GULP,
        (q) => {
          q.cry('foe', null);
          q.blow(
            'flesh',
            0.92,
            [
              ['gulp', 1],
              ['slurp', 0.9],
              ['crunch', 0.8, 0.02],
              ['sub', 0.9],
            ],
            q.own.j.head,
          );
          erupt(q, q.own.j.head, 0.6);
        },
      ],
      [GULP + 18, (q) => q.snd.hush(1.6)],
      [124, (q) => q.snd.beat()],
      ...times(RUMBLES, (q, i) => {
        // somebody is not going quietly
        q.blow(
          'flesh',
          0.2 + i * 0.05,
          [
            ['gulp', 0.6],
            ['stretch', 0.35 + i * 0.1],
            ['thud', 0.6],
          ],
          q.own.j.hip,
        );
        if (i === 0 || i === 2) q.cry('foe', 'muffled');
        q.fx.ring(q.own.j.hip.x, q.own.j.hip.y - 40, 90 + i * 20, '#ff8a1f');
      }),
      [RUMBLES[3], (q) => q.cry('own', 'choke')],
      [RUMBLES[3] + 8, (q) => (q.cry('foe', null), q.snd.hush(0.2))],
      [
        BURP,
        (q) => {
          const { x, y } = q.own.j.head,
            at = { x: x + q.dir * 30, y };
          q.cry('own', 'burp');
          q.blow(
            'flesh',
            0.92,
            [
              ['splat', 1],
              ['gush', 1],
              ['sub', 0.9],
            ],
            at,
          );
          q.fx.burst(at.x, at.y, q.dir, 420);
          q.fx.blood(at.x, at.y, q.dir, 80, 1.5, 1.2);
          q.fx.gore.spill(at.x, at.y, q.dir, 12, 1.7, [
            'bone',
            'ribs',
            'spine',
            'jaw',
            'bone',
            'eye',
            'tooth',
            'meat',
            'bone',
            'eye',
            'tooth',
            'strip',
          ]);
          q.fx.splatLens(9, 1.2);
          q.wave(at, 1.8);
          q.shake(26);
        },
      ],
      // the big ones, landing: the skull, and then the rest of it
      ...times([BURP + 34, BURP + 42], (q, i) => {
        const x = q.own.j.hip.x + q.dir * (360 + i * 20);
        q.blow('bone', 0.3, [[i ? 'snap' : 'skull', 0.9]], { x, y: -26 });
        thump(q, x, 0.1);
      }),
      [TUNE - 12, (q) => q.snd.hush(1.2)],
      [TUNE, (q) => q.snd.play([['flute', 0.85]])],
      [SOUR + 18, (q) => q.cry('own', 'laugh')],
    ],
  },
  each(q, n) {
    const { own, foe } = q,
      kick = RUMBLES.reduce(
        (k, at) => k + (n >= at && n < at + 12 ? Math.sin(((n - at) / 12) * Math.PI) : 0),
        0,
      ),
      full = ramp(n, GULP, GULP + 16) * (1 - ramp(n, BURP, BURP + 10) * 0.9);
    // each heave has less of them left to swallow
    foe.warp.tall = 1 - ramp(n, HEAVES[0], GULP) * 0.72;
    foe.warp.wide = 1 - ramp(n, HEAVES[0], GULP) * 0.5;
    own.warp.wide = 1 + full * 0.42 + kick * 0.16;
    own.warp.tall = 1 - full * 0.05 + kick * 0.03;
  },
  // their skull, still looking surprised
  set({ own, n, dir }): Placed[] {
    if (n < BURP) return [];
    // one of them never got as far as the floor. From his lips, through one hand and into the other
    const lips = { x: own.j.head.x + dir * 27, y: own.j.head.y + 17 },
      far = palm(own, true),
      hold = between(palm(own), far, 0.6),
      long = Math.hypot(hold.x - lips.x, hold.y - lips.y) || 1,
      way = { x: (hold.x - lips.x) / long, y: (hold.y - lips.y) / long },
      stick: Placed[] =
        n < 250
          ? []
          : n > SOUR + 3
            ? [{ id: 'bone', ...palm(own), s: 1.05, rz: dir * -0.5 }] // he has a look at it
            : [
                {
                  id: 'bone',
                  x: lips.x + way.x * 36,
                  y: lips.y + way.y * 36,
                  z: 0,
                  s: 1.05,
                  rz: Math.atan2(-way.x, -way.y),
                },
              ];
    const x0 = own.j.hip.x + dir * 60,
      k = n - BURP;
    return stick.concat(
      (
        [
          ['skull', 300, 34, 60, 1.25, 26],
          ['bone', 380, 42, 10, 1.1, 8],
          ['bone', 210, 37, 100, 1, 8],
          ['bone', 455, 48, 70, 1.2, 8],
          ['bone', 260, 30, -50, 1, 8],
        ] as const
      ).map(([id, far, fly, z, s, low], i) => {
        const q = Math.min(1, k / fly);
        return {
          id,
          x: x0 + dir * far * q,
          y: -(300 * (1 - q) + 520 * q * (1 - q)) - low * q,
          z: z * q,
          s,
          rz: i ? 1.5 * i + q * 9 : -0.25 - (1 - q) * 9,
          // it ends up looking at whoever is watching
          ry: i ? i : -Math.PI / 2 - dir * 0.45,
        };
      }),
    );
  },
});

export const cuts: Cuts = (_, P) => ({
  first: {
    dye: [1.25, 0.4, 0.2],
    wash: 0.35,
    kal: 0.5,
    // what everyone fights over at dinner
    set({ own, n }): Placed[] {
      if (n < 186) return [];
      const a = palm(own),
        b = palm(own, true),
        mid = between(a, b, 0.5),
        z = (a.z + b.z) / 2;
      if (n < WISHED)
        return [
          {
            id: 'wishbone',
            x: mid.x,
            y: mid.y - 34,
            z,
            s: Math.max(0.55, Math.hypot(a.x - b.x, a.z - b.z) / 68),
            ry: Math.atan2(a.z - b.z, a.x - b.x) * -1,
          },
        ];
      return [
        { id: 'wishLong', ...a, rz: own.face * 0.2, s: 0.8 },
        ...(n < WISHED + 40
          ? [
              {
                id: 'wishShort' as const,
                x: b.x,
                y: b.y + ramp(n, WISHED + 12, WISHED + 40) * 90,
                z: b.z,
                s: 0.8,
              },
            ]
          : []),
      ];
    },
    act: {
      poses: [],
      faces: [
        [40, 'smug'],
        [134, 'strain'],
        [172, 'rage'],
        [206, 'smug'],
        // with all his heart
        [WISHED - 2, 'asleep'],
        [WISHED + 12, 'terror'],
        [340, 'rage'],
      ],
      foeFaces: [
        [24, 'cool'],
        [50, 'hurt'],
        [140, 'terror'],
      ],
      shots: [
        { at: 0, zoom: 1.2, orbit: -0.35, on: 0.5, h: 220, to: { zoom: 1.4, orbit: -0.15 } },
        {
          at: 24,
          zoom: 1.05,
          orbit: 0.35,
          on: 0.3,
          h: 330,
          rise: -260,
          cut: true,
          to: { h: 390, orbit: 0.1 },
        },
        {
          at: 78,
          zoom: 2.3,
          orbit: 0.4,
          on: 1,
          look: 'belly',
          cut: true,
          ease: 0.3,
          to: { zoom: 2.8, orbit: 0.2, roll: 0.08 },
        },
        // from one face to the other
        {
          at: 96,
          zoom: 3.2,
          orbit: -0.4,
          on: 1,
          look: 'head',
          cut: true,
          ease: 0.5,
          to: { zoom: 3.8, roll: -0.08 },
        },
        {
          at: 116,
          zoom: 2.7,
          orbit: 0.4,
          on: 0,
          look: 'head',
          h: -8,
          cut: true,
          ease: 0.5,
          to: { zoom: 3.2 },
        },
        { at: 134, zoom: 0.98, orbit: 0, on: 0.5, h: 320, rise: -80, cut: true, ease: 0.3 },
        {
          at: WISHES,
          zoom: 1.5,
          orbit: 0.35,
          on: 0,
          h: 220,
          rise: -120,
          cut: true,
          to: { orbit: 0.2, zoom: 1.9 },
        },
        // eyes shut, lips moving
        {
          at: 216,
          zoom: 2.5,
          orbit: 0.7,
          on: 0,
          look: 'head',
          h: -26,
          ahead: 26,
          cut: true,
          ease: 0.5,
          to: { zoom: 2.9, orbit: 0.6 },
        },
        {
          at: WISHED + 16,
          zoom: 1.5,
          orbit: 0.3,
          on: 0,
          h: 240,
          rise: -170,
          cut: true,
          to: { orbit: 0, zoom: 1.7 },
        },
      ],
      cues: [
        [
          24,
          (q) => {
            q.blow('blunt', 0.45, [
              ['grab', 1],
              ['thud', 0.8],
              ['cloth', 0.6, 0.05],
            ]);
            q.cry('foe', 'grunt');
          },
        ],
        [
          40,
          (q) =>
            q.snd.play([
              ['heave', 0.6],
              ['cloth', 0.4],
            ]),
        ],
        [54, (q) => q.cry('foe', 'plea')],
        ...times(
          Array.from({ length: 11 }, (_, i) => 78 + i * 6),
          (q, i) => {
            const { hip } = q.foe.j;
            q.blow(
              i < 5 ? 'flesh' : 'bone',
              0.2 + i * 0.03,
              [
                [i % 2 ? 'grind' : 'stretch', 0.5 + i * 0.05],
                ...(i > 3 ? [['pop', 0.3 + i * 0.06, 0.02] as Layer] : []),
                ...(i > 7 ? [['rip', 0.5] as Layer] : []),
              ],
              hip,
            );
            if (!i) q.cry('foe', 'scream');
            if (i === 5) q.cry('foe', 'shriek');
          },
        ),
        snaps(90, 'spine'),
        [110, (q) => q.hang()],
        build(96, 140),
        [
          140,
          (q) =>
            q.blow('flesh', 1, [
              ['snap', 1],
              ['rip', 1],
              ['sub', 1],
              ['crunch', 0.8, 0.02],
              ['splat', 1, 0.07],
            ]),
        ],
        [150, (q) => q.snd.play([['gush', 0.7]])],
        [186, (q) => q.snd.play([['squish', 0.5]])],
        [212, (q) => q.snd.hush(0.5)],
        [
          WISHED,
          (q) =>
            q.snd.play([
              ['snap', 0.9],
              ['click', 0.5, 0.02],
            ]),
        ],
        [WISHED + 24, (q) => q.cry('own', 'laugh')],
        [WISHED + 40, (q) => q.cry('own', 'yell')],
      ],
    },
  },
  second: backboneCut(P),
  secret: helping(P),
});
