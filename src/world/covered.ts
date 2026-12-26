// Clothes that hang loose have the body under them, and where the tool that cut them loose had nothing to go by, small
// holes too, mostly in the armpits. Bare skin showed through those. Whatever lies well inside a sleeve or a shirt is
// therefore made of the same cloth, so that a hole shows only more cloth.
import { BufferAttribute, type BufferGeometry } from 'three';

/** Parts of a body, as in puppet.ts. */
const UNDER = 7,
  LINING_OF_CLOTH = 8,
  /** How close cloth has to be, sideways. The body is 1.9 tall. */
  NEAR = 0.05,
  /** How far inside the edge of the cloth something has to be, and how far off that edge may be. */
  IN = 0.03,
  FAR = 0.3,
  /** Where arms start, sideways. */
  ARM = 0.2;

/** Reads a texture, 0 to 1. */
export type Look = (u: number, v: number, channel: number) => number;

/** Dress the skin that nobody should see. `kind` has skin in red and hair in green. Returns how much of it there was. */
export function dress(body: BufferGeometry, kind: Look, colour: Look): number {
  const { position, uv, _part } = body.attributes,
    boxes = new Map<number, number[]>(),
    box = (x: number, z: number) => (Math.floor(x / NEAR) + 512) * 1024 + Math.floor(z / NEAR) + 512,
    region = (v: number) => (position.getX(v) > ARM ? 2 : position.getX(v) < -ARM ? 0 : 1),
    cloth: { v: number; light: number }[][] = [[], [], []],
    skin: number[] = [];
  for (let v = 0; v < position.count; v++) {
    const part = _part.getX(v),
      [a, b] = [uv.getX(v), uv.getY(v)];
    if (part === UNDER && kind(a, b, 0) > 0.5) skin.push(v);
    if (part !== LINING_OF_CLOTH) continue;
    const at = box(position.getX(v), position.getZ(v));
    if (!boxes.has(at)) boxes.set(at, []);
    boxes.get(at)!.push(v);
    if (kind(a, b, 0) < 0.5 && kind(a, b, 1) < 0.5)
      cloth[region(v)].push({ v, light: colour(a, b, 0) + colour(a, b, 1) + colour(a, b, 2) });
  }
  // one spot of the texture for each sleeve and one for the rest, or the colours would smear from one spot to the next
  const spot = cloth.map((all) => all.sort((p, q) => p.light - q.light)[all.length >> 1]?.v),
    to = spot.map((v) => (v === undefined ? null : [uv.getX(v), uv.getY(v)]));
  const dressed = new Map<number, number[]>();
  for (const v of skin) {
    const own = to[region(v)],
      [x, y, z] = [position.getX(v), position.getY(v), position.getZ(v)];
    if (!own) continue;
    let above = false,
      below = false;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const c of boxes.get(box(x + i * NEAR, z + j * NEAR)) ?? []) {
          const up = position.getY(c) - y;
          if (Math.hypot(position.getX(c) - x, position.getZ(c) - z) > NEAR || Math.abs(up) > FAR) continue;
          if (up > IN) above = true;
          if (up < -IN) below = true;
        }
    if (!above || !below) continue;
    dressed.set(v, own);
  }
  dressed.forEach((own, v) => uv.setXY(v, own[0], own[1]));
  if (dressed.size) uv.needsUpdate = true;
  // a triangle between two spots, or between one and bare skin, had stripes of everything that is between them in the
  // picture. It is all cloth of the first
  const { index } = body,
    corners: number[] = [],
    like: number[][] = [];
  for (let i = 0; index && i < index.count; i += 3) {
    const own = [0, 1, 2].map((k) => dressed.get(index.getX(i + k))),
      first = own.find((o) => o);
    if (!first || own.every((o) => o === first)) continue;
    for (let k = 0; k < 3; k++) if (own[k] !== first) like[corners.push(i + k) - 1] = first;
  }
  if (corners.length) {
    const first = split(body, corners);
    like.forEach(([a, b], k) => body.attributes.uv.setXY(first + k, a, b));
  }
  return dressed.size;
}

/** How far a shirt goes down behind the belt, and in. */
const TUCK = 0.014,
  TUCK_IN = 0.008;

/** Smooth the body under a waistcoat, which was copied from the waistcoat with all its folds, and let its lower edge
 *  reach down behind the belt, up to `high`. The two only just touched there, and the world showed through in between. */
export function tuck(body: BufferGeometry, high: number) {
  const { position, normal, _part, _shade } = body.attributes,
    index = body.index!,
    spots = new Map<string, number>(),
    spot = new Map<number, number>(),
    all: { v: number[]; now: number[]; to: Set<number>; edge: boolean }[] = [],
    lists = [position, normal, ...(_shade ? [_shade] : [])];
  // points in the same place are one
  for (let v = 0; v < position.count; v++) {
    const at = [position.getX(v), position.getY(v), position.getZ(v)];
    if (_part.getX(v) !== UNDER || at[1] > high + 0.3 || at[1] < 0 || Math.abs(at[0]) > ARM + 0.02) continue;
    const key = at.map((n) => Math.round(n * 1e5)).join();
    if (!spots.has(key)) {
      spots.set(key, all.length);
      const now = lists.flatMap((l) => Array.from({ length: l.itemSize }, (_, k) => l.getComponent(v, k)));
      all.push({ v: [], now, to: new Set(), edge: false });
    }
    all[spots.get(key)!].v.push(v);
    spot.set(v, spots.get(key)!);
  }
  const sides = new Map<string, [number, number]>(),
    seen = new Map<string, number>();
  for (let i = 0; i < index.count; i += 3) {
    const t = [0, 1, 2].map((k) => spot.get(index.getX(i + k)));
    if (t.some((s) => s === undefined)) continue;
    for (let k = 0; k < 3; k++) {
      const side = [t[k]!, t[(k + 1) % 3]!] as [number, number],
        key = [...side].sort((a, b) => a - b).join();
      sides.set(key, side);
      seen.set(key, (seen.get(key) ?? 0) + 1);
      all[side[0]].to.add(side[1]);
      all[side[1]].to.add(side[0]);
    }
  }
  const rim = all.map(() => [] as number[]);
  for (const [key, [a, b]] of sides) {
    if (seen.get(key) !== 1) continue;
    all[a].edge = all[b].edge = true;
    rim[a].push(b);
    rim[b].push(a);
  }
  // the lower edge is smoothed along itself, and all other edges stay where they are
  all.forEach((p, i) => {
    if (p.edge)
      p.to = new Set(p.now[1] < high + 0.01 ? rim[i].filter((o) => all[o].now[1] < high + 0.01) : []);
  });
  for (let round = 0; round < 12; round++) {
    const next = all.map((p) => {
      if (!p.to.size) return p.now;
      const sum = p.now.map(() => 0);
      for (const o of p.to) all[o].now.forEach((n, k) => (sum[k] += n / p.to.size));
      return p.now.map((n, k) => n * 0.4 + sum[k] * 0.6);
    });
    all.forEach((p, i) => (p.now = next[i]));
  }
  let down = 0;
  for (const p of all) {
    const low = p.edge && p.now[1] < high + 0.01;
    if (low) down++;
    for (const v of p.v) {
      let k = 0;
      for (const l of lists) for (let c = 0; c < l.itemSize; c++) l.setComponent(v, c, p.now[k++]);
      if (!low) continue;
      const [x, y, z] = p.now,
        less = 1 - TUCK_IN / Math.hypot(x, z);
      position.setXYZ(v, x * less, y - TUCK, z * less);
    }
  }
  for (const l of lists) l.needsUpdate = true;
  return down;
}

/** How different a colour is from that of the cloth, of 3 at most, to be a shred of something else. */
const OTHER = 0.24,
  /** How loose cloth has to hang for its edge to be a hem. */
  HANGS = 0.3,
  /** How far in the cloth is surely clean. */
  AWAY = 0.012,
  /** How far the edge of a lining can be from the hem it belongs to. */
  SEWN = 0.02,
  /** How far apart two points of the picture can be, and still be next to each other on the cloth. */
  PIECE = 0.03,
  /** How much further away a point may be if it faces the right way. */
  FACES = 0.03,
  /** Where to look in a triangle: how much of each corner. */
  SPOTS = Array.from({ length: 15 }, (_, i) => {
    const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2),
      k = i - (row * (row + 1)) / 2;
    return [(4 - row) / 4, (row - k) / 4, k / 4];
  });

/** A point of clean cloth: where it is, and which way it faces. */
type Clean = { v: number; at: number[]; face: number[] };

/** Give some corners of triangles points of their own. Returns the first new point; they follow in the order given. */
function split(body: BufferGeometry, corners: number[]): number {
  const index = body.index!,
    first = body.attributes.position.count,
    old = corners.map((c) => index.getX(c));
  for (const [name, a] of Object.entries(body.attributes)) {
    const plain = a instanceof BufferAttribute,
      n = a.itemSize,
      Kind = plain ? (a.array.constructor as Float32ArrayConstructor) : Float32Array,
      all = new Kind((first + old.length) * n),
      put = (to: number, v: number) => {
        for (let k = 0; k < n; k++) all[to * n + k] = plain ? a.array[v * n + k] : a.getComponent(v, k);
      };
    if (plain) all.set(a.array);
    else for (let v = 0; v < first; v++) put(v, v);
    old.forEach((v, i) => put(first + i, v));
    body.setAttribute(name, new BufferAttribute(all, n, plain && a.normalized));
  }
  const all = new Uint32Array(index.array);
  corners.forEach((c, i) => (all[c] = first + i));
  body.setIndex(new BufferAttribute(all, 1));
  return first;
}

/** Tidies the hems of loose clothes. Where a garment was cut loose, its edge followed the triangles up and down, points
 *  next to each other swung differently, and its lining stuck out below it. So the edge is evened out and the lining sewn
 *  on. The picture also still has shreds of what is below there: black bits of trousers along a white hoodie looked like
 *  a tear. Triangles at the edge look like the cloth a little further in. Returns how many. */
export function trim(body: BufferGeometry, colour: Look): number {
  const { position, normal, uv, _part, _shade, _looseat, _looseby, skinIndex, skinWeight } = body.attributes,
    index = body.index;
  if (!_looseby || !index) return 0;
  const spots = new Map<string, number>(),
    spot = new Int32Array(position.count).fill(-1),
    one: number[] = [],
    next: Set<number>[] = [],
    seen = new Map<number, number>(),
    cloth: number[] = [],
    where = (v: number) => [position.getX(v), position.getY(v), position.getZ(v)];
  // only what hangs, or the cloth would still be one with what it was cut from
  for (let v = 0; v < position.count; v++) {
    const part = _part.getX(v);
    if (part !== 0 && part !== LINING_OF_CLOTH) continue;
    if (_looseby.getX(v) + _looseby.getY(v) + _looseby.getZ(v) + _looseby.getW(v) < HANGS) continue;
    const key = `${part},${where(v).map((n) => Math.round(n * 1e4))}`;
    if (!spots.has(key)) {
      spots.set(key, one.length);
      one.push(v);
      next.push(new Set());
    }
    spot[v] = spots.get(key)!;
  }
  if (!one.length) return 0;
  for (let i = 0; i < index.count; i += 3) {
    const t = [spot[index.getX(i)], spot[index.getX(i + 1)], spot[index.getX(i + 2)]];
    if (+(t[0] < 0) + +(t[1] < 0) + +(t[2] < 0) > 1) continue;
    cloth.push(i);
    for (let k = 0; k < 3; k++) {
      const a = t[k],
        b = t[(k + 1) % 3];
      if (a < 0 || b < 0) continue;
      const side = Math.min(a, b) * one.length + Math.max(a, b);
      seen.set(side, (seen.get(side) ?? 0) + 1);
      next[a].add(b);
      next[b].add(a);
    }
  }
  const edge = new Set<number>(),
    along = one.map(() => [] as number[]);
  for (const [side, count] of seen) {
    if (count !== 1) continue;
    const [a, b] = [side % one.length, Math.floor(side / one.length)];
    edge.add(a).add(b);
    along[a].push(b);
    along[b].push(a);
  }
  // the cut followed triangles up and down, and large ones left a saw
  let now = one.map(where);
  const loop = one.map((_, q) => along[q].length === 2),
    // Math.hypot takes many times as long, and this runs millions of times
    far = (a: number[], b: number[]) =>
      Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
  for (let round = 0; round < 8; round++)
    now = now.map((p, q) =>
      loop[q] ? p.map((n, k) => n / 2 + (now[along[q][0]][k] + now[along[q][1]][k]) / 4) : p,
    );
  // the lining was made a little inside the cloth, and its edge stuck out below it. Sew it on
  const rim = [...edge].filter((q) => _part.getX(one[q]) === 0),
    like = one.map((_, q) => q);
  for (const q of edge) {
    if (_part.getX(one[q]) !== LINING_OF_CLOTH || !rim.length) continue;
    const to = rim.reduce((a, b) => (far(now[b], now[q]) < far(now[a], now[q]) ? b : a));
    if (far(now[to], now[q]) < SEWN) like[q] = to;
  }
  spot.forEach((q, v) => {
    if (q >= 0 && edge.has(q)) position.setXYZ(v, now[like[q]][0], now[like[q]][1], now[like[q]][2]);
  });
  // what each spot follows changed in jumps from one to the next, so the edge broke into teeth as it swung
  for (const [which, much] of [
    [_looseat, _looseby],
    [skinIndex, skinWeight],
  ]) {
    let by = new Map(
      [...edge].map((q) => {
        const all = new Map<number, number>();
        for (let k = 0; k < 4; k++) {
          const at = which.getComponent(one[q], k);
          all.set(at, (all.get(at) ?? 0) + much.getComponent(one[q], k));
        }
        return [q, all];
      }),
    );
    for (let round = 0; round < 12; round++)
      by = new Map(
        [...by].map(([q, all]) => {
          if (!loop[q]) return [q, all];
          const mixed = new Map<number, number>();
          for (const [from, part] of [
            [all, 0.5],
            ...along[q].map((n) => [by.get(n)!, 0.25] as const),
          ] as const)
            for (const [at, w] of from) mixed.set(at, (mixed.get(at) ?? 0) + w * part);
          return [q, mixed];
        }),
      );
    spot.forEach((q, v) => {
      const all = q >= 0 && by.get(like[q]);
      if (!all) return;
      const best = [...all].sort((a, b) => b[1] - a[1]),
        sum = best.reduce((n, b) => n + b[1], 0),
        kept = best.slice(0, 4).reduce((n, b) => n + b[1], 0) || 1;
      for (let k = 0; k < 4; k++) {
        which.setComponent(v, k, best[k]?.[0] ?? 0);
        much.setComponent(v, k, ((best[k]?.[1] ?? 0) * sum) / kept);
      }
    });
    which.needsUpdate = much.needsUpdate = true;
  }
  position.needsUpdate = true;
  const facing = (v: number[]) => {
      const n = [0, 1, 2].map((k) => v.reduce((sum, p) => sum + normal.getComponent(p, k), 0)),
        long = Math.hypot(...n) || 1;
      return n.map((c) => c / long);
    },
    look = (a: number, b: number) => [colour(a, b, 0), colour(a, b, 1), colour(a, b, 2)],
    off = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]),
    /** The cloth further in, with the usual colour there. */
    known = new Map<number, { usual: number[]; clean: Clean[] } | null>(),
    inside = (from: number) => {
      if (known.has(from)) return known.get(from)!;
      let ring = [from];
      const near = new Set(ring),
        start = where(one[from]);
      for (let r = 0; r < 12 && near.size < 160; r++) {
        ring = ring.flatMap((q) => [...next[q]]).filter((q) => !near.has(q) && near.add(q));
      }
      const all = [...near]
          .filter((q) => !edge.has(q) && ![...next[q]].some((n) => edge.has(n)))
          .map((q) => one[q])
          .filter((v) => Math.hypot(...where(v).map((n, k) => n - start[k])) > AWAY),
        looks = all.map((v) => look(uv.getX(v), uv.getY(v))),
        usual = [0, 1, 2].map((c) => looks.map((l) => l[c]).sort((p, q) => p - q)[all.length >> 1]),
        clean = all
          .filter((_, i) => off(looks[i], usual) < OTHER / 2)
          .map((v) => ({ v, at: where(v), face: facing([v]) })),
        found = clean.length ? { usual, clean } : null;
      known.set(from, found);
      return found;
    },
    corners: number[] = [],
    to: [number, number][] = [],
    shades: number[] = [];
  for (const i of cloth) {
    const v = [0, 1, 2].map((k) => index.getX(i + k)),
      hem = v.flatMap((p) => (spot[p] < 0 ? [] : [spot[p], ...next[spot[p]]])).find((q) => edge.has(q)),
      cloth = hem === undefined ? null : inside(hem);
    if (!cloth) continue;
    // each corner like the cloth nearest to it, if all of that is in one piece of the picture. Or all like one point
    const least = (cost: (c: Clean) => number) => {
        let best = cloth.clean[0],
          low = Infinity;
        for (const c of cloth.clean) {
          const now = cost(c);
          if (now < low) [best, low] = [c, now];
        }
        return best.v;
      },
      from = v.map(where),
      like = from.map((p) => least((c) => far(c.at, p))),
      each = like.map((p) => [uv.getX(p), uv.getY(p)]),
      whole =
        each.every((a, k) => Math.hypot(a[0] - each[(k + 1) % 3][0], a[1] - each[(k + 1) % 3][1]) < PIECE) &&
        SPOTS.every((w) => {
          const mix = (k: number) => each[0][k] * w[0] + each[1][k] * w[1] + each[2][k] * w[2];
          return off(look(mix(0), mix(1)), cloth.usual) < OTHER / 2;
        }),
      mean = [0, 1, 2].map((k) => (from[0][k] + from[1][k] + from[2][k]) / 3),
      face = facing(v),
      // one point gives the whole triangle one slope, so it has to face the same way, or it shows as a chip
      middle = whole ? -1 : least((c) => far(c.at, mean) + FACES * far(c.face, face));
    for (let k = 0; k < 3; k++) {
      corners.push(i + k);
      to.push(middle < 0 ? (each[k] as [number, number]) : [uv.getX(middle), uv.getY(middle)]);
      shades.push(_shade ? _shade.getX(like[k]) : 0);
    }
  }
  if (!corners.length) return 0;
  const first = split(body, corners);
  to.forEach(([a, b], k) => body.attributes.uv.setXY(first + k, a, b));
  if (_shade) shades.forEach((n, k) => body.attributes._shade.setX(first + k, n));
  return corners.length / 3;
}
