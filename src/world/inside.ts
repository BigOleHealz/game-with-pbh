// The view inside a 3D fighter: for a moment there is a hole in the skin that always faces the camera, with their real
// bones in it, which break where they are hit. Scenes ask for it with Cue.inside().
import { LINKS, sway, swayed } from '../cloth.ts';
import {
  BackSide,
  Bone,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Group,
  Matrix4,
  MeshStandardMaterial,
  SkinnedMesh,
  Sphere,
  Vector3,
  Vector4,
  Skeleton,
} from 'three';
import { REAL } from '../post.ts';
import type { Rest } from './anatomy.ts';
import { NOISE, SMALL_CELLS, withNoise, withSmallCells } from '../noise.ts';
import type { Splinters } from './skeleton.ts';

/** Where the hole can be. Arms and legs are whichever is nearer to the camera. */
export type Spot = 'skull' | 'jaw' | 'neck' | 'ribs' | 'spine' | 'hips' | 'arm' | 'leg';
export interface Peek {
  spot: Spot;
  /** Ticks since it opened, until the bones break, and until it closes. */
  t: number;
  breaks: number;
  shuts: number;
  /** The way the blow goes, with y up. */
  way: Vector3;
  /** How badly they break, from 0 to 1. */
  force: number;
  /** How large the hole is, where 1 is the usual. */
  size: number;
  /** Where it is in the world, and how wide, as soon as it has been drawn once. */
  at?: Vector3;
  wide?: number;
  /** How far it has moved since it was last drawn. */
  fast?: number;
}
/** Something has eaten them down to the bones. */
export interface Gnawed {
  /** How much of them is gone, from 0 to 1. The skin goes before the meat does. */
  k: number;
  /** Ticks since the bones stopped holding together. 0 while they stand. */
  fell: number;
  /** The ribs, and what they hang from, are somewhere else. */
  ribs?: boolean;
}
/** Ticks that it takes to close. */
export const SHUT = 9;
/** What each spot is on, and how wide the hole is, in world units. */
const SPOTS: Record<Spot, [joint: string, wide: number]> = {
  skull: ['head', 30],
  jaw: ['jaw', 26],
  neck: ['neck', 27],
  ribs: ['chest', 47],
  spine: ['spine', 44],
  hips: ['pelvis', 44],
  arm: ['farm', 30],
  leg: ['shin', 36],
};
function spotAt(spot: Spot, rest: Rest, brow: number, chin: number, joint: string): Vector3 {
  if (spot === 'skull') return new Vector3(0, brow + (brow - chin) * 0.02, rest.head.z + 0.05);
  if (spot === 'jaw') return new Vector3(0, chin + 0.03, rest.head.z + 0.06);
  const at = rest[joint].clone();
  if (spot === 'ribs') at.y += 0.09;
  if (spot === 'spine') at.y += 0.05;
  return at;
}

/** For the skin: the world place of the hole, and how wide it is. 0 is shut. */
export const peekPars = /* glsl */ `
  uniform vec4 peek;
  /** How far a place, as the camera sees it, is from the edge of the hole. Below 0 is in it. */
  float toHole(vec3 at, vec3 felt) {
    vec3 c = (viewMatrix * vec4(peek.xyz, 1.)).xyz;
    // only what is in front of the bones is in the way
    if (at.z < c.z - 26.) return 99.;
    float rag = sin(felt.x * 90. + sin(felt.y * 60.) * 2.) * sin(felt.y * 80. + felt.z * 70.) + .3 * sin(felt.y * 210. + felt.x * 170.);
    return length(cross(at, normalize(c))) - peek.w * (1. + rag * .09);
  }`;
export const peekIn = /* glsl */ `
  float lip = 99.;
  if (peek.w > 0.) {
    lip = toHole(-vViewPosition, vFelt);
    if (lip < 0.) discard;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.55, .05, .04), vec3(.75, .42, .22), smoothstep(1.4, 2.6, lip)), smoothstep(5., 3.6, lip));
  }`;

/** For the skin of somebody who is in something: `sunk` is the height below which there is nothing to see. */
export const sunkPars = 'uniform float sunk;';
export const sunkIn = /* glsl */ `
  if (sunk > 0. && dot(viewMatrix[1].xyz, -vViewPosition - viewMatrix[3].xyz) < sunk) discard;`;

/** For the skin, and for the lining, which goes later: `gnaw` is how much of it has been eaten. */
export const gnawPars = /* glsl */ `
  uniform float gnaw;
  /** How long a place lasts. It goes in bites, and the ends of somebody go last. */
  float lasts(vec3 p) {
    return .12 + .5 * noise(p * 11.) + .24 * noise(p * 31. + 3.) + .14 * noise(p * 95.) - gnaw * 1.12;
  }`;
export const gnawIn = /* glsl */ `
  float left = 9.;
  if (gnaw > 0.) {
    left = lasts(vRest);
    if (left < 0.) discard;
    float grain = noise(vRest * vec3(190., 26., 190.));
    // what is under the skin, for as long as that takes to go too
    vec3 raw = mix(vec3(.16, .006, .010), vec3(.46, .035, .035), grain);
    raw = mix(raw, vec3(.62, .36, .22), smoothstep(.72, .86, noise(vRest * 60. + 9.)) * .5);
    diffuseColor.rgb = mix(diffuseColor.rgb, raw, smoothstep(.17, .13, left) * step(.001, gnaw));
  }`;

/** The far wall of the hole: the inside of the skin, lined with muscle, and with whatever lies in front of that. `parts`
 *  are heights: the lowest rib, the collar bones, the jaw and the eyebrows. */
function lining(peek: Vector4, gnaw: { value: number }, parts: Vector4, loose?: Insider['loose']) {
  const m = new MeshStandardMaterial({ side: BackSide, roughness: 0.4, envMapIntensity: 0.3 });
  m.customProgramCacheKey = () => (loose ? 'loose lining' : 'lining');
  m.onBeforeCompile = (s) => {
    withNoise(s);
    withSmallCells(s);
    s.uniforms.parts = { value: parts };
    s.uniforms.peek = { value: peek };
    s.uniforms.gnaw = gnaw;
    if (loose) s.uniforms.loose = loose;
    s.vertexShader = (loose ? sway(s.vertexShader) : s.vertexShader)
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 _part; varying vec3 vRest; varying float vWhat;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvRest = position; vWhat = _part.x; ${loose ? swayed : ''}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vRest; varying float vWhat; uniform vec4 parts;\n${NOISE}${SMALL_CELLS}${peekPars}${gnawPars}`,
      )
      .replace(
        '#include <color_fragment>',
        `// eyes, teeth and the mouth are in the way of the skull
        if (vWhat > .5) discard;
        if (gnaw > 0. && lasts(vRest) < -.16) discard;
        // an arm in front of the hole has one of its own
        if (-vViewPosition.z > (viewMatrix * vec4(peek.xyz, 1.)).z + 9. && toHole(-vViewPosition, vRest) < 0.) discard;
        float n1 = noise(vRest * 34.), n2 = noise(vRest * 110.), n3 = noise(vRest * 15. + 5.), relief;
        vec3 col;
        float inTrunk = step(abs(vRest.x), .17), high = vRest.y + (n1 - .5) * .02;
        if (high > parts.w - .02) {
          // the folds of a brain
          vec3 bent = vRest * 22. + vec3(n1, noise(vRest * 25. + 40.), noise(vRest * 25. + 80.)) * 1.5;
          float fold = abs(fract(noise(bent) * 4.5) - .5) * 2.;
          col = mix(vec3(.045, .002, .004), vec3(.30, .11, .10), smoothstep(.05, .55, fold));
          relief = smoothstep(.0, .7, fold) * .008;
        } else if (inTrunk * step(parts.x, high) * step(high, parts.y) > .5) {
          // lungs, in little lobes, and dark between them
          vec2 lobe = smallCells(vRest * 62. + n2 * .3);
          float gap = smoothstep(.05, .0, abs(n3 - .5));
          col = mix(vec3(.10, .010, .016), vec3(.29, .085, .085), n3 * .5 + lobe.y * .5) * (.45 + .6 * smoothstep(.0, .25, lobe.x));
          col = mix(col, vec3(.02, .0, .002), gap * .85);
          relief = smoothstep(.0, .3, lobe.x) * .0016 - gap * .008 + n1 * .004;
        } else {
          // bundles of muscle that run along, in pale sheaths, with fat in some of the gaps
          vec3 bent = vRest + (vec3(n1, 0., n3) - .5) * .03;
          vec2 bundle = smallCells(bent * vec3(46., 5., 46.));
          float strand = noise(bent * vec3(330., 26., 330.)), seam = smoothstep(.16, .02, bundle.x);
          col = mix(vec3(.075, .002, .004), vec3(.25, .016, .016), bundle.y * .6 + strand * .4) * (.6 + .6 * strand);
          col = mix(col, vec3(.02, .0, .002), smoothstep(.22, .10, bundle.x) * .7);
          col = mix(col, mix(vec3(.24, .10, .075), vec3(.34, .21, .085), smoothstep(.45, .7, n3)), seam * smoothstep(.35, .6, n1) * .8);
          relief = smoothstep(.0, .5, bundle.x) * .008 + strand * .0012;
        }
        // vessels that branch across all of it, and blood that has run down
        float vein = abs(noise(vRest * 24. + n2 * .35 + 31.) - .5), twig = abs(noise(vRest * 62. + n2 * .3 + 47.) - .5);
        float vessel = max(smoothstep(.035, .012, vein), smoothstep(.04, .012, twig) * smoothstep(.2, .05, vein) * .8) * smoothstep(.35, .5, n3);
        col = mix(col, mix(vec3(.23, .008, .012), vec3(.07, .012, .045), step(.5, noise(vRest * 9. + 60.))), vessel * .85);
        relief += vessel * .0022;
        float run = smoothstep(.56, .68, noise(vRest * vec3(48., 9., 48.) + 90.) * .7 + n1 * .3);
        col = mix(col, vec3(.055, .0, .002), run * .85);
        diffuseColor.rgb = col;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.46, .2, run);')
      .replace(
        '#include <normal_fragment_maps>',
        `{
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1), size = min(length(dx) / max(length(dFdx(vRest)), 1e-6), 260.);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2) * size * .5);
        }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += diffuseColor.rgb * .22;',
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>\ngl_FragColor.a = ${REAL.toFixed(2)};`,
      );
  };
  return m;
}

/** Bones, each splinter of which can fly off by itself. */
function boneMaterial(ribs = -1) {
  const u = {
      hitAt: { value: new Vector3() },
      hitWay: { value: new Vector3(1, 0, 0) },
      /** How far around it bones break, how badly, for how many ticks they have been flying, and how large they are. */
      hit: { value: new Vector4(40, 0, 0, 1) },
      /** Picked clean: 1 or 0, ticks since they came apart, and 1 without the ribs. */
      bare: { value: new Vector3() },
      /** The joint that the ribs are on. */
      ribs: { value: ribs },
    },
    m = new MeshStandardMaterial({ roughness: 0.5, envMapIntensity: 0.55 });
  m.customProgramCacheKey = () => 'splinters';
  m.onBeforeCompile = (s) => {
    withNoise(s);
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 hub, knot; uniform vec3 hitAt, hitWay, bare; uniform float ribs; uniform vec4 hit; varying vec3 vRest; varying float vSnapped, vLoose;
        vec3 dice3(vec3 p) { p = fract(p * vec3(71.31, 83.17, 97.73)); p += dot(p, p.yzx + 19.19); return fract((p.xxy + p.yzz) * p.zyx) - .5; }
        vec3 roll(vec3 v, vec3 axis, float a) { return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1. - cos(a)); }`,
      )
      .replace(
        '#include <skinnormal_vertex>',
        `#include <skinnormal_vertex>
        vec3 core = (boneMatX * vec4(hub.xyz, 1.)).xyz, luck = dice3(hub.xyz * 3.7 + 1.), spinOn = normalize(luck.yzx + .01);
        // the closer to the blow, the further they go
        float near1 = smoothstep(hit.x, hit.x * .12, distance(core, hitAt)) * step(.0001, hit.z);
        float go = near1 * hit.y * (1. - exp(-hit.z * .16)), angle = go * (luck.x + luck.y) * 9.;
        objectNormal = roll(objectNormal, spinOn, angle);
        vRest = position; vSnapped = hub.w; vLoose = near1 * hit.y;
        // whole bones, each of which tips over on its way down, and lies on its side
        vec3 whole = (boneMatX * vec4(knot.xyz, 1.)).xyz, chance = dice3(knot.xyz * 5.3 + 2.);
        float down = max(0., bare.y - (chance.x + .5) * 9.), high = max(1., whole.y - knot.w),
          lands = sqrt(high / .42), way1 = min(1., down / lands), after = max(0., down - lands),
          tipped = (way1 * way1 * 1.45 + .12 * sin(after * .5) * exp(-after * .14)) * sign(chance.y);
        vec3 tipOn = normalize(vec3(chance.z, chance.x * .25, chance.y + .02));
        if (bare.y > 0.) objectNormal = roll(objectNormal, tipOn, tipped);
        if (bare.x > .5) vSnapped *= .25;`,
      )
      .replace(
        '#include <skinning_vertex>',
        `#include <skinning_vertex>
        vec3 out1 = normalize(core - hitAt + luck * 14. + hitWay * hit.x * .35);
        transformed = core + roll(transformed - core, spinOn, angle) * hit.w
          + (out1 * (22. + 46. * (luck.z + .5)) + hitWay * 26.) * go - vec3(0., near1 * hit.z * hit.z * .012, 0.);
        if (bare.y > 0.) {
          float hop = abs(sin(after * .24)) * exp(-after * .1) * 16.;
          transformed = whole + roll(transformed - whole, tipOn, tipped);
          transformed.y += mix(0., knot.w - whole.y, way1 * way1) + hop;
          transformed.xz += chance.zx * (way1 * 120. + 26. * (1. - exp(-after * .1)));
          transformed.y = max(transformed.y, 1.5);
        }
        if (bare.z > .5 && abs(skinIndex.x - ribs) < .5) transformed = vec3(0., -900., 0.);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vRest; varying float vSnapped, vLoose; uniform vec3 hitAt, bare;\n${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `float n1 = noise(vRest * 60.), n2 = noise(vRest * 260.), grain = noise(vRest * vec3(300., 60., 300.));
        diffuseColor.rgb = mix(vec3(.40, .29, .16), vec3(.66, .54, .37), n1 * .6 + grain * .4) * (.78 + .3 * n2);
        // it gets darker towards the back of the hole
        vec3 seen = -vViewPosition;
        diffuseColor.rgb *= mix(.30, 1., max(bare.x, smoothstep(-34., 16., seen.z - (viewMatrix * vec4(hitAt, 1.)).z)));
        diffuseColor.rgb *= 1. + bare.x * .55;
        // sinew and blood cling to it, more of it where it broke
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.26, .012, .012), smoothstep(.58 - vLoose * .1, .72, noise(vRest * 38. + 7.) * .7 + n2 * .3) * .85);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.20, .008, .008), vec3(.52, .15, .09), n2), smoothstep(.2, .7, vSnapped));`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float turned = 1. - clamp(dot(normal, geometryViewDir), 0., 1.);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * .12;
        reflectedLight.indirectSpecular += vec3(.30, .05, .03) * pow(turned, 3.);`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>\ngl_FragColor.a = ${REAL.toFixed(2)};`,
      );
  };
  return { m, u };
}

/** One triangle of each material here, to get the graphics card used to them. */
export function insideSample() {
  const one = new BufferGeometry(),
    at = (name: string, size: number, of: number[]) =>
      one.setAttribute(name, new BufferAttribute(new Float32Array(of), size));
  at('position', 3, [0, 0, 0, 1, 0, 0, 0, 1, 0]);
  at('normal', 3, [0, 0, 1, 0, 0, 1, 0, 0, 1]);
  at('hub', 4, Array(12).fill(0));
  at('knot', 4, Array(12).fill(0));
  at('_part', 3, Array(9).fill(0));
  at('_looseat', 4, Array(12).fill(0));
  at('_looseby', 4, Array(12).fill(0));
  at('skinWeight', 4, [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  one.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(12), 4));
  const rig = new Skeleton([new Bone()], [new Matrix4()]),
    all = new Group();
  // the kind for loose clothes too
  const loose = { value: new Float32Array(LINKS * 12) };
  for (const m of [
    lining(new Vector4(), { value: 0 }, new Vector4()),
    lining(new Vector4(), { value: 0 }, new Vector4(), loose),
    boneMaterial().m,
  ]) {
    const o = new SkinnedMesh(one, m);
    o.bind(rig, new Matrix4());
    o.frustumCulled = false;
    all.add(o);
  }
  return all;
}

/** The middle of everything that goes along with a joint, and half of how thick that is, in world units. */
function knots({ on, position }: Splinters) {
  const out = new Float32Array(on.length * 4),
    boxes = new Map<number, Box3>(),
    at = new Vector3();
  on.forEach((j, i) => {
    let box = boxes.get(j);
    if (!box) boxes.set(j, (box = new Box3()));
    box.expandByPoint(at.fromArray(position, i * 3));
  });
  const all = new Map(
    [...boxes].map(([j, box]) => {
      const { x, y, z } = box.getSize(at);
      return [j, [...box.getCenter(new Vector3()).toArray(), Math.min(x, y, z) * 0.42 * 179]];
    }),
  );
  on.forEach((j, i) => out.set(all.get(j)!, i * 4));
  return out;
}
export function bonesGeometry(s: Splinters) {
  const g = new BufferGeometry(),
    n = s.on.length,
    on = new Uint16Array(n * 4),
    weight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    on[i * 4] = s.on[i];
    weight[i * 4] = 1;
  }
  g.setAttribute('position', new BufferAttribute(s.position, 3));
  g.setAttribute('normal', new BufferAttribute(s.normal, 3));
  g.setAttribute('hub', new BufferAttribute(s.hub, 4));
  g.setAttribute('knot', new BufferAttribute(knots(s), 4));
  g.setAttribute('skinIndex', new BufferAttribute(on, 4));
  g.setAttribute('skinWeight', new BufferAttribute(weight, 4));
  g.setIndex(new BufferAttribute(s.index, 1));
  return g;
}

/** What Inside has to know about a fighter. */
export interface Insider {
  skin: BufferGeometry;
  /** What swings their hair and clothes, for those who have any. See src/cloth.ts. */
  loose?: { value: Float32Array | undefined };
  /** Their skeleton. Making it takes a while the first time. */
  bones(): BufferGeometry;
  rest: Rest;
  joints: readonly string[];
  brow: number;
  chin: number;
}

export class Inside {
  readonly object = new Group();
  private it: Insider;
  private rig: Skeleton;
  private look: ReturnType<typeof boneMaterial>;
  private wall: MeshStandardMaterial;
  private made = false;
  /** Shared with the skin. */
  readonly peek: Vector4;
  private gnaw: { value: number };

  constructor(it: Insider, rig: Skeleton, peek: Vector4, gnaw: { value: number }) {
    this.it = it;
    this.rig = rig;
    this.peek = peek;
    this.gnaw = gnaw;
    this.look = boneMaterial(it.joints.indexOf('chest'));
    const { spine, neck } = it.rest;
    this.wall = lining(peek, gnaw, new Vector4(spine.y + 0.075, neck.y - 0.045, it.chin, it.brow), it.loose);
    this.object.visible = false;
  }
  private add(g: BufferGeometry, m: MeshStandardMaterial) {
    const o = new SkinnedMesh(g, m);
    o.bind(this.rig, new Matrix4());
    o.frustumCulled = false;
    // there is no light in there, but there has to be something to see
    o.castShadow = o.receiveShadow = false;
    o.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.object.add(o);
  }
  /** Get everything ready, so that the first time doesn't take longer. */
  make() {
    if (this.made) return;
    this.made = true;
    this.add(this.it.skin, this.wall);
    this.add(this.it.bones(), this.look.m);
  }

  /** Call this once the joints are where they belong. */
  update(p: Peek | null, eaten: Gnawed | null = null) {
    this.object.visible = !!p || !!eaten?.k;
    this.peek.w = 0;
    this.gnaw.value = eaten?.k ?? 0;
    const { bare, hit } = this.look.u;
    bare.value.set(eaten?.k ? 1 : 0, eaten?.fell ?? 0, eaten?.ribs ? 1 : 0);
    if (this.object.visible) this.make();
    if (eaten?.k) hit.value.set(1, 0, 0, 1);
    if (!p || eaten?.k) return;
    const { it, look, rig } = this,
      [name, usual] = SPOTS[p.spot],
      limb = p.spot === 'arm' || p.spot === 'leg',
      place = (joint: string) =>
        spotAt(p.spot, it.rest, it.brow, it.chin, joint).applyMatrix4(
          rig.bones[it.joints.indexOf(joint)].matrixWorld,
        ),
      at = limb ? [place(name + 'L'), place(name + 'R')].sort((a, b) => b.z - a.z)[0] : place(name),
      // some scenes blow parts of them up
      wide =
        (usual * rig.bones[it.joints.indexOf(limb ? name + 'L' : name)].matrixWorld.getMaxScaleOnAxis()) /
        179,
      open = 1 - Math.exp(-p.t * 0.42),
      // it jumps open further as they break
      jump = p.t >= p.breaks ? 0.24 * p.force * Math.exp(-(p.t - p.breaks) * 0.12) : 0,
      shut = Math.max(0, Math.min(1, (p.shuts + SHUT - p.t) / SHUT)),
      r = wide * p.size * (open + jump) * shut;
    this.peek.set(at.x, at.y, at.z, r);
    p.fast = p.at?.distanceTo(at);
    p.at = at;
    p.wide = wide * p.size;
    const { hitAt, hitWay } = look.u;
    hitAt.value.copy(at).addScaledVector(p.way, -wide * 0.25);
    hitWay.value.copy(p.way);
    hit.value.set(wide * (0.85 + 0.5 * p.force), p.force, Math.max(0, p.t - p.breaks), shut);
  }
  dispose() {
    this.look.m.dispose();
    this.wall.dispose();
  }
}
