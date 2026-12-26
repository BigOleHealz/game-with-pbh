// Clothes that hang loose have the body under them, and where the tool that cut them loose had nothing to go by, small
// holes too, mostly in the armpits. Bare skin showed through those. Whatever lies well inside a sleeve or a shirt is
// therefore made of the same cloth, so that a hole shows only more cloth.
import type { BufferGeometry } from 'three';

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
  let done = 0;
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
    uv.setXY(v, own[0], own[1]);
    done++;
  }
  if (done) uv.needsUpdate = true;
  return done;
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
