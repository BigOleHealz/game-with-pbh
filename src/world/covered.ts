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
