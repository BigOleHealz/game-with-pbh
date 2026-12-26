// Specials that break the floor, and what they leave behind: Gozan's fire, which runs along it and comes out of cracks,
// and the broken ground wherever the boss of the ladder lands. The wave itself is only a place that moves. Everything that shows is left standing where it passed.
import {
  Color,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type BufferGeometry,
} from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { NOISE, rand as r, see, type Shared } from './materials.ts';
import type { Puff } from './soft.ts';
import { of, stuff } from './stuff.ts';

export type Ground = 'fire' | 'rock';
/** One place where the floor has broken open. */
export interface Vent {
  kind: Ground;
  x: number;
  dir: 1 | -1;
  /** When. */
  born: number;
  /** 1, or more if it was powered up. */
  big: number;
  seed: number;
  tint: Color;
}
/** How far apart they are, and for how many frames each is there. */
export const STEP = { fire: 24, rock: 30 };
const LAST = { fire: 56, rock: 46 };

/** Remembers how far every wave has come, and which vents are still open. */
export class Trail {
  vents: Vent[] = [];
  private running = new Map<object, Vent>();
  private n = 0;

  /** A wave is at `x` now. */
  run(wave: object, x: number, v: Pick<Vent, 'kind' | 'dir' | 'born' | 'big' | 'tint'>) {
    const step = STEP[v.kind] * (0.6 + 0.4 * v.big);
    let last = this.running.get(wave) ?? this.open({ ...v, x });
    while ((x - last.x) * v.dir >= step) last = this.open({ ...v, x: last.x + v.dir * step });
    this.running.set(wave, last);
  }
  /** Only these are still going. Where another one ended, on someone's shins, all of it comes up at once. */
  stop(going: object[], t: number) {
    for (const [wave, v] of this.running)
      if (!going.includes(wave)) {
        this.running.delete(wave);
        for (const k of [1.35, 1.1])
          this.open({ ...v, x: v.x + v.dir * STEP[v.kind] * k, born: t, big: v.big * k });
      }
  }
  private open(v: Omit<Vent, 'seed'>) {
    const made = { ...v, seed: ++this.n % 997 };
    this.vents.push(made);
    return made;
  }
  /** Close the ones that are over. A new match starts its clock again. */
  prune(t: number) {
    this.vents = this.vents.filter((v) => t >= v.born && t - v.born < LAST[v.kind]);
  }
}

const ramp = (n: number, from: number, to: number) => Math.min(1, Math.max(0, (n - from) / (to - from)));

/** How tall the fire is over a vent, 0 to 1: up at once, and then down for as long as it lasts. */
export const blaze = (age: number) => ramp(age, -1, 4) * (1 - ramp(age, 7, LAST.fire - 14)) ** 1.3;
/** How far a slab has come up: a little too far, and then slowly down again. */
export const heave = (age: number) =>
  (age < 5 ? 1.12 * (1 - (1 - ramp(age, -1, 5)) ** 3) : 1.12 - 0.12 * ramp(age, 5, 9)) *
  (1 - ramp(age, 17, LAST.rock) ** 1.6);

function flames({ x, big, seed, tint, dir }: Vent, age: number, out: Puff[]) {
  const up = blaze(age);
  if (up > 0.02)
    for (let i = 0; i < 4; i++) {
      const s = seed * 5 + i,
        z = (i - 1.5) * 20 + (r(s) - 0.5) * 16;
      out.push({
        kind: 'flame',
        x: x + (r(s + 9) - 0.5) * 34 * big - dir * (1 - up) * 8,
        y: -4,
        z,
        w: (62 + r(s + 3) * 30) * big * (0.6 + 0.4 * up),
        h: (112 + r(s + 5) * 74) * big * up * (1 - Math.abs(z) / 90),
        there: 0.45 + 0.55 * up,
        seed: r(s + 7),
        tint,
      });
    }
  for (let i = 0; i < 3; i++) {
    const s = seed * 7 + i,
      life = 20 + r(s) * 24,
      k = age / life;
    if (k >= 1) continue;
    out.push({
      kind: 'ember',
      x: x + (r(s + 1) - 0.5) * 50 + Math.sin(age * 0.2 + s) * 9,
      y: 20 + k * (120 + r(s + 2) * 170) * big,
      z: (r(s + 4) - 0.5) * 90,
      w: 9 * big,
      h: 9 * big,
      there: 1 - k * k,
      seed: 0,
      tint,
    });
  }
  const k = ramp(age, 8, LAST.fire);
  if (k > 0 && k < 1 && seed % 2)
    out.push({
      kind: 'smoke',
      x: x + (r(seed) - 0.5) * 30,
      y: (50 + k * 130) * big,
      z: -14 + (r(seed + 1) - 0.5) * 30,
      w: (60 + k * 90) * big,
      h: (60 + k * 90) * big,
      there: 0.34 * Math.sin(k * Math.PI),
      seed: r(seed + 2),
      tint: SOOT,
    });
}
const SOOT = new Color(0.05, 0.03, 0.045),
  DUST = new Color(0.36, 0.26, 0.29);

function dust({ x, big, seed, dir }: Vent, age: number, out: Puff[]) {
  for (let i = 0; i < 2; i++) {
    const s = seed * 3 + i,
      k = age / (24 + r(s) * 16);
    if (k >= 1) continue;
    const size = (46 + 96 * Math.sqrt(k)) * big;
    out.push({
      kind: 'smoke',
      x: x + (r(s + 1) - 0.5) * 44 - dir * k * 22,
      y: 14 + k * 50 * big,
      z: i ? 44 : -36,
      w: size * 1.25,
      h: size,
      there: 0.42 * (1 - k) ** 1.4,
      seed: r(s + 2),
      tint: DUST,
    });
  }
}

/** Broken paving: long pieces with a clean break along every side. */
function shard(n: number): BufferGeometry {
  const at: Vector3[] = [];
  for (let i = 0; i < 15; i++) {
    const k = i / 14,
      a = i * 2.4 + n,
      wide = (1 - k * k * 0.86) * (0.8 + 0.3 * r(n * 31 + i));
    at.push(new Vector3(Math.cos(a) * 21 * wide + k * 7, k * 100 - 24, Math.sin(a) * 15 * wide));
  }
  return of(new ConvexGeometry(at), 'stone', ['#b3a6b6', '#988ca2', '#c4b4bd'][n % 3]);
}

const SHARDS = 3,
  ROCKS = 150,
  CRACKS = 80;

/** Draws what has come up out of the floor. */
export class Waves {
  readonly root = new Group();
  readonly trail = new Trail();
  private rocks: InstancedMesh[];
  private cracks: InstancedMesh<BufferGeometry, ShaderMaterial>;
  private is = new InstancedBufferAttribute(new Float32Array(CRACKS * 4), 4).setUsage(DynamicDrawUsage);
  /** Its cracks glow. */
  private hot = { value: 0.3 };

  constructor(s: Shared) {
    const stone = stuff(s, {}, { hot: this.hot });
    this.rocks = Array.from({ length: SHARDS }, (_, i) => {
      const q = new InstancedMesh(shard(i + 1), stone, ROCKS);
      q.castShadow = q.receiveShadow = true;
      return q;
    });
    const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    flat.setAttribute('is', this.is);
    this.cracks = new InstancedMesh(
      flat,
      new ShaderMaterial({
        ...see(false),
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        vertexShader: /* glsl */ `
          attribute vec4 is; varying vec2 vUv, vAt; flat varying vec4 vIs;
          void main() { vUv = uv; vIs = is; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vAt = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv, vAt; flat varying vec4 vIs;
          ${NOISE}
          void main() {
            vec2 p = vUv * 2. - 1.; float edge = smoothstep(1., .35, length(p));
            // the same cracks for all of them, as they run on from one to the next
            float bend = (n2(vAt * .03) - .5) * 34.;
            float main = abs(vAt.y + bend) - 4.5 * edge;
            float side = abs(n2(vAt * vec2(.045, .03) + 7.) - .5) * 60. + abs(vAt.y) * .05;
            float open = max(smoothstep(4., 0., main), smoothstep(3.4, 0., side)) * edge;
            float halo = (smoothstep(26., 0., main) * .3 + open) * edge;
            float scorch = edge * (.45 + .4 * n2(vAt * .06)) * smoothstep(0., .3, vIs.w);
            vec3 c = vIs.rgb * halo * vIs.w * 1.3 + vec3(1.3, 1., .6) * smoothstep(1.4, -1., main) * edge * vIs.w * vIs.w;
            gl_FragColor = vec4(c, clamp(scorch * .7 + open * .8, 0., .92) * smoothstep(0., .22, vIs.w));
          }`,
      }),
      CRACKS,
    );
    for (const q of [...this.rocks, this.cracks]) {
      q.instanceMatrix.setUsage(DynamicDrawUsage);
      q.frustumCulled = false;
      q.count = 0;
      this.root.add(q);
    }
    this.cracks.renderOrder = 0.95; // on the floor, under everything else that can be seen through
  }

  /** Put everything where it is at `t`, and add what is soft to `out`. */
  update(t: number, out: Puff[]) {
    this.trail.prune(t);
    const count = this.rocks.map(() => 0);
    let cracks = 0;
    const rock = (i: number, x: number, y: number, z: number, s: number, tall: number) => {
      const q = this.rocks[i];
      if (count[i] < ROCKS)
        q.setMatrixAt(count[i]++, M.compose(P.set(x, y, z), Q.setFromEuler(E), S.set(s, s * tall, s)));
    };
    for (const v of this.trail.vents) {
      const age = t - v.born,
        { x, dir, big, seed, kind } = v;
      if (kind === 'fire') flames(v, age, out);
      else dust(v, age, out);
      const wide = kind === 'fire' ? 1 : 0.9;
      if (cracks < CRACKS) {
        this.is.setXYZW(
          cracks,
          v.tint.r,
          v.tint.g,
          v.tint.b,
          ramp(age, -2, 2) * (1 - ramp(age, 8, LAST[kind])),
        );
        this.cracks.setMatrixAt(
          cracks++,
          M.compose(P.set(x, 1.2, 0), Q.identity(), S.set(110 * wide * big, 1, 120 * wide * big)),
        );
      }
      const up = heave(age);
      if (kind === 'rock' && up > 0)
        for (let i = 0; i < 4; i++) {
          // tall ones in the middle, and slabs that lean away from it in front and behind
          const s = seed * 11 + i,
            tall = i === 0 ? 1.3 + r(s) * 0.4 : 0.55 + r(s) * 0.45,
            z = i === 0 ? (r(s + 2) - 0.5) * 16 : (i - 2) * 30 + (r(s + 2) - 0.5) * 14;
          E.set(z * 0.013, r(s + 3) * 6.3, -dir * (0.12 + r(s + 4) * 0.34) * (1.3 - 0.3 * up));
          rock(
            s % SHARDS,
            x + (r(s + 1) - 0.5) * 30 * big,
            (up - 1) * 130 * tall * big,
            z * big,
            (i === 0 ? 1.05 : 0.8 + r(s + 5) * 0.4) * big,
            tall,
          );
        }
      // what it throws up. Fire breaks the floor too
      for (let i = 0; i < (kind === 'rock' ? 4 : 2); i++) {
        const s = seed * 13 + i,
          vy = (7 + r(s) * 9) * Math.sqrt(big),
          y = 4 + vy * age - 0.42 * age * age;
        if (y < -4) continue;
        E.set(age * 0.21 * (r(s + 1) + 0.4), s, age * 0.27 * (r(s + 2) + 0.3));
        rock(
          s % SHARDS,
          x + (r(s + 3) - 0.35) * dir * 5 * age,
          y,
          (r(s + 4) - 0.5) * 7 * age,
          (0.09 + r(s + 5) * 0.13) * big,
          0.55,
        );
      }
    }
    this.rocks.forEach((q, i) => {
      q.count = count[i];
      q.visible = count[i] > 0;
      q.instanceMatrix.needsUpdate = true;
    });
    this.cracks.count = cracks;
    this.cracks.visible = cracks > 0;
    this.cracks.instanceMatrix.needsUpdate = this.is.needsUpdate = true;
  }
}
const M = new Matrix4(),
  P = new Vector3(),
  Q = new Quaternion(),
  S = new Vector3(),
  E = new Euler();
