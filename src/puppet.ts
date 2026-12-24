// Poses and draws a rigged 3D character. It moves by the same joint angles as the 2D fighters.
// actor() gives a figure to put in a three.js scene, and render() a picture for the 2D canvas.
import {
  BackSide,
  Bone,
  Color,
  DirectionalLight,
  HemisphereLight,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  ObjectSpaceNormalMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Skeleton,
  SkinnedMesh,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Object3D,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Pose } from './poses.ts';
import { clamp, rad, type Pt } from './rig.ts';

/** Largest picture, in pixels across. */
const MAX = 1700;

/** Changes to three.js's own lit material, so any light, shadow or fog in the scene still works on it. */
const dress = {
  vertexPars: /* glsl */ `
    attribute float _shade;
    varying mat3 vBone;
    varying vec3 vRest;
    varying float vShade;`,
  vertex: /* glsl */ `
    vBone = mat3(skinMatrix);
    vRest = position;
    vShade = _shade;`,
  fragmentPars: /* glsl */ `
    uniform vec3 rim, tint;
    uniform float dmg, alt, sleeve, side;
    varying mat3 vBone;
    varying vec3 vRest;
    varying float vShade;
    float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float noise(vec3 p) {
      vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      vec2 e = vec2(0, 1);
      return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
                 mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z);
    }
    float grey(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }`,
  colour: /* glsl */ `
    // the second player's clothes are dyed. Heads and bare arms are left alone
    float arm = step(.235, abs(vRest.x)) * step(-.2, vRest.y) * (1.0 - smoothstep(sleeve - .01, sleeve + .01, vRest.y));
    float cloth = alt * (1.0 - smoothstep(.6, .64, vRest.y)) * (1.0 - arm);
    diffuseColor.rgb = mix(diffuseColor.rgb, (sqrt(grey(diffuseColor.rgb)) * 1.1 + .06) * tint, cloth * .75);
    // blood soaks in as health drops, running downwards. Less on faces
    float wet = 0.0;
    if (dmg > .1) {
      float b = noise(vRest * vec3(17, 11, 17)) * .62 + noise(vRest * vec3(46, 13, 46) + 9.0) * .38;
      float edge = 1.0 - dmg * .5 + smoothstep(.6, .7, vRest.y) * .07;
      wet = smoothstep(edge, edge + .012, b);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.13, .0, .008), vec3(.5, .0, .014), smoothstep(edge + .02, edge + .05, b)), wet * .95);
    }`,
  normal: /* glsl */ `
    normal = normalize(normalMatrix * (vBone * (texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0)));`,
  rough: /* glsl */ `
    roughnessFactor = mix(roughnessFactor, .22, wet);`,
  light: /* glsl */ `
    // direct light falls in soft steps, like a cel, while the colours stay those of the model
    float lit = grey(reflectedLight.directDiffuse) * PI / max(grey(diffuseColor.rgb), .002);
    float steps = lit * 2.5, stepped = (floor(steps) + smoothstep(.3, .7, fract(steps))) / 2.5;
    reflectedLight.directDiffuse *= mix(1.0, stepped / max(lit, .001), .55) * mix(.55, 1.0, vShade);
    reflectedLight.indirectDiffuse *= vShade * vShade;
    reflectedLight.directSpecular *= vShade;
    reflectedLight.indirectSpecular *= vShade;
    // the fighter's own colour along the edge that faces away from the opponent
    vec3 smoothN = normalize(vNormal);
    float back = smoothstep(.62, .85, 1.0 - abs(smoothN.z)) * smoothstep(.1, .5, dot(smoothN.xy, normalize(vec2(-side, .5))));
    reflectedLight.directDiffuse += rim * (.12 + diffuseColor.rgb) * back * .45 * vShade;`,
};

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
  /** How far down the arms the clothes go, in model units. Below this they are bare. */
  sleeve: number;
  rim: string;
  tint: string;
  /** Width of the ink outline, in world units. */
  ink: number;
  /** What the near and far hands hold: a place in the world (y down), and how firmly from 0 to 1. */
  hands?: { x: number; y: number; z: number; k: number }[];
}
/** One fighter's figure, for a three.js scene. Leave `object` at the root, without a transform of its own. */
export interface Actor {
  object: Object3D;
  /** Vertices end up in world units: x right, y up, the ground at 0, z towards the viewer, the fight at z = 0. */
  pose(o: Shot3): void;
}

const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1),
  DOWN = new Vector3(0, -1, 0);
const rot = (axis: Vector3, deg: number) => new Quaternion().setFromAxisAngle(axis, deg * rad);
const chain = (...q: Quaternion[]) => q.reduce((a, b) => a.clone().multiply(b));

/** Lights and camera for pictures. A scene that holds an actor brings its own. */
function studio() {
  const gl = new WebGLRenderer({ alpha: true, antialias: true }),
    scene = new Scene(),
    camera = new PerspectiveCamera(),
    key = new DirectionalLight('#fff4e6', 3.5),
    back = new DirectionalLight('#ffd0e0', 1.1);
  gl.setSize(MAX, MAX, false);
  gl.setClearColor(0, 0);
  scene.add(new HemisphereLight('#ffffff', '#7a5a80', 1.4), key, back);
  return { gl, scene, camera, key, back };
}
let shared: ReturnType<typeof studio> | undefined;

export class Puppet {
  /** World units per model unit. */
  readonly scale: number;
  private rest: Record<string, Vector3> = {};
  private index: Record<string, number> = {};
  /** Where solve() puts its answer, one matrix for each bone. */
  private mats: Matrix4[];
  private geometry: BufferGeometry;
  private map: Texture;
  private detail: Texture;
  /** The figure that render() photographs. */
  private sitter?: Actor;

  static async load(url: string, height: number) {
    const file = await new GLTFLoader().loadAsync(url);
    let mesh: SkinnedMesh | undefined;
    file.scene.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh;
    });
    const m = mesh?.material as MeshStandardMaterial | undefined;
    if (!mesh || !m?.normalMap || !mesh.geometry.attributes._shade)
      throw new Error(`${url} is not ready for the game. Run tools/rig-model.py on the Meshy file again.`);
    return new Puppet(mesh, m.map!, m.normalMap, height);
  }

  private constructor(skinned: SkinnedMesh, map: Texture, detail: Texture, height: number) {
    this.geometry = skinned.geometry;
    this.map = map;
    this.detail = detail;
    this.scale = height / 1.9;
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = detail.anisotropy = 8;
    const { gl } = (shared ??= studio());
    gl.initTexture(map); // now, not in the middle of a fight
    gl.initTexture(detail);
    this.mats = skinned.skeleton.bones.map((b, i) => {
      this.index[b.name] = i;
      this.rest[b.name] = new Vector3().setFromMatrixPosition(
        skinned.skeleton.boneInverses[i].clone().invert(),
      );
      return new Matrix4();
    });
  }

  /** Distance between two joints in world units. */
  length(a: string, b: string) {
    return this.rest[a].distanceTo(this.rest[b]) * this.scale;
  }

  /** A figure with its own pose, blood and dye. The mesh and textures are shared. */
  actor(): Actor {
    const u = {
      rim: { value: new Color() },
      tint: { value: new Color() },
      dmg: { value: 0 },
      alt: { value: 0 },
      sleeve: { value: 0 },
      side: { value: 1 },
      ink: { value: 1 },
    };
    const skin = new MeshStandardMaterial({
      map: this.map,
      normalMap: this.detail,
      normalMapType: ObjectSpaceNormalMap,
      roughness: 0.85,
    });
    skin.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      const after = (code: string, chunk: string, add: string) =>
        code.replace(`#include <${chunk}>`, `#include <${chunk}>\n${add}`);
      s.vertexShader = after(
        after(s.vertexShader, 'common', dress.vertexPars),
        'skinnormal_vertex',
        dress.vertex,
      );
      let f = after(s.fragmentShader, 'common', dress.fragmentPars);
      f = after(f, 'map_fragment', dress.colour);
      f = after(f, 'roughnessmap_fragment', dress.rough);
      f = f.replace('#include <normal_fragment_maps>', dress.normal);
      s.fragmentShader = after(f, 'lights_fragment_end', dress.light);
    };
    const line = new MeshBasicMaterial({ color: '#0b0412', side: BackSide });
    line.onBeforeCompile = (s) => {
      s.uniforms.ink = u.ink;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float ink;')
        .replace(
          '#include <skinning_vertex>',
          '#include <skinning_vertex>\ntransformed += normalize(objectNormal) * ink;',
        )
        // set a little further back, so it outlines limbs and bodies but stays off noses and lips
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 behind = projectionMatrix * (mvPosition - vec4(0, 0, 16, 0));
          gl_Position.z = behind.z / behind.w * gl_Position.w;`,
        );
    };

    const bones = this.mats.map(() => new Bone()),
      skeleton = new Skeleton(
        bones,
        bones.map(() => new Matrix4()),
      );
    const add = (m: MeshStandardMaterial | MeshBasicMaterial) => {
      const o = new SkinnedMesh(this.geometry, m);
      o.bind(skeleton, new Matrix4());
      o.frustumCulled = false;
      return o;
    };
    const object = add(skin),
      outline = add(line);
    object.castShadow = object.receiveShadow = true;
    outline.name = 'ink';
    object.add(outline);
    return {
      object,
      pose: (o) => {
        this.solve(o);
        bones.forEach((b, i) => b.matrixWorld.copy(this.mats[i]));
        u.rim.value.set(o.rim);
        u.tint.value.set(o.tint);
        u.dmg.value = o.dmg;
        u.alt.value = o.alt ? 1 : 0;
        u.sleeve.value = o.sleeve;
        u.side.value = o.face;
        u.ink.value = o.ink;
        outline.visible = o.ink > 0;
      },
    };
  }

  private place(name: string, at: Vector3, q: Quaternion) {
    const k = this.scale,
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

    const still = new Quaternion();
    /** Turns that bring a hand to where it holds someone. The elbow stays on the side the pose has it. */
    const reach = (
      n: string,
      to: { x: number; y: number; z: number; k: number },
      a: number,
      b: number,
      from: string,
      out: number,
    ) => {
      const upper = DOWN.clone().applyQuaternion(chain(all, rot(Z, s * a), rot(X, out))),
        fore = DOWN.clone().applyQuaternion(chain(all, rot(Z, s * b), rot(X, out * 0.4))),
        shoulder = this.follow(from, 'uarm' + n),
        ua = this.length('uarm' + n, 'farm' + n),
        fa = this.length('farm' + n, 'fing' + n),
        way = new Vector3(to.x, -to.y, to.z).sub(shoulder),
        len = Math.max(Math.abs(ua - fa) + 4, Math.min(ua + fa - 1, way.length()));
      way.normalize();
      const along = (ua * ua + len * len - fa * fa) / (2 * len),
        side = upper.clone().addScaledVector(way, -upper.dot(way)).normalize(),
        elbow = way
          .clone()
          .multiplyScalar(along)
          .addScaledVector(side, Math.sqrt(Math.max(0, ua * ua - along * along))),
        hand = way.clone().multiplyScalar(len).sub(elbow);
      return [
        still.clone().slerp(new Quaternion().setFromUnitVectors(upper, elbow.normalize()), to.k),
        still.clone().slerp(new Quaternion().setFromUnitVectors(fore, hand.normalize()), to.k),
      ];
    };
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
      hand?: { x: number; y: number; z: number; k: number },
    ) => {
      const twist = facing(turn),
        [fixA, fixB] = hand?.k ? reach(n, hand, a, b, from, out) : [still, still];
      this.place(
        up + n,
        this.follow(from, up + n),
        chain(fixA, all, rot(Z, s * a), rot(X, out), twist, this.hang(up + n, lo + n)),
      );
      const q = chain(fixB, all, rot(Z, s * b), rot(X, out * 0.4), twist, this.hang(lo + n, end + n));
      this.place(lo + n, this.follow(up + n, lo + n), q);
      return q;
    };
    for (const [n, i, z] of [
      [near, 2, -1],
      [far, 4, 1],
    ] as const) {
      const q = limb(
        n,
        'uarm',
        'farm',
        'hand',
        p[i],
        p[i + 1],
        'chest',
        z * 9,
        chestTurn,
        o.hands?.[i === 2 ? 0 : 1],
      );
      const inward = (deg: number) => rot(Z, (n === 'L' ? -1 : 1) * deg * o.fist);
      this.place('hand' + n, this.follow('farm' + n, 'hand' + n), q);
      this.place('fing' + n, this.follow('hand' + n, 'fing' + n), chain(q, inward(80)));
      this.place('fend' + n, this.follow('fing' + n, 'fend' + n), chain(q, inward(172)));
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

  /** Draws the character and returns the picture, whose top left square of `size` pixels holds it. */
  render(o: Shot3) {
    const { gl, scene, camera, key, back } = (shared ??= studio()),
      size = Math.min(MAX, Math.ceil(o.half * 2 * o.density)),
      sitter = (this.sitter ??= this.actor()),
      away = 1500;
    sitter.pose(o);
    key.position.set(o.face * 0.55, 0.75, 0.9);
    back.position.set(-o.face, 0.5, -0.7);
    camera.fov = (2 * Math.atan(o.half / away)) / rad;
    camera.near = away - 600;
    camera.far = away + 600;
    camera.position.set(o.mid.x, -o.mid.y, away);
    camera.updateProjectionMatrix();
    scene.add(sitter.object);
    gl.setViewport(0, MAX - size, size, size); // where drawImage counts from
    gl.render(scene, camera);
    scene.remove(sitter.object);
    return { image: gl.domElement, size };
  }
}
