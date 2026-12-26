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
  /** Under their boast, while everything stops for their ultimate. */
  omen: Layer[];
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
    omen: [
      ['slide', 0.8, 0, 0.7],
      ['swish', 0.6, 0.12, 0.7],
      ['clink', 0.3, 0.3, 1.2],
    ],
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
    omen: [
      ['drag', 0.6, 0, 0.6],
      ['flame', 0.9, 0.1],
      ['thud', 0.8, 0.32, 0.7],
    ],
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
    omen: [
      ['jingle', 0.6, 0, 1.2],
      ['boot', 0.8, 0.1, 0.85],
      ['boot', 0.9, 0.36, 0.8],
      ['jingle', 0.6, 0.38, 1.2],
    ],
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
      fsp: [
        ['boot', 1.2, 0, 0.85],
        ['crunch', 0.6, 0.01],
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
    omen: [
      ['knock', 0.7, 0, 1.2],
      ['knock', 0.7, 0.2, 1.25],
      ['crowd', 0.5, 0.05],
    ],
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
      fsp: [
        ['knock', 1.2, 0, 0.8],
        ['skull', 0.8, 0.01],
      ],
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
    omen: [
      ['crack', 0.45, 0, 1.1],
      ['crack', 0.5, 0.2],
      ['slap', 0.7, 0.42, 0.8],
      ['crowd', 0.4, 0.05, 0.9],
    ],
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
      sp: [
        ['smack', 1, 0, 0.88],
        ['squish', 0.5, 0.01],
        ['wood', 0.35, 0, 0.7],
      ],
    },
  },
  // slippers, and nothing done with any effort
  snooze: {
    size: 1,
    omen: [
      ['cloth', 0.6, 0, 0.6],
      ['heave', 0.5, 0.05, 0.45],
      ['fall', 0.4, 0.45, 0.8],
    ],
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
      fsp: [
        ['cloth', 0.9, 0, 0.7],
        ['skull', 0.5, 0, 0.9],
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
    omen: [
      ['teeth', 0.7, 0, 1.4],
      ['teeth', 0.8, 0.13, 1.2],
      ['teeth', 0.9, 0.26],
      ['stretch', 0.9, 0.2, 0.7],
    ],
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
    omen: [
      ['jingle', 0.6],
      ['springs', 0.6, 0.1, 0.7],
      ['jingle', 0.7, 0.24, 0.8],
      ['cards', 0.7, 0.3],
    ],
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
    omen: [
      ['hoof', 0.8, 0, 0.7],
      ['hoof', 0.9, 0.2, 0.65],
      ['drag', 0.5, 0.25, 0.8],
      ['squeal', 0.5, 0.35, 0.55],
    ],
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
      bsp: BITE,
    },
    floor: {
      dsp: [
        ['fall', 0.6, 0, 0.75],
        ['shatter', 0.35, 0, 0.8],
      ],
      fsp: [
        ['slap', 0.5, 0, 0.6],
        ['drag', 0.8, 0.02, 0.7],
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

/** What the big things in an arena are made of: coming down, and hit but still whole. Rock is the rule. */
export const BULKS: Record<string, { land: Layer[]; crack: Layer[] }> = {
  hog: {
    land: [
      ['fall', 0.9, 0, 0.8],
      ['splat', 0.7, 0.01, 0.85],
      ['sub', 0.5],
    ],
    crack: [
      ['smack', 0.9, 0, 0.75],
      ['wet', 0.6, 0.015],
      ['chains', 0.2, 0.03],
    ],
  },
  barrel: {
    land: [
      ['clang', 0.5, 0, 0.65],
      ['thud', 0.9, 0, 0.8],
      ['gulp', 0.5, 0.06, 0.6],
    ],
    crack: [
      ['clang', 0.5, 0, 0.7],
      ['knock', 0.6, 0, 0.8],
    ],
  },
  horse: {
    land: [
      ['wood', 1, 0, 0.75],
      ['thud', 0.7],
      ['springs', 0.3, 0.05],
    ],
    crack: [
      ['wood', 0.9, 0, 0.9],
      ['snap', 0.5, 0.01],
      ['springs', 0.2, 0.04],
    ],
  },
  popcorn: {
    land: [
      ['wood', 0.8, 0, 0.7],
      ['clink', 0.5, 0.02, 0.7],
      ['thud', 0.7],
    ],
    crack: [
      ['clink', 0.7, 0, 0.8],
      ['wood', 0.7, 0, 0.9],
    ],
  },
  tank: {
    land: [
      ['clang', 0.9, 0, 0.62],
      ['thud', 0.7],
      ['knock', 0.5, 0.03, 0.6],
    ],
    crack: [
      ['clang', 0.6, 0, 0.8],
      ['squirt', 0.4, 0.03, 0.7],
    ],
  },
  jar: {
    land: [
      ['clink', 0.9, 0, 0.6],
      ['squish', 0.6, 0.02],
      ['thud', 0.6],
    ],
    crack: [
      ['clink', 0.9, 0, 0.75],
      ['squish', 0.3],
    ],
  },
  rock: {
    land: [
      ['shatter', 0.6],
      ['sub', 0.36],
    ],
    crack: [
      ['knock', 0.8, 0, 0.85],
      ['shatter', 0.25],
    ],
  },
};
