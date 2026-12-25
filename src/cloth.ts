// Hair and clothes that swing. tools/loosen.py says where they hang: chains of joints, each held by a few bones of the body.
// This moves the chains, one step for every step of the fight, so they slow down with it. The graphics card bends the
// model along them before the skeleton moves it (see `sway`), so a chain at rest leaves the model exactly as it was made.
import { Matrix4, Quaternion, Vector3 } from 'three';

/** One chain, as the model file has it. Places are on the model as it stands at rest. */
export interface Hanging {
  part: string;
  /** Where it hangs from, then the end of each link. */
  at: [number, number, number][];
  /** Away from the body. Nothing hanging there may go the other way by more than `slack`. All zeros if it may. */
  out: [number, number, number];
  /** The bones that hold it, and how much each does. */
  bones: [bone: number, share: number][];
  /** The chain next to it that the same cloth joins it to. */
  beside?: number;
  /** How strongly it goes back to its own shape, from 0 to 1. */
  stiff?: number;
  /** How much of its speed the air takes in a step. */
  drag?: number;
  /** Degrees each link may turn away from its own shape. */
  limit?: number;
  slack?: number;
  /** A bone it may not go through either, for hair that hangs from the head and down the back. */
  behind?: number;
  /** How much of gravity it feels. */
  weight?: number;
}
interface Chain extends Required<Omit<Hanging, 'at' | 'out' | 'part' | 'beside' | 'behind'>> {
  first: number;
  /** Hangs straight down at rest. */
  plumb: boolean;
  beside: number;
  /** Where the ends would be if nothing swung. */
  calm: Vector3[];
  rest: Vector3[];
  out: Vector3 | null;
  /** The bone it stays behind, where that is now, and the way back from that. */
  behind: number;
  wall: Matrix4;
  off: Matrix4;
  /** The part of the body that holds it, as one matrix, and the way back from that. */
  held: Matrix4;
  back: Matrix4;
  /** Ends of the links in the world, now and a step ago. */
  now: Vector3[];
  was: Vector3[];
}

/** The most links a fighter can have. Shaders have room for this many. */
export const LINKS = 80;
/** World units that something falls faster by in each step. */
const GRAVITY = 0.5;
/** Steps to catch up on at most, when pictures are skipped. */
const MOST = 4;
/** World units the body can move in a step before it counts as being somewhere else. */
const LEAP = 90;
/** How much of the difference between two joined chains goes in a step. */
const JOIN = 0.2;
/** How far anything can turn away from its own shape, however many links it has. */
const MOST_TURN = 1.7;
/** The most a point can go in one step, in world units. */
const FAST = 26;
/** How far each link of a hem can stand out from where it is at rest, on the model. It goes all the way round a body, so
 *  it can't open like a door. */
const GAPE = 0.013;
const UP = 2; // cloth lies on the floor, not in it

const M = new Matrix4(),
  Q = new Quaternion(),
  want = new Vector3(),
  from = new Vector3(),
  to = new Vector3(),
  way = new Vector3(),
  old = new Vector3(),
  own = new Vector3(),
  down = new Vector3();

/** Clothes on the body hang from the body, also where they pass under an arm. Or a raised arm lifts the hem like a lid. */
export function fromTheBody(hanging: readonly Hanging[], bones: readonly string[]): Hanging[] {
  return hanging.map((h) => {
    const body = h.bones.filter(([b]) => /^(pelvis|spine|chest)/.test(bones[b])),
      share = body.reduce((sum, [, w]) => sum + w, 0);
    // a sleeve goes with the arm, though the chest has a little to say in it
    if (share < 0.2 || !h.bones.some(([b]) => /^uarm/.test(bones[b]))) return h;
    return { ...h, bones: body.map(([b, w]) => [b, w / share]) };
  });
}

export class Cloth {
  /** Three rows of a matrix for every link: how it moves points of the model at rest. */
  readonly rows: Float32Array;
  readonly links: number;
  private chains: Chain[];
  private step = NaN;
  private hip = new Vector3();

  constructor(hanging: readonly Hanging[]) {
    let first = 0;
    this.chains = hanging.map((h) => {
      const rest = h.at.map((p) => new Vector3(...p)),
        out = new Vector3(...h.out),
        c: Chain = {
          first,
          plumb: rest[0].y - rest[rest.length - 1].y > 0.8 * rest[0].distanceTo(rest[rest.length - 1]),
          beside: h.beside ?? -1,
          calm: rest.slice(1).map(() => new Vector3()),
          rest,
          out: out.lengthSq() ? out.normalize() : null,
          behind: h.behind ?? -1,
          wall: new Matrix4(),
          off: new Matrix4(),
          bones: h.bones,
          stiff: h.stiff ?? 0.1,
          drag: h.drag ?? 0.06,
          limit: ((h.limit ?? 40) * Math.PI) / 180,
          slack: h.slack ?? 0,
          weight: h.weight ?? 1,
          held: new Matrix4(),
          back: new Matrix4(),
          now: rest.slice(1).map(() => new Vector3()),
          was: rest.slice(1).map(() => new Vector3()),
        };
      first += rest.length - 1;
      return c;
    });
    this.links = first;
    if (first > LINKS) throw new Error(`${first} links of cloth, and shaders have room for ${LINKS}`);
    this.rows = new Float32Array(LINKS * 12);
    for (let i = 0; i < first; i++) this.write(i, M.identity());
  }

  /** Let everything come down on the body it belongs to, a bit further each time. For one who is in pieces. */
  settle() {
    const { rows } = this;
    for (let i = 0; i < this.links * 12; i++) rows[i] += ((i % 12) % 5 ? -rows[i] : 1 - rows[i]) * 0.16;
  }

  private write(link: number, m: Matrix4) {
    const e = m.elements,
      r = this.rows,
      o = link * 12;
    for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) r[o + row * 4 + k] = e[k * 4 + row];
  }
  private hold(c: Chain, bones: readonly Matrix4[]) {
    const e = c.held.elements.fill(0);
    for (const [b, share] of c.bones) {
      const m = bones[b].elements;
      for (let k = 0; k < 16; k++) e[k] += m[k] * share;
    }
  }

  /** Bones as they are now, and the number of the step they belong to. The same number again changes nothing but the
   *  fit to the body. `air` is what moves everything loose, in world units a step. */
  update(bones: readonly Matrix4[], step: number, air?: Vector3) {
    const at = own.setFromMatrixPosition(bones[0]),
      leapt = !(at.distanceTo(this.hip) < LEAP);
    this.hip.copy(at);
    let steps = step - this.step;
    this.step = step;
    // the first picture, a new round, or somewhere else at once
    const fresh = leapt || !(steps >= 0 && steps < 30);
    steps = fresh ? 0 : Math.min(MOST, steps);
    for (const c of this.chains) {
      this.hold(c, bones);
      c.back.copy(c.held).invert();
      if (c.behind >= 0) c.off.copy(c.wall.copy(bones[c.behind])).invert();
      c.calm.forEach((p, i) => p.copy(c.rest[i + 1]).applyMatrix4(c.held));
      if (fresh) c.now.forEach((p, i) => c.was[i].copy(p.copy(c.calm[i])));
    }
    for (let s = 0; s < steps; s++) {
      for (const c of this.chains) this.fall(c, air);
      for (const c of this.chains) if (c.beside >= 0) this.join(c, this.chains[c.beside]);
      for (const c of this.chains) c.now.forEach((_, i) => this.keep(c, i));
    }
    for (const c of this.chains) {
      // the body may have moved without a step having passed
      if (!steps) c.now.forEach((_, i) => this.keep(c, i));
      this.bend(c);
    }
  }

  /** One step on: carry on the same way, fall, and go back to its own shape a little. */
  private fall(c: Chain, air?: Vector3) {
    const { now, was, stiff, drag } = c;
    down.set(0, -1, 0);
    // What stands out from the body already hangs as it should, so only a change in which way is down pulls on it.
    if (!c.plumb) down.sub(want.set(0, -1, 0).transformDirection(c.held));
    down.multiplyScalar(GRAVITY * c.weight);
    for (let i = 0; i < now.length; i++) {
      const p = now[i];
      old.copy(p);
      way
        .subVectors(p, was[i])
        .multiplyScalar(1 - drag)
        .clampLength(0, FAST);
      p.add(way).add(down);
      if (air) p.add(air);
      was[i].copy(old);
      p.lerp(this.unbent(c, i), stiff);
      this.keep(c, i);
    }
  }
  /** Two chains in the same cloth can't go far without each other. */
  private join(a: Chain, b: Chain) {
    for (let i = 0; i < a.now.length && i < b.now.length; i++) {
      way.subVectors(a.now[i], a.calm[i]).sub(b.now[i]).add(b.calm[i]).multiplyScalar(JOIN);
      a.now[i].sub(way);
      b.now[i].add(way);
    }
  }
  /** From where the links are to how they turn the model. */
  private bend({ rest, now, back, first }: Chain) {
    from.copy(rest[0]);
    for (let i = 0; i < now.length; i++) {
      to.copy(now[i]).applyMatrix4(back);
      way.subVectors(to, from).normalize();
      old.subVectors(rest[i + 1], rest[i]).normalize();
      M.makeRotationFromQuaternion(Q.setFromUnitVectors(old, way));
      old.copy(rest[i]).applyMatrix4(M);
      M.setPosition(from.x - old.x, from.y - old.y, from.z - old.z);
      this.write(first + i, M);
      from.copy(to);
    }
  }
  /** Where the end of a link would be if it were not bent, given where the link before it is. Leaves it in `want`. */
  private unbent(c: Chain, i: number) {
    const { rest, now } = c;
    want.copy(rest[i + 1]);
    if (i) {
      // carry on half of the turn of the link before
      own
        .copy(now[i - 1])
        .applyMatrix4(c.back)
        .sub(rest[i]);
      want.addScaledVector(own, 1.5);
    }
    return want.applyMatrix4(c.held);
  }
  /** Keep a link as long as it is, out of the body, above the floor, and not turned too far. */
  private keep(c: Chain, i: number) {
    const { rest, now, limit, slack, out } = c,
      p = now[i],
      long = rest[i + 1].distanceTo(rest[i]);
    // all on the model at rest, where the body never moves
    from.copy(i ? now[i - 1] : rest[0]);
    if (i) from.applyMatrix4(c.back);
    to.copy(p).applyMatrix4(c.back);
    if (out) {
      const deep = way.subVectors(to, rest[i + 1]).dot(out) + slack;
      if (deep < 0) to.addScaledVector(out, -deep);
      const far = deep - slack - GAPE * (i + 1);
      if (c.plumb && c.beside >= 0 && far > 0) to.addScaledVector(out, -far);
    }
    way.subVectors(to, from);
    old.subVectors(rest[i + 1], rest[i]).normalize();
    if (way.lengthSq() < 1e-10) way.copy(old);
    way.normalize();
    const turn = Math.acos(Math.min(1, Math.max(-1, way.dot(old)))),
      most = Math.min(MOST_TURN, limit * (i + 1));
    if (turn > most) {
      Q.setFromUnitVectors(old, way);
      way.copy(old).applyQuaternion(Q.slerp(REST, 1 - most / turn));
    }
    p.copy(from).addScaledVector(way, long).applyMatrix4(c.held);
    if (out && c.behind >= 0) {
      // the body under it leans its own way, so ask that too, and keep the link as long as it was
      to.copy(p).applyMatrix4(c.off);
      const deep = way.subVectors(to, rest[i + 1]).dot(out) + slack;
      if (deep < 0) {
        p.copy(to.addScaledVector(out, -deep).applyMatrix4(c.wall));
        old.copy(i ? now[i - 1] : want.copy(rest[0]).applyMatrix4(c.held));
        size.setFromMatrixScale(c.held);
        p.sub(old)
          .setLength(long * size.x)
          .add(old);
      }
    }
    if (p.y < UP) p.y = UP;
  }
}
const REST = new Quaternion(),
  size = new Vector3();

/** GLSL that bends the model along its chains, before the skeleton moves it. */
export const swayPars = /* glsl */ `
    attribute vec4 _looseat, _looseby;
    uniform vec4 loose[${LINKS * 3}];
    mat4 swing() {
      vec4 a = vec4(0), b = vec4(0), c = vec4(0);
      for (int i = 0; i < 4; i++) {
        int k = int(_looseat[i] + .5) * 3; float w = _looseby[i];
        a += loose[k] * w; b += loose[k + 1] * w; c += loose[k + 2] * w;
      }
      float still = 1. - dot(_looseby, vec4(1));
      a.x += still; b.y += still; c.z += still;
      return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.);
    }`;
/** Put that into the vertex shader of any of three.js's own materials. */
export const sway = (shader: string) =>
  shader
    .replace('#include <common>', `#include <common>${swayPars}`)
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nmat4 swung = swing();')
    .replace(
      '#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\nobjectNormal = mat3(swung) * objectNormal;',
    );
/** Goes after everything that moves a point of the model at rest. */
export const swayed = 'transformed = (swung * vec4(transformed, 1.)).xyz;';
