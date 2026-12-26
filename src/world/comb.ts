// The hair of a model is one solid shape, so a lock that stands off the head looks like a horn. The strands of
// strands.ts grow on that shape. This then draws the solid part in under them, so that only hairs stand out.
import { Vector3, type BufferGeometry } from 'three';
import type { Look } from './covered.ts';
import { onHat } from './strands.ts';

/** How far around a place the shape of a head is evened out, in model units. A head is 0.19 wide. */
const ROUND = 0.022,
  /** How far hair has to stand out before any of it is drawn in, and from where on it all is. */
  FROM = 0.0015,
  FULL = 0.007,
  /** Hair this close to skin stays where it is, or there would be gaps. */
  EDGE = 0.022,
  PASSES = 3;

export interface Combed {
  /** From 0 to 1 for each vertex: how much it stands out. */
  out: Float32Array;
  /** Draw the solid shape in. */
  apply(): void;
}

/** `kind` has skin in red and hair in green. Beards are left alone. */
export function comb(
  body: BufferGeometry,
  kind: Look,
  face: { brow: number; chin: number; hat?: boolean },
): Combed {
  const { position, normal, uv, _part } = body.attributes,
    out = new Float32Array(position.count),
    hair: number[] = [],
    skin: number[] = [];
  for (let v = 0; v < position.count; v++) {
    if (_part.getX(v) !== 0 || position.getY(v) < face.chin) continue;
    if (face.hat && onHat(position.getY(v), position.getZ(v), normal.getY(v), face.brow)) {
      skin.push(v);
      continue;
    }
    if (kind(uv.getX(v), uv.getY(v), 1) < 0.5) skin.push(v);
    else if (position.getZ(v) < 0.03 || position.getY(v) > face.brow) hair.push(v);
  }
  // many vertices share a place, where the texture is cut
  const places = new Map<string, number>(),
    of = hair.map((v) => {
      const key = [0, 1, 2].map((k) => Math.round(position.getComponent(v, k) * 2e4)).join();
      if (!places.has(key)) places.set(key, places.size);
      return places.get(key)!;
    }),
    n = places.size,
    was: Vector3[] = Array.from({ length: n }),
    faces: Vector3[] = Array.from({ length: n }, () => new Vector3());
  hair.forEach((v, i) => {
    was[of[i]] ??= new Vector3().fromBufferAttribute(position, v);
    faces[of[i]].add(new Vector3().fromBufferAttribute(normal, v));
  });
  const box = (p: Vector3, size: number, x = 0, y = 0, z = 0) =>
      `${Math.floor(p.x / size) + x},${Math.floor(p.y / size) + y},${Math.floor(p.z / size) + z}`,
    sort = (all: Vector3[], size: number) => {
      const boxes = new Map<string, number[]>();
      all.forEach((p, i) => {
        const b = box(p, size);
        if (!boxes.has(b)) boxes.set(b, []);
        boxes.get(b)!.push(i);
      });
      return (p: Vector3) => {
        const near: number[] = [];
        for (let x = -1; x <= 1; x++)
          for (let y = -1; y <= 1; y++)
            for (let z = -1; z <= 1; z++) near.push(...(boxes.get(box(p, size, x, y, z)) ?? []));
        return near.filter((i) => all[i].distanceToSquared(p) < size * size);
      };
    };
  const beside = sort(was, ROUND),
    near = was.map((p) => beside(p)),
    bare = skin.map((v) => new Vector3().fromBufferAttribute(position, v)),
    around = sort(bare, EDGE),
    held = was.map((p) => around(p).reduce((a, i) => Math.min(a, bare[i].distanceTo(p) / EDGE), 1));
  let now = was,
    ways = faces;
  for (let k = 0; k < PASSES; k++) {
    now = now.map((_, i) => {
      const p = new Vector3();
      for (const j of near[i]) p.add(now[j]);
      return p.divideScalar(near[i].length);
    });
    ways = ways.map((_, i) => {
      const p = new Vector3();
      for (const j of near[i]) p.add(ways[j]);
      return p.normalize();
    });
  }
  const by = was.map((p, i) => {
    const t = Math.min(Math.max((p.distanceTo(now[i]) - FROM) / (FULL - FROM), 0), 1);
    return t * t * (3 - 2 * t) * held[i];
  });
  hair.forEach((v, i) => (out[v] = by[of[i]]));
  return {
    out,
    apply() {
      const p = new Vector3();
      hair.forEach((v, i) => {
        const at = of[i];
        p.copy(was[at]).lerp(now[at], by[at] * 0.85);
        position.setXYZ(v, p.x, p.y, p.z);
        p.fromBufferAttribute(normal, v)
          .lerp(ways[at], held[at] * 0.8)
          .normalize();
        normal.setXYZ(v, p.x, p.y, p.z);
      });
      position.needsUpdate = normal.needsUpdate = true;
    },
  };
}

/** How far around a horn the head is looked at to tell its shape, and how far from its foot anything is moved. */
const WIDE = 0.07,
  REACH = 0.055,
  /** Locks this high stay. Of what stands out further, this much is left. */
  LOCK = 0.005,
  LEFT = 0.1;

/** A scan can leave a tuft of hair standing off a head like a horn. This lays the one whose foot is `at` down on the
 *  head, before any strands grow on it. Every one of `bodies` is the same head, near or far. */
export function layDown(bodies: BufferGeometry[], at: readonly [number, number, number], kind: Look) {
  const foot = new Vector3(...at),
    up = new Vector3(),
    p = new Vector3();
  const near = bodies.map(({ attributes: { position, normal, uv, _part } }, i) => {
    const all: number[] = [];
    for (let v = 0; v < position.count; v++) {
      if (_part.getX(v) !== 0 || p.fromBufferAttribute(position, v).distanceTo(foot) > WIDE) continue;
      // not everything on a horn is marked as hair, but it never is skin
      if (kind(uv.getX(v), uv.getY(v), 0) > 0.5) continue;
      all.push(v);
      if (!i) up.add(p.fromBufferAttribute(normal, v));
    }
    return all;
  });
  if (near[0].length < 30) return;
  up.normalize();
  const x = new Vector3().crossVectors(up, new Vector3(0, 0, 1)).normalize(),
    y = new Vector3().crossVectors(up, x),
    /** Where a vertex is, seen from the foot, in units in which the numbers stay close to 1. */
    seen = (body: BufferGeometry, v: number) => {
      p.fromBufferAttribute(body.attributes.position, v).sub(foot).divideScalar(WIDE);
      return [p.dot(x), p.dot(y), p.dot(up)] as const;
    },
    row = (a: number, b: number) => [1, a, b, a * a, a * b, b * b];
  // the head is a smooth dome, and whatever is far from it counts for little
  const dots = near[0].map((v) => seen(bodies[0], v)),
    rows = dots.map(([a, b]) => row(a, b));
  let dome = [0, 0, 0, 0, 0, 0];
  const height = (r: number[]) => r.reduce((sum, n, i) => sum + n * dome[i], 0),
    weights = dots.map(() => 1);
  for (let k = 0; k < 20; k++) {
    dome = solve(
      rows[0].map((_, i) => [
        ...rows[0].map((_, j) =>
          rows.reduce((sum, r, n) => sum + weights[n] * r[i] * r[j], i === j ? 1e-6 : 0),
        ),
        rows.reduce((sum, r, n) => sum + weights[n] * r[i] * dots[n][2], 0),
      ]),
    );
    rows.forEach((r, n) => (weights[n] = 1 / (1 + (((dots[n][2] - height(r)) * WIDE) / 0.004) ** 2)));
  }
  bodies.forEach((body, i) => {
    const { position, normal } = body.attributes;
    for (const v of near[i]) {
      const [a, b, h] = seen(body, v),
        over = (h - height(row(a, b))) * WIDE - LOCK;
      if (over <= 0 || Math.hypot(a, b) * WIDE > REACH) continue;
      p.fromBufferAttribute(position, v).addScaledVector(up, -over * (1 - LEFT));
      position.setXYZ(v, p.x, p.y, p.z);
      const slope = new Vector3()
        .copy(up)
        .addScaledVector(x, -(dome[1] + 2 * dome[3] * a + dome[4] * b))
        .addScaledVector(y, -(dome[2] + dome[4] * a + 2 * dome[5] * b))
        .normalize();
      p.fromBufferAttribute(normal, v)
        .lerp(slope, Math.min(over / LOCK, 1) * 0.9)
        .normalize();
      normal.setXYZ(v, p.x, p.y, p.z);
    }
    position.needsUpdate = normal.needsUpdate = true;
  });
}

/** Solves equations, each a list of factors with what they add up to behind them. */
function solve(m: number[][]) {
  const n = m.length;
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[best][i])) best = r;
    [m[i], m[best]] = [m[best], m[i]];
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const by = m[r][i] / m[i][i];
      for (let c = i; c <= n; c++) m[r][c] -= by * m[i][c];
    }
  }
  return m.map((r, i) => r[n] / r[i]);
}
