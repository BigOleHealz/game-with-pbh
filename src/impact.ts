// How hard each hit lands. Its pause, shake, gore, sparks and rumble are all set here, so the steps between
// a jab and a killing blow stay clear. The fight rules use only `stop`. Sounds are in audio.ts.
import { isSpecial, type MoveId } from './moves.ts';

/** From weakest to strongest. A counter hit is one of these with COUNTER on top. */
export const POWERS = ['light', 'heavy', 'special', 'kill'] as const;
export type Power = (typeof POWERS)[number];

export interface Feel {
  /** Ticks that both fighters freeze for. */
  stop: number;
  /** Camera shake, and how far whoever was hit rattles during the pause. */
  shake: number;
  jolt: number;
  /** How far the camera is thrown the way the blow goes, in pixels. It moves in by a thousandth for each. */
  kick: number;
  /** The least gore it brings out. A move can ask for more. */
  gore: number;
  sparks: number;
  /** Controller motors from 0 to 1 (the slow heavy one, and the fast light one), and for how long in ms. */
  rumble: [strong: number, weak: number, ms: number];
}

const HIT: Record<Power, Feel> = {
  light: { stop: 6, shake: 5, jolt: 5, kick: 3, gore: 1, sparks: 8, rumble: [0.05, 0.35, 70] },
  heavy: { stop: 11, shake: 13, jolt: 11, kick: 20, gore: 3, sparks: 16, rumble: [0.5, 0.5, 150] },
  special: { stop: 15, shake: 18, jolt: 15, kick: 32, gore: 4, sparks: 24, rumble: [0.7, 0.6, 220] },
  kill: { stop: 24, shake: 30, jolt: 22, kick: 46, gore: 6, sparks: 34, rumble: [1, 1, 450] },
};
/** Added when the victim was hit out of their own attack. */
const COUNTER: Feel = { stop: 5, shake: 4, jolt: 4, kick: 8, gore: 1, sparks: 12, rumble: [0.2, 0.2, 70] };
/** A blocked hit: shorter, and with no gore at all. */
const BLOCK: Record<Power, Feel> = {
  light: { stop: 4, shake: 2, jolt: 2, kick: 0, gore: 0, sparks: 10, rumble: [0, 0.2, 50] },
  heavy: { stop: 8, shake: 6, jolt: 4, kick: 8, gore: 0, sparks: 18, rumble: [0.2, 0.3, 90] },
  special: { stop: 10, shake: 8, jolt: 6, kick: 12, gore: 0, sparks: 24, rumble: [0.3, 0.4, 120] },
  kill: { stop: 10, shake: 8, jolt: 6, kick: 12, gore: 0, sparks: 24, rumble: [0.3, 0.4, 120] },
};

export function hitFeel(p: Power, counter = false): Feel {
  const h = HIT[p];
  if (!counter) return h;
  const c = COUNTER,
    r = h.rumble.map((v, i) => (i < 2 ? Math.min(1, v + c.rumble[i]) : v + c.rumble[i]));
  return {
    stop: h.stop + c.stop,
    shake: h.shake + c.shake,
    jolt: h.jolt + c.jolt,
    kick: h.kick + c.kick,
    gore: h.gore + c.gore,
    sparks: h.sparks + c.sparks,
    rumble: r as Feel['rumble'],
  };
}
export const blockFeel = (p: Power): Feel => BLOCK[p];

/** Full-screen impact frames, one a tick, for the moments that are rare: a counter hit, and the blow that ends a round.
 *  They would only be in the way of the gore of any other. They are over before the pause is, so they never cover a
 *  moment when someone can act. */
export function impactFrames(p: Power, counter = false): number[] {
  if (p === 'kill') return [1, 1, 2, 2, 3, 3];
  if (!counter) return [];
  return p === 'light' ? [2] : [2, 2, 1];
}

/** What a counter hit is worth: damage, and extra ticks of stun. */
export const COUNTER_HIT = { dmg: 1.2, stun: 6 };

export function powerOf(mv: MoveId): Power {
  if (isSpecial(mv) || mv === 'super') return 'special';
  return mv === 'hp' || mv === 'chp' || mv === 'ahp' ? 'heavy' : 'light';
}
