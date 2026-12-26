// What the pieces of a stage are made of: textures painted in code, and materials that react to the fight.
import {
  AddEquation,
  CanvasTexture,
  Color,
  CustomBlending,
  DataTexture,
  DataUtils,
  HalfFloatType,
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
  /** How deep the blood on the floor is, across the arena and along FIELD. */
  stains: Value<Texture | null> = { value: null };
  reach = { value: 1200 };
  /** x, and how close to the floor (0 to 1), of each fighter. */
  feet = { value: [new Vector2(), new Vector2()] };
  /** The shadow of someone who is about to come down out of the sky: its x, how wide it is, and how dark. */
  loom = { value: new Vector3() };
  /** How dark it is under what touches the floor (red) and what hangs over it (green), and where in that picture a
   *  place is. See Contact. */
  contact: Value<Texture | null> = { value: null };
  contactAt = { value: new Matrix4() };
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
  /** How wet the place is, 0 to 1. */
  damp = { value: 0 };
  /** How much of the arena has melted away for the world that an ultimate opens (see trips.ts), 0 to 1, what the
   *  floor turns into, where it starts, and what burns at the edge. */
  gone = { value: 0 };
  ground: Value<Texture | null> = { value: null };
  goneAt = { value: 0 };
  edge = { value: new Vector3() };
  /** True while the floor's reflection is drawn, where details would be lost. */
  dim = { value: false };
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

export function texture(data: Uint8Array, size: number, color: boolean) {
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

/** The bottom of a steel tray, with rows of holes to drain it, scratched by everything that has been dropped on it.
 *  Alpha says where water collects. */
export function drain(): Rock {
  const S = 1024,
    N = 12,
    fine = clouds(S, 8, 6, 35),
    big = clouds(S, 3, 4, 341),
    brush = clouds(S, 64, 3, 393),
    h = new Float32Array(S * S),
    d = new Uint8Array(S * S * 4),
    w = S / N;
  for (let y = 0, i = 0; y < S; y++)
    for (let x = 0; x < S; x++, i++) {
      // every other row is moved along by half
      const row = Math.floor(y / w),
        fx = ((x + (row % 2 ? w / 2 : 0)) % w) - w / 2,
        fy = (y % w) - w / 2,
        // sheets of it are welded together, and have no holes there
        seam = Math.min(y, S - y),
        solid = row === 0 || row === N - 1,
        r = solid ? 99 : Math.hypot(fx, fy),
        rim = Math.min(1, Math.max(0, Math.abs(r - 19) / 5)),
        hole = Math.min(1, Math.max(0, (17 - r) / 2.5)),
        weld = Math.min(1, seam / 7),
        // scratches along it, and rust that starts at the holes
        g = brush[(y >> 0) * S + ((x >> 4) % S)],
        rust = Math.min(
          1,
          Math.max(0, (big[i] * 0.62 + fine[i] * 0.5 + Math.max(0, 1 - (r - 17) / 26) * 0.12 - 0.62) * 5),
        ),
        l =
          (0.8 + 0.34 * g) *
          (0.82 + 0.26 * big[i]) *
          (0.78 + 0.22 * weld) *
          (1.12 - 0.12 * rim) *
          (1 - hole * 0.94);
      h[i] = (1 - hole) * 0.55 + (1 - rim) * 0.16 + weld * 0.12 + g * 0.03 + fine[i] * 0.05;
      const wet = Math.max(0, Math.min(1, (0.6 - big[i]) * 3.4 + 0.2 + hole));
      d.set(
        [
          Math.min(255, l * (158 + rust * 22)),
          Math.min(255, l * (196 - rust * 92)),
          Math.min(255, l * (190 - rust * 128)),
          wet * 255,
        ],
        i * 4,
      );
    }
  return { map: texture(d, S, true), normalMap: bumps(h, S, 7) };
}

/** Fairground boards that run towards the viewer, with what is left of their paint. Alpha says where water collects. */
export function boards(): Rock {
  const S = 1024,
    N = 12,
    fine = clouds(S, 8, 6, 25),
    big = clouds(S, 3, 4, 241),
    grain = clouds(S, 64, 3, 293),
    h = new Float32Array(S * S),
    d = new Uint8Array(S * S * 4),
    w = S / N,
    bare = [150, 104, 76],
    coats = [
      [226, 206, 164],
      [104, 178, 162],
      [232, 168, 92],
      [214, 196, 160],
    ];
  for (let y = 0, i = 0; y < S; y++)
    for (let x = 0; x < S; x++, i++) {
      const n = Math.floor(x / w),
        fx = x - n * w,
        // each board is cut in two somewhere
        at = (((y - rand(n + 3) * S) % S) + S) % S,
        half = at < S * (0.4 + rand(n + 8) * 0.2) ? 0 : 1,
        end = Math.min(at, S - at, Math.abs(at - S * (0.4 + rand(n + 8) * 0.2))),
        edge = Math.min(1, Math.max(0, Math.min(fx, w - fx, end) - 1.5) / 4),
        nail = Math.hypot(Math.min(Math.abs(fx - w * 0.22), Math.abs(fx - w * 0.78)), end - 12) < 3.4 ? 1 : 0,
        // grain is noise pulled out along the board
        g = grain[(y >> 4) * S + ((x + n * 37) % S)],
        id = n * 2 + half,
        coat = coats[Math.floor(rand(id + 21) * coats.length)],
        left = Math.max(
          0,
          Math.min(1, (0.62 + rand(id) * 0.12 - big[i] * 0.5 - fine[i] * 0.42 - g * 0.12) * 9),
        ),
        l =
          (0.62 + fine[i] * 0.5 + (g - 0.45) * 0.5) *
          (0.14 + 0.86 * edge) *
          (1 - nail * 0.75) *
          (0.82 + rand(id + 5) * 0.3),
        wet = Math.max(0, Math.min(1, (0.5 - big[i]) * 4.2 + (1 - edge) * 0.35));
      h[i] = edge * 0.5 + g * 0.16 + left * 0.05 + rand(id + 9) * 0.06 - nail * 0.1;
      d.set(
        [0, 1, 2].map((k) => Math.min(255, (bare[k] + (coat[k] - bare[k]) * left) * l)),
        i * 4,
      );
      d[i * 4 + 3] = wet * 255;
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
export const keep = (glsl: string, a: number) =>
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

/** Cells along each side before `n2` repeats, and how many there are on the near side of 0. */
const CELLS = 512;
/** `h2` for whole numbers, as a graphics card works it out, and for the three cells next to each. */
const cells = () => {
  const { fround } = Math,
    n = CELLS,
    one = new Float32Array(n * n),
    fract = (v: number) => fround(v - Math.floor(v)),
    data = new Uint16Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      // the far half stands for the numbers below 0
      const a = fract(fround((x < n / 2 ? x : x - n) * fround(123.34))),
        b = fract(fround((y < n / 2 ? y : y - n) * fround(456.21))),
        by = fround(fround(a * fround(a + fround(45.32))) + fround(b * fround(b + fround(45.32))));
      one[y * n + x] = fract(fround(fround(a + by) * fround(b + by)));
    }
  for (let y = 0, i = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      for (const [r, d] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ])
        data[i++] = DataUtils.toHalfFloat(one[((y + d) % n) * n + ((x + r) % n)]);
  const t = new DataTexture(data, n, n, RGBAFormat, HalfFloatType);
  t.needsUpdate = true;
  return t;
};
/** The same as NOISE with a table to look it up in, for whatever covers much of the picture. It needs `known` among its
 *  uniforms. */
export const known = { cellPic: { value: cells() } };
export const KNOWN = /* glsl */ `
  uniform highp sampler2D cellPic;
  float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec4 c=texelFetch(cellPic,ivec2(i)&${CELLS - 1},0); return mix(mix(c.x,c.y,f.x),mix(c.z,c.w,f.x),f.y); }`;

/** The lake itself. */
export function waterMaterial(s: Shared) {
  return new ShaderMaterial({
    uniforms: {
      ...known,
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
      ${KNOWN}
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

/** For whatever melts with the arena: how much of a place in the world has gone, and how much burns there right now.
 *  Needs NOISE. */
export const MELT = /* glsl */ `
  uniform float gone, goneAt; uniform vec3 edge; uniform sampler2D sky; uniform mat4 skyAt;
  vec2 melted(vec3 p) {
    if (gone <= 0.) return vec2(0.);
    float left = gone * 1.5 - (n2(p.xz * .012 + p.y * .011) * .3 + n2(p.xy * .045) * .12 + min(1., length(p - vec3(goneAt, 100., 0.)) / 2400.) * .9);
    return vec2(smoothstep(0., .03, left), smoothstep(-.07, 0., left) * smoothstep(.06, .02, left) * step(gone, .999));
  }
  vec3 beyond(vec3 p) { vec4 q = skyAt * vec4(p, 1.); return texture2D(sky, q.xy / q.w * .5 + .5).rgb; }`;
export const melting = (s: Shared) => ({
  gone: s.gone,
  goneAt: s.goneAt,
  edge: s.edge,
  sky: s.sky,
  skyAt: s.skyAt,
});

/** Everything behind everything: shows the picture that post.ts paints of the sky. */
export function domeMaterial(s: Shared) {
  return new ShaderMaterial({
    side: 1,
    depthWrite: false,
    uniforms: { sky: s.sky, skyAt: s.skyAt, fogColor: s.fogColor, gone: s.gone },
    vertexShader: /* glsl */ `
      uniform mat4 skyAt; varying vec4 vSky; varying float vUp;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vSky = skyAt * w; vUp = normalize(position).y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D sky; uniform vec3 fogColor; uniform float gone; varying vec4 vSky; varying float vUp;
      void main() {
        vec3 c = texture2D(sky, vSky.xy / vSky.w * .5 + .5).rgb;
        gl_FragColor = vec4(mix(c, fogColor, smoothstep(.13, -.01, vUp) * .92 * (1. - gone)), 0.);
      }`,
  });
}

/** Shafts of light that stream towards the viewer from `from`, on a card that stands in the scene, so that whatever is
 *  nearer blocks them. */
export function shaftMaterial(s: Shared, from: Value<Vector3>, color: string, strength: number, count = 13) {
  return new ShaderMaterial({
    ...see(true),
    uniforms: { ...known, time: s.time, from, tint: { value: new Color(color).multiplyScalar(strength) } },
    vertexShader: /* glsl */ `
      uniform vec3 from; varying vec4 vHere, vFrom; varying vec2 vUv;
      void main() { vUv = uv; mat4 m = projectionMatrix * viewMatrix; vFrom = m * vec4(from, 1.); vHere = m * modelMatrix * vec4(position, 1.); gl_Position = vHere; }`,
    fragmentShader: /* glsl */ `
      uniform float time; uniform vec3 tint; varying vec4 vHere, vFrom; varying vec2 vUv;
      ${KNOWN}
      void main() {
        vec2 d = (vHere.xy / vHere.w - vFrom.xy / vFrom.w) * vec2(1.78, 1.); float r = length(d); vec2 way = d / max(r, .001); // not its angle, which has a seam
        float ray = n2(way * ${count.toFixed(1)} + time * .35) * .6 + n2(way * ${(count * 2.7).toFixed(1)} + 9. - time * .5) * .4;
        float dust = .6 + .6 * n2(vHere.xy / vHere.w * 5. + time * .15);
        float edge = smoothstep(0., .15, vUv.x) * smoothstep(1., .85, vUv.x) * smoothstep(0., .1, vUv.y) * smoothstep(1., .7, vUv.y);
        gl_FragColor = vec4(tint * smoothstep(.46, .88, ray) * dust * edge * smoothstep(.05, .35, r) * exp(-r * 1.1), 1.);
      }`,
  });
}

/** Soft drifting haze on a flat card. */
export function mistMaterial(s: Shared, color: string, amount: number) {
  return new ShaderMaterial({
    ...see(false),
    uniforms: { ...known, time: s.time, tint: { value: new Color(color) }, amount: { value: amount } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vAt;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float time, amount; uniform vec3 tint; varying vec2 vUv; varying vec3 vAt;
      ${KNOWN}
      void main() {
        vec2 p = vAt.xy * vec2(.0016, .005) + vec2(time * .05 + vAt.z, -time * .02);
        float d = n2(p * 1.5) * .6 + n2(p * 4.) * .4;
        float a = smoothstep(.2, .85, d) * smoothstep(0., .22, vUv.y) * pow(1. - vUv.y, 1.6) * smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x) * amount;
        gl_FragColor = vec4(tint * a, a);
      }`,
  });
}

/** Paper with a light behind it: a window with bars across it, or else a lantern. Its uv goes round it and up it. */
export function paperMaterial(s: Shared, color: string, power: number, bars: boolean) {
  return new ShaderMaterial({
    uniforms: {
      time: s.time,
      tint: { value: new Color(color).multiplyScalar(power) },
      fogColor: s.fogColor,
      fogDensity: s.fogDensity,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying float vId, vFar;
      void main() {
        vUv = uv; mat4 to = modelMatrix * instanceMatrix; vec4 w = to * vec4(position, 1.);
        ${bars ? 'vId = floor(w.x * .013) * 7.3 + floor(w.y * .017) * 3.1;' : 'vId = float(gl_InstanceID) * 1.7;'}
        vec4 v = viewMatrix * w; vFar = -v.z; vN = normalize((viewMatrix * to * vec4(normal, 0.)).xyz); gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time, fogDensity; uniform vec3 tint, fogColor; varying vec2 vUv; varying vec3 vN; varying float vId, vFar;
      ${NOISE}
      void main() {
        float own = h2(vec2(vId, 4.)), burn = .78 + .3 * n2(vec2(time * 3. + own * 50., own * 9.));
        vec3 c;
        ${
          bars
            ? `// a lamp stands low in the room, and now and then somebody walks past it who isn't quite somebody
        vec2 q = vUv - vec2(.5 + (own - .5) * .5, .28); float near_ = exp(-dot(q * vec2(1.5, 1.1), q * vec2(1.5, 1.1)) * 2.6);
        c = tint * (.12 + near_) * burn * mix(.45, 1.1, own) * mix(vec3(1.), vec3(1., .55, .5), smoothstep(.0, .9, length(q)));
        float walk = fract(time * .02 * (1. + own) + own * 7.) * 5. - 2.; vec2 b = vUv - vec2(walk, .0);
        float who = min(length((b - vec2(0., .62)) * vec2(1., 1.6)) - .16, max(abs(b.x) - .2 + .1 * b.y, b.y - .5)); who = min(who, max(abs(abs(b.x) - .12 - (b.y - .7) * .3) - .03, abs(b.y - .8) - .12));
        c *= mix(1., .16, smoothstep(.04, -.02, who));
        c *= .8 + .4 * n2(vUv * vec2(9., 26.) + vId); // the grain of the paper
        vec2 g = abs(fract(vUv * vec2(3., 5.)) - .5); float px = fwidth(vUv.x) * 3., py = fwidth(vUv.y) * 5.;
        float wood = max(smoothstep(.41 - px, .41 + px, g.x), smoothstep(.42 - py, .42 + py, g.y));
        c *= mix(1., .07, wood * clamp(1.4 - max(px, py) * 1.2, .3, 1.));`
            : `// brightest where the candle is, ribbed with wire, and painted with an eye that follows nobody
        float face = clamp(vN.z, 0., 1.), y = vUv.y;
        c = tint * mix(vec3(1., .4, .22), vec3(1.), face) * (.25 + 1.1 * face * exp(-pow((y - .34) * 2.7, 2.))) * burn;
        c *= .74 + .26 * abs(sin(y * 25.13)); c *= .82 + .3 * n2(vec2(vUv.x * 40., y * 22.) + vId * 9.);
        vec2 e = vec2((fract(vUv.x * 3.) - .5) * 2.1, y - .5); float lid = abs(e.y) - .17 * (1. - e.x * e.x * 2.4), ink = smoothstep(.035, .02, abs(lid)) * step(abs(e.x), .66);
        ink = max(ink, smoothstep(.1, .08, length(e * vec2(.9, 1.)))); c *= mix(vec3(1.), vec3(.3, .03, .03), ink);
        c *= mix(1., .05, smoothstep(.42, .45, abs(y - .5)));`
        }
        c = mix(fogColor, c, exp(-pow(vFar * fogDensity, 2.) * .6));
        gl_FragColor = vec4(c, ${SCENERY.toFixed(2)});
      }`,
  });
}
/** Light that hangs in the air or lies on the water around a lamp. On planes, whose uv runs from edge to edge. */
export function haloMaterial(color: string, power: number) {
  return new ShaderMaterial({
    ...see(true),
    uniforms: { tint: { value: new Color(color).multiplyScalar(power) } },
    vertexShader: `varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 tint; varying vec2 q; void main() { float r = max(0., 1. - length(q)); gl_FragColor = vec4(tint * (r * r * .55 + pow(r, 5.) * .8), 0.); }`,
  });
}

/** Flames, one instance each, always upright. */
export function fireMaterial(s: Shared) {
  return new ShaderMaterial({
    ...see(true),
    uniforms: { ...known, time: s.time },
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
      ${KNOWN}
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
