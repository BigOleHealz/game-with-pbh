// Innards that a scene holds up to the camera: in someone's hand, on a sword, or still where they belong. Scenes
// list them again on every frame while they draw, in the same units and with the same turns as the rest of their
// drawing, and gore3d.ts makes them solid. Loose ones are in gore.ts.
import { Matrix4 } from 'three';
import type { C2, Pt } from './rig.ts';
import type { Organ } from './world/organs.ts';

/** A place in a scene. Without a z, it is just in front of the fighters. */
export interface Place extends Pt {
  z?: number;
}
export interface ShownOrgan {
  kind: Organ;
  at: Matrix4;
}
export interface Cord {
  p: Required<Place>[];
  /** Half its thickness. */
  r: number;
  /** Muscle, and not intestine. */
  meat: boolean;
}
/** How far in front of the fight line things are held. */
const FRONT = 26;

export const shown = {
  organs: [] as ShownOrgan[],
  cords: [] as Cord[],
  /** From the sheet's pixels back to the fight's units. */
  back: null as DOMMatrix | null,

  /** Start a frame. `c` still has the fight's own units. */
  begin(c: C2) {
    this.organs = [];
    this.cords = [];
    this.back = c.getTransform().inverse();
  },
  organ(c: C2, kind: Organ, at: Place, s = 1, rot = 0) {
    // later ones lie on top of earlier ones
    this.organs.push({ kind, at: this.place(c, at, s, rot, FRONT + this.organs.length * 0.5) });
  },
  /** From something's own units, with y up, to the scene's. */
  place(c: C2, at: Place, s: number, rot: number, front = FRONT) {
    const m = this.back!.multiply(c.getTransform())
        .translate(at.x, at.y)
        .rotate((rot * 180) / Math.PI)
        .scale(s),
      deep = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
    // y is down there and up here
    return new Matrix4().set(m.a, -m.c, 0, m.e, -m.b, m.d, 0, -m.f, 0, 0, deep, at.z ?? front, 0, 0, 0, 1);
  },
  cord(c: C2, p: Place[], r: number, meat = false) {
    const m = this.back!.multiply(c.getTransform());
    this.cords.push({
      p: p.map(({ x, y, z = FRONT - 8 }) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, z })),
      r: r * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)),
      meat,
    });
  },
};
