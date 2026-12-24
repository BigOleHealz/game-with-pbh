// How Hog Heaven's own finisher, PRIME CUTS, sounds. What happens in it is in ../stages.ts, and the hook and the
// cleaver are in ../abattoir.ts.
import type { Layer } from '../audio.ts';
import { STAGES } from '../stages.ts';
import { build, type Cut, snaps } from '../ultimates/show.ts';
import { times } from './kit.ts';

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
    ],
  },
};
