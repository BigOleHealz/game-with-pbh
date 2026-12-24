// Draws a rigged 3D character in the same inked, cel-shaded style as the 2D fighters.
// It is posed by the same joint angles, and rendered to a picture that goes where the 2D drawing would.
import {
  BackSide,
  BufferAttribute,
  FrontSide,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  NoColorSpace,
  OrthographicCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
  Color,
  type SkinnedMesh,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Pose } from './poses.ts';
import { clamp, rad, type Pt } from './rig.ts';

const BONES = 25;
/** How much bigger than life each part is drawn. Big heads and fists read better at fighting distance. */
const GROW: Record<string, number> = { head: 1.3, neck: 1.1, uarm: 1.14, farm: 1.14, hand: 1.42, foot: 1.12 };
/** Largest picture, in pixels across. */
const MAX = 1700;

const skin = /* glsl */ `
  uniform mat4 bones[${BONES}];
  attribute vec4 skinIndex, skinWeight;
  varying vec3 vN, vRest;
  varying vec2 vUv;
  uniform vec4 view; // middle x, middle y, half the width, ink width
  void main() {
    mat4 m = bones[int(skinIndex.x)] * skinWeight.x + bones[int(skinIndex.y)] * skinWeight.y
           + bones[int(skinIndex.z)] * skinWeight.z + bones[int(skinIndex.w)] * skinWeight.w;
    vec4 p = m * vec4(position, 1.0);
    vN = normalize(mat3(m) * normal);
    vRest = position;
    vUv = uv;
    p.xyz += vN * view.w;
    // a gentle perspective: things nearer the viewer are a little bigger
    gl_Position = vec4((p.xy - view.xy) / view.z, -p.z / 1000.0, 1.0 - p.z / 1500.0);
  }`;

const paint = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 rim, tint;
  uniform float dmg, side, alt, sleeve;
  varying vec3 vN, vRest;
  varying vec2 vUv;
  float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    vec2 e = vec2(0, 1);
    return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
               mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z);
  }
  void main() {
    vec3 n = normalize(vN), c = texture2D(map, vUv).rgb;
    float l = dot(c, vec3(.3, .59, .11));
    // the second player's clothes are dyed. Heads and bare arms are left alone
    float arm = step(.235, abs(vRest.x)) * step(-.2, vRest.y) * (1.0 - smoothstep(sleeve - .01, sleeve + .01, vRest.y));
    float cloth = alt * (1.0 - smoothstep(.6, .64, vRest.y)) * (1.0 - arm);
    c = mix(c, (l * .85 + .1) * tint, cloth * .75);
    // richer colour, and enough light in black clothes to read against the dark
    l = dot(c, vec3(.3, .59, .11));
    c = mix(vec3(l), c, 1.3);
    c = pow(max(c, 0.0), vec3(.86)) * 1.04 + vec3(.05, .035, .085) * (1.0 - smoothstep(.0, .3, l));
    // three flat tones instead of smooth shading
    float d = dot(n, normalize(vec3(side * .45, .62, .64)));
    float lit = smoothstep(.12, .16, d), mid = smoothstep(-.3, -.26, d);
    vec3 shade = mix(vec3(.36, .24, .56), vec3(.68, .56, .82), mid);
    c *= mix(shade, vec3(1), lit);
    // blood soaks in as health drops, running downwards
    if (dmg > .1) {
      float b = noise(vRest * vec3(17, 11, 17)) * .62 + noise(vRest * vec3(46, 13, 46) + 9.0) * .38;
      float edge = 1.0 - dmg * .5 + smoothstep(.6, .7, vRest.y) * .07; // less on faces
      c = mix(c, vec3(.42, .0, .08) * (.6 + .4 * lit), step(edge, b));
      c = mix(c, vec3(.8, .0, .13) * (.65 + .35 * lit), step(edge + .035, b));
    }
    // a hard rim of light from behind
    float back = smoothstep(.70, .76, 1.0 - n.z) * smoothstep(.1, .2, dot(n.xy, normalize(vec2(-side * .8, .6))));
    c = mix(c, rim, back * .85);
    gl_FragColor = vec4(c, 1.0);
  }`;

const ink = /* glsl */ `void main() { gl_FragColor = vec4(.027, .008, .059, 1.0); }`;

export interface Shot3 {
  pose: Pose;
  /** 1 faces right, -1 left. */
  face: number;
  hip: Pt;
  /** Middle of the picture and half its width, in world units. Down is positive, as on the canvas. */
  mid: Pt;
  half: number;
  /** Pixels per world unit. */
  density: number;
  dmg: number;
  /** Degrees the body and head turn towards the viewer. */
  turn: number;
  headTurn: number;
  /** 1 is a clenched fist, 0 an open hand. */
  fist: number;
  alt: boolean;
  sleeve: number;
  rim: string;
  tint: string;
  ink: number;
}

const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1),
  DOWN = new Vector3(0, -1, 0);
const rot = (axis: Vector3, deg: number) => new Quaternion().setFromAxisAngle(axis, deg * rad);
const chain = (...q: Quaternion[]) => q.reduce((a, b) => a.clone().multiply(b));

let gl: WebGLRenderer | undefined;
const camera = new OrthographicCamera();
function renderer() {
  if (!gl) {
    gl = new WebGLRenderer({ alpha: true, antialias: true });
    gl.outputColorSpace = LinearSRGBColorSpace; // colours go straight through, as on the 2D canvas
    gl.setSize(MAX, MAX, false);
    gl.setClearColor(0, 0);
  }
  return gl;
}

export class Puppet {
  /** World units per model unit. */
  readonly scale: number;
  private rest: Record<string, Vector3> = {};
  private index: Record<string, number> = {};
  private mats = Array.from({ length: BONES }, () => new Matrix4());
  private scene = new Scene();
  private body: ShaderMaterial;
  private view = { value: new Float32Array(4) };

  static async load(url: string, height: number) {
    const file = await new GLTFLoader().loadAsync(url);
    let mesh: SkinnedMesh | undefined;
    file.scene.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh;
    });
    if (!mesh) throw new Error(`${url} has no skeleton. Run tools/rig-model.py on it first.`);
    return new Puppet(mesh, height);
  }

  private constructor(skinned: SkinnedMesh, height: number) {
    const g = skinned.geometry;
    this.scale = height / 1.9;
    skinned.skeleton.bones.forEach((b, i) => {
      this.index[b.name] = i;
      this.rest[b.name] = new Vector3().setFromMatrixPosition(
        skinned.skeleton.boneInverses[i].clone().invert(),
      );
    });
    // whole numbers up to 24 survive as floats, and WebGL wants float attributes here
    g.setAttribute('skinIndex', new BufferAttribute(Float32Array.from(g.attributes.skinIndex.array), 4));
    const map = (skinned.material as unknown as { map: Texture }).map;
    map.colorSpace = NoColorSpace;
    map.anisotropy = 4;
    const shared = { bones: { value: this.mats }, view: this.view };
    this.body = new ShaderMaterial({
      vertexShader: skin.replace('vN * view.w', 'vN * 0.0'),
      fragmentShader: paint,
      side: FrontSide,
      uniforms: {
        ...shared,
        map: { value: map },
        rim: { value: new Color() },
        tint: { value: new Color() },
        dmg: { value: 0 },
        side: { value: 1 },
        alt: { value: 0 },
        sleeve: { value: 0 },
      },
    });
    const line = new ShaderMaterial({
      vertexShader: skin,
      fragmentShader: ink,
      side: BackSide,
      uniforms: shared,
    });
    for (const m of [this.body, line]) {
      const o = new Mesh(g, m);
      o.frustumCulled = false;
      this.scene.add(o);
    }
  }

  /** Distance between two joints in world units, at the size they are drawn. */
  length(a: string, b: string, grown = 1) {
    return this.rest[a].distanceTo(this.rest[b]) * this.scale * grown;
  }

  private place(name: string, at: Vector3, q: Quaternion, grow = GROW[name.replace(/[LR]$/, '')] ?? 1) {
    const k = this.scale * grow,
      p = this.rest[name];
    this.mats[this.index[name]]
      .makeRotationFromQuaternion(q)
      .scale(new Vector3(k, k, k))
      .multiply(new Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    this.mats[this.index[name]].premultiply(new Matrix4().makeTranslation(at.x, at.y, at.z));
  }
  /** Where joint `to` ends up when bone `from` has been placed. */
  private follow(from: string, to: string) {
    return this.rest[to].clone().applyMatrix4(this.mats[this.index[from]]);
  }
  /** Turn that hangs a limb bone straight down from its rest direction. */
  private hang(a: string, b: string) {
    return new Quaternion().setFromUnitVectors(this.rest[b].clone().sub(this.rest[a]).normalize(), DOWN);
  }

  private solve(o: Shot3) {
    const p = o.pose,
      s = o.face,
      near = s > 0 ? 'R' : 'L',
      far = s > 0 ? 'L' : 'R';
    const facing = (turn: number) => rot(Y, s * (90 - turn)),
      all = rot(Z, -s * p[10]),
      lean = (k: number) => rot(Z, -s * p[0] * k);
    // swinging one arm forward brings that shoulder with it
    const swing = clamp((p[2] - p[4]) * 0.2, -26, 34),
      chestTurn = o.turn - swing;
    this.place('pelvis', new Vector3(o.hip.x, -o.hip.y, 0), chain(all, lean(0.35), facing(o.turn)));
    this.place(
      'spine',
      this.follow('pelvis', 'spine'),
      chain(all, lean(0.9), facing((o.turn + chestTurn) / 2)),
    );
    this.place('chest', this.follow('spine', 'chest'), chain(all, lean(1.25), facing(chestTurn)));
    const head = p[0] * 0.45 + p[1] * 0.8;
    this.place(
      'neck',
      this.follow('chest', 'neck'),
      chain(all, rot(Z, -s * (p[0] * 0.6 + head * 0.4)), facing(o.headTurn)),
    );
    this.place('head', this.follow('neck', 'head'), chain(all, rot(Z, -s * head), facing(o.headTurn)));

    const limb = (
      n: string,
      up: string,
      lo: string,
      end: string,
      a: number,
      b: number,
      from: string,
      out: number,
      turn: number,
    ) => {
      const twist = facing(turn);
      this.place(
        up + n,
        this.follow(from, up + n),
        chain(all, rot(Z, s * a), rot(X, out), twist, this.hang(up + n, lo + n)),
      );
      const q = chain(all, rot(Z, s * b), rot(X, out * 0.4), twist, this.hang(lo + n, end + n));
      this.place(lo + n, this.follow(up + n, lo + n), q);
      return q;
    };
    for (const [n, i, z] of [
      [near, 2, -1],
      [far, 4, 1],
    ] as const) {
      const q = limb(n, 'uarm', 'farm', 'hand', p[i], p[i + 1], 'chest', z * 9, chestTurn);
      const inward = (deg: number) => rot(Z, (n === 'L' ? -1 : 1) * deg * o.fist);
      this.place('hand' + n, this.follow('farm' + n, 'hand' + n), q);
      this.place('fing' + n, this.follow('hand' + n, 'fing' + n), chain(q, inward(80)), GROW.hand);
      this.place('fend' + n, this.follow('fing' + n, 'fend' + n), chain(q, inward(172)), GROW.hand);
    }
    for (const [n, i, z] of [
      [near, 6, -1],
      [far, 8, 1],
    ] as const) {
      const turn = o.turn * 0.8;
      const q = limb(n, 'thigh', 'shin', 'foot', p[i], p[i + 1], 'pelvis', z * 5, turn);
      // feet lie flat as they near the ground
      const at = this.follow('shin' + n, 'foot' + n),
        flat = clamp(1 - (at.y - 16) / 40) * (Math.abs(p[10]) > 30 ? 0 : 1);
      const loose = chain(q, this.hang('shin' + n, 'foot' + n).invert());
      this.place('foot' + n, at, loose.slerp(facing(turn), flat));
    }
  }

  /** Draws the character and returns the picture, whose middle square of `size` pixels holds it. */
  render(o: Shot3) {
    const r = renderer(),
      size = Math.min(MAX, Math.ceil(o.half * 2 * o.density)),
      u = this.body.uniforms;
    this.solve(o);
    this.view.value.set([o.mid.x, -o.mid.y, o.half, o.ink]);
    u.rim.value.setStyle(o.rim, LinearSRGBColorSpace);
    u.tint.value.setStyle(o.tint, LinearSRGBColorSpace);
    u.dmg.value = o.dmg;
    u.side.value = o.face;
    u.alt.value = o.alt ? 1 : 0;
    u.sleeve.value = o.sleeve;
    r.setViewport(0, MAX - size, size, size); // top left, where drawImage counts from
    r.render(this.scene, camera);
    return { image: r.domElement, size };
  }
}
