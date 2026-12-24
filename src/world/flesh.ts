// The material that all innards are made of.
import { DoubleSide, MeshPhysicalMaterial, type WebGLProgramParametersWithUniforms } from 'three';

const NOISE3 = /* glsl */ `
  float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0, 1);
    return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y),
               mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z);
  }`;

/** Raw flesh and bone, wet with blood. Shapes say with `rest` where on them a pixel is, however they are bent, and
 *  with `soft` what they are made of: 1 is flesh, 0 bone and -1 dry stone. Severed 3D parts can use it for cuts. */
function fleshMaterial() {
  const m = new MeshPhysicalMaterial({
    vertexColors: true,
    // narrow folds may turn a triangle over
    side: DoubleSide,
    roughness: 0.5,
    // a clear wet film over whatever is below
    clearcoat: 1,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.2,
  });
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 rest; attribute float soft; varying vec3 vRest; varying float vSoft;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRest = rest; vSoft = soft;
        #ifdef USE_BATCHING
          vRest += getIndirectIndex(gl_DrawID) * vec3(7.3, 3.1, 5.7);
        #endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying float vSoft; ${NOISE3}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float flesh = smoothstep(.1, .6, vSoft), stony = step(vSoft, -.5);
        float n1 = n3(vRest * .15), n2 = n3(vRest * .5), n4 = n3(vRest * vec3(1.5, .5, 1.5));
        // thick in places, and only a stain around those
        float bled = n1 * .55 + n2 * .3 + n4 * .15 - mix(.47, .55, flesh);
        float film = smoothstep(.0, .09, bled) * (1. - stony), stained = smoothstep(-.17, .02, bled) * (1. - stony);
        float vein = smoothstep(.05, .0, abs(n3(vRest * .21 + 31.) - .5)) * flesh;
        diffuseColor.rgb *= (.72 + .56 * n4) * mix(1., mix(.6, .5, flesh), 1. - stony);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.72, .2, .17), stained * mix(.75, .5, flesh));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .004, .03), vein * .55);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .0, .006), film * mix(.95, .75, flesh));
        float relief = (n2 * .9 + n4 * .5) * mix(.35, 1., flesh) + film * .25 + vein * .3;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = mix(mix(.62, .42, flesh), .16, film) + stony * .3;',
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
        material.clearcoat *= mix(.45 + film * .55, 1., flesh) * (1. - stony);`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // light that has been through the flesh comes out red, and the edges catch it, so it stands out in the dark
        float turned = 1. - clamp(dot(normal, geometryViewDir), 0., 1.);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(vec3(.2, .17, .16), vec3(.42, .16, .16), flesh) * (1. - stony * .7);
        reflectedLight.indirectSpecular += mix(vec3(.16, .09, .08), vec3(.3, .05, .06), flesh) * pow(turned, 3.) * (1. - stony);
        reflectedLight.directDiffuse *= 1. - .45 * smoothstep(.72, 1., turned);`,
      );
  };
  return m;
}
export const flesh = fleshMaterial();
/** The same for what a scene holds up, which goes on top of anything drawn in 2D. */
export const heldFlesh = fleshMaterial();
heldFlesh.transparent = true;
