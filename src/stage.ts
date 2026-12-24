// Builds whichever stage it is given, and keeps its objects and hazards where the fight rules say they are.
import { Group } from 'three';
import type { Wall } from './arena.ts';
import { BACKDROPS, type Backdrop, type Prop, type Scenery } from './backdrops.ts';
import type { PostState } from './post.ts';
import type { Sim } from './sim.ts';
import type { StageDef } from './stages.ts';
import type { Shared } from './world/materials.ts';

export class Stage {
  def: StageDef;
  art: Backdrop;
  root = new Group();
  scenery: Scenery;
  private props: Prop<unknown>[];
  private walls: Prop<Wall>[];
  private finisher?: Prop<Sim>;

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
    this.walls = [-1, 1].map((side) => {
      const w = this.art.wall(shared);
      w.object.position.x = side * def.half;
      w.object.scale.x = side;
      return w;
    });
    this.finisher = this.art.finisher?.(shared);
    if (this.finisher) this.root.add(this.finisher.object);
    this.root.add(this.scenery.object, ...[...this.props, ...this.walls].map((p) => p.object));
  }

  update(sim: Sim, t: number, p: PostState) {
    const { arena } = sim;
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
    if (this.finisher) {
      this.finisher.object.visible = sim.fed;
      if (sim.fed) this.finisher.update(sim, t);
    }
    this.walls.forEach((w, i) => w.update(arena.walls[i], t));
    this.def.hazards.forEach((_, i) => {
      const q = this.props[n + i],
        h = arena.hazards[i];
      q.object.visible = !!h; // not there when hazards are switched off
      if (!h) return;
      q.object.position.x = h.x;
      q.update(h, t);
    });
  }
}
