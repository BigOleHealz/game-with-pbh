// Single hairs for the 3D fighters. Their models have hair as one solid shape, which looks like clay from close by, and
// eyebrows and lashes that are only painted on. This finds out where hair is and which way its locks lie, and covers it
// with thousands of thin strands that lie the same way, a little rough, and thin out over the edge on to the skin. They
// bend, swing, bleed and take on colour as whatever is under them does, because they are made of the same numbers and
// drawn with the same material.
import { BufferAttribute, BufferGeometry, Vector3, type Texture } from 'three';
import { clamp } from '../rig.ts';

/** Strands for each square unit of scalp and of eyebrow, and the most hair on one head. */
const DENSE = 95000,
  BROWS = 620000,
  MOST = 11000,
  /** How much closer together the hairs of a short beard are. */
  BEARD = 2,
  /** Fur has longer and thicker strands, which cost more each. */
  FURRY = 4000;
/** Texture pixels to look at when finding the hair. */
const SEEN = 1024;
/** How far around a place locks are compared to tell which way they lie, in model units. */
const NEAR = 0.009;
/** What a vertex of a strand is, in the first number of its `_part`, with its shade behind the point. See puppet.ts. */
const STRAND = 9,
  LASH = 10,
  LID = 5;

/** Hair under a hat hangs down, and the brim lies flat. It comes down lower at the back, and what is right under it there
 *  would grow through it. */
export const onHat = (y: number, z: number, up: number, brow: number) =>
  (y > brow - 0.04 && Math.abs(up) > 0.55) || (z < -0.05 && y > brow - 0.025);

export interface Hairy {
  /** Skin, hair and cloth, and the colours. */
  kind: Texture;
  map: Texture;
  /** Where the eyebrows, the chin and the mouth are. */
  brow: number;
  chin: number;
  mouth: readonly number[];
  /** From 0 for short hair that stands off a little to 1 for long hair that is combed straight. */
  sleek?: number;
  /** Whether they wear a hat, on which none grows, even where the texture says so. */
  hat?: boolean;
  /** How much each vertex stands out, from 0 to 1. More grows there. */
  out?: ArrayLike<number>;
  /** Fur all over instead: where it spreads out from on the face, and the height where the face begins. */
  fur?: readonly number[];
}

/** The same strands every time. */
function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Read a texture, 0 to 1. */
export function reader(from: Texture): ((u: number, v: number, channel: number) => number) | null {
  const c = document.createElement('canvas');
  c.width = c.height = SEEN;
  const q = c.getContext('2d', { willReadFrequently: true });
  if (!q || !from.image) return null;
  q.drawImage(from.image as CanvasImageSource, 0, 0, SEEN, SEEN);
  const { data } = q.getImageData(0, 0, SEEN, SEEN),
    at = (t: number) => Math.min(SEEN - 1, Math.floor((t - Math.floor(t)) * SEEN));
  return (u, v, channel) => data[(at(v) * SEEN + at(u)) * 4 + channel] / 255;
}

/** Triangles to scatter things over, the big ones more often. */
class Field {
  private area = 0;
  private list: { i: number; sum: number }[] = [];
  add(i: number, area: number) {
    this.area += area;
    this.list.push({ i, sum: this.area });
  }
  get size() {
    return this.area;
  }
  pick(k: number) {
    const aim = k * this.area;
    let lo = 0,
      hi = this.list.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.list[mid].sum < aim) lo = mid + 1;
      else hi = mid;
    }
    return this.list[lo].i;
  }
}

/** A strand: where it grows, the way up from there, the way it goes, and how. */
interface Hair {
  at: Vector3;
  n: Vector3;
  way: Vector3;
  /** The vertex of the body it moves with. */
  with: number;
  long: number;
  thick: number;
  /** How far the middle and the tip are off the skin, as parts of its length. */
  rise: [middle: number, tip: number];
  kind?: number;
}

/** Strands for the hair on a body, or nothing if it has none. */
export function strands(body: BufferGeometry, face: Hairy): BufferGeometry | null {
  const kind = reader(face.kind),
    colour = reader(face.map),
    { position, normal, uv, _part } = body.attributes,
    index = body.index;
  if (!kind || !colour || !index) return null;
  const { fur } = face,
    roll = dice(7),
    light = (u: number, v: number) => colour(u, v, 0) * 0.3 + colour(u, v, 1) * 0.6 + colour(u, v, 2) * 0.1,
    corners = (i: number) => [index.getX(i), index.getX(i + 1), index.getX(i + 2)],
    hair = new Field(),
    brows = new Field(),
    [p0, p1, p2] = [new Vector3(), new Vector3(), new Vector3()],
    d = new Vector3(),
    m = new Vector3();
  // the places where locks can be compared, sorted into boxes
  const boxes = new Map<number, number[]>(),
    box = (x: number, y: number, z: number, dx = 0, dy = 0, dz = 0) =>
      (Math.floor(x / NEAR) + dx + 512) * 1048576 +
      (Math.floor(y / NEAR) + dy + 512) * 1024 +
      Math.floor(z / NEAR) +
      dz +
      512,
    known = new Set<number>(),
    lids: { v: number; upper: boolean }[] = [],
    /** Skin that may have an eyebrow painted on it, and how light it is. */
    maybe: { i: number; area: number; light: number }[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const v = corners(i),
      part = _part.getX(v[0]),
      y = position.getY(v[0]);
    if (part === LID)
      for (const k of v)
        if (_part.getX(k) === LID && _part.getZ(k) > 0.3 && !known.has(k)) {
          known.add(k);
          lids.push({ v: k, upper: _part.getZ(k) > 0.7 });
        }
    if (part || (!fur && y < face.chin - 0.1)) continue;
    // the brim of a hat, painted over by mistake
    if (!fur && position.getZ(v[0]) < -0.135) continue;
    const u = (uv.getX(v[0]) + uv.getX(v[1]) + uv.getX(v[2])) / 3,
      w = (uv.getY(v[0]) + uv.getY(v[1]) + uv.getY(v[2])) / 3;
    p0.fromBufferAttribute(position, v[0]);
    p1.fromBufferAttribute(position, v[1]);
    p2.fromBufferAttribute(position, v[2]);
    const area = p1.sub(p0).cross(p2.sub(p0)).length() / 2;
    if (face.hat && onHat(y, position.getZ(v[0]), normal.getY(v[0]), face.brow)) continue;
    if (kind(u, w, 1) < 0.5) {
      const x = Math.abs(p0.x);
      if (
        kind(u, w, 0) > 0.5 &&
        Math.abs(y - face.brow) < 0.017 &&
        x > 0.008 &&
        x < 0.066 &&
        normal.getZ(v[0]) > 0.25
      )
        maybe.push({ i, area, light: light(u, w) });
      continue;
    }
    // a beard has shorter hairs, so it needs more of them
    const beard = face.out && y < face.chin + 0.1 && position.getZ(v[0]) > 0 ? BEARD : 1;
    hair.add(i, area * beard * (1 + 3 * (face.out?.[v[0]] ?? 0)));
    for (const k of v) {
      if (known.has(k)) continue;
      known.add(k);
      const b = box(position.getX(k), position.getY(k), position.getZ(k));
      if (!boxes.has(b)) boxes.set(b, []);
      boxes.get(b)!.push(k);
    }
  }
  const usual = maybe.map((q) => q.light).sort((a, b) => a - b)[Math.floor(maybe.length * 0.8)];
  for (const q of maybe) if (q.light < usual * 0.72) brows.add(q.i, q.area);

  const all: Hair[] = [],
    head: Hair[] = [];
  /** A random place on one of the triangles. */
  const spot = (field: Field) => {
    const v = corners(field.pick(roll()));
    let a = roll(),
      b = roll();
    if (a + b > 1) [a, b] = [1 - a, 1 - b];
    const w = [1 - a - b, a, b],
      at = new Vector3(),
      n = new Vector3();
    v.forEach((k, j) => {
      at.addScaledVector(d.fromBufferAttribute(position, k), w[j]);
      n.addScaledVector(d.fromBufferAttribute(normal, k), w[j]);
    });
    return { at, n: n.normalize(), with: w[0] > w[1] && w[0] > w[2] ? v[0] : w[1] > w[2] ? v[1] : v[2] };
  };
  const { sleek = 0 } = face,
    [mx, my, half] = face.mouth,
    b1 = new Vector3(),
    b2 = new Vector3();
  for (let s = Math.min(fur ? FURRY : MOST, Math.round(hair.size * DENSE)); s > 0; s--) {
    const grown = spot(hair),
      { at, n } = grown;
    if (sleek) {
      // it lies along the head, not along every bump of it
      m.copy(n);
      for (const k of boxes.get(box(at.x, at.y, at.z)) ?? []) {
        d.fromBufferAttribute(normal, k);
        if (d.dot(n) > 0) m.addScaledVector(d, sleek);
      }
      n.copy(m).normalize();
    }
    if (fur) {
      // away from the nose on the face, down and back everywhere else
      const way =
        at.y > fur[3]
          ? at
              .clone()
              .sub(d.set(fur[0], fur[1], fur[2]))
              .normalize()
          : new Vector3(0, -1, -0.25);
      way.addScaledVector(n, -way.dot(n)).normalize();
      way.x += (roll() - 0.5) * 0.5;
      way.y += (roll() - 0.5) * 0.5;
      way.z += (roll() - 0.5) * 0.5;
      // short round the eyes and the mouth
      const long = (at.z > 0.2 && at.y > fur[3] ? 0.024 : 0.046) * (0.6 + roll() * 0.8),
        lift = 0.12 + roll() * 0.4;
      head.push({ ...grown, way, long, thick: 0.0009, rise: [lift, lift * 1.1] });
      continue;
    }
    // which way the surface bends least: along the locks
    b1.set(Math.abs(n.y) > 0.8 ? 1 : 0, Math.abs(n.y) > 0.8 ? 0 : 1, 0);
    b1.addScaledVector(n, -b1.dot(n)).normalize();
    b2.crossVectors(n, b1);
    let xx = 0,
      xy = 0,
      yy = 0,
      sum = 0;
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++)
          for (const k of boxes.get(box(at.x, at.y, at.z, x, y, z)) ?? []) {
            d.fromBufferAttribute(position, k).sub(at);
            m.fromBufferAttribute(normal, k);
            const l = d.length();
            if (l < 1e-4 || l > NEAR || m.dot(n) < 0.1) continue;
            const g = (m.sub(n).lengthSq() / (l * l)) * NEAR * NEAR,
              i = d.dot(b1) / l,
              j = d.dot(b2) / l;
            xx += g * i * i;
            xy += g * i * j;
            yy += g * j * j;
            sum += g;
          }
    const turn = 0.5 * Math.atan2(2 * xy, xx - yy) + Math.PI / 2,
      sure = clamp((Math.hypot(xx - yy, 2 * xy) / (sum || 1)) * 2.4 - 0.25),
      // long hair hangs there too
      beard = !sleek && at.z > 0.03 && at.y < face.brow - 0.035 && at.y < face.chin + 0.105,
      lip = beard && at.y > my - 0.004 && Math.abs(at.x - mx) < half * 3,
      up = clamp(n.y),
      way = new Vector3();
    // combed forwards on top, down everywhere else, and a moustache away from the middle
    if (lip) way.set(Math.sign(at.x - mx) || 1, -0.55 + Math.abs(at.x - mx) / half / 3, 0);
    else way.set(0.25 * up, -(1 - up), 0.9 * up + (beard ? 0.15 : -0.12 * (1 - up)));
    way.addScaledVector(n, -way.dot(n)).normalize();
    d.copy(b1).multiplyScalar(Math.cos(turn)).addScaledVector(b2, Math.sin(turn));
    if (d.dot(way) < 0) d.negate();
    way.lerp(d, sure * (lip ? 0.4 : 0.85 - 0.6 * sleek));
    const loose = beard ? (lip ? 0.26 : 0.5) : 0.26 - 0.21 * sleek;
    way.addScaledVector(b1, (roll() - 0.5) * loose).addScaledVector(b2, (roll() - 0.5) * loose);
    // some stand off, most lie close
    const lift =
        (lip ? 0.2 : beard ? 0.42 : 0.11) +
        roll() ** 5 * (beard ? 0.45 : 0.45 - 0.37 * sleek) -
        (beard ? 0 : 0.06 * sleek),
      back = lift * 0.55 + (beard ? 0 : 0.12 + 0.05 * sleek);
    head.push({
      ...grown,
      way,
      long: (beard ? 0.0085 : 0.019 + 0.007 * sleek) * (0.55 + roll() * 0.8),
      thick: beard ? 0.00026 : 0.00031,
      rise: [lift * 0.55 - back * 0.3, lift - back],
    });
  }
  // eyebrows: up near the nose, then more and more outwards
  for (let s = Math.min(900, Math.round(brows.size * BROWS)); s > 0; s--) {
    const grown = spot(brows),
      out = clamp((Math.abs(grown.at.x) - 0.012) / 0.03),
      over = grown.at.y > face.brow ? -0.25 : 0.25;
    all.push({
      ...grown,
      way: new Vector3(
        Math.sign(grown.at.x) * (0.45 + out * 0.6),
        (1 - out) * 0.8 + over + (roll() - 0.5) * 0.4,
        0,
      ),
      long: 0.0062 * (0.6 + roll() * 0.7),
      thick: 0.0002,
      rise: [0.12, 0.1 + roll() * 0.1],
    });
  }
  // lashes: forwards and outwards, and curled
  const middle = [-1, 1].map((side) => {
    const xs = lids.map(({ v }) => position.getX(v)).filter((x) => x * side > 0);
    return xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
  });
  for (const { v, upper } of lids)
    for (let s = upper ? 2 : roll() < 0.6 ? 1 : 0; s > 0; s--) {
      const at = new Vector3().fromBufferAttribute(position, v),
        away = (at.x - middle[at.x > 0 ? 1 : 0]) / 0.015;
      at.x += (roll() - 0.5) * 0.0009;
      all.push({
        at,
        n: new Vector3(0, upper ? 1 : -1, 0),
        way: new Vector3(away * 0.55 + (roll() - 0.5) * 0.35, 0, 1),
        with: v,
        long: (upper ? 0.0046 : 0.0022) * (0.75 + roll() * 0.4),
        thick: upper ? 0.00013 : 0.0001,
        rise: upper ? [0.02, 0.45] : [0.1, 0.4],
        kind: LASH,
      });
    }
  if (all.length + head.length < 50) return null;
  const g = build(body, all.concat(head), roll);
  g.userData.first = all.length;
  return g;
}

/** Draw only some of the hair, for when the camera is not that close. `share` is 1 for all of it. It grows in no order,
 *  so it only gets thinner. Brows and lashes always stay. */
export function thin(hairs: BufferGeometry, share: number) {
  const all = hairs.index!.count / EACH,
    first = hairs.userData.first as number;
  hairs.setDrawRange(0, Math.round(first + (all - first) * share) * EACH);
}

/** The same strands on a body that was cut into pieces: `piece` has the piece of every vertex of the body, and each piece
 *  has all `rig` bones for itself. */
export function parted(hairs: BufferGeometry, piece: ArrayLike<number>, rig: number): BufferGeometry {
  const g = new BufferGeometry(),
    { skinIndex, ...rest } = hairs.attributes,
    roots = hairs.userData.roots as number[],
    own = new Uint16Array(skinIndex.count * 4);
  for (const n in rest) g.setAttribute(n, rest[n]);
  for (let v = 0; v < skinIndex.count; v++)
    for (let k = 0; k < 4; k++)
      own[v * 4 + k] = skinIndex.getComponent(v, k) + piece[roots[Math.floor(v / ROW)]] * rig;
  g.setAttribute('skinIndex', new BufferAttribute(own, 4));
  g.setIndex(hairs.index);
  return g;
}

/** Vertices of a strand: two strips that end in a point. */
const ROW = 5,
  /** Numbers in its list of triangles. */
  EACH = 18;
function build(body: BufferGeometry, all: Hair[], roll: () => number): BufferGeometry {
  const names = Object.keys(body.attributes),
    from = names.map((n) => body.attributes[n]),
    to = from.map((a, i) => {
      const own = ['position', 'normal', '_part'].includes(names[i]),
        Kind = (own ? Float32Array : a.array.constructor) as Float32ArrayConstructor;
      return new BufferAttribute(new Kind(all.length * ROW * a.itemSize), a.itemSize, !own && a.normalized);
    }),
    list = new Uint32Array(all.length * EACH),
    p = new Vector3(),
    m = new Vector3(),
    across = new Vector3();
  all.forEach(({ at, n, way, with: nearest, long, thick, rise, kind = STRAND }, s) => {
    way.addScaledVector(n, -way.dot(n)).normalize();
    // turned any way about itself, so that some of it is always seen
    const lean = roll() * Math.PI,
      wide = thick * (0.7 + roll() * 0.6),
      shade = roll() * 0.49;
    across
      .crossVectors(way, n)
      .multiplyScalar(Math.cos(lean))
      .addScaledVector(n, Math.sin(lean) * 0.7)
      .normalize();
    for (let r = 0; r < ROW; r++) {
      const k = r < 2 ? 0 : r < 4 ? 0.55 : 1,
        side = r === 4 ? 0 : r % 2 ? 1 : -1,
        v = s * ROW + r;
      p.copy(at)
        .addScaledVector(way, long * k)
        .addScaledVector(n, long * (k ? rise[k < 1 ? 0 : 1] : 0) - 0.0003 + 0.0012 * k)
        .addScaledVector(across, wide * side * (k > 0 ? 0.8 : 1));
      m.copy(n)
        .addScaledVector(across, side * 0.45)
        .normalize();
      names.forEach((name, i) => {
        if (name === 'position') to[i].setXYZ(v, p.x, p.y, p.z);
        else if (name === 'normal') to[i].setXYZ(v, m.x, m.y, m.z);
        // it moves with the lips like the skin does
        else if (name === '_part') to[i].setXYZ(v, kind + shade, from[i].getY(nearest), k);
        else
          for (let q = 0; q < from[i].itemSize; q++)
            to[i].setComponent(v, q, from[i].getComponent(nearest, q));
      });
    }
    // both sides of it, since each is only seen from the front
    [0, 1, 2, 2, 1, 3, 2, 3, 4].forEach((q, k) => {
      list[s * EACH + k] = s * ROW + q;
      list[s * EACH + EACH - 1 - k] = s * ROW + q;
    });
  });
  const g = new BufferGeometry();
  names.forEach((name, i) => g.setAttribute(name, to[i]));
  g.setIndex(new BufferAttribute(list, 1));
  g.userData.roots = all.map((h) => h.with);
  return g;
}
