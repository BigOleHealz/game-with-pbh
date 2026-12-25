// A hole right through a 3D fighter, from front to back, which you can see what is behind them through. The skin leaves
// it out, and the wall of it is made here, from the skin's own edges, so that both move together.
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Group,
  Matrix4,
  MeshStandardMaterial,
  SkinnedMesh,
  type Skeleton,
} from 'three';
import { REAL } from '../post.ts';
import { NOISE, withNoise } from '../noise.ts';

/** For the skin: where the middle of the hole is on the model at rest, and how wide it is. 0 is none. */
export const borePars = /* glsl */ `
  uniform vec3 bore;
  float toBore(vec3 p) {
    vec2 q = p.xy - bore.xy;
    float a = atan(q.y, q.x);
    return length(q) - bore.z * (1. + .07 * sin(a * 5. + 1.) + .05 * sin(a * 11.) + .03 * sin(a * 23. + 2.));
  }`;
export const boreIn = /* glsl */ `
  float brim = 99.;
  if (bore.z > 0. && abs(vRest.x) < .235) {
    brim = toBore(vRest);
    if (brim < 0.) discard;
    // burnt cloth, then skin that has been pulled in
    float frayed = noise(vRest * 90.) * .012;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .006, .006), smoothstep(.034, .012, brim + frayed));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .02, .02), smoothstep(.013, .007, brim + frayed));
  }`;

const ROUND = 48,
  DEEP = 9;

/** The wall between the edge at the front and the edge at the back. */
function wall(skin: BufferGeometry, x: number, y: number, r: number) {
  const { position, skinIndex, skinWeight } = skin.attributes,
    near: number[] = [],
    x0: number[] = [],
    y0: number[] = [],
    z0: number[] = [];
  for (let i = 0; i < position.count; i++)
    if (Math.abs(Math.hypot(position.getX(i) - x, position.getY(i) - y) - r) < r * 0.5) {
      near.push(i);
      x0.push(position.getX(i));
      y0.push(position.getY(i));
      z0.push(position.getZ(i));
    }
  const pos: number[] = [],
    on: number[] = [],
    by: number[] = [],
    way: number[] = [],
    ix: number[] = [];
  for (let j = 0; j <= ROUND; j++) {
    const a = ((j % ROUND) / ROUND) * Math.PI * 2,
      wide = r * (1 + 0.07 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 11) + 0.03 * Math.sin(a * 23 + 2)),
      px = x + Math.cos(a) * wide,
      py = y + Math.sin(a) * wide,
      // the skin furthest forward and furthest back there
      end = (s: number) => {
        let best = near[0],
          score = -1e9;
        for (let i = 0; i < near.length; i++) {
          const q = z0[i] * s - Math.sqrt((x0[i] - px) ** 2 + (y0[i] - py) ** 2) * 5;
          if (q > score) {
            best = near[i];
            score = q;
          }
        }
        return best;
      },
      [front, back] = [end(1), end(-1)];
    for (let i = 0; i <= DEEP; i++) {
      const k = i / DEEP,
        side = k < 0.5 ? front : back;
      // it bulges a little on the way
      const s = 1 + 0.1 * Math.sin(k * Math.PI) * Math.sin(a * 4 + k * 6);
      pos.push(
        x + Math.cos(a) * wide * s,
        y + Math.sin(a) * wide * s,
        position.getZ(front) + (position.getZ(back) - position.getZ(front)) * k,
      );
      way.push(Math.cos(a), Math.sin(a), k);
      for (let n = 0; n < 4; n++) {
        on.push(skinIndex.getComponent(side, n));
        by.push(skinWeight.getComponent(side, n));
      }
      if (j < ROUND && i < DEEP) {
        const o = j * (DEEP + 1) + i;
        ix.push(o, o + DEEP + 1, o + 1, o + 1, o + DEEP + 1, o + DEEP + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('way', new BufferAttribute(new Float32Array(way), 3));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(on), 4));
  g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(by), 4));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** Wet meat in layers, with the ends of whatever the hole went through. */
function meat() {
  const m = new MeshStandardMaterial({ side: BackSide, roughness: 0.28, envMapIntensity: 0.6 });
  m.customProgramCacheKey = () => 'bore';
  m.onBeforeCompile = (s) => {
    withNoise(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 way; varying vec3 vWay, vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWay = way; vRest = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWay, vRest;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `float k = vWay.z, clump = noise(vRest * 62.), fine = noise(vRest * 240.), string = noise(vec3(vRest.xy * 210., vRest.z * 30.));
        diffuseColor.rgb = mix(vec3(.16, .006, .010), vec3(.52, .045, .045), clump * .6 + string * .4);
        // fat under the skin at both ends
        float rind = min(k, 1. - k);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66, .42, .22) * (.7 + .5 * fine), smoothstep(.10, .06, rind + (clump - .5) * .05));
        // the spine above and below, towards the back, and a few ribs at the sides
        float up = abs(vWay.y), bone = smoothstep(.93, .95, up) * step(.52, k) * step(k, .86);
        bone = max(bone, step(.72, abs(vWay.x)) * step(length(vec2(fract(k * 4. + .2) - .5, (fract(vWay.y * 2.3) - .5) * 1.6)), .26) * step(.12, rind));
        vec3 marrow = mix(vec3(.80, .70, .50), vec3(.42, .05, .04), smoothstep(.45, .7, fine * .6 + clump * .4));
        diffuseColor.rgb = mix(diffuseColor.rgb, marrow, bone);
        diffuseColor.rgb *= .55 + .45 * smoothstep(.0, .3, abs(k - .5) + .12);`,
      )
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += diffuseColor.rgb * .2;',
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>\ngl_FragColor.a = ${REAL.toFixed(2)};`,
      );
  };
  return m;
}

/** The walls made so far, by the skin that they are in. */
const walls = new WeakMap<BufferGeometry, BufferGeometry>();
let flesh: MeshStandardMaterial | undefined;

/** Everything is made before the fight, and World.warm prepares the material. Left until the hole opens, the first one
 *  would stop the game for up to half a second, and each one after it for a frame. */
export class Bore {
  readonly object = new Group();
  private size: number;

  constructor(skin: BufferGeometry, rig: Skeleton, middle: [number, number], size: number) {
    this.size = size;
    this.object.visible = false;
    let g = walls.get(skin);
    if (!g) walls.set(skin, (g = wall(skin, ...middle, size)));
    const m = new SkinnedMesh(g, (flesh ??= meat()));
    m.bind(rig, new Matrix4());
    m.frustumCulled = false;
    this.object.add(m);
  }
  /** Open it, or not. Returns how wide it is. */
  open(on: boolean) {
    this.object.visible = on;
    return on ? this.size : 0;
  }
}
