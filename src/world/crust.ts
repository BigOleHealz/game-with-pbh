// Slabs of burnt hide over the skin of a 3D fighter, cracked into chips with heat between them. They are grown out of the
// skin's own triangles, so they fit any body and bend with it. A slab goes when a blow is shrugged off, and grows back.
import {
  BufferAttribute,
  BufferGeometry,
  Matrix4,
  MeshStandardMaterial,
  SkinnedMesh,
  Vector3,
  type Skeleton,
} from 'three';
import { REAL } from '../post.ts';
import { NOISE, withNoise } from '../noise.ts';

/** Where a slab sits on the model at rest: side, height, which way it faces, and how far it reaches. */
export interface Slab {
  at: [x: number, y: number];
  way: [x: number, y: number, z: number];
  r: number;
}
/** How far it stands out from the skin, and how big its chips are, in model units. */
const THICK = 0.017,
  CHIP = 0.055;

const random = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

function grow(skin: BufferGeometry, slabs: readonly Slab[]) {
  const { position, normal, skinIndex, skinWeight, _part } = skin.attributes,
    index = skin.index!,
    pos: number[] = [],
    way: number[] = [],
    // which slab, how far out, and how far from the edge of the chip
    kind: number[] = [],
    on: number[] = [],
    by: number[] = [],
    p = new Vector3(),
    q = new Vector3(),
    n = new Vector3();
  slabs.forEach((slab, which) => {
    const out = new Vector3(...slab.way).normalize(),
      middle = new Vector3();
    // the skin there that faces that way, furthest out
    let best = -1e9;
    for (let i = 0; i < position.count; i += 3) {
      p.fromBufferAttribute(position, i);
      const score = p.dot(out) - Math.hypot(p.x - slab.at[0], p.y - slab.at[1]) * 6;
      if (_part.getX(i) || score < best) continue;
      best = score;
      middle.copy(p);
    }
    // the middles of the chips
    const chips: Vector3[] = [];
    for (let i = 0; chips.length < 60 && i < 4000; i++) {
      q.set(random(i + which * 91), random(i + 0.31 + which * 7), random(i + 0.73 + which * 13))
        .multiplyScalar(2)
        .subScalar(1)
        .multiplyScalar(slab.r)
        .add(middle);
      if (chips.every((c) => c.distanceTo(q) > CHIP)) chips.push(q.clone());
    }
    /** Which chip a point belongs to, and how far it is from the next one, or from the end of the slab. */
    const chipAt = (v: Vector3): [number, number] => {
      let a = 9,
        b = 9,
        c = -1;
      chips.forEach((at, i) => {
        const d = at.distanceTo(v);
        if (d < a) [a, b, c] = [d, a, i];
        else if (d < b) b = d;
      });
      return [c, Math.min((b - a) / 2, slab.r * (0.86 + 0.24 * random(c + which * 31)) - v.distanceTo(middle))];
    };
    const made = new Map<number, [chip: number, edge: number]>(),
      of = (i: number) => {
        let c = made.get(i);
        if (!c) made.set(i, (c = chipAt(p.fromBufferAttribute(position, i))));
        return c;
      },
      GAP = 0.0035;
    const put = (i: number, high: number) => {
      const edge = Math.max(0, of(i)[1] - GAP);
      pos.push(position.getX(i), position.getY(i), position.getZ(i));
      way.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      // each chip domes a little, and some have settled lower than others
      kind.push(which, high * (0.62 + 0.38 * Math.min(1, edge / 0.016)) * (0.75 + 0.5 * random(of(i)[0] + which * 17)), high ? edge : 0);
      for (let k = 0; k < 4; k++) {
        on.push(skinIndex.getComponent(i, k));
        by.push(skinWeight.getComponent(i, k));
      }
    };
    const kept: [number, number, number][] = [],
      sides = new Map<string, [number, number]>();
    for (let t = 0; t < index.count; t += 3) {
      const tri: [number, number, number] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      if (_part.getX(tri[0])) continue;
      p.fromBufferAttribute(position, tri[0]);
      if (p.distanceTo(middle) > slab.r * 1.1) continue;
      n.fromBufferAttribute(normal, tri[0]);
      if (n.dot(out) < 0.1) continue;
      const own = tri.map(of);
      if (own.some(([c, edge]) => edge < GAP || c !== own[0][0])) continue;
      kept.push(tri);
      for (let k = 0; k < 3; k++) {
        const a = tri[k],
          b = tri[(k + 1) % 3];
        // an edge that two triangles share is not the end of anything
        if (!sides.delete(`${b} ${a}`)) sides.set(`${a} ${b}`, [a, b]);
      }
    }
    for (const tri of kept) for (const i of tri) put(i, 1);
    for (const [a, b] of sides.values()) {
      put(a, 1);
      put(a, 0);
      put(b, 1);
      put(b, 1);
      put(a, 0);
      put(b, 0);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(way), 3));
  g.setAttribute('kind', new BufferAttribute(new Float32Array(kind), 3));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(on), 4));
  g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(by), 4));
  return g;
}

const grown = new Map<string, BufferGeometry>();

export class Crust {
  readonly object: SkinnedMesh;
  /** How much of each slab there is, from 0 to 1. */
  readonly there = { value: new Vector3(1, 1, 1) };

  constructor(skin: BufferGeometry, skeleton: Skeleton, slabs: readonly Slab[], hot: { value: unknown }) {
    let g = grown.get(skin.uuid);
    if (!g) grown.set(skin.uuid, (g = grow(skin, slabs)));
    const m = new MeshStandardMaterial({ color: '#4a4350', roughness: 0.92 });
    m.customProgramCacheKey = () => 'crust';
    m.onBeforeCompile = (s) => {
      withNoise(s);
      Object.assign(s.uniforms, { there: this.there, hot });
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec3 kind; uniform vec3 there; varying vec3 vRest; varying vec2 vChip;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float now = there[int(kind.x + .5)];
          vRest = position; vChip = kind.yz;
          transformed += normal * ${THICK} * kind.y * now;
          if (now < .01) transformed = vec3(0);`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform vec3 hot; varying vec3 vRest; varying vec2 vChip;\n${NOISE}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float rough = noise(vRest * 70.) * .6 + noise(vRest * 230.) * .4;
          diffuseColor.rgb *= .45 + 1.1 * rough;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .39, .40), smoothstep(.55, .8, noise(vRest * 34.)) * .5);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          vec3 tiltX = dFdx(-vViewPosition), tiltY = dFdy(-vViewPosition);
          normal = normalize(mix(normal, normalize(cross(tiltX, tiltY)), .75));`,
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          reflectedLight.indirectDiffuse += hot * pow(1. - smoothstep(.0, .62, vChip.x), 2.) * 1.4;`,
        )
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>\ngl_FragColor.a = ${REAL.toFixed(2)};`,
        );
    };
    this.object = new SkinnedMesh(g, m);
    this.object.bind(skeleton, new Matrix4());
    this.object.frustumCulled = false;
  }
  /** There are this many left. They break at once, and take a while to come back. */
  set(left: number) {
    const v = this.there.value;
    for (let i = 0; i < 3; i++) {
      const now = v.getComponent(i);
      v.setComponent(i, i < left ? Math.min(1, now + 0.03) : 0);
    }
    this.object.visible = left > 0;
  }
}
