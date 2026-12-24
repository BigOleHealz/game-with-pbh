// Builds whichever stage it is given, and keeps its objects and hazards where the fight rules say they are.
import { Group } from 'three';
import type { Arena } from './arena.ts';
import { BACKDROPS, type Backdrop, type Prop, type Scenery } from './backdrops.ts';
import type { PostState } from './post.ts';
import type { StageDef } from './stages.ts';
import type { Shared } from './world/materials.ts';

export class Stage {
  def: StageDef;
  art: Backdrop;
  root = new Group();
  scenery: Scenery;
  private props: Prop<unknown>[];

  constructor(def: StageDef, shared: Shared) {
    this.def = def;
    this.art = BACKDROPS[def.backdrop];
    const make = <T>(specs: { kind: string }[], art: Record<string, (s: Shared) => Prop<T>>) =>
      specs.map(({ kind }) => {
        if (!art[kind]) throw new Error(`${def.name} has no model for "${kind}"`);
        return art[kind](shared) as Prop<unknown>;
      });
    this.scenery = this.art.build(shared);
    this.props = [...make(def.objects, this.art.objects), ...make(def.hazards, this.art.hazards)];
    this.root.add(this.scenery.object, ...this.props.map((p) => p.object));
  }

  update(arena: Arena, t: number, p: PostState) {
    this.scenery.update(t, p);
    const n = arena.objects.length;
    arena.objects.forEach((o, i) => {
      const q = this.props[i];
      q.object.visible = !o.gone;
      // carried and thrown things pass in front of the fighters, the rest stand behind them
      const z = o.by !== null || o.y < 0 ? 45 : -75;
      q.object.position.set(o.x, -o.y, z + (q.object.position.z - z) * 0.75);
      q.update(o, t);
    });
    arena.hazards.forEach((h, i) => {
      const q = this.props[n + i];
      q.object.position.x = h.spec.x;
      q.update(h, t);
    });
  }
}
