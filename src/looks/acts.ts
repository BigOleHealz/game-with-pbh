// What the 3D fighters do with themselves when they aren't hitting anyone.
import type { Acting, Expr, Face } from '../acting.ts';
import type { Pose } from '../poses.ts';

/** Weight on both feet, at ease. */
const EASE = [-10, -14, 14, 0];
/** Flat on their back. */
const BACK: Pose = [-4, -30, 165, 150, -60, -90, 6, -30, 28, 4, -89, 0];

/** On the way up from there. Sitting with a hand behind them, one knee drawn in, and down on the other knee. */
const SIT: Pose = [56, 6, -122, -118, -48, -30, 58, -46, 12, 0, -86, 0],
  KNEEL: Pose = [36, 4, 58, 34, 4, 22, 86, -4, 2, -84, 0, 0];

interface Character {
  /** Their stance, and how they hold themselves on the move and in the air. Legs come from the stance when walking. */
  idle: Pose;
  walk: Pose;
  jump: Pose;
  /** Lean, head and both arms, for a blow they stop. */
  guard?: Pose;
  acting: Acting;
  faces?: Partial<Record<Expr, Partial<Face>>>;
}
export const stances = ({ idle, walk, jump, guard }: Character) => ({
  idle,
  walk,
  jump,
  ...(guard && { block: [...guard, -28, -48, 30, -15, 0, 0] }),
});

const tip: Pose = [2, 6, 70, 150, -14, 22, -14, -30, 22, -6, 0, 0],
  nod: Pose = [6, 24, 66, 146, -14, 22, -14, -32, 22, -8, 0, 0];
/** Easy-going, one hand by his hip as if there were a gun there. */
export const dusty: Character = {
  idle: [4, -2, -30, 34, 40, 146, -16, -36, 25, -8, 0, 0],
  walk: [3, -2, -18, 34, 34, 132, 0, 0, 0, 0, 0, 0],
  jump: [10, 0, 40, 96, 60, 128, 20, -64, 74, -34, 0, 0],
  // one arm across, and his hat pulled down behind it
  guard: [8, 18, 86, 160, 24, 118],
  // takes his time over everything, and looks at the world through narrow eyes
  faces: {
    cool: { lids: -0.22, squint: 0.4, brow: -0.15, near: 0.12 },
    smug: { near: 1.15, far: -0.05, lids: -0.5, squint: 0.65, tilt: 0.7, arch: 0.3 },
    set: { lids: -0.55, squint: 0.7, near: 0.15 },
    strain: { near: 0.35, far: -0.5, lids: -0.5, squint: 0.8 },
    // spits out a tooth, and has made up his mind
    stung: { lids: -0.55, squint: 0.8, brow: -0.6, near: 0.4, far: -0.35, sneer: 0.6, tilt: -0.4 },
    terror: { lids: 0.8, bite: 0.4, wide: 0.5 },
  },
  acting: {
    // chews on something
    habit: { every: 230, lasts: 84, times: 4, by: { open: 0.16, near: 0.35, far: -0.2, wide: -0.35 } },
    guard: [24, -26, 18, -18],
    gait: {
      // a stroll, with his boots passing each other and his shoulders rolling
      stride: 236,
      duty: 0.58,
      apart: 26,
      wide: 19,
      lift: 15,
      heel: 34,
      bob: 7,
      tip: 4,
      turn: 9,
      arms: 15,
      nod: 2,
    },
    breath: { speed: 0.065, by: [1.5, 1, 5, 3, 2, 5, 1.5, -1.5, -1.5, -1.5, 0, 0] },
    stance: { beat: 0.111, sink: 6.6, shift: 5.6, lean: 3, hands: 12 },
    fidget: [
      [24, tip, 0.18, { face: 'smug', touch: [0, 30, 10, 26], hands: ['grip', 'open'] }],
      [48, nod, 0.2, { face: 'smug', touch: [0, 30, 10, 26], hands: ['grip', 'open'] }],
      [
        64,
        [-4, -10, 74, 116, -14, 22, -14, -30, 22, -6, 0, 0],
        0.25,
        { face: 'smug', hands: ['point', 'open'] },
      ],
      [80, [8, 2, -26, 30, 30, 90, -18, -38, 26, -10, 0, 0], 0.15],
    ],
    win: [
      [
        34,
        [-4, 4, 74, 156, -30, 60, ...EASE, 0, 0],
        0.14,
        { face: 'smug', touch: [0, 30, 10, 26], hands: ['grip', 'open'] },
      ],
      [
        84,
        [10, 34, 66, 150, -30, 60, ...EASE, 0, 0],
        0.12,
        { face: 'cool', touch: [0, 30, 10, 26], hands: ['grip', 'open'] },
      ],
      [104, [-8, -14, 100, 128, -32, 62, ...EASE, 0, 0], 0.2, { face: 'smug', fist: 0.1 }],
      // thumbs in his belt
      [260, [-10, -10, -34, 52, -28, 56, -14, -10, 18, 4, 0, 0], 0.12, { face: 'smug', fist: 0.6 }],
      [320, [-8, 8, -36, 50, -30, 54, -10, -14, 20, 4, 0, 0], 0.08, { face: 'cool', fist: 0.6 }],
    ],
    again: 216,
    // reaches for something that isn't there, and gives up
    loss: [
      [18, BACK, 0.4],
      [
        40,
        [18, 24, 96, 108, -56, -84, 24, -40, 30, 2, -74, 0],
        0.12,
        { face: 'hurt', hands: ['splay', 'open'] },
      ],
      [66, [26, 30, 88, 92, -54, -82, 36, -44, 30, 2, -68, 0], 0.1, { face: 'hurt', fist: 0 }],
      [400, [-4, -26, 130, 110, -60, -90, 10, -30, 28, 4, -89, 0], 0.32, { fist: 0.1 }],
    ],
    // up on one knee, and a push off it
    rise: [
      [6, SIT, 0.34, { hands: ['splay', 'open'] }],
      [14, KNEEL, 0.46, { hands: ['grip', 'open'] }],
      [40, [20, -2, 34, 40, 14, 60, 34, -40, 10, -40, 0, 0], 0.3],
    ],
    beg: [26, 16, 82, 96, 34, 112, -16, -36, 22, -8, 0, 0],
  },
};

const wind: Pose = [26, 8, 30, 132, 44, 122, -26, -56, 40, -34, 0, 0],
  pump: Pose = [-14, -26, 162, 178, 26, 118, -16, -20, 18, 0, 0, 0],
  call: Pose = [-8, -14, 112, 112, -28, 56, -18, -16, 20, 2, 0, 0];
/** Never stops moving. Bounces on his toes like a boxer. */
export const ace: Character = {
  idle: [10, -4, 26, 156, 46, 146, -18, -42, 27, -15, 0, 0],
  walk: [14, -6, 28, 152, 50, 142, 0, 0, 0, 0, 0, 0],
  jump: [16, 4, 60, 140, 34, 118, 62, -58, 84, -48, 0, 0],
  // behind both gloves, elbows in
  guard: [10, 14, 60, 172, 56, 166],
  // all of it shows at once
  faces: {
    cool: { arch: 0.2, lids: 0.1, near: 0.12 },
    smug: {
      open: 0.3,
      bite: 1,
      near: 1.1,
      far: 0.6,
      wide: 0.9,
      lids: -0.15,
      squint: 0.6,
      tilt: 0.7,
      sneer: 0.15,
    },
    strain: { wide: 1, open: 0.5, lids: -0.1, arch: 0.2 },
    rage: { lids: 0.5, open: 1.45, bite: 0.6 },
    gasp: { lids: 1, brow: 1 },
    // did you see that? That was a foul!
    stung: {
      brow: 0.35,
      arch: 0.6,
      lids: 0.6,
      open: 0.5,
      wide: 0.15,
      near: -0.5,
      far: -0.3,
      tilt: 0.8,
      squint: 0,
      sneer: 0.3,
    },
    terror: { open: 1.2, lids: 1 },
  },
  acting: {
    // his eyebrows go up as if to say: well?
    habit: { every: 190, lasts: 46, times: 2, by: { arch: 0.8, brow: 0.3, tilt: 0.4, near: 0.4, lids: 0.2 } },
    guard: [14, -16, 12, -14],
    gait: {
      // on his toes: quick little hops that never bring his feet together
      stride: 128,
      duty: 0.47,
      apart: 72,
      wide: 23,
      lift: 13,
      heel: 24,
      bob: 9,
      tip: 2,
      turn: 4,
      arms: 5,
      nod: 2,
    },
    breath: { speed: 0.17, by: [1.2, 1, 5, 6, 3, 6, 6, -7, -6, -7, 0, 0] },
    stance: { beat: 0.2, sink: 7, shift: 3.2, lean: 2.25, hands: 9 },
    fidget: [
      [
        22,
        [4, 4, 108, 172, 26, 112, -14, -30, 22, -8, 0, 0],
        0.2,
        { touch: [0, 36, 16, 20], hands: ['grip', 'open'] },
      ],
      [
        34,
        [6, 14, 108, 172, 26, 112, -14, -30, 22, -8, 0, 0],
        0.3,
        { touch: [0, 38, 8, 20], hands: ['grip', 'open'] },
      ],
      [52, [-2, -16, -18, 10, -16, 14, -20, -44, 28, -16, 0, 0], 0.22, { face: 'smug', fist: 0.4 }],
      [66, [14, 12, -8, 16, -10, 18, -14, -30, 22, -8, 0, 0], 0.22, { face: 'smug', fist: 0.4 }],
    ],
    win: [
      [12, wind, 0.35, { face: 'strain' }],
      [28, pump, 0.55, { face: 'rage' }],
      [40, wind, 0.4, { face: 'strain' }],
      [60, pump, 0.55, { face: 'rage' }],
      // calls his shot, like at the plate
      [128, call, 0.16, { face: 'smug', hands: ['point', 'fist'] }],
      // well?
      [176, call, 0.16, { face: 'cool', hands: ['point', 'fist'] }],
      [
        250,
        [-4, -6, 104, 108, -24, 60, -18, -18, 22, 0, 0, 0],
        0.1,
        { face: 'smug', hands: ['point', 'fist'] },
      ],
    ],
    again: 128,
    // can't look
    loss: [
      [18, BACK, 0.4],
      [
        70,
        [6, 6, 150, 250, 146, 246, 20, -46, 34, 2, -88, 0],
        0.16,
        { face: 'hurt', touch: [0, 24, -4, 26], fist: 0.2 },
      ],
      [400, [-4, -20, 172, 178, 120, 150, 10, -30, 28, 4, -89, 0], 0.18, { fist: 0.1 }],
    ],
    // whatever you want, man
    // legs over his head, and up in one kick
    spring: 34,
    rise: [
      [6, [44, 20, 40, 100, 30, 90, 116, 96, 104, 84, -104, 0], 0.42, { fist: 0 }],
      [11, [-26, -24, 150, 160, 120, 140, 26, -34, 8, -52, -26, 0], 0.46, { fist: 0 }],
      [40, [30, 2, 34, 120, 56, 118, 52, -50, 34, -66, 0, 0], 0.32],
    ],
    beg: [6, 18, 58, 154, 50, 150, -14, -34, 20, -10, 0, 0],
  },
};

const flex = (k: number): Pose => [
  -10 - k * 6,
  -14,
  -100 - k * 8,
  -196 - k * 14,
  106 + k * 8,
  200 + k * 14,
  -22,
  -18,
  26,
  2,
  0,
  0,
];
/** Wide, slow and planted. */
export const stache: Character = {
  idle: [12, 6, 44, 164, 60, 156, -23, -35, 31, -7, 0, 0],
  walk: [14, 4, 42, 154, 58, 148, 0, 0, 0, 0, 0, 0],
  jump: [22, 4, 52, 118, 44, 108, 78, -70, 96, -60, 0, 0],
  // arms crossed, chin out over them
  guard: [4, -4, 64, 140, 80, 186],
  faces: {
    // looks down his nose, one eyebrow at the ready
    cool: { brow: -0.2, tilt: 0.45, lids: -0.12 },
    rage: { open: 1.4, bite: 0.15, wide: 0.45, sneer: 0.7 },
    smug: { arch: 0.7, near: 0.9, far: 0.9, tilt: 1, lids: -0.4, squint: 0.45 },
    set: { brow: -1, sneer: 0.6, flush: 0.4 },
    // how dare you, sir
    stung: {
      brow: -0.6,
      tilt: 1.1,
      arch: 0.3,
      lids: 0.05,
      near: -0.7,
      far: -0.7,
      sneer: 0.9,
      squint: 0.1,
      flush: 0.7,
    },
    // he tries to keep it in
    terror: { open: 0.6, bite: 0.6, wide: 0.45, near: -1, far: -1 },
  },
  acting: {
    // his moustache twitches
    habit: { every: 170, lasts: 40, times: 3, by: { near: 0.6, far: -0.2, sneer: 0.7 } },
    guard: [24, -14, 24, -18],
    gait: {
      // stomps, and his whole weight goes from one side to the other
      stride: 176,
      duty: 0.64,
      apart: 66,
      wide: 31,
      lift: 24,
      heel: 16,
      bob: 11,
      tip: 9,
      turn: 7,
      arms: 9,
      nod: 3,
    },
    breath: { speed: 0.055, by: [3, 1, 6, 4, 4, 5, 1, -1, -1, -1, 0, 0] },
    stance: { beat: 0.098, sink: 6.6, shift: 4.8, lean: 4.5, hands: 12 },
    // twirls it
    fidget: [
      [
        22,
        [0, 2, 60, 150, 30, 96, -20, -30, 28, -4, 0, 0],
        0.18,
        { touch: [0, 27, -18, 32], hands: ['pinch', 'fist'] },
      ],
      [
        34,
        [-2, -4, 60, 150, 30, 96, -20, -30, 28, -4, 0, 0],
        0.3,
        { face: 'smug', touch: [0, 36, -8, 36], hands: ['pinch', 'fist'] },
      ],
      [
        46,
        [0, 0, 60, 150, 30, 96, -20, -30, 28, -4, 0, 0],
        0.3,
        { face: 'smug', touch: [0, 27, -18, 32], hands: ['pinch', 'fist'] },
      ],
      [
        58,
        [-4, -8, 60, 150, 30, 96, -20, -30, 28, -4, 0, 0],
        0.3,
        { face: 'smug', touch: [0, 38, -6, 36], hands: ['pinch', 'fist'] },
      ],
      [76, [12, 6, 50, 112, 54, 110, -23, -38, 32, -10, 0, 0], 0.25, { face: 'strain' }],
    ],
    win: [
      [18, [22, 14, 50, 100, 54, 104, -26, -44, 36, -18, 0, 0], 0.3, { face: 'strain' }],
      [46, flex(0), 0.4, { face: 'rage' }],
      [58, flex(1), 0.5, { face: 'strain' }],
      [84, flex(0), 0.2, { face: 'smug' }],
      [96, flex(1), 0.5, { face: 'strain' }],
      [124, flex(0), 0.2, { face: 'rage' }],
      [136, flex(1), 0.5, { face: 'strain' }],
      [190, flex(0), 0.12, { face: 'smug' }],
    ],
    again: 132,
    // beats the floor, with less and less in it
    loss: [
      [18, BACK, 0.4],
      [30, [10, 6, 110, 130, -60, -90, 14, -36, 30, 4, -84, 0], 0.3, { face: 'rage' }],
      [38, [-2, -14, 176, 182, -60, -90, 8, -32, 28, 4, -89, 0], 0.7, { face: 'strain' }],
      [54, [6, 0, 126, 140, -60, -90, 12, -34, 30, 4, -86, 0], 0.22, { face: 'hurt' }],
      [64, [-2, -18, 176, 182, -60, -90, 8, -32, 28, 4, -89, 0], 0.5, { face: 'hurt' }],
      [400, BACK, 0.12],
    ],
    // still trying to get his fists up
    // both hands on the floor, and then on his thighs, and heaves
    rise: [
      [7, [60, 12, -124, -120, -112, -108, 62, -40, 50, -48, -84, 0], 0.32, { hands: 'splay' }],
      [15, [62, -6, 30, 44, 22, 38, 82, -26, 66, -44, 0, 0], 0.32, { hands: 'grip' }],
      [40, [34, -10, 40, 80, 30, 74, 48, -34, 20, -48, 0, 0], 0.28],
    ],
    beg: [22, 28, 26, 92, 44, 100, -22, -44, 28, -14, 0, 0],
  },
};

const sit: Pose = [-6, -4, 26, 60, 30, 64, 78, -10, 70, -16, 0, 0],
  beam: Pose = [-4, -16, 40, 120, 44, 124, -10, -18, 14, -4, 0, 0],
  lick: Pose = [10, 18, 78, 168, 20, 80, -14, -34, 24, -10, 0, 0],
  chomp = (up: number): Pose => [28, up, 74, 126, 66, 120, -20, -46, 34, -14, 0, 0];
/** Sweetness itself, until something is within reach. */
export const nibbles: Character = {
  idle: [10, -8, 30, 92, 48, 104, -20, -44, 28, -14, 0, 0],
  walk: [16, -10, 34, 84, 50, 96, 0, 0, 0, 0, 0, 0],
  jump: [22, -12, 96, 120, 84, 112, 40, -60, 70, -50, 0, 0],
  faces: {
    // all smiles
    cool: { near: 0.55, far: 0.55, wide: 0.35, arch: 0.25, brow: 0.2 },
    smug: { near: 1.1, far: 1.1, wide: 0.9, open: 0.2, bite: 1, lids: 0.1 },
    rage: { open: 1.1, bite: 0, lids: 0.55, wide: 0.4 },
    strain: { open: 0.3, bite: 1, wide: 0.9, near: 0.5, far: 0.5 },
    yawn: { open: 1.15, wide: 0.1 },
  },
  acting: {
    gait: {
      // scurries, with a waddle in it
      stride: 92,
      duty: 0.52,
      apart: 20,
      wide: 20,
      lift: 13,
      heel: 18,
      bob: 5,
      tip: 9,
      turn: 10,
      arms: 12,
      nod: 4,
    },
    breath: { speed: 0.13, by: [1.5, 2, 5, 6, 4, 6, 2, -3, -2, -3, 0, 0] },
    stance: { beat: 0.16, sink: 5.6, shift: 3.2, lean: 3, hands: 12 },
    // washes a paw, then remembers who is watching
    fidget: [
      [14, lick, 0.25, { face: 'smug', touch: [0, 40, -22, 30], hands: ['open', 'open'] }],
      [24, [14, 26, 78, 168, 20, 80, -14, -34, 24, -10, 0, 0], 0.3, { touch: [0, 40, -8, 30], fist: 0.3 }],
      [34, lick, 0.3, { touch: [0, 40, -22, 30], fist: 0.3 }],
      [52, [-4, -18, 20, 40, 20, 40, -14, -30, 20, -8, 0, 0], 0.2, { face: 'cool', fist: 0.1 }],
      [74, [30, -30, 70, 60, 66, 56, -24, -50, 34, -14, 0, 0], 0.35, { face: 'rage', hands: 'splay' }],
    ],
    win: [
      [20, chomp(10), 0.3, { face: 'strain', fist: 0.6 }],
      [30, chomp(-8), 0.45, { face: 'rage', fist: 0.6 }],
      [40, chomp(12), 0.5, { face: 'strain', fist: 0.6 }],
      [50, chomp(-8), 0.45, { face: 'rage', fist: 0.6 }],
      [60, chomp(12), 0.5, { face: 'strain', fist: 0.6 }],
      // and butter wouldn't melt
      [130, beam, 0.16, { face: 'cool', hands: 'open' }],
      [190, sit, 0.12, { face: 'cool', hands: 'open' }],
      [214, [-6, 12, 78, 168, 30, 64, 78, -10, 70, -16, 0, 0], 0.2, { touch: [0, 40, -16, 30], fist: 0.3 }],
      [260, sit, 0.12, { face: 'smug', hands: 'open' }],
    ],
    again: 130,
    // paws in the air, one last twitch
    loss: [
      [18, BACK, 0.4],
      [40, [-4, -20, 100, 150, 96, 146, 70, 20, 60, 10, -89, 0], 0.3, { face: 'dead', fist: 0.4 }],
      [48, [4, -10, 80, 120, 110, 160, 90, 40, 50, 0, -89, 0], 0.6, { face: 'hurt', fist: 0 }],
      [400, [-4, -24, 104, 150, 90, 140, 64, 14, 70, 20, -89, 0], 0.2, { face: 'dead', fist: 0.4 }],
    ],
    // big wet eyes
    beg: [4, -14, 64, 132, 58, 128, -10, -26, 16, -8, 0, 0],
  },
};

/** With the arms up beside his head, so that they don't hide his face. */
const stretch: Pose = [-10, -10, 198, 226, 164, 186, -12, -10, 14, 2, 0, 0];
/** Half asleep at the best of times. */
export const snooze: Character = {
  idle: [11, 9, -4, 58, 22, 126, -12, -28, 20, -6, 0, 0],
  walk: [17, 14, 0, 54, 16, 98, 0, 0, 0, 0, 0, 0],
  jump: [4, 12, 96, 70, -70, -30, 30, -30, 58, -14, 0, 0],
  // as if someone had put the light on
  guard: [-10, -8, 98, 176, 88, 152],
  faces: {
    cool: { lids: -0.42, arch: -0.2, brow: 0.15 },
    smug: { lids: -0.6, near: 0.7, far: 0.4, arch: 0.3, squint: 0.3, tilt: 0.2 },
    strain: { lids: -0.55, brow: -0.4 },
    set: { lids: -0.5, brow: -0.5, sneer: 0.1 },
    // who put the light on?
    stung: {
      lids: -0.5,
      brow: -0.85,
      squint: 0.9,
      wink: 0.35,
      open: 0.12,
      near: -0.5,
      far: -0.7,
      sneer: 0.5,
    },
    // wide awake for once
    terror: { lids: 1, brow: 1.1, open: 1.1 },
    gasp: { lids: 1 },
  },
  acting: {
    // nods off for a moment
    habit: { every: 260, lasts: 90, by: { lids: -0.62, open: 0.18, brow: 0.35 } },
    guard: [16, -10, 20, -16],
    gait: {
      // shuffles. His slippers hardly leave the floor, and his head lolls
      stride: 188,
      duty: 0.66,
      apart: 34,
      wide: 21,
      lift: 5,
      heel: 20,
      bob: 5,
      tip: 6,
      turn: 6,
      arms: 11,
      nod: 6,
    },
    breath: { speed: 0.042, by: [3, 4, 4, 5, 3, 5, 1, -1, -1, -1, 0, 0] },
    stance: { beat: 0.072, sink: 8.8, shift: 9.6, lean: 6, hands: 16 },
    fidget: [
      [12, [16, 18, 6, 60, 20, 60, -12, -30, 20, -8, 0, 0], 0.12],
      [54, stretch, 0.1, { face: 'yawn', fist: 0.7 }],
      [80, [14, 16, 70, 150, 12, 40, -12, -28, 20, -6, 0, 0], 0.13, { touch: [0, -4, 24, 34], fist: 0.3 }],
    ],
    // a yawn, one last look round, and down he goes
    win: [
      [70, stretch, 0.09, { face: 'yawn', fist: 0.7 }],
      [104, [18, 26, 4, 14, 8, 18, -10, -18, 14, -2, 0, 0], 0.09, { face: 'asleep', fist: 0.3 }],
      [128, [34, 14, 50, 60, 44, 54, 70, -40, 48, -70, 0, 0], 0.1, { fist: 0.2 }],
      [300, [-4, 16, 172, 250, 14, 24, 12, -10, 46, -40, -88, 0], 0.09, { face: 'asleep', fist: 0.3 }],
      [360, [-2, 12, 172, 250, 20, 34, 12, -10, 52, -34, -88, 0], 0.05, { face: 'asleep', fist: 0.3 }],
    ],
    again: 200,
    // five more minutes
    loss: [
      [22, BACK, 0.4],
      [50, [2, -8, 140, 220, -30, -50, 10, -30, 34, -10, -89, 0], 0.12, { face: 'yawn', fist: 0.4 }],
      [400, [4, 14, 172, 250, 20, 40, 14, -10, 50, -40, -88, 0], 0.1, { face: 'asleep', fist: 0.3 }],
    ],
    // thinks about staying there, and lets his head come last
    rise: [
      [8, [38, 34, -118, -112, 40, 10, 40, -40, 8, 0, -87, 0], 0.24, { hands: 'open' }],
      [15, [46, 44, 34, 20, -2, 6, 84, -6, 4, -84, 0, 0], 0.46, { hands: 'open' }],
      [40, [30, 36, 16, 26, 6, 22, 36, -36, 14, -38, 0, 0], 0.26, { hands: 'open' }],
    ],
    beg: [20, 34, 4, 10, 8, 14, -12, -30, 18, -8, 0, 0],
  },
};

const present: Pose = [-8, -14, 118, 142, -100, -140, -18, -14, 22, 0, 0, 0],
  bow: Pose = [64, 18, 34, 88, -104, -70, -8, -18, 28, 4, 0, 0],
  creep = (k: number): Pose => [
    18,
    -14,
    62 + k * 14,
    140 - k * 16,
    48 - k * 14,
    122 + k * 16,
    -20,
    -46,
    26,
    -18,
    0,
    0,
  ];
/** Hunched and springy, with the fingers always at work, and the head always at an angle. */
export const folly: Character = {
  idle: [16, -14, 58, 134, 34, 124, -20, -48, 28, -20, 0, 0],
  walk: [18, -14, 60, 138, 30, 116, 0, 0, 0, 0, 0, 0],
  jump: [22, 0, -70, -104, 60, 120, 96, -60, 40, -90, 0, 0],
  // oh no, not the face
  guard: [-16, -6, 82, 168, -50, -10],
  faces: {
    smug: { arch: 1, near: 1.1, far: 1.1, wide: 0.9, lids: 0.15 },
    rage: { open: 1, bite: 0.7, near: 1, far: 1, wide: 1, lids: 0.6 },
    cool: { near: 0.35, far: 0.35 },
  },
  acting: {
    // sits up like a puppet, with both arms on strings, and is lifted onto their toes
    rise: [
      [7, [2, 16, 128, 92, 116, 84, 82, 0, 74, 0, -88, 0], 0.5, { hands: 'open' }],
      [15, [4, 22, 134, 74, 124, 62, 12, -20, -6, -14, 0, 0], 0.44, { hands: 'open' }],
      [40, [18, -14, 58, 130, 34, 120, -10, -48, 28, -24, 0, 0], 0.3],
    ],
    gait: {
      // a tiptoe that never quite makes up its mind
      stride: 142,
      duty: 0.52,
      apart: 58,
      wide: 15,
      lift: 27,
      heel: 34,
      bob: 10,
      tip: 5,
      turn: 9,
      arms: 13,
      nod: 6,
    },
    breath: { speed: 0.12, by: [3, 5, 6, 10, -5, -9, 4, -5, -4, -6, 0, 0] },
    stance: { beat: 0.143, sink: 8.8, shift: 8, lean: 4.5, hands: 20 },
    fidget: [
      [12, creep(1), 0.3, { face: 'smug', hands: 'splay' }],
      [24, creep(-1), 0.3, { face: 'smug', hands: 'splay' }],
      [36, creep(1), 0.3, { face: 'smug', hands: 'splay' }],
      [
        66,
        [6, 26, 70, 158, -30, 60, -18, -34, 24, -8, 0, 0],
        0.2,
        { face: 'cool', hands: ['point', 'open'] },
      ],
      [
        84,
        [8, -26, 70, 158, -30, 60, -18, -34, 24, -8, 0, 0],
        0.4,
        { face: 'smug', hands: ['point', 'open'] },
      ],
    ],
    // thank you, thank you
    win: [
      [26, present, 0.3, { face: 'smug', hands: 'open' }],
      [70, bow, 0.14, { face: 'smug', hands: 'open' }],
      [96, [-12, -26, 140, 164, 132, 158, -14, -12, 18, 0, 0, 0], 0.2, { face: 'rage', hands: 'splay' }],
      [140, bow, 0.16, { face: 'smug', hands: 'open' }],
      [
        230,
        [6, 28, 66, 160, -34, 60, -16, -18, 22, -2, 0, 0],
        0.12,
        { face: 'smug', hands: ['point', 'open'] },
      ],
    ],
    again: 230,
    // dead. No, really. Well
    loss: [
      [24, BACK, 0.4],
      [90, [-2, -20, 96, 100, -60, -90, 6, -30, 28, 4, -89, 0], 0.1, { face: 'dead', hands: 'open' }],
      [104, [10, 34, 60, 150, -60, -90, 6, -30, 28, 4, -88, 0], 0.3, { face: 'cool' }],
      [400, BACK, 0.12, { face: 'dead', fist: 0.1 }],
    ],
    beg: [22, 30, 66, 150, 62, 148, -24, -70, 20, -40, 0, 0],
  },
};

const bellow = (k: number): Pose => [
    -24 - k * 6,
    -38 - k * 5,
    -46 - k * 8,
    14 - k * 10,
    -60 - k * 8,
    0 - k * 10,
    -30,
    -42,
    34,
    -2,
    0,
    0,
  ],
  thump = (near: boolean): Pose => [
    -6,
    -20,
    ...(near ? [44, 146, -34, 64] : [-30, 60, 54, 152]),
    -26,
    -38,
    30,
    -4,
    0,
    0,
  ];
/** A beast that has learned to stand up. Knuckles low, head lower, and all of his weight behind both. */
export const gozan: Character = {
  idle: [24, -16, 16, 66, 40, 78, -34, -52, 44, -14, 0, 0],
  walk: [31, -20, 8, 52, 24, 60, 0, 0, 0, 0, 0, 0],
  jump: [28, -8, -60, -20, -46, -10, 64, -72, 92, -50, 0, 0],
  // behind the iron on his forearms
  guard: [14, 4, 84, 176, 96, 168],
  faces: {
    // never quite closes his mouth
    cool: { brow: -0.75, open: 0.16, bite: 0.7, wide: 0.25 },
    smug: { open: 0.35, bite: 1, wide: 0.9, near: 0.8, far: 0.8, brow: -0.6 },
    rage: { open: 1.15, bite: 0.6, wide: 0.5, brow: -1 },
    strain: { open: 0.35, bite: 1, wide: 1, brow: -1 },
  },
  acting: {
    gait: {
      // prowls: long, slow and low, shoulders rolling over each step like a big cat's
      stride: 268,
      duty: 0.62,
      apart: 78,
      wide: 36,
      lift: 19,
      heel: 24,
      bob: 13,
      tip: 6,
      turn: 15,
      arms: 24,
      nod: 5,
    },
    breath: { speed: 0.05, by: [4, 2, 5, 7, 4, 7, 2, -2, -2, -2, 0, 0] },
    stance: { beat: 0.085, sink: 8.8, shift: 4.8, lean: 6, hands: 16 },
    // sniffs the air, knocks his gauntlets together, twice, and bellows
    fidget: [
      [22, [4, -34, 10, 50, 26, 60, -30, -46, 38, -10, 0, 0], 0.16],
      [34, [12, -10, -20, 66, -30, 60, -34, -52, 44, -14, 0, 0], 0.3],
      [42, [26, -4, 62, 106, 58, 100, -36, -56, 46, -18, 0, 0], 0.65, { face: 'strain' }],
      [54, [12, -10, -20, 66, -30, 60, -34, -52, 44, -14, 0, 0], 0.3],
      [64, [26, -4, 62, 106, 58, 100, -36, -56, 46, -18, 0, 0], 0.65, { face: 'strain' }],
      [98, bellow(0), 0.22, { face: 'rage', hands: 'splay' }],
    ],
    win: [
      [18, [44, 12, 30, 50, 24, 46, 40, -58, 30, -70, 0, 0], 0.25, { face: 'strain' }],
      [30, bellow(0), 0.45, { face: 'rage', hands: 'splay' }],
      ...Array.from({ length: 10 }, (_, i): Acting['win'][number] => [
        34 + i * 4,
        bellow(i % 2),
        0.5,
        { face: 'rage', hands: 'splay' },
      ]),
      // on his chest
      ...Array.from({ length: 8 }, (_, i): Acting['win'][number] => [
        82 + i * 11,
        thump(i % 2 > 0),
        0.42,
        { face: 'rage' },
      ]),
      [220, [4, -16, -10, 34, 10, 44, -26, -38, 34, -8, 0, 0], 0.12, { face: 'smug' }],
    ],
    again: 202,
    // gets as far as his elbows, and claws at the floor
    loss: [
      [18, BACK, 0.4],
      [46, [44, 16, 20, 60, -30, -70, 14, -40, 34, 0, -58, 0], 0.11, { face: 'rage', hands: 'splay' }],
      [62, [50, 10, 16, 70, -30, -70, 20, -46, 38, 0, -50, 0], 0.1, { face: 'rage', hands: 'grip' }],
      [400, BACK, 0.34],
    ],
    // both fists into the floor, and pushes the world down
    rise: [
      [8, [70, -10, -96, -80, 96, 60, 70, -50, 40, -70, -70, 0], 0.34, { face: 'strain' }],
      [18, [74, -40, 60, 20, 66, 26, 88, -30, 66, -54, 0, 0], 0.34, { face: 'rage' }],
      [40, [44, -30, 30, 40, 34, 46, 30, -60, 52, -40, 0, 0], 0.26, { face: 'rage' }],
    ],
    // down on one knee, held up by a fist
    beg: [42, 14, 30, 14, 26, 50, 84, -14, 14, -88, 0, 0],
  },
};

/** Hands on the belly, which goes up and down. */
const chuckle = (k: number): Pose => [
    -12 + k * 9,
    -16 + k * 12,
    26,
    92 - k * 8,
    10,
    82 - k * 8,
    -26,
    -30 - k * 5,
    24,
    -4 - k * 5,
    0,
    0,
  ],
  /** Arms up, for the faithful at the back. */
  bless = (k: number): Pose => [
    -10 - k * 5,
    -18 - k * 8,
    118 + k * 14,
    150 + k * 16,
    -112 - k * 14,
    -146 - k * 16,
    -24,
    -20,
    24,
    0,
    0,
    0,
  ];
/** A god, and well fed. Everything arrives belly first, and nothing is done in a hurry. */
export const swine: Character = {
  idle: [0, 2, 38, 98, -26, 58, -26, -42, 28, -10, 0, 0],
  walk: [4, -2, 28, 86, -18, 62, 0, 0, 0, 0, 0, 0],
  jump: [10, -8, 96, 140, -96, -140, 40, -66, 66, -50, 0, 0],
  // hooves up, belly in the way
  guard: [-12, 8, 66, 144, 78, 158],
  faces: {
    cool: { brow: -0.45, open: 0.1, lids: -0.25, wide: 0.2 },
    smug: { open: 0.3, wide: 1, near: 0.7, far: 0.5, brow: -0.1, lids: -0.45 },
    rage: { open: 1.2, bite: 0.3, wide: 0.4, brow: -1 },
  },
  acting: {
    gait: {
      // waddles: short steps, feet well apart, all of him going from one side to the other
      stride: 236,
      duty: 0.66,
      apart: 46,
      wide: 48,
      lift: 20,
      heel: 12,
      bob: 12,
      tip: 9,
      turn: 14,
      arms: 16,
      nod: 4,
    },
    breath: { speed: 0.045, by: [4, 2, 4, 5, 3, 5, 2, -2, -2, -2, 0, 0] },
    stance: { beat: 0.078, sink: 8.8, shift: 6.4, lean: 4.5, hands: 16 },
    // a good scratch, and a laugh about it
    fidget: [
      [14, chuckle(0), 0.3],
      ...Array.from({ length: 7 }, (_, i): Acting['win'][number] => [
        22 + i * 8,
        chuckle(i % 2),
        0.4,
        { face: 'smug' },
      ]),
    ],
    win: [
      [24, chuckle(0), 0.3, { face: 'smug' }],
      ...Array.from({ length: 6 }, (_, i): Acting['win'][number] => [
        32 + i * 8,
        chuckle(i % 2),
        0.45,
        { face: 'smug' },
      ]),
      [110, bless(0), 0.2, { face: 'rage' }],
      ...Array.from({ length: 6 }, (_, i): Acting['win'][number] => [
        122 + i * 12,
        bless(i % 2),
        0.3,
        { face: 'rage' },
      ]),
    ],
    again: 194,
    // rolls on to one side, and that is as far as it goes
    loss: [
      [18, BACK, 0.4],
      [50, [30, 12, 30, 64, -40, -70, 20, -40, 34, 0, -66, 0], 0.09, { face: 'strain' }],
      [66, [34, 6, 34, 70, -44, -76, 24, -44, 36, 0, -60, 0], 0.1, { face: 'strain' }],
      [400, BACK, 0.4],
    ],
    // rocks himself up over his own belly
    rise: [
      [7, [44, -4, 80, 60, -70, -40, 80, 20, 64, 10, -78, 0], 0.4, { face: 'strain' }],
      [18, [66, -30, 50, 20, 40, 14, 86, -20, 60, -50, 0, 0], 0.34, { face: 'strain' }],
      [40, [30, -16, 34, 70, 10, 50, -28, -54, 44, -30, 0, 0], 0.26, { face: 'rage' }],
    ],
    beg: [28, 16, 52, 120, 48, 116, 84, -14, 14, -88, 0, 0],
  },
};
