// Makes a severed part of a 3D fighter fall like a body does. It finds out which limbs are in it and where they are
// held together, leaves the falling to limp.ts, and moves the skin along.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { Limp, type Bulk, type Joint } from '../limp.ts';
import type { Triple } from './anatomy.ts';
import { dangle, shred, type Shred } from './shreds.ts';
import { LIMBS, limbOf, type Limb, type Remains } from './remains.ts';

const WEIGHT: Record<Limb, number> = {
  pelvis: 14,
  chest: 28,
  head: 7,
  uarmL: 3.2,
  farmL: 2.8,
  thighL: 10,
  shinL: 5,
  uarmR: 3.2,
  farmR: 2.8,
  thighR: 10,
  shinR: 5,
};
/** What each limb hangs from. */
const FROM: Partial<Record<Limb, Limb>> = {
  chest: 'pelvis',
  head: 'chest',
  uarmL: 'chest',
  uarmR: 'chest',
  farmL: 'uarmL',
  farmR: 'uarmR',
  thighL: 'pelvis',
  thighR: 'pelvis',
  shinL: 'thighL',
  shinR: 'thighR',
};
/** Less of a limb than this just goes along with what it is on. */
const SCRAP = 0.16;
/** Bones between two limbs, which turn half as far. */
const HALF: [RegExp, (n: string) => [Limb, Limb]][] = [
  [/^knee/, (n) => [`thigh${n}`, `shin${n}`] as [Limb, Limb]],
  [/^elbow/, (n) => [`uarm${n}`, `farm${n}`] as [Limb, Limb]],
  [/^spine$/, () => ['pelvis', 'chest']],
  [/^neck$/, () => ['chest', 'head']],
];

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

export class Part {
  readonly remains: Remains;
  readonly index: number;
  readonly limp: Limp;
  /** Where it was cut, on limb `on` of the limp: the place, the way out of the flesh, and how wide it is. */
  readonly mouths: { on: number; at: Vector3; n: Vector3; r: number; roots: Vector3[] }[];
  /** What hangs out of them, and the mouth and place that each is held at. */
  readonly shreds: (Shred & { from: number; root: Vector3 })[];
  /** Which solid each bone follows, or which two, about what place. */
  private follow: { a: number; b?: number; at?: Vector3 }[];

  constructor(remains: Remains, index: number) {
    this.remains = remains;
    this.index = index;
    const { it, was, chunks, mouths } = remains,
      { rest, joints } = it,
      here = chunks.filter((c) => c.part === index).sort((p, q) => q.share * W(q) - p.share * W(p)),
      main = here[0],
      kept = here.filter((c, i) => i === 0 || c.share > SCRAP),
      name = (c: { limb: number }) => LIMBS[c.limb],
      has = (l: Limb) => kept.findIndex((c) => name(c) === l),
      bone = (l: string) => was[joints.indexOf(l)],
      world = (l: Limb, p: Triple | Vector3) =>
        (p instanceof Vector3 ? p.clone() : v(...p)).applyMatrix4(bone(l)),
      turned = (l: Limb, d: Vector3) => d.clone().transformDirection(bone(l)),
      /** The nearest limb of this part that one hangs from, for those that aren't in it, or hardly. */
      owner = (l: Limb): number => {
        const i = has(l);
        if (i >= 0) return i;
        const up = FROM[l];
        if (up && has(up) >= 0) return has(up);
        const down = kept.findIndex((c) => FROM[name(c)] === l);
        return down >= 0 ? down : 0;
      };
    const bulk: Bulk[] = kept.map((c) => ({
      limb: name(c),
      weight: Math.max(0.6, W(c) * c.share),
      mid: world(name(c), c.mid),
      tips: c.tips.map((t) => world(name(c), t)),
    }));
    // small scraps can stick out too
    for (const c of here)
      if (!kept.includes(c) && c !== main)
        bulk[owner(name(c))].tips.push(...c.tips.slice(0, 6).map((t) => world(name(c), t)));

    const held: Joint[] = [];
    kept.forEach((c) => {
      const b = name(c),
        a = FROM[b];
      if (!a || has(a) < 0) {
        // what it hung from is gone, but it may still be stuck to something further up
        const up = a && FROM[a];
        if (up && has(up) >= 0 && b !== name(main)) held.push(stiff(up, b));
        return;
      }
      held.push(this.joint(a, b, rest, world, turned));
    });
    function stiff(a: Limb, b: Limb): Joint {
      const at = world(b, rest[b in rest ? b : 'pelvis']),
        now = v(0, 1, 0);
      return { a, b, at, way: now, now, most: 0.15 };
    }
    // everything has to hang on to something
    const tied = new Set([name(main)]);
    for (let turn = 0; turn < kept.length; turn++)
      for (const j of held) {
        if (tied.has(j.a as Limb)) tied.add(j.b as Limb);
        if (tied.has(j.b as Limb)) tied.add(j.a as Limb);
      }
    for (const c of kept)
      if (!tied.has(name(c))) {
        const at = world(name(c), c.mid).lerp(world(name(main), main.mid), 0.5),
          now = v(0, 1, 0);
        held.push({ a: name(main), b: name(c), at, way: now, now, most: 0.1 });
      }
    this.limp = new Limp(bulk, held);

    this.follow = joints.map((j) => {
      const own = limbOf(j);
      for (const [test, pair] of HALF) {
        if (!test.test(j)) continue;
        const [a, b] = pair(j.slice(-1)),
          [p, q] = [has(a), has(b)];
        if (p < 0 || q < 0) break;
        const at = j === 'spine' ? rest.spine : j === 'neck' ? rest.head : rest[b];
        return { a: p, b: q, at: world(a, at) };
      }
      return { a: owner(own) };
    });
    this.mouths = mouths
      .filter((m) => m.part === index)
      .map((m) => {
        // on whichever limb is nearest
        let on = 0,
          near = Infinity;
        kept.forEach((c, i) => {
          for (const t of c.tips) {
            const d = Math.hypot(t[0] - m.at[0], t[1] - m.at[1], t[2] - m.at[2]);
            if (d < near) [on, near] = [i, d];
          }
        });
        const l = name(kept[on]);
        return {
          on,
          at: world(l, m.at as Triple),
          n: turned(l, v(...(m.n as Triple))),
          r: m.r * bone(l).getMaxScaleOnAxis(),
          // nothing hangs out of a lock of hair
          roots: m.roots.filter((q) => !it.scarf || q[2] > -0.128).map((q) => world(l, q as Triple)),
        };
      });
    this.shreds = this.mouths.flatMap(({ roots, n, r }, from) =>
      roots.map((root, i) => ({ ...shred(root, n, r, index * 31 + from * 7 + i), from, root })),
    );
  }

  private joint(
    a: Limb,
    b: Limb,
    rest: Record<string, Vector3>,
    world: (l: Limb, p: Vector3) => Vector3,
    turned: (l: Limb, d: Vector3) => Vector3,
  ): Joint {
    const n = b.slice(-1),
      s = n === 'L' ? 1 : -1,
      dir = (p: string, q: string) => rest[q].clone().sub(rest[p]).normalize();
    if (b.startsWith('farm') || b.startsWith('shin')) {
      const arm = b.startsWith('farm'),
        upper = arm ? dir('uarm' + n, 'farm' + n) : dir('thigh' + n, 'shin' + n),
        lower = arm ? dir('farm' + n, 'hand' + n) : dir('shin' + n, 'foot' + n),
        // arms fold forwards, and legs back
        axis = turned(
          a,
          upper
            .clone()
            .cross(v(0, 0, arm ? 1 : -1))
            .normalize(),
        ),
        [da, db] = [turned(a, upper), turned(b, lower)],
        now = Math.atan2(v(0, 0, 0).crossVectors(da, db).dot(axis), da.dot(db));
      return {
        a,
        b,
        at: world(a, rest[b]),
        way: da,
        now: da,
        most: 0,
        hinge: { axis, from: Math.min(0, -0.08 - now), to: Math.max(0, 2.45 - now) },
      };
    }
    const [at, way, most, now]: [Vector3, Vector3, number, Vector3] = b.startsWith('uarm')
      ? [rest[b], dir(b, 'farm' + n).add(v(0, 0.1, 0.9)), 1.75, dir(b, 'farm' + n)]
      : b.startsWith('thigh')
        ? [rest[b], v(s * 0.2, -1, 0.75), 1.3, dir(b, 'shin' + n)]
        : b === 'head'
          ? [rest.neck.clone().lerp(rest.head, 0.5), v(0, 1, 0.1), 0.8, v(0, 1, 0)]
          : [rest.spine, v(0, 1, 0.12), 0.6, v(0, 1, 0)];
    const [u, w] = [turned(a, way.normalize()), turned(b, now)];
    return { a, b, at: world(a, at), way: u, now: w, most: Math.max(most, u.angleTo(w)) };
  }

  /** Put the skin where the limbs are. */
  pose() {
    const { limp, remains, index } = this,
      moved = limp.solids.map((_, i) => limp.moved(i, new Matrix4()));
    this.follow.forEach(({ a, b, at }, i) => {
      if (b === undefined || !at) {
        remains.put(index, i, M.multiplyMatrices(moved[a], remains.was[i]));
        return;
      }
      // halfway between two limbs, about the joint
      const p = P.copy(at).applyMatrix4(moved[a]);
      Q.copy(limp.solids[a].turn).slerp(limp.solids[b].turn, 0.5);
      M.makeRotationFromQuaternion(Q)
        .setPosition(p)
        .multiply(T.makeTranslation(-at.x, -at.y, -at.z))
        .multiply(remains.was[i]);
      remains.put(index, i, M);
    });
  }
  /** Move what hangs out of it. */
  dangle() {
    for (const s of this.shreds) {
      this.root(s, P);
      const m = this.mouths[s.from];
      dangle(s, P, N.copy(m.n).applyQuaternion(this.limp.solids[m.on].turn));
    }
  }
  /** Where one of them is held right now. */
  root(s: Part['shreds'][number], to: Vector3) {
    const { mid, turn, at } = this.limp.solids[this.mouths[s.from].on];
    return to.copy(s.root).sub(mid).applyQuaternion(turn).add(at);
  }
  /** Where a cut is now, and the way it looks. */
  mouth(i: number, at: Vector3, n: Vector3) {
    const m = this.mouths[i],
      s = this.limp.solids[m.on];
    at.copy(m.at).sub(s.mid).applyQuaternion(s.turn).add(s.at);
    n.copy(m.n).applyQuaternion(s.turn);
    return m.r;
  }
}
const M = new Matrix4(),
  T = new Matrix4(),
  P = new Vector3(),
  N = new Vector3(),
  Q = new Quaternion(),
  W = (c: { limb: number }) => WEIGHT[LIMBS[c.limb]];
