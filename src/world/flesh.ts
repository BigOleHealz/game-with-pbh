// The material that all innards are made of.
import { DoubleSide, MeshPhysicalMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { NOISE, SMALL_CELLS, withNoise, withSmallCells } from '../noise.ts';

/** What kinds of flesh there are. Muscle and gut run along x. */
export const TISSUE = { organ: 0, muscle: 1, lung: 2, brain: 3, gut: 4 } as const;
export type Tissue = keyof typeof TISSUE;

/** Raw flesh and bone, wet with blood. Shapes say with `rest` where on them a pixel is, however they are bent. `made`
 *  is what they are made of: how soft it is (1 is flesh, 0 bone and -1 dry stone), which tissue, and how open the place
 *  is, from 0 down in a fold to 1. */
function fleshMaterial() {
  const m = new MeshPhysicalMaterial({
    vertexColors: true,
    // narrow folds may turn a triangle over
    side: DoubleSide,
    roughness: 0.5,
    // a clear wet film over whatever is below
    clearcoat: 1,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1,
  });
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    withNoise(s);
    withSmallCells(s);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 rest, made; varying vec3 vRest, vMade;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRest = rest; vMade = made;
        #ifdef USE_BATCHING
          vRest += getIndirectIndex(gl_DrawID) * vec3(7.3, 3.1, 5.7);
        #endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest, vMade; ${NOISE} ${SMALL_CELLS}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float flesh = smoothstep(.1, .6, vMade.x), stony = step(vMade.x, -.5), deep = 1. - vMade.z;
        float n1 = noise(vRest * .15), n2 = noise(vRest * .5), n4 = noise(vRest * 1.6 + 9.);
        vec3 col = diffuseColor.rgb;
        float relief = 0., dull = .45, vein = 0.;
        if (stony > .5) {
          col *= .72 + .56 * n4;
          relief = (n2 * .9 + n4 * .5) * .35;
        } else if (flesh < .5) {
          // bone: a grain along it, pores, stains that have soaked in, and hairline cracks
          float pore = smallCells(vRest * .8).x, grain = noise(vRest * vec3(.35, 2.4, 2.4) + 3.);
          float crack = smoothstep(.022, .004, abs(noise(vRest * .24 + n2 * .3 + 60.) - .5)) * smoothstep(.45, .6, n1);
          col *= .66 + .22 * n2 + .2 * grain;
          col = mix(col, col * vec3(.74, .55, .36), smoothstep(.42, .7, noise(vRest * .21 + 17.)) * .7);
          col *= 1. - .38 * smoothstep(.16, .0, pore) * smoothstep(.4, .7, n2) - .75 * crack;
          relief = grain * .22 + n2 * .3 - crack * .5;
          dull = .58;
        } else {
          float kind = vMade.y;
          if (kind < .5) {
            // smooth, and blotched under its skin
            col *= .7 + .34 * n2 + .22 * n4;
            col = mix(col, col * vec3(.46, .36, .42), smoothstep(.46, .72, n1) * .75);
            relief = n2 * .42 + n4 * .1;
            dull = .36;
          } else if (kind < 1.5) {
            // bundles of fibres, with pale sheaths between them
            float bundle = noise(vec3(vRest.x * .07, vRest.yz * .62 + n1 * .8)), fibre = noise(vec3(vRest.x * .16, vRest.yz * 2.7 + n2 * .6));
            float sheath = smoothstep(.1, .0, abs(bundle - .5));
            col *= .36 + .62 * bundle + .62 * fibre;
            col = mix(col, vec3(.50, .30, .24), sheath * (.18 + .5 * fibre) + smoothstep(.80, .92, fibre) * .3);
            relief = abs(bundle - .5) * 2.6 + fibre * .75;
            dull = .5;
          } else if (kind < 2.5) {
            // a sponge in little lobes, grey in places
            vec2 lobe = smallCells(vRest * .34 + n2 * .12);
            col *= (.66 + .42 * lobe.y) * (.8 + .3 * n4);
            col = mix(col, col * vec3(.42, .40, .46), smoothstep(.42, .72, n1 * .65 + lobe.y * .35) * .8);
            col *= 1. - .45 * smoothstep(.16, .02, lobe.x);
            relief = smoothstep(.0, .3, lobe.x) * .55 + n4 * .22;
            dull = .52;
          } else if (kind < 3.5) {
            // winding folds with blood vessels down in them
            vec3 bent = vRest * .115 + vec3(n1, noise(vRest * .13 + 40.), noise(vRest * .13 + 80.)) * 1.5;
            float fold = abs(fract(noise(bent) * 5.) - .5) * 2.;
            float groove = smoothstep(.42, .06, fold);
            col *= .74 + .2 * n2 + .2 * n4;
            col = mix(col, vec3(.16, .022, .024), groove * .78);
            relief = smoothstep(.0, .75, fold) * 1.9 + n4 * .08;
            dull = .4;
          } else {
            // stretched skin with fine lines round it, blotched where it was handled
            col *= (.72 + .3 * n2) * (.9 + .2 * noise(vec3(vRest.x * 2.6, vRest.yz * .4)));
            // each stretch of it is another colour, from pale to nearly black
            float stretch = noise(vRest * vec3(.032, .05, .05) + 21.);
            col = mix(col, col * vec3(.50, .24, .28), smoothstep(.40, .72, stretch * .6 + n1 * .4));
            col = mix(col, col * vec3(1.05, .62, .58), smoothstep(.55, .3, stretch) * .8);
            relief = n2 * .45 + n4 * .06;
            dull = .32;
          }
          if (kind < .5 || kind > 2.5) {
            // vessels, with finer ones that branch off near them
            float big = abs(noise(vRest * .13 + n2 * .22 + 31.) - .5), fine = abs(noise(vRest * .42 + n4 * .16 + 47.) - .5);
            vein = max(smoothstep(.026, .006, big) * smoothstep(.36, .5, noise(vRest * .06 + 12.)), smoothstep(.034, .008, fine) * smoothstep(.16, .03, big) * .75);
            col = mix(col, vec3(.13, .012, .026), vein * .72);
            relief += vein * .3;
          }
        }
        // blood gathers in the folds and stains what is round them
        float bled = n1 * .5 + n2 * .28 + n4 * .13 + deep * .42 - relief * .04 - mix(.60, vMade.y > 3.5 ? .53 : .64, flesh);
        float film = smoothstep(.0, .12, bled) * (1. - stony), stained = smoothstep(-.26, .04, bled) * (1. - stony);
        col *= mix(vec3(1.), vec3(.66, .17, .13), stained * mix(.72, .5, flesh));
        col = mix(col, vec3(.105, .0, .004), film * mix(.86, .8, flesh));
        // hardly any light gets down there
        col *= 1. - .62 * deep * (1. - stony);
        diffuseColor.rgb = col;
        relief = mix(relief, relief * .4 + .3, film);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = mix(mix(dull, dull + .2, n4 * .6), .14, film) + stony * .3;',
      )
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal = nonPerturbedNormal = normalize(vNormal);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2) * .9);
        }`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        // it is wet in places, and not varnished
        material.clearcoat *= mix(mix(.10, .34, flesh * smoothstep(.62, .3, dull)), 1., film) * (1. - deep * .6) * (1. - stony);`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // light that has been through the flesh comes out red, and the edges catch it, so it stands out in the dark
        float turned = 1. - clamp(dot(normal, geometryViewDir), 0., 1.);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(vec3(.2, .17, .16), vec3(.34, .25, .23), flesh) * (1. - stony * .7);
        reflectedLight.indirectSpecular += mix(vec3(.10, .06, .05), vec3(.17, .035, .035), flesh) * pow(turned, 3.) * (1. - stony) * (1. - deep);
        reflectedLight.directDiffuse *= 1. - .45 * smoothstep(.72, 1., turned);`,
      );
  };
  return m;
}
export const flesh = fleshMaterial();
/** The same for what a scene holds up, which goes on top of anything drawn in 2D. */
export const heldFlesh = fleshMaterial();
heldFlesh.transparent = true;
