// What a texture of a whole body has no room for on its hands: nails, the creases over the joints, and skin that is
// redder where the bones come close to it. Every vertex of a hand is told where on its finger it is, and the shader
// draws the rest from that.
import { Vector3, type BufferGeometry } from 'three';

export interface Digit {
  /** From the knuckle to the tip, as the model stands at rest. */
  joints: [Vector3, Vector3, Vector3, Vector3];
  /** Which way the nail faces. */
  back: Vector3;
  /** The numbers of its three bones. */
  bones: number[];
}

/** Parts of a body, as in puppet.ts: the sides of fingers that had grown together. */
const CAP = 6,
  /** Slices along a finger, for each of its bones. */
  SLICES = 4,
  /** How much wider than thick a finger is at most. */
  WIDE = 1.12;

/** Tidies up fingers, and then writes into the second and third number of `_part`, which skin has no other use for on a
 *  hand: how far along the finger it is, with the knuckle at 1 and the tip at 4, and how far round it is, from 0 in the
 *  middle of the back to 1 in the middle of the pad. That is the same on both sides, so that it never jumps. */
export function chart(body: BufferGeometry, digits: Digit[], palm: number) {
  const { position, normal, skinIndex, skinWeight, _part } = body.attributes,
    // which way each bone goes, and what is up and sideways on it
    ways = digits.map(({ joints, back }) =>
      [0, 1, 2].map((k) => {
        const way = joints[k + 1].clone().sub(joints[k]),
          long = way.length();
        way.divideScalar(long);
        const up = back.clone().addScaledVector(way, -back.dot(way)).normalize();
        return { from: joints[k], way, long, up, side: way.clone().cross(up) };
      }),
    ),
    all: { v: number; d: number; k: number; t: number; x: number; y: number; nx: number; ny: number }[][] =
      digits.map(() => []),
    // from the little finger to the index finger
    outward = digits[1].joints[1].clone().sub(digits[4].joints[1]),
    p = new Vector3(),
    off = new Vector3();
  for (let v = 0; v < position.count; v++) {
    const part = _part.getX(v);
    if (part !== 0 && part !== CAP) continue;
    const pull = digits.map(() => 0);
    let held = 0;
    for (let k = 0; k < 4; k++) {
      const bone = skinIndex.getComponent(v, k),
        w = skinWeight.getComponent(v, k),
        d = digits.findIndex((x) => x.bones.includes(bone));
      if (d >= 0) pull[d] += w;
      if (d >= 0 || bone === palm) held += w;
    }
    const most = Math.max(...pull);
    if (held < 0.5 || most < 0.02) continue;
    const d = pull.indexOf(most);
    p.fromBufferAttribute(position, v);
    let near = Infinity,
      best = { v, d, k: 0, t: 0, x: 0, y: 0, nx: 0, ny: 0 };
    ways[d].forEach(({ from, way, long, up, side }, k) => {
      off.subVectors(p, from);
      const along = off.dot(way),
        on = Math.min(Math.max(along, 0), long),
        far = off.distanceTo(way.clone().multiplyScalar(on));
      if (far >= near) return;
      near = far;
      const t = k + (k === 2 ? Math.max(along, 0) : k ? on : Math.min(along, long)) / long;
      const [x, y] = [off.dot(side), off.dot(up)];
      off.fromBufferAttribute(normal, v);
      best = { v, d, k, t, x, y, nx: off.dot(side), ny: off.dot(up) };
    });
    all[d].push(best);
  }
  all.forEach((own, d) => {
    if (!own.length) return;
    const end = own.reduce((a, b) => Math.max(a, b.t), 2.5),
      // which side of it never touched another finger: only the first and the last have one
      free = d === 1 || d === 4 ? Math.sign(outward.dot(ways[d][1].side)) * (d === 1 ? 1 : -1) : 0,
      // the middle and the thickness of each slice
      cuts = Array.from({ length: 3 * SLICES }, (_, i) => {
        const here = own.filter((o) => Math.abs(o.t * SLICES - i - 0.5) < 0.75);
        if (here.length < 8) return null;
        const sides = here.map((o) => o.x).sort((a, b) => a - b),
          [left, right] = [sides[0], sides[sides.length - 1]];
        let x = (left + right) / 2,
          y = 0,
          thick = (right - left) / 2;
        // edges that stick out would make it seem thicker than it is, so only the middle of it counts
        for (let n = 0; n < 3; n++) {
          const core = here.filter((o) => Math.abs(o.x - x) < thick * 0.5).map((o) => o.y);
          if (core.length < 4) break;
          const [low, top] = [Math.min(...core), Math.max(...core)];
          y = (low + top) / 2;
          thick = (top - low) / 2;
          if (free) x = free > 0 ? right - thick : left + thick;
          else {
            // cut on both sides: its middle is under the ridge along its back
            const ridge = here.filter((o) => Math.abs(o.nx) < 0.3 && o.ny > 0.8 && o.y > y + thick * 0.6);
            if (ridge.length > 2) x = ridge.reduce((a, o) => a + o.x, 0) / ridge.length;
          }
        }
        return { x, y, thick };
      }),
      slices = cuts.map((c, i) => {
        const near = [cuts[i - 1], c, c, cuts[i + 1]].filter((q) => q !== null && q !== undefined);
        if (!c) return null;
        const mean = (of: (q: NonNullable<typeof c>) => number) =>
          near.reduce((a, q) => a + of(q), 0) / near.length;
        return { x: mean((q) => q.x), y: mean((q) => q.y), thick: mean((q) => q.thick) };
      });
    for (const o of own) {
      const at = Math.min(Math.max(o.t * SLICES - 0.5, 0), slices.length - 1),
        a = slices[Math.floor(at)],
        b = slices[Math.ceil(at)] ?? a,
        f = at % 1;
      if (!a || !b) continue;
      const mix = (m: number, n: number) => m + (n - m) * f,
        x = o.x - mix(a.x, b.x),
        y = o.y - mix(a.y, b.y),
        thick = mix(a.thick, b.thick),
        { up, side } = ways[d][o.k],
        cut = _part.getX(o.v) === CAP,
        // where fingers were cut apart, thin edges stick out, and between those the side is flat. The edges are laid
        // against the finger and the side is lit as if it were round, but not at its root
        full = Math.max(Math.hypot(x / (thick * WIDE), y / thick), 1),
        much = d ? Math.min(Math.max((o.t - 0.3) / 0.3, 0), 1) : 0,
        by = (1 - 1 / full) * much;
      if (by > 0) {
        p.fromBufferAttribute(position, o.v)
          .addScaledVector(side, -x * by)
          .addScaledVector(up, -y * by);
        position.setXYZ(o.v, p.x, p.y, p.z);
      }
      if (cut && much > 0) {
        p.copy(side)
          .multiplyScalar(x / (WIDE * WIDE))
          .addScaledVector(up, y)
          .normalize();
        off.fromBufferAttribute(normal, o.v).lerp(p, much).normalize();
        normal.setXYZ(o.v, off.x, off.y, off.z);
      }
      if (_part.getX(o.v) === CAP) continue;
      _part.setY(o.v, Math.max(0.05, 1 + (o.t < 2 ? o.t : 2 + (o.t - 2) / (end - 2))));
      _part.setZ(o.v, Math.abs(Math.atan2(x, y)) / Math.PI);
    }
  });
  position.needsUpdate = normal.needsUpdate = _part.needsUpdate = true;
}

/** Goes after the colour of the skin is known. Sets `nail`, and `dent` as `relief` is in puppet.ts. */
export const fingersPars = /* glsl */ `
    float nail; // 1 on a fingernail
    float rib(float at, float t, float w) { t = (t - at) / w; return exp(-t * t); }`;
export const fingers = /* glsl */ `
    nail = dent = 0.0;
    if (part == 0 && vPart.y > .5 && abs(vRest.x) > .2 && skin > .5) {
      float t = vPart.y - 1.0, a = vPart.z, u = t - 2.0;
      float wobble = noise(vRest * 170.0) - .5, back = 1.0 - smoothstep(.3, .5, a), pad = 1.0 - back;
      // blood shows through over the joints and at the tips
      float red = back * (rib(0.0, t, .3) * .7 + rib(1.0, t, .2) + rib(2.0, t, .16) * .8) + smoothstep(.35, 1.0, u) * .8;
      diffuseColor.rgb *= mix(vec3(1), vec3(1.0, .8, .77), min(red, 1.0) * .75);
      diffuseColor.rgb *= 1.0 + (noise(vRest * 95.0) - .5) * vec3(.08, .17, .17);
      // folds across the back of the joints, and single deep ones on the inside
      float s = t + wobble * .11, fold = 0.0;
      for (int i = -2; i <= 2; i++) {
        float f = float(i);
        fold += back * (rib(1.0 + f * .1 * (1.0 + a), s, .022) + rib(2.0 + f * .085, s, .018) * .8) * (.8 - .24 * abs(f));
      }
      fold += pad * (rib(1.0, s, .03) + rib(2.0, s, .03));
      dent -= fold * mix(.0003, .0006, back);
      diffuseColor.rgb *= mix(vec3(1), vec3(.72, .58, .54), min(fold, 1.0) * .5);
      // the nail: a plate in a groove, paler at its root and past the end of the finger
      vec2 q = vec2((u - .73) / .25, a / .3);
      float d = pow(pow(abs(q.x), 3.0) + pow(abs(q.y), 3.0), 1.0 / 3.0), px = fwidth(d);
      nail = 1.0 - smoothstep(.94 - px, .97 + px, d);
      float groove = rib(1.04, d, .09);
      vec3 plate = mix(diffuseColor.rgb, vec3(grey(diffuseColor.rgb)) * vec3(1.42, 1.1, 1.04), .55);
      plate = mix(plate, vec3(.74, .6, .54), .55 * (1.0 - smoothstep(.5, .62, length(vec2((u - .48) / .2, a / .2)))));
      plate = mix(plate, vec3(.78, .72, .62), .7 * smoothstep(.915, .93, u + a * a * .5));
      diffuseColor.rgb = mix(diffuseColor.rgb * mix(vec3(1), vec3(.6, .42, .38), groove * .8), plate, nail);
      dent += nail * .0005 - groove * .0005;
    }`;
