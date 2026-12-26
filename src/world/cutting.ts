// Cuts the mesh of a 3D fighter into closed pieces. It works on the model as it stands at rest, so the pieces keep
// their skin, clothes and wounds and can take any pose afterwards. Nothing here knows about drawing.
//
// The body's own vertices are left where they are: only the triangles that a cut goes through are made anew. Every
// cut gets a surface on both sides that runs right up to the skin, however ragged the edge is.
import type { BodyBone } from './anatomy.ts';

type V3 = readonly [number, number, number];

/** A blade, being pulled apart, or being smashed. */
export type How = 'clean' | 'torn' | 'crushed';
export interface Cut {
  /** The piece that it goes through, and what the part behind and the part in front of the cut are called. */
  of: string;
  into: [string, string];
  at: V3;
  /** Points into the part in front. */
  n: V3;
  how: How;
  /** Only goes through what these bones move. */
  only?: readonly number[];
  /** Misses what these bones move, which stays with the part in front. */
  spare?: readonly number[];
}

export interface Flesh {
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  skinIndex: ArrayLike<number>;
  skinWeight: Float32Array;
  part: Float32Array;
  shade: Float32Array;
  /** Triangles: all of them, and the lighter list for further away. */
  near: ArrayLike<number>;
  far: ArrayLike<number>;
  /** How many numbers at the start of those two make up the closed body. The rest are linings of clothes, what those
   *  hide, and strings, which have no inside. All of them, if this is left out. */
  solid?: readonly [near: number, far: number];
  /** The loose ends of hair and clothes that swing a vertex, and how much each does, from 0 to 1. */
  looseAt?: ArrayLike<number>;
  looseBy?: Float32Array;
  /** How many bones the rig has. */
  rig: number;
  /** Which limb each of them belongs to. */
  limbs: ArrayLike<number>;
}
/** What a cut can come upon. */
export interface Inside {
  bones: readonly BodyBone[];
  /** The number of a joint in the rig. */
  joint(name: string): number;
}
export interface Mesh {
  position: Float32Array;
  normal: Float32Array;
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
}
export interface Skin extends Mesh {
  uv: Float32Array;
  part: Float32Array;
  shade: Float32Array;
  looseAt: Float32Array;
  looseBy: Float32Array;
}
export interface Raw extends Mesh {
  /** How far under the skin it is, what it is (0 flesh, 1 bone, 2 marrow), and how it was cut (0 clean to 2 crushed). */
  tissue: Float32Array;
  index: Uint32Array;
}
export interface Carved {
  parts: string[];
  /** Which piece each of the body's own vertices belongs to. */
  label: Uint8Array;
  /** The rig's bones, once for each piece, for the body's own vertices. */
  skinIndex: Uint16Array;
  /** Triangles of the body that no cut went through. */
  near: Uint32Array;
  far: Uint32Array;
  /** Those that one did, with vertices of their own. */
  edge: Skin & { near: Uint32Array; far: Uint32Array };
  /** What was inside. */
  raw: Raw;
  /** What each piece has of each limb. */
  chunks: Chunk[];
  /** Every cut face: the piece it is on, its middle, the way it looks, about how wide it is, and where shreds hang out
   *  of it. Clean cuts have none. */
  mouths: { part: number; at: V3; n: V3; r: number; roots: V3[] }[];
}
/** The part of one limb that ended up in one piece, for whatever makes it fall. */
export interface Chunk {
  part: number;
  limb: number;
  /** How much of the whole limb it is, from 0 to 1. */
  share: number;
  /** Its middle, and the places furthest out in every direction. */
  mid: [number, number, number];
  tips: [number, number, number][];
}

/** Which parts of a model have an inside: skin, the lining of the mouth, lids and fingers, but not eyes or teeth. */
const solid = (part: number) => part < 0.5 || (part > 2.5 && part < 3.5) || part > 4.5;

const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Smooth noise from -1 to 1. */
export function noise(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    f = (t: number) => t * t * (3 - 2 * t),
    [u, v, w] = [f(x - i), f(y - j), f(z - k)],
    mix = (a: number, b: number, t: number) => a + (b - a) * t,
    row = (dy: number, dz: number) => mix(hash(i, j + dy, k + dz), hash(i + 1, j + dy, k + dz), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w) * 2 - 1;
}
/** How far a cut strays from its plane at a place on it. */
const STRAY: Record<How, (u: number, v: number, seed: number) => number> = {
  clean: (u, v, s) => 0.0016 * noise(u * 30, v * 30, s),
  // long shreds
  torn: (u, v, s) => 0.026 * noise(u * 17, v * 17, s) + 0.012 * noise(u * 52, v * 52, s + 9),
  crushed: (u, v, s) =>
    0.022 * noise(u * 24, v * 24, s) + 0.022 * Math.abs(noise(u * 60, v * 60, s + 9)) - 0.011,
};
/** How far the flesh in the middle of a cut stands out from it, on either side. */
const SWELL: Record<How, (u: number, v: number, seed: number) => number> = {
  clean: (u, v, s) => -0.002 + 0.0012 * noise(u * 70, v * 70, s),
  torn: (u, v, s) => 0.002 + 0.019 * noise(u * 26, v * 26, s) + 0.004 * noise(u * 55, v * 55, s),
  crushed: (u, v, s) => -0.014 + 0.03 * noise(u * 22, v * 22, s) + 0.008 * noise(u * 55, v * 55, s),
};
/** How far apart the vertices in the middle of a cut are. */
const GRID = 0.01;
const LEVEL: Record<How, number> = { clean: 0, torn: 1, crushed: 2 };

const cross = (a: V3, b: V3): [number, number, number] => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: V3): [number, number, number] => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Stands in for a list that a body doesn't have: every number is 0. */
const NONE: ArrayLike<number> = new Proxy([], { get: () => 0 });

/** Vertices that cuts have made, after the body's own. */
class Store {
  /** The number of the first one. */
  private from: number;
  private body: Flesh;
  position: number[] = [];
  normal: number[] = [];
  uv: number[] = [];
  bone: number[] = [];
  weight: number[] = [];
  /** The loose ends that swing them, in the same way as bones. */
  end: number[] = [];
  sway: number[] = [];
  part: number[] = [];
  shade: number[] = [];
  tissue: number[] = [];
  label: number[] = [];
  /** Vertices in the same place share a number, although their texture differs. */
  same: number[] = [];
  private welded: ArrayLike<number>;
  constructor(body: Flesh, welded: ArrayLike<number>) {
    this.body = body;
    this.welded = welded;
    this.from = body.position.length / 3;
  }
  get size() {
    return this.from + this.label.length;
  }
  at(v: number, k: number) {
    return v < this.from ? this.body.position[v * 3 + k] : this.position[(v - this.from) * 3 + k];
  }
  partOf(v: number) {
    return v < this.from ? this.body.part[v * 3] : this.part[(v - this.from) * 3];
  }
  /** The bones that move a vertex, and how much each. */
  hold(v: number): [number, number][] {
    const [b, w, i] =
      v < this.from
        ? [this.body.skinIndex, this.body.skinWeight, v]
        : [this.bone, this.weight, v - this.from];
    return [0, 1, 2, 3].map((k) => [b[i * 4 + k], w[i * 4 + k]] as [number, number]);
  }
  /** The loose ends that swing a vertex, and how much each. */
  private swing(v: number): [number, number][] {
    const { looseAt, looseBy } = this.body;
    if (!looseAt || !looseBy) return [];
    const [b, w, i] = v < this.from ? [looseAt, looseBy, v] : [this.end, this.sway, v - this.from];
    return [0, 1, 2, 3].map((k) => [b[i * 4 + k], w[i * 4 + k]] as [number, number]);
  }
  /** Mix the holds of several vertices, and keep the strongest four. They add up to 1, or to what they did if `loose`. */
  static blend(all: [number, number][], loose = false): [number, number][] {
    const sum = new Map<number, number>();
    for (const [b, w] of all) if (w > 0) sum.set(b, (sum.get(b) ?? 0) + w);
    const best = [...sum].sort((p, q) => q[1] - p[1]).slice(0, 4),
      total = loose ? 1 : best.reduce((s, q) => s + q[1], 0) || 1;
    while (best.length < 4) best.push([0, 0]);
    return best.map(([b, w]) => [b, w / total]);
  }
  private get(own: ArrayLike<number>, made: number[], v: number, size: number, k: number) {
    return v < this.from ? own[v * size + k] : made[(v - this.from) * size + k];
  }
  /** A vertex that is t of the way from a to b. */
  between(a: number, b: number, t: number, label: number, same: number) {
    const { body } = this,
      mix = (own: ArrayLike<number>, made: number[], size: number) => {
        for (let k = 0; k < size; k++) {
          const p = this.get(own, made, a, size, k);
          made.push(p + (this.get(own, made, b, size, k) - p) * t);
        }
      };
    const kind = Math.max(this.partOf(a), this.partOf(b));
    mix(body.position, this.position, 3);
    mix(body.normal, this.normal, 3);
    mix(body.uv, this.uv, 2);
    mix(body.part, this.part, 3);
    mix(body.shade, this.shade, 1);
    // the first number of a part is its name
    this.part[this.part.length - 3] = kind;
    for (let k = 0; k < 3; k++) {
      const p = a < this.from ? 0 : this.tissue[(a - this.from) * 3 + k],
        q = b < this.from ? 0 : this.tissue[(b - this.from) * 3 + k];
      this.tissue.push(k === 1 ? Math.max(p, q) : p + (q - p) * t);
    }
    const both = (of: (v: number) => [number, number][]) => [
      ...of(a).map(([i, w]) => [i, w * (1 - t)] as [number, number]),
      ...of(b).map(([i, w]) => [i, w * t] as [number, number]),
    ];
    this.grip(
      Store.blend(both((v) => this.hold(v))),
      Store.blend(
        both((v) => this.swing(v)),
        true,
      ),
    );
    this.label.push(label);
    this.same.push(same);
    return this.size - 1;
  }
  private grip(hold: [number, number][], swing: [number, number][]) {
    for (let k = 0; k < 4; k++) {
      this.bone.push(hold[k][0]);
      this.weight.push(hold[k][1]);
      this.end.push(swing[k]?.[0] ?? 0);
      this.sway.push(swing[k]?.[1] ?? 0);
    }
  }
  sameOf(v: number) {
    return v < this.from ? this.welded[v] : this.same[v - this.from];
  }
  /** Work out which way made vertices face, from triangle `from` of a list on. */
  light(tris: number[], from: number) {
    const p = (v: number): V3 => [this.at(v, 0), this.at(v, 1), this.at(v, 2)],
      less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
      seen = new Set<number>();
    for (let i = from; i < tris.length; i += 3) {
      const t = tris.slice(i, i + 3),
        [a, b, c] = t.map(p),
        f = cross(less(b, a), less(c, a));
      for (const v of t) {
        seen.add(v);
        for (let k = 0; k < 3; k++) this.normal[(v - this.from) * 3 + k] += f[k];
      }
    }
    for (const v of seen) {
      const o = (v - this.from) * 3,
        u = unit([this.normal[o], this.normal[o + 1], this.normal[o + 2]]);
      for (let k = 0; k < 3; k++) this.normal[o + k] = u[k];
    }
  }
  /** Add a vertex to a list. */
  copy(v: number, to: ReturnType<typeof gather>, label: ArrayLike<number>) {
    const { body } = this,
      some = (own: ArrayLike<number>, made: number[], out: number[], size: number) => {
        for (let k = 0; k < size; k++) out.push(this.get(own, made, v, size, k));
      };
    some(body.position, this.position, to.position, 3);
    some(body.normal, this.normal, to.normal, 3);
    some(body.uv, this.uv, to.uv, 2);
    some(body.part, this.part, to.part, 3);
    some(body.shade, this.shade, to.shade, 1);
    some(body.skinIndex, this.bone, to.bone, 4);
    some(body.skinWeight, this.weight, to.weight, 4);
    some(body.looseAt ?? NONE, this.end, to.end, 4);
    some(body.looseBy ?? NONE, this.sway, to.sway, 4);
    for (let k = 0; k < 3; k++) to.tissue.push(v < this.from ? 0 : this.tissue[(v - this.from) * 3 + k]);
    to.label.push(v < this.from ? label[v] : this.label[v - this.from]);
  }
  /** A vertex on or in a cut. */
  put(p: V3, hold: [number, number][], tissue: V3, label: number, same: number) {
    this.position.push(...p);
    this.normal.push(0, 0, 0);
    this.uv.push(0, 0);
    this.part.push(0, 0, 0);
    this.shade.push(1);
    this.tissue.push(...tissue);
    this.grip(hold, []);
    this.label.push(label);
    this.same.push(same);
    return this.size - 1;
  }
}

/** Give vertices in the same place the same number. */
export function weld(position: ArrayLike<number>): Uint32Array {
  const n = position.length / 3,
    same = new Uint32Array(n),
    // room to spare, so that few places share a slot
    size = 2 ** Math.ceil(Math.log2(n * 2)),
    slots = new Int32Array(size).fill(-1),
    q = (v: number, k: number) => Math.round(position[v * 3 + k] * 1e5);
  for (let v = 0; v < n; v++) {
    const [x, y, z] = [q(v, 0), q(v, 1), q(v, 2)];
    let s = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (size - 1);
    for (;;) {
      const u = slots[s];
      if (u < 0) {
        slots[s] = v;
        same[v] = v;
        break;
      }
      if (q(u, 0) === x && q(u, 1) === y && q(u, 2) === z) {
        same[v] = u;
        break;
      }
      s = (s + 1) & (size - 1);
    }
  }
  return same;
}

export function carve(body: Flesh, cuts: readonly Cut[], inside: Inside, same = weld(body.position)): Carved {
  const near = slice(body, cuts, body.near, body.solid?.[0], same, inside),
    far = slice(body, cuts, body.far, body.solid?.[1], same),
    N = body.position.length / 3,
    { rig } = body;
  scatter(near, N);
  follow(far, N, near.label);
  // one list of new vertices for the skin of both, and one for the insides
  const edge = gather([
      [near.store, near.skin.concat(near.thin), near.label],
      [far.store, far.skin.concat(far.thin), far.label],
    ]),
    raw = gather([[near.store, near.raw, near.label]]);
  const skinIndex = new Uint16Array(N * 4);
  for (let v = 0; v < N; v++)
    for (let k = 0; k < 4; k++) skinIndex[v * 4 + k] = body.skinIndex[v * 4 + k] + near.label[v] * rig;
  const all = (m: ReturnType<typeof gather>): Skin => ({
    position: new Float32Array(m.position),
    normal: new Float32Array(m.normal),
    uv: new Float32Array(m.uv),
    part: new Float32Array(m.part),
    shade: new Float32Array(m.shade),
    skinIndex: new Uint16Array(m.bone.map((b, i) => b + m.label[i >> 2] * rig)),
    skinWeight: new Float32Array(m.weight),
    looseAt: new Float32Array(m.end),
    looseBy: new Float32Array(m.sway),
  });
  const { position, normal, skinIndex: hold, skinWeight } = all(raw);
  return {
    parts: near.parts,
    label: near.label,
    skinIndex,
    near: near.whole,
    far: far.whole,
    edge: { ...all(edge), near: new Uint32Array(edge.index[0]), far: new Uint32Array(edge.index[1]) },
    raw: {
      position,
      normal,
      skinIndex: hold,
      skinWeight,
      tissue: new Float32Array(raw.tissue),
      index: new Uint32Array(raw.index[0]),
    },
    chunks: chunks(body, near.label, near.parts.length),
    mouths: near.mouths.map(({ v, ...m }) => ({ part: near.store.label[v - N], ...m })),
  };
}

/** The directions in which to look for the places furthest out. */
const WAYS: V3[] = [-1, 0, 1].flatMap((x) =>
  [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => unit([x, y, z]))),
);
WAYS.splice(13, 1);
function chunks(
  { position, skinIndex, skinWeight, limbs }: Flesh,
  label: Uint8Array,
  parts: number,
): Chunk[] {
  const STEP = 3,
    kinds = Array.from(limbs).reduce((a, b) => Math.max(a, b), 0) + 1,
    all: (Chunk & { n: number; far: number[] })[] = [],
    whole = new Array<number>(kinds).fill(0);
  for (let l = 0; l < parts * kinds; l++)
    all.push({
      part: Math.floor(l / kinds),
      limb: l % kinds,
      share: 0,
      mid: [0, 0, 0],
      tips: WAYS.map(() => [0, 0, 0]),
      n: 0,
      far: WAYS.map(() => -Infinity),
    });
  for (let v = 0; v < label.length; v += STEP) {
    let most = 0;
    for (let k = 1; k < 4; k++) if (skinWeight[v * 4 + k] > skinWeight[v * 4 + most]) most = k;
    const limb = limbs[skinIndex[v * 4 + most]],
      c = all[label[v] * kinds + limb],
      [x, y, z] = [position[v * 3], position[v * 3 + 1], position[v * 3 + 2]];
    whole[limb]++;
    c.n++;
    c.mid[0] += x;
    c.mid[1] += y;
    c.mid[2] += z;
    for (let k = 0; k < WAYS.length; k++) {
      const d = x * WAYS[k][0] + y * WAYS[k][1] + z * WAYS[k][2];
      if (d > c.far[k]) {
        c.far[k] = d;
        c.tips[k] = [x, y, z];
      }
    }
  }
  return all
    .filter((c) => c.n > 12)
    .map(({ part, limb, mid, tips, n }) => ({
      part,
      limb,
      share: n / whole[limb],
      mid: mid.map((x) => x / n) as Chunk['mid'],
      // often the same place is furthest out in several directions
      tips: tips.filter(
        (t, i) => tips.findIndex((u) => Math.hypot(u[0] - t[0], u[1] - t[1], u[2] - t[2]) < 0.012) === i,
      ),
    }));
}

/** Collect the vertices that some triangles use, and number them anew. */
function gather(from: [Store, number[], ArrayLike<number>][]) {
  const out = {
    position: [] as number[],
    normal: [] as number[],
    uv: [] as number[],
    part: [] as number[],
    shade: [] as number[],
    tissue: [] as number[],
    bone: [] as number[],
    weight: [] as number[],
    end: [] as number[],
    sway: [] as number[],
    label: [] as number[],
    index: [] as number[][],
  };
  for (const [s, tris, label] of from) {
    const seen = new Map<number, number>();
    out.index.push(
      tris.map((v) => {
        let i = seen.get(v);
        if (i === undefined) {
          seen.set(v, (i = out.label.length));
          s.copy(v, out, label);
        }
        return i;
      }),
    );
  }
  return out;
}

type Edge = [behind: number, ahead: number];
/** A cut face, and a vertex on it to tell which piece it is on in the end. */
type Mouth = { v: number; at: V3; n: V3; r: number; roots: V3[] };
/** Cut one list of triangles. With `inside`, the cuts get surfaces too. */
function slice(
  body: Flesh,
  cuts: readonly Cut[],
  list: ArrayLike<number>,
  /** Where the closed body ends in it. */
  solidTo = list.length,
  same: Uint32Array,
  inside?: Inside,
) {
  const N = body.position.length / 3,
    store = new Store(body, same),
    parts = ['body'],
    label = new Uint8Array(N),
    whole = Uint32Array.from(list),
    side = new Float32Array(N),
    spots = new Map<string, number>();
  let skin: number[] = [],
    /** What was cut of everything that has no inside. */
    thin: number[] = [],
    raw: number[] = [];
  const mouths: Mouth[] = [];
  const labelOf = (v: number) => (v < N ? label[v] : store.label[v - N]);

  cuts.forEach((c, seed) => {
    const P = parts.indexOf(c.of);
    if (P < 0) throw new Error(`Nothing is called ${c.of}`);
    parts[P] = c.into[0];
    const Q = parts.push(c.into[1]) - 1,
      n = unit(c.n),
      U = unit(cross(Math.abs(n[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], n)),
      V = cross(n, U),
      along = (v: number, w: V3) =>
        (store.at(v, 0) - c.at[0]) * w[0] +
        (store.at(v, 1) - c.at[1]) * w[1] +
        (store.at(v, 2) - c.at[2]) * w[2],
      some = new Set(c.only ?? c.spare),
      /** Above 0 is in front of the cut. */
      ahead = (v: number) => {
        const d =
          along(v, n) + (Math.abs(along(v, n)) < 0.08 ? STRAY[c.how](along(v, U), along(v, V), seed) : 0);
        if (!some.size) return d || 1e-9;
        const held = store.hold(v).reduce((s, [b, w]) => s + (some.has(b) ? w : 0), 0);
        if (c.spare) return held > 0.5 ? Math.max(d, 0.004) : d || 1e-9;
        return held > 0.5 ? d || 1e-9 : Math.min(d, -0.004);
      };
    for (let v = 0; v < N; v++)
      if (label[v] === P) {
        side[v] = ahead(v);
        if (side[v] > 0) label[v] = Q;
      }
    const made = store.label.map((l, i) => (l === P ? ahead(N + i) : 0)),
      where = (v: number) => (v < N ? side[v] : made[v - N]);
    made.forEach((d, i) => d > 0 && (store.label[i] = Q));

    const seams = new Map<number, Map<number, Edge>>(),
      /** The two vertices, one for each side, where an edge is cut. */
      seam = (a: number, b: number): Edge => {
        const [p, q] = a < b ? [a, b] : [b, a];
        let row = seams.get(p);
        if (!row) seams.set(p, (row = new Map()));
        let e = row.get(q);
        if (!e) {
          const dp = where(p),
            t = dp / (dp - where(q)),
            [sp, sq] = [store.sameOf(p), store.sameOf(q)],
            key = sp < sq ? `${sp},${sq}` : `${sq},${sp}`;
          let spot = spots.get(key);
          if (spot === undefined) spots.set(key, (spot = N + spots.size));
          row.set(q, (e = [store.between(p, q, t, P, spot), store.between(p, q, t, Q, spot)]));
        }
        return e;
      },
      /** The outline of the cut: from one spot to the next, with a vertex at each. */
      line: [number, number][] = [];
    /** Put a triangle where it belongs, or its parts. Returns whether it is still whole. */
    const part = (a: number, b: number, d: number, out: number[] | null, kind: 'skin' | 'thin' | 'raw') => {
      const over = [a, b, d].map((v) => where(v) > 0),
        count = +over[0] + +over[1] + +over[2];
      if (count === 0 || count === 3) {
        out?.push(a, b, d);
        return true;
      }
      // turn it so that the first corner is alone on its side
      const lone = count === 1 ? over.indexOf(true) : over.indexOf(false),
        t = [a, b, d],
        [x, y, z] = [t[lone], t[(lone + 1) % 3], t[(lone + 2) % 3]],
        s = count === 1 ? 1 : 0,
        e = seam(x, y),
        f = seam(x, z),
        to = out ?? (kind === 'thin' ? thin : skin);
      to.push(x, e[s], f[s], y, z, f[1 - s], y, f[1 - s], e[1 - s]);
      if (
        inside &&
        kind !== 'thin' &&
        (kind === 'raw' || solid(Math.max(store.partOf(a), store.partOf(b), store.partOf(d))))
      )
        line.push(s ? [e[0], f[0]] : [f[0], e[0]]);
      return false;
    };
    for (let i = 0; i < whole.length; i += 3) {
      const l = label[whole[i]];
      if (whole[i] === whole[i + 1] || (l !== P && l !== Q)) continue;
      if (!part(whole[i], whole[i + 1], whole[i + 2], null, i < solidTo ? 'skin' : 'thin'))
        whole[i] = whole[i + 1] = whole[i + 2] = 0;
    }
    const redo = (tris: number[], kind: 'skin' | 'thin' | 'raw') => {
      const out: number[] = [],
        fresh = tris;
      for (let i = 0; i < fresh.length; i += 3) {
        const [a, b, d] = [fresh[i], fresh[i + 1], fresh[i + 2]],
          l = labelOf(a);
        // those that this very cut has made are done already
        if ((l !== P && l !== Q) || [a, b, d].some((v) => v >= N + made.length)) out.push(a, b, d);
        else part(a, b, d, out, kind);
      }
      return out;
    };
    skin = redo(skin, 'skin');
    thin = redo(thin, 'thin');
    raw = redo(raw, 'raw');
    if (inside && line.length > 2)
      // one at a time: a cut through a lot of fur has more of them than a call can take
      for (const v of face(
        store,
        line,
        c,
        seed,
        [n, U, V],
        [P, Q],
        inside,
        (v) => [along(v, U), along(v, V)],
        mouths,
      ))
        raw.push(v);
  });
  const left = whole.filter((_, i) => whole[i - (i % 3)] !== whole[i - (i % 3) + 1]);
  return { parts, label, whole: left, store, skin, thin, raw, mouths };
}

/** The points of each group of triangles that hang together, without groups that are only a scrap. */
function islands(tris: ArrayLike<number>, count: number): number[][] {
  const up = Int32Array.from({ length: count }, (_, i) => i),
    top = (v: number) => {
      while (up[v] !== v) v = up[v] = up[up[v]];
      return v;
    },
    all = new Map<number, Set<number>>();
  for (let i = 0; i < tris.length; i += 3) for (const j of [1, 2]) up[top(tris[i + j])] = top(tris[i]);
  for (let i = 0; i < tris.length; i++) {
    const t = top(tris[i]);
    if (!all.has(t)) all.set(t, new Set());
    all.get(t)!.add(tris[i]);
  }
  const lists = [...all.values()].map((l) => [...l]).sort((p, q) => q.length - p.length);
  return lists.filter((l, i) => !i || l.length > 12);
}
/** A cut can leave something in several bits, such as both feet. Make each a piece of its own. */
function scatter(m: ReturnType<typeof slice>, count: number) {
  const { store, label, whole, skin, thin, raw, parts } = m,
    size = store.size,
    up = Int32Array.from({ length: size }, (_, i) => i),
    top = (v: number) => {
      while (up[v] !== v) v = up[v] = up[up[v]];
      return v;
    },
    first = new Map<number, number>();
  const join = (a: number, b: number) => {
    const [p, q] = [top(a), top(b)];
    if (p !== q) up[Math.max(p, q)] = Math.min(p, q);
  };
  const labelOf = (v: number) => (v < count ? label[v] : store.label[v - count]);
  for (const list of [whole, skin, thin, raw])
    for (let i = 0; i < list.length; i += 3) {
      join(list[i], list[i + 1]);
      join(list[i], list[i + 2]);
    }
  // the same place on the same piece is joined, whatever the texture does there
  const wide = parts.length;
  for (let v = 0; v < size; v++) {
    const s = store.sameOf(v);
    if (s < 0) continue;
    const key = s * wide + labelOf(v),
      f = first.get(key);
    if (f === undefined) first.set(key, v);
    else join(f, v);
  }
  // what the cuts went through is a piece. Eyes and teeth go with the one around them
  const bits = new Map<
    number,
    { n: number; at: [number, number, number]; cut: boolean; was: number; to: number }
  >();
  for (let v = 0; v < size; v++) {
    const t = top(v);
    let b = bits.get(t);
    if (!b) bits.set(t, (b = { n: 0, at: [0, 0, 0], cut: false, was: labelOf(v), to: -1 }));
    b.n++;
    for (let k = 0; k < 3; k++) b.at[k] += store.at(v, k);
  }
  // broken bones stand in the flesh on their own, but have no skin
  for (const v of skin) if (solid(store.partOf(v))) bits.get(top(v))!.cut = true;
  const all = [...bits.values()];
  for (const b of all) b.at = b.at.map((x) => x / b.n) as typeof b.at;
  for (let l = 0; l < wide; l++) {
    const mine = all.filter((b) => b.was === l).sort((p, q) => +q.cut - +p.cut || q.n - p.n),
      main = mine.filter((b, i) => i === 0 || (b.cut && b.n > 90));
    main.forEach((b, i) => (b.to = i ? parts.push(`${parts[l]} ${i + 1}`) - 1 : l));
    for (const b of mine)
      if (b.to < 0) {
        const far = (q: typeof b) => Math.hypot(...q.at.map((x, k) => x - b.at[k]));
        b.to = main.reduce((p, q) => (far(q) < far(p) ? q : p)).to;
      }
  }
  for (let v = 0; v < size; v++) {
    const { to } = bits.get(top(v))!;
    if (v < count) label[v] = to;
    else store.label[v - count] = to;
  }
}
/** Give the vertices that a lighter list has made the pieces that the full one found. */
function follow(m: ReturnType<typeof slice>, count: number, label: Uint8Array<ArrayBuffer>) {
  const { store, thin } = m,
    skin = m.skin.concat(thin),
    key = (v: number) => store.sameOf(v) * 256 + store.label[v - count],
    to = new Map<number, number>();
  // most triangles at a cut still have a corner of the body itself, and the rest learn it from their neighbours
  for (let news = true; news;) {
    news = false;
    for (let i = 0; i < skin.length; i += 3) {
      let known: number | undefined;
      for (let k = i; k < i + 3; k++) known ??= skin[k] < count ? label[skin[k]] : to.get(key(skin[k]));
      if (known === undefined) continue;
      for (let k = i; k < i + 3; k++)
        if (skin[k] >= count && !to.has(key(skin[k]))) {
          to.set(key(skin[k]), known);
          news = true;
        }
    }
  }
  store.label = store.label.map((l, i) => to.get(store.same[i] * 256 + l) ?? l);
  m.label = label;
  // where it is too coarse to tell two pieces apart, a pinhole is better than skin that stretches from one to the other
  const on = (v: number) => (v < count ? label[v] : store.label[v - count]),
    own = (list: ArrayLike<number>) => (_: number, i: number) => {
      const j = i - (i % 3);
      return on(list[j]) === on(list[j + 1]) && on(list[j]) === on(list[j + 2]);
    };
  m.whole = m.whole.filter(own(m.whole));
  m.skin = m.skin.filter(own(m.skin));
  m.thin = thin.filter(own(thin));
}

/** The surfaces on both sides of a cut, as triangles. `line` is its outline, in no order, and `flat` says where in the
 *  plane of the cut a vertex is. */
function face(
  store: Store,
  line: [number, number][],
  { at, how }: Cut,
  seed: number,
  [n, U, V]: [V3, V3, V3],
  [behind, ahead]: [number, number],
  { bones, joint }: Inside,
  flat: (v: number) => [number, number],
  mouths: Mouth[],
): number[] {
  // spots on the outline, once each
  const rim: number[] = [],
    xs: number[] = [],
    ys: number[] = [],
    ids = new Map<number, number>(),
    spot = (v: number) => {
      const s = store.sameOf(v);
      let i = ids.get(s);
      if (i === undefined) {
        ids.set(s, (i = rim.length));
        rim.push(v);
        const [x, y] = flat(v);
        xs.push(x);
        ys.push(y);
      }
      return i;
    },
    walls = line.map(([a, b]) => [spot(a), spot(b)] as const).filter(([a, b]) => a !== b),
    edge = rim.length;
  /** How often the outline goes round a place. 0 is outside. */
  const rounds = (x: number, y: number) => {
    let w = 0;
    for (const [a, b] of walls) {
      const up = ys[a] <= y;
      if (up === ys[b] <= y) continue;
      if (xs[a] + ((y - ys[a]) / (ys[b] - ys[a])) * (xs[b] - xs[a]) > x) w += up ? 1 : -1;
    }
    return w;
  };
  const under = (x: number, y: number) => {
    let d = 1;
    for (const [a, b] of walls) {
      const dx = xs[b] - xs[a],
        dy = ys[b] - ys[a],
        px = x - xs[a],
        py = y - ys[a],
        t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1))),
        ex = px - dx * t,
        ey = py - dy * t;
      d = Math.min(d, ex * ex + ey * ey);
    }
    return Math.sqrt(d);
  };
  const deep = new Array<number>(edge).fill(0),
    x0 = xs.reduce((a, b) => Math.min(a, b), 9),
    x1 = xs.reduce((a, b) => Math.max(a, b), -9),
    y0 = ys.reduce((a, b) => Math.min(a, b), 9),
    y1 = ys.reduce((a, b) => Math.max(a, b), -9);
  for (let j = 0, y = y0 + GRID / 2; y < y1; j++, y += GRID * 0.866)
    for (let x = x0 + (j % 2 ? GRID / 2 : 0); x < x1; x += GRID) {
      const px = x + (hash(x, y, 1) - 0.5) * GRID * 0.3,
        py = y + (hash(x, y, 2) - 0.5) * GRID * 0.3;
      if (!rounds(px, py)) continue;
      const d = under(px, py);
      if (d < GRID * 0.45) continue;
      xs.push(px);
      ys.push(py);
      deep.push(d);
    }
  const tris: number[] = [],
    joined = mesh(xs, ys);
  for (let i = 0; i < joined.length; i += 3) {
    const [a, b, c] = joined.slice(i, i + 3),
      // well under the skin there is no need to look
      core = Math.min(deep[a], deep[b], deep[c]) > GRID;
    if (core || rounds((xs[a] + xs[b] + xs[c]) / 3, (ys[a] + ys[b] + ys[c]) / 3)) tris.push(a, b, c);
  }

  // the middle moves with the skin around it
  const holds = rim.map((v) => store.hold(v)),
    every = Math.max(1, Math.floor(edge / 40)),
    held = xs.map((x, i): [number, number][] => {
      if (i < edge) return holds[i];
      const sum = new Map<number, number>();
      for (let k = 0; k < edge; k += every) {
        const near = 1 / ((xs[k] - x) ** 2 + (ys[k] - ys[i]) ** 2 + 1e-5) ** 2;
        for (const [b, w] of holds[k]) sum.set(b, (sum.get(b) ?? 0) + w * near);
      }
      return Store.blend([...sum]);
    });
  const out: number[] = [],
    faces = islands(tris, xs.length);
  for (const s of [1, -1]) {
    const label = s > 0 ? behind : ahead,
      mine = xs.map((x, i) => {
        const y = ys[i],
          tissue: V3 = [deep[i], 0, LEVEL[how]];
        if (i < edge)
          return store.put(
            [0, 1, 2].map((k) => store.at(rim[i], k)) as never,
            held[i],
            tissue,
            label,
            store.sameOf(rim[i]),
          );
        const h = s * SWELL[how](x, y, seed * 2 + s) * smooth(0, 0.02, deep[i]) - STRAY[how](x, y, seed);
        return store.put(
          [0, 1, 2].map((k) => at[k] + x * U[k] + y * V[k] + h * n[k]) as never,
          held[i],
          tissue,
          label,
          -1 - store.size,
        );
      });
    // one cut can go through both legs, and leaves a wound on each
    for (const face of faces) {
      const mid = face.reduce((a, b) => (deep[b] > deep[a] ? b : a)),
        inner = face.filter((i) => i >= edge).length,
        // not far under the skin, all round it
        rag = how === 'clean' ? [] : face.filter((i) => deep[i] > 0.004 && deep[i] < 0.024),
        many = Math.min(rag.length, inner > 60 ? 5 : inner > 12 ? 4 : 2),
        roots = Array.from({ length: many }, (_, i) => {
          const a = ((i + hash(i, seed, 8 + s)) / many) * Math.PI * 2,
            out = (k: number) => (xs[k] - xs[mid]) * Math.cos(a) + (ys[k] - ys[mid]) * Math.sin(a);
          return rag.reduce((p, q) => (out(q) > out(p) ? q : p));
        });
      mouths.push({
        v: mine[mid],
        at: [0, 1, 2].map((k) => at[k] + xs[mid] * U[k] + ys[mid] * V[k]) as never,
        n: n.map((c) => c * s) as never,
        r: Math.sqrt((Math.max(1, inner) * GRID * GRID * 0.866) / Math.PI),
        roots: [...new Set(roots)].map(
          (i) => [0, 1, 2].map((k) => at[k] + xs[i] * U[k] + ys[i] * V[k]) as never,
        ),
      });
    }
    const from = out.length;
    for (let i = 0; i < tris.length; i += 3) {
      const [a, b, c] = [mine[tris[i]], mine[tris[i + 1]], mine[tris[i + 2]]];
      if (s > 0) out.push(a, b, c);
      else out.push(a, c, b);
    }
    store.light(out, from);
  }
  if (how === 'clean') return out;

  // bones that broke, and stick out of one side more than the other
  bones.forEach((q, i) => {
    const along = (p: V3, w: V3) => p.reduce((s, c, k) => s + (c - at[k]) * w[k], 0),
      [a, b] = [along(q.a, n), along(q.b, n)];
    if (a > 0 === b > 0) return;
    const t = a / (a - b),
      p: V3 = [0, 1, 2].map((k) => q.a[k] + (q.b[k] - q.a[k]) * t) as never;
    if (!rounds(along(p, U), along(p, V))) return;
    const r = q.ra + (q.rb - q.ra) * t,
      up = b > a ? 1 : -1,
      way = unit([0, 1, 2].map((k) => (q.b[k] - q.a[k]) * up) as never),
      long = hash(i, seed, 3) > 0.5 ? 1 : -1;
    for (const s of [1, -1]) {
      const reach =
        how === 'torn'
          ? s === long
            ? (q.spongy ? 0.075 : 0.035) + 0.03 * hash(i, seed, 4)
            : 0.01
          : 0.014 + 0.026 * hash(i, seed, 5 + s);
      out.push(
        ...broken(
          store,
          p,
          way.map((c) => c * s) as never,
          r,
          reach,
          how,
          !!q.spongy,
          joint(q.on),
          s > 0 ? behind : ahead,
          i * 7 + seed * 3 + s,
        ),
      );
    }
  });
  return out;
}

/** The jagged end of a bone, as triangles. */
function broken(
  store: Store,
  at: V3,
  way: V3,
  r: number,
  reach: number,
  how: How,
  spongy: boolean,
  joint: number,
  label: number,
  seed: number,
) {
  const SIDES = 14,
    X = unit(cross(Math.abs(way[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], way)),
    Y = cross(way, X),
    level = LEVEL[how],
    wild = how === 'crushed' ? 0.024 : 0.013,
    /** Splinters: how much further it goes on each side. */
    tip = (k: number) => wild * (hash(k % SIDES, seed, 1) ** 1.6 + 0.35 * noise(k * 0.5, seed, 2)),
    // a backbone has a knob for every joint
    knob = (h: number) => (spongy ? 1 + 0.2 * Math.cos((h / 0.034) * Math.PI * 2) : 1),
    rings: [r: number, h: number, jag: number, what: number][] = [
      [1.12, -0.022, 0, 1],
      [1.04, 0, 0, 1],
      ...(reach > 0.03
        ? Array.from({ length: 6 }, (_, i): [number, number, number, number] => [
            1,
            (reach * (i + 1)) / 7,
            0,
            1,
          ])
        : []),
      [0.97, reach * 0.9, 0.35, 1],
      [0.86, reach, 1, 1],
      [0.6, reach - 0.001, 0.92, 2],
      [0.5, reach * 0.75, 0.2, 2],
    ],
    out: number[] = [],
    hold: [number, number][] = [
      [joint, 1],
      [0, 0],
      [0, 0],
      [0, 0],
    ],
    place = (rad: number, h: number, a: number, what: number) => {
      const [c, s] = [Math.cos(a) * rad, Math.sin(a) * rad];
      return store.put(
        [0, 1, 2].map((k) => at[k] + X[k] * c + Y[k] * s + way[k] * h) as never,
        hold,
        [0, what, level],
        label,
        -1 - store.size,
      );
    };
  const rows = rings.map(([k, h, jag, what]) =>
    Array.from({ length: SIDES }, (_, i) =>
      place(
        r * k * knob(h) * (1 + 0.08 * noise(i, h * 60, seed)),
        h + jag * tip(i),
        ((i + 0.3 * hash(i, seed, 6)) / SIDES) * Math.PI * 2,
        what,
      ),
    ),
  );
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i < SIDES; i++) {
      const k = (i + 1) % SIDES;
      out.push(rows[j][i], rows[j][k], rows[j + 1][i], rows[j][k], rows[j + 1][k], rows[j + 1][i]);
    }
  const end = place(0, reach * 0.7, 0, 2),
    last = rows[rows.length - 1];
  for (let i = 0; i < SIDES; i++) out.push(last[i], last[(i + 1) % SIDES], end);
  store.light(out, 0);
  return out;
}

/** Join scattered points into triangles that are as round as they can be (Delaunay), turned like the hands of a clock
 *  running backwards. A sweep from left to right leaves behind what it can no longer change. */
export function mesh(xs: readonly number[], ys: readonly number[]): number[] {
  const n = xs.length,
    order = Array.from({ length: n }, (_, i) => i).sort((a, b) => xs[a] - xs[b]),
    [lo, hi] = [xs[order[0]], xs[order[n - 1]]],
    big = (hi - lo + ys.reduce((a, b) => Math.max(a, Math.abs(b)), 0) + 1) * 30,
    X = [...xs, lo - big, hi + big, (lo + hi) / 2],
    Y = [...ys, -big, -big, big];
  interface Tri {
    a: number;
    b: number;
    c: number;
    x: number;
    y: number;
    r: number;
  }
  const around = (a: number, b: number, c: number): Tri | null => {
    const [bx, by, cx, cy] = [X[b] - X[a], Y[b] - Y[a], X[c] - X[a], Y[c] - Y[a]],
      d = 2 * (bx * cy - by * cx);
    if (Math.abs(d) < 1e-14) return null;
    const [bb, cc] = [bx * bx + by * by, cx * cx + cy * cy],
      x = (cy * bb - by * cc) / d,
      y = (bx * cc - cx * bb) / d;
    return { a, b, c, x: X[a] + x, y: Y[a] + y, r: x * x + y * y };
  };
  let open = [around(n, n + 1, n + 2)!];
  const done: Tri[] = [];
  for (const p of order) {
    const rim = new Map<number, [number, number]>(),
      still: Tri[] = [];
    for (const t of open) {
      const dx = X[p] - t.x,
        dy = Y[p] - t.y;
      if (dx > 0 && dx * dx > t.r) done.push(t);
      else if (dx * dx + dy * dy < t.r * (1 + 1e-12))
        for (const [a, b] of [
          [t.a, t.b],
          [t.b, t.c],
          [t.c, t.a],
        ])
          // edges that two of them share are gone
          if (!rim.delete(b * (n + 3) + a)) rim.set(a * (n + 3) + b, [a, b]);
          else continue;
      else still.push(t);
    }
    open = still;
    for (const [a, b] of rim.values()) {
      const t = around(a, b, p);
      if (t) open.push(t);
    }
  }
  return [...done, ...open].flatMap(({ a, b, c }) => {
    if (Math.max(a, b, c) >= n) return [];
    const turn = (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]);
    return turn > 0 ? [a, b, c] : [a, c, b];
  });
}
