// The live state of a stage during a round, and the rules for its objects and hazards. Part of the fight
// simulation: no DOM, no rendering. sim.ts tells it where the fighters are and applies the hits it reports.
import type { HazardSpec, ObjectSpec, StageDef } from './stages.ts';

export interface StageObject {
  spec: ObjectSpec;
  x: number;
  y: number;
  hp: number;
  /** Ticks until it returns. 0 while it is standing. */
  gone: number;
  /** Ticks until another body can damage it, so one throw counts once. */
  cool: number;
}
export interface Hazard {
  spec: HazardSpec;
  st: 'rest' | 'warn' | 'on';
  /** Ticks left in this state. */
  t: number;
  /** Who this burst has already hurt. */
  hurt: [boolean, boolean];
}
export interface Body {
  /** Left, top, width, height. */
  box: [number, number, number, number];
  /** Can be hurt right now. */
  open: boolean;
  /** Knocked through the air. */
  flying: boolean;
}
export type StageEv =
  | { e: 'object'; kind: string; st: 'crack' | 'break' | 'return'; x: number; y: number }
  | { e: 'hazard'; kind: string; st: 'warn' | 'on' | 'off'; x: number };

/** Where events go: the fight's own list. */
type Out = { push(e: StageEv): unknown };

const touches = (s: { half: number; height: number }, x: number, y: number, [a, b, w, h]: Body['box']) =>
  a < x + s.half && a + w > x - s.half && b < y && b + h > y - s.height;

export class Arena {
  def: StageDef;
  objects: StageObject[] = [];
  hazards: Hazard[] = [];

  constructor(def: StageDef) {
    this.def = def;
    this.reset();
  }

  /** Everything whole, in its place and at the start of its timing. Called at the start of every round. */
  reset() {
    this.objects = this.def.objects.map((spec) => this.place(spec));
    this.hazards = this.def.hazards.map((spec) => ({
      spec,
      st: 'rest',
      t: spec.first,
      hurt: [false, false],
    }));
  }
  private place(spec: ObjectSpec): StageObject {
    return { spec, x: spec.x, y: 0, hp: spec.hp ?? Infinity, gone: 0, cool: 0 };
  }

  /** Keep x inside the arena, `edge` away from its ends. */
  clamp(x: number, edge = 60) {
    return Math.max(edge - this.def.half, Math.min(this.def.half - edge, x));
  }

  /** One tick of a live round. Returns the hazard that hurts each fighter on this tick, if any. */
  step(bodies: [Body, Body], ev: Out): [HazardSpec | null, HazardSpec | null] {
    for (const o of this.objects) this.tickObject(o, bodies, ev);
    const hits: [HazardSpec | null, HazardSpec | null] = [null, null];
    for (const h of this.hazards) {
      this.tickHazard(h, ev);
      if (h.st !== 'on') continue;
      for (const i of [0, 1] as const) {
        const b = bodies[i];
        if (hits[i] || h.hurt[i] || !b.open || !touches(h.spec, h.spec.x, 0, b.box)) continue;
        h.hurt[i] = true;
        hits[i] = h.spec;
      }
    }
    return hits;
  }

  private tickObject(o: StageObject, bodies: Body[], ev: Out) {
    if (o.gone > 0) {
      if (--o.gone > 0) return;
      Object.assign(o, this.place(o.spec));
      ev.push({ e: 'object', kind: o.spec.kind, st: 'return', x: o.x, y: o.y });
      return;
    }
    if (o.cool > 0) o.cool--;
    else if (bodies.some((b) => b.flying && touches(o.spec, o.x, o.y, b.box))) this.damage(o, ev);
  }

  private damage(o: StageObject, ev: Out) {
    if (o.hp === Infinity) return;
    o.cool = 45;
    if (--o.hp <= 0) o.gone = o.spec.back;
    ev.push({ e: 'object', kind: o.spec.kind, st: o.gone ? 'break' : 'crack', x: o.x, y: o.y });
  }

  private tickHazard(h: Hazard, ev: Out) {
    if (--h.t > 0) return;
    const { kind, x, warn, on, rest } = h.spec;
    if (h.st === 'rest') {
      h.st = 'warn';
      h.t = warn;
      ev.push({ e: 'hazard', kind, st: 'warn', x });
    } else if (h.st === 'warn') {
      h.st = 'on';
      h.t = on;
      h.hurt = [false, false];
      ev.push({ e: 'hazard', kind, st: 'on', x });
    } else {
      h.st = 'rest';
      h.t = rest;
      ev.push({ e: 'hazard', kind, st: 'off', x });
    }
  }
}
