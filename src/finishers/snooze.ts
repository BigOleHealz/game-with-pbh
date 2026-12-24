// BEDTIME: he orders a bed. It comes from a long way up.
// SLEEPING BAG: they are warm, they are the right size, and they have a zip now.
import type { Encore, Fatality } from '../moves.ts';
import { CROUCH, type Pose } from '../poses.ts';
import type { Layer } from '../audio.ts';
import { between, build, FLOORED, LIMP, snore, STANCE, type Cut, snaps } from '../ultimates/show.ts';
import type { Placed } from '../world/props.ts';
import type { Cuts } from './index.ts';
import { erupt, guts, neck, organ, ramp, thump, times, wound } from './kit.ts';

const LANDS = 78,
  HOPS = [132, 150, 168],
  TUCKED = 192,
  /** The top of the covers. */
  TOP = -146;
const DOWN = 30,
  ZIP = [54, 92],
  SCOOPS = [108, 120, 131, 141],
  IN = 176;

export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'BEDTIME',
    room: [300, 300],
    own: [
      { at: 0, x: -112 },
      { at: 16, x: -112 },
      { at: 44, x: -285 },
      { at: 112, x: -285 },
      { at: 122, x: -120, y: -330 },
      { at: HOPS[0], x: 40, y: TOP, slam: true },
      { at: 141, x: 60, y: TOP - 190 },
      { at: HOPS[1], x: 30, y: TOP, slam: true },
      { at: 159, x: 20, y: TOP - 230 },
      { at: HOPS[2], x: 40, y: TOP, slam: true },
      { at: 179, x: 30, y: TOP - 120 },
      { at: TUCKED, x: -20, y: TOP + 20, slam: true },
    ],
    foe: [{ at: 0, x: 0 }],
    hits: [],
    kill: { at: LANDS, style: 'flat', stop: 18 },
    end: 318,
    stay: true,
  },
  secret: {
    name: 'SLEEPING BAG',
    room: [260, 260],
    own: [
      { at: 0, x: -104 },
      { at: 20, x: -96 },
      { at: 46, x: -34 },
      { at: 150, x: -34 },
      { at: 164, x: 60, y: -120 },
      { at: IN, x: 92, y: -44, slam: true },
    ],
    foe: [
      { at: 0, x: 0 },
      { at: 16, x: 0 },
      { at: DOWN, x: 40, rot: -90, slam: true },
    ],
    hits: [{ at: 16, dmg: 4, y: -270, gore: 2, kind: 'blunt', stop: 5 }],
    kill: { at: ZIP[1], style: 'stays', stop: 10 },
    end: 318,
    stay: true,
  },
};

const slump: Pose = [10, 30, -4, 6, 8, 16, -12, -22, 14, -4, 0, 0],
  yawn: Pose = [-12, -34, 60, 170, 146, 222, -12, -10, 12, 2, 0, 0],
  order: Pose = [-6, -30, 158, 172, 10, 40, -14, -14, 16, 2, 0, 0],
  wait: Pose = [-2, 6, 30, 100, 34, 104, -12, -14, 16, -2, 0, 0],
  leap: Pose = [16, -10, 150, 170, 140, 160, 50, -50, 70, -30, 0, 0],
  bounce: Pose = [-4, -20, 160, 180, 150, 170, 40, -40, 50, -50, 0, 0],
  land: Pose = [20, 4, 60, 90, 60, 90, ...CROUCH, 0, 0],
  /** On his back, one hand behind his head. */
  asleep: Pose = [-4, 16, 172, 250, 14, 24, 12, -10, 46, -40, -88, 0],
  shove: Pose = [30, -6, 92, 88, 84, 90, ...STANCE, 0, 0],
  kneel: Pose = [44, 10, 40, 30, 30, 50, ...CROUCH, 0, 0],
  tug: Pose = [30, 6, 10, 60, 30, 50, ...CROUCH, 0, 0],
  dig: Pose = [60, 16, 30, 14, 34, 20, ...CROUCH, 0, 0],
  toss: Pose = [-10, -10, -120, -160, -100, -140, ...CROUCH, 0, 0],
  nodding: Pose = [4, 24, 120, 220, 10, 40, ...CROUCH, 0, 0];

const bedtime: Cut = {
  dye: [0.6, 0.55, 1.05],
  wash: 0.6,
  kal: 0,
  act: {
    poses: [
      [18, yawn, 0.16],
      [44, slump, 0.12],
      [LANDS - 10, order, 0.2],
      [LANDS + 24, wait, 0.2],
      [112, yawn, 0.14],
      [HOPS[0] - 2, leap, 0.35],
      ...HOPS.flatMap((at): [number, Pose, number][] => [
        [at + 3, land, 0.6],
        [at + 14, bounce, 0.4],
      ]),
      [340, asleep, 0.3],
    ],
    foe: [
      [52, LIMP, 0.2],
      [LANDS, [-24, -54, 60, 100, 70, 120, 14, -6, -16, -34, 0, 0], 0.2],
    ],
    faces: [
      [20, 'yawn'],
      [100, 'cool'],
      [114, 'yawn'],
      [TUCKED - 6, 'smug'],
      [9999, 'asleep'],
    ],
    shots: [
      { at: 0, zoom: 1.7, orbit: 0.35, on: 0, h: 260, to: { zoom: 1.9, orbit: 0.15 } },
      { at: 24, zoom: 1.1, orbit: -0.3, on: 0.5, h: 210, cut: true, to: { orbit: -0.1 } },
      // up there
      { at: 50, zoom: 1.2, orbit: 0.3, on: 1, h: 420, rise: -380, cut: true, to: { h: 520, zoom: 1.3 } },
      {
        at: LANDS - 14,
        zoom: 2.2,
        orbit: 0.35,
        on: 1,
        look: 'head',
        cut: true,
        ease: 0.3,
        to: { zoom: 2.5 },
      },
      { at: LANDS - 3, zoom: 1.05, orbit: 0.2, on: 0.8, h: 180, rise: -90, cut: true, ease: 0.4 },
      {
        at: 108,
        zoom: 1.1,
        orbit: -0.35,
        on: 0.7,
        h: 230,
        rise: 90,
        cut: true,
        to: { orbit: 0.05, zoom: 1.2 },
      },
      {
        at: HOPS[1] - 5,
        zoom: 1.12,
        orbit: 0.4,
        on: 1,
        h: 230,
        rise: -150,
        cut: true,
        to: { orbit: 0.2, zoom: 1.2 },
      },
      {
        at: 186,
        zoom: 1.35,
        orbit: 0.4,
        on: 0.5,
        h: 150,
        rise: 130,
        cut: true,
        to: { orbit: 0.1, zoom: 1.6 },
      },
      {
        at: 250,
        zoom: 1.6,
        orbit: -0.2,
        on: 0.6,
        h: 150,
        rise: 30,
        cut: true,
        to: { zoom: 1.3, orbit: 0.1 },
      },
    ],
    cues: [
      [10, (q) => q.cry('own', 'grunt')],
      [48, (q) => q.snd.whistle()],
      [52, (q) => (q.snd.drop(0.45), q.cry('foe', 'gasp'))],
      [LANDS - 12, (q) => q.cry('foe', 'scream')],
      [
        LANDS,
        (q) => {
          const x = q.foe.j.hip.x;
          q.cry('foe', null);
          q.blow(
            'stone',
            1,
            [
              ['shatter', 0.8],
              ['springs', 1],
              ['crunch', 1],
              ['sub', 1],
              ['splat', 1, 0.04],
            ],
            { x, y: -20 },
          );
          for (const s of [1, -1]) {
            // out from under both ends
            q.fx.burst(x + s * 230, -24, s, 420);
            q.fx.blood(x + s * 230, -24, s, 90, 1.6, 0.7);
            q.fx.gore.spill(x + s * 230, -24, s, 8, 1.5, [
              'eye',
              'liver',
              'strip',
              'tooth',
              'ribs',
              'meat',
              'kidney',
              'spine',
            ]);
            q.fx.gutSpill(x + s * 220, -20, s, 2);
          }
          q.fx.splatLens(9, 1.3);
          thump(q, x, 1);
          q.wave({ x, y: -60 }, 2);
        },
      ],
      [96, (q) => q.snd.hush(0.6)],
      ...times(HOPS, (q, i) => {
        const x = q.foe.j.hip.x;
        q.blow(
          'flesh',
          0.4 + i * 0.08,
          [
            ['springs', 1],
            ['cloth', 0.5],
            [(['crunch', 'pop', 'skull'] as const)[i], 0.7, 0.01],
            ['squish', 1, 0.03],
          ],
          { x, y: -20 },
        );
        for (const s of [1, -1]) {
          q.fx.blood(x + s * 235, -20, s, 34, 1.1, 0.8);
          q.fx.gore.spill(x + s * 235, -20, s, 3, 1.1, ['meat', 'strip', 'eye', 'tooth', 'kidney']);
        }
        thump(q, x, 0.35 + i * 0.12);
      }),
      [
        TUCKED,
        (q) =>
          q.blow('cloth', 0.8, [
            ['cloth', 1],
            ['springs', 0.6],
            ['wet', 0.4, 0.05],
          ]),
      ],
      [TUCKED + 10, (q) => q.snd.play([['cloth', 0.7]])],
      ...times([214, 262, 306], (q) => q.snd.snore()),
    ],
  },
  set({ foe, n }): Placed[] {
    if (n < 50) return [];
    const k = Math.min(1, (n - 50) / (LANDS - 50)),
      bump = [LANDS, ...HOPS].reduce(
        (h, at) => h + (n > at && n < at + 12 ? Math.sin(((n - at) / 12) * Math.PI) * 16 : 0),
        0,
      );
    return [{ id: 'bed', x: foe.j.hip.x, y: -(1 - k * k) * 1700 - bump, rz: (1 - k) * 0.5, z: 0 }];
  },
  draw(c, { own, n, t }) {
    if (n > TUCKED + 8) snore(c, own.j.head, t);
  },
};

const zipped = (n: number) => Math.min(1, Math.max(0, (n - ZIP[0]) / (ZIP[1] - ZIP[0])));

const sleepingBag: Cut = {
  dye: [0.62, 0.5, 1.05],
  wash: 0.6,
  kal: 0,
  act: {
    poses: [
      [12, slump, 0.2],
      [26, shove, 0.7],
      [48, slump, 0.16],
      [ZIP[0], kneel, 0.25],
      [ZIP[1] + 4, tug, 0.06],
      ...SCOOPS.flatMap((at): [number, Pose, number][] => [
        [at - 3, dig, 0.45],
        [at + 5, toss, 0.7],
      ]),
      [156, nodding, 0.16],
      [IN - 6, leap, 0.25],
      [340, asleep, 0.35],
    ],
    foe: [
      [18, LIMP, 0.3],
      [ZIP[0], FLOORED, 0.3],
      ...Array.from({ length: 5 }, (_, i): [number, Pose, number] => [
        ZIP[0] + 8 + i * 8,
        i % 2 ? FLOORED : [-14, -40, 110, 140, 60, 100, 50, -30, -10, -40, 0, 0],
        0.35,
      ]),
      [340, FLOORED, 0.2],
    ],
    faces: [
      [14, 'yawn'],
      [ZIP[0], 'cool'],
      [150, 'strain'],
      [IN, 'yawn'],
      [9999, 'asleep'],
    ],
    shots: [
      { at: 0, zoom: 1.3, orbit: -0.3, on: 0.4, h: 220, to: { zoom: 1.5, orbit: -0.05 } },
      { at: 32, zoom: 1.45, orbit: 0.35, on: 0.5, h: 130, rise: 60, cut: true, to: { zoom: 1.6 } },
      {
        at: ZIP[0] - 3,
        zoom: 2.2,
        orbit: -0.3,
        on: 1,
        look: 'belly',
        h: 20,
        cut: true,
        ease: 0.3,
        to: { zoom: 2.6, orbit: 0.1 },
      },
      { at: 80, zoom: 2.1, orbit: 0.4, on: 1, look: 'head', h: 20, cut: true, ease: 0.35, to: { zoom: 2.4 } },
      {
        at: ZIP[1] - 1,
        zoom: 1.3,
        orbit: 0.1,
        on: 0.5,
        h: 150,
        cut: true,
        ease: 0.3,
        to: { orbit: -0.3, zoom: 1.5 },
      },
      {
        at: 150,
        zoom: 1.35,
        orbit: 0.4,
        on: 0.5,
        h: 130,
        rise: 160,
        cut: true,
        to: { orbit: 0.1, zoom: 1.6 },
      },
      {
        at: 208,
        zoom: 2.1,
        orbit: 0.2,
        on: 0,
        look: 'head',
        ahead: -60,
        h: 10,
        cut: true,
        ease: 0.3,
        to: { zoom: 1.5, orbit: -0.1 },
      },
    ],
    cues: [
      [
        16,
        (q) =>
          q.blow('blunt', 0.35, [
            ['thud', 0.8],
            ['cloth', 0.8],
            ['smack', 0.4],
          ]),
      ],
      [
        DOWN,
        (q) => {
          q.snd.play([['fall', 1]]);
          thump(q, q.gut.x, 0.3);
          q.cry('foe', 'grunt');
        },
      ],
      [ZIP[0] - 4, (q) => (q.snd.hush(0.7), q.cry('foe', 'gasp'))],
      ...times([54, 60, 66, 72, 78, 84, 90], (q, i) => {
        // one tooth at a time
        const at = between(q.foe.j.chest, q.foe.j.hip, i / 6);
        q.blow(
          'blade',
          0.16 + i * 0.03,
          [['zip', 1], ['squish', 0.35 + i * 0.06], ...(i % 3 === 2 ? [['crack', 0.6] as Layer] : [])],
          at,
        );
        if (i === 1) q.cry('foe', 'scream');
        if (i === 4) q.cry('foe', 'gurgle');
      }),
      [
        ZIP[1],
        (q) => {
          q.cry('foe', null);
          q.blow('flesh', 0.95, [
            ['zip', 1],
            ['crunch', 0.8, 0.01],
            ['slurp', 1, 0.02],
            ['sub', 1],
            ['gush', 1, 0.05],
          ]);
          erupt(q, { x: q.gut.x, y: q.gut.y - 20 }, 0.7);
          q.fx.fountain(q.gut.x, q.gut.y - 20, 50);
        },
      ],
      ...times(SCOOPS, (q, i) => {
        q.blow(
          'flesh',
          0.36,
          [
            ['slurp', 0.9],
            [(['squish', 'gush', 'splat', 'crack'] as const)[i], 0.6, 0.05],
            ['whoosh', 0.3, 0.1],
          ],
          { x: q.gut.x, y: q.gut.y - 40 },
        );
        q.fx.gore.spill(q.gut.x, q.gut.y - 40, -q.dir, 5, 1.5, [
          (['liver', 'lung', 'stomach', 'heart'] as const)[i],
          'meat',
          'kidney',
          'strip',
          (['ribs', 'spine', 'kidney', 'bone'] as const)[i],
        ]);
        q.fx.gore.rope(q.gut.x, q.gut.y - 40, 24, -q.dir * (6 + i * 2), -14);
        q.fx.blood(q.gut.x, q.gut.y - 40, -q.dir, 30, 1.1, 1.2);
      }),
      [
        IN,
        (q) => {
          q.blow('flesh', 0.4, [
            ['squish', 1],
            ['fall', 0.7],
            ['cloth', 0.5, 0.04],
          ]);
          thump(q, q.gut.x, 0.25);
        },
      ],
      [196, (q) => q.snd.play([['zip', 0.9]])],
      ...times([216, 262, 306], (q) => q.snd.snore()),
    ],
  },
  draw(c, { own, foe, n, t }) {
    const { hip, chest } = foe.j,
      open = zipped(n);
    if (!open) return;
    const a = Math.atan2(hip.y - chest.y, hip.x - chest.x),
      long = Math.hypot(hip.x - chest.x, hip.y - chest.y) + 34,
      up = Math.cos(a) >= 0 ? -1 : 1,
      gape = 5 + ramp(n, ZIP[1], ZIP[1] + 10) * 17 + ramp(n, IN - 8, IN + 4) * 12;
    c.save();
    c.translate(chest.x, chest.y);
    c.rotate(a);
    c.translate(-24, up * 22);
    c.scale(1, up);
    const L = long * open,
      slit = new Path2D(`M0,0 Q${L / 2},${gape * 1.5} ${L},0 Q${L / 2},${-gape * 0.8} 0,0 Z`);
    wound(c, slit, '#7a0c22');
    c.save();
    c.clip(slit);
    for (let i = 0; i < 6 && n < SCOOPS[3]; i++)
      organ(
        c,
        (['liver', 'stomach', 'heart', 'lung', 'kidney', 'liver'] as const)[i],
        { x: L * (0.1 + i * 0.17), y: 4 + Math.sin(t * 0.2 + i) * 2 },
        0.75,
        i,
      );
    c.restore();
    // brass teeth down both sides
    for (let i = 0; i <= 14; i++) {
      const k = i / 14,
        bow = 4 * k * (1 - k);
      for (const s of [0.75, -0.4]) {
        c.fillStyle = '#1a0008';
        c.fillRect(k * L - 4, bow * gape * s - 5, 8, 10);
        c.fillStyle = i % 2 ? '#ffd23a' : '#d99a20';
        c.fillRect(k * L - 2.5, bow * gape * s - 3.5, 5, 7);
      }
    }
    // and the tab
    c.fillStyle = '#1a0008';
    c.fillRect(L - 8, -4, 22, 22);
    c.fillStyle = '#ffe14a';
    c.fillRect(L - 4, 0, 14, 14);
    c.restore();
    if (n < IN - 4) return;
    // snug: the front of them, for a cover
    const cover = ramp(n, IN - 4, IN + 14),
      p = own.j.chest,
      q = between(own.j.chest, own.j.f1, 0.2 + cover * 0.75),
      wide = Math.hypot(q.x - p.x, q.y - p.y),
      lump = Math.sin(t * 0.05) * 3;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(Math.atan2(q.y - p.y, q.x - p.x));
    c.scale(1, Math.cos(Math.atan2(q.y - p.y, q.x - p.x)) >= 0 ? 1 : -1);
    wound(
      c,
      new Path2D(
        `M0,-34 Q${wide * 0.3},${-50 - lump} ${wide * 0.6},-42 Q${wide},-40 ${wide + 14},-8 Q${wide + 8},30 ${wide * 0.7},36 Q${wide * 0.3},44 4,34 Q-10,0 0,-34 Z`,
      ),
      '#a80f2a',
    );
    c.fillStyle = '#d8566c';
    c.fill(
      new Path2D(
        `M4,-26 Q${wide * 0.3},${-41 - lump} ${wide * 0.6},-34 Q${wide * 0.9},-32 ${wide},-14 Q${wide * 0.5},-22 6,-10 Z`,
      ),
    );
    // turned down at the top, like a clean sheet
    guts(
      c,
      Array.from({ length: 8 }, (_, i) => ({ x: 6 + Math.sin(i * 1.6) * 4, y: -34 + i * 10 })),
      17,
    );
    for (let i = 1; i < 12; i++) {
      const k = i / 12,
        y = -46 - Math.sin(k * Math.PI) * 4 - lump * Math.sin(k * Math.PI);
      c.fillStyle = '#1a0008';
      c.fillRect(k * wide - 4, y, 8, 11);
      c.fillStyle = i % 2 ? '#ffd23a' : '#d99a20';
      c.fillRect(k * wide - 2.5, y + 1.5, 5, 8);
    }
    c.restore();
    if (n > IN + 20) snore(c, own.j.head, t);
  },
};

export const cuts: Cuts = () => ({
  first: {
    dye: [0.65, 0.55, 1.1],
    wash: 0.45,
    kal: 0.4,
    act: {
      poses: [],
      shots: [
        { at: 0, zoom: 1.6, orbit: 0.35, on: 0, h: 250, to: { zoom: 1.9, orbit: 0.15 } },
        { at: 42, zoom: 1.25, orbit: -0.3, on: 0.5, h: 220, cut: true, to: { zoom: 1.45, orbit: -0.1 } },
        {
          at: 67,
          zoom: 1.9,
          orbit: 0.4,
          on: 0.9,
          h: 260,
          cut: true,
          ease: 0.3,
          to: { zoom: 2.1, orbit: 0.25 },
        },
        { at: 91, zoom: 1.8, orbit: -0.38, on: 0.9, h: 250, cut: true, to: { zoom: 2, orbit: -0.2 } },
        {
          at: 108,
          zoom: 2.5,
          orbit: 0.3,
          on: 1,
          look: 'head',
          cut: true,
          ease: 0.3,
          to: { zoom: 2.8, roll: 0.1 },
        },
        { at: 126, zoom: 0.98, orbit: 0, on: 0.6, h: 290, rise: -140, cut: true, ease: 0.35 },
        { at: 206, zoom: 1.5, orbit: 0.3, on: 0, h: 230, cut: true, to: { orbit: 0, zoom: 1.75 } },
      ],
      cues: [
        [10, (q) => q.snd.snore()],
        [44, (q) => (q.snd.hush(0.6), q.cry('foe', 'gasp'))],
        snaps(82, 'ribs', { hold: 9 }),
        snaps(112, 'neck'),
        ...times([70, 82, 94], (q, i) => {
          q.blow(
            'bone',
            0.45 + i * 0.07,
            (
              [
                [
                  ['smack', 1],
                  ['crack', 0.8],
                  ['teeth', 0.5, 0.05],
                ],
                [
                  ['thud', 1],
                  ['smack', 0.6],
                  ['crunch', 0.9, 0.01],
                ],
                [
                  ['smack', 0.9],
                  ['skull', 1],
                  ['squish', 0.7, 0.02],
                ],
              ] as Layer[][]
            )[i],
            i === 1 ? q.gut : q.foe.j.head,
          );
          q.cry('foe', (['grunt', 'yell', 'choke'] as const)[i]);
          if (i === 1) q.hang();
        }),
        ...times([98, 103, 108, 113, 118], (q, i) =>
          q.blow('bone', 0.15 + i * 0.03, [[i % 2 ? 'pop' : 'grind', 0.6]], neck(q.foe)),
        ),
        build(97, 130),
        [126, (q) => q.snd.play([['heave', 0.8]])],
        [
          130,
          (q) =>
            q.blow(
              'bone',
              1,
              [
                ['smack', 1],
                ['pop', 1],
                ['snap', 0.9, 0.01],
                ['rip', 0.7, 0.01],
                ['sub', 1],
                ['gush', 1, 0.06],
              ],
              neck(q.foe),
            ),
        ],
        [170, (q) => q.snd.play([['gush', 0.4]])],
        [230, (q) => q.snd.snore()],
      ],
    },
  },
  second: bedtime,
  secret: sleepingBag,
});
