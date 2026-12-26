// Solid things that a finisher brings along. A finisher's `set` lists what is where on each frame. Each shape is
// made the first time it is needed, and all of them share a few materials.
import {
  CapsuleGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  type BufferGeometry,
} from 'three';
import { part } from './ahead.ts';
import { BROUGHT } from './brought.ts';
import { tube, v } from './clay.ts';
import { CRITTERS } from './critters.ts';
import { NOISE, withNoise } from '../noise.ts';
import { heatOf } from './pit.ts';
import type { Shared } from './materials.ts';
import { at, dye, merge } from './shapes.ts';
import { stuff } from './stuff.ts';

export interface Placed {
  id: PropId;
  /** World units, with y down and the floor at 0, as in the fight rules. z is towards the viewer. */
  x: number;
  y: number;
  z?: number;
  /** One size, or one for each way. */
  s?: number | [number, number, number];
  /** Radians. */
  rx?: number;
  ry?: number;
  rz?: number;
}

const SHAPES = {
  // what comes off a sleeper: soft and fat, 30 high
  zed: () =>
    [
      [v(-12, 13, 0), v(12, 13, 0)],
      [v(12, 13, 0), v(-12, -13, 0)],
      [v(-12, -13, 0), v(12, -13, 0)],
    ].map(([a, b]) => {
      const long = a.distanceTo(b),
        m = a.clone().add(b).multiplyScalar(0.5);
      return dye(
        at(
          new CapsuleGeometry(5.2, long, 5, 12),
          m.x,
          m.y,
          0,
          0,
          0,
          Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2,
        ),
        '#cdb2ff',
      );
    }),
  // the end of a branding iron, red hot: see `hot`
  shoe: () => [
    tube(
      [v(0, 17, -15), v(0, 3, -24), v(0, -16, -20), v(0, -25, 0), v(0, -16, 20), v(0, 3, 24), v(0, 17, 15)],
      5.4,
      '#ff6a2a',
      40,
    ),
  ],
  /** What burns under a floor that has been broken up: a hole with cracks running from it. */
  crack: () => {
    const s = new Shape(),
      n = 44;
    for (let i = 0; i < n; i++) {
      const long = i % 4 === 0 ? 74 + 46 * Math.abs(Math.sin(i * 2.7)) : 17 + 9 * Math.abs(Math.sin(i * 5.1)),
        a = ((i + 0.35 * Math.sin(i * 9.1)) / n) * Math.PI * 2;
      if (i) s.lineTo(Math.cos(a) * long, Math.sin(a) * long);
      else s.moveTo(long, 0);
    }
    return [dye(new ShapeGeometry(s).rotateX(-Math.PI / 2).scale(1, 1, 0.6), '#ff5a14')];
  },
  /** The fire in the arm that comes out of there, see pit.ts. */
  heatReach: () => heatOf('reach'),
  heatGrab: () => heatOf('grab'),
  heatFist: () => heatOf('fist'),
  heatThumb: () => heatOf('thumb'),
  ...CRITTERS,
  pig: () => [part('pig')],
  pigLeg: () => [part('pigLeg')],
  pigWing: () => [part('pigWing')],
} satisfies Record<string, () => BufferGeometry[]>;
export type PropId = keyof typeof SHAPES | keyof typeof BROUGHT;

/** Nothing anyone brings to a killing is new: colours fade in patches, dirt settles in, and old blood stays. */
function worn(m: MeshStandardMaterial) {
  m.onBeforeCompile = (s) => {
    withNoise(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOwn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOwn; float age;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        age = noise(vOwn * .045) * .6 + noise(vOwn * .19 + 4.) * .4;
        float grit = noise(vOwn * vec3(.5, 1.7, 1.7));
        diffuseColor.rgb *= .62 + .42 * age + .2 * grit;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .008, .008), smoothstep(.62, .7, noise(vOwn * .06 + 11.) * .75 + grit * .25) * .8);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (.5 - age) * .5, .16, .95);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
          // and nothing is quite smooth
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float relief = age * 1.6 + grit * .5, det = dot(dx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2));
        }`,
      );
  };
}

export class Props {
  readonly root = new Group();
  private made = new Map<PropId, { shape: BufferGeometry; all: Mesh[] }>();
  private skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  private hot = new MeshStandardMaterial({ color: '#30100a', emissive: '#ff3c0c', emissiveIntensity: 1.15 });
  private soft = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    emissive: '#6a45c8',
    emissiveIntensity: 0.55,
  });
  /** What nearly all of them are made of, see brought.ts. */
  private real: MeshStandardMaterial;

  constructor(shared: Shared) {
    worn(this.skin);
    this.real = stuff(shared, {}, { wear: -0.22, held: true }) as MeshStandardMaterial;
  }

  private one(id: PropId, n: number) {
    let kind = this.made.get(id);
    if (!kind) {
      const shape =
        id in BROUGHT ? part(id as keyof typeof BROUGHT) : merge(SHAPES[id as keyof typeof SHAPES]());
      this.made.set(id, (kind = { shape, all: [] }));
    }
    if (!kind.all[n]) {
      const m = new Mesh(
        kind.shape,
        id in BROUGHT
          ? this.real
          : id === 'zed'
            ? this.soft
            : id === 'shoe' || id === 'crack' || id.startsWith('heat')
              ? this.hot
              : this.skin,
      );
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.root.add((kind.all[n] = m));
    }
    return kind.all[n];
  }

  /** Show exactly these. */
  set(placed: Placed[]) {
    this.root.visible = placed.length > 0;
    for (const { all } of this.made.values()) for (const m of all) m.visible = false;
    const used: Partial<Record<PropId, number>> = {};
    for (const p of placed) {
      const n = used[p.id] ?? 0,
        m = this.one(p.id, n);
      used[p.id] = n + 1;
      m.visible = true;
      m.position.set(p.x, -p.y, p.z ?? 0);
      m.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
      if (Array.isArray(p.s)) m.scale.set(...p.s);
      else m.scale.setScalar(p.s ?? 1);
    }
  }
}
