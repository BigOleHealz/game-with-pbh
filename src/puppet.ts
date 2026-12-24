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
  NoColorSpace,
  ObjectSpaceNormalMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Skeleton,
  SkinnedMesh,
  SRGBColorSpace,
  Vector3,
  Vector4,
  WebGLRenderer,
  type BufferGeometry,
  type Object3D,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Face, Twist } from './acting.ts';
import type { Pose } from './poses.ts';
import { REAL } from './post.ts';
import { clamp, rad, type Pt } from './rig.ts';
import { grain, rich, type Surface } from './surface.ts';
import { INSIDE, MAX_WOUNDS, opened, type Blow, type Mark, type Splash, type Wounds } from './wounds.ts';
import { SkinBlood } from './world/blood.ts';

/** Largest picture, in pixels across. */
const MAX = 1700;

/** Wounds that open as the match takes its toll, whatever was hit, plus the belly. */
const TOLL = 9,
  COUNT = MAX_WOUNDS + TOLL;
/** Where the parts of a face are on the model at rest, looking straight at it. x is 0 in the middle. */
export interface Features {
  /** The middle of each eye: the one on the viewer's left, then the right. */
  eyes: [x: number, y: number][];
  /** Height of the eyebrows and of the tip of the chin. */
  brow: number;
  chin: number;
  /** Where the lips meet, half as wide as the mouth is, and how much lower that line is at the corners. */
  mouth: [x: number, y: number, half: number, droop: number];
}
/** The muscles of the face, shared by the skin and its outline. A face at rest is left exactly as it is. */
const muscles = /* glsl */ `
    uniform vec4 eyesAt, lips, moodA, moodB; // open, bite, corner on the +x side, on the -x side | brow, arch, lids, wide
    uniform vec3 faceAt; // eyebrows, chin, and how far forward the lips are
    uniform float alive, roll;
    const float DROP = .034;
    float lipLine(float x) { return lips.y - lips.w * x * x; }
    float hump(vec2 q) { return exp(-dot(q, q)); }`;
const pull = /* glsl */ `
    if (alive > 0. && position.y > faceAt.y - .05) {
      vec3 p = position;
      float x = p.x - lips.x, line = lipLine(x), t = clamp(abs(x) / lips.z, 0., 1.), bell = 1. - t * t;
      // the jaw swings down, the front of it furthest
      float below = smoothstep(line + .003, line - .003, p.y), ahead = smoothstep(faceAt.z - .1, faceAt.z - .012, p.z);
      float jaw = mix(bell, 1. - smoothstep(.05, .1, abs(x)), clamp((line - p.y) / .03, 0., 1.));
      vec3 by = vec3(0);
      by.y -= moodA.x * DROP * below * jaw * ahead * smoothstep(faceAt.y - .045, faceAt.y - .004, p.y);
      by.z -= moodA.x * .008 * below * jaw * ahead;
      float face = smoothstep(faceAt.z - .085, faceAt.z - .05, p.z);
      by.y += (1. - below) * bell * moodA.x * .005 * face * hump(vec2(0., (p.y - line) / .02));
      for (int i = 0; i < 2; i++) {
        float s = i == 0 ? 1. : -1., lift = i == 0 ? moodA.z : moodA.w;
        float corner = hump(vec2(p.x - lips.x - s * lips.z, p.y - lipLine(lips.z)) / .017) * face;
        by.xy += vec2(s * moodB.w * .007, lift * .010) * corner;
        vec2 eye = i == 0 ? eyesAt.zw : eyesAt.xy, q = p.xy - eye;
        // cheeks bunch up under a grin or a grimace
        by.y += (max(lift, 0.) * .005 + max(-moodB.z, 0.) * .003) * hump((p.xy - vec2(eye.x * 1.05, eye.y - .032)) / .02) * face;
        by.y += (q.y * (moodB.z < 0. ? moodB.z * .86 : moodB.z * .55) + min(moodB.z, 0.) * .0015) * hump(q / vec2(.03, .0125)) * face;
        float inner = hump((p.xy - vec2(s * .018, faceAt.x)) / vec2(.015, .013)) * face, outer = hump((p.xy - vec2(s * .046, faceAt.x)) / vec2(.018, .013)) * face;
        by.xy += vec2(s * min(moodB.x, 0.) * .004, moodB.x * (moodB.x < 0. ? .0075 : .010)) * inner;
        by.y += moodB.y * .0075 * outer;
      }
      transformed += by * alive;
    }`;
/** What the face shows that stretching the skin can't: the inside of the mouth, the whites of the eyes, and creases. */
const mask = /* glsl */ `
    if (alive > 0. && vRest.z > faceAt.z - .075 && vRest.y > faceAt.y - .01) {
      vec2 at = vFelt.xy;
      vec3 skinned = diffuseColor.rgb;
      float px = max(fwidth(at.y), .0002);
      for (int i = 0; i < 2; i++) {
        float s = i == 0 ? 1. : -1.;
        vec2 eye = i == 0 ? eyesAt.zw : eyesAt.xy, q = at - eye;
        float show = max(smoothstep(.35, .8, moodB.z), roll);
        if (show > .01 && abs(q.x) < .02) {
          float u = q.x / .0165, tall = (.0058 + max(moodB.z, 0.) * .0034 + min(moodB.z, 0.) * .006) * (1. - u * u);
          float in1 = smoothstep(-px, px, tall - abs(q.y));
          vec2 look = vec2(q.x - .001, q.y - roll * .011);
          float iris = 1. - smoothstep(.0046, .0046 + px * 1.5, length(look)), pupil = 1. - smoothstep(.0021, .0021 + px * 1.5, length(look));
          vec3 white = mix(vec3(.82, .76, .72), vec3(.62, .16, .13), smoothstep(.45, 1., abs(u)) * .7);
          vec3 c = mix(mix(white, vec3(.16, .09, .05), iris), vec3(.004), pupil);
          c *= .55 + .45 * smoothstep(tall, tall * .1, q.y);
          float rim = smoothstep(.0032, .0, abs(abs(q.y) - tall)) * step(abs(u), 1.05);
          diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.03, .012, .01), rim * show * .75), c, in1 * show);
        }
        // skin folds where it is pushed together
        float frown = max(-moodB.x, 0.) * hump((at - vec2(s * .0065, faceAt.x - .001)) / vec2(.0016, .008));
        float fold = max(max(moodA.z, moodA.w), max(moodA.y * moodA.x * 2.2, max(-moodB.z - .4, 0.)));
        vec2 f = at - vec2(lips.x + s * (lips.z + .009), lips.y + .012);
        frown = max(frown, clamp(fold, 0., 1.) * hump(vec2((f.x * s + f.y * .55) / .0022, f.y / .011)) * .8);
        float brow = max(moodB.x, 0.) * hump(vec2(at.x / .035, 1.)) * 2.7 * smoothstep(.35, .9, cos((at.y - faceAt.x) * 6.2832 / .0085)) * smoothstep(.008, .013, at.y - faceAt.x) * smoothstep(.036, .026, at.y - faceAt.x);
        diffuseColor.rgb *= 1. - .55 * min(1., frown + brow * .5);
      }
      float x = at.x - lips.x, w = lips.z * (1. + moodB.w * .22), u = x / w;
      if (moodA.x > .03 && abs(u) < 1.15 && vRest.y < lipLine(x) + .0045) {
        float bell = 1. - u * u, mid = lipLine(x) + (u > 0. ? moodA.z : moodA.w) * .009 * u * u;
        float top = mid + bell * moodA.x * .004, low = mid - bell * moodA.x * DROP * .97, gap = max(top - low, .0001);
        float in1 = smoothstep(-px, px, min(top - at.y, at.y - low));
        float away = min(abs(top - at.y), abs(at.y - low));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .012, .015), (1. - smoothstep(0., .0028, away)) * step(abs(u), 1.) * .8);
        float bite = moodA.y, tooth = mix(.0068, gap * .5, bite), under = mix(.0045, gap * .5, bite);
        vec3 c = vec3(.035, .0, .004);
        float tongue = smoothstep(1., .8, length(vec2(u / .62, (at.y - low - gap * .1) / (gap * .42))));
        c = mix(c, vec3(.42, .06, .07) * (.6 + .4 * smoothstep(low, mid, at.y)), tongue * (1. - bite));
        float gum = min(top - at.y, at.y - low), upper = step(top - tooth, at.y), lower = step(at.y, low + under);
        float cut = smoothstep(.28, .5, abs(fract(x / mix(.0052, .0044, 1. - upper) + .5 * (1. - upper)) - .5));
        vec3 enamel = vec3(.86, .8, .66) * (1. - cut * .6) * (.6 + .4 * smoothstep(.0, .003, gum)) * (1. - .45 * abs(u));
        enamel *= 1. - bite * (1. - smoothstep(.0003, .0014, abs(at.y - (low + under))));
        c = mix(c, enamel, max(upper, lower));
        diffuseColor.rgb = mix(diffuseColor.rgb, c, in1);
      }
      diffuseColor.rgb = mix(skinned, diffuseColor.rgb, alive);
    }`;
/** Whatever moved a long way since a moment ago is dragged out behind itself in uneven strands: a smear frame. */
const smearPars = /* glsl */ `
    uniform highp sampler2D wasBones;
    uniform float smear;
    mat4 wasMatrix(float i) {
      int j = int(i) * 4, w = textureSize(wasBones, 0).x;
      return mat4(texelFetch(wasBones, ivec2(j % w, j / w), 0), texelFetch(wasBones, ivec2((j + 1) % w, (j + 1) / w), 0),
        texelFetch(wasBones, ivec2((j + 2) % w, (j + 2) / w), 0), texelFetch(wasBones, ivec2((j + 3) % w, (j + 3) / w), 0));
    }
    float strand(vec3 p) { p = fract(floor(p * 62.) * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`;
const smearBody = /* glsl */ `
    if (smear > 0.) {
      vec4 v = vec4(unposed, 1.);
      vec3 was = (wasMatrix(skinIndex.x) * v * skinWeight.x + wasMatrix(skinIndex.y) * v * skinWeight.y
        + wasMatrix(skinIndex.z) * v * skinWeight.z + wasMatrix(skinIndex.w) * v * skinWeight.w).xyz - transformed;
      float far = length(was);
      if (far > 34.) {
        float behind = max(0., dot(normalize(objectNormal), was / far));
        transformed += was * smear * smoothstep(34., 100., far) * smoothstep(.05, .7, behind) * (.35 + .3 * strand(position));
      }
    }`;
/** Shared by the skin and its outline, so that both sink in where flesh is missing. */
const crater = /* glsl */ `
    uniform vec4 woundAt[${COUNT}], woundCut[${COUNT}], woundIn[${COUNT}];
    uniform int wounds;
    // from the middle of a wound (0) to its edge (1) and on
    float woundDist(int i, vec3 p, out vec3 k) {
      vec3 l = woundCut[i].xyz; float ll = dot(l, l), t = ll > 0. ? clamp(dot(p, l) / ll, -1., 1.) : 0.;
      k = p - l * t;
      return length(k) / (woundAt[i].w * (1. - .65 * t * t));
    }
    float woundOpen(int i) { return smoothstep(.2, .8, woundCut[i].w); }`;
const sink = /* glsl */ `
    for (int i = 0; i < wounds; i++) {
      vec3 k, q = position - woundAt[i].xyz; float s = woundDist(i, q, k);
      if (s > 1.) continue;
      float hard = abs(woundIn[i].w - 2.5) < 1. ? .16 : .42;
      transformed -= normal * woundAt[i].w * hard * woundOpen(i) * (1. - smoothstep(.25, .95, s));
    }`;

/** Shapes torn flesh and bone. */
const torn = /* glsl */ `
    if (raw > 0.0) {
      // tilt the surface by how the height changes from pixel to pixel
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
      float det = dot(dx, r1), size = length(vBone[0]);
      vec3 slope = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2) * size;
      normal = normalize(abs(det) * normal - slope);
    }`;
/** Changes to three.js's own lit material, so any light, shadow or fog in the scene still works on it. */
const dress = {
  vertexPars: /* glsl */ `
    attribute float _shade;
    varying mat3 vBone;
    varying vec3 vRest, vFelt;
    varying float vShade;`,
  vertex: /* glsl */ `
    vBone = mat3(skinMatrix);
    vRest = position;
    vShade = _shade;`,
  fragmentPars: /* glsl */ `
    uniform vec3 rim, tint, flesh;
    uniform float dmg, alt, sleeve, side;
    uniform sampler2D spat;
    varying mat3 vBone;
    varying vec3 vRest, vFelt;
    varying float vShade;
    ${muscles}
    float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float noise(vec3 p) {
      vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      vec2 e = vec2(0, 1);
      return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
                 mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z);
    }
    ${crater}
    float relief; // height of torn flesh and bone, in model units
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
    }
    // blood that landed on them, from anyone
    float spatter = texture2D(spat, vMapUv).r, spattered = smoothstep(.06, .1, spatter);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.36, .0, .012), vec3(.17, .0, .008), smoothstep(.15, .6, spatter)), spattered * .94);
    wet = max(wet, spattered);
    ${mask}
    relief = 0.0;
    float raw = -1.0, hole = 0.0, hem = 0.0, sore = 0.0, run = 0.0;
    int which = -1;
    vec3 rawK = vec3(0);
    if (wounds > 0) {
      float n1 = noise(vRest * 42.0), n2 = noise(vRest * 115.0 + 5.0),
        line = noise(vec3(vRest.x * 95.0, vRest.y * 5.0, vRest.z * 95.0));
      for (int i = 0; i < wounds; i++) {
        vec3 k, q = vRest - woundAt[i].xyz; float r = woundAt[i].w, depth = woundCut[i].w;
        if (dot(q, q) > .09) continue;
        float s = woundDist(i, q, k) + (n1 - .5) * .7 + (n2 - .5) * .3, open = woundOpen(i);
        sore = max(sore, (1.0 - smoothstep(.7, 2.1, s)) * min(1.0, depth * 2.2));
        if (depth > .2) { hole = max(hole, 1.0 - smoothstep(1.1, 1.14, s)); hem = max(hem, 1.0 - smoothstep(1.22, 1.27, s)); }
        // blood runs down from it in threads
        float side = length(k.xz) / r, fall = -q.y / (r * (1.0 + depth * 4.0));
        if (fall > 0.0) run = max(run, step(side, .95) * smoothstep(.52, .56, line - fall * .4) * step(fall, 1.0) * step(.15, depth));
        float deep = open - s;
        if (open > 0.0 && deep > raw) { raw = deep; which = i; rawK = q; }
      }
      // clothes tear and show the skin. Skin bruises
      float worn = (1.0 - smoothstep(.6, .64, vRest.y)) * (1.0 - arm);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .012, .02), hem * worn * .9);
      diffuseColor.rgb = mix(diffuseColor.rgb, flesh * (.8 + n1 * .3), hole * worn);
      float bare = max(1.0 - worn, hole);
      vec3 bruise = mix(vec3(.5, .3, .16), vec3(.3, .03, .1), smoothstep(.25, .6, sore));
      diffuseColor.rgb = mix(diffuseColor.rgb, bruise * (.35 + grey(diffuseColor.rgb) * 1.1), smoothstep(.12, .7, sore) * bare * .6);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .0, .01), run * .92);
      wet = max(wet, run);
      if (raw > 0.0) {
        float fibre = noise(vec3(vRest.x * 210.0, vRest.y * 34.0, vRest.z * 210.0));
        vec3 meat = mix(vec3(.2, .004, .012), vec3(.62, .022, .035), smoothstep(.3, .62, fibre));
        meat = mix(meat, vec3(.8, .32, .26), smoothstep(.68, .76, fibre) * .7);
        meat *= mix(1.0, .5, smoothstep(.3, .9, raw));
        vec3 c = mix(vec3(.09, .0, .006), vec3(.82, .5, .3), smoothstep(.04, .055, raw)); // a dark crust, a line of fat
        c = mix(c, meat, smoothstep(.075, .095, raw));
        relief = -.012 * smoothstep(.0, .2, raw) + (fibre - .5) * .004 * smoothstep(.1, .2, raw);
        float depth = woundCut[which].w, r = woundAt[which].w, kind = woundIn[which].w, in2 = raw - .13;
        if (depth > .62 && in2 > 0.0 && kind < 4.5) {
          vec3 g = woundIn[which].xyz;
          float bone = 0.0, up = 0.0;
          vec3 col = vec3(.95, .85, .62);
          if (kind < .5) { // a broken shaft along the limb
            float d = length(rawK - g * dot(rawK, g)) / (r * .42), a = dot(rawK, g) / r + (n2 - .5) * .5;
            bone = step(d, 1.0) * step(.09, abs(a - .1));
            up = sqrt(max(0.0, 1.0 - d * d)) * .016;
          } else if (kind < 1.5) { // ribs, with the breastbone in the middle
            float w = cos((vRest.y + abs(vRest.x) * .45) * 6.2832 / .036), b = abs(vRest.x) / .016;
            bone = max(step(-.05, w), step(b, 1.0));
            up = max(max(0.0, w) * .013, step(b, 1.0) * .014);
            c = mix(c, vec3(.1, .0, .012), .75);
          } else if (kind < 2.5) { // skull, cracked
            bone = 1.0 - (1.0 - smoothstep(.015, .035, abs(n1 - .5))) * .85;
            up = .008 * bone;
          } else if (kind < 3.5) { // teeth
            float x = abs(fract(rawK.x / .0165) - .5), y = abs(rawK.y);
            bone = step(x, .41) * step(.0025, y) * step(y, .0185 - x * x * .02);
            up = bone * .007; col = vec3(.92, .84, .66);
            c = mix(c, y < .0185 ? vec3(.03, .0, .004) : vec3(.55, .06, .08), .85);
          } else { // coils of gut
            float w = sin(vRest.y * 170.0 + sin(vRest.x * 95.0) * 2.4);
            bone = smoothstep(-.55, -.4, w); up = max(0.0, w) * .013;
            col = mix(vec3(.5, .09, .13), vec3(.85, .33, .36), smoothstep(-.3, .7, w));
            c = vec3(.06, .0, .01);
          }
          bone *= smoothstep(.0, .03, in2);
          col = mix(col, vec3(.45, .015, .02), smoothstep(.6, .66, n2) * .5 + (1.0 - smoothstep(.02, .1, in2)) * .4);
          c = mix(c, col, bone);
          relief += up * bone;
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, c, smoothstep(.0, .02, raw));
        wet = max(wet, smoothstep(.0, .05, raw) * .85);
      }
    }`,
  normal: /* glsl */ `
    normal = normalize(normalMatrix * (vBone * (texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0)));
${torn}`,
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
  wounds: Wounds;
  /** The colour of skin under torn clothes. */
  flesh: string;
  /** Degrees the body and head turn towards the viewer. */
  turn: number;
  headTurn: number;
  /** How the body turns about its own spine on top of that. Without it, the arms alone decide. */
  twist?: Twist;
  /** 1 is a clenched fist, 0 an open hand. */
  fist: number;
  alt: boolean;
  /** How far down the arms the clothes go, in model units. Below this they are bare. */
  sleeve: number;
  rim: string;
  tint: string;
  /** Width of the ink outline, in world units. */
  ink: number;
  mood: Face;
  /** How much of a smear there is, and a number that changes with every step of the game. */
  smear: number;
  tick: number;
  /** The outline takes on this colour, by this much. */
  glow: string;
  aura: number;
  /** What the near and far hands hold: a place in the world (y down), and how firmly from 0 to 1. */
  hands?: { x: number; y: number; z: number; k: number }[];
}
/** One fighter's figure, for a three.js scene. Leave `object` at the root, without a transform of its own. */
export interface Actor {
  object: Object3D;
  /** Vertices end up in world units: x right, y up, the ground at 0, z towards the viewer, the fight at z = 0. */
  pose(o: Shot3): void;
  /** The bone that carries the head, and where the neck is on the model. */
  head: { bone: number; neck: [number, number, number] };
  /** Blood on the skin. Whoever draws the scene has to update it. */
  blood: SkinBlood;
  /** Free what this figure alone holds on the graphics card. */
  dispose(): void;
}
/** Every few vertices of the body, to find where on it a blow landed. */
interface Skin {
  at: Float32Array;
  normal: Float32Array;
  /** The bone each one follows most. */
  bone: Uint8Array;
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
  /** Left out for models that were prepared without one. */
  private surface?: Surface;
  private skin: Skin;
  /** Wounds that open with the toll of the match: where, from what level, and how deep they get. */
  private toll: { mark: Mark; from: number; most: number }[];
  private features?: Features;
  /** The figure that render() photographs. */
  private sitter?: Actor;

  static async load(url: string, height: number, features?: Features) {
    const file = await new GLTFLoader().loadAsync(url);
    let mesh: SkinnedMesh | undefined;
    file.scene.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh;
    });
    const m = mesh?.material as MeshStandardMaterial | undefined;
    if (!mesh || !m?.normalMap || !mesh.geometry.attributes._shade)
      throw new Error(`${url} is not ready for the game. Run tools/rig-model.py on the Meshy file again.`);
    const surface = m.metalnessMap && m.emissiveMap && { orm: m.metalnessMap, kind: m.emissiveMap };
    return new Puppet(mesh, m.map!, m.normalMap, height, features, surface || undefined);
  }

  private constructor(
    skinned: SkinnedMesh,
    map: Texture,
    detail: Texture,
    height: number,
    features?: Features,
    surface?: Surface,
  ) {
    this.features = features;
    this.surface = surface;
    this.geometry = skinned.geometry;
    this.map = map;
    this.detail = detail;
    this.scale = height / 1.9;
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = detail.anisotropy = 8;
    const { gl } = (shared ??= studio());
    gl.initTexture(map); // now, not in the middle of a fight
    gl.initTexture(detail);
    if (surface) {
      surface.kind.colorSpace = NoColorSpace;
      for (const t of [surface.orm, surface.kind]) {
        t.anisotropy = 8;
        gl.initTexture(t);
      }
    }
    this.mats = skinned.skeleton.bones.map((b, i) => {
      this.index[b.name] = i;
      this.rest[b.name] = new Vector3().setFromMatrixPosition(
        skinned.skeleton.boneInverses[i].clone().invert(),
      );
      return new Matrix4();
    });
    this.skin = this.sample();
    this.toll = this.weak();
  }

  private sample(): Skin {
    const { position, normal, skinIndex, skinWeight } = this.geometry.attributes,
      STEP = 4,
      n = Math.floor(position.count / STEP),
      s: Skin = { at: new Float32Array(n * 3), normal: new Float32Array(n * 3), bone: new Uint8Array(n) };
    for (let i = 0; i < n; i++) {
      const v = i * STEP;
      let most = 0;
      for (let k = 0; k < 4; k++)
        if (skinWeight.getComponent(v, k) > most) {
          most = skinWeight.getComponent(v, k);
          s.bone[i] = skinIndex.getComponent(v, k);
        }
      for (let k = 0; k < 3; k++) {
        s.at[i * 3 + k] = position.getComponent(v, k);
        s.normal[i * 3 + k] = normal.getComponent(v, k);
      }
    }
    return s;
  }
  /** The front of the body at a place on the model as it stands at rest. */
  private front(x: number, y: number): Vector3 {
    const { at } = this.skin,
      best = new Vector3(x, y, 0);
    let score = -1e9;
    for (let i = 0; i < at.length; i += 3) {
      const s = at[i + 2] - Math.hypot(at[i] - x, at[i + 1] - y) * 6;
      if (s > score) {
        score = s;
        best.set(at[i], at[i + 1], at[i + 2]);
      }
    }
    return best;
  }
  private weak(): Puppet['toll'] {
    const r = this.rest,
      mid = (a: string, b: string, k: number) => r[a].clone().lerp(r[b], k),
      along = (a: string, b: string) => r[b].clone().sub(r[a]).normalize().toArray(),
      make = (
        p: Vector3,
        size: number,
        inside: Mark['inside'],
        from: number,
        most: number,
        cut: Mark['cut'] = [0, 0, 0],
        grain: Mark['grain'] = [0, 1, 0],
      ) => ({
        mark: { at: this.front(p.x, p.y).toArray(), r: size, depth: 0, cut, grain, inside },
        from,
        most,
      }),
      chest = r.chest.y,
      off = (p: Vector3, x: number, y: number) => new Vector3(p.x + x, p.y + y, 0);
    return [
      make(off(r.head, -0.045, 0.125), 0.013, 'meat', 0.15, 0.6, [0.03, 0.01, 0]),
      make(off(r.chest, 0.03, 0.09), 0.026, 'meat', 0.28, 0.6, [0.085, -0.05, 0]),
      make(mid('thighR', 'shinR', 0.5), 0.05, 'meat', 0.36, 0.7, [0, 0.02, 0]),
      make(mid('farmL', 'handL', 0.4), 0.04, 'limb', 0.45, 1, undefined, along('farmL', 'handL')),
      make(new Vector3(-0.07, chest - 0.02, 0), 0.1, 'ribs', 0.52, 1),
      make(mid('shinL', 'footL', 0.35), 0.046, 'limb', 0.62, 1, undefined, along('shinL', 'footL')),
      make(off(r.head, 0.045, 0.03), 0.033, 'teeth', 0.7, 1, [0.012, 0, 0]),
      make(mid('uarmR', 'farmR', 0.5), 0.045, 'limb', 0.76, 0.95, undefined, along('uarmR', 'farmR')),
    ];
  }

  /** Where on the skin a blow landed, on a figure whose bones are now at `bones`. */
  private land(b: Blow, bones: Bone[], wounds: Wounds): Mark {
    const { at, normal, bone } = this.skin,
      // not always on the very same spot, and a little way in from the edge of the body
      x = b.x + b.dir * 14 + (Math.random() - 0.5) * 26,
      y = -b.y + (Math.random() - 0.5) * 44;
    let best = 0,
      near = Infinity;
    for (let i = 0; i < bone.length; i++) {
      const m = bones[bone[i]].matrixWorld.elements,
        [px, py, pz] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]],
        nz = m[2] * normal[i * 3] + m[6] * normal[i * 3 + 1] + m[10] * normal[i * 3 + 2];
      if (nz < this.scale * 0.45) continue; // out of the viewer's sight
      const dx = m[0] * px + m[4] * py + m[8] * pz + m[12] - x,
        dy = m[1] * px + m[5] * py + m[9] * pz + m[13] - y,
        d = dx * dx + dy * dy;
      if (d < near) [best, near] = [i, d];
    }
    const name = Object.keys(this.index).find((k) => this.index[k] === bone[best])!,
      part = name.replace(/[LR]$/, ''),
      side = name.slice(part.length),
      next = { uarm: 'farm', farm: 'hand', thigh: 'shin', shin: 'foot' }[part],
      n = new Vector3().fromArray(normal, best * 3),
      // slashes run any way across the skin
      cut = b.slash
        ? new Vector3()
            .randomDirection()
            .cross(n)
            .normalize()
            .multiplyScalar(0.035 + b.force * 0.045)
        : new Vector3();
    return {
      at: new Vector3().fromArray(at, best * 3).toArray(),
      r: b.slash ? 0.014 + b.force * 0.017 : 0.028 + b.force * 0.04,
      depth: wounds.bite(b.force),
      cut: cut.toArray(),
      grain: next ? this.rest[next + side].clone().sub(this.rest[name]).normalize().toArray() : [0, 1, 0],
      inside: next
        ? 'limb'
        : part === 'head'
          ? 'skull'
          : part === 'chest' || part === 'spine'
            ? 'ribs'
            : 'meat',
    };
  }

  /** The place on the skin nearest to where blood landed, on a figure whose bones are now at `bones`. */
  private touch(s: Splash, bones: Bone[]): Vector3 {
    const { at, bone } = this.skin;
    let best = 0,
      near = Infinity;
    for (let i = 0; i < bone.length; i++) {
      const m = bones[bone[i]].matrixWorld.elements,
        [px, py, pz] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]],
        dx = m[0] * px + m[4] * py + m[8] * pz + m[12] - s.x,
        dy = m[1] * px + m[5] * py + m[9] * pz + m[13] + s.y,
        dz = m[2] * px + m[6] * py + m[10] * pz + m[14] - s.z,
        d = dx * dx + dy * dy + dz * dz;
      if (d < near) [best, near] = [i, d];
    }
    return new Vector3().fromArray(at, best * 3);
  }

  /** Distance between two joints in world units. */
  length(a: string, b: string) {
    return this.rest[a].distanceTo(this.rest[b]) * this.scale;
  }

  /** A figure with its own pose, blood and dye. The mesh and textures are shared. */
  actor(): Actor {
    const blood = new SkinBlood(this.geometry);
    const u = {
      spat: { value: blood.texture },
      rim: { value: new Color() },
      tint: { value: new Color() },
      dmg: { value: 0 },
      alt: { value: 0 },
      sleeve: { value: 0 },
      side: { value: 1 },
      ink: { value: 1 },
      rimLeft: { value: new Color() },
      rimRight: { value: new Color() },
      flesh: { value: new Color() },
      wounds: { value: 0 },
      woundAt: { value: Array.from({ length: COUNT }, () => new Vector4()) },
      woundCut: { value: Array.from({ length: COUNT }, () => new Vector4()) },
      woundIn: { value: Array.from({ length: COUNT }, () => new Vector4()) },
      eyesAt: { value: new Vector4() },
      lips: { value: new Vector4() },
      faceAt: { value: new Vector3() },
      moodA: { value: new Vector4() },
      moodB: { value: new Vector4() },
      roll: { value: 0 },
      alive: { value: 0 },
      smear: { value: 0 },
      wasBones: { value: null as Texture | null },
      glow: { value: new Color() },
      aura: { value: 0 },
    };
    const look = this.features;
    if (look) {
      const { eyes, brow, chin, mouth } = look;
      u.eyesAt.value.set(...eyes[0], ...eyes[1]);
      u.lips.value.set(...mouth);
      // beside the middle, where there may be a moustache in the way
      u.faceAt.value.set(brow, chin, this.front(mouth[0], mouth[1] - 0.008).z);
    }
    const belly: Mark = {
      at: this.front(0.015, this.rest.pelvis.y * 0.55 + this.rest.chest.y * 0.45).toArray(),
      r: 0.06,
      depth: 0,
      cut: [0.03, 0.012, 0],
      grain: [0, 1, 0],
      inside: 'guts',
    };
    const show = (w: Wounds) => {
      let n = 0;
      const put = (m: Mark, depth: number) => {
        if (depth <= 0) return;
        u.woundAt.value[n].set(...m.at, m.r);
        u.woundCut.value[n].set(...m.cut, depth);
        u.woundIn.value[n].set(...m.grain, INSIDE[m.inside]);
        n++;
      };
      for (const m of w.marks) put(m, m.depth);
      for (const t of this.toll) put(t.mark, opened(w.level, t.from, t.most));
      put(belly, w.belly);
      u.wounds.value = n;
    };
    const skin = new MeshStandardMaterial({
      map: this.map,
      normalMap: this.detail,
      normalMapType: ObjectSpaceNormalMap,
      roughness: 0.85,
    });
    skin.customProgramCacheKey = () => (this.surface ? 'rich' : 'plain');
    skin.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      const after = (code: string, chunk: string, add: string) =>
        code.replace(`#include <${chunk}>`, `#include <${chunk}>\n${add}`);
      s.vertexShader = after(
        after(s.vertexShader, 'common', dress.vertexPars + crater + muscles + smearPars),
        'skinnormal_vertex',
        dress.vertex,
      );
      s.vertexShader = after(
        s.vertexShader,
        'begin_vertex',
        `${sink}${pull}\nvFelt = transformed; vec3 unposed = transformed;`,
      );
      s.vertexShader = after(s.vertexShader, 'skinning_vertex', smearBody);
      let f = after(s.fragmentShader, 'common', dress.fragmentPars);
      if (this.surface) {
        s.uniforms.ormMap = { value: this.surface.orm };
        s.uniforms.kindMap = { value: this.surface.kind };
        s.uniforms.grainMap = { value: grain() };
        f = f.replace('#include <roughnessmap_fragment>', rich.roughness + dress.rough);
        f = f.replace('#include <metalnessmap_fragment>', rich.metal);
        f = after(f, 'common', rich.pars);
        f = after(f, 'map_fragment', rich.colour + dress.colour + rich.under);
        f = after(f, 'lights_physical_pars_fragment', rich.light);
        f = f.replace('#include <normal_fragment_maps>', rich.normal + torn);
        f = after(f, 'lights_fragment_end', rich.finish);
        s.fragmentShader = after(f, 'dithering_fragment', `gl_FragColor.a = ${REAL.toFixed(2)};`);
        return;
      }
      f = after(f, 'map_fragment', dress.colour);
      f = after(f, 'roughnessmap_fragment', dress.rough);
      f = f.replace('#include <normal_fragment_maps>', dress.normal);
      s.fragmentShader = after(f, 'lights_fragment_end', dress.light);
    };
    const line = new MeshBasicMaterial({ color: '#0b0412', side: BackSide });
    line.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float ink;${crater}${muscles}${smearPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>${sink}${pull}\nvec3 unposed = transformed;`,
        )
        .replace(
          '#include <skinning_vertex>',
          `#include <skinning_vertex>${smearBody}\ntransformed += normalize(objectNormal) * ink;`,
        )
        // set a little further back, so it outlines limbs and bodies but stays off noses and lips
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 behind = projectionMatrix * (mvPosition - vec4(0, 0, 16, 0));
          gl_Position.z = behind.z / behind.w * gl_Position.w;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 glow; uniform float aura;')
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, glow, aura);',
        );
    };

    const bones = this.mats.map(() => new Bone()),
      skeleton = new Skeleton(
        bones,
        bones.map(() => new Matrix4()),
      ),
      // where everything was a moment ago, for smears
      before = this.mats.map(() => new Bone()),
      ghost = new Skeleton(
        before,
        before.map(() => new Matrix4()),
      ),
      past: { mats: Matrix4[]; hip: Pt; face: number }[] = [];
    const limbs = new Set(
      Object.keys(this.index)
        .filter((k) => !/^(pelvis|spine|chest|neck|head)$/.test(k))
        .map((k) => this.index[k]),
    );
    const legs = ['L', 'R'].map((n) => ['thigh', 'shin', 'foot'].map((k) => this.index[k + n])),
      sole = new Vector3(),
      // a kick smears, but a leg that is only being stood on hardly does
      planted = (n: number) =>
        sole.copy(this.rest['foot' + 'LR'[n]]).applyMatrix4(this.mats[legs[n][2]]).y > 45 ? 0 : 0.8;
    let tick = -1;
    ghost.computeBoneTexture();
    u.wasBones.value = ghost.boneTexture;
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
      head: { bone: this.index.head, neck: this.rest.head.toArray() },
      blood,
      dispose() {
        blood.dispose();
        skeleton.dispose();
        ghost.dispose();
      },
      pose: (o) => {
        this.solve(o);
        bones.forEach((b, i) => b.matrixWorld.copy(this.mats[i]));
        if (o.tick !== tick) {
          tick = o.tick;
          const now =
            past.length > 2
              ? past.shift()!
              : { mats: this.mats.map(() => new Matrix4()), hip: o.hip, face: 0 };
          now.mats.forEach((m, i) => m.copy(this.mats[i]));
          now.hip = { ...o.hip };
          now.face = o.face;
          // turned round, or somewhere else entirely: nothing to join up
          const old = past[past.length - 1];
          if (old && (old.face !== o.face || Math.hypot(old.hip.x - o.hip.x, old.hip.y - o.hip.y) > 90))
            past.length = 0;
          past.push(now);
        }
        // once a smear has caught up in the pause of a blow, it is over
        else if (o.smear < 0.25) past.splice(0, past.length - 1);
        u.smear.value = past.length > 1 ? o.smear : 0;
        if (u.smear.value) {
          // arms and legs smear; the head and body only a little, so they can still be read
          before.forEach((b, i) => {
            const e = b.matrixWorld.copy(past[0].mats[i]).elements,
              now = this.mats[i].elements;
            const steady = !limbs.has(i)
              ? 0.75
              : legs[0].includes(i)
                ? planted(0)
                : legs[1].includes(i)
                  ? planted(1)
                  : 0;
            if (steady) for (let k = 0; k < 16; k++) e[k] += (now[k] - e[k]) * steady;
          });
          ghost.update();
        }
        const f = o.mood,
          left = o.face < 0; // the near side of the face is on the model's left when they look left
        u.alive.value = look ? 1 : 0;
        u.moodA.value.set(f.open, f.bite, left ? f.near : f.far, left ? f.far : f.near);
        u.moodB.value.set(f.brow, f.arch, f.lids, f.wide);
        u.roll.value = f.roll;
        u.glow.value.set(o.glow);
        u.aura.value = Math.min(1, o.aura * 1.2);
        for (const b of o.wounds.fresh.splice(0)) o.wounds.mark(this.land(b, bones, o.wounds));
        for (const s of o.wounds.splashes.splice(0))
          blood.add(this.touch(s, bones), (s.r * 1.6) / this.scale);
        show(o.wounds);
        u.flesh.value.set(o.flesh);
        u.rim.value.set(o.rim);
        u.tint.value.set(o.tint);
        u.dmg.value = o.dmg;
        u.alt.value = o.alt ? 1 : 0;
        u.sleeve.value = o.sleeve;
        u.side.value = o.face;
        // the light behind a fighter is stronger on the side away from the opponent
        const [away, toward] = o.face > 0 ? [u.rimLeft, u.rimRight] : [u.rimRight, u.rimLeft];
        away.value.set(o.rim).multiplyScalar(3.6);
        toward.value.set(o.rim).multiplyScalar(1.1);
        // a powered-up fighter burns round the edges
        u.ink.value = o.ink * (1 + o.aura * 1.6);
        outline.visible = o.ink > 0;
        if (this.surface) {
          // real surfaces stand out by their light, so there is no line until there is a glow
          u.ink.value = o.ink * o.aura * 1.8;
          u.aura.value = 1;
          outline.visible &&= o.aura > 0.02;
        }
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
      w = o.twist ?? { hips: 0, chest: swing, head: 0, roll: 0 },
      hipTurn = o.turn - w.hips,
      chestTurn = o.turn - w.chest,
      headTurn = o.headTurn + w.head,
      side = (k: number) => rot(X, w.roll * k);
    this.place(
      'pelvis',
      new Vector3(o.hip.x, -o.hip.y, 0),
      chain(all, side(0.4), lean(0.35), facing(hipTurn)),
    );
    this.place(
      'spine',
      this.follow('pelvis', 'spine'),
      chain(all, side(1), lean(0.9), facing((hipTurn + chestTurn) / 2)),
    );
    this.place('chest', this.follow('spine', 'chest'), chain(all, side(1.5), lean(1.25), facing(chestTurn)));
    const head = p[0] * 0.45 + p[1] * 0.8;
    this.place(
      'neck',
      this.follow('chest', 'neck'),
      chain(all, rot(Z, -s * (p[0] * 0.6 + head * 0.4)), facing((headTurn * 2 + chestTurn) / 3)),
    );
    this.place('head', this.follow('neck', 'head'), chain(all, rot(Z, -s * head), facing(headTurn)));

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
      const turn = (o.turn - w.hips * 0.7) * 0.8;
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
