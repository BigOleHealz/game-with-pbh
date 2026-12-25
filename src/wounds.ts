// What a match does to a fighter's body: where they were hit, how deep it went, and what has torn open since.
// Nothing here draws. puppet.ts shows it on the 3D fighters, scars.ts on the drawn ones.
import { clamp, type Joints, type Pt } from './rig.ts';

const R = (a: number, b: number) => a + Math.random() * (b - a);

/** A blow that has just landed, in the fight's units. */
export interface Blow extends Pt {
  /** The way it pushes. */
  dir: number;
  /** 0 to 1. */
  force: number;
  slash: boolean;
}
/** What shows at the bottom of a deep wound. */
export const INSIDE = { limb: 0, ribs: 1, skull: 2, teeth: 3, guts: 4, meat: 5 } as const;
export type Inside = keyof typeof INSIDE;
type V3 = [number, number, number];

/** A wound on a 3D fighter, in the units of the model at rest, so that it moves with the skin. */
export interface Mark {
  at: V3;
  r: number;
  /** 0.2 tears cloth and skin, 0.4 shows flesh, 0.65 shows what is inside. */
  depth: number;
  /** Half of a slash, from its middle to its end. */
  cut: V3;
  /** The way the bone below runs. */
  grain: V3;
  inside: Inside;
}
/** A wound on a drawn fighter. */
export interface Scar {
  /** The limb it is on: the `seed` of that Part. */
  part: number;
  /** How far along, and how far off the middle from -1 to 1. */
  t: number;
  off: number;
  /** Compared to the width of the limb. */
  r: number;
  depth: number;
  slash: boolean;
  inside: Inside;
  seed: number;
}

/** Blood that has just landed on them, in the fight's units. */
export interface Splash extends Pt {
  z: number;
  /** How wide it spreads. */
  r: number;
}
/** Blood on a drawn fighter: where it is as for a Scar, and how wide in world units. */
export type Spot = Pick<Scar, 'part' | 't' | 'off' | 'r' | 'seed'>;
/** The most splashes a drawn fighter wears. */
const MAX_SPOTS = 46;

/** Ticks between one splash on a drawn fighter and the next drying up. */
const DRY = 45;

/** The most wounds from blows on one fighter. After that, the nearest one gets worse. */
export const MAX_WOUNDS = 12;
/** Health lost over the match that makes a fighter about two thirds wrecked. */
const TOLL = 95;

/** The limbs of a fighter, and how thick they are. A far one is only picked when nothing nearer was hit. */
type Limb = [a: keyof Joints, b: keyof Joints, part: number, inside: Inside, far: number, thick: number];
const LIMBS: Limb[] = [
  ['s1', 'e1', 50, 'limb', 0, 15],
  ['e1', 'h1', 51, 'limb', 0, 13],
  ['hip', 'k1', 30, 'limb', 0, 20],
  ['k1', 'f1', 31, 'limb', 0, 15],
  ['hip', 'chest', 40, 'ribs', 0, 36],
  ['head', 'head', 60, 'skull', 0, 30],
  ['s2', 'e2', 10, 'limb', 30, 15],
  ['e2', 'h2', 11, 'limb', 30, 13],
  ['hip', 'k2', 20, 'limb', 30, 20],
  ['k2', 'f2', 21, 'limb', 30, 15],
];
/** How far along a limb a place is, from 0 to 1, and how far from its middle. */
function along(o: Pt, j: Joints, [a, b]: Limb) {
  const p = j[a],
    q = j[b],
    dx = q.x - p.x,
    dy = q.y - p.y,
    t = clamp(((o.x - p.x) * dx + (o.y - p.y) * dy) / (dx * dx + dy * dy || 1));
  return { t, d: Math.hypot(p.x + dx * t - o.x, p.y + dy * t - o.y) };
}
/** Whether a place is inside a body. */
export const within = (x: number, y: number, z: number, j: Joints) =>
  Math.abs(z) < 40 && LIMBS.some((l) => Math.hypot(along({ x, y }, j, l).d, z) < l[5]);

export class Wounds {
  /** Health lost since the match began. A new round gives health back, but not skin. */
  lost = 0;
  /** Blows the 3D figure has yet to look up on its skin. */
  fresh: Blow[] = [];
  marks: Mark[] = [];
  scars: Scar[] = [];
  /** Blood the 3D figure has yet to look up on its skin. */
  splashes: Splash[] = [];
  spots: Spot[] = [];
  /** Ticks of drying that the 3D figure has yet to show. */
  dried = 0;
  /** The belly is open, 0 to 1. */
  belly = 0;

  /** How wrecked they are, from 0 towards 1. */
  get level() {
    return 1 - Math.exp(-this.lost / TOLL);
  }
  /** Changes whenever the wounds do, for pictures that are kept. */
  get key() {
    const sum = this.marks.reduce((s, m) => s + m.depth, 0);
    return `${this.marks.length}/${sum.toFixed(1)}/${this.belly}`;
  }

  /** `j` is the body as it was when it was hit. */
  strike(b: Blow, j: Joints) {
    this.fresh.push(b);
    if (this.fresh.length > 4) this.fresh.shift();
    let best = LIMBS[0],
      near = 1e9,
      far = 0;
    for (const l of LIMBS) {
      const { t, d } = along(b, j, l);
      if (d + l[4] < near) [best, near, far] = [l, d + l[4], t];
    }
    worsen(
      this.scars,
      {
        part: best[2],
        t: clamp(far + R(-0.18, 0.18), 0.12, 0.9),
        off: R(-0.45, 0.45),
        r: 0.4 + b.force * 0.45,
        depth: this.bite(b.force),
        slash: b.slash,
        inside: best[3],
        seed: Math.floor(R(0, 999)),
      },
      (a, c) => (a.part === c.part ? Math.abs(a.t - c.t) : 9 + Math.abs(a.part - c.part)),
      0.22,
      1,
    );
  }
  /** Someone's blood lands on them. */
  splash(s: Splash, j: Joints) {
    this.splashes.push(s);
    if (this.splashes.length > 24) this.splashes.shift();
    let best = LIMBS[0],
      near = 1e9,
      far = 0;
    for (const l of LIMBS) {
      const { t, d } = along(s, j, l);
      if (d - l[5] < near) [best, near, far] = [l, d - l[5], t];
    }
    this.spots.push({ part: best[2], t: far, off: R(-0.8, 0.8), r: s.r, seed: Math.floor(R(0, 40)) });
    if (this.spots.length > MAX_SPOTS) this.spots.shift();
  }
  /** One tick in which blood that landed on them dries and flakes off. Wounds stay. */
  dry() {
    if (++this.dried % DRY === 0) this.spots.shift();
  }
  /** The same blow cuts deeper into someone who is already in pieces. */
  bite(force: number) {
    return clamp(0.1 + force * (0.38 + this.level * 0.55), 0, 1);
  }
  mark(m: Mark) {
    worsen(this.marks, m, (a, b) => Math.hypot(...a.at.map((v, i) => v - b.at[i])), 0.05, 0.095);
  }
}

/** Add a wound, or deepen the one that is already there. `reach` is how near counts as the same place. */
export function worsen<T extends { r: number; depth: number }>(
  all: T[],
  w: T,
  gap: (a: T, b: T) => number,
  reach: number,
  widest: number,
) {
  let old: T | undefined,
    near = Infinity;
  for (const o of all) {
    const d = gap(o, w);
    if (d < near) [old, near] = [o, d];
  }
  if (!old || (near > reach && all.length < MAX_WOUNDS)) {
    all.push(w);
    return;
  }
  old.depth = Math.min(1, Math.max(old.depth, w.depth) + w.depth * 0.2);
  old.r = Math.min(widest, Math.max(old.r, w.r) * 1.04);
}

/** Wounds that open by themselves as the match takes its toll. `from` is the level at which they start. */
export const opened = (level: number, from: number, most: number) =>
  level <= from ? 0 : Math.min(most, 0.2 + ((level - from) / 0.3) * most);
