// What the scenery is made of up close: stone, wood, bone, metal, hide and meat, worn, dirty, wet and bloody.
// Shapes say with `mat` what each of their parts is, so one material can draw a whole prop.
import {
  Color,
  DataArrayTexture,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshLambertMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  type BufferGeometry,
  type MeshStandardMaterialParameters,
  type Texture,
} from 'three';
import { REAL } from '../post.ts';
import { MELT, melting, KNOWN, known, rand, SCENERY, type Shared } from './materials.ts';

/** `wood` has its grain along y, `plank` along x. `lacquer` and `beam` are the same with paint that flakes off.
 *  `cloth` is coarse, for ropes and rags, and `linen` is woven. */
export const STUFF = [
  'stone',
  'wood',
  'plank',
  'lacquer',
  'beam',
  'bone',
  'steel',
  'iron',
  'paint',
  'hide',
  'meat',
  'cloth',
  'linen',
] as const;
export type Kind = (typeof STUFF)[number];

/** Which picture of the detail below, roughness, metal, how many units one picture covers, how deep its bumps are,
 *  the colour that shows where the surface has worn off, and how much of it has. */
const LOOKS: Record<
  Kind,
  [layer: number, rough: number, metal: number, size: number, deep: number, under: string, worn: number]
> = {
  stone: [0, 0.82, 0, 150, 1.5, '#241d22', 0.4],
  wood: [1, 0.72, 0, 130, 1.1, '#1a0f0a', 0.35],
  plank: [1, 0.72, 0, 130, 1.1, '#1a0f0a', 0.35],
  lacquer: [1, 0.34, 0, 150, 0.8, '#2b1a12', 0.42],
  beam: [1, 0.34, 0, 150, 0.8, '#2b1a12', 0.42],
  bone: [2, 0.56, 0, 74, 0.8, '#3a2413', 0.42],
  steel: [3, 0.27, 0.92, 120, 0.5, '#4a2413', 0.27],
  iron: [3, 0.6, 0.7, 110, 1.1, '#5c2a12', 0.5],
  paint: [3, 0.36, 0.12, 140, 0.6, '#43261a', 0.27],
  hide: [4, 0.42, 0, 54, 0.75, '#7a2733', 0.34],
  meat: [5, 0.22, 0, 60, 1.1, '#d39c86', 0.27],
  cloth: [1, 0.92, 0, 34, 0.7, '#6d5a4a', 0.36],
  linen: [6, 0.94, 0, 52, 0.9, '#4b3a30', 0.2],
};

const SIZE = 512;
/** Smooth noise that repeats, with its own number of cells each way. About 0 to 1. */
function noise(nx: number, ny: number, octaves: number, seed: number) {
  const out = new Float32Array(SIZE * SIZE);
  let amp = 0.5;
  for (let o = 0; o < octaves && nx <= SIZE && ny <= SIZE; o++, nx *= 2, ny *= 2, amp /= 2) {
    const g = Float32Array.from({ length: nx * ny }, (_, i) => rand(i + seed + o * 1000.3)),
      cols = Array.from({ length: SIZE }, (_, x) => {
        const u = (x / SIZE) * nx,
          a = Math.floor(u),
          f = u - a;
        return [a, (a + 1) % nx, f * f * (3 - 2 * f)];
      });
    for (let y = 0, i = 0; y < SIZE; y++) {
      const v = (y / SIZE) * ny,
        r = Math.floor(v),
        f = v - r,
        s = f * f * (3 - 2 * f),
        a = r * nx,
        b = ((r + 1) % ny) * nx;
      for (let x = 0; x < SIZE; x++, i++) {
        const [c, d, t] = cols[x],
          p = g[a + c] + (g[a + d] - g[a + c]) * t,
          q = g[b + c] + (g[b + d] - g[b + c]) * t;
        out[i] += amp * (p + (q - p) * s);
      }
    }
  }
  return out;
}
/** How far the second nearest of n x n scattered points is beyond the nearest, in cells: 0 along the creases between
 *  them. And how far the nearest is. */
function cells(n: number, seed: number) {
  const gap = new Float32Array(SIZE * SIZE),
    near = new Float32Array(SIZE * SIZE),
    px = Float32Array.from({ length: n * n }, (_, i) => rand(i + seed)),
    py = Float32Array.from({ length: n * n }, (_, i) => rand(i + seed + 500));
  for (let y = 0, i = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++, i++) {
      const u = (x / SIZE) * n,
        v = (y / SIZE) * n,
        cx = Math.floor(u),
        cy = Math.floor(v);
      let a = 9,
        b = 9;
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const q = ((cx + k + n) % n) + ((cy + j + n) % n) * n,
            d = Math.hypot(cx + k + px[q] - u, cy + j + py[q] - v);
          if (d < a) [a, b] = [d, a];
          else if (d < b) b = d;
        }
      gap[i] = b - a;
      near[i] = a;
    }
  return { gap, near };
}

let made: DataArrayTexture | undefined;
/** Tiles of close-up detail. Red and green tilt the surface, blue is its height and alpha where it wears first. */
function detail(): DataArrayTexture {
  if (made) return made;
  const line = (v: number, k: number) => Math.min(1, Math.abs(v - 0.5) * k),
    big = noise(4, 4, 6, 1),
    mid = noise(9, 9, 5, 77),
    fine = noise(40, 40, 4, 31),
    grain = noise(48, 3, 4, 12),
    fibre = noise(128, 6, 3, 9),
    split = noise(18, 2, 3, 55),
    brush = noise(5, 128, 2, 21),
    wear = noise(5, 5, 6, 140),
    pores = cells(30, 3),
    pits = cells(15, 8),
    pleats = cells(20, 60);
  const layers: [deep: number, height: (i: number) => number][] = [
    // stone: broken faces, pits, and cracks that run between them
    [
      10,
      (i) =>
        big[i] * 0.75 +
        fine[i] * 0.22 +
        line(mid[i], 22) * 0.16 -
        Math.max(0, 0.22 - pits.near[i]) * 0.55 -
        0.12,
    ],
    // wood: ridges of grain, with splits along them
    [7, (i) => grain[i] * 0.6 + fibre[i] * 0.3 + line(split[i], 30) * 0.18],
    // bone: smooth, with pores and hairline cracks
    [8, (i) => 0.25 + big[i] * 0.42 + Math.min(0.2, pores.near[i]) * 0.9 + line(mid[i], 40) * 0.12],
    // metal: scratched, with dents
    [5, (i) => 0.3 + big[i] * 0.34 + brush[i] * 0.14 + fine[i] * 0.12 + line(split[i], 60) * 0.08],
    // hide: creased and bristly
    [
      6,
      (i) => Math.min(1, pleats.gap[i] * 2.2) * 0.34 + Math.min(1, pores.gap[i] * 2.4) * 0.22 + mid[i] * 0.4,
    ],
    // meat: bundles of fibres
    [8, (i) => grain[i] * 0.62 + big[i] * 0.3 + line(split[i], 16) * 0.14],
    // linen: threads that go over and under each other, some thicker, and creases
    [
      5,
      (i) => {
        const x = (i % SIZE) / SIZE,
          y = Math.floor(i / SIZE) / SIZE,
          a = Math.abs(Math.sin(x * Math.PI * 64)),
          b = Math.abs(Math.sin(y * Math.PI * 64)),
          over = (Math.floor(x * 64) + Math.floor(y * 64)) % 2;
        return (over ? a * 0.7 + b * 0.3 : b * 0.7 + a * 0.3) * 0.3 + mid[i] * 0.3 + big[i] * 0.34;
      },
    ],
  ];
  const data = new Uint8Array(SIZE * SIZE * 4 * layers.length),
    h = new Float32Array(SIZE * SIZE),
    m = SIZE - 1;
  layers.forEach(([deep, height], k) => {
    for (let i = 0; i < h.length; i++) h[i] = height(i);
    for (let y = 0, i = 0, o = k * SIZE * SIZE * 4; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++, i++, o += 4) {
        const row = y * SIZE;
        data[o] = Math.max(
          0,
          Math.min(255, 127.5 + (h[row + ((x - 1) & m)] - h[row + ((x + 1) & m)]) * deep * 127),
        );
        data[o + 1] = Math.max(
          0,
          Math.min(255, 127.5 + (h[((y - 1) & m) * SIZE + x] - h[((y + 1) & m) * SIZE + x]) * deep * 127),
        );
        data[o + 2] = Math.max(0, Math.min(255, h[i] * 255));
        data[o + 3] = Math.max(0, Math.min(255, wear[i] * 255));
      }
  });
  made = new DataArrayTexture(data, SIZE, SIZE, layers.length);
  made.format = RGBAFormat;
  made.wrapS = made.wrapT = RepeatWrapping;
  made.minFilter = LinearMipmapLinearFilter;
  made.magFilter = LinearFilter;
  made.generateMipmaps = true;
  made.anisotropy = 4;
  made.needsUpdate = true;
  return made;
}
export const detailMap = (): { value: Texture } => ({ value: detail() });

/** Say what a plain shape is made of. Its picture coordinates are only kept if asked for. */
export function of(g: BufferGeometry, kind: Kind, color: string, blood = 0, uv = false) {
  const n = g.attributes.position.count,
    c = new Color(color),
    k = STUFF.indexOf(kind),
    col = new Float32Array(n * 3),
    mat = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i += 3) {
    col[i] = c.r;
    col[i + 1] = c.g;
    col[i + 2] = c.b;
    mat[i] = k;
    mat[i + 1] = 1;
    mat[i + 2] = blood;
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setAttribute('mat', new Float32BufferAttribute(mat, 3));
  if (!uv) g.deleteAttribute('uv');
  return g;
}

/** How much of its light and of its colour the scenery loses behind the fighters, so that they stand out. */
export const CALM = { light: 0.34, colour: 0.3 };
/** Mist that lies on the ground, on top of the haze of distance. Needs vW, the place in the world, and time. */
export const HAZE = /* glsl */ `
  float behind = smoothstep(-90., -620., vW.z);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(.3, .55, .15))), behind * ${CALM.colour.toFixed(2)}) * (1. - behind * ${CALM.light.toFixed(2)});
  #ifdef USE_FOG
  float haze = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  float ground = smoothstep(330., -80., vW.y) * smoothstep(1350., 3000., vFogDepth);
  haze = clamp(haze + ground * (.2 + .5 * n2(vW.xz * .0022 + vec2(time * .16, 0.)) ) * (1. - haze), 0., 1.);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * (1. + ground * .35), haze);
  #endif`;

export interface Extra {
  /** Glow in the cracks, 0 to 1. */
  hot?: { value: number };
  /** Frozen through. */
  ice?: boolean;
  /** Too far away for its smallest details to show, so it does without them. */
  far?: boolean;
  /** More or less worn than usual. */
  wear?: number;
  /** In someone's hand, or part of what they do, so a cutscene doesn't darken it with the scenery. */
  held?: boolean;
}
const table = (k: number) => {
  const rows = STUFF.map((q) => {
    const [layer, rough, metal, size, deep, under, worn] = LOOKS[q],
      c = new Color(under);
    return [
      [layer, rough, metal, 1 / size],
      [c.r, c.g, c.b, worn],
      [deep, 0, 0, 0],
    ][k];
  });
  return `vec4[${rows.length}](${rows.map((r) => `vec4(${r.map((v) => v.toFixed(5)).join(',')})`).join(',')})`;
};

/** The lamps, in place of the usual sum, which costs more than all of the wear and dirt together. Scenery is rough and
 *  dirty, so it needs no exact highlights. Lamp 0 stands behind the fighters and casts shadows, lamp 1 in front.
 *  With SOFT both cast shadows with soft edges, which the floor needs. */
export const LAMPS = /* glsl */ `
  // how much of a lamp at l is mirrored. Wet floors seen from low down need the exact sum
  #ifdef SOFT
    #define GLINT(l, nl) (a2 * RECIPROCAL_PI / pow2(pow2(saturate(dot(normal, normalize(l + geometryViewDir)))) * (a2 - 1.) + 1.) * .5 / max(mix(2. * nl * nv, nl + nv, sqrt(a2)), .001))
  #else
    #define GLINT(l, nl) (a2 * RECIPROCAL_PI / pow2(pow2(saturate(dot(normal, normalize(l + geometryViewDir)))) * (a2 - 1.) + 1.) * (.25 + .25 / (material.roughness + .3)))
  #endif
  vec3 geometryPosition = -vViewPosition, geometryNormal = normal, geometryViewDir = normalize(vViewPosition), geometryClearcoatNormal = vec3(0.);
  {
    vec3 lit = vec3(0.), shine = vec3(0.);
    #ifndef FAR
      material.dfg = textureLod(dfgLUT, vec2(material.roughness, saturate(dot(normal, geometryViewDir))), 0.).rg;
      float a2 = pow4(material.roughness), nv = saturate(dot(normal, geometryViewDir));
    #endif
    #if NUM_DIR_LIGHTS > 0
      vec3 c, l; float nl;
      #pragma unroll_loop_start
      for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
        l = directionalLights[i].direction; nl = saturate(dot(normal, l)); c = directionalLights[i].color * nl;
        #if defined(SOFT) && defined(USE_SHADOWMAP) && UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS
          if (receiveShadow && nl > 0.) c *= getShadow(directionalShadowMap[i], directionalLightShadows[i].shadowMapSize, directionalLightShadows[i].shadowIntensity, directionalLightShadows[i].shadowBias, directionalLightShadows[i].shadowRadius, vDirectionalShadowCoord[i]);
        #elif UNROLLED_LOOP_INDEX == 0 && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined(FAR)
          if (receiveShadow && nl > 0.) {
            vec3 s = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
            if (all(lessThan(abs(s - .5), vec3(.5)))) c *= texture(directionalShadowMap[0], vec3(s.xy, s.z + directionalLightShadows[0].shadowBias));
          }
        #endif
        lit += c;
        #ifndef FAR
          shine += c * GLINT(l, nl);
        #endif
      }
      #pragma unroll_loop_end
    #endif
    #if NUM_POINT_LIGHTS > 0 && !defined(FAR)
      // fires, neon and the flash of a hit
      vec3 to; float dd, k;
      #pragma unroll_loop_start
      for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
        to = pointLights[i].position - geometryPosition; dd = dot(to, to); k = dd / pow2(pointLights[i].distance);
        if (k < 1. && dot(pointLights[i].color, vec3(1.)) > 0.) {
          to *= inversesqrt(dd); dd = saturate(dot(normal, to)) * pow(dd, -.5 * pointLights[i].decay) * pow2(1. - k * k);
          lit += pointLights[i].color * dd;
          #ifdef SOFT
            shine += pointLights[i].color * dd * GLINT(to, saturate(dot(normal, to)));
          #endif
        }
      }
      #pragma unroll_loop_end
    #endif
    #ifdef FAR
      reflectedLight.directDiffuse += lit * BRDF_Lambert(material.diffuseColor);
    #else
      reflectedLight.directDiffuse += lit * BRDF_Lambert(material.diffuseContribution);
      vec3 gloss = material.specularColorBlended;
      #ifdef SOFT
        gloss += (1. - gloss) * pow(1. - nv, 5.) * pow2(1. - material.roughness); // from low down all that is wet mirrors
      #endif
      reflectedLight.directSpecular += shine * gloss;
    #endif
  }
  vec3 irradiance = getAmbientLightIrradiance(ambientLightColor);
  #if NUM_HEMI_LIGHTS > 0
    irradiance += getHemisphereLightIrradiance(hemisphereLights[0], normal);
  #endif
  vec3 iblIrradiance = vec3(0.);
  #ifndef FAR
    vec3 radiance = vec3(0.), clearcoatRadiance = vec3(0.);
  #endif`;

/** The material for everything that `of` and `sculpt` make. */
export function stuff(
  s: Shared,
  p: MeshStandardMaterialParameters = {},
  { hot, ice, far, wear = 0, held }: Extra = {},
) {
  // far off, haze hides what things reflect
  const m = far
    ? new MeshLambertMaterial({ vertexColors: true })
    : new MeshStandardMaterial({ vertexColors: true, ...p });
  // see Stage.melt
  m.userData.melts = !held;
  // materials that differ only here would share one shader if this weren't a define
  const ALPHA = (held ? REAL : SCENERY).toFixed(2);
  m.defines = {
    ...m.defines,
    ALPHA,
    ...(ice ? { ICE: 1 } : {}),
    ...(far ? { FAR: 1 } : {}),
    ...(held ? {} : { MELTS: 1 }),
  };
  if (m instanceof MeshStandardMaterial) s.scenery.push(m);
  m.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, {
      ...known,
      detail: detailMap(),
      time: s.time,
      spill: s.spill,
      damp: s.damp,
      hot: hot ?? { value: 0 },
      wear: { value: wear },
      dim: s.dim,
      reach: s.reach,
      ...melting(s),
    });
    q.vertexShader = q.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 mat; flat varying float vKind; varying vec2 vMat; varying vec3 vP, vN, vW; flat varying mat3 vTurn;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          mat4 to = modelMatrix;
          vP = position; vN = normal; vKind = mat.x; vMat = mat.yz; vTurn = normalMatrix;
          #ifdef USE_INSTANCING
            to = to * instanceMatrix; mat3 im = mat3(instanceMatrix);
            vTurn = vTurn * mat3(im[0] / dot(im[0], im[0]), im[1] / dot(im[1], im[1]), im[2] / dot(im[2], im[2]));
            vP += fract(instanceMatrix[3].xyz * .0137) * 400.; // no two copies are worn alike
          #endif
          vW = (to * vec4(position, 1.)).xyz;
        }`,
      );
    q.fragmentShader = q.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform highp sampler2DArray detail; uniform float time, spill, damp, hot, wear; uniform bool dim;
        flat varying float vKind; varying vec2 vMat; varying vec3 vP, vN, vW; flat varying mat3 vTurn;
        const vec4 LOOK[${STUFF.length}] = ${table(0)};
        const vec4 UNDER[${STUFF.length}] = ${table(1)};
        const vec4 DEEP[${STUFF.length}] = ${table(2)};
        ${KNOWN}
        #ifdef MELTS
          uniform float reach;
          ${MELT}
        #endif
        vec3 tilt; float high, worn, bled, moist, shut;
        // from the side that the surface faces most
        vec4 one(vec3 p, vec3 px, vec3 py, vec3 n, float l, float deep) {
          vec3 m = abs(n); vec4 t;
          if (m.x > m.y && m.x > m.z) { t = textureGrad(detail, vec3(p.zy, l), px.zy, py.zy); tilt += vec3(0., t.yx - .5) * 2. * deep; }
          else if (m.y > m.z) { t = textureGrad(detail, vec3(p.xz, l), px.xz, py.xz); tilt += vec3(t.x - .5, 0., t.y - .5) * 2. * deep; }
          else { t = textureGrad(detail, vec3(p.xy, l), px.xy, py.xy); tilt += vec3(t.xy - .5, 0.) * 2. * deep; }
          return t;
        }
        // laid on from three sides, so that no shape needs to be unwrapped
        vec4 lay(vec3 p, vec3 w, float l, float deep) {
          vec3 px = dFdx(p), py = dFdy(p);
          vec4 x = textureGrad(detail, vec3(p.zy, l), px.zy, py.zy), y = textureGrad(detail, vec3(p.xz, l), px.xz, py.xz), z = textureGrad(detail, vec3(p.xy, l), px.xy, py.xy);
          tilt += ((vec3(0., x.y, x.x) - vec3(0., .5, .5)) * w.x + (vec3(y.x, 0., y.y) - vec3(.5, 0., .5)) * w.y + (vec3(z.xy, 0.) - vec3(.5, .5, 0.)) * w.z) * 2. * deep;
          return x * w.x + y * w.y + z * w.z;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        int kind = int(vKind + .5);
        vec4 look = LOOK[kind], under = UNDER[kind]; float deep = DEEP[kind].x;
        vec3 n = normalize(vN), at = vP * look.w; bool across = kind == 2 || kind == 4;
        if (across) { at = at.yxz; n = n.yxz; }
        vec3 w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z;
        vec3 px = dFdx(at), py = dFdy(at);
        tilt = vec3(0.);
        vec4 a, b, c;
        #ifdef FAR
          a = b = one(at, px, py, n, look.x, deep); c = one(at * .23 + .11, px * .23, py * .23, n, look.x, 0.);
        #else
          if (dim) a = b = c = vec4(.5); // only seen in a puddle
          else if (vFogDepth > 1250.) { // too far to see its grain, or where its sides meet
            a = one(at, px, py, n, look.x, deep); c = one(at * .23 + .11, px * .23, py * .23, n, look.x, 0.); b = a;
          } else {
            // where one side is all that shows, the other two needn't be looked up
            a = max(w.x, max(w.y, w.z)) > .985 ? one(at, px, py, n, look.x, deep) : lay(at, w, look.x, deep);
            b = one(at * 4.3 + .37, px * 4.3, py * 4.3, n, look.x, deep * .7); c = one(at * .23 + .11, px * .23, py * .23, n, look.x, 0.);
          }
        #endif
        if (across) { tilt = tilt.yxz; n = n.yxz; }
        high = a.z * .6 + b.z * .4; shut = vMat.x;
        float patchy = c.w * .55 + a.w * .3 + b.w * .15;
        // paint flakes and metal rusts in patches, stone and bone hold dirt in their hollows
        worn = smoothstep(-.015, .03, patchy - (1. - under.w - wear) * .82 - (high - .5) * .16);
        if (kind == 0 || kind == 5) worn = max(worn * .6, smoothstep(.36, .16, high) * .85);
        if (kind == 6 || kind == 7) worn *= smoothstep(.3, .6, c.w + (.5 - shut) * .5) ;
        diffuseColor.rgb *= mix(.62, 1.34, high) * mix(.8, 1.16, c.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, under.rgb * mix(.6, 1.5, b.z), worn * .88);
        // dirt gathers in corners, near the ground and on undersides
        float dirt = clamp((1. - shut) * .9 + smoothstep(70., 0., vW.y) * .35 * (.5 + a.w), 0., 1.);
        diffuseColor.rgb *= 1. - dirt * .55;
        #ifdef ICE
          float frost = smoothstep(.5, .74, patchy + n.y * .16 + (.5 - shut) * .2), vein = smoothstep(.035, .0, abs(c.z - .5)) + smoothstep(.02, .0, abs(a.z - .52)) * .6;
          diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.3, .42, .62) + vec3(.008, .05, .1), vec3(.55, .74, .88), clamp(frost * .7 + vein * .3, 0., 1.));
          worn = 0.;
        #endif
        bled = moist = 0.;
        #ifndef FAR
        // blood: thick where a shape says so, thrown further by the match, and it runs down
        float side = vP.x * abs(n.z) + vP.z * abs(n.x);
        float run = n2(vec2(side * .11, vP.y * .012)) * .6 + n2(vec2(side * .33, vP.y * .03 + 9.)) * .4;
        float thrown = spill * .5 * smoothstep(620., 120., abs(vW.z)) * smoothstep(620., 60., vW.y);
        bled = smoothstep(.0, .07, vMat.y + thrown - mix(run, patchy, abs(n.y)) * .95 - (high - .4) * .12 - .06) * step(.005, vMat.y + thrown);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.15, .0, .006) * mix(.5, 1.3, high), bled * .95);
        // water stands on top and runs down the rest
        vec3 up = inverseTransformDirection(normalize(vTurn * n), viewMatrix);
        moist = damp * clamp(smoothstep(.35, .95, up.y) * smoothstep(.62, .35, high) + smoothstep(.55, .75, n2(vec2(side * .05, vP.y * .006 - 3.))) * .7, 0., 1.);
        diffuseColor.rgb *= 1. - moist * .35;
        #endif`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = clamp(look.y + (.5 - high) * .35 + (c.w - .5) * .3, .1, 1.);
        roughnessFactor = mix(roughnessFactor, kind == 10 ? .3 : .85, worn);
        #ifdef ICE
          roughnessFactor = mix(.07, .6, frost);
        #endif
        roughnessFactor = mix(mix(roughnessFactor, .14, moist * .85), .16, bled);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        'float metalnessFactor = look.z * (1. - worn * .9) * (1. - bled);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `normal = normalize(vTurn * (normalize(vN) + tilt * (1. - max(bled, moist) * .6)) * faceDirection);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += hot * vec3(1.9, .1, .1) * smoothstep(.34, .2, high) * (.6 + .8 * c.z);`,
      )
      .replace('#include <lights_fragment_begin>', LAMPS)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float open = shut * mix(.62, 1., smoothstep(.15, .5, high));
        reflectedLight.indirectDiffuse *= open;
        reflectedLight.indirectSpecular *= open * open;
        reflectedLight.directDiffuse *= mix(1., open, .55);
        reflectedLight.directSpecular *= mix(1., open, .75);
        #ifdef ICE
          // light goes in and comes out somewhere else
          reflectedLight.indirectDiffuse += vec3(.02, .1, .2) * (1. - dot(normal, geometryViewDir) * .6);
        #else
          if (kind == 9 || kind == 10) reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.3, .07, .06) * (1. - bled);
        #endif`,
      )
      .replace('#include <fog_fragment>', HAZE)
      .replace(
        '#include <dithering_fragment>',
        `gl_FragColor.a = ALPHA;
        #ifdef MELTS
          // what someone holds is part of the fight, and stays
          if (gone > 0. && (vW.z < -40. || abs(vW.x) > reach - 230.)) {
            vec2 off = melted(vW);
            gl_FragColor = mix(gl_FragColor, vec4(beyond(vW), 0.), off.x);
            gl_FragColor.rgb += edge * off.y;
          }
        #endif`,
      );
  };
  return m;
}
