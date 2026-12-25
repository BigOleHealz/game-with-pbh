// Fire, smoke and embers that stand in the scene: hundreds of small soft pictures that turn to the viewer, all drawn at
// once. Whoever wants some lists them again on every frame. Heights go up from the floor.
import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { NOISE, see, type Shared } from './materials.ts';

export const SOFT = ['flame', 'smoke', 'ember', 'streak', 'cloud'] as const;
export interface Puff {
  kind: (typeof SOFT)[number];
  /** The middle of its foot for a flame, the front end of a streak, and the middle of all of it for the rest. */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** How much of it is there, 0 to 1. */
  there: number;
  /** Two with the same number look the same. */
  seed: number;
  tint: Color;
  /** Which way a streak goes, in radians. */
  turn?: number;
}
const MOST = 420;

export class Soft {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private place = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage);
  private size = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage);
  private tint = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage);

  constructor(s: Shared) {
    const g = new InstancedBufferGeometry(),
      flat = new PlaneGeometry(1, 1);
    g.index = flat.index;
    g.setAttribute('position', flat.attributes.position);
    g.setAttribute('place', this.place);
    g.setAttribute('size', this.size);
    g.setAttribute('tint', this.tint);
    g.instanceCount = 0;
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        ...see(false),
        uniforms: { time: s.time },
        vertexShader: /* glsl */ `
          attribute vec4 place, size, tint;
          varying vec2 vUv; varying vec3 vTint; flat varying vec3 vIs;
          void main() {
            vUv = position.xy + .5; vTint = tint.rgb; vIs = vec3(size.z, size.w, place.w);
            // a flame stands up, whatever the camera does. The rest faces it
            bool stands = place.w < .5;
            vec3 side = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            if (stands) { side = normalize(vec3(side.x, 0., side.z)); up = vec3(0., 1., 0.); }
            if (place.w > 2.5 && place.w < 3.5) {
              // behind whatever makes it, and as wide from every side
              vec3 way = vec3(cos(tint.w), sin(tint.w), 0.), to = normalize(cameraPosition - place.xyz);
              gl_Position = projectionMatrix * viewMatrix * vec4(place.xyz + way * (position.x - .5) * size.x + normalize(cross(to, way)) * position.y * size.y, 1.);
              return;
            }
            gl_Position = projectionMatrix * viewMatrix * vec4(place.xyz + side * position.x * size.x + up * (stands ? position.y + .5 : position.y) * size.y, 1.);
          }`,
        fragmentShader: /* glsl */ `
          uniform float time; varying vec2 vUv; varying vec3 vTint; flat varying vec3 vIs;
          ${NOISE}
          void main() {
            vec2 p = vUv * 2. - 1.; float there = vIs.x, id = vIs.y;
            if (vIs.z < .5) {
              // torn upwards into tongues, which come loose at the top
              float y = vUv.y, t = time * 2.1 + id * 9.;
              float n = n2(vec2(p.x * 2.2 + id * 7., y * 2.6 - t * 1.6)) * .6 + n2(vec2(p.x * 5.5 - id, y * 6. - t * 2.9)) * .4;
              float w = (1. - y) * .8 * smoothstep(-.02, .14, y);
              float d = 1. - abs(p.x + (n - .5) * y * 1.5) / max(w, .001) - y * .3 + (n - .5) * 1.05 - (1. - there) * 1.1;
              float a = smoothstep(0., .22, d);
              vec3 c = mix(vTint * vTint * .3, vTint * .8, smoothstep(.05, .5, d));
              c = mix(c, mix(vTint, vec3(1.5, 1.2, .8), .55), smoothstep(.55, 1.2, d + (1. - y) * .22));
              gl_FragColor = vec4(c * a, a * .86);
            } else if (vIs.z < 1.5) {
              float n = n2(p * 1.7 + id * 31. + vec2(0., -time * .25)) * .6 + n2(p * 4.1 + id * 17.) * .4;
              float a = smoothstep(1., .1, length(p) + (n - .5) * .9) * there;
              // light from above
              gl_FragColor = vec4(vTint * (.62 + .5 * vUv.y + (n - .5) * .5) * a, a);
            } else if (vIs.z > 3.5) {
              // one billow of many, round, with light on its top and its own colour glowing through underneath
              float n = n2(p * 1.5 + id * 31. + time * .12) * .6 + n2(p * 3.4 - id * 17. - time * .2) * .4;
              float r = length(p) + (n - .5) * .55, a = smoothstep(1., .45, r) * there;
              float up = p.y * .75 + p.x * .25 + (n - .5) * 1.1 + sqrt(max(0., 1. - r * r)) * .25;
              gl_FragColor = vec4(mix(vTint * vTint * .3 + vTint * .06, vTint * .78 + .03, smoothstep(-.55, .95, up)) * a, a);
            } else if (vIs.z > 2.5) {
              // torn off by the wind: whole at the front, threads at the back
              float x = 1. - vUv.x, t = time * 5. + id * 9.;
              float n = n2(vec2(x * 3. - t * 1.7, p.y * 2.4 + id * 7.)) * .6 + n2(vec2(x * 8. - t * 3.2, p.y * 6.)) * .4;
              float d = 1. - abs(p.y + (n - .5) * x * 1.1) / max(.75 * (1. - x), .001) - x * .4 + (n - .5) * .9;
              float a = smoothstep(0., .5, d) * smoothstep(0., .05, x) * there;
              vec3 c = mix(vTint * vTint * .5, vTint, smoothstep(.1, .6, d)); c = mix(c, vec3(1.6, 1.4, 1.2), smoothstep(.7, 1.25, d) * .7);
              gl_FragColor = vec4(c * a, a * .45);
            } else {
              float a = smoothstep(1., 0., length(p)); a *= a * there;
              gl_FragColor = vec4(mix(vTint, vec3(1.8, 1.5, 1.1), a * .6) * a, 0.);
            }
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  /** Show exactly these. */
  set(puffs: Puff[]) {
    // the nearest last, over the others
    const all = puffs.length > MOST ? puffs.slice(-MOST) : puffs;
    all.sort((a, b) => a.z - b.z);
    all.forEach(({ kind, x, y, z, w, h, there, seed, tint, turn = 0 }, i) => {
      this.place.setXYZW(i, x, y, z, SOFT.indexOf(kind));
      this.size.setXYZW(i, w, h, there, seed % 1);
      this.tint.setXYZW(i, tint.r, tint.g, tint.b, turn);
    });
    this.mesh.geometry.instanceCount = all.length;
    this.mesh.visible = all.length > 0;
    for (const a of [this.place, this.size, this.tint]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, all.length * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
