// What each fighter sounds like: their feet, their swings, what they hit with and what they throw. audio.ts puts
// the weight behind it, which is the same for everybody, and main.ts says when.
import type { Layer } from './audio.ts';
import type { CharId, MoveId } from './moves.ts';

export interface Thrown {
  /** As it leaves the hand, and, instead of a fist, when it arrives. */
  out: Layer[];
  hit?: Layer[];
  /** On the floor, if it comes down without hitting anyone. */
  land?: Layer[];
}
export interface Heard {
  /** 1 is a grown man. Smaller is lighter and higher. */
  size: number;
  /** One foot put down, on the floor of whichever arena this is. */
  step: Layer[];
  /** On top of the air that any swing moves: of an arm, and of a leg. */
  arm?: Layer[];
  leg?: Layer[];
  /** What takes the place of a plain fist when it lands. Volumes are shares of what the fist would have. Without
   *  these a blunt blow is a fist, and a sharp one a blade. */
  hand?: Layer[];
  foot?: Layer[];
  /** Blows that land with something else. */
  with?: Partial<Record<MoveId, Layer[]>>;
  /** What the floor, or whatever they swing, does on the frame of the blow, whether it hits anyone or not. */
  floor?: Partial<Record<MoveId, Layer[]>>;
  thrown?: Partial<Record<MoveId, Thrown>>;
}

export const KICKS: MoveId[] = ['lk', 'clk', 'alk'];
/** Jaws, instead of a blade. */
const BITE: Layer[] = [
  ['teeth', 1.15],
  ['chew', 1, 0.02],
];

export const HEARD: Record<CharId, Heard> = {
  // a sword, and feet that hardly touch the ground
  vesna: {
    size: 0.86,
    step: [['pad', 0.55, 0, 1.15]],
    arm: [
      ['swish', 0.42],
      ['slide', 0.1],
    ],
    foot: [
      ['pad', 0.9, 0, 1.1],
      ['slap', 0.5],
    ],
    thrown: {
      sp: {
        out: [
          ['swish', 0.8, 0, 0.8],
          ['slide', 0.6],
        ],
      },
    },
  },
  // claws, and a great deal of him
  gozan: {
    size: 1.3,
    step: [
      ['pad', 1, 0, 0.72],
      ['thud', 0.3, 0, 0.9],
    ],
    hand: [
      ['smack', 0.6, 0, 0.8],
      ['claw', 0.7, 0.01, 0.85],
    ],
    foot: [
      ['pad', 1, 0, 0.75],
      ['smack', 0.6, 0, 0.8],
    ],
    with: { fsp: [['skull', 0.9, 0, 0.75]] },
    floor: {
      dsp: [
        ['shatter', 0.45, 0, 0.8],
        ['thud', 0.8, 0, 0.8],
      ],
    },
    thrown: {
      sp: {
        out: [
          ['shatter', 0.35, 0, 0.85],
          ['flame', 0.6],
        ],
        hit: [
          ['shatter', 0.7, 0, 1.1],
          ['flame', 0.6],
        ],
      },
    },
  },
  // boots, with spurs on
  dusty: {
    size: 1.05,
    step: [
      ['boot', 1],
      ['jingle', 0.22, 0.012, 1.25],
    ],
    leg: [['jingle', 0.13, 0, 1.25]],
    foot: [
      ['boot', 1.1],
      ['jingle', 0.2, 0.015, 1.25],
    ],
    with: {
      lp: [['slap', 0.9, 0, 0.8]],
      chp: [
        ['boot', 1.1, 0, 0.9],
        ['jingle', 0.35, 0.015, 1.25],
      ],
      bsp: [
        ['lash', 0.9],
        ['stretch', 0.6, 0.02],
      ],
    },
    floor: { bsp: [['lash', 0.4]] },
    thrown: {
      sp: {
        out: [
          ['clink', 0.35, 0, 0.8],
          ['jingle', 0.2],
        ],
        hit: [
          ['clang', 0.7, 0, 1.2],
          ['flame', 0.5, 0.02],
        ],
      },
      dsp: {
        out: [
          ['click', 0.7],
          ['chains', 0.3, 0.05],
        ],
        hit: [
          ['clang', 0.8, 0, 0.8],
          ['crunch', 0.8, 0.01],
        ],
      },
    },
  },
  // light on his toes. It is all in the wrist
  ace: {
    size: 0.95,
    step: [['sock', 0.8, 0, 1.1]],
    arm: [['cloth', 0.12, 0, 1.2]],
    hand: [
      ['smack', 0.8, 0, 1.1],
      ['slap', 0.35],
    ],
    foot: [
      ['sock', 0.9],
      ['smack', 0.6, 0, 1.1],
    ],
    with: {
      dsp: [
        ['sock', 1],
        ['drag', 0.4],
      ],
    },
    thrown: {
      sp: {
        out: [['swish', 0.6, 0, 1.25]],
        hit: [
          ['knock', 0.9, 0, 1.25],
          ['slap', 0.4],
        ],
      },
      bsp: {
        out: [['swish', 0.45, 0, 1.05]],
        hit: [
          ['knock', 0.9, 0, 1.15],
          ['skull', 0.6],
        ],
        land: [['knock', 0.3, 0, 1.3]],
      },
    },
  },
  // bare knuckles, elbows and shins
  stache: {
    size: 1.08,
    step: [
      ['sock', 1, 0, 0.92],
      ['thud', 0.12],
    ],
    hand: [
      ['smack', 0.9, 0, 0.92],
      ['knock', 0.35, 0, 1.1],
    ],
    foot: [
      ['smack', 0.7, 0, 0.95],
      ['wood', 0.4, 0, 0.8],
    ],
    with: {
      dsp: [
        ['skull', 0.6],
        ['smack', 0.8, 0, 0.85],
      ],
    },
    thrown: {
      sp: {
        out: [
          ['knock', 0.8, 0, 0.8],
          ['shatter', 0.3],
        ],
        hit: [
          ['smack', 0.9, 0, 0.9],
          ['shatter', 0.5, 0.01, 1.2],
        ],
      },
    },
  },
  // slippers, and nothing done with any effort
  snooze: {
    size: 1,
    step: [
      ['sock', 0.6],
      ['cloth', 0.3, 0.01, 0.85],
    ],
    arm: [['cloth', 0.22, 0, 0.9]],
    leg: [['cloth', 0.22, 0, 0.8]],
    hand: [['slap', 0.95, 0, 0.95]],
    foot: [
      ['slap', 0.7, 0, 0.75],
      ['sock', 0.8],
    ],
    with: {
      hp: [['skull', 0.9, 0, 1.05]],
      ahp: [
        ['slap', 0.9, 0, 0.6],
        ['fall', 0.7],
      ],
      clk: [
        ['fall', 0.35],
        ['cloth', 0.5],
      ],
    },
    floor: {
      clk: [['fall', 0.12, 0, 1.1]],
      dsp: [
        ['fall', 0.35],
        ['cloth', 0.4, 0.05],
      ],
    },
    thrown: {
      sp: { out: [['cloth', 0.5, 0, 1.2]], hit: [['slap', 1.1, 0, 0.8]] },
      bsp: {
        out: [['heave', 0.3, 0, 0.55]],
        hit: [
          ['cloth', 0.8, 0, 0.7],
          ['pop', 0.6],
        ],
      },
    },
  },
  // paws, claws and teeth, and hardly anything behind them until they open
  nibbles: {
    size: 0.55,
    step: [
      ['pad', 0.45, 0, 1.5],
      ['claw', 0.12, 0, 1.5],
    ],
    hand: [
      ['slap', 0.6, 0, 1.4],
      ['claw', 0.6, 0.008, 1.3],
    ],
    foot: [
      ['pad', 0.9, 0, 1.4],
      ['claw', 0.4, 0, 1.3],
    ],
    with: { hp: BITE, cl: BITE, ahp: BITE, dsp: BITE, bsp: BITE },
    thrown: {
      sp: {
        out: [
          ['slurp', 0.6, 0, 1.2],
          ['pop', 0.5, 0, 0.8],
        ],
        hit: [
          ['splat', 0.8, 0, 1.1],
          ['squish', 0.6],
        ],
      },
    },
  },
  // bells on everything
  folly: {
    size: 0.85,
    step: [
      ['sock', 0.45, 0, 1.2],
      ['jingle', 0.3, 0, 0.85],
    ],
    arm: [['jingle', 0.14, 0, 0.9]],
    leg: [['jingle', 0.2, 0, 0.85]],
    hand: [['slap', 0.95, 0, 1.15]],
    foot: [
      ['sock', 0.7, 0, 1.2],
      ['smack', 0.5, 0, 1.2],
      ['jingle', 0.35, 0.01, 0.85],
    ],
    with: {
      lp: [['pop', 0.9, 0, 1.2]],
      cl: [
        ['pop', 0.7],
        ['cloth', 0.4],
      ],
      bsp: [
        ['pop', 1, 0, 0.7],
        ['jingle', 0.5, 0.01, 0.75],
      ],
    },
    thrown: {
      sp: {
        out: [['cards', 0.9]],
        hit: [
          ['slice', 0.8, 0, 1.1],
          ['cards', 0.5, 0.01],
        ],
      },
      dsp: {
        out: [
          ['wood', 0.6],
          ['jingle', 0.35, 0.02],
        ],
        hit: [
          ['springs', 1.1],
          ['pop', 0.8],
          ['honk', 0.6, 0.05],
        ],
      },
    },
  },
  // trotters, and the floor knows it
  swine: {
    size: 1.45,
    step: [
      ['hoof', 0.65, 0, 0.75],
      ['thud', 0.3, 0, 0.8],
    ],
    arm: [['cloth', 0.15, 0, 0.7]],
    hand: [
      ['hoof', 0.6, 0, 0.8],
      ['slap', 0.4, 0, 0.7],
    ],
    foot: [
      ['hoof', 0.6, 0, 0.7],
      ['smack', 0.3, 0, 0.75],
    ],
    with: {
      fsp: [
        ['slap', 0.9, 0, 0.6],
        ['fall', 0.7, 0, 0.8],
      ],
      dsp: [
        ['slap', 0.9, 0, 0.55],
        ['fall', 0.9, 0, 0.8],
      ],
    },
    floor: {
      dsp: [
        ['fall', 0.6, 0, 0.75],
        ['shatter', 0.35, 0, 0.8],
      ],
    },
    thrown: {
      sp: {
        out: [['squeal', 0.55]],
        hit: [
          ['slap', 0.7, 0, 1.1],
          ['squeal', 0.6, 0.02, 1.15],
        ],
      },
    },
  },
};

/** What a blow with this move lands with, or undefined for a plain fist or blade. Nobody has a move in mind while they
 *  throw someone: that is hands. */
export function lands(ch: CharId, mv?: MoveId): Layer[] | undefined {
  const h = HEARD[ch];
  return (
    (mv && (h.thrown?.[mv]?.hit ?? h.with?.[mv] ?? (KICKS.includes(mv) ? h.foot : undefined))) ??
    (mv && KICKS.includes(mv) ? undefined : h.hand)
  );
}
export const swung = (ch: CharId, mv: MoveId) => (KICKS.includes(mv) ? HEARD[ch].leg : HEARD[ch].arm);

/** What feet stand in or on, by what the arena is made of. */
export const FLOORS: Record<'stone' | 'steel' | 'wood', Layer[]> = {
  stone: [['splash', 0.5]],
  steel: [
    ['splash', 0.25],
    ['clink', 0.05, 0, 0.55],
  ],
  wood: [['wood', 0.35, 0, 0.75]],
};
