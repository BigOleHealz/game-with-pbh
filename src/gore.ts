// Everything solid that comes out of a fighter: organs, bones, meat, severed body parts and intestines.
// This file only moves things. goreArt.ts draws them, so a 3D scene can draw the same pieces its own way.
//
// Units are the world's: x across, y down with 0 at the floor line. `fl` is how far a piece lies toward
// the camera (about 4 to 105), and a piece at rest sits at y = fl.
import type { Pt } from './rig.ts';

const R = (a: number, b: number) => a + Math.random() * (b - a);

interface Kind {
  /** Half its height, so it lies on the floor instead of in it. */
  r: number;
  /** Speed kept when it hits the floor. */
  bounce: number;
  /** How much it squashes and wobbles. Bone does not. */
  soft: number;
  /** How far it slides. */
  slide: number;
}
export const KINDS = {
  body: { r: 14, bounce: 0.32, soft: 0, slide: 0.62 },
  stone: { r: 5, bounce: 0.32, soft: 0, slide: 0.62 },
  heart: { r: 11, bounce: 0.42, soft: 1, slide: 0.72 },
  liver: { r: 10, bounce: 0.24, soft: 1.2, slide: 0.8 },
  lung: { r: 11, bounce: 0.3, soft: 1.2, slide: 0.7 },
  stomach: { r: 11, bounce: 0.34, soft: 1.3, slide: 0.76 },
  kidney: { r: 7, bounce: 0.46, soft: 0.8, slide: 0.76 },
  brain: { r: 11, bounce: 0.36, soft: 1, slide: 0.7 },
  eye: { r: 8, bounce: 0.66, soft: 0.5, slide: 0.9 },
  meat: { r: 9, bounce: 0.28, soft: 0.8, slide: 0.66 },
  strip: { r: 5, bounce: 0.14, soft: 1, slide: 0.6 },
  bone: { r: 6, bounce: 0.5, soft: 0, slide: 0.7 },
  ribs: { r: 13, bounce: 0.38, soft: 0, slide: 0.66 },
  spine: { r: 7, bounce: 0.36, soft: 0, slide: 0.64 },
  jaw: { r: 8, bounce: 0.44, soft: 0, slide: 0.7 },
  tooth: { r: 3, bounce: 0.6, soft: 0, slide: 0.8 },
} satisfies Record<string, Kind>;
export type PieceKind = keyof typeof KINDS;

/** Loose innards, roughly in the order they should fall out of a body. */
export const INNARDS = [
  'heart',
  'liver',
  'ribs',
  'stomach',
  'lung',
  'spine',
  'kidney',
  'meat',
  'lung',
  'bone',
  'kidney',
  'strip',
] as const satisfies readonly PieceKind[];

export interface Piece {
  kind: PieceKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  fl: number;
  /** Ticks before it starts to move. */
  wait: number;
  rest: boolean;
  s: number;
  /** Ticks of bleeding left. */
  bleed: number;
  /** Squash, -0.5 to 0.5, and how fast it is changing. */
  sq: number;
  vs: number;
  /** A severed body part: its picture, and the middle of the flesh in it. */
  img?: HTMLCanvasElement;
  sx: number;
  sy: number;
}
/** What a rope hangs from. Null while that is out of sight. */
export type Anchor = () => Pt | null;
interface Node extends Pt {
  ox: number;
  oy: number;
}
/** A length of intestine. */
export interface Rope {
  p: Node[];
  a?: Anchor;
  b?: Anchor;
  /** The fighter it hangs out of. */
  who?: number;
  fl: number;
  r: number;
  /** Nothing moves any more, so it costs nothing. */
  still: number;
  hidden: boolean;
}

/** The most loose pieces and ropes at once. The oldest are pressed into the floor to make room. */
export const MAX_PIECES = 84;
export const MAX_ROPES = 9;
const SEG = 10;
const SLEEP = 24;

export interface GoreEvents {
  /** Blood lands on the floor. */
  stain(x: number, fl: number, r: number): void;
  /** Blood flies. */
  drip(x: number, y: number, vx: number, vy: number, fl: number): void;
  /** A piece hits the floor hard. */
  smack(p: Piece): void;
  /** A piece or rope leaves the scene, and its picture should stay on the floor. */
  settle(p: Piece | null, r: Rope | null): void;
}

export class Gore {
  pieces: Piece[] = [];
  ropes: Rope[] = [];
  private on: GoreEvents;
  constructor(on: GoreEvents) {
    this.on = on;
  }

  /** Empty the scene. What was lying there stays as a stain unless `wipe`. */
  clear(wipe: boolean) {
    if (!wipe) {
      for (const r of this.ropes) if (!r.a && !r.b) this.on.settle(null, r);
      for (const p of this.pieces) if (p.rest) this.on.settle(p, null);
    }
    this.pieces.length = this.ropes.length = 0;
  }

  add(kind: PieceKind, x: number, y: number, vx: number, vy: number, more: Partial<Piece> = {}): Piece {
    if (this.pieces.length >= MAX_PIECES) {
      // loose innards go first, then whatever is oldest
      const i = Math.max(
          0,
          this.pieces.findIndex((p) => p.rest && !p.img),
        ),
        [old] = this.pieces.splice(i, 1);
      if (old.rest) this.on.settle(old, null);
    }
    const p: Piece = {
      kind,
      x,
      y,
      vx,
      vy,
      rot: R(0, 6),
      vr: R(-0.3, 0.3),
      fl: R(6, 95),
      wait: 0,
      rest: false,
      s: R(0.95, 1.4),
      bleed: 26,
      sq: 0,
      vs: 0,
      sx: 0,
      sy: 0,
      ...more,
    };
    this.pieces.push(p);
    return p;
  }

  /** Throw `n` pieces out of a wound. `kinds` are used in turn. */
  spill(x: number, y: number, dir: number, n: number, pow: number, kinds: readonly PieceKind[] = INNARDS) {
    for (let i = 0; i < n; i++)
      this.add(
        kinds[i % kinds.length],
        x + R(-14, 14),
        y + R(-22, 22),
        (dir * R(1, 9) + R(-4, 4)) * pow,
        -R(5, 16) * pow,
      );
  }

  /** Throw a loose length of intestine, or hang one from something. */
  rope(x: number, y: number, n: number, vx: number, vy: number, more: Partial<Rope> = {}): Rope {
    if (this.ropes.length >= MAX_ROPES) {
      const i = Math.max(
          0,
          this.ropes.findIndex((r) => !r.a && !r.b),
        ),
        [old] = this.ropes.splice(i, 1);
      if (!old.a && !old.b) this.on.settle(null, old);
    }
    const r: Rope = {
      p: Array.from({ length: n }, (_, i) => {
        // each part of the rope flies a little differently, so it uncoils
        const k = 0.35 + (i / n) * 0.9,
          px = x + Math.sin(i * 0.9) * 8,
          py = y + Math.cos(i * 0.7) * 8;
        return { x: px, y: py, ox: px - (vx + R(-2, 2)) * k, oy: py - (vy + R(-2, 2)) * k };
      }),
      fl: R(16, 80),
      r: R(6, 8),
      still: 0,
      hidden: false,
      ...more,
    };
    this.ropes.push(r);
    return r;
  }

  /** Guts hang out of a living fighter. Each further call pulls out more, up to a limit. */
  hang(who: number, a: Anchor) {
    const mine = this.ropes.filter((r) => r.who === who),
      at = a();
    if (!at) return;
    if (mine.length < 2) {
      this.rope(at.x, at.y, 9 + mine.length * 4, 0, 1, { a, who, fl: 14 + mine.length * 14 });
      return;
    }
    for (const r of mine)
      for (let i = 0; i < 4 && r.p.length < 26; i++) {
        const q = r.p[r.p.length - 1];
        r.p.push({ x: q.x + R(-3, 3), y: q.y + 3, ox: q.x, oy: q.y });
      }
  }
  /** The body they hung from is gone, so they fall. */
  drop(who: number) {
    for (const r of this.ropes)
      if (r.who === who) {
        r.a = r.who = undefined;
        r.still = 0;
        r.hidden = false;
      }
  }

  /** Something heavy lands at x: everything lying near it jumps. */
  jolt(x: number, reach: number, pow: number) {
    for (const p of this.pieces) {
      const d = p.x - x;
      if (!p.rest || p.img || Math.abs(d) > reach) continue;
      const k = pow * (1 - Math.abs(d) / reach);
      if (k < 1) continue;
      p.rest = false;
      p.vy = -k * R(0.6, 1.1);
      p.vx = Math.sign(d) * k * R(0.1, 0.5);
      p.vr = R(-0.15, 0.15);
    }
    for (const r of this.ropes)
      for (const q of r.p) {
        const k = 1 - Math.abs(q.x - x) / reach;
        if (k <= 0) continue;
        q.oy = q.y + pow * k * R(0.3, 0.7);
        r.still = 0;
      }
  }

  update() {
    for (const p of this.pieces) this.move(p);
    for (const r of this.ropes) this.swing(r);
  }

  private move(p: Piece) {
    const K = KINDS[p.kind];
    if (p.wait > 0) {
      p.wait--;
      if (p.img && p.wait < 14) {
        p.x += Math.sign(p.vx) * 0.9;
        p.y += 0.3;
      }
      if (p.wait === 0 && p.img) this.on.smack(p);
      return;
    }
    if (K.soft) {
      p.vs = (p.vs - p.sq * 0.34) * 0.84;
      p.sq = Math.max(-0.5, Math.min(0.5, p.sq + p.vs));
    }
    if (p.rest) {
      if (p.bleed > 0 && --p.bleed % 9 === 0)
        this.on.stain(p.x + R(-1, 1) * K.r * 2, p.fl + R(-3, 6), R(4, 9));
      return;
    }
    p.vy += 0.6;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    if (p.bleed > 0) {
      p.bleed--;
      if (Math.random() < 0.28) this.on.drip(p.x, p.y, p.vx * 0.3 + R(-2, 2), p.vy * 0.3 - R(0, 3), p.fl);
    }
    const low = p.fl - K.r * (p.img ? 1 : p.s);
    if (p.y <= low) return;
    p.y = low;
    const hard = Math.abs(p.vy);
    if (hard > 5 && p.kind !== 'stone') this.on.smack(p);
    p.vs += Math.min(hard, 16) * 0.022 * K.soft;
    p.vy *= -K.bounce;
    p.vx *= K.slide;
    p.vr *= 0.5;
    if (Math.abs(p.vy) < 1.6) {
      if (Math.abs(p.vx) > 1.2 && K.soft) {
        // wet things slide on, and leave a smear
        p.vy = 0;
        if (Math.random() < 0.5) this.on.stain(p.x, p.fl, R(3, 7));
      } else p.rest = true;
    }
  }

  private swing(r: Rope) {
    if (r.still > SLEEP) return;
    const { p } = r,
      n = p.length;
    let a = r.a?.() ?? null,
      b = r.b?.() ?? null;
    r.hidden = !!r.a && !a;
    if (r.hidden) return;
    if (a && Math.hypot(a.x - p[0].x, a.y - p[0].y) > 130) {
      // the fighter teleported: bring the guts along instead of whipping them across the arena
      const dx = a.x - p[0].x,
        dy = a.y - p[0].y;
      for (const q of p) {
        q.x += dx;
        q.ox += dx;
        q.y += dy;
        q.oy += dy;
      }
    }
    if (a && b && Math.hypot(a.x - b.x, a.y - b.y) > n * SEG * 1.55) {
      // stretched too far: it snaps
      this.on.drip(p[n >> 1].x, p[n >> 1].y, 0, -4, r.fl);
      r.b = undefined;
      b = null;
    }
    let moved = 0;
    for (const q of p) {
      const down = q.y >= r.fl - r.r - 0.5,
        vx = (q.x - q.ox) * (down ? 0.6 : 0.97),
        vy = (q.y - q.oy) * 0.97;
      q.ox = q.x;
      q.oy = q.y;
      q.x += vx;
      q.y += vy + 0.6;
    }
    for (let k = 0; k < 4; k++) {
      if (a) {
        p[0].x = a.x;
        p[0].y = a.y;
      }
      if (b) {
        p[n - 1].x = b.x;
        p[n - 1].y = b.y;
      }
      for (let i = 1; i < n; i++) {
        const u = p[i - 1],
          v = p[i],
          dx = v.x - u.x,
          dy = v.y - u.y,
          d = Math.hypot(dx, dy) || 1;
        // pulls together, but may bunch up, so it lands in a heap of coils
        const e = d > SEG ? ((d - SEG) / d) * 0.42 : d < SEG * 0.55 ? ((d - SEG * 0.55) / d) * 0.3 : 0;
        u.x += dx * e;
        u.y += dy * e;
        v.x -= dx * e;
        v.y -= dy * e;
      }
    }
    for (const q of p) {
      const low = r.fl - r.r;
      if (q.y > low) q.y = low;
      moved = Math.max(moved, Math.abs(q.x - q.ox) + Math.abs(q.y - q.oy));
    }
    r.still = !a && !b && moved < 0.5 ? r.still + 1 : 0;
  }
}
