// Builds whichever stage it is given, and keeps its objects and hazards where the fight rules say they are.
import { Group, Vector3, type Object3D } from 'three';
import type { Wall } from './arena.ts';
import { BACKDROPS, type Backdrop, type Feast, type Prop, type Scenery } from './backdrops.ts';
import type { FighterView } from './fighterView.ts';
import type { Piece } from './gore.ts';
import type { PostState } from './post.ts';
import type { Sim } from './sim.ts';
import type { Solid } from './fx.ts';
import type { StageDef } from './stages.ts';
import type { Splashes } from './world/blood.ts';
import type { Shared } from './world/materials.ts';

export class Stage {
  def: StageDef;
  art: Backdrop;
  root = new Group();
  scenery: Scenery;
  private props: Prop<unknown>[];
  private walls: Prop<Wall>[];
  private finisher?: Prop<Feast>;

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

  /** What blood can land on here: the objects, then the walls. */
  solids(sim: Sim, on: Splashes): Solid[] {
    const { objects } = sim.arena,
      /** Blood that is this far outside of a thing already wets it. */
      EDGE = 6,
      splat =
        (root: Object3D): Solid['take'] =>
        (d) =>
          on.splat(root, new Vector3(d.x, -d.y, d.z), new Vector3(d.vx, -d.vy, d.vz), 11 + d.r * 3.2);
    return [
      ...objects.map((o, i): Solid => {
        const { object } = this.props[i];
        return {
          holds: (x, y, z) =>
            !o.gone &&
            Math.abs(x - o.x) < o.spec.half + EDGE &&
            y < o.y &&
            y > o.y - o.spec.height &&
            Math.abs(z - object.position.z) < o.spec.half + EDGE,
          take: splat(object),
        };
      }),
      ...this.walls.map(({ object }, i): Solid => ({
        holds: (x, y, z) => x * (i ? 1 : -1) > this.def.half - 20 && y > -470 && z > -360 && z < 110,
        take: splat(object),
      })),
    ];
  }

  update(sim: Sim, t: number, p: PostState, views: FighterView[], pieces: Piece[]) {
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
    if (this.finisher && arena.def.finisher) {
      const { winner, phase, fed, pt } = sim;
      this.finisher.update(
        {
          sim,
          own: views[winner],
          foe: views[winner ? 0 : 1],
          part: phase === 'dizzy' ? 'offer' : fed ? 'scene' : 'none',
          n: phase === 'end' ? arena.def.finisher.end + pt : pt,
          pieces,
        },
        t,
      );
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
