// The floor of an arena: wet stone that mirrors the scene, takes blood, and is worn and pitted up close.
import { Color, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial } from 'three';
import { FLOOR } from '../post.ts';
import { keep, MELT, melting, KNOWN, known, see, type Rock, type Shared } from './materials.ts';
import { detailMap, HAZE, LAMPS } from './stuff.ts';

/** The strip of floor that keeps blood, from the back of the arena to the front. */
export const FIELD = { back: -170, front: 330 };

/** How dark it is under what stands or hangs over a spot. See contact.ts. */
const UNDER = /* glsl */ `
  uniform sampler2D contact; uniform mat4 contactAt;
  // how much touches the floor around here, and how much hangs over it
  vec2 under(vec3 p) {
    vec2 u = (contactAt * vec4(p, 1.)).xy, edge = smoothstep(vec2(.5), vec2(.47), abs(u - .5));
    return (1. - exp(texture2D(contact, u).rg * vec2(-5.5, -7.))) * edge.x * edge.y;
  }
  float shaded(vec3 p) { vec2 k = under(p); return (1. - .85 * k.r) * (1. - .8 * k.g); }`;

/** The same darkness for things that lie flat on the floor, such as rails: a sheet to lay just over them. */
export function shadeSheet(s: Shared, wide: number, deep: number, y: number) {
  const sheet = new Mesh(
    new PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).translate(0, y, 0),
    new ShaderMaterial({
      ...see(false),
      uniforms: { contact: s.contact, contactAt: s.contactAt },
      vertexShader: `varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }`,
      fragmentShader: `varying vec3 vAt; ${UNDER} void main() { gl_FragColor = vec4(0., 0., 0., 1. - shaded(vAt)); }`,
    }),
  );
  sheet.renderOrder = 0.3; // after the floor, before blood and glows
  return sheet;
}

/** The floor the fight happens on: wet, mirroring, and stained by whatever has bled on it. */
export function floorMaterial(
  s: Shared,
  tex: Rock,
  mirror: number,
  ripple: string,
  color: string,
  rain = 0,
  boards = false,
) {
  const m = new MeshStandardMaterial({ ...tex, color, metalness: 0, roughness: 0.8 });
  m.userData.floor = true;
  m.normalScale.set(1.1, 1.1);
  m.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, {
      ...known,
      time: s.time,
      mirrorPic: s.mirror,
      mirrorAt: s.mirrorAt,
      stains: s.stains,
      reach: s.reach,
      feet: s.feet,
      contact: s.contact,
      contactAt: s.contactAt,
      loom: s.loom,
      spill: s.spill,
      shine: { value: mirror },
      ripple: { value: new Color(ripple) },
      detail: detailMap(),
      rain: { value: rain },
      ground: s.ground,
      ...melting(s),
    });
    q.vertexShader = q.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform mat4 mirrorAt; varying vec4 vMirror; varying vec3 vAt;',
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vAt = (modelMatrix * vec4(transformed, 1.)).xyz; vMirror = mirrorAt * vec4(vAt, 1.);`,
      );
    q.fragmentShader = keep(q.fragmentShader, 0.6)
      .replace('#include <lights_fragment_begin>', `#define SOFT\n${LAMPS}`)
      .replace(
        '#include <common>',
        `#include <common>
        uniform highp sampler2DArray detail; uniform float rain;
        uniform sampler2D mirrorPic, stains; uniform float time, reach, shine, spill; uniform vec2 feet[2]; uniform vec3 ripple, loom;
        varying vec4 vMirror; varying vec3 vAt; float wet, rings, gash, flood, shade, touch; vec2 grain, drops;
        ${KNOWN}
        ${UNDER}
        ${MELT}
        uniform sampler2D ground; vec2 off; float shines;
        vec2 pool(vec2 p) { return vec2(p.x / reach * .5 + .5, (p.y - (${FIELD.back}.)) / ${FIELD.front - FIELD.back}.); }
        float deep(vec2 u) { return texture2D(stains, u).r; }
        // rings where raindrops land, one at a time in each cell
        vec2 patter(vec2 p) {
          vec2 c = floor(p), f = fract(p) - .5; float at = time * 1.6 + h2(c) * 7., age = fract(at);
          f -= (vec2(h2(c + floor(at) + 3.1), h2(c + floor(at) + 8.7)) - .5) * .5;
          float r = length(f); return f / (r + .01) * sin((r - age * .42) * 60.) * smoothstep(.07, .0, abs(r - age * .42)) * (1. - age) * smoothstep(.5, .4, r);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // what the stone looks like from up close, which the big picture has no room for
        vec4 d1 = texture(detail, vec3(vAt.xz * .0071, ${boards ? '1.' : '0.'})), d2 = texture(detail, vec3(vAt.${boards ? 'xz' : 'zx'} * .031 + .3, ${boards ? '1.' : '0.'}));
        grain = (d1.xy + d2.${boards ? 'xy' : 'yx'} - 1.) * 1.7; float high = d1.z * .55 + d2.z * .45;
        diffuseColor.rgb *= mix(.55, 1.42, high) * mix(.8, 1.15, d1.w);
        diffuseColor.a = clamp(diffuseColor.a + (.42 - high) * .9, 0., 1.);
        drops = rain > 0. ? (patter(vAt.xz * .021) + patter(vAt.xz * .034 + 5.3)) * rain : vec2(0.);
        // an ultimate turns it into something else. Whatever has bled on it is still there
        off = melted(vAt); shines = 0.;
        if (off.x > 0.) {
          vec4 other = texture2D(ground, vec2(vAt.x / reach * .5 + .5, (vAt.z - (${FLOOR.back}.)) / ${FLOOR.front - FLOOR.back}.));
          diffuseColor.rgb = mix(diffuseColor.rgb, other.rgb * mix(.8, 1.15, high), off.x); shines = other.a * off.x;
          diffuseColor.a = mix(diffuseColor.a, .45 + (.42 - high) * .5, off.x);
        }
        // spilled blood fills the low places first, and laps in over the back edge
        float low = diffuseColor.a * .5 + n2(vAt.xz * .006) * .35 + n2(vAt.xz * .021) * .15 + .3 * smoothstep(-120., -430., vAt.z);
        flood = smoothstep(.0, .05, low - 1.04 + spill * .66);
        wet = clamp(diffuseColor.a * .85 + .15, 0., 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .0, .016), flood * .94);
        wet = max(wet, flood);
        // blood lies as deep as what has fallen there, and seeps further along the joints of the stones
        vec2 su = pool(vAt.xz); vec2 in01 = step(vec2(0.), su) * step(su, vec2(1.));
        float deepness = deep(su) * in01.x * in01.y, level = deepness + (n2(vAt.xz * .11) - .5) * .06 + (diffuseColor.a - .4) * .05;
        gash = smoothstep(.17, .2, level);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.2, .0, .007), vec3(.045, .0, .003), smoothstep(.2, .9, level)), gash * .97);
        wet = max(wet, gash);
        rings = 0.;
        for (int i = 0; i < 2; i++) {
          vec2 e = vAt.xz - vec2(feet[i].x, 0.); float r = length(e);
          rings += sin(r * .17 - time * 7.) * smoothstep(170., 30., r) * smoothstep(10., 40., r) * feet[i].y;
        }
        // it is dark under whatever stands or hangs here, and darkest where it touches
        touch = under(vAt).r;
        shade = shaded(vAt);
        // someone is coming down here, from higher than that sees
        if (loom.z > 0.) shade *= 1. - loom.z * smoothstep(1., .78, length(vec2(vAt.x - loom.x, vAt.z * 1.15)) / loom.y);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = mix(mix(.82, .16, wet), .09, gash);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(grain.x, 0., grain.y, 0.)).xyz * .8);
        normal = normalize(mix(normal, nonPerturbedNormal, max(wet * .82, off.x * .7)));
        if (gash > .01) {
          // its surface curves down to the edge, like that of any drop
          vec2 e = vec2(1.6, 0.);
          vec2 slope = vec2(deep(pool(vAt.xz + e.xy)) - deep(pool(vAt.xz - e.xy)), deep(pool(vAt.xz + e.yx)) - deep(pool(vAt.xz - e.yx)));
          float rim = gash * smoothstep(.95, .25, level);
          normal = normalize(normal - (viewMatrix * vec4(slope.x, 0., slope.y, 0.)).xyz * 2.4 * rim);
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `// Wet stone smears what it mirrors, and more so up and down than sideways. Blood is smooth, and mirrors sharply.
        float thick = max(gash, flood), blur = mix(mix(3.6, 1.7, wet), .6, thick);
        vec2 broad = (texture(detail, vec3(vAt.xz * .0071, ${boards ? '1.' : '0.'}), 3.5).xy - .5) * (1. - thick) + (normal.xy - nonPerturbedNormal.xy) * .5 * gash;
        vec2 wob = broad * .06 * (1. - .85 * touch) + vec2(n2(vAt.xz * .03 + time * .4) - .5, rings * .5) * .014 * wet + drops * .02 * wet;
        vec2 mu = vMirror.xy / vMirror.w + wob, long_ = vec2(0., .011 * blur);
        vec3 seen = textureLod(mirrorPic, mu, blur).rgb * .5 + (textureLod(mirrorPic, mu + long_, blur).rgb + textureLod(mirrorPic, mu - long_, blur).rgb) * .25;
        float slant = 1. - clamp(dot(nonPerturbedNormal, geometryViewDir), 0., 1.), glance = pow(slant, 2.5);
        vec3 stone = mix(outgoingLight, seen * .8, clamp(shine * (.05 + wet * .95) * (.3 + glance), 0., .8));
        // Blood stays red in any light, and turns nearly black where it lies deep. Only its glints take on other colours
        float gleam = dot(outgoingLight, vec3(.5, .3, .2)), sunk = max(smoothstep(.2, .75, level) * gash, flood * .5);
        vec3 blood = min(gleam, .6) * mix(vec3(.95, .012, .02), vec3(.3, .0, .008), sunk) + max(outgoingLight - .6, 0.) * .7;
        blood += (seen * .55 + dot(seen, vec3(.3, .5, .2)) * vec3(.5, .06, .07)) * (.02 + .3 * pow(slant, 4.)) * mix(.5, 1., sunk);
        outgoingLight = mix(stone, blood, thick) * shade;
        outgoingLight += diffuseColor.rgb * shines * 2. * (1. - thick) + edge * off.y;
        outgoingLight += ripple * smoothstep(.6, 1., rings) * .07 * wet * (1. - thick);
        #include <opaque_fragment>`,
      )
      .replace(
        '#include <fog_fragment>',
        `${HAZE.replaceAll('vW', 'vAt')}
        if (off.x > 0.) gl_FragColor.rgb = mix(gl_FragColor.rgb, beyond(vAt), off.x * smoothstep(-150., -400., vAt.z));`,
      );
  };
  return m;
}
