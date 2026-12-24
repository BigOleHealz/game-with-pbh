// What a blow in an ultimate or finisher is made of. The material decides what flies off it, how the camera
// shakes and which motor of the controller runs, and the force how much. All of it happens on the frame of the
// sound, because it is one call: see `blow` in ultimates/show.ts. How blood looks is up to fx.ts.
import type { Fx } from './fx.ts';
import type { Pt } from './rig.ts';

export interface Stuff {
  /** Camera shake at full force. */
  shake: number;
  /** The heavy motor and the light one, at full force. */
  rumble: [strong: number, weak: number];
  /** What flies off. `k` is the force, from 0 to 1. */
  show(fx: Fx, at: Pt, dir: number, k: number): void;
}
const both = (go: (side: number) => void) => [1, -1].forEach(go),
  some = (most: number, k: number) => Math.round(most * k);

export const STUFF = {
  /** Dry chips, a sharp jolt. */
  bone: {
    shake: 22,
    rumble: [0.6, 1],
    show: (fx, { x, y }, dir, k) => {
      fx.sparks(x, y, dir, some(12, k), ['#f3e2c4', '#fff6e0', '#d8c09a']);
      if (k > 0.5) fx.gore.spill(x, y, dir, some(3, k), 0.8 + k * 0.4, ['bone', 'tooth', 'bone']);
    },
  },
  /** Wet, and more of a heave than a jolt. */
  flesh: {
    shake: 15,
    rumble: [0.7, 0.25],
    show: (fx, { x, y }, _, k) => both((s) => fx.blood(x, y, s, some(16, k), 0.4 + k * 0.5, 2)),
  },
  /** A thin fast spray along the cut, and hardly any weight. */
  blade: {
    shake: 11,
    rumble: [0.25, 1],
    show: (fx, { x, y }, dir, k) => fx.blood(x, y, dir, some(24, k), 0.9 + k * 0.6, 0.6),
  },
  /** All weight. */
  blunt: {
    shake: 27,
    rumble: [1, 0.35],
    show: (fx, { x, y }, _, k) => {
      fx.ring(x, y, 70 + k * 170, '#ffd0a0');
      fx.gore.jolt(x, 160 + k * 240, 3 + k * 11);
    },
  },
  stone: {
    shake: 30,
    rumble: [1, 0.6],
    show: (fx, { x }, _, k) => {
      fx.rubble(x, -4, some(9, k));
      fx.splash(x, some(38, k), 1 + k * 0.7);
      fx.gore.jolt(x, 200 + k * 260, 5 + k * 12);
    },
  },
  steel: {
    shake: 18,
    rumble: [0.5, 1],
    show: (fx, { x, y }, _, k) =>
      both((s) => fx.sparks(x, y, s, some(22, k), ['#fff', '#9ff3ff', '#ffe14a'])),
  },
  wood: {
    shake: 22,
    rumble: [0.8, 0.8],
    show: (fx, { x, y }, dir, k) => fx.sparks(x, y, dir, some(14, k), ['#d9a35a', '#fff1d0', '#8a4a20']),
  },
  /** Nothing to see but the cloth itself. */
  cloth: { shake: 4, rumble: [0, 0.35], show: () => {} },
} satisfies Record<string, Stuff>;
export type StuffId = keyof typeof STUFF;

/** How far a blow of this force pushes the music down, for how long it stays there, and how long it takes to
 *  come back. Small ones leave it alone. */
export const duckFor = (force: number): [to: number, hold: number, back: number] | null =>
  force >= 0.9 ? [0.05, 0.9, 2.4] : force >= 0.6 ? [0.3, 0.12, 0.9] : force >= 0.35 ? [0.6, 0, 0.4] : null;
