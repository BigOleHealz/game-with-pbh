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
  /** Ticks since it appeared, up to GROW. */
  age: number;
  /** Who is holding it. */
  by: 0 | 1 | null;
  /** Who threw it, until it first touches the floor. Only then can it hurt the other fighter. */
  hot: 0 | 1 | null;
  vx: number;
  vy: number;
  /** Radians. */
  rot: number;
}
export interface Hazard {
  spec: HazardSpec;
  /** Where it strikes. */
  x: number;
  st: 'rest' | 'warn' | 'on';
  /** Ticks left in this state. */
  t: number;
  /** Who this burst has already hurt. */
  hurt: [boolean, boolean];
}
/** One end of the arena. */
export interface Wall {
  /** How many fighters have been smashed into it this match, and how high the last one was. */
  hits: number;
  y: number;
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
  | { e: 'object'; kind: string; st: 'crack' | 'break' | 'return' | 'land'; x: number; y: number }
  | { e: 'hazard'; kind: string; st: 'warn' | 'on' | 'off'; x: number };

/** Where events go: the fight's own list. */
type Out = { push(e: StageEv): unknown };

/** Ticks an object takes to rise out of the floor when it returns. */
export const GROW = 30;

export const touches = (
  s: { half: number; height: number },
  x: number,
  y: number,
  [a, b, w, h]: Body['box'],
) => a < x + s.half && a + w > x - s.half && b < y && b + h > y - s.height;

export class Arena {
  def: StageDef;
  objects: StageObject[] = [];
  hazards: Hazard[] = [];
  /** Left and right. */
  walls: [Wall, Wall] = [
    { hits: 0, y: 0 },
    { hits: 0, y: 0 },
  ];
  private armed: boolean;

  /** `armed` is whether the hazards are switched on. */
  constructor(def: StageDef, armed = true) {
    this.def = def;
    this.armed = armed;
    this.reset();
  }

  /** Everything whole, in its place and at the start of its timing. Called at the start of every round. */
  reset() {
    this.objects = this.def.objects.map((spec) => this.place(spec));
    this.hazards = (this.armed ? this.def.hazards : []).map((spec) => ({
      spec,
      x: spec.x ?? 0,
      st: 'rest',
      t: spec.first,
      hurt: [false, false],
    }));
  }
  private place(spec: ObjectSpec): StageObject {
    return {
      spec,
      x: spec.x,
      y: 0,
      hp: spec.hp ?? Infinity,
      gone: 0,
      cool: 0,
      age: GROW,
      by: null,
      hot: null,
      vx: 0,
      vy: 0,
      rot: 0,
    };
  }

  /** The closest object that a fighter standing at x, `half` wide, could pick up. */
  near(x: number, half: number): StageObject | null {
    const far = (o: StageObject) => Math.abs(o.x - x) - o.spec.half - half;
    const can = this.objects.filter(
      (o) => o.spec.lift && !o.gone && o.age >= GROW && this.still(o) && far(o) < 30,
    );
    return can.sort((a, b) => far(a) - far(b))[0] ?? null;
  }
  private still(o: StageObject) {
    return o.by === null && o.y === 0 && o.vx === 0;
  }
  held(by: 0 | 1): StageObject | null {
    return this.objects.find((o) => o.by === by) ?? null;
  }

  /** Move whatever is in the air or rolling. */
  fly(ev: Out) {
    for (const o of this.objects) {
      if (o.gone) continue;
      if (o.age < GROW) o.age++;
      if (o.by !== null || this.still(o)) continue;
      const edge = this.def.half - o.spec.half;
      o.x += o.vx;
      o.rot += o.vx / o.spec.half;
      if (Math.abs(o.x) > edge) {
        o.x = Math.sign(o.x) * edge;
        o.vx *= -0.35;
      }
      if (o.y < 0) {
        o.vy += 0.8;
        o.y = Math.min(0, o.y + o.vy);
        if (o.y < 0) continue;
        ev.push({ e: 'object', kind: o.spec.kind, st: 'land', x: o.x, y: 0 });
        const thrown = o.hot !== null;
        o.hot = null;
        o.vx *= 0.5;
        o.vy *= o.vy > 5 ? -0.25 : 0;
        if (o.vy) o.y = -0.01;
        if (thrown) this.damage(o, ev);
      } else {
        o.vx *= 0.93;
        if (Math.abs(o.vx) < 0.4) o.vx = 0;
      }
    }
  }

  /** Let go of an object. It falls without hurting anyone. */
  drop(o: StageObject) {
    o.by = o.hot = null;
    o.vx = o.vy = 0;
    o.y = Math.min(o.y, -0.01);
  }
  shatter(o: StageObject, ev: Out) {
    o.gone = o.spec.back;
    o.by = o.hot = null;
    ev.push({ e: 'object', kind: o.spec.kind, st: 'break', x: o.x, y: o.y });
  }

  /** A fighter hits the wall on side `dir` at height y. */
  smash(dir: number, y: number) {
    const w = this.walls[dir < 0 ? 0 : 1];
    w.hits++;
    w.y = y;
  }

  /** Keep x inside the arena, `edge` away from its ends. */
  clamp(x: number, edge = 60) {
    return Math.max(edge - this.def.half, Math.min(this.def.half - edge, x));
  }

  /** Something thrown knocks down whatever stands in its way and can't be picked up itself. */
  plough(o: StageObject, ev: Out) {
    const { half, height } = o.spec,
      box: Body['box'] = [o.x - half, o.y - height, half * 2, height];
    for (const q of this.objects)
      if (!q.spec.lift && q.spec.hp && !q.gone && q.age >= GROW && touches(q.spec, q.x, q.y, box))
        this.shatter(q, ev);
  }

  /** How fast a hazard is moving, with its direction. */
  static speed({ spec: { x = 0, to = x, on }, st }: Hazard) {
    return st === 'on' ? (to - x) / on : 0;
  }

  /** One tick of a live round. Returns the hazard that hurts each fighter on this tick, if any. */
  step(bodies: [Body, Body], ev: Out): [Hazard | null, Hazard | null] {
    for (const o of this.objects) this.tickObject(o, bodies, ev);
    const hits: [Hazard | null, Hazard | null] = [null, null];
    for (const h of this.hazards) {
      this.tickHazard(h, bodies, ev);
      if (h.st !== 'on') continue;
      for (const i of [0, 1] as const) {
        const b = bodies[i];
        if (hits[i] || h.hurt[i] || !b.open || !touches(h.spec, h.x, 0, b.box)) continue;
        h.hurt[i] = true;
        hits[i] = h;
      }
    }
    return hits;
  }

  private tickObject(o: StageObject, bodies: Body[], ev: Out) {
    if (o.gone > 0) {
      if (--o.gone > 0) return;
      Object.assign(o, this.place(o.spec), { age: 0 });
      ev.push({ e: 'object', kind: o.spec.kind, st: 'return', x: o.x, y: o.y });
      return;
    }
    if (o.cool > 0) o.cool--;
    else if (this.still(o) && bodies.some((b) => b.flying && touches(o.spec, o.x, o.y, b.box)))
      this.damage(o, ev);
  }

  damage(o: StageObject, ev: Out) {
    if (o.hp === Infinity) return;
    o.cool = 45;
    if (--o.hp <= 0) this.shatter(o, ev);
    else ev.push({ e: 'object', kind: o.spec.kind, st: 'crack', x: o.x, y: o.y });
  }

  private tickHazard(h: Hazard, [a, b]: [Body, Body], ev: Out) {
    h.x += Arena.speed(h);
    if (--h.t > 0) return;
    const { kind, half, warn, on, rest } = h.spec;
    if (h.st === 'rest')
      h.x = h.spec.x ?? this.clamp((a.box[0] + a.box[2] / 2 + b.box[0] + b.box[2] / 2) / 2, half);
    const { x } = h;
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
