import type { Shape } from './hands.ts';

/** Degrees. Limb angles are absolute: 0 = straight down, 90 = forward, 180 = up.
 *  [lean, head, uArm1, fArm1, uArm2, fArm2, thigh1, shin1, thigh2, shin2, bodyRot, weapon] — 1 is the near side. */
export type Pose = number[];
/** Wind-up, contact, and an optional follow-through. */
export type Atk = {
  wind: Pose;
  hit: Pose;
  follow?: Pose;
  /** No streak behind the hands: kicks, and anything that isn't a swing. */
  still?: boolean;
  /** 1 is a clenched fist, 0 an open hand. Only 3D fighters have a use for it. */
  fist?: number;
  /** A shape for both hands, or for the near and the far one. */
  hands?: Shape | [near: Shape, far: Shape];
  /** They run into it: their feet go on taking steps for as long as it lasts. */
  run?: boolean;
  /** They hold themselves up on their hands: those lie flat on the floor, however low the pose puts them. */
  props?: boolean;
  /** How far it takes them off the floor, for the look of it only. In world units. */
  hop?: number;
  /** On the way back from it, for whoever ends up on the floor: poses, each with the frame after the contact that it
   *  lasts until and how fast to blend into it. */
  back?: [until: number, pose: Pose, rate: number][];
  /** While they stand there and wait to be hit: they go from `hit` to this and back once in so many frames. */
  goad?: [every: number, pose: Pose];
};

/** Both legs folded, for crouching poses. */
export const CROUCH = [85, -30, 40, -78];

/** Lifting, carrying, throwing and slamming something heavy, and lying squashed. Shared by every look. */
const UP = [168, 178, -168, -178];
export const HEAVE: Record<'grab' | 'carry' | 'wind' | 'hurl' | 'smash' | 'flat', Pose> = {
  grab: [62, 10, 40, 30, 30, 20, 88, -38, 30, -70, 0, 60],
  carry: [-4, -8, ...UP, 26, -12, -24, -34, 0, 180],
  wind: [-26, -14, 195, 205, -145, -150, 34, -18, -34, -46, 0, 200],
  hurl: [42, -10, 88, 80, 74, 66, 62, -6, -44, -58, 0, 70],
  smash: [66, -4, 58, 40, 48, 34, 74, -14, -38, -66, 0, 40],
  flat: [0, 20, 112, 100, -112, -100, 44, 34, -44, -34, 0, 95],
};

/** Throwing someone: reaching for them, struggling with them, and straining to hold them overhead.
 *  `legs` is a stance, since the 2D fighters lead with the near leg and the 3D ones with the far leg. */
export const wrestle = (legs: Pose, weapon = 0): Record<'reach' | 'clinch' | 'hoist' | 'slam', Pose> => ({
  reach: [34, -14, 84, 88, 74, 84, ...legs, 0, weapon],
  clinch: [16, -6, 70, 100, 70, 100, ...legs, 0, weapon],
  hoist: [-10, -26, 168, 182, 168, 182, ...legs, 0, weapon],
  slam: [58, -4, 50, 40, 46, 36, ...CROUCH, 0, weapon],
});

/** Stuck to a wall, back first. */
export const PINNED: Pose = [-16, -34, -118, -142, -62, -84, 26, -22, -16, -52, 0, 150];

/** What becomes of that while they slide down. */
export const SAGGING: Pose = [6, 44, -34, -12, 10, 22, 8, -34, -4, -48, 0, 150];

/** Tucked up in a roll. The turning is in the fight rules. */
export const TUCK: Pose = [78, 60, 62, 128, 48, 120, 122, -24, 108, -38, 0, 120];

export const mix = (a: Pose, b: Pose, k: number): Pose => a.map((v, i) => v + (b[i] - v) * k);
