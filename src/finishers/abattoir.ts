// How Hog Heaven's own finisher, PRIME CUTS, sounds. What happens in it is in ../stages.ts, and the hook and the
// cleaver are in ../abattoir.ts.
import type { Layer } from '../audio.ts';
import type { Placed } from '../world/props.ts';
import { type Piece, severed } from '../gore.ts';
import { STAGES } from '../stages.ts';
import { build, type Cut, snaps } from '../ultimates/show.ts';
import { haul, ramp, thump, times } from './kit.ts';

/** Then it is packed like the rest of the meat: a tray drops, the cuts hop in one by one, and it gets a sprig of
 *  parsley and a label. */
const TRAY = 246,
  CUTS = [252, 256, 260, 264, 268, 272, 276, 282],
  PARSLEY = 290,
  LABEL = 300;
/** Places on the tray: across, up, and towards the viewer. The last is on top of the rest, for the head. */
const SLOTS = [
  [-108, 26, -30],
  [104, 26, -34],
  [0, 26, -40],
  [-96, 26, 38],
  [100, 26, 38],
  [-52, 40, 2],
  [56, 40, 4],
  [0, 62, 22],
];
const heavy = (p: Piece) => p.part?.limp.solids.reduce((sum, q) => sum + q.weight, 0) ?? 1,
  /** With the face on it. The top slice of a head is one too, but a small one. */
  face = (p: Piece) => (p.part?.limp.solids.some((q) => q.limb === 'head') ? heavy(p) : 0);
/** The cuts that go on it, the largest, and the head last. Chosen once, when the tray lands. */
let order: Piece[] = [];

export const cut: Cut = {
  dye: [1.1, 0.8, 0.8],
  wash: 0.25,
  kal: 0.3,
  act: {
    poses: [],
    shots: STAGES.abattoir.finisher.shots,
    cues: [
      [
        22,
        (q) => {
          q.blow('blunt', 0.45, [
            ['grab', 1],
            ['thud', 0.8],
            ['heave', 0.6, 0.05],
          ]);
          q.cry('foe', 'grunt');
        },
      ],
      // the hook on its way down
      [38, (q) => q.snd.chains()],
      [56, (q) => (q.snd.play([['heave', 0.9]]), q.cry('foe', 'yell'))],
      snaps(75, 'ribs', { way: { x: 0, y: -1 } }),
      [
        75,
        (q) => {
          // in under the shoulder blades, and the chain takes the weight
          q.blow(
            'steel',
            0.85,
            [
              ['stab', 1],
              ['clang', 0.5],
              ['crunch', 0.8, 0.01],
              ['chains', 0.9, 0.04],
            ],
            q.foe.j.chest,
          );
          q.cry('foe', 'shriek');
          q.hang();
        },
      ],
      ...times(
        Array.from({ length: 11 }, (_, i) => 84 + i * 7),
        (q, i) => {
          // swinging on it
          const layers: Layer[] = [
            [i % 2 ? 'rope' : 'chains', 0.3 + (i % 3) * 0.08],
            [(['stretch', 'drip', 'squish'] as const)[i % 3], 0.5],
          ];
          q.blow('flesh', 0.16 + i * 0.01, layers, q.foe.j.chest);
          if (i === 2) q.cry('foe', 'whimper');
          // then they look up
          if (i === 6) q.cry('foe', 'plea');
        },
      ),
      [114, (q) => q.snd.chains()],
      build(118, 166),
      [160, (q) => q.snd.play([['slide', 1]])],
      [
        166,
        (q) => {
          q.cry('foe', null);
          q.blow('steel', 1, [
            ['cleave', 1],
            ['clang', 0.8],
            ['snap', 0.9, 0.01],
            ['sub', 1],
            ['splat', 1, 0.05],
          ]);
        },
      ],
      [214, (q) => q.snd.chains()],
      [
        TRAY,
        (q) => {
          const all = q.fx.gore.pieces.filter((p) => severed(p)).sort((a, b) => heavy(b) - heavy(a)),
            head = all.reduce((a, b) => (face(b) > face(a) ? b : a), all[0]);
          order = all.filter((p) => p !== head).slice(0, CUTS.length - 1);
          if (head) order[CUTS.length - 1] = head;
          q.blow('wood', 0.4, [
            ['wood', 0.8],
            ['splat', 0.7, 0.02],
          ]);
          thump(q, q.foe.j.hip.x, 0.3);
        },
      ],
      ...times(CUTS, (q, i) =>
        q.snd.play([
          [i % 2 ? 'slurp' : 'whoosh', 0.4],
          ['splat', 0.45 + i * 0.06, 0.13],
          ['squish', 0.7, 0.14],
        ]),
      ),
      [PARSLEY, (q) => q.snd.play([['cloth', 0.5]])],
      [
        LABEL,
        (q) => {
          q.blow('flesh', 0.35, [
            ['smack', 1],
            ['clink', 0.9, 0.06],
            ['clink', 0.7, 0.14],
          ]);
          q.shake(7);
        },
      ],
    ],
  },
  each(q, n) {
    const { x } = q.foe.j.hip;
    order.forEach((p, i) => {
      const k = n - CUTS[i];
      if (k < 0 || !q.fx.gore.pieces.includes(p)) return;
      const [dx, y, z] = SLOTS[i];
      haul(p, { x: x + dx, y: k < 8 ? 170 : y }, z);
    });
  },
  set({ foe, n, dir }) {
    if (n < TRAY - 12) return [];
    const { x } = foe.j.hip,
      y = -900 * (1 - Math.min(1, (n - TRAY + 12) / 12)) - 6,
      out: Placed[] = [{ id: 'tray', x, y, z: 0 }];
    if (n >= PARSLEY)
      out.push({
        id: 'parsley',
        x: x - dir * 62,
        y: -48 - 420 * (1 - ramp(n, PARSLEY, PARSLEY + 9)),
        z: 4,
        s: 1.15,
        rz: 0.15,
      });
    if (n >= LABEL - 5)
      out.push({
        id: 'tag',
        x: x - dir * 88,
        y: -26,
        z: 104 + 260 * (1 - ramp(n, LABEL - 5, LABEL)),
        rx: -0.3,
        rz: 0.09,
        s: 1.1,
      });
    return out;
  },
};
