// What fighters are built from: joints, colours, and the shape of a Look.
import type { Acting, Expr, Face } from './acting.ts';
import type { FighterView } from './fighterView.ts';
import type { MoveId, SpecialId } from './moves.ts';
import type { Atk, Pose } from './poses.ts';
import type { Actor } from './puppet.ts';
import type { Butcher } from './world/remains.ts';
import type { Show } from './ultimates/show.ts';

export interface Pt {
  x: number;
  y: number;
}
export type C2 = CanvasRenderingContext2D;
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
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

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
  /** And of the specials that hold on to whoever they catch. */
  throws: Record<'fwd' | 'back', Grapple> & Partial<Record<SpecialId, Grapple>>;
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
  /** How many degrees from straight ahead the face can still be seen, if a hood hides it from further round. */
  hood?: number;
  /** The edge of whatever hits, for swing trails. */
  trail(j: Joints): { a: Pt; b: Pt };
  /** Carries a sword in the near hand. */
  armed?: boolean;
  /** Swing trails get a white-hot edge. */
  sharp?: boolean;
  /** A new 3D figure of this fighter for a three.js scene. */
  actor(): Actor;
  /** Screen pixels per world unit from which that figure gets all its triangles, if not as for everyone. */
  close?: number;
  /** Whoever cuts that figure into pieces. */
  butcher(): Butcher;
  /** Pose that figure as this fighter is now. */
  stand(v: FighterView, a: Actor): void;
  /** In the head's own space, facing +x, about 60 units across. */
  drawHead(v: FighterView, c: C2): void;
}

/** The part of the world that something flat covers: left, top, right, bottom, with y down. */
export type Box = [number, number, number, number];
/** Make room for a place, and `by` around it. */
export function widen(box: Box, x: number, y: number, by = 0) {
  box[0] = Math.min(box[0], x - by);
  box[1] = Math.min(box[1], y - by);
  box[2] = Math.max(box[2], x + by);
  box[3] = Math.max(box[3], y + by);
}
