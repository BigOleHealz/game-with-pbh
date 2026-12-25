// Vesna's sword and its scabbard: real things in the scene, held in a hand and worn on a hip.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { NOISE, withNoise } from '../noise.ts';

/** From the middle of the hand that holds it, in world units: the point of the blade, the guard and the end of the hilt. */
export const POINT = 132,
  GUARD = 13,
  POMMEL = -34;

type Rgb = [number, number, number];
/** Rings of points joined into a skin. Every ring is a place, and its outline there. */
function skin(
  rings: { at: Vector3; out: [number, number][]; colour: (i: number) => Rgb; edge?: (i: number) => number }[],
) {
  const p: number[] = [],
    c: number[] = [],
    e: number[] = [],
    n = rings[0].out.length;
  const corner = (r: number, i: number) => {
    const { at, out, colour, edge } = rings[r],
      k = i % n;
    p.push(at.x + out[k][0], at.y, at.z + out[k][1]);
    c.push(...colour(k));
    e.push(edge?.(k) ?? 0);
  };
  for (let r = 0; r + 1 < rings.length; r++)
    for (let i = 0; i < n; i++)
      for (const [a, b] of [
        [r, i],
        [r, i + 1],
        [r + 1, i],
        [r + 1, i],
        [r, i + 1],
        [r + 1, i + 1],
      ])
        corner(a, b);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3));
  g.setAttribute('edge', new BufferAttribute(new Float32Array(e), 1));
  g.computeVertexNormals();
  return g;
}
const round = (n: number, x: number, z: number): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = (-i / n) * Math.PI * 2;
    return [Math.cos(a) * x, Math.sin(a) * z];
  });
/** How far the blade has bent back by then. y goes up the blade and +x is where its edge faces. */
const bend = (y: number) => -9 * (Math.max(0, y) / POINT) ** 2;
const STEEL: Rgb = [0.6, 0.66, 0.74],
  DARK: Rgb = [0.3, 0.33, 0.42];

function blade() {
  // back, the flat, the ridge, and the edge: a real one is never oval
  const line = (y: number, tall: number, k: number) => ({
    at: new Vector3(bend(y), y, 0),
    out: [
      [-tall * 0.5, 0.95 * k],
      [-tall * 0.05, 1.45 * k],
      [tall * 0.5, 0],
      [-tall * 0.05, -1.45 * k],
      [-tall * 0.5, -0.95 * k],
      [-tall * 0.58, 0],
    ] as [number, number][],
    colour: (i: number) => (i === 2 ? STEEL : DARK),
    edge: (i: number) => (i === 2 ? 1 : 0),
  });
  const rings = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    rings.push(line(GUARD + t * (POINT - 13 - GUARD), 9.6 - t * 2.2, 1 - t * 0.25));
  }
  // the point: the edge curves up to meet the back
  for (const [t, tall] of [
    [0.4, 5.6],
    [0.75, 3],
    [1, 0.05],
  ]) {
    const r = line(POINT - 13 + 13 * t, tall, 0.72 * (1 - t) + 0.02);
    r.at.x -= (7.4 - tall) * 0.5;
    rings.push(r);
  }
  return skin(rings);
}
function hilt() {
  const wrap = (y: number): Rgb => ((Math.floor((y + 60) / 5.2) & 1) === 0 ? [1, 1, 1] : [0.62, 0.62, 0.62]);
  const rings = [];
  for (let y = POMMEL + 3; y <= GUARD - 1.5; y += 1.3) {
    const bulge = 0.35 * Math.abs(Math.sin(((y + 60) / 5.2) * Math.PI)),
      t = (y - POMMEL) / (GUARD - POMMEL),
      w = 3.5 - 0.5 * Math.sin(t * Math.PI) + bulge;
    rings.push({ at: new Vector3(0, y, 0), out: round(12, w * 1.12, w * 0.86), colour: () => wrap(y) });
  }
  return skin(rings);
}
const ring = (y: number, x: number, z: number, n = 20) => ({
  at: new Vector3(0, y, 0),
  out: round(n, x, z),
  colour: (): Rgb => [1, 1, 1],
});
/** Guard, collar and pommel. */
const fittings = () =>
  skin([
    ...[
      [POMMEL - 0.6, 0.1],
      [POMMEL - 0.4, 2.8],
      [POMMEL + 0.6, 3.9],
      [POMMEL + 3.4, 4],
      [POMMEL + 3.6, 3.3],
      [GUARD - 1.8, 0.6],
      [GUARD - 1.7, 8.6],
      [GUARD - 1.2, 9.6],
      [GUARD + 0.4, 9.6],
      [GUARD + 0.9, 8.6],
      [GUARD + 1, 5],
      [GUARD + 4.4, 4.5],
    ].map(([y, r]) =>
      ring(y, r, y > GUARD - 1.75 && y < GUARD + 0.95 ? r * 0.93 : r * (y > GUARD ? 0.42 : 0.78)),
    ),
    ring(GUARD + 4.5, 0.1, 0.1),
  ]);
const scabbard = () => {
  const rings = [];
  for (let i = 0; i <= 16; i++) {
    const y = GUARD + (i / 16) * (POINT + 3 - GUARD),
      k = i === 16 ? 0.55 : 1;
    rings.push({
      at: new Vector3(bend(y), y, 0),
      out: round(14, 6.1 * k, 3.3 * k),
      colour: (): Rgb => (i < 1 || i > 14 ? [3.2, 2, 0.8] : i === 3 || i === 5 ? [6, 0.5, 0.9] : [1, 1, 1]),
    });
  }
  const end = rings[16];
  return skin([{ ...rings[0], out: round(14, 0.1, 0.1) }, ...rings, { ...end, out: round(14, 0.1, 0.1) }]);
};

let shapes:
  | { blade: BufferGeometry; hilt: BufferGeometry; fittings: BufferGeometry; scabbard: BufferGeometry }
  | undefined;

/** What a figure carries. `inHand` and `onHip` are where the hand and the hip are now. */
export interface Carried {
  object: Group;
  place(inHand: Matrix4, onHip: Matrix4): void;
  /** Colours of the player, how bloody it is from 0 to 1, and how much it burns. */
  dress(o: { glow: string; tint: string; blood: number; aura: number }): void;
  dispose(): void;
}

export class Katana implements Carried {
  readonly object = new Group();
  private sword = new Group();
  private sheath: Mesh;
  private glow = { value: new Color() };
  private blood = { value: 0 };
  private aura = { value: 0 };
  private steel = new MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.75,
    roughness: 0.2,
    envMapIntensity: 1.6,
  });
  private wrap = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  private gold = new MeshStandardMaterial({ color: '#d9a441', metalness: 0.8, roughness: 0.32 });
  private lacquer = new MeshStandardMaterial({ vertexColors: true, color: '#1b0d1c', roughness: 0.16 });

  constructor() {
    shapes ??= { blade: blade(), hilt: hilt(), fittings: fittings(), scabbard: scabbard() };
    this.steel.customProgramCacheKey = () => 'katana';
    this.steel.onBeforeCompile = (s) => {
      withNoise(s);
      Object.assign(s.uniforms, { edgeGlow: this.glow, gore: this.blood, burn: this.aura });
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float edge; varying float vEdge; varying vec3 vOwn;',
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge; vOwn = position;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform vec3 edgeGlow; uniform float gore, burn; varying float vEdge; varying vec3 vOwn; float bled;\n${NOISE}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // the pale line where the edge was hardened runs in waves
          float wave = .52 + .1 * sin(vOwn.y * .55) + .07 * sin(vOwn.y * 1.31 + 1.);
          diffuseColor.rgb = mix(diffuseColor.rgb * .75, vec3(.86, .93, 1.), smoothstep(wave - .05, wave + .04, vEdge) * .85);
          // blood gathers towards the point, and runs along the edge
          float n = noise(vec3(vOwn.y * .07, vOwn.x * .5, vOwn.z * 2.)) * .6 + noise(vec3(vOwn.y * .33, vOwn.x * .9, 4.)) * .4;
          float line = 1.02 - gore * (.34 + .34 * smoothstep(20., 120., vOwn.y));
          bled = gore > .02 ? smoothstep(line, line + .03, n) : 0.;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.42, .0, .012), vec3(.16, .0, .008), smoothstep(line + .1, line + .3, n)), bled);`,
        )
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1. - bled);')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += edgeGlow * (1. - bled * .8) * (.05 + smoothstep(.45, 1., vEdge) * (.75 + burn * 1.6) + burn * .3);`,
        );
    };
    const add = (g: BufferGeometry, m: MeshStandardMaterial, to: Group) => {
      const o = new Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      to.add(o);
      return o;
    };
    add(shapes.blade, this.steel, this.sword);
    add(shapes.hilt, this.wrap, this.sword);
    add(shapes.fittings, this.gold, this.sword);
    this.sheath = add(shapes.scabbard, this.lacquer, this.object);
    this.object.add(this.sword);
    this.sword.matrixAutoUpdate = this.sheath.matrixAutoUpdate = false;
  }
  place(inHand: Matrix4, onHip: Matrix4) {
    this.sword.matrix.copy(inHand);
    this.sheath.matrix.copy(onHip);
    this.sword.matrixWorldNeedsUpdate = this.sheath.matrixWorldNeedsUpdate = true;
  }
  dress(o: { glow: string; tint: string; blood: number; aura: number }) {
    this.glow.value.set(o.glow);
    this.wrap.color.set(o.tint);
    this.blood.value = o.blood;
    this.aura.value = o.aura;
  }
  dispose() {
    for (const m of [this.steel, this.wrap, this.gold, this.lacquer]) m.dispose();
  }
}
