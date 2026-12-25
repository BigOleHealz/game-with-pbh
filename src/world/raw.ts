// What is inside a 3D fighter, wherever they are cut: skin, fat, muscles round their bones, ribs, lungs, guts and
// brain. It is worked out for every pixel from where that is in the body at rest, so any cut shows the right things.
import { DoubleSide, MeshPhysicalMaterial, Vector3, Vector4 } from 'three';
import { NOISE, SMALL_CELLS, withNoise, withSmallCells } from '../noise.ts';
import { REAL } from '../post.ts';
import { MAX_BONES, type BodyBone } from './anatomy.ts';

/** What the material has to know about a body. Units are the model's. */
export interface Build {
  bones: readonly BodyBone[];
  /** Heights: between the legs, the lowest rib, the collar bones, the jaw, and the eyebrows. */
  crotch: number;
  waist: number;
  collar: number;
  jaw: number;
  brow: number;
  /** The middle of the head and of the chest, seen from the side. */
  headZ: number;
  chestZ: number;
}

const PARS = /* glsl */ `
  uniform vec4 boneA[${MAX_BONES}], boneB[${MAX_BONES}]; // both ends, and how thick each is. Spongy bones have a minus
  uniform vec4 heights; // crotch, waist, collar, jaw
  uniform vec3 middle; // brow, and how far forward the head and the chest are
  varying vec3 vRest, vTissue;
  ${NOISE}
  ${SMALL_CELLS}
  /** Scattered cells: how far the nearest wall is, and a number for the cell. */
  vec2 cells(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec4 own = dice(i);
    float a = dot(own.xyz - f, own.xyz - f), b = 9., id = own.w;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(x, y, z), least = max(max(g - f, f - g - 1.), 0.);
      // nothing in there can be near enough. That goes for most of them
      if (dot(least, least) >= b || x == 0 && y == 0 && z == 0) continue;
      vec4 at = dice(i + g); vec3 q = g + at.xyz - f;
      float d = dot(q, q);
      if (d < a) { b = a; a = d; id = at.w; } else if (d < b) b = d;
    }
    return vec2(sqrt(b) - sqrt(a), id);
  }`;
const COLOUR = /* glsl */ `
  float under = vTissue.x, what = vTissue.y, rough01 = vTissue.z * .5; // 0 a clean cut, .5 torn, 1 crushed
  float torn = smoothstep(.2, .5, rough01), mashed = smoothstep(.5, 1., rough01);
  float n1 = noise(vRest * 38.), n2 = noise(vRest * 120. + 9.), n4 = noise(vRest * 420.);
  float d = under + (n2 - .5) * .003 + (n1 - .5) * .005 * (1. + torn);
  vec3 col; float relief = 0., film = 0., shine = .3, bony = 0.;
  if (what < .5) {
    // muscles come in bundles, each in a pale sheath, and those are made of finer ones
    // where organs hide all of it, it isn't worked out
    bool trunk = abs(vRest.x) < .19 && vRest.y > heights.x && vRest.y < heights.z;
    vec2 big = vec2(1.), fine = vec2(1.);
    if (!(trunk && d > .029 && vRest.y >= heights.y + .012 && vRest.y <= heights.w - .02)) {
    vec3 squeezed = vRest + (vec3(n1, n2, noise(vRest * 38. + 50.)) - .5) * .012;
    big = cells(squeezed * vec3(38., 14., 38.)); fine = smallCells(squeezed * vec3(165., 60., 165.));
    }
    col = mix(vec3(.26, .008, .010), vec3(.44, .024, .022), big.y) * (.55 + .7 * fine.y) * (.8 + .4 * n4);
    col = mix(col, vec3(.42, .11, .09), smoothstep(.05, .0, fine.x) * .4);
    col = mix(col, vec3(.56, .27, .20), smoothstep(.06, .015, big.x) * (.6 - .4 * torn));
    relief = smoothstep(.0, .22, big.x) * .0028 + smoothstep(0., .25, fine.x) * .0009;
    float side = abs(vRest.x), belly = 1. - smoothstep(heights.y - .01, heights.y + .012, vRest.y + (n1 - .5) * .02);
    if (vRest.y > heights.w - .02 && side < .13) {
      // a head: skull right under the skin, and brain in it. The face is muscle, bone and hollows
      float high = smoothstep(middle.x - .035, middle.x - .005, vRest.y + (vRest.z < middle.y ? .055 : 0.));
      float wall = smoothstep(.009, .0105, d) * (1. - smoothstep(.0175, .019, d));
      vec2 fold = cells(vRest * vec3(62., 62., 50.) + n1 * 1.4);
      vec3 grey = mix(vec3(.62, .30, .27), vec3(.82, .58, .50), smoothstep(.0, .3, fold.x)) * (.8 + .3 * n2);
      float in1 = smoothstep(.019, .022, d) * high;
      col = mix(col, grey, in1);
      relief = mix(relief, smoothstep(.0, .35, fold.x) * .006, in1);
      float hollow = smoothstep(.60, .66, noise(vRest * 46. + 3.)) * (1. - high) * smoothstep(.02, .03, d);
      col = mix(col, vec3(.07, .0, .004), hollow); relief -= hollow * .006;
      bony = max(wall * max(high, .75), (1. - high) * smoothstep(.55, .58, noise(vRest * 52. + 20.)) * (1. - hollow) * smoothstep(.02, .024, d) * .9);
    } else if (trunk && vRest.y < heights.y + .012 && d > .021) {
      // coils of gut, packed into the belly behind its wall
      float in2 = smoothstep(.021, .025, d) * belly;
      vec3 g = vRest * vec3(1., 1., 1.) + (n1 - .5) * .012;
      vec2 coil = cells(g * vec3(27., 30., 27.));
      float round1 = smoothstep(.0, .42, coil.x);
      vec3 gut = mix(vec3(.46, .12, .11), vec3(.68, .31, .26), coil.y) * (.35 + .75 * round1) * (.85 + .3 * n2);
      // cut open, they are hollow
      float open = step(.55, coil.y) * smoothstep(.40, .46, coil.x) * (1. - mashed);
      gut = mix(gut, vec3(.16, .03, .018), open);
      col = mix(col, gut, in2);
      relief = mix(relief, round1 * .011 - open * .006, in2);
      shine = mix(shine, .16, in2);
    } else if (trunk && d > .012) {
      // ribs, slanting down to the front, with meat in between, and behind them lungs and a heart
      float shell = smoothstep(.012, .0135, d) * (1. - smoothstep(.0225, .024, d));
      float at = (vRest.y + side * .5 - (vRest.z - middle.z) * .28) / .043;
      float rib = smoothstep(.02, .16, cos(at * 6.2832));
      float breast = (1. - smoothstep(.014, .017, side)) * step(middle.z, vRest.z);
      bony = shell * max(rib, breast);
      float in3 = smoothstep(.026, .029, d);
      vec2 sponge = smallCells(vRest * 210.);
      vec3 lung = mix(vec3(.30, .06, .065), vec3(.62, .27, .26), smoothstep(.0, .3, sponge.x)) * (.7 + .5 * n1);
      float pipe = smoothstep(.71, .73, noise(vRest * 62. + 80.));
      lung = mix(lung, vec3(.05, .0, .004), pipe);
      vec3 h = (vRest - vec3(.018, mix(heights.y, heights.z, .42), middle.z + .02)) / vec3(.044, .055, .040);
      float beat = length(h) + (n1 - .5) * .14;
      vec3 heart = beat < .55 ? vec3(.09, .0, .006) : mix(vec3(.34, .012, .018), vec3(.52, .06, .05), n2);
      heart = mix(vec3(.78, .56, .34), heart, smoothstep(.93, .90, beat));
      float cored = smoothstep(1.02, 1., beat), gap = smoothstep(1.02, 1.03, beat) * smoothstep(1.13, 1.1, beat);
      lung = mix(mix(lung, vec3(.04, .0, .004), gap), heart, cored);
      col = mix(col, lung, in3);
      relief = mix(relief, sponge.x * .0014 - pipe * .005 + cored * .006 - (beat < .55 ? .010 : 0.) - gap * .004, in3);
    }
    // long bones, wherever they are cut through
    float marrow = 0., near = 1.;
    for (int i = 0; i < ${MAX_BONES}; i++) {
      vec3 a = boneA[i].xyz, ab = boneB[i].xyz - a, q = vRest - a;
      float t = clamp(dot(q, ab) / dot(ab, ab), 0., 1.), ra = mix(boneA[i].w, abs(boneB[i].w), t);
      float s = (length(q - ab * t) + (n2 - .5) * .0025) / ra;
      if (s > 1.35) continue;
      if (s < near || s < 1.) {
        if (s < 1.) { bony = 1.; marrow = max(marrow, 1. - smoothstep(.55, .66, s) * (boneB[i].w < 0. ? 0. : 1.)); if (boneB[i].w < 0.) marrow *= smoothstep(.86, .78, s) * .55; near = 0.; }
        else col = mix(col, vec3(.70, .50, .44), smoothstep(1.3, 1.08, s) * .8); // sinew
      }
    }
    vec3 bone = mix(vec3(.66, .54, .36), vec3(.80, .70, .50), n1) * (.8 + .25 * n4);
    float holes = marrow > 0. ? smoothstep(.0, .22, smallCells(vRest * 330.).x) : 0.;
    vec3 core = mix(vec3(.20, .02, .014), vec3(.62, .22, .14), holes);
    bone = mix(bone, core, marrow);
    // broken bone is cracked, and stained all through
    bone *= 1. - .6 * smoothstep(.035, .0, abs(noise(vRest * 85.) - .5)) * max(torn, mashed);
    col = mix(col, bone, bony * (1. - mashed * .35));
    relief = mix(relief, .0045 - marrow * .006 + holes * .001 * marrow, bony);
    // fat in little lobes under the skin, and the skin itself
    float deep = .0065 + .004 * n1;
    float lard = smoothstep(deep + .0012, deep, d) * (1. - bony);
    vec2 lobe = lard > 0. ? smallCells(vRest * 230.) : vec2(0.);
    col = mix(col, mix(vec3(.74, .45, .16), vec3(.90, .68, .34), smoothstep(.0, .3, lobe.x)) * (.85 + .2 * n2), lard * (1. - .35 * mashed));
    relief = mix(relief, .002 + smoothstep(.0, .3, lobe.x) * .0016, lard);
    col = mix(col, vec3(.62, .30, .24), smoothstep(.0030, .0022, d));
    col = mix(col, vec3(.10, .012, .014), smoothstep(.0011, .0005, under));
  } else {
    // the broken ends of bones
    float hollow = smoothstep(1.2, 1.8, what), streak = noise(vRest * vec3(300., 40., 300.));
    vec3 bone = mix(vec3(.58, .44, .28), vec3(.82, .70, .50), streak);
    col = mix(bone, mix(vec3(.24, .02, .016), vec3(.60, .20, .13), n4), hollow);
    relief = streak * .001 + n4 * hollow * .003;
    bony = 1. - hollow;
  }
  // blood runs over all of it, least over bone. The more it was mauled, the more there is
  float pool = n1 * .5 + n2 * .26 + noise(vRest * 17. + 70.) * .36 - mix(.64, .47, max(torn * .7, mashed)) - bony * .06 - relief * 9.;
  film = smoothstep(.0, .05, pool);
  float stain = smoothstep(-.16, .02, pool);
  col *= mix(vec3(1.), vec3(.74, .16, .12), stain * mix(.6, .85, mashed));
  col = mix(col, vec3(.11, .0, .003), film * mix(.88, .95, mashed));
  relief += film * .0016;
  // it is darker down between the folds
  col *= .5 + .42 * smoothstep(-.004, .006, relief);
  diffuseColor.rgb = col;`;

/** Each body has a material of its own, since their bones differ. They all share one program. */
export function rawMaterial(b: Build) {
  const m = new MeshPhysicalMaterial({
      side: DoubleSide,
      roughness: 0.4,
      // a clear wet film over whatever is below
      clearcoat: 1,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.7,
      specularIntensity: 0.55,
    }),
    ends = (k: 'a' | 'b', r: 'ra' | 'rb') =>
      Array.from({ length: MAX_BONES }, (_, i) => {
        const q = b.bones[i];
        // those that nobody has are far away
        return q
          ? new Vector4(...q[k], q[r] * (r === 'rb' && q.spongy ? -1 : 1))
          : new Vector4(9, 9 + (k === 'b' ? 1 : 0), 9, 1e-4);
      }),
    u = {
      boneA: { value: ends('a', 'ra') },
      boneB: { value: ends('b', 'rb') },
      heights: { value: new Vector4(b.crotch, b.waist, b.collar, b.jaw) },
      middle: { value: new Vector3(b.brow, b.headZ, b.chestZ) },
    };
  m.customProgramCacheKey = () => 'raw';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    withNoise(s);
    withSmallCells(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 tissue; varying vec3 vRest, vTissue;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vTissue = tissue;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', COLOUR)
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = mix(mix(shine + .2, .62, bony), .22, film);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
          // tilt the surface by how the height changes from pixel to pixel
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1), size = length(dx) / max(length(dFdx(vRest)), 1e-6);
          size = min(size, 260.);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2) * size * .85);
        }`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\nmaterial.clearcoat *= mix(.16, .06, bony) + film * .62;',
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // light that has been through the flesh comes out red, so it stands out in the dark
        float turned = 1. - clamp(dot(normal, geometryViewDir), 0., 1.);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(vec3(.30, .10, .10), vec3(.16, .13, .11), bony);
        reflectedLight.indirectSpecular += vec3(.12, .015, .02) * pow(turned, 3.) * (1. - bony);`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>\ngl_FragColor.a = ${REAL.toFixed(2)};`,
      );
  };
  return m;
}
