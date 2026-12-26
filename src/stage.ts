// Builds whichever stage it is given, and keeps its objects and hazards where the fight rules say they are.
import { Group, Vector3, type Material, type Mesh, type Object3D } from 'three';
import { spring, type Sway } from './acting.ts';
import { settled, type Wall } from './arena.ts';
import { BACKDROPS, type Backdrop, type Feast, type Prop, type Scenery } from './backdrops.ts';
import type { FighterView } from './fighterView.ts';
import type { Piece } from './gore.ts';
import type { PostState } from './post.ts';
import type { Sim } from './sim.ts';
import type { Solid } from './fx.ts';
import type { StageDef } from './stages.ts';
import type { Splashes } from './world/blood.ts';
import type { Shared } from './world/materials.ts';
import { Flames, LOOKS } from './world/things.ts';

export class Stage {
  def: StageDef;
  art: Backdrop;
  root = new Group();
  scenery: Scenery;
  private props: Prop<unknown>[];
  private walls: Prop<Wall>[];
  private finisher?: Prop<Feast>;
  private flames?: Flames;
  /** How far each object is knocked over right now, and how high it hops, since a body landed next to it. */
  private rock: { lean: Sway; up: Sway }[];
  /** Ticks since the round ended, and the moment that was counted up to. */
  private over = 0;
  private last = { phase: 'intro', pt: 0 };

  /** `scenery` is what stands around, if that was made earlier. It is most of the work. */
  constructor(def: StageDef, shared: Shared, scenery?: Scenery) {
    this.def = def;
    this.art = BACKDROPS[def.backdrop];
    const make = <T>(specs: { kind: string }[], art: Record<string, (s: Shared) => Prop<T>>) =>
      specs.map(({ kind }) => {
        if (!art[kind]) throw new Error(`${def.name} has no model for "${kind}"`);
        return art[kind](shared) as Prop<unknown>;
      });
    this.scenery = scenery ?? this.art.build(shared);
    this.props = [
      ...make(def.objects, { ...LOOKS, ...this.art.objects }),
      ...make(def.hazards, this.art.hazards),
    ];
    this.rock = def.objects.map(() => ({ lean: { x: 0, v: 0 }, up: { x: 0, v: 0 } }));
    this.walls = [-1, 1].map((side) => {
      const w = this.art.wall(shared);
      w.object.position.x = side * def.half;
      w.object.scale.x = side;
      return w;
    });
    this.finisher = this.art.finisher?.(shared);
    if (this.finisher) this.root.add(this.finisher.object);
    if (def.objects.some((o) => o.fire)) this.root.add((this.flames = new Flames(shared)).object);
    this.root.add(this.scenery.object, ...[...this.props, ...this.walls].map((p) => p.object));
  }

  /** Something heavy lands at x, and what stands near it jumps. */
  jolt(sim: Sim, x: number, force: number) {
    sim.arena.objects.forEach((o, i) => {
      const { half, height } = o.spec,
        far = Math.abs(o.x - x) - half,
        by = force * Math.max(0, 1 - Math.max(0, far) / 190) * Math.min(1, 62 / half);
      if (o.gone || !by) return;
      this.rock[i].lean.v += ((o.x < x ? 1 : -1) * by * 9) / height;
      this.rock[i].up.v += by * 3.4;
    });
  }

  /** Somebody hit a wall at this height, which leaves blood on every bump of it, and most where they were. */
  smear(on: Splashes, dir: number, y: number) {
    const { object } = this.walls[dir < 0 ? 0 : 1],
      any = (k: number) => (Math.random() - 0.5) * k;
    // straight at it, and from the front, where it is seen from
    for (const [size, out, front] of [
      [170, 0, 0.7],
      [130, 40, 0.15],
      [80, 200, 0.7],
    ])
      on.splat(
        object,
        new Vector3(dir * (this.def.half + 10), Math.max(size * 0.5, -y + any(out)), any(out) - 40),
        new Vector3(dir, -0.1, -front),
        size,
        true,
      );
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

  private melted = false;
  /** Take out of the picture whatever an ultimate's own world has replaced. Light, fire and water can't burn away
   *  bit by bit, and go early on. The floor stays, and so does what is in someone's hands or flying about. */
  private melt(gone: number, sim: Sim) {
    if (!gone && !this.melted) return;
    this.melted = gone > 0;
    const loose = new Set(
      sim.arena.objects.flatMap((o, i) =>
        o.by !== null || o.on !== null || o.y < 0 ? [this.props[i].object] : [],
      ),
    );
    // too near the fighters to melt
    const resting = new Set(this.props.map((q) => q.object));
    for (const part of this.root.children)
      part.traverse((o) => {
        const { material } = o as Mesh;
        if (!material) return;
        const { floor, melts } = ([material].flat()[0] as Material).userData,
          away = !floor && !loose.has(part) && gone >= (resting.has(part) ? 0.5 : melts ? 1 : 0.35);
        // `visible` belongs to whoever moves these
        if (away) o.layers.disable(0);
        else o.layers.enable(0);
      });
  }

  update(sim: Sim, t: number, p: PostState, views: FighterView[], pieces: Piece[]) {
    this.melt(p.gone, sim);
    const { arena, phase, pt } = sim;
    this.scenery.update(t, p);
    if (phase === 'fight' || phase === 'intro') this.over = 0;
    else this.over += phase === this.last.phase ? pt - this.last.pt : pt;
    this.last = { phase, pt };
    const n = arena.objects.length;
    arena.objects.forEach((o, i) => {
      const q = this.props[i];
      q.object.visible = !o.gone;
      // carried and thrown things pass in front of the fighters, the rest stand behind them
      const z = o.by !== null || o.y < 0 ? 45 : -75;
      if (o.on !== null) {
        // in the chest or on the head of whoever has it, wherever that is, and leaning with them
        const { look, j } = views[o.on],
          { chest, hip, head } = j,
          at =
            o.spec.lift!.stick!.on === 'head'
              ? head
              : { x: chest.x + (hip.x - chest.x) * 0.4, y: chest.y + (hip.y - chest.y) * 0.4 };
        q.object.visible = !sim.f[o.on].hidden;
        q.object.rotation.z = Math.atan2(chest.x - head.x, chest.y - head.y);
        // through a model, but in front of a drawing, which would hide all of it
        q.object.position.set(at.x, Math.max(14, -at.y), look.actor ? 0 : 24);
      } else {
        const { lean, up } = this.rock[i];
        spring(lean, 0, 0.2, 0.84);
        up.x = Math.max(0, up.x + up.v);
        up.v = up.x ? up.v - 0.8 : 0;
        const tip = o.y < 0 || o.by !== null ? 0 : lean.x;
        q.object.rotation.z = tip;
        // it tips over its edge, and not through the floor
        const lift = o.y < 0 || o.by !== null ? 0 : up.x + Math.abs(Math.sin(tip)) * o.spec.half;
        q.object.position.set(o.x, lift - o.y, z + (q.object.position.z - z) * 0.75);
      }
      q.update(o, t);
    });
    this.flames?.update(arena.fires);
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
        live = arena.hazards[i];
      q.object.visible = !!live; // not there when hazards are switched off
      if (!live) return;
      const h = settled(live, this.over);
      q.object.position.x = h.x;
      q.update(h, t);
    });
  }
}
