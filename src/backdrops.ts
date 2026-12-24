// The art behind each stage. Drawing only: what an object or hazard does is in arena.ts.
import type { Hazard, StageObject } from './arena.ts';
import { lake } from './lake.ts';
import type { BackdropId } from './stages.ts';

export type C2 = CanvasRenderingContext2D;

/** A strip of scenery, painted once and then scrolled. */
export interface Layer {
  width: number;
  /** How much it moves with the camera: 0 stays put, 1 moves with the fighters. */
  depth: number;
  scale: number;
  y: number;
  /** Mist colour where it meets the horizon. */
  haze: string;
  /** y = 0 is the horizon and up is negative. */
  draw(c: C2): void;
}

export interface Backdrop {
  /** GLSL that defines `vec3 bg(vec2 uv)`: the sky, and the floor below `horizon`. See `COMP` in post.ts. */
  sky: string;
  layers: Layer[];
  /** One drawing for each kind of object and hazard, in world units. x = 0 is its middle, y = 0 the floor. */
  objects: Record<string, (c: C2, o: StageObject, t: number) => void>;
  hazards: Record<string, (c: C2, h: Hazard, t: number) => void>;
}

export const BACKDROPS: Record<BackdropId, Backdrop> = { lake };
