// What a 3D fighter's skin, hair, cloth, leather and metal do with light. tools/rig-model.py paints two extra textures
// that say where each of them is. A model without those keeps the plain look in puppet.ts.
import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  type Texture,
} from 'three';

/** How a fighter's surface differs from place to place. */
export interface Surface {
  /** Shade where surfaces crowd together, roughness, and metal. */
  orm: Texture;
  /** Skin, hair, and which cloth: none, leather, plain weave or denim. What is both skin and hair is on fire. */
  kind: Texture;
}

const SIZE = 256;
let grains: DataArrayTexture | undefined;

/** Close-up detail that no texture of a whole body has room for, as tiles: pores, leather, plain weave and denim.
 *  Red and green tilt the surface, blue is its height. */
export function grain(): DataArrayTexture {
  if (grains) return grains;
  const at = (x: number, y: number) => ((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE),
    hash = (x: number, y: number, s: number) => {
      const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
      return v - Math.floor(v);
    };
  /** Distance to the nearest and second nearest of n x n scattered points, in cells. */
  const cells = (x: number, y: number, n: number, seed: number) => {
    const u = (x / SIZE) * n,
      v = (y / SIZE) * n;
    let a = 9,
      b = 9;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const cx = Math.floor(u) + i,
          cy = Math.floor(v) + j,
          wx = (cx + n) % n,
          wy = (cy + n) % n,
          d = Math.hypot(cx + hash(wx, wy, seed) - u, cy + hash(wx, wy, seed + 9) - v);
        if (d < a) [a, b] = [d, a];
        else if (d < b) b = d;
      }
    return [a, b];
  };
  const TURN = Math.PI * 2,
    round = (t: number) => Math.sqrt(Math.max(0, 1 - (2 * (t - Math.floor(t)) - 1) ** 2)),
    kinds: [strength: number, height: (x: number, y: number) => number][] = [
      // skin: fine creases with pores where they meet
      [
        1.5,
        (x, y) => {
          const [a, b] = cells(x, y, 22, 1),
            [c, d] = cells(x, y, 41, 5);
          return Math.min(1, (b - a) * 1.7) * 0.6 + Math.min(1, (d - c) * 2) * 0.4;
        },
      ],
      // leather: pebbles
      [
        2.2,
        (x, y) => {
          const [a, b] = cells(x, y, 17, 3),
            [c, d] = cells(x, y, 34, 7);
          return Math.min(1, (b - a) * 2.4) * 0.75 + Math.min(1, (d - c) * 2) * 0.25;
        },
      ],
      // plain weave: threads that pass over and under each other
      [
        1.6,
        (x, y) => {
          const n = 20,
            u = (x / SIZE) * n,
            v = (y / SIZE) * n,
            over = Math.sin((u * TURN) / 2) * Math.sin((v * TURN) / 2) > 0 ? 1 : 0.45;
          return round(u) * 0.5 * over + round(v) * 0.5 * (1.45 - over) + hash(x, y, 2) * 0.08;
        },
      ],
      // denim: slanting ribs
      [
        2,
        (x, y) => {
          const u = (x / SIZE) * 18,
            v = (y / SIZE) * 18;
          return round(u + v) * 0.75 + round(v * 2) * 0.17 + hash(x, y, 4) * 0.12;
        },
      ],
    ],
    data = new Uint8Array(SIZE * SIZE * 4 * kinds.length);
  kinds.forEach(([strength, height], k) => {
    const h = new Float32Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) h[at(x, y)] = height(x, y);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const o = (k * SIZE * SIZE + at(x, y)) * 4;
        data[o] = 127.5 + (h[at(x - 1, y)] - h[at(x + 1, y)]) * strength * 90;
        data[o + 1] = 127.5 + (h[at(x, y - 1)] - h[at(x, y + 1)]) * strength * 90;
        data[o + 2] = h[at(x, y)] * 255;
        data[o + 3] = 255;
      }
  });
  grains = new DataArrayTexture(data, SIZE, SIZE, kinds.length);
  grains.format = RGBAFormat;
  grains.wrapS = grains.wrapT = RepeatWrapping;
  grains.minFilter = LinearMipmapLinearFilter;
  grains.magFilter = LinearFilter;
  grains.generateMipmaps = true;
  grains.anisotropy = 8;
  grains.needsUpdate = true;
  return grains;
}

/** GLSL that goes into three.js's lit material, by the place it goes in. */
export const rich = {
  pars: /* glsl */ `
    uniform sampler2D ormMap, kindMap;
    uniform highp sampler2DArray grainMap;
    uniform vec3 rimLeft, rimRight;
    uniform float now;
    float skin, hair, fuzz, shut, fire; // shut: how closed in by other surfaces, 1 is open
    float streak; // lighter and darker along the hair. Worked out once, not again for every light
    float crown; // 1 on top of a head with short hair
    vec3 soft, strand, restN, bump;`,

  /** After the colour texture. */
  colour: /* glsl */ `
    vec3 orm = texture2D(ormMap, vMapUv).rgb, kinds = texture2D(kindMap, vMapUv).rgb;
    skin = kinds.r; hair = kinds.g; shut = orm.r;
    float weave = floor(kinds.b * 3.0 + .5);
    fire = step(.5, min(skin, hair)) * float(part == 0 || part == CAP);
    if (fire > .5) skin = weave = 0.0;
    fuzz = (1.0 - skin) * (1.0 - hair) * (1.0 - orm.b) * smoothstep(.5, .9, orm.g);
    restN = normalize(texture2D(normalMap, vMapUv).xyz * 2.0 - 1.0);
    if (part >= STRAND) {
      restN = normalize(vSmooth);
      skin = weave = fuzz = 0.0; hair = 1.0;
      orm = vec3(mix(.45, 1.0, vPart.z), .6, 0.0); shut = min(shut, 1.0) * orm.r;
    } else if (part > CAP) {
      restN = normalize(vSmooth);
      if (part == LINING_OF_CLOTH) diffuseColor.rgb *= .5;
    } else if (part > 0) {
      // made by hand, so its own shape is all there is to it
      restN = normalize(vSmooth);
      skin = part >= LID ? 1.0 : 0.0; hair = weave = fuzz = 0.0; shut = part >= LID ? max(orm.r, .75) : part == EYE ? .3 : .0;
      orm = vec3(1.0, part >= LID ? clamp(orm.g, .45, .95) : .2, 0.0);
    }
    #ifdef BOXERS
    if ((part == UNDER || part == 0) && vRest.y < BOXERS && vRest.y > -.14 && abs(vRest.x) < .22
      && max(skin - .5, grey(diffuseColor.rgb) - .1) > 0.0) {
      // underwear, with an elastic band around the top. Where the trousers were cut from the skin, a pale line is left
      float band = step(BOXERS - .024, vRest.y), ribs = 1.0 - smoothstep(.9, 2.4, fwidth(vRest.y * 2000.0));
      skin = fuzz = 0.0; weave = 1.0;
      orm = vec3(.8, .85, 0.0); shut = .8;
      diffuseColor.rgb = mix(vec3(.012, .012, .014), vec3(.07, .068, .07) * (1.0 + .5 * cos(vRest.y * 2000.0) * ribs), band);
    }
    #endif
    #ifdef BELT
    float girth = 0.0, tucked = 0.0;
    if (vRest.y < .42 && vRest.y > .0 && abs(vRest.x) < .22 && (part == UNDER || part == 0)) {
      // The belt was cut away with the hem that hung over it, and only flat colour was put under that. So the belt
      // goes on all the way round, and the shirt under the waistcoat goes into it
      girth = atan(vRest.x, vRest.z);
      float top = mix(BELT.x, BELT.y, smoothstep(.3, 1.6, abs(girth))), low = top - .038;
      if (part == UNDER) {
        skin = hair = 0.0;
        if (vRest.y > top) {
          weave = 2.0; fuzz = .5; tucked = 1.0;
          orm = vec3(.9, .9, 0.0);
          // it goes in behind the belt, so it is darker there
          shut = mix(.35, .9, smoothstep(0.0, .02, vRest.y - top));
        } else {
          bool leather = vRest.y > low;
          weave = leather ? 1.0 : 3.0; fuzz = 0.0; shut = .85;
          orm = vec3(.85, leather ? .55 : .9, 0.0);
          float edge = smoothstep(.0, .0035, min(top - vRest.y, vRest.y - low));
          diffuseColor.rgb = leather ? vec3(.07, .026, .014) * mix(.45, 1.0, edge) : vec3(.013, .022, .05);
        }
      } else if (weave > .5 && weave < 1.5 && vRest.y < low && diffuseColor.b > diffuseColor.r * 1.25) {
        weave = 3.0; orm.g = max(orm.g, .82); // denim, up to the belt
      }
    }
    #endif
    bump = vec3(0);
    if (hair > .5) {
      if (part >= STRAND) {
        streak = (vPart.x - float(part)) / .49;
        if (part == LASH) diffuseColor.rgb = vec3(.03, .02, .016);
        diffuseColor.rgb *= (.6 + .8 * streak) * mix(.7, 1.15, vPart.z);
      } else {
      #ifdef SHORT_HAIR
        // the single hairs over it have the shape of locks. What is under them only has to be dark and quiet
        vec3 round = normalize(vSmooth);
        restN = normalize(mix(restN, round, .7));
        // the texture has painted hairs, which are blotches from close by
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, vMapUv, 3.5).rgb, .75);
        // combed forwards on top and down everywhere else
        crown = step(.62, round.y);
        streak = noise(vRest * mix(vec3(460.0, 36.0, 460.0), vec3(460.0, 460.0, 36.0), crown));
        diffuseColor.rgb *= .62 + .5 * streak;
      #else
        streak = noise(vRest * vec3(460.0, 36.0, 460.0));
        diffuseColor.rgb *= .72 + .56 * streak;
      #endif
      }
    }
    if (skin > .5 || weave > .5) {
      // laid on from the two sides that face the surface most, since the body's own texture is cut into scraps
      float layer = skin > .5 ? 0.0 : weave;
      float size = skin > .5 ? 34.0 : weave < 1.5 ? 17.0 : weave < 2.5 ? 34.0 : 26.0;
      float deep = skin > .5 ? .46 : weave < 1.5 ? .5 : .55;
      vec3 w = pow(abs(restN), vec3(6.0)); w /= w.x + w.y + w.z;
      vec3 p = vRest * size;
      vec3 gx = texture(grainMap, vec3(p.zy, layer)).xyz, gy = texture(grainMap, vec3(p.xz, layer)).xyz, gz = texture(grainMap, vec3(p.xy, layer)).xyz;
      bump = (vec3(0, gx.y - .5, gx.x - .5) * w.x + vec3(gy.x - .5, 0, gy.y - .5) * w.y + vec3(gz.x - .5, gz.y - .5, 0) * w.z) * 2.0 * deep;
      float h = dot(vec3(gx.z, gy.z, gz.z), w);
      diffuseColor.rgb *= 1.0 + (h - .55) * (skin > .5 ? .16 : .34);
    }
    #ifdef BELT
    if (tucked > .5) {
      // pulled together at the belt, and looser further up
      float pull = 1.0 - .75 * smoothstep(.0, .13, vRest.y - BELT.y);
      float a = girth * 13.0 + noise(vRest * vec3(24.0, 9.0, 24.0)) * 5.0;
      bump += vec3(cos(girth), 0, -sin(girth)) * cos(a) * .55 * pull;
      diffuseColor.rgb *= .9 + .16 * sin(a) * pull;
    }
    #endif
    #ifdef SOCKS
    if (vRest.y < SOCKS && part == 0 && skin < .5) {
      // the picture only has a flat colour here. They are knitted in ribs, down the leg and then along the foot
      float knit = smoothstep(SOCKS, SOCKS - .014, vRest.y), foot = smoothstep(-.862, -.884, vRest.y), way = sign(vRest.x);
      vec2 leg = vec2(vRest.x * way - .168, vRest.z + .052), sole = vec2(vRest.x * way - .19, vRest.y + .918);
      float turn = mix(atan(leg.x, leg.y), atan(sole.x, sole.y), step(.5, foot)) * 46.0;
      float plain = max(smoothstep(-.055, -.075, vRest.z) * foot, smoothstep(.105, .125, vRest.z)); // heel and toes
      float ribs = knit * (1.0 - .8 * plain) * abs(foot * 2.0 - 1.0) * (1.0 - smoothstep(.9, 2.4, fwidth(turn)));
      vec3 across = foot > .5 ? vec3(sole.y * way, -sole.x, 0) : vec3(leg.y * way, 0, -leg.x);
      bump += normalize(across + 1e-5) * sin(turn) * .55 * ribs;
      diffuseColor.rgb *= 1.0 + (cos(turn) * .26 - .04) * ribs;
      // they have slid down a little, and wrinkle where the foot bends
      float bend = exp(-pow((vRest.y + .858 + vRest.z * .25) / .026, 2.0)) * knit;
      if (bend > .02) {
        vec3 w = vRest * vec3(16.0, 88.0, 16.0);
        float low = noise(w - vec3(0, .22, 0)), high = noise(w + vec3(0, .22, 0));
        bump.y += (low - high) * 2.6 * bend;
        diffuseColor.rgb *= 1.0 + (low + high - 1.1) * .45 * bend;
      }
      // and nobody here ever sweeps the floor
      float dirt = smoothstep(-.905, -.945, vRest.y + (noise(vRest * 46.0) - .5) * .04);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .45 + vec3(.016, .011, .007), dirt * .75);
    }
    #endif
    // white cloth that sends back nearly all light burns out, and loses its folds. So does pale skin, and all of it has
    // to follow the same rule: the picture says "nearly skin" where eyelids say "skin", and that showed as a pale ring
    if (fuzz > .0 || (skin > .5 && part < STRAND)) {
      diffuseColor.rgb *= 1.0 - .22 * smoothstep(.3, .75, grey(diffuseColor.rgb));
      shut *= mix(1.0, shut, .6);
    }`,

  /** After wounds: torn cloth is not cloth any more. */
  under: /* glsl */ `
    if (raw > 0.0 || hole > .5) {
      skin = 1.0; hair = fuzz = orm.b = 0.0;
      orm.g = .5;
      // the folds of the cloth are not those of the skin under it
      restN = normalize(mix(restN, normalize(vSmooth), .7));
      vec3 pores = texture(grainMap, vec3((abs(restN.z) > .6 ? vRest.xy : vRest.zy) * 34.0, 0.0)).xyz;
      bump = (abs(restN.z) > .6 ? vec3(pores.xy - .5, 0) : vec3(0, pores.yx - .5)) * .8;
    }`,

  roughness: /* glsl */ `
    float roughnessFactor = orm.g;`,
  metal: /* glsl */ `
    float metalnessFactor = orm.b;`,

  /** Sets normal from the model's own space. */
  normal: /* glsl */ `
    normal = normalize(normalMatrix * (vBone * normalize(restN + bump)));
    // light spreads under skin, which blurs the small shapes for the red part of it
    soft = normalize(mix(normalize(vNormal), normalize(normalMatrix * (vBone * restN)), .45));
    // hair hangs down, more or less
    if (hair > .5) {
      if (part < STRAND) {
      #ifdef SHORT_HAIR
        vec3 lay = vec3((streak - .5) * .7, crown - 1.0, crown);
      #else
        vec3 lay = vec3(noise(vRest * 60.0) - .5, -1.0, noise(vRest * 60.0 + 7.0) - .5);
      #endif
        strand = normalize(normalMatrix * (vBone * (lay - restN * dot(lay, restN))));
      } else {
        // the way from its root to its tip, as it lies on the screen
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), n = cross(dx, dy), r1 = cross(dy, n), r2 = cross(n, dx);
        vec3 on = r1 * dFdx(vPart.z) + r2 * dFdy(vPart.z);
        strand = dot(on, on) > 0.0 ? normalize(on) : vec3(0, -1, 0);
      }
    }`,

  /** Replaces how one light adds to the surface. */
  light: /* glsl */ `
    void RE_Direct_Fighter(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
      vec3 L = directLight.direction, V = geometryViewDir, N = geometryNormal;
      if (skin > .5) {
        // light comes back out a little way round the corner, red furthest
        vec3 nl = vec3(dot(soft, L), mix(dot(soft, L), dot(N, L), .6), dot(N, L)), wrap = vec3(.38, .16, .1);
        vec3 lit = saturate((nl + wrap) / ((1.0 + wrap) * (1.0 + wrap)));
        reflectedLight.directDiffuse += lit * directLight.color * BRDF_Lambert(material.diffuseColor);
        // an oily shine over a broader one
        float down = dot(N, L);
        if (down <= 0.0) return;
        // BRDF_GGX twice, with all that doesn't depend on how rough it is worked out once
        vec3 H = normalize(L + V);
        float nv = saturate(dot(N, V)), nh = saturate(dot(N, H)), a = pow2(max(material.roughness, .045)), b = pow2(max(.18, material.roughness * .58));
        float shine = mix(V_GGX_SmithCorrelated(a, down, nv) * D_GGX(a, nh), V_GGX_SmithCorrelated(b, down, nv) * D_GGX(b, nh), .35);
        reflectedLight.directSpecular += down * directLight.color * F_Schlick(material.specularColorBlended, material.specularF90, saturate(dot(V, H))) * shine * .8;
        return;
      }
      if (hair > .5) {
        vec3 H = normalize(L + V);
        float wrapped = saturate((dot(N, L) + .3) / 1.69), tilt = streak - .5;
        reflectedLight.directDiffuse += wrapped * directLight.color * BRDF_Lambert(material.diffuseColor);
        float a = dot(normalize(strand + N * (.12 + tilt * .5)), H), b = dot(normalize(strand + N * (-.16 + tilt * .7)), H);
        float s1 = pow(sqrt(max(0.0, 1.0 - a * a)), 90.0), s2 = pow(sqrt(max(0.0, 1.0 - b * b)), 24.0);
        reflectedLight.directSpecular += wrapped * directLight.color * (s1 * .035 + s2 * .3 * material.diffuseColor) * (.55 + tilt * .9);
        return;
      }
      if (dot(N, L) > 0.0) RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
      // loose fibres catch the light along the edges of cloth
      float edge = pow(1.0 - saturate(dot(N, V)), 3.5);
      reflectedLight.directDiffuse += fuzz * edge * saturate((dot(N, L) + .4) / 1.4) * directLight.color * (material.diffuseColor * .5 + .025);
    }
    // light reaches a little further round than halfway, see the .38, .3 and .4 above
    #define FACES(l) (max(dot(geometryNormal, l), dot(soft, l)) > -.4)
    #undef RE_Direct
    #define RE_Direct RE_Direct_Fighter`,

  /** After three.js has added up its lights. */
  finish: /* glsl */ `
    // two lights behind the fighter, one to each side, that only this fighter gets
    IncidentLight extra; extra.visible = true;
    extra.direction = normalize(vec3(-.86, .38, -.36)); extra.color = rimLeft * shut;
    if (FACES(extra.direction)) RE_Direct(extra, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    extra.direction = normalize(vec3(.86, .38, -.36)); extra.color = rimRight * shut;
    if (FACES(extra.direction)) RE_Direct(extra, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    // a fighter keeps more of their own colour than the scenery does, however strongly the place is lit
    reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, grey(reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.02))) * diffuseColor.rgb, .6);
    // the wet front of an eye always catches some light from where the viewer is, or it looks dead
    if (part == EYE) {
      float spark = pow(saturate(dot(geometryNormal, normalize(vec3(-.55, 1.0, 1.0) + geometryViewDir * .6))), 1800.0) + .06 * pow(saturate(dot(geometryNormal, normalize(vec3(.45, -.15, 1.0) + geometryViewDir * .6))), 260.0);
      reflectedLight.directSpecular += spark * 1.3 * (1.0 - cloudy * .8);
    }
    reflectedLight.directDiffuse *= dark;
    reflectedLight.indirectDiffuse *= dark;
    reflectedLight.directSpecular *= dark;
    reflectedLight.indirectSpecular *= dark * (part > 0 && part < LID ? .35 : 1.0);
    // creases in skin stay warm. The inside of a head has a darkness of its own
    if (part > 0 && part < LID) shut = 1.0;
    vec3 open = skin > .5 ? pow(vec3(shut), vec3(.75, 1.1, 1.2)) : computeMultiBounceOcclusion(shut, material.diffuseColor);
    reflectedLight.indirectDiffuse *= open;
    reflectedLight.directDiffuse *= mix(vec3(1), open, .35);
    float glints = computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), shut, material.roughness);
    reflectedLight.indirectSpecular *= glints;
    reflectedLight.directSpecular *= mix(1.0, glints, .7);
    if (fire > .5) {
      // waves of heat run out along it, and what burns lights itself
      float heat = noise(vRest * vec3(26.0, 13.0, 26.0) - vec3(0, now * .055, -now * .035));
      reflectedLight.indirectDiffuse += diffuseColor.rgb * (.12 + 1.25 * heat * heat) * (1.0 - wet);
    }`,
};
