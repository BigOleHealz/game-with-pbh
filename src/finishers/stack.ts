// A body in slices, one on top of the other, for as long as nobody takes one away. Then the rest drops down by one,
// the way it does in daruma otoshi, where the head has to be the last one left.
import { Vector3 } from 'three';
import { severed, type Piece } from '../gore.ts';
import { ramp } from './kit.ts';

interface Slab {
  p: Piece;
  /** From the bottom, and from there where each limb of it was when it was cut. */
  row: number;
  was: Vector3[];
}
const R = (a: number, b: number) => a + Math.random() * (b - a);

export class Stack {
  /** How many slices there are under the head. */
  readonly rows: number;
  /** Where the middle is from left to right, and how high each cut was. The last is the neck. */
  readonly x: number;
  private slabs: Slab[];
  private cuts: number[];
  private gone = new Set<number>();
  /** How high the middle of the head is above the neck. */
  readonly chin: number;
  /** What brings its underside to the floor, and how high up it began. */
  readonly foot: number;
  readonly up: number;

  private constructor(slabs: Slab[], x: number) {
    this.slabs = slabs;
    this.x = x;
    this.rows = Math.max(...slabs.map((s) => s.row));
    const low = Math.min(
      ...slabs.flatMap(({ p }) => p.part!.limp.solids.flatMap((s) => s.tips.map((t) => t.y))),
    );
    this.cuts = Array.from({ length: this.rows + 1 }, (_, r) => {
      const ends = slabs
        .filter((s) => s.row === r)
        .flatMap(({ p }) => p.part!.mouths.filter((m) => m.n.y < -0.7).map((m) => m.at.y));
      return r && ends.length ? ends.reduce((a, b) => a + b) / ends.length : low;
    });
    this.up = low;
    this.foot = 1 - low;
    const head = slabs.find((s) => s.row === this.rows)!;
    this.chin = head.p.part!.limp.middle(new Vector3()).y - this.cuts[this.rows];
  }

  /** Take hold of everybody who has just been cut into cubes. Drawn fighters can't be held. */
  static of(pieces: Piece[], x: number): Stack | null {
    const slabs = pieces.flatMap((p): Slab[] => {
      if (!severed(p) || !p.part || p.gone) return [];
      const name = p.part.remains.names[p.part.index],
        row = name === 'body' ? 8 : +(/^row(\d)/.exec(name)?.[1] ?? -1);
      return row < 0 ? [] : [{ p, row, was: p.part.limp.solids.map((s) => s.at.clone()) }];
    });
    if (!slabs.some((s) => s.row === 8)) return null;
    for (const { p } of slabs) p.held = true;
    return new Stack(slabs, x);
  }

  /** How high the underside of a slice is, once the ones under it that have been knocked out have been gone this long. */
  height(row: number, since: (row: number) => number) {
    let y = this.cuts[row];
    for (let r = 0; r < row; r++) {
      const n = since(r);
      if (n > 0) y -= (this.cuts[r + 1] - this.cuts[r]) * Math.min(1, (n / 6) ** 2);
    }
    return y;
  }
  /** Put every slice that is left where it belongs. `up` is how far the gaps between them are open. */
  pose(since: (row: number) => number, lift: number, gap: number, sway: number) {
    for (const { p, row, was } of this.slabs) {
      if (this.gone.has(row)) continue;
      const { limp } = p.part!,
        off = this.height(row, since) - this.cuts[row] + lift + row * gap,
        // each one is a little out of line, more so just after a blow
        x = (row ? Math.sin(row * 2.4 + 1) * 8 : 0) + Math.sin(row * 1.3 + sway * 9) * sway * (4 + row * 2);
      limp.solids.forEach((s, i) => {
        s.at.copy(was[i]);
        s.at.x += x;
        s.at.y += off;
      });
      limp.middle(M);
      p.x = M.x;
      p.y = -M.y;
      p.z = M.z;
      p.rest = false;
    }
  }
  /** Knock one out. */
  knock(row: number, dir: number) {
    if (this.gone.has(row)) return;
    this.gone.add(row);
    for (const { p, row: r } of this.slabs) {
      if (r !== row) continue;
      p.held = p.gone = p.dry = false;
      p.wait = 0;
      p.vx = dir * R(15, 24);
      p.vy = -R(3, 8);
      p.vz = R(-3, 2);
      p.spin.set(R(-0.1, 0.1), R(-0.25, 0.25), -dir * R(0.05, 0.25));
      p.bleed = 90;
      p.gush = 1;
    }
  }
  /** The head is shown some other way from here on. */
  behead(pieces: Piece[]) {
    this.gone.add(this.rows);
    const { p } = this.slabs.find((s) => s.row === this.rows)!;
    p.part!.remains.hide(p.part!.index);
    const i = pieces.indexOf(p);
    if (i >= 0) pieces.splice(i, 1);
  }
}
const M = new Vector3();

/** From up in the air to the floor, with a small bounce. */
export const settle = (n: number, from: number, until: number) => {
  const k = ramp(n, from, until);
  return n < until ? 1 - k * k : Math.abs(Math.sin((n - until) * 0.5)) * 0.05 * Math.exp(-(n - until) * 0.25);
};
