// Blood that has landed. On the floor it is a height map, so that drops run together into pools with a rim. On walls
// and objects it is laid over the triangles it hit. On fighters it is painted into the skin's own texture space.
import {
  AddEquation,
  BufferAttribute,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Matrix3,
  Matrix4,
  MaxEquation,
  Mesh,
  MeshStandardMaterial,
  OneFactor,
  OrthographicCamera,
  PlaneGeometry,
  RawShaderMaterial,
  ReverseSubtractEquation,
  Scene,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  BufferGeometry,
  type InstancedMesh,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import type { Stain } from '../fx.ts';
import { FIELD } from './floor.ts';
import { NOISE, see, type Shared } from './materials.ts';

/** Run something that draws into its own picture, and leave the renderer as it was. */
function aside(gl: WebGLRenderer, to: WebGLRenderTarget, wipe: boolean, draw?: () => void) {
  const was = gl.getRenderTarget(),
    auto = gl.autoClear;
  gl.setRenderTarget(to);
  gl.autoClear = false;
  if (wipe) gl.clear(true, false, false);
  draw?.();
  gl.autoClear = auto;
  gl.setRenderTarget(was);
}

/** How deep the blood on the floor is, seen from above. */
export class Pools {
  private map = new WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
  });
  private at: InstancedBufferAttribute;
  private more: InstancedBufferAttribute;
  private geometry = new InstancedBufferGeometry();
  private scene = new Scene();
  private camera = new OrthographicCamera();
  private reach: { value: number };
  private static MOST = 256;

  constructor(shared: Shared) {
    const g = this.geometry,
      quad = new PlaneGeometry(2, 2);
    this.reach = shared.reach;
    shared.stains.value = this.map.texture;
    g.index = quad.index;
    g.setAttribute('position', quad.attributes.position);
    this.at = new InstancedBufferAttribute(new Float32Array(Pools.MOST * 4), 4).setUsage(DynamicDrawUsage);
    this.more = new InstancedBufferAttribute(new Float32Array(Pools.MOST * 4), 4).setUsage(DynamicDrawUsage);
    g.setAttribute('at', this.at);
    g.setAttribute('more', this.more);
    const m = new Mesh(
      g,
      new RawShaderMaterial({
        glslVersion: GLSL3,
        uniforms: { reach: shared.reach },
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        // at: x, z, size, angle. more: how drawn out it is, how much blood, seed
        vertexShader: /* glsl */ `
          precision highp float; in vec3 position; in vec4 at, more; uniform float reach; out vec2 q; out vec3 m;
          void main() {
            q = position.xy; m = more.xyz; vec2 p = q * at.z * vec2(more.x, 1.);
            float c = cos(at.w), s = sin(at.w); p = mat2(c, s, -s, c) * p + at.xy;
            gl_Position = vec4(p.x / reach, (p.y - (${FIELD.back}.)) / ${FIELD.front - FIELD.back}. * 2. - 1., 0., 1.);
          }`,
        fragmentShader: /* glsl */ `
          precision highp float; in vec2 q; in vec3 m; out vec4 o; ${NOISE}
          void main() {
            float r = length(q), a = atan(q.y, q.x), s = m.z;
            // a middle with a ragged edge, and droplets flung out of it
            float edge = .42 + .2 * n2(vec2(cos(a), sin(a)) * 2.3 + s) + .3 * pow(n2(vec2(cos(a), sin(a)) * 6. + s), 3.);
            float f = max(0., 1. - r / edge); f = sqrt(f) * .7 + f * .3;
            vec2 g = q * 5.5 + s, c = floor(g); vec2 j = vec2(h2(c), h2(c + 7.3)) * .5 + .25;
            float dot_ = step(.7, h2(c + 3.1)) * smoothstep(.26, .1, length(fract(g) - j)) * smoothstep(1., .55, r);
            o = vec4(max(f, dot_ * .5) * m.y);
          }`,
      }),
    );
    m.frustumCulled = false;
    this.scene.add(m);
  }
  resize() {
    this.map.setSize(
      Math.min(4096, Math.round(this.reach.value * 2)),
      Math.round((FIELD.front - FIELD.back) * 0.9),
    );
  }

  /** Paint what has landed since the last frame. */
  update(gl: WebGLRenderer, stains: Stain[], wiped: boolean) {
    if (!wiped && !stains.length) return;
    aside(gl, this.map, wiped, () => {
      while (stains.length) {
        const some = stains.splice(0, Pools.MOST);
        some.forEach(({ x, z, r, vx, vz }, i) => {
          const v = Math.hypot(vx, vz);
          this.at.setXYZW(i, x, z, 5 + r * 2.5, v > 0.5 ? Math.atan2(vz, vx) : Math.random() * 6);
          this.more.setXYZW(
            i,
            1 + Math.min(1.9, v * 0.13),
            0.2 + Math.min(0.5, r * 0.028),
            Math.random() * 90,
            0,
          );
        });
        this.geometry.instanceCount = some.length;
        this.at.needsUpdate = this.more.needsUpdate = true;
        gl.render(this.scene, this.camera);
      }
    });
  }
}

/** The corners of a shape's triangles, ready to be searched. */
interface Faces {
  at: Float32Array;
  normal: Float32Array;
}
const known = new WeakMap<BufferGeometry, Faces>();
function facesOf(g: BufferGeometry): Faces {
  let f = known.get(g);
  if (!f) {
    const { position, normal } = g.attributes,
      ix = g.index?.array,
      n = ix ? ix.length : position.count,
      at = new Float32Array(n * 3),
      to = new Float32Array(n * 3);
    for (let i = 0, o = 0; i < n; i++, o += 3) {
      const v = ix ? ix[i] : i;
      at[o] = position.getX(v);
      at[o + 1] = position.getY(v);
      at[o + 2] = position.getZ(v);
      to[o] = normal.getX(v);
      to[o + 1] = normal.getY(v);
      to[o + 2] = normal.getZ(v);
    }
    known.set(g, (f = { at, normal: to }));
  }
  return f;
}
/** The shape that blood lies on. */
const skin = (m: Mesh) => (m.userData.wet as BufferGeometry | undefined) ?? m.geometry;
/** The blood on one mesh: a ring of triangles, where the newest take the place of the oldest. */
interface Coat {
  mesh: Mesh;
  next: number;
  room: number;
}
/** Triangles of blood that one mesh can wear from drops, and from bodies smashed into it. Layers of blood are slow to
 *  draw, so what flies about all the time gets few. */
const COAT = 1100,
  SMASHED = 8000;

/** A triangle in the corners of a splash's box, beside the runs and beyond the drops, which would show nothing. */
function bare(p: Float32Array) {
  let x = 9,
    X = -9,
    y = 9,
    Y = -9;
  for (let v = 0; v < 9; v += 3) {
    x = Math.min(x, p[v]);
    X = Math.max(X, p[v]);
    y = Math.min(y, p[v + 1]);
    Y = Math.max(Y, p[v + 1]);
  }
  if (x < 0.36 && X > -0.36) return false;
  // as in the shader: everything else is within .72 of (0, .38)
  return Math.hypot(Math.max(x, -X, 0), Math.max(y - 0.38, 0.38 - Y, 0)) > 0.72;
}

export class Splashes {
  private coats = new Map<Mesh, Coat>();
  private smashed = new Map<Mesh, Coat>();
  private material: MeshStandardMaterial;
  private time: { value: number };

  constructor(shared: Shared) {
    this.time = shared.time;
    this.material = new MeshStandardMaterial({
      color: new Color('#4a000a'),
      roughness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
      ...see(false),
      premultipliedAlpha: true,
    });
    this.material.onBeforeCompile = (s) => {
      s.uniforms.time = shared.time;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 spot; varying vec4 vSpot;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = spot;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec4 vSpot; uniform float time; ${NOISE}`)
        .replace(
          '#include <map_fragment>',
          `// a splat above the middle, and what runs down out of it
          vec2 q = vSpot.xy - vec2(0., .38); float r = length(q), a = atan(q.y, q.x), sd = vSpot.z;
          float edge = .34 + .16 * n2(vec2(cos(a), sin(a)) * 2.5 + sd) + .22 * pow(n2(vec2(cos(a), sin(a)) * 6. + sd), 3.);
          float bent = vSpot.x * 11. + sd + (n2(vec2(vSpot.y * 3., sd)) - .5) * .8, col = floor(bent), mid = abs(fract(bent) - .5);
          float long_ = h2(vec2(col, sd)), run = (.15 + 1.15 * long_ * long_) * step(.4, h2(vec2(sd, col))) * smoothstep(0., 2.2, time - vSpot.w);
          // each run is thin, and ends in a drop
          float thin = mix(.42, .13, smoothstep(0., .5, -q.y)) + .12 * smoothstep(.12, .03, abs(run + q.y - .06));
          float d = max(edge - r, step(abs(vSpot.x), .36) * step(q.y, 0.) * min((run + q.y) * 2., (thin - mid) * .6) * .4);
          vec2 g = vSpot.xy * 6. + sd, c = floor(g);
          d = max(d, step(.74, h2(c)) * (.22 - length(fract(g) - .5)) * step(r, .62) * .5);
          if (d < .0 || abs(vSpot.x) > 1. || abs(vSpot.y) > 1.) discard;
          diffuseColor.a = smoothstep(.0, .025, d) * .96;
          diffuseColor.rgb *= mix(1.7, .7, smoothstep(.0, .2, d));`,
        );
    };
  }

  /** Splash onto whatever part of `root` lies at `at`, for blood going the way of `dir`. False if nothing does. A `body`
   *  leaves more than a drop, and drops don't take its place. A mesh with `userData.dry` is behind glass, and one with
   *  `userData.wet` is that glass: the blood lies on that shape. */
  splat(root: Object3D, at: Vector3, dir: Vector3, size: number, body = false): boolean {
    root.updateWorldMatrix(true, true);
    const z = dir.clone().negate().normalize(),
      x = new Vector3(0, 1, 0).cross(z);
    if (x.lengthSq() < 0.05) x.set(1, 0, 0);
    const y = z.clone().cross(x.normalize()).normalize(),
      from = new Matrix4()
        .makeBasis(x.clone().multiplyScalar(size), y.multiplyScalar(size), z.multiplyScalar(size * 0.6 + 26))
        .setPosition(at)
        .invert(),
      seed = Math.random() * 90,
      hit: Mesh[] = [];
    root.traverseVisible((o) => {
      const m = o as Mesh;
      if (m.isMesh && !(m as InstancedMesh).isInstancedMesh && m.material !== this.material)
        if (
          m.userData.wet ||
          ((m.material as MeshStandardMaterial).isMeshStandardMaterial && !m.userData.dry)
        )
          hit.push(m);
    });
    return hit.filter((m) => this.wrap(m, from, z, seed, body)).length > 0;
  }

  /** Copy the triangles that lie in the box and face the blood. */
  private wrap(m: Mesh, from: Matrix4, toward: Vector3, seed: number, body: boolean): boolean {
    const box = from.clone().multiply(m.matrixWorld).elements,
      { at, normal } = facesOf(skin(m)),
      // the way the blood comes from, as this mesh has it
      way = toward.clone().applyMatrix3(new Matrix3().setFromMatrix4(m.matrixWorld).transpose()),
      p = new Float32Array(9),
      // blood that only grazes a side leaves nothing there
      steep = way.length() * 0.3;
    let coat = (body ? this.smashed : this.coats).get(m),
      laid = 0;
    for (let i = 0; i < at.length; i += 9) {
      if (normal[i] * way.x + normal[i + 1] * way.y + normal[i + 2] * way.z <= steep) continue;
      let out = false;
      for (let k = 0; k < 3 && !out; k++) {
        let lo = 9,
          hi = -9;
        for (let v = 0; v < 9; v += 3) {
          const q =
            box[k] * at[i + v] + box[k + 4] * at[i + v + 1] + box[k + 8] * at[i + v + 2] + box[k + 12];
          p[v + k] = q;
          if (q < lo) lo = q;
          if (q > hi) hi = q;
        }
        out = lo > 1 || hi < -1;
      }
      if (out || bare(p)) continue;
      laid++;
      coat ??= this.coat(m, body);
      const { position, normal: n, spot } = coat.mesh.geometry.attributes,
        o = coat.next * 3;
      for (let v = 0; v < 3; v++) {
        const j = i + v * 3;
        position.setXYZ(o + v, at[j], at[j + 1], at[j + 2]);
        n.setXYZ(o + v, normal[j], normal[j + 1], normal[j + 2]);
        spot.setXYZW(o + v, p[v * 3], p[v * 3 + 1], seed, this.time.value);
      }
      coat.next = (coat.next + 1) % coat.room;
    }
    if (!coat || !laid) return false;
    // send only what is new to the graphics card
    const first = coat.next - Math.min(laid, coat.room);
    for (const q of Object.values(coat.mesh.geometry.attributes) as BufferAttribute[]) {
      const k = q.itemSize * 3;
      q.addUpdateRange(Math.max(0, first) * k, (coat.next - Math.max(0, first)) * k);
      if (first < 0) q.addUpdateRange((first + coat.room) * k, -first * k);
      q.needsUpdate = true;
    }
    return true;
  }
  /** One blank coat, for the graphics card to get ready with. */
  sample() {
    return this.blank(3);
  }
  private blank(corners: number) {
    const g = new BufferGeometry();
    for (const [name, k] of [
      ['position', 3],
      ['normal', 3],
      ['spot', 4],
    ] as const)
      g.setAttribute(name, new BufferAttribute(new Float32Array(corners * k), k).setUsage(DynamicDrawUsage));
    const mesh = new Mesh(g, this.material);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    return mesh;
  }
  private coat(m: Mesh, body: boolean): Coat {
    const room = body ? Math.min(SMASHED, Math.max(COAT, facesOf(skin(m)).at.length / 9)) : COAT,
      mesh = this.blank(room * 3);
    m.add(mesh);
    const c = { mesh, next: 0, room };
    (body ? this.smashed : this.coats).set(m, c);
    return c;
  }

  /** Everything on `root` is clean again. Without one, everything everywhere. */
  wipe(root?: Object3D) {
    for (const coats of [this.coats, this.smashed])
      for (const [m, c] of coats) {
        let o: Object3D | null = m;
        while (root && o && o !== root) o = o.parent;
        if (!o) continue;
        c.mesh.removeFromParent();
        c.mesh.geometry.dispose();
        coats.delete(m);
      }
  }
}

/** Splashes painted at once. */
const DABS = 8;
/** Steps out of 255 that blood thins by at once, and the ticks each step stands for. A thick splash lasts 25 s. */
const FLAKE = 2,
  SLOW = 6,
  /** How many pixels wide the picture of the blood on a fighter is. */
  SHARP = 1024;
/** The blood on one 3D fighter, kept in a picture that is laid out like their other textures. */
export class SkinBlood {
  private map = new WebGLRenderTarget(SHARP, SHARP, { depthBuffer: false, generateMipmaps: false });
  readonly texture = this.map.texture;
  private waiting: Vector4[] = [];
  private dabs = Array.from({ length: DABS }, () => new Vector4());
  private nudge = { value: new Vector4() };
  private scene = new Scene();
  private camera = new OrthographicCamera();
  private material: RawShaderMaterial;
  private fresh = true;
  /** Ticks since the blood was last made thinner. */
  private age = 0;
  private fade: Mesh;

  constructor(body: BufferGeometry) {
    this.material = new RawShaderMaterial({
      glslVersion: GLSL3,
      uniforms: { dabs: { value: this.dabs }, nudge: this.nudge },
      depthTest: false,
      depthWrite: false,
      side: 2,
      transparent: true,
      blending: CustomBlending,
      blendEquation: MaxEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      vertexShader: /* glsl */ `
        precision highp float; in vec3 position, _part; in vec2 uv; uniform vec4 nudge; out vec3 p;
        void main() {
          p = position; gl_Position = vec4(uv * 2. - 1. + nudge.xy, 0., 1.);
          // eyes, teeth and the inside of the mouth have no place in the picture
          if (_part.x > .5 && _part.x < 4.5) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: /* glsl */ `
        precision highp float; in vec3 p; out vec4 o; uniform vec4 dabs[${DABS}], nudge; ${NOISE}
        void main() {
          float most = 0.;
          // a copy that is shifted by a pixel still has to paint every drop in the same place, or small ones turn into
          // crosses
          vec3 here = p + dFdx(p) * nudge.z + dFdy(p) * nudge.w;
          for (int i = 0; i < ${DABS}; i++) {
            if (dabs[i].w <= 0.) continue;
            vec3 d = (here - dabs[i].xyz) / dabs[i].w;
            if (dot(d, d) > 30.) continue;
            float a = n2(d.xy * 1.7 + dabs[i].xy * 40.);
            // it runs downwards in threads
            if (d.y < 0.) d.y *= mix(.9, .22, smoothstep(.45, .75, n2(vec2(d.x * 3.4 + dabs[i].y * 60., 3.))));
            float r = length(d);
            most = max(most, 1. - r * (.7 + a * .9));
            // drops around it, big ones and a fine spray, drawn out the way they flew
            vec2 flat_ = vec2(d.x + d.z * .7, d.y), way = flat_ / max(length(flat_), .001);
            for (int k = 0; k < 2; k++) {
              float fine = k == 0 ? 4. : 9.;
              vec2 g = flat_ * fine + dabs[i].xy * 90., c = floor(g), q = fract(g) - .3 - .4 * vec2(h2(c + 1.7), h2(c + 9.1));
              float size = .08 + h2(c + 5.) * .26;
              q -= way * dot(q, way) * .5;
              most = max(most, step(k == 0 ? .5 : .62, h2(c)) * step(r, k == 0 ? 1.7 : 2.3) * (size - length(q)) * (k == 0 ? 1.7 : 1.1));
            }
          }
          o = vec4(clamp(most, 0., 1.));
        }`,
    });
    const m = new Mesh(body, this.material);
    m.frustumCulled = false;
    this.scene.add(m);
    this.fade = new Mesh(
      new PlaneGeometry(2, 2),
      new RawShaderMaterial({
        glslVersion: GLSL3,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: CustomBlending,
        blendEquation: ReverseSubtractEquation,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `precision highp float; out vec4 o; void main() { o = vec4(${FLAKE}. / 255.); }`,
      }),
    );
    this.fade.frustumCulled = false;
  }
  /** Some ticks have passed in which blood dries: every splash shrinks from its edge towards the thick middle. */
  dry(ticks: number) {
    this.age += ticks;
  }
  /** `at` is a place on the model at rest, and `r` how far it spreads, in the model's units. */
  add(at: Vector3, r: number) {
    this.waiting.push(new Vector4(at.x, at.y, at.z, r));
    if (this.waiting.length > 64) this.waiting.shift();
  }
  update(gl: WebGLRenderer) {
    const thinner = this.age >= FLAKE * SLOW;
    if (!this.fresh && !this.waiting.length && !thinner) return;
    aside(gl, this.map, this.fresh, () => {
      if (thinner) gl.render(this.fade, this.camera);
      while (this.waiting.length) {
        const some = this.waiting.splice(0, DABS);
        this.dabs.forEach((d, i) => (some[i] ? d.copy(some[i]) : d.setScalar(0)));
        // drawn a pixel to each side as well, so that no seams show between the pieces of the skin
        for (const [x, y] of [
          [0, 0],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]) {
          this.nudge.value.set((x * 2) / SHARP, (y * 2) / SHARP, x, y);
          gl.render(this.scene, this.camera);
        }
      }
    });
    if (thinner) this.age = 0;
    this.fresh = false;
  }
  dispose() {
    this.map.dispose();
    this.material.dispose();
    this.fade.geometry.dispose();
    (this.fade.material as RawShaderMaterial).dispose();
  }
}
