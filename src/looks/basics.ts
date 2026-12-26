// The punches and kicks of the 3D fighters. Each has a set that nobody else uses, to match the numbers in
// src/fighters. The poses are explained in src/poses.ts, and boxes in src/moves.ts.
import type { Basic, SpecialId } from '../moves.ts';
import { CROUCH, type Atk, type Pose } from '../poses.ts';
import type { Grapple } from '../rig.ts';

type Basics = Record<Basic, Atk>;
/** Feet planted, weight going forward. */
const PLANT: Pose = [-36, -54, 48, 0];
const BRACE: Pose = [-46, -58, 64, -4];
/** A hand resting on the brim of a hat. */
const HAT: Pose = [132, 218];
/** An arm that has better things to do. */
const HANG: Pose = [6, 14];
/** Scratching the back of his head. */
const SCRATCH: Pose = [128, 232];

/** Long and upright. He keeps people at the end of his arm or his boot, and his hat on. */
export const dusty: Basics = {
  lp: {
    wind: [0, 0, -34, 96, ...HAT, -22, -44, 28, -10, 0, 0],
    hit: [16, -6, 92, 90, ...HAT, ...PLANT, 0, 0],
  },
  // from way back behind him, and right round
  hp: {
    wind: [-28, 6, -124, -96, 84, 112, -20, -36, 34, -16, 0, 0],
    hit: [40, -14, 100, 80, -56, -20, ...BRACE, 0, 0],
    follow: [58, -20, 62, 24, -84, -50, -50, -62, 70, 0, 0, 0],
  },
  // knee to his chest, then the sole of the boot
  lk: {
    wind: [6, -2, 10, 60, ...HAT, 128, 6, -6, -18, 0, 0],
    hit: [-28, 18, -34, 10, ...HAT, 95, 93, -8, -14, 0, 0],
    still: true,
  },
  cl: {
    wind: [22, -6, -20, 90, ...HAT, ...CROUCH, 0, 0],
    hit: [40, -16, 84, 86, ...HAT, ...CROUCH, 0, 0],
  },
  // hands on the floor, both spurs in the air
  chp: {
    wind: [64, -20, 40, 20, 30, 10, ...CROUCH, 0, 0],
    hit: [-46, 26, -34, -14, -22, -4, 146, 152, 128, 120, 0, 0],
    still: true,
    props: true,
    hop: 30,
    hands: 'splay',
  },
  clk: {
    wind: [14, -4, 10, 60, ...HAT, 96, -40, 40, -78, 0, 0],
    hit: [-34, 22, -44, -14, ...HAT, 80, 82, 60, -86, 0, 0],
    still: true,
  },
  alp: {
    wind: [4, 0, -40, 90, ...HAT, 20, -56, 70, -44, 0, 0],
    hit: [30, -8, 66, 64, ...HAT, -16, -70, 56, -50, 0, 0],
  },
  // both boots
  alk: {
    wind: [10, 0, 30, 90, 40, 100, 120, -30, 112, -40, 0, 0],
    hit: [-62, 40, -40, 0, -70, -30, 82, 84, 74, 72, 0, 0],
    still: true,
  },
  // down on his heels
  ahp: {
    wind: [14, 4, 120, 150, 110, 140, 118, -20, 108, -30, 0, 0],
    hit: [-8, 26, 140, 160, -120, -140, 22, 16, 10, 4, 0, 0],
    still: true,
  },
};

/** Always on the move, and everything is some way to throw, tag or swing. */
export const ace: Basics = {
  lp: {
    wind: [4, 0, 30, 120, 30, 140, -26, -48, 30, -12, 0, 0],
    hit: [20, -6, 10, 120, 88, 92, ...PLANT, 0, 0],
    still: true,
  },
  // two hands on a bat that isn't there
  hp: {
    wind: [-14, -6, 24, 168, 44, 160, -20, -46, 44, 10, 0, 0],
    hit: [18, -14, 98, 92, 84, 94, -46, -60, 66, 2, 0, 0],
    follow: [6, -18, 138, 206, 128, 200, -40, -62, 60, 0, 0, 0],
  },
  lk: {
    wind: [14, -4, -40, 40, 70, 120, 96, -30, -24, -40, 0, 0],
    hit: [-6, 0, 60, 120, -50, 10, 84, 96, -26, -34, 0, 0],
    still: true,
  },
  // tags the ground
  cl: {
    wind: [40, -10, -30, 40, 50, 120, ...CROUCH, 0, 0],
    hit: [70, -34, 46, 48, -60, -30, 70, -56, -30, -80, 0, 0],
  },
  // a pitch from underneath
  chp: {
    wind: [34, -10, -130, -120, 60, 80, ...CROUCH, 0, 0],
    hit: [-12, -22, 150, 160, 30, 60, -34, -60, 40, 2, 0, 0],
    follow: [-18, -30, 178, 200, 30, 70, -30, -56, 36, 0, 0, 0],
  },
  clk: {
    wind: [20, -8, 20, 90, 20, 90, -30, -70, 70, -40, 0, 0],
    hit: [-54, 38, -60, -40, 120, 150, 76, 80, 98, -58, 0, 0],
    still: true,
  },
  alp: {
    wind: [10, 0, -30, 110, 60, 110, 20, -60, 66, -44, 0, 0],
    hit: [54, -30, 84, 80, -40, -10, -40, -76, -10, -60, 0, 0],
  },
  // cleats first
  alk: {
    wind: [6, 0, 40, 120, 40, 110, 104, -30, 90, -50, 0, 0],
    hit: [-34, 24, -50, -10, 90, 130, 66, 62, 84, -10, 0, 0],
    still: true,
  },
  // over the top, as if from the mound
  ahp: {
    wind: [-22, 0, -110, -172, 90, 110, 10, -40, 100, -20, 0, 0],
    hit: [48, -10, 66, 46, -50, 10, -50, -100, 58, -30, 0, 0],
  },
};

/** Elbows, knees and heavy hands, all from up close. */
export const stache: Basics = {
  // the point of the elbow
  lp: {
    wind: [2, -2, -30, 100, 70, 160, -24, -46, 34, -12, 0, 0],
    hit: [28, -10, 100, 236, 66, 156, -40, -56, 52, -2, 0, 0],
  },
  hp: {
    wind: [-20, -4, -96, -160, 70, 140, -28, -50, 24, -16, 0, 0],
    hit: [50, -14, 116, 66, -40, 60, -48, -62, 68, -2, 0, 0],
    follow: [66, -20, 50, 10, -60, 40, -52, -66, 74, 2, 0, 0],
  },
  // chops at the thigh
  lk: {
    wind: [6, -2, 40, 130, 60, 150, -50, -80, 10, -20, 0, 0],
    hit: [-16, 6, -56, -20, 74, 158, 66, 70, -8, -22, 0, 0],
    still: true,
  },
  // under the ribs
  cl: {
    wind: [16, 0, -50, 40, 66, 156, ...CROUCH, 0, 0],
    hit: [32, -14, 52, 112, 66, 156, ...CROUCH, 0, 0],
  },
  chp: {
    wind: [54, -6, -30, 40, 60, 150, ...CROUCH, 0, 0],
    hit: [-12, -20, 134, 176, 10, 120, -24, -44, 30, 0, 0, 0],
  },
  clk: {
    wind: [44, -20, 50, 110, 50, 120, -40, -90, 60, -60, 0, 0],
    hit: [8, 0, 60, 150, 70, 160, 78, 80, 40, -84, 0, 0],
    still: true,
  },
  // elbow first, straight down
  alp: {
    wind: [-6, 0, 170, 270, 60, 140, 26, -50, 70, -44, 0, 0],
    hit: [40, -10, 62, 196, 50, 130, -10, -76, 56, -56, 0, 0],
  },
  alk: {
    wind: [4, 0, 120, 140, 120, 140, 30, -70, 20, -60, 0, 0],
    hit: [-14, 8, 40, 60, 50, 70, 104, -36, -20, -58, 0, 0],
    still: true,
  },
  ahp: {
    wind: [-26, -14, 176, 206, 166, 198, 20, -80, 40, -80, 0, 0],
    hit: [62, -6, 52, 34, 56, 38, -20, -90, 46, -66, 0, 0],
  },
};

/** Half asleep. His limbs get there because they are long, and the rest of him follows if it has to. */
export const snooze: Basics = {
  lp: {
    wind: [-2, 16, -40, 10, ...HANG, -16, -30, 20, -6, 0, 0],
    hit: [8, 22, 104, 100, ...HANG, -26, -40, 36, -2, 0, 0],
    hands: ['palm', 'open'],
  },
  // nods off
  hp: {
    wind: [-20, -24, -10, 6, 4, 16, -14, -24, 16, -4, 0, 0],
    hit: [84, 24, 14, 2, -16, -26, -48, -62, 58, -8, 0, 0],
    follow: [92, 34, 20, 8, 4, -8, -50, -64, 66, -20, 0, 0],
    still: true,
    fist: 0.2,
  },
  lk: {
    wind: [-10, 8, -10, 10, ...SCRATCH, 60, 0, -4, -12, 0, 0],
    hit: [-34, 26, -16, 4, ...SCRATCH, 102, 102, -10, -14, 0, 0],
    still: true,
    fist: 0.3,
  },
  cl: {
    wind: [26, 10, -20, 30, 20, 30, ...CROUCH, 0, 0],
    hit: [44, 0, 74, 78, 14, 24, ...CROUCH, 0, 0],
    hands: ['palm', 'open'],
  },
  // arms out, and a good stretch
  chp: {
    wind: [46, 20, 10, 60, 20, 70, ...CROUCH, 0, 0],
    hit: [-16, -30, -138, -164, 138, 164, -12, -12, 14, 6, 0, 0],
    hands: 'splay',
  },
  // down on one elbow
  clk: {
    wind: [10, 14, -20, 10, 10, 30, ...CROUCH, 0, 0],
    hit: [-72, 60, -40, -84, 30, 60, 90, 88, 84, 20, 0, 0],
    still: true,
    fist: 0.3,
  },
  alp: {
    wind: [0, 10, 150, 190, ...HANG, 20, -40, 50, -30, 0, 0],
    hit: [18, 16, 74, 70, ...HANG, 0, -44, 40, -36, 0, 0],
    hands: ['palm', 'open'],
  },
  alk: {
    wind: [-10, 10, -10, 20, ...SCRATCH, 60, 10, 20, -40, 0, 0],
    hit: [-40, 30, -20, 0, ...SCRATCH, 78, 78, 26, -24, 0, 0],
    still: true,
    fist: 0.3,
  },
  // a belly flop
  ahp: {
    wind: [-10, -20, 150, 170, 140, 160, -10, -30, 10, -20, 30, 0],
    hit: [-8, -30, 150, 160, 100, 110, -14, -24, 6, 0, 84, 0],
    still: true,
    hands: 'splay',
  },
};

/** A hand held out behind, palm up, as if none of this were their doing. */
const FLAIR: Pose = [-96, -62];
/** Never square on, always with a flourish, and never where you would put your guard. */
export const folly: Basics = {
  // two fingers
  lp: {
    wind: [-2, 4, 40, 150, ...FLAIR, -18, -34, 24, -8, 0, 0],
    hit: [22, -8, 98, 102, ...FLAIR, -40, -50, 46, 0, 0, 0],
    hands: 'point',
  },
  // the whole arm, right round, with the hand open
  hp: {
    wind: [-20, -10, -150, -168, 60, 128, -10, -26, 40, -20, 0, 0],
    hit: [26, 8, 104, 98, -96, -110, -44, -56, 62, 4, 0, 0],
    follow: [44, 18, 40, 8, -120, -150, -46, -60, 72, 10, 0, 0],
    hands: 'splay',
  },
  // skirts out, toe up
  lk: {
    wind: [18, 10, -40, -70, -46, -76, 84, -54, -10, -30, 0, 0],
    hit: [-16, 14, -58, -84, -62, -90, 88, 104, -16, -20, 0, 0],
    still: true,
  },
  cl: {
    wind: [30, -8, -40, 40, ...FLAIR, ...CROUCH, 0, 0],
    hit: [52, -26, 74, 60, ...FLAIR, ...CROUCH, 0, 0],
    hands: 'pinch',
  },
  // hands down, heels over
  chp: {
    wind: [70, -10, 60, 40, 30, 10, 30, -60, -20, -80, 20, 0],
    hit: [-20, 30, 176, 178, 160, 168, 150, 158, 70, 84, 150, 0],
    follow: [-10, 10, 172, 176, 168, 172, 110, 120, 30, 40, 215, 0],
    // all the way over: the feet land first, and the hips and the shoulders come up over them
    back: [
      [7, [-10, 10, 172, 176, 168, 172, 110, 120, 30, 40, 215, 0], 0.4],
      [10, [-18, -6, 166, 174, 158, 166, 46, 16, 4, -24, 258, 0], 0.42],
      [14, [-26, -20, 160, 170, 150, 160, -34, -76, -12, -66, 296, 0], 0.4],
      [18, [-24, -26, 140, 160, 110, 140, 16, -44, 40, -30, 336, 0], 0.4],
    ],
    still: true,
    hands: 'splay',
  },
  clk: {
    wind: [34, -14, 20, 90, ...FLAIR, 40, -80, 30, -90, 0, 0],
    hit: [-44, 34, -70, -40, -100, -60, 84, 90, 40, -96, 0, 0],
    still: true,
  },
  alp: {
    wind: [-6, 0, 140, 190, ...FLAIR, 40, -60, 70, -60, 0, 0],
    hit: [36, -14, 72, 62, ...FLAIR, 10, -80, 60, -70, 0, 0],
    hands: 'point',
  },
  // a split
  alk: {
    wind: [0, 0, 90, 130, -80, -120, 110, -40, 100, -60, 0, 0],
    hit: [6, 0, 100, 110, -100, -110, 92, 94, -88, -92, 0, 0],
    still: true,
  },
  // head over heels, bells first
  ahp: {
    wind: [20, 20, 110, 150, 100, 140, 100, -40, 90, -50, 40, 0],
    hit: [40, 24, -60, -90, -70, -100, 60, -60, 40, -80, 62, 0],
    still: true,
  },
};

/** Both paws, reaching. */
const HUG: Pose = [96, 92, 88, 84];
/** Tucked in behind the teeth. */
const TUCKED: Pose = [40, 120, 40, 116];

/** Arms far too short to box with, so the rest of the body comes along. */
export const nibbles: Basics = {
  lp: {
    wind: [-4, -6, 150, 176, 40, 100, -26, -48, 30, -12, 0, 0],
    hit: [34, -16, 84, 74, 30, 90, -40, -58, 54, -4, 0, 0],
    hands: 'splay',
  },
  // jaws open, both arms out, off the floor
  hp: {
    wind: [30, -14, -50, -10, -40, 0, -40, -84, 44, -60, 0, 0],
    hit: [34, -40, ...HUG, -30, -62, -44, -80, 24, 0],
    follow: [24, 14, ...HUG, 60, -10, 50, -20, 10, 0],
    still: true,
    hands: 'splay',
  },
  // both feet
  lk: {
    wind: [10, 0, ...TUCKED, 110, -30, 104, -40, 0, 0],
    hit: [-20, 34, -40, 0, -56, -20, 92, 96, 82, 86, -50, 0],
    still: true,
    hands: 'splay',
  },
  cl: {
    wind: [30, -20, -20, 30, -10, 40, ...CROUCH, 0, 0],
    hit: [66, -52, 40, 26, 34, 20, -44, -70, 40, -60, 0, 0],
    still: true,
    hands: 'splay',
  },
  // straight up, ears first
  chp: {
    wind: [44, 10, -40, -20, -30, -10, ...CROUCH, 0, 0],
    hit: [-4, -12, -30, -16, 24, 10, -10, -30, 6, -24, 0, 0],
    still: true,
  },
  // goes flat, and the legs go round
  clk: {
    wind: [40, -20, 50, 60, 40, 50, ...CROUCH, 0, 0],
    hit: [-20, 20, -50, -80, -30, -70, 92, 96, 78, 70, -46, 0],
    still: true,
    hands: 'splay',
  },
  alp: {
    wind: [0, -6, 150, 180, 60, 110, 20, -56, 60, -46, 0, 0],
    hit: [44, -26, 70, 60, 20, 80, -14, -64, 40, -60, 0, 0],
    hands: 'splay',
  },
  alk: {
    wind: [10, 0, ...TUCKED, 100, -40, 96, -46, 0, 0],
    hit: [-30, 30, 130, 150, 120, 140, 66, 60, 52, 46, 0, 0],
    still: true,
    hands: 'splay',
  },
  // teeth first, straight down
  ahp: {
    wind: [-26, -30, 160, 190, 150, 180, 10, -60, 30, -70, 0, 0],
    hit: [30, -44, 60, 40, 52, 34, -50, -70, -34, -60, 44, 0],
    still: true,
    hands: 'splay',
  },
};

/** Low and wide. Everything comes from the hips and through a gauntlet, or straight down. */
export const gozan: Basics = {
  // spikes first, off the back shoulder
  lp: {
    wind: [18, -10, -58, 26, 40, 90, -28, -46, 34, -12, 0, 0],
    hit: [38, -22, 92, 84, -10, 50, -46, -60, 58, -4, 0, 0],
  },
  // over the top with an open claw, and on down to the floor
  hp: {
    wind: [-26, -6, 206, 236, 54, 80, -24, -44, 26, -18, 0, 0],
    hit: [48, -20, 96, 78, -66, -30, -52, -66, 74, -8, 0, 0],
    follow: [70, -16, 40, 14, -84, -50, -56, -74, 78, -12, 0, 0],
    hands: ['splay', 'fist'],
  },
  // the whole leg, like something that hates doors
  lk: {
    wind: [14, -10, -30, 40, 40, 90, 124, -4, -14, -32, 0, 0],
    hit: [-22, 6, -60, -10, -70, -20, 98, 90, -10, -24, 0, 0],
    still: true,
  },
  // both fists through the ground floor
  cl: {
    wind: [40, -20, -40, 40, 20, 70, ...CROUCH, 0, 0],
    hit: [58, -34, 76, 80, 30, 60, ...CROUCH, 0, 0],
  },
  // takes hold of something with roots, and stands up
  chp: {
    wind: [70, -10, 20, 6, 24, 10, 88, -36, 48, -80, 0, 0],
    hit: [-20, -34, 156, 176, 146, 166, -30, -44, 34, 0, 0, 0],
    follow: [-32, -44, 186, 214, 176, 204, -26, -40, 30, 2, 0, 0],
    hands: 'grip',
  },
  // an axe with a shin for a blade
  clk: {
    wind: [38, -14, 60, 30, -40, 20, -50, -96, 62, -40, 0, 0],
    hit: [-20, 6, -70, -30, -50, -14, 78, 80, 50, -92, 0, 0],
    still: true,
  },
  alp: {
    wind: [20, -10, -70, 40, 30, 90, 40, -74, 80, -52, 0, 0],
    hit: [56, -34, 74, 50, -30, 40, 10, -86, 60, -64, 0, 0],
  },
  // both knees, with all of him on top
  alk: {
    wind: [6, -10, 60, 110, 60, 110, 90, -40, 84, -50, 0, 0],
    hit: [-10, 10, -70, -30, -80, -40, 92, 20, 84, 8, 0, 0],
    still: true,
  },
  ahp: {
    // horns first, with his arms swept back out of their way
    wind: [-34, -30, 60, 100, 50, 90, 40, -76, 66, -60, -14, 0],
    hit: [30, 16, -96, -124, -108, -138, -40, -70, -24, -86, 30, 0],
    still: true,
  },
};

/** Hooves, hams and whatever weighs most, in that order. */
export const swine: Basics = {
  // a trotter in the face, with the other arm out for balance
  lp: {
    wind: [-6, 2, -20, 104, -40, 30, -26, -44, 30, -12, 0, 0],
    hit: [18, -12, 92, 88, -76, -30, -34, -48, 48, -2, 0, 0],
  },
  // the whole ham, from behind the wings
  hp: {
    wind: [-24, -6, -112, -60, 58, 96, -20, -34, 30, -18, 0, 0],
    hit: [34, -14, 96, 90, -92, -50, -42, -56, 62, -4, 0, 0],
    follow: [44, -10, 58, 40, -104, -70, -44, -58, 66, -6, 0, 0],
  },
  // hock first
  lk: {
    wind: [4, -6, 40, 100, -50, 20, 98, -10, -10, -24, 0, 0],
    hit: [-22, 8, 70, 110, -96, -60, 92, 84, -6, -16, 0, 0],
    still: true,
  },
  cl: {
    wind: [20, -10, -20, 70, 30, 90, ...CROUCH, 0, 0],
    hit: [38, -20, 80, 82, -40, 10, ...CROUCH, 0, 0],
  },
  // both arms, off the floor and over his own head
  chp: {
    wind: [46, -6, 10, 0, 16, 6, ...CROUCH, 0, 0],
    hit: [-18, -30, 160, 176, 150, 168, -24, -38, 30, 0, 0, 0],
    follow: [-26, -38, 184, 204, 172, 194, -22, -36, 28, 0, 0, 0],
  },
  // snuffling along the floor behind a hoof
  clk: {
    wind: [34, -8, 40, 60, -30, 10, -40, -90, 60, -40, 0, 0],
    hit: [-16, 0, -60, -20, -80, -40, 76, 80, 54, -88, 0, 0],
    still: true,
  },
  alp: {
    wind: [-4, 0, 130, 176, -90, -120, 34, -64, 70, -50, 0, 0],
    hit: [38, -16, 70, 58, -100, -120, 10, -70, 56, -62, 0, 0],
  },
  // both hooves out in front, sitting on nothing
  alk: {
    wind: [10, -6, 60, 110, -60, -90, 96, -30, 88, -36, 0, 0],
    hit: [-20, 6, 116, 150, -118, -150, 84, 60, 72, 44, 0, 0],
    still: true,
  },
  // takes a seat
  ahp: {
    wind: [34, 10, 60, 100, 50, 96, 124, -20, 116, -30, 0, 0],
    hit: [-10, 14, 140, 172, -130, -164, 100, 40, 90, 24, 0, 0],
    still: true,
  },
};

/** What tells apart the specials of those four who otherwise started from the same ones. */
export const specials: Record<'dusty' | 'ace' | 'stache' | 'snooze', Partial<Record<SpecialId, Atk>>> = {
  dusty: {
    // a ringer: from down behind his boots, and let go at eye level
    sp: {
      wind: [26, -20, -96, -76, 60, 96, -34, -60, 52, -16, 0, 0],
      hit: [14, -10, 104, 112, -34, -8, -44, -66, 54, -4, 0, 0],
      follow: [0, -4, 146, 160, -44, -20, -40, -62, 44, -4, 0, 0],
      hands: ['grip', 'open'],
    },
    // shoulder first, one hand on his hat, and he doesn't stop running
    fsp: {
      wind: [24, -16, -34, 40, ...HAT, -30, -62, 54, -28, 0, 0],
      hit: [46, -34, 66, 128, ...HAT, -30, -50, 40, -10, 0, 0],
      follow: [30, -20, 74, 118, ...HAT, -40, -58, 58, -4, 0, 0],
      still: true,
      run: true,
    },
  },
  ace: {
    // the front foot comes up, and then all of him goes round after the bat
    fsp: {
      wind: [-20, 2, 24, 168, 44, 160, -8, -30, 92, -26, 0, 226],
      hit: [22, -18, 96, 94, 88, 90, -50, -74, 58, -2, 0, 92],
      follow: [2, -22, 150, 196, 140, 188, -40, -84, 46, -2, 0, 262],
      hands: 'grip',
    },
  },
  stache: {
    // head down, both arms out for the legs, and the back foot drives
    sp: {
      wind: [44, -30, -20, 50, 10, 70, 82, -40, 10, -86, 0, 0],
      hit: [80, -58, 92, 84, 84, 78, 88, -34, -34, -96, 0, 0],
      hands: 'open',
      still: true,
    },
    // off one foot, knee up, and then the leg kicks back as the fist goes out
    fsp: {
      wind: [12, -8, -66, 30, 74, 120, 74, -30, -8, -40, 0, 0],
      hit: [42, -34, 98, 94, -40, 40, -58, -112, 4, -54, 0, 0],
      follow: [50, -30, 80, 60, -56, 10, -40, -70, 56, -10, 0, 0],
      hop: 108,
    },
  },
  snooze: {
    // the slipper leaves by the foot that it was on
    sp: {
      wind: [16, 14, 30, 60, -20, 20, -46, -116, 10, -14, 0, 0],
      hit: [-22, 20, -34, 4, 46, 78, 88, 86, -6, -16, 0, 0],
      follow: [-26, 16, -50, -14, 60, 84, 104, 110, -6, -16, 0, 0],
      still: true,
      fist: 0.1,
    },
    // fast asleep, arms out, into whoever is there
    fsp: {
      wind: [-10, 34, 40, 60, 30, 48, -18, -44, 26, -10, 0, 0],
      hit: [10, 40, 92, 82, 100, 88, -24, -44, 34, -10, 0, 0],
      // onto their shoulder
      follow: [38, 44, 70, 40, 84, 50, -34, -54, 48, -6, 0, 0],
      hands: 'open',
      run: true,
    },
  },
};

/** A knee up high, and a boot coming down. */
const up: Pose = [100, -16],
  down: Pose = [-14, -56],
  /** Knees either side of someone on the floor. */
  ASTRIDE: Pose = [66, -78, 58, -86],
  /** A punch from up there, with the near fist or the far one, that lands at `at`. */
  punch = (at: number, near: boolean): Grapple['poses'] => {
    const fists = (out: Pose, back: Pose): Pose => [...(near ? out : back), ...(near ? back : out)];
    return [
      [at - 2, [18, 6, ...fists([-84, 20], [58, 30]), ...ASTRIDE, 0, 0], 0.5],
      [at + 3, [60, 8, ...fists([58, 30], [-84, 20]), ...ASTRIDE, 0, 0], 0.85],
    ];
  };
/** What some of them go on to do to whoever a special has caught. */
export const holds: Record<'dusty' | 'stache' | 'swine', Partial<Record<SpecialId, Grapple>>> = {
  dusty: {
    // a boot on every part of them, and a hand on his hat
    fsp: {
      poses: [
        [5, [48, -36, 60, 120, ...HAT, -30, -50, 40, -10, 0, 0], 0.6],
        ...[9, 13, 17, 21, 25].map((until, i): Grapple['poses'][number] => [
          until,
          [
            22,
            8,
            i % 2 ? 70 : -40,
            i % 2 ? 128 : 30,
            ...HAT,
            ...(i % 2 ? down : up),
            ...(i % 2 ? up : down),
            0,
            0,
          ],
          0.62,
        ]),
        // pulls up on his heels
        [46, [-16, -4, 26, 84, ...HAT, 20, -4, 52, 30, 0, 0], 0.32],
      ],
      grips: [],
    },
  },
  stache: {
    sp: {
      poses: [
        [5, [66, -40, 80, 70, 72, 64, 74, -40, -30, -80, 0, 0], 0.7],
        [12, [58, -20, 74, 60, 70, 60, 84, -50, 20, -88, 0, 0], 0.5],
        ...punch(21, true),
        ...punch(28, false),
        ...punch(34, true),
        // and one with everything
        [42, [-20, -14, 176, 204, 166, 198, ...ASTRIDE, 0, 0], 0.45],
        [50, [66, 6, 50, 24, 56, 34, ...ASTRIDE, 0, 0], 0.9],
        [66, [16, -10, 10, 60, 30, 90, 40, -60, 10, -50, 0, 0], 0.2],
      ],
      grips: [[0, 9, 'foot', 'both']],
    },
  },
  swine: {
    // stays where he fell for a moment. It is comfortable down there
    dsp: {
      poses: [
        [7, [-10, -40, 128, 146, -120, -140, -34, -46, -22, -58, 82, 0], 0.8],
        [13, [-16, -46, 150, 168, -96, -110, -30, -70, -18, -30, 78, 0], 0.4],
        [19, [-4, -30, 118, 130, -112, -130, -30, -30, -20, -76, 84, 0], 0.4],
        [38, [44, -20, 34, 16, 26, 8, 60, -60, 20, -86, 30, 0], 0.24],
      ],
      grips: [],
    },
    bsp: {
      poses: [
        [21, [-10, -14, 110, 150, 100, 140, -30, -44, 40, -10, 0, 0], 0.35],
        // left to right, and back again
        ...[24, 34, 44].flatMap((at): Grapple['poses'] => [
          [at - 2, [-14, -26, 100, 150, 92, 142, -30, -44, 40, -10, 0, 0], 0.4],
          [at + 3, [10, 16, 100, 150, 92, 142, -32, -46, 44, -8, 0, 0], 0.75],
        ]),
        [52, [-22, -34, 100, 150, 92, 142, -28, -42, 38, -12, 0, 0], 0.35],
        [62, [34, 10, 40, 30, 20, 20, -44, -58, 62, -6, 0, 0], 0.8],
        [78, [-10, -20, 30, 150, -20, 20, -24, -36, 30, -6, 0, 0], 0.2],
      ],
      grips: [[0, 53, 'waist', 'both']],
    },
  },
};
