// Pictures in between two ticks of the fight. The rules move 60 times a second, and a faster screen, or slow motion, has
// time to show more than that. This remembers where everything in the scene was a tick ago, and puts it part of the way
// from there to where it is now. The rules never see any of it.
import {
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  type BatchedMesh,
  type BufferAttribute,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type Skeleton,
  type SkinnedMesh,
} from 'three';

/** Whatever goes further than this in a tick has not moved there, but is somewhere else now. */
const JUMP = 130;
/** And a corner of something that bends. */
const TORN = 60;
/** From here on it is another shot, for the camera: how far it goes, and how far it turns. */
const CUT = 140,
  SWING = 0.2;
/** The `name` of lists of corners that are blended. Everything else that changes shape does so once a tick. */
export const MOVES = 'moves';

/** What a skeleton needs so that its limbs turn at their joints: the place of each joint on the model at rest, over
 *  again for each body if there are several. And the numbers that hold hair and clothes in place. */
export const joints = new WeakMap<Skeleton, { rest: Float32Array; rows?: Float32Array }>();

const A = new Matrix4(),
  B = new Matrix4(),
  P = new Quaternion(),
  Q = new Quaternion();

/** Make a pure turn of the matrix at `o`, and return how large it is. 0 if it is squashed, or a mirror image. */
function turnOf(m: ArrayLike<number>, o: number, to: Quaternion, by: Matrix4) {
  const x = Math.hypot(m[o], m[o + 1], m[o + 2]),
    y = Math.hypot(m[o + 4], m[o + 5], m[o + 6]),
    z = Math.hypot(m[o + 8], m[o + 9], m[o + 10]);
  if (!x || Math.abs(y / x - 1) > 0.02 || Math.abs(z / x - 1) > 0.02) return 0;
  const e = by.elements;
  for (let c = 0; c < 12; c += 4) for (let r = 0; r < 3; r++) e[c + r] = m[o + c + r] / x;
  if (by.determinant() < 0.9) return 0;
  to.setFromRotationMatrix(by);
  return x;
}

/** Write the matrix that is `k` of the way from the one in `a` to the one in `b`. What turns does so about `rest`, a
 *  place on the thing itself. */
export function mix(
  out: Float32Array | number[],
  o: number,
  a: ArrayLike<number>,
  i: number,
  b: ArrayLike<number>,
  j: number,
  k: number,
  rest?: ArrayLike<number>,
  r = 0,
) {
  let same = true;
  for (let n = 0; n < 16 && same; n++) same = a[i + n] === b[j + n];
  if (same || k >= 1) {
    for (let n = 0; n < 16; n++) out[o + n] = b[j + n];
    return;
  }
  const x = rest ? rest[r] : 0,
    y = rest ? rest[r + 1] : 0,
    z = rest ? rest[r + 2] : 0,
    s = turnOf(a, i, P, A),
    t = s && turnOf(b, j, Q, B);
  if (t) {
    // halfway, this is as good as going round at an even speed, and it is never far off
    const way = P.dot(Q) < 0 ? -1 : 1;
    P.set(
      P.x + (Q.x * way - P.x) * k,
      P.y + (Q.y * way - P.y) * k,
      P.z + (Q.z * way - P.z) * k,
      P.w + (Q.w * way - P.w) * k,
    ).normalize();
    const e = A.makeRotationFromQuaternion(P).elements,
      size = s + (t - s) * k;
    for (let n = 0; n < 12; n++) out[o + n] = n % 4 === 3 ? 0 : e[n] * size;
  } else for (let n = 0; n < 12; n++) out[o + n] = a[i + n] + (b[j + n] - a[i + n]) * k;
  for (let n = 0; n < 3; n++) {
    const from = a[i + n] * x + a[i + 4 + n] * y + a[i + 8 + n] * z + a[i + 12 + n],
      to = b[j + n] * x + b[j + 4 + n] * y + b[j + 8 + n] * z + b[j + 12 + n];
    out[o + 12 + n] = from + (to - from) * k - (out[o + n] * x + out[o + 4 + n] * y + out[o + 8 + n] * z);
  }
  out[o + 15] = 1;
}

const far = (a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number) =>
  Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1], a[i + 2] - b[j + 2]);

/** One list of numbers, as it was and as it is. */
interface Kept {
  was: Float32Array;
  now: Float32Array;
  tick: number;
  version: number;
}
/** What to do to one thing for a picture, `k` of the way. */
type Move = (k: number) => void;

export class Between {
  private tick = 0;
  private moves: Move[] = [];
  private things = new WeakMap<object, Kept>();
  private eye = { was: new Matrix4(), now: new Matrix4(), from: new Matrix4(), to: new Matrix4() };
  private at = 1;

  /** Look at a list again. Returns null if nothing in it moves, or it hasn't been seen a tick ago. */
  private look(of: object, data: ArrayLike<number>, version = -1): Kept | null {
    let q = this.things.get(of);
    if (!q || q.now.length !== data.length) {
      this.things.set(
        of,
        (q = { was: Float32Array.from(data), now: Float32Array.from(data), tick: this.tick, version }),
      );
      return null;
    }
    const known = q.tick === this.tick - 1;
    q.tick = this.tick;
    if (known && version >= 0 && version === q.version) return null;
    q.version = version;
    const { was, now } = q;
    q.was = now;
    q.now = was;
    was.set(data);
    if (!known) return null;
    if (version >= 0) return q;
    for (let i = 0; i < data.length; i++) if (was[i] !== now[i]) return q;
    return null;
  }

  /** Everything is where this tick wants it. Returns false if it is another shot, with nothing to join up. */
  keep(scene: Scene, lens: PerspectiveCamera): boolean {
    this.tick++;
    this.moves = [];
    const done = new Set<object>();
    scene.traverseVisible((o) => {
      if (o.userData.still) return;
      this.whole(o);
      const { skeleton } = o as SkinnedMesh,
        { geometry } = o as Mesh;
      if (skeleton && !done.has(skeleton)) {
        done.add(skeleton);
        this.body(skeleton);
      }
      if (o instanceof InstancedMesh) this.many(o);
      if ((o as BatchedMesh).isBatchedMesh) this.batch(o as BatchedMesh);
      const list = geometry?.attributes.position as BufferAttribute | undefined;
      if (list?.name === MOVES && !done.has(list)) {
        done.add(list);
        this.corners(list);
      }
    });
    const { was, now, from, to } = this.eye;
    was.copy(now);
    from.copy(to);
    now.copy(lens.matrixWorld);
    to.copy(lens.projectionMatrix);
    P.setFromRotationMatrix(was);
    Q.setFromRotationMatrix(now);
    return far(was.elements, 12, now.elements, 12) < CUT && P.angleTo(Q) < SWING;
  }

  /** Put everything `k` of the way from the last tick to this one, and the camera too. */
  put(k: number, lens: PerspectiveCamera) {
    if (k !== this.at || k < 1) for (const go of this.moves) go(k);
    this.at = k;
    const { was, now, from, to } = this.eye,
      e = lens.projectionMatrix.elements;
    mix(A2.elements, 0, was.elements, 0, now.elements, 0, k);
    A2.decompose(lens.position, lens.quaternion, lens.scale);
    lens.updateMatrixWorld();
    for (let i = 0; i < 16; i++) e[i] = from.elements[i] + (to.elements[i] - from.elements[i]) * k;
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
  }
  /** Back to where the rules have it, before anything looks at it again. */
  settle() {
    if (this.at < 1) for (const go of this.moves) go(1);
    this.at = 1;
  }

  private whole(o: Object3D) {
    const { elements } = o.matrixWorld,
      q = this.look(o, elements);
    if (!q || far(q.was, 12, q.now, 12) > JUMP) return;
    const { was, now } = q;
    this.moves.push((k) => mix(elements, 0, was, 0, now, 0, k));
  }

  private body(s: Skeleton) {
    const more = joints.get(s),
      rest = more?.rest,
      // a fighter in pieces has no bones, only their numbers
      loose = !(s.bones[0] as Object3D | undefined)?.matrixWorld;
    if (more?.rows) {
      const { rows } = more,
        r = this.look(rows, rows);
      if (r) {
        const { was, now } = r;
        this.moves.push((k) => {
          for (let i = 0; i < rows.length; i++) rows[i] = was[i] + (now[i] - was[i]) * k;
        });
      }
    }
    if (loose) {
      const out = s.boneMatrices as Float32Array,
        q = this.look(s, out, s.boneTexture?.version ?? -1);
      if (!q || !rest) return;
      const { was, now } = q,
        n = out.length / 16;
      this.moves.push((k) => {
        for (let i = 0; i < n; i++) {
          const o = i * 16,
            // hidden, now or before
            gone = !now[o + 15] || !was[o + 15];
          mix(out, o, gone ? now : was, o, now, o, k, rest, (i * 3) % rest.length);
        }
        if (s.boneTexture) {
          s.boneTexture.needsUpdate = true;
          q.version = s.boneTexture.version;
        }
      });
      return;
    }
    const { bones } = s,
      all = (this.flat[bones.length] ??= new Float32Array(bones.length * 16));
    bones.forEach((b, i) => all.set(b.matrixWorld.elements, i * 16));
    const q = this.look(s, all);
    if (!q) return;
    const { was, now } = q,
      root = (m: Float32Array, n: number) =>
        rest ? m[n] * rest[0] + m[4 + n] * rest[1] + m[8 + n] * rest[2] + m[12 + n] : m[12 + n];
    if (Math.hypot(...[0, 1, 2].map((n) => root(was, n) - root(now, n))) > JUMP) return;
    this.moves.push((k) =>
      bones.forEach((b, i) => mix(b.matrixWorld.elements, 0, was, i * 16, now, i * 16, k, rest, i * 3)),
    );
  }
  private flat: Record<number, Float32Array> = {};

  /** `userData.from` says which place each had a tick ago, or -1, if they don't keep theirs. */
  private many(o: InstancedMesh) {
    const list = o.instanceMatrix,
      out = list.array as Float32Array,
      q = this.look(list, out, list.version);
    if (!q) return;
    const { was, now } = q,
      from = o.userData.from as Int32Array | undefined,
      n = o.count;
    this.moves.push((k) => {
      this.each(out, was, now, n, k, from);
      list.clearUpdateRanges();
      list.addUpdateRange(0, n * 16);
      list.needsUpdate = true;
      q.version = list.version;
    });
  }
  private batch(o: BatchedMesh) {
    const pic = (
        o as unknown as {
          _matricesTexture: { image: { data: Float32Array }; version: number; needsUpdate: boolean };
        }
      )._matricesTexture,
      out = pic.image.data,
      q = this.look(pic, out, pic.version);
    if (!q) return;
    const { was, now } = q;
    this.moves.push((k) => {
      this.each(out, was, now, out.length / 16, k);
      pic.needsUpdate = true;
      q.version = pic.version;
    });
  }
  private each(
    out: Float32Array,
    was: Float32Array,
    now: Float32Array,
    n: number,
    k: number,
    from?: Int32Array,
  ) {
    for (let i = 0; i < n; i++) {
      const o = i * 16,
        a = from ? from[i] * 16 : o,
        jumps = a < 0 || far(was, a + 12, now, o + 12) > JUMP;
      mix(out, o, jumps ? now : was, jumps ? o : a, now, o, k);
    }
  }

  /** Corners of what bends. Only what has been changed this tick, which its update ranges say. */
  private corners(list: BufferAttribute) {
    const out = list.array as Float32Array,
      parts = list.updateRanges.map(({ start, count }) => [start, count]),
      q = this.look(list, out, list.version);
    if (!q) return;
    const { was, now } = q;
    this.moves.push((k) => {
      for (const [start, count] of parts) {
        for (let i = start; i < start + count; i += 3) {
          // what is hidden has all of its corners in the middle of the world
          const by =
            (was[i] || was[i + 1]) && (now[i] || now[i + 1]) && far(was, i, now, i) < TORN ? k : 1;
          for (let n = i; n < i + 3; n++) out[n] = was[n] + (now[n] - was[n]) * by;
        }
        list.addUpdateRange(start, count);
      }
      list.needsUpdate = true;
      q.version = list.version;
    });
  }
}
const A2 = new Matrix4();
