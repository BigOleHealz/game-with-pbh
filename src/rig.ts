// What the 2D fighter drawings are built from: joints, cloth, inked shapes, and the shape of a Look.
import type { Acting, Expr, Face } from './acting.ts';
import type { FighterView } from './fighterView.ts';
import type { MoveId } from './moves.ts';
import type { Atk, Pose } from './poses.ts';
import type { Actor } from './puppet.ts';
import type { Butcher } from './world/remains.ts';
import type { Proj } from './sim.ts';
import type { Show } from './ultimates/show.ts';

export interface Pt {
  x: number;
  y: number;
}
export type C2 = CanvasRenderingContext2D;
export const INK = '#07020f';
export const rad = Math.PI / 180;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export interface Dim {
  thigh: number;
  shin: number;
  torso: number;
  ua: number;
  fa: number;
  head: number;
  neck: number;
}
/** A name ending in S is the shaded version of that colour. a is the main clothing, b the accent. */
export interface Palette {
  skin: string;
  skinS: string;
  a: string;
  aS: string;
  b: string;
  bS: string;
  hair: string;
  hairS: string;
  rim: string;
  glow: string;
  glow2: string;
}
export class Chain {
  p: { x: number; y: number; ox: number; oy: number }[] = [];
  seg: number;
  w0: number;
  w1: number;
  stiff: number;
  constructor(n: number, seg: number, w0: number, w1: number, stiff = 0) {
    this.seg = seg;
    this.w0 = w0;
    this.w1 = w1;
    this.stiff = stiff;
    for (let i = 0; i < n; i++) this.p.push({ x: 0, y: 0, ox: 0, oy: 0 });
  }
  reset(x: number, y: number, dx: number) {
    this.p.forEach((q, i) => {
      q.x = q.ox = x + dx * i * this.seg * 0.7;
      q.y = q.oy = y + i * this.seg * 0.7;
    });
  }
  step(x: number, y: number, wx: number, g: number, dirX: number, dirY: number) {
    const p = this.p;
    if (Math.hypot(p[0].x - x, p[0].y - y) > 260) this.reset(x, y, Math.sign(wx) || 1);
    p[0].x = x;
    p[0].y = y;
    for (let i = 1; i < p.length; i++) {
      const q = p[i],
        vx = (q.x - q.ox) * 0.93,
        vy = (q.y - q.oy) * 0.93;
      q.ox = q.x;
      q.oy = q.y;
      q.x += vx + wx * (0.5 + i / p.length) + (dirX * this.stiff) / i;
      q.y += vy + g + (dirY * this.stiff) / i;
    }
    for (let k = 0; k < 3; k++)
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1],
          b = p[i],
          dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy) || 1,
          e = (d - this.seg) / d;
        if (i === 1) {
          b.x -= dx * e;
          b.y -= dy * e;
        } else {
          a.x += dx * e * 0.5;
          a.y += dy * e * 0.5;
          b.x -= dx * e * 0.5;
          b.y -= dy * e * 0.5;
        }
        if (b.y > -3) b.y = -3;
      }
  }
  path(flare = 0): Path2D {
    const p = this.p,
      n = p.length,
      L: Pt[] = [],
      R: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(n - 1, i + 1)],
        d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const t = i / (n - 1),
        w = this.w0 + (this.w1 - this.w0) * t + Math.sin(t * Math.PI) * flare;
      const nx = (-(b.y - a.y) / d) * w,
        ny = ((b.x - a.x) / d) * w;
      L.push({ x: p[i].x + nx, y: p[i].y + ny });
      R.push({ x: p[i].x - nx, y: p[i].y - ny });
    }
    const o = new Path2D();
    smooth(o, L, true);
    smooth(o, R.reverse(), false);
    o.closePath();
    return o;
  }
}
export function smooth(o: Path2D, q: Pt[], first: boolean) {
  if (first) o.moveTo(q[0].x, q[0].y);
  else o.lineTo(q[0].x, q[0].y);
  for (let i = 1; i < q.length - 1; i++)
    o.quadraticCurveTo(q[i].x, q[i].y, (q[i].x + q[i + 1].x) / 2, (q[i].y + q[i + 1].y) / 2);
  o.lineTo(q[q.length - 1].x, q[q.length - 1].y);
}
/** Tapered limb with a muscle bulge. */
export function limb(a: Pt, b: Pt, r1: number, r2: number, bulge = 0): Path2D {
  const an = Math.atan2(b.y - a.y, b.x - a.x),
    nx = -Math.sin(an),
    ny = Math.cos(an);
  const mx = a.x + (b.x - a.x) * 0.4,
    my = a.y + (b.y - a.y) * 0.4,
    rm = (r1 + r2) / 2 + bulge;
  const p = new Path2D();
  p.moveTo(a.x + nx * r1, a.y + ny * r1);
  p.quadraticCurveTo(mx + nx * rm, my + ny * rm, b.x + nx * r2, b.y + ny * r2);
  p.arc(b.x, b.y, r2, an + Math.PI / 2, an - Math.PI / 2, true);
  p.quadraticCurveTo(mx - nx * rm, my - ny * rm, a.x - nx * r1, a.y - ny * r1);
  p.arc(a.x, a.y, r1, an - Math.PI / 2, an + Math.PI / 2, true);
  p.closePath();
  return p;
}
export const inverse = (p: Path2D, dx: number, dy: number) => {
  const o = new Path2D();
  o.rect(-9999, -9999, 19998, 19998);
  o.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy]));
  return o;
};
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export interface Part {
  p: Path2D;
  c: string;
  s: string;
  w?: { a: Pt; b: Pt; r: number; seed: number };
  post?: () => void;
}

export interface Joints {
  hip: Pt;
  chest: Pt;
  head: Pt;
  s1: Pt;
  e1: Pt;
  h1: Pt;
  s2: Pt;
  e2: Pt;
  h2: Pt;
  k1: Pt;
  f1: Pt;
  k2: Pt;
  f2: Pt;
  tip: Pt;
  grip: Pt;
}

/** Everything that makes a fighter look like themselves. Nothing here affects the rules of a fight. */
/** How a throw looks. Frames count from when the hands close. */
export interface Grapple {
  /** Poses in order, each with the frame it lasts until and how fast to blend into it. */
  poses: [until: number, pose: Pose, rate: number][];
  /** What the hands are on, from one frame until another. The arms bend to reach it whatever the pose says. */
  grips: [from: number, until: number, on: 'neck' | 'waist' | 'foot', hands: 'both' | 'near' | 'far'][];
}

/** Degrees that the body and head of a model are turned towards the viewer. */
export const TURNED = 42;

export interface Look {
  dim: Dim;
  /** Main colours, and the ones used when both players pick the same fighter. */
  pal: [Palette, Palette];
  /** One per state in sim.ts. idle and walk are needed, and any other that is missing uses idle. */
  poses: Record<string, Pose>;
  attacks: Record<MoveId, Atk>;
  /** What scenes are staged with instead, for a fighter whose own attacks came later. */
  staged?: Record<MoveId, Atk>;
  throws: Record<'fwd' | 'back', Grapple>;
  /** How they breathe, fidget, gloat and lose. */
  acting: Acting;
  /** What sets this fighter's expressions apart from the shared ones in acting.ts. */
  faces?: Partial<Record<Expr, Partial<Face>>>;
  /** Pose and blend speed on frame t of this fighter's finisher. */
  finisher(t: number): [Pose, number];
  /** Frames of the finisher that leave a weapon trail (both ends excluded). */
  finisherTrail?: [number, number];
  /** How this fighter's ultimate looks and sounds. */
  ultra: Show;
  /** Offsets across the chest: near, far, and how far down. */
  shoulders: [number, number, number];
  /** Offsets across the hips: near, far. */
  hips: [number, number];
  neck: [number, number];
  headScale: number;
  /** How many degrees from straight ahead the face can still be seen, if a hood hides it from further round. */
  hood?: number;
  auraWidth: number;
  /** Hair or mane, scarf or sash, and four skirt panels. */
  chains(): { back: Chain[]; scarf: Chain[]; tails: Chain[] };
  /** Move the chains one tick. H turns a point on the head into a point in the world. */
  drape(v: FighterView, H: (x: number, y: number) => Pt, wind: number): void;
  /** The edge of whatever hits, for swing trails. */
  trail(j: Joints): { a: Pt; b: Pt };
  /** Drawn fighters: the colours of an arm and a leg that move too fast to see. */
  smear?(p: Palette): [arm: string, leg: string];
  /** Carries a sword in the near hand, and is a 3D model. */
  armed?: boolean;
  /** Swing trails get a white-hot edge. */
  sharp?: boolean;
  tailColor(p: Palette): string;
  /** Draws the whole body at once, for 3D fighters. The parts below are then only used for drawHead. */
  drawBody?(v: FighterView, c: C2): void;
  /** A new 3D figure of this fighter for a three.js scene. Only looks made from a model have one. */
  actor?(): Actor;
  /** Whoever cuts that figure into pieces. */
  butcher?(): Butcher;
  /** Pose that figure as this fighter is now. */
  stand?(v: FighterView, a: Actor): void;
  // Parts, in the order they are drawn. Near limbs come last.
  drawBack(v: FighterView, c: C2): void;
  drawArm(v: FighterView, c: C2, s: Pt, e: Pt, h: Pt, seed: number, far: boolean): void;
  drawLeg(v: FighterView, c: C2, h: Pt, k: Pt, f: Pt, seed: number, far: boolean): void;
  drawTorso(v: FighterView, c: C2): void;
  /** In the head's own space, facing +x, about 60 units across. */
  drawHead(v: FighterView, c: C2): void;
  /** Over the head, under the near arm: weapons, collars. */
  drawFront?(v: FighterView, c: C2): void;
  /** Over everything: shoulder armour. */
  drawTop?(v: FighterView, c: C2): void;
  /** The projectile, flying towards +x. */
  drawShot(c: C2, p: Palette, t: number, shot: Pick<Proj, 'mv' | 't'>): void;
  /** The projectile kicks up spray from the lake. */
  shotSplash?: boolean;
}

/** Quick strokes and fills from SVG path strings, for faces. */
export const pen = (c: C2) => ({
  line(d: string, w: number, col = INK) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.stroke(new Path2D(d));
  },
  fill(d: string, col: string) {
    c.fillStyle = col;
    c.fill(new Path2D(d));
  },
});
