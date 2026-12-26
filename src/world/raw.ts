// What is inside a 3D fighter, wherever they are cut: skin, fat, muscles round their bones, ribs, lungs, guts and
// brain. It is worked out for every pixel from where that is in the body at rest, so any cut shows the right things.
import { DoubleSide, MeshPhysicalMaterial, Vector4 } from 'three';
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
  /** How wide the neck is in a scarf, if there is one. Then what hangs down the back is hair. */
  scarf?: number;
}

const PARS = /* glsl */ `
  uniform vec4 boneA[${MAX_BONES}], boneB[${MAX_BONES}]; // both ends, and how thick each is. Spongy bones have a minus
  uniform vec4 heights; // crotch, waist, collar, jaw
  uniform vec4 middle; // brow, how far forward the head and the chest are, and how wide the neck is in a scarf
  varying vec3 vRest, vTissue;
  ${NOISE}
  ${SMALL_CELLS}
  /** Scattered cells: how far the nearest wall is, a number for the cell, and how far its middle is. */
  vec3 cells(vec3 p) {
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
    return vec3(sqrt(b) - sqrt(a), id, sqrt(a));
  }`;
const COLOUR = /* glsl */ `
  float under = vTissue.x, what = vTissue.y, rough01 = vTissue.z * .5; // 0 a clean cut, .5 torn, 1 crushed
  float torn = smoothstep(.2, .5, rough01), mashed = smoothstep(.5, 1., rough01);
  float n1 = noise(vRest * 38.), n2 = noise(vRest * 120. + 9.), n4 = noise(vRest * 420.);
  float d = under + (n2 - .5) * .003 + (n1 - .5) * .005 * (1. + torn);
  vec3 col; float relief = 0., film = 0., shine = .3, bony = 0.;
  if (what < .5) {
    // long bones, wherever they are cut through. Muscles run along whichever is nearest
    float marrow = 0., near = 9., sinew = 0., ring = 9., cord = 9.; vec3 along = vec3(0., 1., 0.);
    for (int i = 0; i < ${MAX_BONES}; i++) {
      vec3 a = boneA[i].xyz, ab = boneB[i].xyz - a, q = vRest - a;
      float len = dot(ab, ab), t = clamp(dot(q, ab) / len, 0., 1.), ra = mix(boneA[i].w, abs(boneB[i].w), t);
      vec3 off = q - ab * t;
      float s = (length(off) + (n2 - .5) * .0025) / ra;
      if (s > 7.) continue;
      vec3 way = ab / sqrt(len);
      if (s < near) { near = s; along = way; }
      if (boneB[i].w < 0.) {
        // the back has a cord in it
        cord = min(cord, length(off + vec3(0., 0., ra * .72)) / ra);
        if (s < 1.) { bony = 1.; marrow = max(marrow, smoothstep(.86, .78, s) * .55); }
      } else {
        if (s < 1.) { bony = 1.; marrow = max(marrow, 1. - smoothstep(.55, .66, s)); }
        // an artery and a vein go along with it
        vec3 beside = normalize(cross(way, vec3(.25, .2, 1.)));
        ring = min(ring, length(off - beside * ra * 2.1) / (ra * .42));
        ring = min(ring, length((off - beside * ra * 1.7 - cross(way, beside) * ra * .9) * vec3(1., 1., 1.5)) / (ra * .4));
      }
      sinew = max(sinew, smoothstep(1.34, 1.06, s));
    }
    // whole muscles, each in a pale sheath with fat in the corners, are made of bundles, and those of threads
    // where organs hide all of it, it isn't worked out
    bool trunk = abs(vRest.x) < .19 && vRest.y > heights.x && vRest.y < heights.z;
    vec3 big = vec3(1.); vec2 fine = vec2(1.); float thread = .5;
    if (!(trunk && d > .029 && vRest.y >= heights.y + .012 && vRest.y <= heights.w - .02)) {
      vec3 bent = vRest + (vec3(noise(vRest * 13.), noise(vRest * 13. + 30.), noise(vRest * 13. + 60.)) - .5) * .05 + (vec3(n1, n2, n4) - .5) * .006;
      vec3 squeezed = bent - along * dot(bent, along) * .8;
      big = cells(squeezed * 25.); fine = smallCells(squeezed * 105.);
      thread = noise(squeezed * 330.);
    }
    float sheath = .03 + .10 * smoothstep(.45, .8, n1);
    col = mix(vec3(.20, .006, .009), vec3(.47, .030, .024), big.y) * (.72 + .4 * fine.y) * (.62 + .7 * thread);
    col = mix(col, col * .45, smoothstep(.10, .0, fine.x) * (.45 + .4 * torn));
    // marbled here and there
    col = mix(col, vec3(.60, .30, .20), smoothstep(.70, .80, noise(vRest * vec3(70., 70., 70.) + fine.y * 3.)) * .5 * (1. - mashed));
    col = mix(col, mix(vec3(.55, .30, .24), vec3(.74, .52, .26), smoothstep(.4, .7, n1)), smoothstep(sheath, sheath * .4, big.x) * (.8 - .5 * torn));
    relief = smoothstep(.0, .24, big.x) * mix(.0024, .0065, torn) + smoothstep(0., .25, fine.x) * mix(.0005, .0022, torn) + thread * .0008;
    col = mix(col, vec3(.70, .52, .44) * (.75 + .4 * thread), sinew * .8);
    float side = abs(vRest.x), belly = 1. - smoothstep(heights.y - .01, heights.y + .012, vRest.y + (n1 - .5) * .02);
    if (vRest.y > heights.w - .02 && side < .13) {
      // a head: skull right under the skin, and brain in it. The face is muscle, bone and hollows
      float high = smoothstep(middle.x - .035, middle.x - .005, vRest.y + (vRest.z < middle.y ? .055 : 0.));
      float wall = smoothstep(.009, .0105, d) * (1. - smoothstep(.0175, .019, d));
      // a winding grey ribbon round white matter
      vec3 bent1 = vRest * 21. + vec3(n1, noise(vRest * 24. + 40.), noise(vRest * 24. + 80.)) * 1.5;
      float fold = abs(fract(noise(bent1) * 4.5) - .5) * 2.;
      vec3 grey = mix(mix(vec3(.18, .02, .022), vec3(.56, .28, .25), smoothstep(.06, .20, fold)), vec3(.68, .46, .38), smoothstep(.42, .60, fold)) * (.8 + .3 * n2);
      float in1 = smoothstep(.019, .022, d) * high;
      col = mix(col, grey, in1);
      relief = mix(relief, smoothstep(.0, .35, fold) * .005, in1);
      float hollow = smoothstep(.60, .66, noise(vRest * 46. + 3.)) * (1. - high) * smoothstep(.02, .03, d);
      col = mix(col, vec3(.07, .0, .004), hollow); relief -= hollow * .006;
      bony = max(wall * max(high, .75), (1. - high) * smoothstep(.55, .58, noise(vRest * 52. + 20.)) * (1. - hollow) * smoothstep(.02, .024, d) * .9);
    } else if (trunk && vRest.y < heights.y + .012 && d > .021) {
      // coils of gut, packed into the belly behind its wall
      float in2 = smoothstep(.021, .025, d) * belly;
      vec3 g = vRest + (vec3(noise(vRest * 21.), noise(vRest * 21. + 40.), n1) - .5) * .026;
      vec3 coil = cells(g * vec3(26., 22., 26.));
      // round, whatever is next to them, with fat and dark gaps where they don't meet
      float bulge = min(coil.x * 1.5, (.60 - coil.z) * 1.6), round1 = smoothstep(.0, .5, bulge);
      vec3 gut = mix(vec3(.50, .15, .13), vec3(.72, .40, .32), coil.y) * (.55 + .5 * round1) * (.85 + .3 * n2);
      gut = mix(gut, vec3(.40, .02, .025), smoothstep(.06, .0, abs(noise(g * 75.) - .5)) * .5);
      vec3 between = mix(vec3(.10, .004, .006), vec3(.70, .47, .17) * (.7 + .5 * n2), smoothstep(.48, .60, n1));
      gut = mix(between, gut, smoothstep(.02, .09, bulge));
      // cut open, they are hollow: a pale wall, a frill, and what was in there
      float hole = coil.z + (n2 - .5) * .16 + (n1 - .5) * .12, slit = step(.42, coil.y) * (1. - mashed);
      float wall2 = smoothstep(.40, .37, hole) * slit, open = smoothstep(.27, .22, hole) * slit;
      gut = mix(gut, vec3(.80, .50, .42), wall2 * .75);
      gut = mix(gut, mix(vec3(.10, .008, .008), vec3(.20, .11, .03), step(.75, coil.y)), open);
      col = mix(col, gut, in2);
      relief = mix(relief, round1 * .010 + wall2 * .002 - open * .009, in2);
      shine = mix(shine, .16, in2);
    } else if (trunk && d > .012) {
      // ribs, slanting down to the front, with meat in between, and behind them lungs and a heart
      float shell = smoothstep(.012, .0135, d) * (1. - smoothstep(.0225, .024, d));
      float at = (vRest.y + side * .5 - (vRest.z - middle.z) * .28) / .043;
      float rib = smoothstep(.02, .16, cos(at * 6.2832));
      float breast = (1. - smoothstep(.014, .017, side)) * step(middle.z, vRest.z);
      bony = shell * max(rib, breast);
      float in3 = smoothstep(.026, .029, d);
      // lungs are fine sponge, darker in patches, with pale pipes and dark vessels through it, and split into lobes
      vec2 sponge = smallCells(vRest * 420.);
      float patch1 = noise(vRest * 19. + 11.), froth = noise(vRest * 260.);
      vec3 lung = mix(vec3(.22, .018, .024), vec3(.60, .24, .22), smoothstep(.30, .72, patch1 * .7 + n1 * .3)) * (.62 + .45 * froth + .25 * smoothstep(.0, .25, sponge.x));
      vec3 twig = cells((vRest + (vec3(n1, patch1, n2) - .5) * .012) * vec3(24., 19., 24.) + 5.);
      float bore = .10 + .16 * fract(twig.y * 7.), tube = twig.z + (n2 - .5) * .05, airy = step(.5, twig.y);
      float pipe = smoothstep(bore, bore - .03, tube), rim = smoothstep(bore + .10, bore + .06, tube) * (1. - pipe);
      lung = mix(lung, mix(vec3(.34, .03, .04), vec3(.80, .60, .52), airy), rim * .85);
      lung = mix(lung, mix(vec3(.13, .0, .006), vec3(.045, .002, .004), airy), pipe);
      float split = smoothstep(.022, .0, abs(vRest.y * .8 + (vRest.z - middle.z) * .7 - mix(heights.y, heights.z, .47) * .8 + (patch1 - .5) * .05) - .001);
      lung = mix(lung, vec3(.06, .002, .004), split * .8);
      // the heart: thick on one side, thin on the other, and ragged within
      vec3 h = (vRest - vec3(.018, mix(heights.y, heights.z, .42), middle.z + .02)) / vec3(.046, .056, .042);
      float beat = length(h) + (patch1 - .5) * .30 + (n1 - .5) * .10;
      // the chambers curl round each other, and cords run across them
      vec3 k = h + (vec3(patch1, n1, noise(vRest * 27.)) - .5) * .7;
      vec3 inL = (k - vec3(.16 + .5 * k.z * k.z, .02, -.05)) / vec3(.24, .62, .58);
      float room = length(inL) + (n1 - .5) * .7 + (n2 - .5) * .3, empty1 = smoothstep(1., .88, room);
      vec3 heart = mix(vec3(.15, .005, .009), vec3(.36, .028, .024), noise(vRest * vec3(150., 60., 150.))) * (.8 + .4 * n4);
      heart = mix(heart, vec3(.46, .16, .12), smoothstep(1.2, 1.0, room) * .4 * n2);
      heart = mix(heart, vec3(.055, .0, .004), empty1);
      heart = mix(heart, vec3(.76, .54, .26) * (.75 + .4 * n2), smoothstep(.80, .90, beat) * smoothstep(.42, .55, patch1 * .5 + n1 * .5));
      float cored = smoothstep(1.02, 1., beat), gap = smoothstep(.99, 1.02, beat) * smoothstep(1.12, 1.04, beat);
      lung = mix(mix(lung, vec3(.05, .0, .004), gap * smoothstep(.35, .65, patch1) * .8), heart, cored);
      col = mix(col, lung, in3);
      relief = mix(relief, froth * .0009 + (rim * .0015 - pipe * .006 - split * .004) * (1. - cored) + cored * (.005 - empty1 * .012) - gap * .003, in3);
    }
    // cut vessels stand open, with a pale edge, and the cord of the back is white
    if (bony < .5) {
      float tube1 = smoothstep(1.05, .95, ring);
      col = mix(col, mix(vec3(.05, .0, .003), vec3(.74, .42, .36), smoothstep(.55, .68, ring)), tube1);
      relief = mix(relief, .004 - .008 * smoothstep(.68, .55, ring), tube1);
    }
    vec3 bone = mix(vec3(.66, .54, .36), vec3(.80, .70, .50), n1) * (.8 + .25 * n4);
    float holes = marrow > 0. ? smoothstep(.0, .22, smallCells(vRest * 330.).x) : 0.;
    vec3 core = mix(vec3(.20, .02, .014), vec3(.62, .22, .14), holes);
    bone = mix(bone, core, marrow);
    // broken bone is cracked, and stained all through
    bone *= 1. - .6 * smoothstep(.035, .0, abs(noise(vRest * 85.) - .5)) * max(torn, mashed);
    col = mix(col, bone, bony * (1. - mashed * .35));
    relief = mix(relief, .0045 - marrow * .006 + holes * .001 * marrow, bony);
    float canal = smoothstep(.40, .36, cord);
    col = mix(col, mix(vec3(.10, .004, .008), vec3(.86, .74, .62), smoothstep(.27, .23, cord)), canal);
    relief = mix(relief, .001 + .003 * smoothstep(.27, .20, cord), canal);
    // fat in little lobes under the skin, and the skin itself
    float deep = .0045 + .0085 * noise(vRest * 24. + 90.) * (.6 + .8 * n1);
    float lard = smoothstep(deep + .0012, deep, d) * (1. - bony);
    // whatever was in a body that has burst has gone, and left a dark hollow
    float gutted = trunk ? mashed * smoothstep(.030, .075, d + (n1 - .5) * .03) * (1. - bony) : 0.;
    col *= 1. - .72 * gutted;
    vec2 lobe = lard > 0. ? smallCells(vRest * 230.) : vec2(0.);
    col = mix(col, mix(vec3(.74, .45, .16), vec3(.90, .68, .34), smoothstep(.0, .3, lobe.x)) * (.85 + .2 * n2), lard * (1. - .35 * mashed));
    relief = mix(relief, .002 + smoothstep(.0, .3, lobe.x) * .0016, lard);
    col = mix(col, vec3(.62, .30, .24), smoothstep(.0030, .0022, d));
    col = mix(col, vec3(.10, .012, .014), smoothstep(.0011, .0005, under));
    if (middle.w > 0.) {
      float tress = step(vRest.z, -.128), scarf = step(middle.w, length(vRest.xz + vec2(0., .02))) * step(heights.z, vRest.y) * step(vRest.y, heights.w + .01) * (1. - tress);
      if (tress + scarf > 0.) {
        // folds of cloth, and hair packed together, both soaked
        float layer = noise(vec3(vRest.x, vRest.y * .4, vRest.z) * 90. + n1 * 2.), hair1 = noise(vRest * vec3(620., 60., 620.));
        col = mix(mix(vec3(.12, .003, .008), vec3(.46, .015, .035), smoothstep(.3, .7, layer)), mix(vec3(.16, .12, .13), vec3(.66, .60, .62), hair1), tress);
        relief = mix(layer * .006, hair1 * .002, tress);
        bony = 0.; shine = .5;
      }
    }
  } else {
    // the broken ends of bones
    float hollow = smoothstep(1.2, 1.8, what), streak = noise(vRest * vec3(300., 40., 300.));
    vec3 bone = mix(vec3(.58, .44, .28), vec3(.82, .70, .50), streak);
    col = mix(bone, mix(vec3(.24, .02, .016), vec3(.60, .20, .13), n4), hollow);
    relief = streak * .001 + n4 * hollow * .003;
    bony = 1. - hollow;
  }
  // blood runs over all of it, least over bone. The more it was mauled, the more there is
  float pool = n1 * .5 + n2 * .26 + noise(vRest * 13. + 70.) * .5 - mix(.72, .58, max(torn * .7, mashed)) - bony * .06 - relief * 9.;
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
      middle: { value: new Vector4(b.brow, b.headZ, b.chestZ, b.scarf ?? 0) },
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
