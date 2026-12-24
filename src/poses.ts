/** Degrees. Limb angles are absolute: 0 = straight down, 90 = forward, 180 = up.
 *  [lean, head, uArm1, fArm1, uArm2, fArm2, thigh1, shin1, thigh2, shin2, bodyRot, weapon] — 1 is the near side. */
export type Pose = number[];
/** Wind-up, contact, and an optional follow-through. */
export type Atk = { wind: Pose; hit: Pose; follow?: Pose };

/** Both legs folded, for crouching poses. */
export const CROUCH = [85, -30, 40, -78];

export const mix = (a: Pose, b: Pose, k: number): Pose => a.map((v, i) => v + (b[i] - v) * k);
