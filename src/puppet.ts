// Poses and draws a rigged 3D character.
// actor() gives a figure to put in a three.js scene, and render() a picture for the 2D canvas.
import {
  BackSide,
  Bone,
  Color,
  DirectionalLight,
  HemisphereLight,
  Matrix4,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  ObjectSpaceNormalMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Skeleton,
  SkinnedMesh,
  Sphere,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type BufferGeometry,
  type Object3D,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Face, Flare, Twist } from './acting.ts';
import { Cloth, fromTheBody, sway, swayed, type Hanging } from './cloth.ts';
import type { Foot } from './footwork.ts';
import type { Hold } from './hands.ts';
import type { Pose } from './poses.ts';
import { REAL } from './post.ts';
import { clamp, rad, type Pt } from './rig.ts';
import { NOISE, withNoise } from './noise.ts';
import { grain, rich, type Surface } from './surface.ts';
import { INSIDE, MAX_WOUNDS, opened, type Blow, type Mark, type Splash, type Wounds } from './wounds.ts';
import { SkinBlood } from './world/blood.ts';
import type { ModelLook } from './looks/model.ts';
import type { PlanId } from './world/plans.ts';
import { Butcher, Remains } from './world/remains.ts';
import { Bore, boreIn, borePars } from './world/bore.ts';
import { Crust, type Slab } from './world/crust.ts';
import { gnawIn, gnawPars, Inside, peekIn, peekPars, sunkIn, sunkPars } from './world/inside.ts';
import { screen } from './world/screen.ts';
import { joints as hinges } from './world/between.ts';
import { GUARD, POINT, type Carried } from './world/katana.ts';
import type { Flown, Worn } from './world/regalia.ts';
import { dress as cover, trim, tuck } from './world/covered.ts';
import { comb, layDown } from './world/comb.ts';
import { chart, fingers, fingersPars, type Digit } from './world/fingers.ts';
import { reader, strands, thin } from './world/strands.ts';
import { swiftMaterial } from './world/swift.ts';

/** Largest picture, in pixels across. */
const MAX = 1700;

/** Wounds that open as the match takes its toll, whatever was hit, plus the belly. */
const TOLL = 9,
  COUNT = MAX_WOUNDS + TOLL;
/** What tools/rig-model.py writes down about a fighter: where the parts of the face are at rest, looking straight at it,
 *  and the tips of the fingers. x is 0 in the middle. Eyes come in pairs, the one on the viewer's left first. */
interface Features {
  eyes: { colour: string; size: number }[];
  /** How far the two lids of each eye have to turn to meet, in radians. */
  shut: number[];
  /** Height of the eyebrows and of the tip of the chin. */
  brow: number;
  chin: number;
  /** How many times bigger than a person's the head is, if it is. */
  big?: number;
  /** Where the lips meet, half as wide as the mouth is, and how much lower that line is at the corners. */
  mouth: [x: number, y: number, half: number, droop: number];
  /** How many degrees the jaw drops when the mouth is wide open, if not 17 or less for a small mouth, and how many of
   *  those it hangs open in the model already. */
  gape?: number;
  ajar?: number;
  /** How long and straight the hair is, from 0 to 1. See src/world/strands.ts. */
  sleek?: number;
  /** Fur instead of hair. See src/world/strands.ts. */
  fur?: number[];
  tips: Record<'L' | 'R', [number, number, number][]>;
}
/** What a fighter's look says about their body. */
type Own = Pick<ModelLook, 'hands' | 'hair' | 'horn' | 'socks' | 'boxers' | 'belt' | 'plate' | 'scarf'>;
/** What tools/loosen.py writes down. */
interface Loose {
  /** How many numbers at the start of each list of triangles close up the body as it was before anything was cut loose. */
  solid: [near: number, far: number];
  chains: Hanging[];
}
const FINGERS = ['index', 'middle', 'ring', 'little'] as const;
/** What each vertex belongs to, in the first number of its `_part`. The second goes with the lips or eyes, and the third
 *  is how deep in the mouth it is, how far down a tooth, or how near the lashes. Skin is 0. */
const PART = /* glsl */ `
    #define EYE 1
    #define TOOTH 2
    #define LINING 3
    #define TONGUE 4
    #define LID 5
    #define CAP 6
    #define UNDER 7 // what clothes that hang loose hide, and cords
    #define LINING_OF_CLOTH 8
    #define STRAND 9 // a single hair, see src/world/strands.ts, with its shade behind the point, and how near its tip
    #define LASH 10`;
/** The muscles of the face, shared by the skin and its outline. A face at rest is left exactly as it is. */
const muscles = /* glsl */ `
    uniform vec4 lips, moodA, moodB; // open, bite, corner on the +x side, on the -x side | brow, arch, lids, wide
    uniform vec4 moodC; // squint, sneer, how much higher the eyebrow on the +x side is than the other, and blood in the face
    uniform vec2 eyeAt[2]; // the middle of the eye on the +x side, and of the other
    uniform vec3 faceAt; // eyebrows, chin, and how far forward the lips are
    uniform float big; // how many times bigger than a person's the head is. The rest is in a person's measures
    float lipLine(float x) { return lips.y - lips.w * x * x; }
    float hump(vec2 q) { return exp(-dot(q, q)); }`;
const pull = /* glsl */ `
    int part = int(_part.x + .5);
    if (part != EYE && part != TOOTH && part != TONGUE && position.y > (faceAt.y - .05) * big) {
      vec3 p = position / big;
      vec3 by = vec3(0);
      float face = smoothstep(faceAt.z - .085, faceAt.z - .05, p.z);
      if (part == LINING) face = 1. - smoothstep(.1, .6, _part.z);
      // the jaw is a bone. The lips draw back from the teeth on their own
      float bare = moodA.x * (.0022 + moodA.y * .0045);
      by.y += max(_part.y, 0.) * bare + min(_part.y, 0.) * bare * .9;
      by.z += abs(_part.y) * max(-moodB.w, 0.) * .005;
      if (part == LID || part == LASH) {
        // a lower lid that is pushed up goes round the ball, not through it
        vec2 e = (p.xy - eyeAt[p.x > 0. ? 0 : 1]) / vec2(.0215, .0135);
        by = vec3(0, 0, moodC.x * .0034 * smoothstep(1., .72, length(e)) * smoothstep(-.05, -.4, e.y));
      }
      for (int i = 0; i < 2; i++) {
        float s = i == 0 ? 1. : -1., lift = i == 0 ? moodA.z : moodA.w;
        float corner = hump(vec2(p.x - lips.x - s * lips.z, p.y - lipLine(lips.z)) / .017) * face;
        by.xy += vec2(s * moodB.w * .007, lift * .010) * corner;
        // cheeks bunch up under a grin or a grimace
        by.yz += vec2(.7, .5) * (max(lift, 0.) * .005 + max(-moodB.z, 0.) * .003) * hump((p.xy - vec2(s * .038, faceAt.x - .045)) / .02) * face;
        float inner = hump((p.xy - vec2(s * .018, faceAt.x)) / vec2(.015, .013)) * face, outer = hump((p.xy - vec2(s * .046, faceAt.x)) / vec2(.018, .013)) * face;
        by.xy += vec2(s * min(moodB.x, 0.) * .004, moodB.x * (moodB.x < 0. ? .0075 : .010)) * inner;
        by.y += (moodB.y * .0075 + s * moodC.z * .0055 - moodC.x * .002) * outer;
        by.y += (s * moodC.z * .003 - moodC.x * .002) * inner;
        // the cheek comes up under the eye, and the wing of the nose with the lip below it
        // The lids stay where they are, so the skin next to them has to as well
        float clear = smoothstep(1.1, 1.75, length((p.xy - eyeAt[i]) / vec2(.0215, .0135)));
        by += moodC.x * vec3(0, .0046, .0042) * hump((p.xy - eyeAt[i] + vec2(0, .0245)) / vec2(.02, .015)) * face * clear;
        by += moodC.y * vec3(s * .0008, .0036, .0006) * hump((p.xy - vec2(lips.x + s * .015, mix(lips.y, faceAt.x, .36))) / vec2(.01, .014)) * face * clear;
      }
      if (part != LID && part != LASH) by.y += max(_part.y, 0.) * moodC.y * .0022;
      // the nose wrinkles over bared teeth
      by.y += moodA.x * moodA.y * .003 * hump((p.xy - vec2(lips.x, mix(lips.y, faceAt.x, .42))) / vec2(.02, .014)) * face;
      transformed += by * big;
    } else if (part == EYE) transformed.z -= moodC.x * .0014 * big;`;
/** Creases where the face is pushed together, which are too fine for the shape itself. */
const mask = /* glsl */ `
    if ((part == 0 || part == LID) && vRest.z > (faceAt.z - .075) * big && vRest.y > (faceAt.y - .01) * big) {
      vec2 at = vFelt.xy / big;
      float crease = 0.;
      // a crease is never seen from the other half of the face, and muscles at rest make none. A face can fill the screen
      int i = at.x > 0. ? 0 : 1;
      float s = i == 0 ? 1. : -1.;
      if (moodB.x < 0.) {
        // between the eyebrows, further apart at the top, and never two the same
        vec2 q = at - vec2(0, faceAt.x + .001);
        float x = q.x * s - .0052 - q.y * .22 - .0011 * sin(q.y * 330. + s);
        float frown = max(-moodB.x, 0.) * hump(vec2(x / .0015, (q.y - s * .0015) / .0085));
        crease = max(crease, frown);
      }
      // from the wing of the nose round the corner of the mouth
      float fold = clamp(max(max(moodA.z, moodA.w), max(moodA.y * moodA.x * 1.6, max(-moodB.z - .4, 0.))) + moodC.x * .35 + moodC.y * .45, 0., 1.15);
      if (fold > 0.) {
        vec2 f = at - vec2(lips.x + s * (lips.z + .009), lips.y + .012);
        float along = (f.x * s + f.y * .55);
        crease = max(crease, fold * hump(vec2(along / .0021, f.y / .012)));
        dent += fold * .0011 * hump(vec2((along - .0075) / .0055, f.y / .013));
      }
      if (moodC.x > 0.) {
        // crow's feet, and the folds under an eye that is squeezed
        vec2 c = vec2((at.x - eyeAt[i].x) * s - .0185, at.y - eyeAt[i].y + .001);
        float far = length(c), turn = atan(c.y, c.x);
        crease = max(crease, moodC.x * .6 * smoothstep(.35, .95, cos((turn + far * 14.) * 7.5 + .3)) * smoothstep(1.05, .7, abs(turn)) * smoothstep(.001, .005, far) * smoothstep(.0155, .006, far));
        vec2 e = (at - eyeAt[i]) / vec2(.021, .0125);
        float ring = length(e);
        crease = max(crease, moodC.x * .5 * max(hump(vec2((ring - 1.05) / .13, 0)), hump(vec2((ring - 1.45) / .13, 0)) * .6) * smoothstep(-.25, -.6, e.y));
        dent += moodC.x * .0008 * hump(vec2((ring - 1.2) / .13, 0)) * smoothstep(-.25, -.6, e.y);
      }
      if (moodC.y > 0.) {
        // the side of the nose
        vec2 n = vec2(at.x * s - .0085, at.y - eyeAt[i].y + .004);
        crease = max(crease, moodC.y * .45 * smoothstep(.45, .95, cos((n.y - n.x * .9) * 1500.)) * hump(n / vec2(.0055, .0075)));
      }
      // across the forehead. Under a raised eyebrow it is only half of it
      float up = at.y - faceAt.x, lift = max(max(moodB.x, 0.) * hump(vec2(at.x / .036, 0)), max(moodB.y * .6 + sign(at.x) * moodC.z * .8, 0.) * hump(vec2((abs(at.x) - .034) / .02, 0)));
      crease = max(crease, lift * .85 * smoothstep(.45, .95, cos((up + .0014 * sin(at.x * 95.) - abs(at.x) * .05) * 6.2832 / .0088)) * smoothstep(.009, .015, up) * smoothstep(.037, .026, up));
      crease = min(crease, 1.) * smoothstep(faceAt.z * big - .075 * big, faceAt.z * big - .055 * big, vRest.z);
      dent -= crease * .0011;
      dent *= big;
      diffuseColor.rgb *= 1. - .36 * crease;
      if (DYED_SKIN) {
        // blood goes to the cheeks, the nose and the forehead first
        float warm = moodC.w > 0. ? .45 + .55 * hump((at - vec2(0, faceAt.x - .035)) / vec2(.07, .03)) : 1.;
        float edge = smoothstep(faceAt.z * big - .075 * big, faceAt.z * big - .03 * big, vRest.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, moodC.w > 0. ? diffuseColor.rgb * vec3(1.04, .68, .66) : mix(vec3(grey(diffuseColor.rgb)), diffuseColor.rgb, .55) * vec3(.96, 1., 1.), min(abs(moodC.w), 1.) * warm * edge * .6);
      }
    }`;
/** Eyes, teeth, tongue and the inside of the mouth, which no texture covers. */
const organs = /* glsl */ `
    dark = 1.0; gloss = -1.0;
    if (part == LID || part == 0) {
      // lashes, and the wet edge of the lips
      if (part == LID) diffuseColor.rgb *= 1.0 - .88 * smoothstep(.12, .7, vPart.z);
    } else if (part == EYE) {
      int i = int(vPart.y + .5);
      vec2 q = vMapUv - .5;
      float size = iris[i].w, r = length(q) / size, px = fwidth(r), turn = atan(q.y, q.x);
      float ring = noise(vec3(cos(turn) * 9.0, sin(turn) * 9.0, 3.0 + r)), fine = noise(vec3(cos(turn) * 24.0, sin(turn) * 24.0, r * 2.0));
      vec3 ball = mix(vec3(.56, .51, .47), vec3(.44, .2, .17), smoothstep(1.5, 3.2, r) * .85);
      ball = mix(ball, vec3(.5, .07, .06), smoothstep(.62, .78, noise(vec3(q * 330.0, 1.0)) * .6 + noise(vec3(q * 900.0, 4.0)) * .4) * smoothstep(1.3, 2.4, r) * (.35 + dmg * .5));
      vec3 colour = iris[i].rgb * (.55 + ring * .8 + fine * .5) * mix(1.5, .75, smoothstep(.35, .95, r));
      colour *= 1.0 - .8 * smoothstep(.78, 1.0, r);
      float hole = pupil;
      colour = mix(vec3(.003), colour, smoothstep(hole - px, hole + px + .06, r));
      ball = mix(colour, ball, smoothstep(1.0 - px - .05, 1.0 + px + .04, r));
      // the upper lid keeps the light off the top of it
      float below = lidAt[i] - (q.y + gaze.y);
      dark = mix(mix(.22, .7, cloudy), 1.0, smoothstep(-.01, .11, below));
      ball = mix(ball, vec3(grey(ball)) * vec3(1.12, 1.03, .95), cloudy);
      diffuseColor.rgb = ball;
      gloss = r < 1.1 ? .05 : .16;
    } else if (part == TOOTH) {
      float side = abs(vRest.x / big - lips.x) / lips.z;
      if (vPart.z > 1.5) { diffuseColor.rgb = vec3(.44, .12, .12) * (.8 + .4 * noise(vRest * 190.0)); gloss = .2; }
      else {
        diffuseColor.rgb = mix(vec3(.74, .69, .58), vec3(.58, .46, .3), smoothstep(.35, .95, vPart.z));
        gloss = .16;
      }
      // tusks stand outside the lips, where nothing shades them
      dark = vPart.y > .5 ? 1.0 : 1.0 - .72 * smoothstep(.35, 1.0, side);
    } else if (part == LINING) {
      diffuseColor.rgb = mix(mix(diffuseColor.rgb * .0 + flesh * vec3(.62, .3, .28), vec3(.36, .055, .06), smoothstep(.05, .4, vPart.z)), vec3(.05, .003, .006), smoothstep(.4, .95, vPart.z));
      dark = (1.0 - .8 * smoothstep(.1, .8, vPart.z)) * (1.0 - .8 * smoothstep(.04, .2, vPart.z) * smoothstep(.5, .95, abs(vRest.x / big - lips.x) / lips.z));
      gloss = mix(.24, .6, smoothstep(.1, .3, vPart.z)); // or the lights outside shine in the cheeks
    } else if (part == TONGUE) {
      diffuseColor.rgb = mix(vec3(.47, .13, .13), vec3(.2, .025, .03), smoothstep(.3, .9, vPart.z)) * (.75 + .5 * noise(vRest * 700.0));
      dark = 1.0 - .75 * smoothstep(.25, .8, vPart.z);
      gloss = .27;
    }`;
/** Shared by the skin and its outline, so that both sink in where flesh is missing. */
const crater = /* glsl */ `
    uniform vec4 woundAt[${COUNT}], woundCut[${COUNT}], woundIn[${COUNT}];
    uniform int wounds;
    varying float vNear; // above 0 near a wound and where blood runs down from it. Looking for wounds in every pixel is slow
    // from the middle of a wound (0) to its edge (1) and on
    float woundDist(int i, vec3 p, out vec3 k) {
      vec3 l = woundCut[i].xyz; float ll = dot(l, l), t = ll > 0. ? clamp(dot(p, l) / ll, -1., 1.) : 0.;
      k = p - l * t;
      return length(k) / (woundAt[i].w * (1. - .65 * t * t));
    }
    float woundOpen(int i) { return smoothstep(.2, .8, woundCut[i].w); }`;
const sink = /* glsl */ `
    vNear = -1.;
    if (_part.x < .5 || _part.x > 4.5) for (int i = 0; i < wounds; i++) {
      vec3 k, q = position - woundAt[i].xyz; float s = woundDist(i, q, k), r = woundAt[i].w;
      vNear = max(vNear, 3.2 - s);
      if (q.y < 0. && length(k.xz) < r * 1.4 && -q.y < r * (1.6 + woundCut[i].w * 4.)) vNear = max(vNear, 1.);
      if (s > 1.) continue;
      float hard = abs(woundIn[i].w - 2.5) < 1. ? .16 : .42;
      // Where flesh is missing, so is the hair: it goes in under the flesh. Only a part of a hair can be in there, so it
      // can't go far, or it is pulled into a long spike.
      if (_part.x > 8.5) { transformed -= normal * woundAt[i].w * .6 * smoothstep(1., .85, s); continue; }
      transformed -= normal * (_part.x > 7.5 ? -1. : 1.) * woundAt[i].w * hard * woundOpen(i) * (1. - smoothstep(.25, .95, s));
    }`;

/** Shapes torn flesh and bone. */
const torn = /* glsl */ `
    if (raw > 0.0 || relief != 0.0) {
      // tilt the surface by how the height changes from pixel to pixel
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
      float det = dot(dx, r1), size = length(vBone[0]);
      vec3 slope = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2) * size;
      normal = normalize(abs(det) * normal - slope);
    }`;
const PARTS = PART + '\nattribute vec3 _part;',
  WHICH = '\npart = int(vPart.x + .5);';
/** Changes to three.js's own lit material, so any light, shadow or fog in the scene still works on it. */
/** For the second player in clothes of several colours, each of which gets a dye of its own, and the hair too. */
const dyed = /* glsl */ `
    if (dyes[0].x >= 0.0 && part != EYE && (part == 0 || part > TONGUE)) {
      vec3 c = diffuseColor.rgb;
      float g = grey(c), most = max(c.r, max(c.g, c.b)) + .002,
        red = smoothstep(.45, .75, (c.r - max(c.g, c.b)) / most) * (1.0 - skin),
        pale = smoothstep(.25, .45, (c.g - c.r) / most) * smoothstep(.02, .12, c.g) * (1.0 - skin) * (1.0 - hair);
      vec3 to = (sqrt(g) * 1.35 + .05) * dyes[0];
      to = mix(to, dyes[1] * (c.r * 1.25 + .04), red);
      to = mix(to, dyes[2] * (g * 1.2 + .1), pale);
      to = mix(to, dyes[3] * (g * 1.5 + .12), hair);
      diffuseColor.rgb = mix(c, to, (1.0 - skin) * .94);
    }`;
const dress = {
  vertexPars: /* glsl */ `
    varying mat3 vBone;
    varying vec3 vRest, vFelt, vPart, vSmooth;
    varying float vShade;
    attribute float _shade;`,
  vertex: /* glsl */ `
    vBone = mat3(skinMatrix) * SWUNG;
    vRest = position;
    vPart = _part;
    vSmooth = normal;
    vShade = _shade;`,
  fragmentPars: /* glsl */ `
    uniform vec3 rim, tint, flesh, dyes[4];
    uniform float dmg, alt, coat, sleeve, side, toned;
    uniform vec3 tones[3]; // for skin, for whatever is red, gold or on fire, and for pale cloth
    uniform vec4 iris[2]; // colour, and how big it is
    uniform vec2 gaze, lidAt;
    uniform float pupil, cloudy;
    uniform sampler2D spat;
    varying mat3 vBone;
    varying vec3 vRest, vFelt, vPart, vSmooth;
    varying float vShade;
    ${PART}
    int part;
    float dark, gloss; // how little light gets in there, and how wet it is
    ${muscles}
    ${NOISE}
    ${crater}
    float relief; // height of torn flesh and bone, in model units
    float dent; // the same for creases and nails
    float grey(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }`,
  colour: /* glsl */ `
    ${organs}
    // the second player's clothes are dyed. Heads and bare arms are left alone
    float arm = step(.235, abs(vRest.x)) * step(-.2, vRest.y) * (1.0 - smoothstep(sleeve - .01, sleeve + .01, vRest.y));
    float cloth = alt * mix((1.0 - smoothstep(.6, .64, vRest.y)) * (1.0 - arm) * (1.0 - BARE), float(part == 0 || part == LID), coat);
    diffuseColor.rgb = mix(diffuseColor.rgb, (sqrt(grey(diffuseColor.rgb)) * 1.1 + .06) * tint, cloth * .75);
    if (toned > .5 && (part == 0 || part >= LID)) {
      // each colour of theirs has one that takes its place, and keeps its light and dark
      vec3 c = diffuseColor.rgb;
      float light = grey(c), warm = smoothstep(.45, .7, (c.r - c.b) / max(c.r, .004)) * step(c.g * .9, c.r);
      if (DYED_CLOTH) warm *= smoothstep(.3, .5, c.g / max(c.r, .004)); // old blood stays blood
      vec3 to = DYED_SKIN ? mix(tones[0] * light * 3.6, tones[1] * light * 4.2, warm) : mix(DYED_CLOTH ? tones[2] * (.15 + light * 1.7) : c, tones[1] * light * 4.2, warm);
      diffuseColor.rgb = to;
    }
    // blood soaks in as health drops, running downwards. Less on faces
    float wet = 0.0;
    if (dmg > .1 && part != EYE) {
      float b = noise(vRest * vec3(17, 11, 17)) * .62 + noise(vRest * vec3(46, 13, 46) + 9.0) * .38;
      float edge = 1.0 - dmg * .32 + smoothstep(.6, .7, vRest.y) * .07;
      wet = smoothstep(edge, edge + .012, b);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.13, .0, .008), vec3(.5, .0, .014), smoothstep(edge + .02, edge + .05, b)), wet * .95);
    }
    // blood that landed on them, from anyone. Cloth drinks it, and its pattern and folds still show. On skin it is a
    // film with a dry edge, and only the thick middle is wet. A face stays easier to read
    float worn = FABRIC((1.0 - smoothstep(.6, .64, vRest.y)) * (1.0 - arm) * (1.0 - BARE));
    float spatter = part == 0 || (part > TONGUE && part != UNDER) ? texture2D(spat, vMapUv).r * (1.0 - .25 * smoothstep(.62, .68, vRest.y)) : 0.0;
    // clots and thin spots, too fine for the picture it is painted in
    float clot = 0.0;
    if (spatter > .02) {
      spatter = max(0.0, spatter + (noise(vRest * vec3(150.0, 90.0, 150.0)) - .5) * .16 * smoothstep(.02, .25, spatter));
      clot = noise(vRest * vec3(64.0, 26.0, 64.0) + 3.0) - .5; // it runs, so it is drawn out downwards
    }
    // it creeps on along the threads of cloth, and gets paler on its way
    float spattered = mix(smoothstep(.05, .09, spatter), smoothstep(.02, .42, spatter + clot * .3 * smoothstep(.02, .2, spatter)), worn), thick = smoothstep(.1, .75, spatter + clot * 1.1 * smoothstep(.1, .35, spatter));
    vec3 drunk = diffuseColor.rgb * mix(vec3(.5, .07, .07), vec3(.36, .02, .025), thick) + vec3(.03, .0, .001);
    // the deeper it is, the less of the skin under it comes through, blue and green first
    vec3 film = diffuseColor.rgb * exp(-vec3(.55, 2.9, 2.6) * (.3 + thick * 3.4)) + vec3(.03, .0, .001) * thick;
    film *= 1.0 - .18 * smoothstep(.16, .08, spatter); // it dries from the edge
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(film, drunk, worn), spattered * .95);
    wet = max(wet * mix(1.0, .5, worn), spattered * mix(.3 + .7 * thick, .12 + .4 * thick, worn));
    ${mask}
    // a drop on skin stands up from it
    relief = dent + spattered * (.0006 + .0016 * thick) * (1.0 - worn);
    float raw = -1.0, hole = 0.0, rip = -1.0, sore = 0.0, run = 0.0;
    int which = -1;
    vec3 rawK = vec3(0);
    // a single hair is too thin to show any of this, and there are thousands
    if (wounds > 0 && vNear > 0.0 && (part == 0 || part > TONGUE) && part < STRAND) {
      float n1 = noise(vRest * 42.0), n2 = noise(vRest * 115.0 + 5.0),
        line = noise(vec3(vRest.x * 95.0, vRest.y * 5.0, vRest.z * 95.0));
      for (int i = 0; i < wounds; i++) {
        vec3 k, q = vRest - woundAt[i].xyz; float r = woundAt[i].w, depth = woundCut[i].w;
        if (dot(q, q) > .09) continue;
        float s = woundDist(i, q, k) + (n1 - .5) * .7 + (n2 - .5) * .3, open = woundOpen(i);
        sore = max(sore, (1.0 - smoothstep(.7, 1.8, s)) * min(1.0, depth * 2.2));
        if (depth > .2) rip = max(rip, 1.2 - s);
        // blood runs down from it in threads
        float side = length(k.xz) / r, fall = -q.y / (r * (1.0 + depth * 4.0));
        if (fall > 0.0) run = max(run, smoothstep(1.0, .8, side) * smoothstep(.5, .64, line + (n2 - .5) * .22 - fall * .4) * smoothstep(.0, .12, fall) * step(fall, 1.0) * step(.15, depth));
        float deep = open - s;
        if (open > 0.0 && deep > raw) { raw = deep; which = i; rawK = q; }
      }
      // clothes tear and show the skin. Skin bruises
      worn = min(FABRIC(1.0), (1.0 - smoothstep(.6, .64, vRest.y)) * (1.0 - arm));
      if (rip > -.6) {
        // the threads of the cloth, down and across
        vec3 bent = vRest + vec3(n1 - .5, n2 - .5, .5 - n1) * vec3(.03, .012, .03);
        float thread = max(noise(bent * vec3(330.0, 30.0, 330.0)), noise(bent * vec3(34.0, 380.0, 34.0)) * .9);
        rip -= (thread - .55) * .9;
        // some threads still hold
        hole = smoothstep(.0, .05, rip) * (1.0 - smoothstep(.74, .78, thread) * smoothstep(.75, .55, rip));
        // the edge is worn thin and full of blood
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.5, .13, .12) + vec3(.02, .0, .0), smoothstep(-.45, .0, rip + (n1 - .5) * .5) * worn * .85);
        // skin with blood smeared over it, in the shadow of the cloth near the edge
        vec3 bared = flesh * (.62 + n1 * .3 + n2 * .22) * exp(-vec3(.35, 2.3, 2.1) * smoothstep(.4, .75, line * .5 + n1 * .5));
        diffuseColor.rgb = mix(diffuseColor.rgb, bared * mix(.22, 1.0, smoothstep(.0, .5, rip)), hole * worn);
        relief -= .005 * smoothstep(-.05, .12, rip) * worn;
      }
      float bare = max(1.0 - worn, hole);
      vec3 bruise = mix(vec3(.5, .3, .16), vec3(.3, .03, .1), smoothstep(.25, .6, sore));
      diffuseColor.rgb = mix(diffuseColor.rgb, bruise * (.35 + grey(diffuseColor.rgb) * 1.1), smoothstep(.12, .7, sore) * bare * mix(.2, .72, smoothstep(.3, .62, n1 * .55 + n2 * .45)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .0, .01) * (.45 + n2 * .8), run * .92);
      wet = max(wet, run);
      if (raw > 0.0) {
        float fibre = noise(vec3(vRest.x * 210.0, vRest.y * 34.0, vRest.z * 210.0));
        vec3 meat = mix(vec3(.2, .004, .012), vec3(.62, .022, .035), smoothstep(.3, .62, fibre));
        meat = mix(meat, vec3(.8, .32, .26), smoothstep(.68, .76, fibre) * .7);
        meat *= mix(1.0, .5, smoothstep(.3, .9, raw));
        vec3 c = mix(vec3(.09, .0, .006), vec3(.62, .3, .18), smoothstep(.03, .065, raw) * (.4 + n2 * .6)); // a dark crust, a line of fat
        c = mix(c, meat, smoothstep(.075, .095, raw));
        relief = -.005 * hole * worn - .012 * smoothstep(.0, .2, raw) + (fibre - .5) * .004 * smoothstep(.1, .2, raw);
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
    normal = normalize(normalMatrix * (vBone * (part > 0 ? vSmooth : texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0)));
${torn}`,
  rough: /* glsl */ `
    if (gloss > 0.0) roughnessFactor = gloss;
    roughnessFactor = mix(roughnessFactor, .22, wet);`,
  light: /* glsl */ `
    // direct light falls in soft steps, like a cel, while the colours stay those of the model
    reflectedLight.directDiffuse *= dark;
    reflectedLight.indirectDiffuse *= dark;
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

/** Where something is that nobody has held for so many ticks. It ends up flat on the floor, along the fight line. */
function dropped(m: Matrix4, fell: number) {
  if (!fell) return m;
  const at = new Vector3(),
    turn = new Quaternion(),
    size = new Vector3();
  m.decompose(at, turn, size);
  const high = Math.max(1, at.y - 5),
    k = Math.min(1, fell / Math.sqrt(high / 0.42)),
    way = new Vector3(0, 1, 0).applyQuaternion(turn),
    flat = new Quaternion()
      .setFromUnitVectors(way, new Vector3(Math.sign(way.x) || 1, 0, 0.3).normalize())
      .multiply(turn);
  at.y -= high * k * k;
  return m.compose(at, turn.slerp(flat, k * k), size);
}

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
  /** How far the arms point away from the body to the side. */
  flare?: Flare;
  /** The shape of the near and the far hand. */
  hold: readonly [Hold, Hold];
  /** Degrees the eyes turn towards the opponent, and up. */
  gaze: readonly [number, number];
  alt: boolean;
  /** Fur from head to toe, so all of it is dyed. */
  coat?: boolean;
  /** What the skin, the warm colours and the pale cloth turn into, for someone who is dyed from head to toe. */
  tones?: readonly [string, string, string];
  /** How far down the arms the clothes go, in model units. Below this they are bare. */
  sleeve: number;
  rim: string;
  tint: string;
  /** Colours for the second player's clothes, trimmings, seams and hair, for those who don't have one colour all over. */
  dyes?: readonly string[];
  /** What is red on the first player, for those who have such a thing. */
  trim?: string;
  /** Width of the ink outline, in world units. */
  ink: number;
  mood: Face;
  /** A number that changes with every step of the game. */
  tick: number;
  /** How many slabs of hide they have left to break, for someone who has any. */
  plates?: number;
  /** The outline takes on this colour, by this much. */
  glow: string;
  aura: number;
  /** What the near and far hands hold: a place in the world (y down), and how firmly from 0 to 1. */
  hands?: { x: number; y: number; z: number; k: number }[];
  /** Hands that would go into the floor lie flat on it. */
  props?: boolean;
  /** Where the near and far feet stand, as src/footwork.ts has it. */
  feet?: readonly Foot[];
  /** How much of a turn from facing the other way is still to come: 1 is all of it. */
  about?: number;
  /** For whoever carries a sword. It is in the near hand, and points where the last number of the pose says. */
  armed?: {
    /** How bloody it is, from 0 to 1. */
    blood: number;
    /** How firmly the far hand holds it too, from 0 to 1. */
    both: number;
    /** While it is in its scabbard: how far in, and how firmly the near hand still holds it, from 0 to 1. */
    sheathed?: { by: number; hand: number };
  };
}
/** One fighter's figure, for a three.js scene. Leave `object` at the root, without a transform of its own. */
export interface Actor {
  object: Object3D;
  /** Switch between the full model and the lighter one. A new figure starts with the full one. */
  detail(near: boolean, hair?: number): void;
  /** Vertices end up in world units: x right, y up, the ground at 0, z towards the viewer, the fight at z = 0. */
  pose(o: Shot3): void;
  /** The bone that carries the head, those that hang from it, and where the neck is on the model. */
  head: { bone: number; with: number[]; neck: [number, number, number] };
  /** The middle of the near or far hand, as it is posed now. */
  palm(near: boolean): Vector3;
  /** And the ankle. */
  ankle(near: boolean): Vector3;
  /** The same figure for src/world/swift.ts, and how far its fastest part has gone since the step before. `halted` is
   *  for the pause of a blow. Call it once the figure is where it will be drawn. */
  swift: Object3D;
  trace(step: number, face: number, halted: boolean): number;
  /** Cut it into pieces, as it is posed now. The figure itself stays whole, for whoever draws it to hide. */
  carve(plan: PlanId): Remains;
  /** What is under the skin, for a scene to show. */
  inside: Inside;
  /** Open a hole right through their middle. */
  bore(on: boolean): void;
  /** Draw nothing of them below this height. 0 is all of them. */
  sink(to: number): void;
  /** Bring what they carry to where the bones are now. pose() does so too, so this is for bones moved after that. */
  carry(loose?: Flown | null, fell?: number): void;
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
/** 0 below a, 1 above b, and smooth between them. */
/** How high a wrist is above the floor when the hand lies flat on it, in model units. */
const WRIST = 0.03;
const ease = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Which limb a bone is part of, for wounds. The skeleton has more bones than there are places to be hurt. */
const partOf = (bone: string) =>
  /^(thumb|index|middle|ring|little)/.test(bone)
    ? 'hand'
    : /^(jaw|eye|lid)/.test(bone)
      ? 'head'
      : ({ elbow: 'farm', knee: 'shin' }[bone.replace(/[LR]$/, '')] ?? bone.replace(/\d?[LR]$/, ''));
/** How far a shoulder plate goes along with the arm. In degrees. */
const PLATE = 40;
/** tools/rig-model.py fixes a plate to the top of the arm, where skin always belongs to several bones. Give it its own. */
function loosenPlate({ skeleton, geometry }: SkinnedMesh, far: BufferGeometry, n: 'L' | 'R') {
  const from = skeleton.bones.findIndex((b) => b.name === 'uarm0' + n),
    own = new Bone();
  own.name = 'uarm3' + n;
  const to = skeleton.bones.push(own) - 1;
  skeleton.boneInverses.push(skeleton.boneInverses[from].clone());
  for (const g of [geometry, far]) {
    const { skinIndex, skinWeight } = g.attributes;
    for (let v = 0; v < skinIndex.count; v++)
      for (let k = 0; k < 4; k++)
        if (skinWeight.getComponent(v, k) > 0.999 && skinIndex.getComponent(v, k) === from)
          skinIndex.setComponent(v, k, to);
  }
}
const chain = (...q: Quaternion[]) => q.reduce((a, b) => a.clone().multiply(b));

/** How far a bone is turned about its own length, compared with the one it hangs from. In degrees. Folded right back,
 *  there is no telling, so it fades out before that. */
function twisted(parent: Quaternion, q: Quaternion, axis: Vector3) {
  const r = parent.clone().invert().multiply(q),
    by = (2 * Math.atan2(r.x * axis.x + r.y * axis.y + r.z * axis.z, r.w)) / rad,
    fold = axis.angleTo(axis.clone().applyQuaternion(r)) / rad;
  return clamp(by - 360 * Math.round(by / 360), -110, 110) * (1 - ease(105, 155, fold));
}

/** Lights and camera for pictures. A scene that holds an actor brings its own. */
function studio() {
  const scene = new Scene(),
    camera = new PerspectiveCamera(),
    key = new DirectionalLight('#fff4e6', 3.5),
    back = new DirectionalLight('#ffd0e0', 1.1);
  scene.add(new HemisphereLight('#ffffff', '#7a5a80', 1.4), key, back);
  return { scene, camera, key, back };
}
let shared: ReturnType<typeof studio> | undefined;
/** The graphics card starts at the bottom and darkens see-through edges. Canvases do neither. */
function develop({ data, width, height }: ImageData) {
  const line = width * 4,
    spare = new Uint8ClampedArray(line);
  for (let a = 0, b = (height - 1) * line; a < b; a += line, b -= line) {
    spare.set(data.subarray(a, a + line));
    data.copyWithin(a, b, b + line);
    data.set(spare, b);
  }
  for (let i = 3; i < data.length; i += 4) {
    const a = data[i];
    if (!a) continue;
    // nearly solid is how the skin is marked for the main picture
    if (a > 245) data[i] = 255;
    else for (let k = i - 3; k < i; k++) data[k] = (data[k] * 255) / a;
  }
}

export class Puppet {
  /** World units per model unit. */
  readonly scale: number;
  private rest: Record<string, Vector3> = {};
  private index: Record<string, number> = {};
  /** Where solve() puts its answer, one matrix for each bone. */
  private mats: Matrix4[];
  private geometry: BufferGeometry;
  /** The same body with a third of the triangles, for when the camera is not close. */
  private far: BufferGeometry;
  /** Single hairs over the hair of the full model. */
  private hairs: BufferGeometry | null;
  private scarf?: number;
  private map: Texture;
  private detail: Texture;
  /** Left out for models that were prepared without one. */
  private surface?: Surface;
  private skin: Skin;
  /** Wounds that open with the toll of the match: where, from what level, and how deep they get. */
  private toll: { mark: Mark; from: number; most: number }[];
  private face: Features;
  /** Hair and clothes that hang loose. None on models that tools/loosen.py has not seen. */
  private hanging: Hanging[];
  private solid?: Loose['solid'];
  private short = false;
  private socks?: number;
  private boxers?: number;
  private belt?: ModelLook['belt'];
  /** How each hand is built: see measure(). */
  private built: Record<'L' | 'R', ReturnType<Puppet['measure']>>;
  private cutter?: Butcher;
  /** Makes what they carry, for whoever carries something. */
  carries?: () => Carried;
  /** The same for what they wear on the head. */
  wears?: () => Worn;
  /** Where solve() puts that: from the hand and from the hip. */
  private held = { hand: '', inHand: new Matrix4(), onHip: new Matrix4() };
  /** The figure that render() photographs. */
  private sitter?: Actor;

  static async load(url: string, height: number, own: Own = {}) {
    const file = await new GLTFLoader().loadAsync(url);
    let mesh: SkinnedMesh | undefined, far: SkinnedMesh | undefined;
    file.scene.traverse((o) => {
      const m = o as SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      if (m.userData.fighter) mesh = m;
      else far = m;
    });
    const m = mesh?.material as MeshStandardMaterial | undefined;
    if (!mesh || !far || !m?.normalMap || !mesh.geometry.attributes._part)
      throw new Error(`${url} is not ready for the game. Run tools/rig-model.py on the Meshy file again.`);
    const surface = m.metalnessMap && m.emissiveMap && { orm: m.metalnessMap, kind: m.emissiveMap };
    return new Puppet(
      mesh,
      far.geometry,
      m.map!,
      m.normalMap,
      height,
      JSON.parse(mesh.userData.fighter as string) as Features,
      JSON.parse((mesh.userData.cloth as string | undefined) ?? 'null') as Loose | null,
      surface || undefined,
      own,
    );
  }

  private constructor(
    skinned: SkinnedMesh,
    far: BufferGeometry,
    map: Texture,
    detail: Texture,
    height: number,
    face: Features,
    loose: Loose | null,
    surface?: Surface,
    own: Own = {},
  ) {
    if (own.plate) loosenPlate(skinned, far, own.plate);
    this.hanging = fromTheBody(
      loose?.chains ?? [],
      skinned.skeleton.bones.map((b) => b.name),
    );
    this.solid = loose?.solid;
    this.face = face;
    this.surface = surface;
    this.geometry = skinned.geometry;
    this.far = far;
    const kind = surface && reader(surface.kind),
      colour = surface && reader(map);
    if (kind && colour) for (const g of [this.geometry, far]) cover(g, kind, colour);
    if (colour) for (const g of [this.geometry, far]) trim(g, colour);
    if (own.belt) for (const g of [this.geometry, far]) tuck(g, own.belt[1]);
    if (kind && own.horn) layDown([this.geometry, far], own.horn, kind);
    this.short = !!own.hair;
    this.scarf = own.scarf;
    this.socks = own.socks;
    this.boxers = own.boxers;
    this.belt = own.belt;
    const hat = own.hair === 'under a hat',
      locks = kind && own.hair ? [this.geometry, far].map((g) => comb(g, kind, { ...face, hat })) : [];
    this.hairs = surface
      ? strands(skinned.geometry, { ...face, kind: surface.kind, map, hat, out: locks[0]?.out })
      : null;
    for (const l of locks) l.apply();
    this.map = map;
    this.detail = detail;
    this.scale = height / 1.9;
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = detail.anisotropy = 8;
    if (surface) {
      surface.kind.colorSpace = NoColorSpace;
      surface.orm.anisotropy = surface.kind.anisotropy = 8;
    }
    this.mats = skinned.skeleton.bones.map((b, i) => {
      this.index[b.name] = i;
      this.rest[b.name] = new Vector3().setFromMatrixPosition(
        skinned.skeleton.boneInverses[i].clone().invert(),
      );
      return new Matrix4();
    });
    // where a hand takes hold of things: the middle of it
    for (const n of ['L', 'R'] as const) {
      const wrist = this.rest['hand' + n],
        tip = new Vector3(...face.tips[n][2]);
      this.rest['palm' + n] = wrist.clone().lerp(tip, 0.09 / (wrist.y - tip.y));
    }
    this.built = { L: this.measure('L'), R: this.measure('R') };
    if (surface && own.hands)
      for (const n of ['L', 'R'] as const)
        for (const g of [this.geometry, far]) chart(g, this.digits(n), this.index['hand' + n]);
    this.skin = this.sample();
    this.toll = this.weak();
  }

  private sample(): Skin {
    const { position, normal, skinIndex, skinWeight, _part } = this.geometry.attributes,
      STEP = 4;
    // no wound starts on eyes, on teeth, or under clothes
    const some: number[] = [];
    for (let v = 0; v < position.count; v += STEP) if (!_part.getX(v)) some.push(v);
    const n = some.length,
      s: Skin = { at: new Float32Array(n * 3), normal: new Float32Array(n * 3), bone: new Uint8Array(n) };
    for (let i = 0; i < n; i++) {
      const v = some[i];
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
      off = (p: Vector3, x: number, y: number) => new Vector3(p.x + x, p.y + y, 0),
      big = this.face.big ?? 1;
    return [
      make(off(r.head, -0.045 * big, 0.125 * big), 0.013, 'meat', 0.15, 0.6, [0.03, 0.01, 0]),
      make(off(r.chest, 0.03, 0.09), 0.026, 'meat', 0.28, 0.6, [0.085, -0.05, 0]),
      make(mid('thighR', 'shinR', 0.5), 0.05, 'meat', 0.36, 0.7, [0, 0.02, 0]),
      make(mid('farmL', 'handL', 0.4), 0.04, 'limb', 0.45, 1, undefined, along('farmL', 'handL')),
      make(new Vector3(-0.07, chest - 0.02, 0), 0.1, 'ribs', 0.52, 1),
      make(mid('shinL', 'footL', 0.35), 0.046, 'limb', 0.62, 1, undefined, along('shinL', 'footL')),
      make(off(r.head, 0.045 * big, 0.03 * big), 0.033, 'teeth', 0.7, 1, [0.012, 0, 0]),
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
      part = partOf(name),
      side = name.slice(-1),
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
      grain: next
        ? this.rest[next + side]
            .clone()
            .sub(this.rest[part + side])
            .normalize()
            .toArray()
        : [0, 1, 0],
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

  /** Whoever cuts this body up. */
  get butcher() {
    return (this.cutter ??= new Butcher({
      name: this.geometry.uuid,
      near: this.geometry,
      far: this.far,
      solid: this.solid,
      rest: this.rest,
      joints: Object.keys(this.index),
      brow: this.face.brow,
      chin: this.face.chin,
      hairs: this.hairs,
      scarf: this.scarf,
    }));
  }

  /** A figure with its own pose, blood and dye. The mesh and textures are shared. One that is `still` is only for
   *  pictures, so nothing on it swings. */
  actor(still = false, slabs?: readonly Slab[]): Actor {
    const cloth = this.hanging.length ? new Cloth(this.hanging) : undefined;
    const blood = new SkinBlood(this.geometry);
    const u = {
      spat: { value: blood.texture },
      loose: { value: cloth?.rows },
      rim: { value: new Color() },
      tint: { value: new Color() },
      dmg: { value: 0 },
      alt: { value: 0 },
      // clothes, trimmings, seams and hair
      dyes: { value: Array.from({ length: 4 }, () => new Color()) },
      coat: { value: 0 },
      sleeve: { value: 0 },
      toned: { value: 0 },
      tones: { value: [new Color(), new Color(), new Color()] },
      now: { value: 0 },
      side: { value: 1 },
      ink: { value: 1 },
      rimLeft: { value: new Color() },
      rimRight: { value: new Color() },
      flesh: { value: new Color() },
      wounds: { value: 0 },
      woundAt: { value: Array.from({ length: COUNT }, () => new Vector4()) },
      woundCut: { value: Array.from({ length: COUNT }, () => new Vector4()) },
      woundIn: { value: Array.from({ length: COUNT }, () => new Vector4()) },
      lips: { value: new Vector4() },
      faceAt: { value: new Vector3() },
      big: { value: this.face.big ?? 1 },
      moodA: { value: new Vector4() },
      moodB: { value: new Vector4() },
      moodC: { value: new Vector4() },
      eyeAt: {
        value: ['L', 'R'].map((n) =>
          new Vector2(this.rest['eye' + n].x, this.rest['eye' + n].y).multiplyScalar(
            1 / (this.face.big ?? 1),
          ),
        ),
      },
      iris: { value: this.face.eyes.map((e) => new Vector4(...new Color(e.colour).toArray(), e.size)) },
      gaze: { value: new Vector2() },
      lidAt: { value: new Vector2() },
      pupil: { value: 0.4 },
      cloudy: { value: 0 },
      glow: { value: new Color() },
      aura: { value: 0 },
      peek: { value: new Vector4() },
      bore: { value: new Vector3() },
      gnaw: { value: 0 },
      sunk: { value: 0 },
    };
    const { brow, chin, mouth } = this.face;
    const small = 1 / u.big.value;
    u.lips.value.set(mouth[0] * small, mouth[1] * small, mouth[2] * small, mouth[3] / small);
    // beside the middle, where there may be a moustache in the way
    u.faceAt.value.set(brow, chin, this.front(mouth[0], mouth[1] - 0.008).z).multiplyScalar(small);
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
    const key =
        (this.surface ? 'rich' : 'plain') +
        (cloth ? ' loose' : '') +
        (this.short ? ' short' : '') +
        (this.socks ? ' socks' + this.socks : '') +
        (this.boxers !== undefined ? ' boxers' + this.boxers : '') +
        (this.belt ? ' belt' + this.belt : ''),
      hang = (code: string) => (cloth ? sway(code) : code),
      move = cloth ? swayed : '';
    /** `holed` is for while there is a hole in the body. If any pixel may turn out to be empty, the graphics card has to
     *  colour in everything that ends up hidden too, which takes 1 ms more. */
    const dressed = (holed: boolean) => {
      const m = new MeshStandardMaterial({
        map: this.map,
        normalMap: this.detail,
        normalMapType: ObjectSpaceNormalMap,
        roughness: 0.85,
      });
      m.customProgramCacheKey = () => key + (holed ? ' holed' : '');
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, u);
        withNoise(s);
        const after = (code: string, chunk: string, add: string) =>
          code.replace(`#include <${chunk}>`, `#include <${chunk}>\n${add}`);
        s.vertexShader = after(
          after(hang(s.vertexShader), 'common', PARTS + dress.vertexPars + crater + muscles),
          'skinnormal_vertex',
          dress.vertex.replace('SWUNG', cloth ? 'mat3(swung)' : 'mat3(1.)'),
        );
        s.vertexShader = after(
          s.vertexShader,
          'begin_vertex',
          `${sink}${pull}\nvFelt = transformed; ${move}`,
        );
        const holes = holed ? sunkIn + peekIn + boreIn + gnawIn : '';
        const bare = this.surface ? 'float(part == UNDER && skin > .5)' : '0.0';
        let f = after(
          s.fragmentShader,
          'common',
          `${this.short ? '#define SHORT_HAIR\n' : ''}${this.socks ? `#define SOCKS ${this.socks.toFixed(4)}\n` : ''}${this.boxers !== undefined ? `#define BOXERS ${this.boxers.toFixed(4)}\n` : ''}${this.belt ? `#define BELT vec2(${this.belt.map((h) => h.toFixed(4))})\n` : ''}#define BARE ${bare}\n#define DYED_SKIN ${this.surface ? '(skin > .5)' : 'false'}\n#define FABRIC(old) ${this.surface ? '(hair > .5 || part != 0 ? (old) : (1.0 - step(.5, skin)) * (1.0 - step(.5, orm.b)))' : '(old)'}\n#define DYED_CLOTH ${this.surface ? '(floor(kinds.b * 3.0 + .5) > 1.5)' : 'false'}\n${dress.fragmentPars}${fingersPars}${holed ? peekPars + borePars + gnawPars + sunkPars : ''}`,
        );
        if (this.surface) {
          s.uniforms.ormMap = { value: this.surface.orm };
          s.uniforms.kindMap = { value: this.surface.kind };
          s.uniforms.grainMap = { value: grain() };
          f = f.replace(
            '#include <roughnessmap_fragment>',
            rich.roughness + 'roughnessFactor = mix(roughnessFactor, .3, nail);' + dress.rough,
          );
          f = f.replace('#include <metalnessmap_fragment>', rich.metal);
          f = after(f, 'common', rich.pars);
          f = after(
            f,
            'map_fragment',
            WHICH + rich.colour + fingers + dyed + dress.colour + rich.under + holes,
          );
          f = after(f, 'lights_physical_pars_fragment', rich.light);
          f = f.replace('#include <normal_fragment_maps>', rich.normal + torn);
          f = after(f, 'lights_fragment_end', rich.finish);
          s.fragmentShader = after(f, 'dithering_fragment', `gl_FragColor.a = ${REAL.toFixed(2)};`);
          return;
        }
        f = after(f, 'map_fragment', WHICH + 'dent = 0.0;' + dress.colour + holes);
        f = after(f, 'roughnessmap_fragment', dress.rough);
        f = f.replace('#include <normal_fragment_maps>', dress.normal);
        s.fragmentShader = after(f, 'lights_fragment_end', dress.light);
      };
      return m;
    };
    const skin = dressed(false),
      holed = dressed(true),
      worn = () =>
        u.peek.value.w > 0 || u.bore.value.z > 0 || u.gnaw.value > 0 || u.sunk.value > 0 ? holed : skin;
    const line = new MeshBasicMaterial({ color: '#0b0412', side: BackSide });
    line.customProgramCacheKey = () => key;
    line.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = hang(s.vertexShader)
        .replace('#include <common>', `#include <common>\nuniform float ink;${PARTS}${crater}${muscles}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${sink}${pull}\n${move}`)
        .replace(
          '#include <skinning_vertex>',
          `#include <skinning_vertex>\ntransformed += normalize(objectNormal) * ink;
          if (part > 0 && part < LID) transformed = vec3(0); // nothing inside the head has an outline`,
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
      // where everything was a moment ago, for streaks
      before = this.mats.map(() => new Bone()),
      ghost = new Skeleton(
        before,
        before.map(() => new Matrix4()),
      ),
      ends = ['handL', 'handR', 'footL', 'footR', 'farmL', 'farmR', 'head', 'pelvis'].map(
        (k) => this.index[k],
      ),
      seen = { tick: -1, face: 0, fast: 0, now: this.mats.map(() => new Matrix4()) };
    ghost.computeBoneTexture();
    const add = (m: MeshStandardMaterial | MeshBasicMaterial) => {
      const o = new SkinnedMesh(this.geometry, m);
      o.bind(skeleton, new Matrix4());
      o.frustumCulled = false;
      return o;
    };
    const names = Object.keys(this.index).sort((a, b) => this.index[a] - this.index[b]),
      sole = new Vector3();
    hinges.set(skeleton, {
      rest: Float32Array.from(names.flatMap((n) => this.rest[n].toArray())),
      rows: cloth?.rows,
    });
    const object = add(skin),
      outline = add(line);
    object.castShadow = object.receiveShadow = true;
    const swift = new SkinnedMesh(this.far, swiftMaterial({ value: ghost.boneTexture }, this.rest.head.y));
    swift.bind(skeleton, new Matrix4());
    swift.frustumCulled = false;
    // or three.js measures it in the middle of the fight, which takes 20 ms. See World.begin for the others
    swift.boundingSphere = new Sphere();
    const hairs = this.hairs && new SkinnedMesh(this.hairs, skin);
    if (hairs) {
      hairs.bind(skeleton, new Matrix4());
      hairs.frustumCulled = false;
      hairs.receiveShadow = true;
      object.add(hairs);
    }
    // never shown. It has World.warm prepare the other material too
    const spare = add(holed);
    spare.visible = false;
    object.add(spare);
    if (cloth) {
      const dark = new MeshDepthMaterial();
      dark.customProgramCacheKey = () => key;
      dark.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { loose: u.loose });
        s.vertexShader = sway(s.vertexShader).replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${swayed}`,
        );
      };
      object.customDepthMaterial = dark;
    }
    outline.name = 'ink';
    object.add(outline);
    const inside = new Inside(
      {
        skin: this.geometry,
        loose: cloth && u.loose,
        bones: () => this.butcher.skeleton(),
        rest: this.rest,
        joints: Object.keys(this.index),
        brow,
        chin,
      },
      skeleton,
      u.peek.value,
      u.gnaw,
    );
    object.add(inside.object);
    const through = { x: 0, y: this.rest.pelvis.y * 0.42 + this.rest.chest.y * 0.58 },
      hollow = new Bore(this.geometry, skeleton, [through.x, through.y], 0.092);
    object.add(hollow.object);
    const crust = slabs && new Crust(this.geometry, skeleton, slabs, u.glow);
    if (crust) object.add(crust.object);
    let tick = 0;
    const carried = this.carries?.(),
      { held } = this,
      own = { hand: '', inHand: new Matrix4(), onHip: new Matrix4() };
    if (carried) object.add(carried.object);
    const regalia = this.wears?.();
    if (regalia) object.add(regalia.object);
    const carry = (loose?: Flown | null, fell = 0) => {
      regalia?.place(bones[this.index.head].matrixWorld, tick, loose);
      if (!own.hand) return;
      carried?.place(
        dropped(new Matrix4().multiplyMatrices(bones[this.index[own.hand]].matrixWorld, own.inHand), fell),
        dropped(new Matrix4().multiplyMatrices(bones[this.index.pelvis].matrixWorld, own.onHip), fell),
      );
    };
    return {
      carry,
      object,
      detail: (near, hair = 1) => {
        object.geometry = outline.geometry = near ? this.geometry : this.far;
        object.material = worn();
        // bones have none, and neither do they have hide
        object.castShadow = u.gnaw.value < 0.8 && !u.sunk.value;
        if (u.gnaw.value || u.sunk.value) {
          outline.visible = false;
          if (crust) crust.object.visible = false;
        }
        if (hairs) {
          hairs.visible = near;
          if (near) thin(hairs.geometry, hair);
          hairs.material = object.material;
        }
      },
      head: {
        bone: this.index.head,
        with: Object.keys(this.index)
          .filter((k) => /^(jaw|eye|lid)/.test(k))
          .map((k) => this.index[k]),
        neck: this.rest.head.toArray(),
      },
      palm: (near) => {
        const n = near === u.side.value > 0 ? 'R' : 'L';
        return this.rest['palm' + n].clone().applyMatrix4(bones[this.index['hand' + n]].matrixWorld);
      },
      ankle: (near) => {
        const n = near === u.side.value > 0 ? 'R' : 'L';
        return this.rest['foot' + n].clone().applyMatrix4(bones[this.index['foot' + n]].matrixWorld);
      },
      swift,
      trace: (step, face, halted) => {
        if (halted) return (seen.fast = 0);
        if (step === seen.tick) return seen.fast;
        const { now } = seen,
          at = (m: Matrix4, i: number) => sole.copy(this.rest[names[i]]).applyMatrix4(m),
          far = (i: number) => at(now[i], i).clone().distanceTo(at(bones[i].matrixWorld, i));
        seen.fast = Math.max(...ends.map(far));
        // turned round, not drawn for a while, or somewhere else entirely: nothing to join up
        if (seen.face !== face || step - seen.tick > 3 || far(this.index.pelvis) > 90) seen.fast = 0;
        before.forEach((b, i) => {
          b.matrixWorld.copy(seen.fast ? now[i] : bones[i].matrixWorld);
          now[i].copy(bones[i].matrixWorld);
        });
        if (seen.fast) ghost.update();
        seen.tick = step;
        seen.face = face;
        return seen.fast;
      },
      carve: (plan) => new Remains(this.butcher, plan, worn(), bones, () => cloth?.settle()),
      blood,
      inside,
      sink: (to) => {
        u.sunk.value = to;
      },
      bore: (on) => {
        u.bore.value.set(through.x, through.y, hollow.open(on));
      },
      dispose() {
        inside.dispose();
        carried?.dispose();
        regalia?.dispose();
        blood.dispose();
        skeleton.dispose();
        ghost.dispose();
        // the material of `swift` stays, or its shader is built again in the middle of the next fight
      },
      pose: (o) => {
        this.solve(o);
        cloth?.update(this.mats, still ? NaN : o.tick);
        bones.forEach((b, i) => b.matrixWorld.copy(this.mats[i]));
        if (carried) {
          own.hand = held.hand;
          own.inHand.copy(held.inHand);
          own.onHip.copy(held.onHip);
          carried.dress({ glow: o.glow, tint: o.trim ?? o.tint, blood: o.armed?.blood ?? 0, aura: o.aura });
          carry();
        }
        tick = o.tick;
        regalia?.dress(o.glow);
        if (still) regalia?.place(bones[this.index.head].matrixWorld, tick);
        const f = o.mood,
          left = o.face < 0; // the near side of the face is on the model's left when they look left
        u.moodA.value.set(f.open, f.bite, left ? f.near : f.far, left ? f.far : f.near);
        u.moodB.value.set(f.brow, f.arch, f.lids, f.wide);
        u.moodC.value.set(f.squint, f.sneer, left ? f.tilt : -f.tilt, f.flush);
        const [ahead, up] = this.look(o);
        u.gaze.value.set(Math.sin(ahead * rad), Math.sin(up * rad)).multiplyScalar(0.5);
        // height of the upper lid on the ball, for the shade under it
        this.face.shut.forEach((shut, i) =>
          u.lidAt.value.setComponent(i, (Math.sin(shut * 0.55) - this.lids(f, i, o.face)[0] * shut) * 0.5),
        );
        u.pupil.value = 0.4 - 0.13 * clamp(f.lids) + f.roll * 0.12;
        u.cloudy.value = f.roll * 0.6;
        u.glow.value.set(o.glow);
        u.aura.value = Math.min(1, o.aura * 1.2);
        for (const b of o.wounds.fresh.splice(0)) o.wounds.mark(this.land(b, bones, o.wounds));
        blood.dry(o.wounds.dried);
        o.wounds.dried = 0;
        for (const s of o.wounds.splashes.splice(0))
          blood.add(this.touch(s, bones), (s.r * 1.6) / this.scale);
        show(o.wounds);
        u.flesh.value.set(o.flesh);
        u.rim.value.set(o.rim);
        u.tint.value.set(o.tint);
        u.dmg.value = o.dmg;
        crust?.set(o.plates ?? 0);
        u.alt.value = o.alt && !o.dyes && !o.tones ? 1 : 0;
        u.toned.value = o.alt && o.tones ? 1 : 0;
        o.tones?.forEach((c, i) => u.tones.value[i].set(c));
        u.now.value = o.tick;
        if (o.alt && o.dyes) o.dyes.forEach((c, i) => u.dyes.value[i].set(c));
        else u.dyes.value[0].setRGB(-1, 0, 0);
        u.coat.value = o.coat ? 1 : 0;
        u.sleeve.value = o.sleeve;
        u.side.value = o.face;
        // the light behind a fighter is stronger on the side away from the opponent
        const [away, toward] = o.face > 0 ? [u.rimLeft, u.rimRight] : [u.rimRight, u.rimLeft];
        away.value.set(o.rim).multiplyScalar(6);
        toward.value.set(o.rim).multiplyScalar(3);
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
    // turning round goes past the viewer: the limbs swing through half a circle, but the body, which is turned towards
    // the viewer already, through less
    const about = o.about ?? 0,
      round = rot(Y, -s * 180 * about),
      yaw = (turn: number) => rot(Y, s * (90 - turn) * (1 - 2 * about)),
      back = round.clone().invert(),
      facing = (turn: number) => chain(back, yaw(turn)),
      all = chain(rot(Z, -s * p[10]), round),
      lean = (k: number) => rot(Z, -s * p[0] * k);
    // swinging one arm forward brings that shoulder with it
    const swing = clamp((p[2] - p[4]) * 0.2, -26, 34),
      w = o.twist ?? { hips: 0, chest: swing, head: 0, roll: 0 },
      hipTurn = o.turn - w.hips,
      chestTurn = o.turn - w.chest,
      headTurn = o.headTurn + w.head,
      side = (k: number) => rot(X, w.roll * k);
    const hipQ = chain(all, side(0.4), lean(0.35), facing(hipTurn)),
      chestQ = chain(all, side(1.5), lean(1.25), facing(chestTurn));
    this.place('pelvis', new Vector3(o.hip.x, -o.hip.y, 0), hipQ);
    this.place(
      'spine',
      this.follow('pelvis', 'spine'),
      chain(all, side(1), lean(0.9), facing((hipTurn + chestTurn) / 2)),
    );
    this.place('chest', this.follow('spine', 'chest'), chestQ);
    const head = p[0] * 0.45 + p[1] * 0.8;
    this.place(
      'neck',
      this.follow('chest', 'neck'),
      chain(all, rot(Z, -s * (p[0] * 0.6 + head * 0.4)), facing((headTurn * 2 + chestTurn) / 3)),
    );
    const headQ = chain(all, rot(Z, -s * head), facing(headTurn));
    this.place('head', this.follow('neck', 'head'), headQ);
    this.expression(o, headQ);

    const still = new Quaternion();
    /** Turns that bring a hand to where it holds someone, or a foot to where it stands. The elbow stays on the side
     *  the pose has it, and the knee to the front. */
    const reach = (
      [up, lo, end]: string[],
      to: { x: number; y: number; z: number; k: number },
      a: number,
      b: number,
      from: string,
      [out, out2]: readonly [number, number],
      bias: number,
    ) => {
      const upper = DOWN.clone().applyQuaternion(chain(all, rot(Z, s * a), rot(X, out))),
        fore = DOWN.clone().applyQuaternion(chain(all, rot(Z, s * b), rot(X, out2))),
        shoulder = this.follow(from, up),
        ua = this.length(up, lo),
        fa = this.length(lo, end),
        way = new Vector3(to.x, -to.y, to.z).sub(shoulder),
        len = Math.max(Math.abs(ua - fa) + 4, Math.min(ua + fa - 1, way.length()));
      way.normalize();
      const along = (ua * ua + len * len - fa * fa) / (2 * len),
        pole = upper.clone().addScaledVector(new Vector3(s, 0, 0.35).applyQuaternion(round), bias),
        side = pole.addScaledVector(way, -pole.dot(way)).normalize(),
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
      [out, out2]: readonly [number, number],
      turn: number,
      hand?: { x: number; y: number; z: number; k: number },
      tip = end === 'hand' ? 'palm' : end,
    ) => {
      const twist = facing(turn),
        [fixA, fixB] = hand?.k
          ? reach([up + n, lo + n, tip + n], hand, a, b, from, [out, out2], end === 'hand' ? 0 : 0.3)
          : [still, still];
      const top = chain(fixA, all, rot(Z, s * a), rot(X, out), twist, this.hang(up + n, lo + n));
      this.place(up + n, this.follow(from, up + n), top);
      const q = chain(fixB, all, rot(Z, s * b), rot(X, out2), twist, this.hang(lo + n, end + n));
      this.place(lo + n, this.follow(up + n, lo + n), q);
      return [top, q];
    };
    const armed = this.carries ? (o.armed ?? { blood: 0, both: 0 }) : undefined,
      N = new Vector3(0, 0, s).applyQuaternion(round),
      sword = new Matrix4(),
      blade = DOWN.clone().applyQuaternion(chain(all, rot(Z, s * p[11])));
    if (armed) {
      // worn on the hip across from the hand that draws it, edge up
      const out = far === 'L' ? 1 : -1,
        k = 1 / this.scale,
        way = new Vector3(0.2 * out, -0.55, -0.81).normalize(),
        edge = new Vector3(0, 1, 0).addScaledVector(way, -way.y).normalize(),
        { onHip } = this.held;
      onHip
        .makeBasis(edge, way, edge.clone().cross(way))
        .scale(new Vector3(k, k, k))
        .setPosition(new Vector3(0.158 * out, 0.115, 0.045).addScaledVector(way, -GUARD * k));
      if (armed.sheathed !== undefined) {
        sword
          .multiplyMatrices(this.mats[this.index.pelvis], onHip)
          .multiply(new Matrix4().makeTranslation(0, -(1 - armed.sheathed.by) * (POINT - GUARD), 0));
        blade.setFromMatrixColumn(sword, 1).normalize();
      }
    }
    for (const [n, i, z] of [
      [near, 2, -1],
      [far, 4, 1],
    ] as const) {
      let held = o.hands?.[i === 2 ? 0 : 1];
      const holds = !armed ? 0 : i === 2 ? (armed.sheathed?.hand ?? 1) : armed.both * (1 - (held?.k ?? 0));
      if (armed && i === 2 && armed.sheathed !== undefined) {
        const at = new Vector3().setFromMatrixPosition(sword);
        held = { x: at.x, y: -at.y, z: at.z, k: armed.sheathed.hand };
      } else if (armed && i === 4 && holds > 0.02) {
        const at = new Vector3(0, -19, 0).applyMatrix4(sword);
        held = { x: at.x, y: -at.y, z: at.z, k: holds };
      }
      const [up, fore] = o.flare?.slice(i - 2, i) ?? [9, 3.6],
        // where the wrist would end up, and how flat that puts the hand
        way = (a: number, out: number) =>
          DOWN.clone().applyQuaternion(chain(all, rot(Z, s * a), rot(X, out))),
        wrist =
          o.props && !held?.k
            ? this.follow('chest', 'uarm' + n)
                .addScaledVector(way(p[i], z * up), this.length('uarm' + n, 'farm' + n))
                .addScaledVector(way(p[i + 1], z * fore), this.length('farm' + n, 'hand' + n))
            : null,
        high = WRIST * this.scale,
        flat = wrist ? 1 - ease(high, high * 3, wrist.y) : 0;
      if (wrist && wrist.y < high) held = { x: wrist.x, y: -high, z: wrist.z, k: 1 };
      const q = limb(
        n,
        'uarm',
        'farm',
        'hand',
        p[i],
        p[i + 1],
        'chest',
        [z * up, z * fore],
        chestTurn,
        held,
        wrist ? 'hand' : 'palm',
      );
      const top = this.shareOut('uarm' + n, 'farm' + n, chestQ, q[0]);
      if ('uarm3' + n in this.index) {
        // an arm can go past straight up, from where the shortest way back to the chest is the wrong way round
        const up = p[i] + p[0] * 1.25,
          past = up - clamp(up, -90, 90),
          axis = Z.clone().applyQuaternion(all);
        this.plate(n, chestQ, chain(rot(axis, -s * past), top));
      }
      // an arm thrown out straight turns the back of the hand up
      const out = 1 - ease(12, 52, Math.abs(p[i + 1] - p[i])),
        level = ease(38, 72, p[i + 1]) * (1 - ease(118, 158, p[i + 1])),
        over = 76 * out * level * (1 - (held?.k ?? 0)) * (n === 'L' ? 1 : -1);
      if (holds > 0.02) {
        const own = this.gripping(n, q[1], blade, N),
          axis = this.rest['hand' + n]
            .clone()
            .sub(this.rest['farm' + n])
            .normalize();
        this.forearm(n, q[0], q[1], over * (1 - holds) + twisted(q[1], own, axis) * holds);
        this.wrist[n].slerp(own, holds);
      } else this.forearm(n, q[0], q[1], over * (1 - flat));
      if (flat) {
        // bent back at the wrist until the palm is down
        const palm = this.built[n].palm.clone().applyQuaternion(this.wrist[n]);
        this.wrist[n].premultiply(still.clone().slerp(new Quaternion().setFromUnitVectors(palm, DOWN), flat));
      }
      this.grasp(n, o.hold[i === 2 ? 0 : 1]);
      if (armed && i === 2) {
        const hand = this.mats[this.index['hand' + n]];
        if (armed.sheathed === undefined) {
          const edge = blade.clone().applyQuaternion(new Quaternion().setFromAxisAngle(N, -Math.PI / 2));
          sword
            .makeBasis(edge, blade, edge.clone().cross(blade))
            .setPosition(
              this.rest['palm' + n].clone().addScaledVector(this.built[n].palm, 0.017).applyMatrix4(hand),
            );
        }
        this.held.hand = 'hand' + n;
        this.held.inHand.copy(hand).invert().multiply(sword);
      }
    }
    for (const [n, i, z] of [
      [near, 6, -1],
      [far, 8, 1],
    ] as const) {
      const turn = (o.turn - w.hips * 0.7) * 0.8,
        foot = o.feet?.[i === 6 ? 0 : 1],
        stood = foot?.k ? this.stood(n, foot, yaw(o.turn * 0.8), yaw(turn)) : null;
      const [top, q] = limb(
        n,
        'thigh',
        'shin',
        'foot',
        p[i],
        p[i + 1],
        'pelvis',
        [z * 5, z * 2],
        turn,
        stood?.at,
      );
      this.shareOut('thigh' + n, 'shin' + n, hipQ, top);
      this.place('knee' + n, this.follow('thigh' + n, 'shin' + n), top.clone().slerp(q, 0.5));
      // feet lie flat as they near the ground
      const at = this.follow('shin' + n, 'foot' + n),
        flat = clamp(1 - (at.y - 16) / 40) * (Math.abs(p[10]) > 30 ? 0 : 1);
      const loose = chain(q, this.hang('shin' + n, 'foot' + n).invert()).slerp(yaw(turn), flat);
      this.place('foot' + n, at, stood ? loose.slerp(stood.q, foot!.k) : loose);
    }
  }

  /** The place and direction of a foot on the floor. It is put down at `flat`, and turns with the hips and tips over on
   *  its ball, or on its heel, without either of those sliding. */
  private stood(n: string, f: Foot, flat: Quaternion, turned: Quaternion) {
    const { x, y } = this.rest['foot' + n],
      k = this.scale,
      high = (y + 0.95) * k,
      pivot = new Vector3(Math.sign(x) * 0.02 * k, -high, (f.pitch < 0 ? -0.05 : 0.145) * k),
      q = chain(turned, rot(X, f.pitch)),
      at = new Vector3(f.x, high + f.up, f.z)
        .add(pivot.clone().applyQuaternion(flat))
        .sub(pivot.applyQuaternion(q));
    return { at: { x: at.x, y: -at.y, z: at.z, k: f.k }, q };
  }

  /** How far each lid turns, as parts of the way that would shut the eye. */
  private lids({ lids, squint, wink }: Face, eye: number, face: number): [top: number, low: number] {
    // the first eye is the one on the viewer's left, which is the near one of someone who looks right
    const near = (eye === 0) === face > 0,
      k = Math.max(-1, Math.min(1, lids) - Math.max(0, near ? wink : -wink)),
      s = clamp(squint);
    // squeezed, they meet higher up, because the cheek pushes the lower one
    return k < 0
      ? [-k * (0.84 - 0.1 * s), k * (0.2 + 0.1 * s) - (1 + k) * s * 0.14]
      : [-k * 0.42 + s * 0.12, k * 0.16 - s * 0.14];
  }
  private look({ gaze: [ahead, up], face, mood }: Shot3): [number, number] {
    return [clamp(ahead, -16, 16) * face, clamp(up, -10, 10) + mood.roll * 21];
  }
  /** Jaw, eyes and eyelids. The shader does what muscles do on top of that. */
  private expression(o: Shot3, q: Quaternion) {
    const { open, lids } = o.mood,
      put = (name: string, by: Quaternion) => this.place(name, this.follow('head', name), chain(q, by)),
      [ahead, up] = this.look(o);
    put(
      'jaw',
      rot(
        X,
        clamp(open, 0, this.face.gape ? 1.15 : 1.7) *
          (this.face.gape ?? 17 * Math.min(1, this.face.mouth[2] / 0.0235)) -
          (this.face.ajar ?? 0),
      ),
    );
    ['R', 'L'].forEach((n, i) => {
      const shut = this.face.shut[i] / rad,
        [top, low] = this.lids(o.mood, i, o.face);
      put('eye' + n, chain(rot(Y, ahead), rot(X, -up)));
      put('lidTop' + n, rot(X, top * shut - up * 0.25 * (lids < -0.5 ? 0 : 1)));
      put('lidLow' + n, rot(X, low * shut));
    });
  }
  /** Turn a limb's upper bone where it meets the body as little as possible, and more and more along its length, so that
   *  it doesn't wring itself thin. */
  private shareOut(up: string, lo: string, parent: Quaternion, q: Quaternion) {
    const axis = this.rest[lo].clone().sub(this.rest[up]).normalize(),
      by = twisted(parent, q, axis),
      name = up.slice(0, -1),
      n = up.slice(-1),
      at = this.follow(up, up),
      top = chain(q, rot(axis, -by));
    this.place(name + 0 + n, at, top);
    this.place(name + 1 + n, at, chain(q, rot(axis, -by / 2)));
    return top;
  }
  /** An iron plate goes along with an arm at first. After that the arm slides out from under it, because a plate that
   *  turned as far as an arm held up high would hang below the shoulder like a bowl. */
  private plate(n: 'L' | 'R', chest: Quaternion, q: Quaternion) {
    const by = q.angleTo(chest) / rad,
      most = Math.min(by, PLATE + Math.max(0, by - PLATE) * 0.15);
    this.place('uarm3' + n, this.follow('uarm' + n, 'uarm' + n), chest.clone().slerp(q, by ? most / by : 1));
  }
  /** `over` turns the back of the hand up: the whole of it at the wrist and none at the elbow. */
  private forearm(n: 'L' | 'R', top: Quaternion, q: Quaternion, over: number) {
    const axis = this.rest['hand' + n]
        .clone()
        .sub(this.rest['farm' + n])
        .normalize(),
      by = twisted(top, q, axis),
      at = this.follow('uarm' + n, 'farm' + n),
      start = chain(q, rot(axis, -by));
    this.place('farm' + n, at, start);
    this.place('elbow' + n, at, top.clone().slerp(start, 0.5));
    this.place('farm1' + n, at, chain(q, rot(axis, (over - by) / 2)));
    this.place('farm2' + n, at, chain(q, rot(axis, over)));
    this.wrist[n].copy(chain(q, rot(axis, over)));
  }
  /** The hand around the hilt of a sword that points along `blade`. A wrist only bends so far, so the hilt lies aslant
   *  in the hand when the blade carries on the line of the arm. `N` is what the pose's angles turn about. */
  private gripping(n: 'L' | 'R', q: Quaternion, blade: Vector3, N: Vector3) {
    const arm = this.rest['hand' + n]
        .clone()
        .sub(this.rest['farm' + n])
        .normalize()
        .applyQuaternion(q),
      off = Math.atan2(N.dot(arm.clone().cross(blade)), arm.dot(blade)) / rad,
      slant = off - clamp(off - clamp(off, 28, 112), -55, 50),
      turn = (deg: number) => blade.clone().applyQuaternion(new Quaternion().setFromAxisAngle(N, deg * rad)),
      along = turn(-slant),
      thumb = turn(90 - slant),
      { built } = this,
      own = new Matrix4().makeBasis(
        built[n].along,
        built[n].inner,
        built[n].along.clone().cross(built[n].inner),
      );
    return new Quaternion()
      .setFromRotationMatrix(new Matrix4().makeBasis(along, thumb, along.clone().cross(thumb)))
      .multiply(new Quaternion().setFromRotationMatrix(own).invert());
  }
  private wrist = { L: new Quaternion(), R: new Quaternion() };
  /** What a hand is like at rest: which way it points, faces and lies, and how far each finger is bent already. */
  private measure(n: 'L' | 'R') {
    const r = this.rest,
      tips = this.face.tips[n].map((t) => new Vector3(...t)),
      along = r['middle1' + n]
        .clone()
        .sub(r['hand' + n])
        .normalize(),
      flat = (v: Vector3) => v.addScaledVector(along, -v.dot(along)).normalize(),
      // turning about this bends a finger towards the palm
      axis = flat(r['little1' + n].clone().sub(r['index1' + n])).multiplyScalar(n === 'L' ? 1 : -1),
      palm = axis.clone().cross(along),
      inner = flat(r['index1' + n].clone().sub(r['little1' + n])),
      bones = (f: string, i: number) => {
        const at = [1, 2, 3].map((k) => r[f + k + n]);
        return [at[1].clone().sub(at[0]), at[2].clone().sub(at[1]), tips[i].clone().sub(at[2])].map((v) =>
          v.normalize(),
        );
      },
      fingers = FINGERS.map((f, i) => {
        const way = bones(f, i + 1),
          hinge = axis.clone().addScaledVector(way[0], -axis.dot(way[0])).normalize(),
          bent = [along, ...way].map((a, k, all) => {
            const b = all[k + 1];
            return b ? Math.atan2(hinge.dot(a.clone().cross(b)), a.dot(b)) / rad : 0;
          });
        return { hinge, bent: [clamp(bent[0], -12, 32), clamp(bent[1], 0, 40), clamp(bent[2], 0, 40)] };
      });
    return { axis, palm, along, inner, fingers, thumb: bones('thumb', 0) };
  }
  /** The same hand for src/world/fingers.ts. */
  private digits(n: 'L' | 'R'): Digit[] {
    const { palm, inner } = this.built[n];
    return (['thumb', ...FINGERS] as const).map((f, i) => ({
      joints: [
        this.rest[f + 1 + n],
        this.rest[f + 2 + n],
        this.rest[f + 3 + n],
        new Vector3(...this.face.tips[n][i]),
      ],
      // a thumb lies across the others, turned most of the way round
      back: i ? palm.clone().negate() : inner.clone().multiplyScalar(0.75).addScaledVector(palm, -0.65),
      bones: [1, 2, 3].map((k) => this.index[f + k + n]),
    }));
  }
  /** Bend the fingers into a shape. */
  private grasp(n: 'L' | 'R', hold: Hold) {
    const { axis, palm, along, inner, fingers, thumb } = this.built[n],
      hand = chain(this.wrist[n], rot(axis, -hold[25]));
    this.place('hand' + n, this.follow('farm2' + n, 'hand' + n), hand);
    fingers.forEach(({ hinge, bent }, f) => {
      let from = 'hand' + n,
        // leaning towards the index finger's side is a turn about the palm's own direction
        q = chain(hand, rot(palm, hold[12 + f] * (n === 'L' ? 1 : -1)));
      for (let k = 0; k < 3; k++) {
        const name = FINGERS[f] + (k + 1) + n;
        q = chain(q, rot(hinge, hold[f * 3 + k] - bent[k]));
        this.place(name, this.follow(from, name), q);
        from = name;
      }
    });
    let from = 'hand' + n,
      turn = new Quaternion();
    thumb.forEach((way, k) => {
      const name = 'thumb' + (k + 1) + n,
        [a, b, c] = hold.slice(16 + k * 3, 19 + k * 3),
        to = along.clone().multiplyScalar(a).addScaledVector(palm, b).addScaledVector(inner, c).normalize();
      turn = chain(turn, new Quaternion().setFromUnitVectors(way, to.applyQuaternion(turn.clone().invert())));
      this.place(name, this.follow(from, name), chain(hand, turn));
      from = name;
    });
  }

  /** Draws the character and returns the picture, which is `size` pixels wide and high. */
  render(o: Shot3) {
    const gl = screen.gl!,
      { scene, camera, key, back } = (shared ??= studio()),
      size = Math.min(MAX, Math.ceil(o.half * 2 * o.density)),
      sitter = (this.sitter ??= this.actor(true)),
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
    const film = new WebGLRenderTarget(size, size, { samples: 4, colorSpace: SRGBColorSpace }),
      was = gl.getRenderTarget(),
      picture = new ImageData(size, size);
    gl.setRenderTarget(film);
    gl.render(scene, camera);
    gl.readRenderTargetPixels(film, 0, 0, size, size, picture.data);
    gl.setRenderTarget(was);
    film.dispose();
    scene.remove(sitter.object);
    develop(picture);
    const image = document.createElement('canvas');
    image.width = image.height = size;
    image.getContext('2d')!.putImageData(picture, 0, 0);
    return { image, size };
  }
}
