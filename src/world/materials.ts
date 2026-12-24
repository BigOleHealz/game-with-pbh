// What the pieces of a stage are made of: textures painted in code, and materials that react to the fight.
import {
  AddEquation,
  CanvasTexture,
  Color,
  CustomBlending,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  MeshStandardMaterial,
  NoColorSpace,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  ZeroFactor,
  type MeshStandardMaterialParameters,
  type Texture,
} from 'three';

type Value<T> = { value: T };
/** Values that many materials read, updated once a frame by World. */
export class Shared {
  time: Value<number> = { value: 0 };
  /** The arena as seen in the floor, and the matrix that turns a world position into a place in that picture. */
  mirror: Value<Texture | null> = { value: null };
  mirrorAt = { value: new Matrix4() };
  /** The sky for this frame, and how to look it up by world position. */
  sky: Value<Texture | null> = { value: null };
  skyAt = { value: new Matrix4() };
  /** Blood on the floor. */
  stains: Value<Texture | null> = { value: null };
  reach = { value: 1200 };
  /** x, and how close to the floor (0 to 1), of each fighter. */
  feet = { value: [new Vector2(), new Vector2()] };
  /** The same for each of the four feet. */
  soles = { value: [new Vector2(), new Vector2(), new Vector2(), new Vector2()] };
  /** How much blood has been spilled this match, 0 to 1. */
  spill = { value: 0 };
  /** Where the middle of the sky is, as a place far away in the scene. */
  skyMid = { value: new Vector3() };
  fogColor = { value: new Color() };
  fogDensity = { value: 0 };
  /** Light on fighters who are drawings: their dark side, what the floor throws back, and their lit edge. */
  shade = { value: new Vector3() };
  bounce = { value: new Vector3() };
  rim = { value: new Vector3() };
  /** Where the camera is when it stands still, which is how blood on the floor is laid out. */
  stand = { value: new Vector2() };
  /** How wet the place is, 0 to 1. */
  damp = { value: 0 };
  /** Materials of the scenery, which reflect the arena they stand in. */
  scenery: MeshStandardMaterial[] = [];
  private made = new Map<string, unknown>();
  /** Make something once, however many pieces use it. */
  once<T>(key: string, make: () => T): T {
    if (!this.made.has(key)) this.made.set(key, make());
    return this.made.get(key) as T;
  }
}

export const rand = (n: number) => {
  const s = Math.sin(n * 91.7) * 4375.5;
  return s - Math.floor(s);
};

/** Smooth noise that repeats every `n` cells, summed over several sizes. Returns size x size values, about 0 to 1. */
function clouds(size: number, n: number, octaves: number, seed: number) {
  const out = new Float32Array(size * size);
  let amp = 0.5;
  for (let o = 0; o < octaves; o++, n *= 2, amp /= 2) {
    const g = Float32Array.from({ length: n * n }, (_, i) => rand(i + seed + o * 1000.3));
    for (let y = 0, i = 0; y < size; y++) {
      const v = (y / size) * n,
        y0 = Math.floor(v),
        fy = v - y0,
        sy = fy * fy * (3 - 2 * fy),
        a = y0 * n,
        b = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++, i++) {
        const u = (x / size) * n,
          x0 = Math.floor(u),
          fx = u - x0,
          sx = fx * fx * (3 - 2 * fx),
          x1 = (x0 + 1) % n;
        const p = g[a + x0] + (g[a + x1] - g[a + x0]) * sx,
          q = g[b + x0] + (g[b + x1] - g[b + x0]) * sx;
        out[i] += amp * (p + (q - p) * sy);
      }
    }
  }
  return out;
}

function texture(data: Uint8Array, size: number, color: boolean) {
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  t.needsUpdate = true;
  return t;
}
/** Bumps from a height map. */
function bumps(h: Float32Array, size: number, k: number) {
  const d = new Uint8Array(size * size * 4),
    m = size - 1;
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++, i++) {
      const dx = (h[y * size + ((x + 1) & m)] - h[y * size + ((x - 1) & m)]) * k,
        dy = (h[((y + 1) & m) * size + x] - h[((y - 1) & m) * size + x]) * k,
        l = 1 / Math.hypot(dx, dy, 1);
      d[i * 4] = 128 - dx * l * 127;
      d[i * 4 + 1] = 128 - dy * l * 127;
      d[i * 4 + 2] = 128 + l * 127;
      d[i * 4 + 3] = 255;
    }
  return texture(d, size, false);
}

export interface Rock {
  map: Texture;
  normalMap: Texture;
}
/** Rough stone. */
export function rock(): Rock {
  const S = 512,
    a = clouds(S, 4, 6, 1),
    b = clouds(S, 6, 4, 77),
    h = new Float32Array(S * S),
    d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    const crack = Math.min(1, Math.abs(b[i] - 0.47) * 26);
    h[i] = a[i] * 1.2 + crack * 0.12;
    const l = (0.45 + a[i] * 0.95) * (0.55 + crack * 0.45);
    d.set([l * 190, l * 178, l * 200, 255], i * 4);
  }
  return { map: texture(d, S, true), normalMap: bumps(h, S, 9) };
}
/** Worn paving. Alpha says where water collects. */
export function paving(): Rock {
  const S = 1024,
    R = 6,
    fine = clouds(S, 8, 6, 5),
    big = clouds(S, 3, 4, 41),
    vein = clouds(S, 5, 5, 93),
    h = new Float32Array(S * S),
    d = new Uint8Array(S * S * 4),
    rh = S / R;
  // each row of slabs has its own joints
  const joints = Array.from({ length: R }, (_, r) => {
    const n = 3 + Math.floor(rand(r + 3) * 2);
    return Array.from({ length: n }, (_, i) => ((i + 0.3 * (rand(r * 9 + i) - 0.5)) / n + rand(r * 5)) * S);
  });
  for (let y = 0, i = 0; y < S; y++)
    for (let x = 0; x < S; x++, i++) {
      const wob = (fine[i] - 0.5) * 11,
        yy = (y + wob + S) % S,
        r = Math.min(R - 1, Math.floor(yy / rh)),
        fy = yy - r * rh;
      let near = Math.min(fy, rh - fy),
        id = 0;
      joints[r].forEach((j, k) => {
        const e = (((x + wob - j) % S) + S) % S;
        near = Math.min(near, e, S - e);
        if (e < S / 2.2) id = Math.max(id, k + (S - e) / S);
      });
      const slab = rand(r * 17 + Math.floor(id) * 7),
        edge = Math.min(1, near / 9),
        crack = Math.min(1, Math.abs(vein[i] - 0.5) * 42 + (slab > 0.45 ? 1 : 0));
      h[i] = edge * 0.5 + fine[i] * 0.5 + crack * 0.16 + slab * 0.1;
      const l = (0.34 + slab * 0.24 + fine[i] * 0.62) * (0.3 + 0.7 * edge) * (0.5 + 0.5 * crack),
        wet = Math.max(0, Math.min(1, (0.55 - big[i] - (edge * 0.5 + fine[i] * 0.3 - 0.6) * 0.35) * 5));
      d.set([l * 150, l * 132, l * 170, wet * 255], i * 4);
    }
  return { map: texture(d, S, true), normalMap: bumps(h, S, 7) };
}

/** Square tiles, some cracked and some replaced. Alpha says where water collects. */
export function tiles(): Rock {
  const S = 1024,
    N = 8,
    fine = clouds(S, 8, 6, 15),
    big = clouds(S, 3, 4, 141),
    vein = clouds(S, 5, 5, 193),
    h = new Float32Array(S * S),
    d = new Uint8Array(S * S * 4),
    w = S / N;
  for (let y = 0, i = 0; y < S; y++)
    for (let x = 0; x < S; x++, i++) {
      const id = Math.floor(x / w) + Math.floor(y / w) * N,
        fx = x % w,
        fy = y % w,
        edge = Math.min(1, Math.max(0, Math.min(fx, w - fx, fy, w - fy) - 2) / 5),
        crack = rand(id + 3) > 0.72 ? Math.min(1, Math.abs(vein[i] - 0.5) * 60) : 1,
        shade = 0.62 + rand(id) * 0.38,
        grime = Math.min(1, Math.max(0, (big[i] * 0.6 + fine[i] * 0.55 - 0.42) * 2.6));
      h[i] = edge * 0.5 * crack + rand(id + 9) * 0.05 + fine[i] * 0.06;
      const l = (0.16 + 0.84 * edge) * (0.35 + 0.65 * crack) * shade * (1 - grime * 0.55),
        wet = Math.max(0, Math.min(1, (0.62 - big[i]) * 4 + (1 - edge) * 0.4));
      d.set([l * 196, l * (208 - grime * 26), l * (214 - grime * 40), wet * 255], i * 4);
    }
  return { map: texture(d, S, true), normalMap: bumps(h, S, 6) };
}

export function painted(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** How strongly the picture's alpha protects scenery from the smearing, trippy trails in post.ts. Fighters are 1. */
export const SCENERY = 0.75;
const keep = (glsl: string, a: number) =>
  glsl.replace('#include <dithering_fragment>', `gl_FragColor.a = ${a.toFixed(2)};`);

/** A lit, solid material for scenery. */
export function solid(p: MeshStandardMaterialParameters) {
  const m = new MeshStandardMaterial(p);
  m.onBeforeCompile = (s) => {
    s.fragmentShader = keep(s.fragmentShader, SCENERY);
  };
  return m;
}

/** Blending for glows and mist, which leaves the picture's alpha alone. `add` is light, otherwise it covers. */
export const see = (add: boolean) =>
  ({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: add ? OneFactor : OneMinusSrcAlphaFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
  }) as const;

export const NOISE = /* glsl */ `
  float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;

/** The floor the fight happens on: wet, mirroring, and stained by whatever has bled on it. */
export function floorMaterial(s: Shared, tex: Rock, mirror: number, ripple: string, color = '#5f5a74') {
  const m = new MeshStandardMaterial({ ...tex, color, metalness: 0, roughness: 0.8 });
  m.normalScale.set(1.1, 1.1);
  m.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, {
      time: s.time,
      mirrorPic: s.mirror,
      mirrorAt: s.mirrorAt,
      stains: s.stains,
      reach: s.reach,
      feet: s.feet,
      soles: s.soles,
      stand: s.stand,
      spill: s.spill,
      shine: { value: mirror },
      ripple: { value: new Color(ripple) },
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
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D mirrorPic, stains; uniform float time, reach, shine, spill; uniform vec2 feet[2], soles[4], stand; uniform vec3 ripple;
        varying vec4 vMirror; varying vec3 vAt; float wet, rings, gash, flood, shade;
        ${NOISE}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // spilled blood fills the low places first, and laps in over the back edge
        float low = diffuseColor.a * .5 + n2(vAt.xz * .006) * .35 + n2(vAt.xz * .021) * .15 + .3 * smoothstep(-120., -430., vAt.z);
        flood = smoothstep(.0, .05, low - 1.04 + spill * .66);
        wet = clamp(diffuseColor.a * .85 + .15, 0., 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .0, .016), flood * .94);
        wet = max(wet, flood);
        // blood is kept as a strip: across the arena, and down the screen from the fight line
        vec2 su = vec2((vAt.x + reach) / (2. * reach), 1. - (6. + stand.x * vAt.z / max(stand.y - vAt.z, 1.)) / 130.);
        vec4 st = su.y > 0. && su.y < 1. ? texture2D(stains, su) : vec4(0.);
        gash = st.a;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46, .0, .02), gash * .95);
        wet = max(wet, gash * .72);
        rings = 0.; float under = 0.;
        for (int i = 0; i < 2; i++) {
          vec2 e = vAt.xz - vec2(feet[i].x, 0.); float r = length(e);
          rings += sin(r * .17 - time * 7.) * smoothstep(170., 30., r) * smoothstep(10., 40., r) * feet[i].y;
          under = max(under, exp(-dot(e * vec2(.0125, .026), e * vec2(.0125, .026))) * feet[i].y);
        }
        under *= .7;
        // where a foot touches down the floor is darkest
        for (int i = 0; i < 4; i++) {
          vec2 e = (vAt.xz - vec2(soles[i].x, 4.)) * vec2(.036, .06);
          under = max(under, exp(-dot(e, e)) * soles[i].y);
        }
        shade = 1. - under * .85;
        diffuseColor.rgb *= shade;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.82, .16, wet);')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, wet * .82));`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec2 wob = (normal.xy - nonPerturbedNormal.xy) * .09 + vec2(n2(vAt.xz * .03 + time * .4) - .5, rings * .5) * .014 * wet;
        vec3 seen = texture2D(mirrorPic, vMirror.xy / vMirror.w + wob).rgb;
        float glance = pow(1. - clamp(dot(nonPerturbedNormal, geometryViewDir), 0., 1.), 2.5);
        seen = mix(seen, seen * vec3(1., .25, .3), max(gash, flood) * .7);
        outgoingLight = mix(outgoingLight, seen * (.35 + .45 * shade), clamp(shine * (.05 + wet * .95) * (.3 + glance), 0., .8) * (1. - gash * .55));
        outgoingLight += ripple * smoothstep(.75, 1., rings) * .16 * wet;
        #include <opaque_fragment>`,
      );
  };
  return m;
}

/** The lake itself. */
export function waterMaterial(s: Shared) {
  return new ShaderMaterial({
    uniforms: {
      time: s.time,
      spill: s.spill,
      mirrorPic: s.mirror,
      mirrorAt: s.mirrorAt,
      fogColor: s.fogColor,
      fogDensity: s.fogDensity,
    },
    vertexShader: /* glsl */ `
      uniform mat4 mirrorAt; varying vec4 vMirror; varying vec3 vAt; varying float vFar;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; vMirror = mirrorAt * vec4(w.x, 0., w.z, 1.);
        vec4 v = viewMatrix * w; vFar = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D mirrorPic; uniform float time, spill, fogDensity; uniform vec3 fogColor;
      varying vec4 vMirror; varying vec3 vAt; varying float vFar;
      ${NOISE}
      float wave(vec2 p) { return n2(p * vec2(.007, .018) + time * vec2(.12, .35)) * .65 + n2(p * vec2(.019, .05) - time * vec2(.2, .5)) * .35; }
      void main() {
        vec2 p = vAt.xz; float a = wave(p), e = 9.;
        vec2 g = vec2(wave(p + vec2(e, 0.)) - a, wave(p + vec2(0., e)) - a);
        vec3 n = normalize(vec3(-g.x * 3.2, 1., -g.y * 3.2)), v = normalize(cameraPosition - vAt);
        float f = .1 + .9 * pow(1. - max(dot(n, v), 0.), 4.);
        vec3 seen = texture2D(mirrorPic, vMirror.xy / vMirror.w + n.xz * vec2(.05, .11)).rgb;
        vec3 deep = mix(vec3(.09, .004, .035), vec3(.42, .0, .018), spill);
        vec3 c = mix(deep, seen * mix(vec3(1., .5, .62), vec3(1., .2, .24), spill), clamp(f * .95, 0., .9));
        c += vec3(1., .22, .3) * smoothstep(.7, .86, a) * (.10 + .12 * spill);
        c = mix(fogColor, c, exp(-pow(vFar * fogDensity, 2.)));
        gl_FragColor = vec4(c, .1);
      }`,
  });
}

/** Everything behind everything: shows the picture that post.ts paints of the sky. */
export function domeMaterial(s: Shared) {
  return new ShaderMaterial({
    side: 1,
    depthWrite: false,
    uniforms: { sky: s.sky, skyAt: s.skyAt, fogColor: s.fogColor },
    vertexShader: /* glsl */ `
      uniform mat4 skyAt; varying vec4 vSky; varying float vUp;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vSky = skyAt * w; vUp = normalize(position).y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D sky; uniform vec3 fogColor; varying vec4 vSky; varying float vUp;
      void main() {
        vec3 c = texture2D(sky, vSky.xy / vSky.w * .5 + .5).rgb;
        gl_FragColor = vec4(mix(c, fogColor, smoothstep(.13, -.01, vUp) * .92), 0.);
      }`,
  });
}

/** Shafts of light that stream towards the viewer from `from`, on a card that stands in the scene, so that whatever is
 *  nearer blocks them. */
export function shaftMaterial(s: Shared, from: Value<Vector3>, color: string, strength: number, count = 13) {
  return new ShaderMaterial({
    ...see(true),
    uniforms: { time: s.time, from, tint: { value: new Color(color).multiplyScalar(strength) } },
    vertexShader: /* glsl */ `
      uniform vec3 from; varying vec4 vHere, vFrom; varying vec2 vUv;
      void main() { vUv = uv; mat4 m = projectionMatrix * viewMatrix; vFrom = m * vec4(from, 1.); vHere = m * modelMatrix * vec4(position, 1.); gl_Position = vHere; }`,
    fragmentShader: /* glsl */ `
      uniform float time; uniform vec3 tint; varying vec4 vHere, vFrom; varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 d = (vHere.xy / vHere.w - vFrom.xy / vFrom.w) * vec2(1.78, 1.); float r = length(d), a = atan(d.y, d.x);
        float ray = n2(vec2(a * ${count.toFixed(1)}, time * .5)) * .6 + n2(vec2(a * ${(count * 2.7).toFixed(1)} + 9., time * .8)) * .4;
        float dust = .6 + .6 * n2(vHere.xy / vHere.w * 5. + time * .15);
        float edge = smoothstep(0., .15, vUv.x) * smoothstep(1., .85, vUv.x) * smoothstep(0., .1, vUv.y) * smoothstep(1., .7, vUv.y);
        gl_FragColor = vec4(tint * smoothstep(.42, .85, ray) * dust * edge * smoothstep(.05, .35, r) * exp(-r * 1.1), 1.);
      }`,
  });
}

/** Soft drifting haze on a flat card. */
export function mistMaterial(s: Shared, color: string, amount: number) {
  return new ShaderMaterial({
    ...see(false),
    uniforms: { time: s.time, tint: { value: new Color(color) }, amount: { value: amount } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vAt;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float time, amount; uniform vec3 tint; varying vec2 vUv; varying vec3 vAt;
      ${NOISE}
      void main() {
        vec2 p = vAt.xy * vec2(.0016, .005) + vec2(time * .05 + vAt.z, -time * .02);
        float d = n2(p * 1.5) * .6 + n2(p * 4.) * .4;
        float a = smoothstep(.2, .85, d) * smoothstep(0., .22, vUv.y) * pow(1. - vUv.y, 1.6) * smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x) * amount;
        gl_FragColor = vec4(tint * a, a);
      }`,
  });
}

/** Flames, one instance each, always upright. */
export function fireMaterial(s: Shared) {
  return new ShaderMaterial({
    ...see(true),
    uniforms: { time: s.time },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying float vId;
      void main() {
        vUv = uv; vec4 o = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); vId = o.x * .013 + o.z * .07;
        float k = length(instanceMatrix[0].xyz);
        vec3 side = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
        gl_Position = projectionMatrix * viewMatrix * vec4(o.xyz + side * position.x * k + vec3(0., position.y * length(instanceMatrix[1].xyz), 0.), 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time; varying vec2 vUv; varying float vId;
      ${NOISE}
      void main() {
        vec2 p = vec2(vUv.x * 2. - 1., vUv.y); float t = time * 1.9 + vId * 9.;
        float n = n2(vec2(p.x * 2.4 + vId, p.y * 3. - t * 1.7)) * .62 + n2(vec2(p.x * 6., p.y * 6.5 - t * 3.1)) * .38;
        float w = (1. - p.y) * .78 * smoothstep(-.02, .16, p.y);
        float d = 1. - abs(p.x + (n - .5) * p.y * 1.25) / max(w, .001) - p.y * .35 + (n - .5) * .85;
        float a = smoothstep(.0, .3, d);
        vec3 c = mix(vec3(.75, .02, .05), vec3(1.4, .32, .05), smoothstep(.1, .5, d)); c = mix(c, vec3(1.9, 1.25, .5), smoothstep(.5, 1., d));
        gl_FragColor = vec4(c * a, a);
      }`,
  });
}

export const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
