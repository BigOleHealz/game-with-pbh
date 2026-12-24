// How a severed part of a 3D body falls: the limbs in it are solid, hang together at the joints that are left, bend
// only as far as joints do, and come to rest on whatever sticks out. Position-based, in several small steps a tick.
//
// Units are the world's, with y up and the floor at 0, as in the 3D scene.
import { Matrix4, Quaternion, Vector3 } from 'three';

/** One limb of a part: where it is, and its outermost places. */
export interface Bulk {
  /** Its own name, as joints use it. */
  limb: string;
  weight: number;
  mid: Vector3;
  tips: Vector3[];
}
/** Two limbs that hold on to each other at a place. */
export interface Joint {
  a: string;
  b: string;
  at: Vector3;
  /** The way b likes to point from the joint, the way it does now, and how far apart those can get, in radians. */
  way: Vector3;
  now: Vector3;
  most: number;
  /** An elbow or a knee: it turns about this, from the first angle to the second, where 0 is how it is now. */
  hinge?: { axis: Vector3; from: number; to: number };
}
/** What the part is thrown about in. */
export interface Room {
  /** Walls to the left and right, and how far back and forward things can go. */
  half: number;
  back: number;
  front: number;
}
interface Solid extends Bulk {
  /** Its middle and its turn since the cut. */
  at: Vector3;
  turn: Quaternion;
  v: Vector3;
  w: Vector3;
  /** One over its weight, and over how hard it is to turn about each of its own axes. */
  im: number;
  ii: Vector3;
  /** Places on it, from its middle. */
  out: Vector3[];
  /** How far under the floor each of those began. Shoes stand a little deep, and come up slowly. */
  sunk: number[];
  was: Vector3;
  wasTurn: Quaternion;
}
interface Hold {
  a: Solid;
  b: Solid;
  ra: Vector3;
  rb: Vector3;
  way: Vector3;
  now: Vector3;
  most: number;
  hinge?: Joint['hinge'];
}

const STEPS = 7,
  H = 1 / STEPS,
  /** Speed gained each tick, as for the rest of the gore. */
  FALL = 0.6,
  GRIP = 0.62,
  /** Slower than this, for this many ticks, it stays where it is. */
  STILL = 0.32,
  CALM = 22;

const V = () => new Vector3(),
  [p1, p2, n1, n2, t1, t2, r1, r2, s1] = Array.from({ length: 9 }, V),
  q1 = new Quaternion(),
  q2 = new Quaternion();

export class Limp {
  readonly solids: Solid[];
  private holds: Hold[] = [];
  /** How much is left of the pose it had, 0 to 1. Muscles take a moment to let go. */
  tone = 1;
  rest = false;
  private calm = 0;
  /** The hardest that anything hit the floor in the last tick, and where. */
  hit = { force: 0, at: V() };
  /** The side of a wall that it hit in the last tick. */
  wall = 0;

  constructor(bulk: Bulk[], joints: Joint[]) {
    this.solids = bulk.map((b) => {
      const out = b.tips.map((t) => t.clone().sub(b.mid)),
        wide = V(),
        low = V();
      for (const o of out) {
        wide.max(o);
        low.min(o);
      }
      wide.sub(low).max(new Vector3(6, 6, 6));
      const { x, y, z } = wide,
        k = 12 / b.weight;
      return {
        ...b,
        at: b.mid.clone(),
        turn: new Quaternion(),
        v: V(),
        w: V(),
        im: 1 / b.weight,
        ii: new Vector3(k / (y * y + z * z), k / (x * x + z * z), k / (x * x + y * y)),
        out,
        sunk: b.tips.map((t) => Math.min(0, t.y)),
        was: V(),
        wasTurn: new Quaternion(),
      };
    });
    for (const j of joints) {
      const [a, b] = [j.a, j.b].map((n) => this.solids.find((s) => s.limb === n)!);
      this.holds.push({
        a,
        b,
        ra: j.at.clone().sub(a.at),
        rb: j.at.clone().sub(b.at),
        way: j.way,
        now: j.now,
        most: j.most,
        hinge: j.hinge,
      });
    }
  }

  /** The middle of all of it. */
  middle(to: Vector3) {
    let sum = 0;
    to.set(0, 0, 0);
    for (const s of this.solids) {
      to.addScaledVector(s.at, s.weight);
      sum += s.weight;
    }
    return to.divideScalar(sum);
  }
  speed(to: Vector3) {
    let sum = 0;
    to.set(0, 0, 0);
    for (const s of this.solids) {
      to.addScaledVector(s.v, s.weight);
      sum += s.weight;
    }
    return to.divideScalar(sum);
  }
  /** Throw all of it, turning about its middle. */
  fling(v: Vector3, spin: Vector3) {
    const mid = this.middle(V());
    for (const s of this.solids) {
      s.v.copy(v).add(t1.copy(spin).cross(t2.subVectors(s.at, mid)));
      s.w.copy(spin);
    }
    this.wake();
  }
  wake() {
    this.rest = false;
    this.calm = 0;
  }
  /** Shift everything, without a throw. */
  shift(x: number) {
    for (const s of this.solids) s.at.x += x;
  }
  /** How limb i has moved since the cut. */
  moved(i: number, to: Matrix4) {
    const s = this.solids[i];
    return to
      .makeRotationFromQuaternion(s.turn)
      .setPosition(s.at.x, s.at.y, s.at.z)
      .multiply(M.makeTranslation(-s.mid.x, -s.mid.y, -s.mid.z));
  }

  step(room: Room) {
    this.hit.force = 0;
    this.wall = 0;
    if (this.rest) return;
    this.tone = Math.max(0, this.tone - 0.045);
    for (const { sunk } of this.solids) sunk.forEach((d, i) => (sunk[i] = Math.min(0, d + 0.25)));
    for (let i = 0; i < STEPS; i++) this.sub(room);
    let most = 0;
    for (const s of this.solids) most = Math.max(most, s.v.length(), s.w.length() * 22);
    this.calm = most < STILL ? this.calm + 1 : 0;
    if (this.calm > CALM) this.rest = true;
  }

  private sub(room: Room) {
    const drops: [Solid, number][] = [];
    for (const s of this.solids) {
      s.was.copy(s.at);
      s.wasTurn.copy(s.turn);
      s.v.y -= FALL * H;
      s.at.addScaledVector(s.v, H);
      rotate(s, t1.copy(s.w).multiplyScalar(H));
    }
    for (const h of this.holds) this.bend(h);
    for (const h of this.holds) pin(h);
    for (const s of this.solids) {
      for (let i = 0; i < s.out.length; i++) {
        const o = s.out[i];
        r1.copy(o).applyQuaternion(s.turn);
        const y = s.at.y + r1.y - s.sunk[i];
        if (y < 0) {
          const fall = s.v.y + t1.copy(s.w).cross(r1).y;
          if (fall < -1.2) drops.push([s, fall]);
          if (-fall > this.hit.force) {
            this.hit.force = -fall;
            this.hit.at.copy(s.at).add(r1);
          }
          push(s, r1, n1.set(0, 1, 0), -y);
          // what touches the floor sticks to it a little
          r1.copy(o).applyQuaternion(s.turn);
          t2.copy(o).applyQuaternion(s.wasTurn);
          s1.copy(s.at).add(r1).sub(s.was).sub(t2).setY(0);
          const slid = s1.length();
          if (slid > 1e-5)
            push(s, r1, s1.divideScalar(-slid), Math.min(slid * 0.9, GRIP * (-y + 0.03 * FALL * H) + 0.02));
        }
        const x = s.at.x + r1.x,
          z = s.at.z + r1.z;
        if (Math.abs(x) > room.half) {
          if (Math.abs(s.v.x) > 3) this.wall = Math.sign(x);
          push(s, r1, n1.set(-Math.sign(x), 0, 0), Math.abs(x) - room.half);
        }
        if (z > room.front) push(s, r1, n1.set(0, 0, -1), z - room.front);
        else if (z < room.back) push(s, r1, n1.set(0, 0, 1), room.back - z);
      }
    }
    for (const s of this.solids) {
      s.v.subVectors(s.at, s.was).divideScalar(H);
      q1.copy(s.wasTurn).invert().premultiply(s.turn);
      const k = q1.w < 0 ? -2 : 2;
      s.w.set(q1.x * k, q1.y * k, q1.z * k).divideScalar(H);
      s.w.multiplyScalar(0.994);
      const fast = s.w.length();
      if (fast > 0.9) s.w.multiplyScalar(0.9 / fast);
    }
    // a thud, and a small bounce
    for (const [s, fall] of drops) s.v.y = Math.max(s.v.y, Math.min(5, -fall * 0.16));
    // joints are full of torn flesh, which slows them down
    for (const { a, b } of this.holds) {
      t1.subVectors(b.w, a.w).multiplyScalar(0.03);
      a.w.add(t1);
      b.w.sub(t1);
    }
  }

  /** Keep a joint within what it can do, and near the pose while there is any strength left. */
  private bend({ a, b, way, now, most, hinge }: Hold) {
    if (this.tone > 0) {
      // how far they have turned against each other since the cut
      q1.copy(a.turn).invert().premultiply(b.turn);
      const k = q1.w < 0 ? -2 : 2;
      twist(a, b, t1.set(q1.x * k, q1.y * k, q1.z * k).multiplyScalar(-0.16 * this.tone));
    }
    if (hinge) {
      p1.copy(hinge.axis).applyQuaternion(a.turn);
      p2.copy(hinge.axis).applyQuaternion(b.turn);
      twist(a, b, n1.crossVectors(p2, p1).multiplyScalar(0.6));
      n1.copy(now).applyQuaternion(a.turn);
      n2.copy(now).applyQuaternion(b.turn);
      const angle = Math.atan2(t1.crossVectors(n1, n2).dot(p1), n1.dot(n2)),
        off = angle < hinge.from ? hinge.from - angle : angle > hinge.to ? hinge.to - angle : 0;
      if (off) twist(a, b, t1.copy(p1).multiplyScalar(off * 0.7));
      return;
    }
    n1.copy(way).applyQuaternion(a.turn);
    n2.copy(now).applyQuaternion(b.turn);
    const angle = n1.angleTo(n2);
    if (angle > most)
      twist(
        a,
        b,
        t1
          .crossVectors(n2, n1)
          .normalize()
          .multiplyScalar((angle - most) * 0.6),
      );
    // nor do they screw round and round
    q1.copy(a.turn).invert().premultiply(b.turn);
    q2.copy(q1);
    if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w);
    const round = 2 * Math.atan2(t1.set(q2.x, q2.y, q2.z).dot(n2), q2.w),
      over = Math.abs(round) - 0.9;
    if (over > 0) twist(a, b, t1.copy(n2).multiplyScalar(-Math.sign(round) * over * 0.4));
  }
}
const M = new Matrix4();

/** Turn a solid by a small angle about the direction of `by`. */
function rotate(s: Solid, by: Vector3) {
  const { x, y, z, w } = s.turn;
  s.turn.set(
    x + 0.5 * (by.x * w + by.y * z - by.z * y),
    y + 0.5 * (by.y * w + by.z * x - by.x * z),
    z + 0.5 * (by.z * w + by.x * y - by.y * x),
    w - 0.5 * (by.x * x + by.y * y + by.z * z),
  );
  s.turn.normalize();
}
/** How readily it turns about a direction, and the turn that a push makes. */
function ease(s: Solid, v: Vector3) {
  q2.copy(s.turn).invert();
  return v.applyQuaternion(q2).multiply(s.ii).applyQuaternion(s.turn);
}
/** Move a place on a solid, r from its middle, this far along n. */
function push(s: Solid, r: Vector3, n: Vector3, far: number) {
  r2.crossVectors(r, n);
  const spin = ease(s, t2.copy(r2)),
    k = far / (s.im + spin.dot(r2));
  s.at.addScaledVector(n, k * s.im);
  rotate(s, spin.multiplyScalar(k));
}
/** Bring the two ends of a joint back together. */
function pin({ a, b, ra, rb }: Hold) {
  const u = p1.copy(ra).applyQuaternion(a.turn),
    v = p2.copy(rb).applyQuaternion(b.turn),
    d = n1.copy(b.at).add(v).sub(a.at).sub(u),
    l = d.length();
  if (l < 1e-6) return;
  d.divideScalar(l);
  const ca = n2.crossVectors(u, d),
    sa = ease(a, t1.copy(ca)),
    wa = a.im + sa.dot(ca),
    cb = r1.crossVectors(v, d),
    sb = ease(b, r2.copy(cb)),
    wb = b.im + sb.dot(cb),
    k = l / (wa + wb);
  a.at.addScaledVector(d, k * a.im);
  rotate(a, sa.multiplyScalar(k));
  b.at.addScaledVector(d, -k * b.im);
  rotate(b, sb.multiplyScalar(-k));
}
/** Turn b against a by an angle, each as much as it is lighter. */
function twist(a: Solid, b: Solid, by: Vector3) {
  const l = by.length();
  if (l < 1e-7) return;
  const n = r1.copy(by).divideScalar(l),
    wa = ease(a, r2.copy(n)).dot(n),
    wb = ease(b, r2.copy(n)).dot(n);
  rotate(b, s1.copy(n).multiplyScalar((l * wb) / (wa + wb)));
  rotate(a, s1.copy(n).multiplyScalar((-l * wa) / (wa + wb)));
}
