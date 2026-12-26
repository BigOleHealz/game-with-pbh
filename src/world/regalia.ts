// What a god wears that no skin holds on to: a halo that turns behind the head, and a ring through the snout. Solid
// things in the scene that go wherever the head goes.
import {
  Color,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  ExtrudeGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, withNoise } from '../noise.ts';

/** What is worn on the head, while a scene has it elsewhere. */
export interface Flown {
  /** World units, with y down. */
  x: number;
  y: number;
  z: number;
  turn: Quaternion;
  /** How far it has got from the head to there, from 0 to 1. */
  k: number;
  /** How hot it is, 1 as a rule, and how bloody, from 0 to 1. */
  heat: number;
  blood: number;
}
/** Something worn on the head. */
export interface Worn {
  object: Group;
  /** `head` takes a place on the model at rest to where that is now, and `t` counts frames. */
  place(head: Matrix4, t: number, loose?: Flown | null): void;
  dress(glow: string): void;
  dispose(): void;
}
/** Where it goes on a model at rest, in the model's units. */
export interface Fitting {
  halo: { at: [number, number, number]; r: number; lean: number };
  ring: { at: [number, number, number]; r: number };
}

/** A band with fourteen rays, long and short by turns, 1 wide from its middle to the band. */
function halo(): BufferGeometry {
  const parts: BufferGeometry[] = [new TorusGeometry(1, 0.05, 12, 72), new TorusGeometry(0.88, 0.02, 8, 64)];
  for (let i = 0; i < 14; i++) {
    const long = i % 2 ? 0.46 : 0.24,
      wide = i % 2 ? 0.085 : 0.07,
      q = new Shape().moveTo(-wide, 0).lineTo(0, long).lineTo(wide, 0).closePath(),
      g = new ExtrudeGeometry(q, {
        depth: 0.02,
        bevelEnabled: true,
        bevelSize: 0.012,
        bevelThickness: 0.02,
        bevelSegments: 2,
      });
    g.translate(0, 1.03, -0.01).rotateZ((i / 14) * Math.PI * 2);
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}
let shapes: { halo: BufferGeometry; ring: BufferGeometry } | undefined;

const AT = new Vector3(),
  TURN = new Quaternion(),
  SIZE = new Vector3();

export class Regalia implements Worn {
  readonly object = new Group();
  private halo: Mesh;
  private ring: Mesh;
  private heat = { value: new Color() };
  private power = { value: 1 };
  private blood = { value: 0 };
  private gold = new MeshStandardMaterial({ color: '#e3a63a', metalness: 0.85, roughness: 0.3 });
  private lit = new MeshStandardMaterial({ color: '#e3a63a', metalness: 0.7, roughness: 0.34 });
  private fit;

  constructor(fit: Fitting) {
    this.fit = fit;
    shapes ??= { halo: halo(), ring: new TorusGeometry(1, 0.17, 14, 40) };
    this.lit.onBeforeCompile = (s) => {
      withNoise(s);
      s.uniforms.heat = this.heat;
      s.uniforms.power = this.power;
      s.uniforms.blood = this.blood;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vOwn;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vOwn; uniform vec3 heat; uniform float power, blood;\n${NOISE}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float age = noise(vOwn * 9.) * .6 + noise(vOwn * 31.) * .4;
          diffuseColor.rgb *= .55 + .7 * age;
          float wet = step(.001, blood) * smoothstep(1. - blood, 1.15 - blood, noise(vOwn * 5. + 7.) * .7 + age * .3);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .008, .012), wet);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          // white-hot at the band, and cooler towards the tips
          'totalEmissiveRadiance += heat * (.05 + .22 * smoothstep(1.3, .98, length(vOwn.xy))) * (.4 + .9 * age) * power * (1. - .8 * wet);',
        );
    };
    this.lit.customProgramCacheKey = () => 'halo';
    this.halo = new Mesh(shapes.halo, this.lit);
    this.ring = new Mesh(shapes.ring, this.gold);
    for (const m of [this.halo, this.ring]) {
      m.castShadow = m === this.ring;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      this.object.add(m);
    }
  }
  place(head: Matrix4, t: number, loose?: Flown | null) {
    const { halo, ring } = this.fit;
    this.halo.matrix
      .copy(head)
      .multiply(new Matrix4().makeTranslation(...halo.at))
      .multiply(new Matrix4().makeRotationX(halo.lean))
      .multiply(new Matrix4().makeRotationZ(t * 0.006))
      .scale(new Vector3(halo.r, halo.r, halo.r));
    this.power.value = loose?.heat ?? 1;
    this.blood.value = loose?.blood ?? 0;
    if (loose) {
      const { matrix } = this.halo;
      matrix.decompose(AT, TURN, SIZE);
      AT.lerp(new Vector3(loose.x, -loose.y, loose.z), loose.k);
      matrix.compose(AT, TURN.slerp(loose.turn, loose.k), SIZE);
    }
    // it hangs from the snout, and lags a little
    this.ring.matrix
      .copy(head)
      .multiply(new Matrix4().makeTranslation(...ring.at))
      .multiply(new Matrix4().makeRotationX(0.25 + Math.sin(t * 0.09) * 0.07))
      .multiply(new Matrix4().makeTranslation(0, -ring.r * 0.8, 0))
      .scale(new Vector3(ring.r, ring.r, ring.r));
    this.halo.matrixWorldNeedsUpdate = this.ring.matrixWorldNeedsUpdate = true;
  }
  dress(glow: string) {
    this.heat.value.set(glow);
  }
  dispose() {
    this.gold.dispose();
    this.lit.dispose();
  }
}
