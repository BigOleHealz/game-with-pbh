// The scenery of each stage, in 3D. Looks only: what an object or hazard does is in arena.ts.
import type { Object3D } from 'three';
import { abattoir } from './abattoir.ts';
import type { Hazard, StageObject, Wall } from './arena.ts';
import { carnival } from './carnival.ts';
import type { FighterView } from './fighterView.ts';
import type { Piece } from './gore.ts';
import { lake } from './lake.ts';
import type { PostState } from './post.ts';
import type { Sim } from './sim.ts';
import type { BackdropId } from './stages.ts';
import { theatre } from './theatre.ts';
import type { Shared } from './world/materials.ts';

/** Something that stands in the arena. World units: y up, z towards the viewer, floor at 0, fight line at z = 0. */
export interface Prop<T> {
  /** Moved to the object's x and y by the stage. */
  object: Object3D;
  update(o: T, t: number): void;
}
/** What the machinery of an arena's finisher has to work with. */
export interface Feast {
  sim: Sim;
  own: FighterView;
  foe: FighterView;
  /** On offer from END THEM until a finisher begins. The machinery shows itself then, which is the only hint
   *  that there is something here to use. After that it is the arena's scene, or it is not wanted. */
  part: 'offer' | 'scene' | 'none';
  /** Frames since the scene began. It goes on counting on the results screen. */
  n: number;
  /** Loose gore, with severed body parts among it. */
  pieces: Piece[];
}
export interface Scenery {
  object: Object3D;
  /** Hidden while the floor's reflection is drawn. */
  unreflected: Object3D[];
  update(t: number, p: PostState): void;
}

/** Red, green and blue in linear light. Over 1 glows. */
type Rgb = [number, number, number];
export interface Lighting {
  /** From the front, and from behind, which throws the shadows. */
  key: [color: string, strength: number];
  back: [color: string, strength: number];
  ambient: [above: string, below: string, strength: number];
  /** What shiny things reflect: the dark below and above, a glow at the back and a soft light in front. */
  around: { below: Rgb; above: Rgb; back: Rgb; front: Rgb };
  /** For fighters who are drawings: their dark side, light from the floor, and their lit edge. */
  drawn: { shade: Rgb; bounce: Rgb; rim: Rgb };
}

export interface Backdrop {
  /** GLSL that defines `vec3 sky(vec2 q)`: q is in screen heights, centred above the vanishing point, y up. */
  sky: string;
  /** Where q = 0 is, in screen heights above the horizon. */
  skyHeight: number;
  /** Colour that distance fades to, and how thick the haze is. */
  fog: { color: string; density: number };
  light: Lighting;
  /** How much water stands on things and runs down them, 0 to 1. */
  damp: number;
  build(s: Shared): Scenery;
  /** One for each kind of object and hazard. x = 0 is its middle, y = 0 the floor. */
  objects: Record<string, (s: Shared) => Prop<StageObject>>;
  hazards: Record<string, (s: Shared) => Prop<Hazard>>;
  /** The right end of the arena, which fighters get smashed into. x = 0 is the edge. The left end is its mirror image. */
  wall: (s: Shared) => Prop<Wall>;
  /** The machinery of the arena's own finisher, if it has one. Its x = 0 is the middle of the arena,
   *  and it shows and hides itself. */
  finisher?: (s: Shared) => Prop<Feast>;
}

export const BACKDROPS: Record<BackdropId, Backdrop> = { lake, abattoir, carnival, theatre };
