// Shows what has been thrown: where it is, what trails behind it, and how it drops once it has hit someone.
import { Color, Euler, Group, Mesh, MeshStandardMaterial, type BufferGeometry } from 'three';
import type { Proj } from '../sim.ts';
import { withNoise, NOISE } from '../noise.ts';
import { rand as r, type Shared } from './materials.ts';
import type { Puff } from './soft.ts';
import { stuff } from './stuff.ts';
import { THROWN, type Thrown, type ThrownId } from './thrown.ts';

/** Off whoever it hit. y goes up. */
export interface Loose {
  id: ThrownId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  spin: number;
  turn: number;
  t: number;
  big: number;
}
/** For how many frames it lies there. */
export const LIES = 110;

/** One frame of falling, bouncing and coming to rest. */
export function fall(q: Loose) {
  const floor = THROWN[q.id].lies * q.big;
  q.t++;
  q.vy -= 0.75;
  q.x += q.vx;
  q.y += q.vy;
  q.turn += q.spin;
  if (q.y > floor) return;
  q.y = floor;
  if (q.vy < -2.5) {
    q.vy *= -0.42;
    q.vx *= 0.6;
    q.spin *= 0.5;
  } else {
    q.vy = 0;
    q.vx *= 0.85;
    // over onto its side
    const flat = Math.round(q.turn / Math.PI) * Math.PI;
    q.turn += (flat - q.turn) * 0.25;
    q.spin = 0;
  }
}

/** Iron straight out of the fire: it glows in the colour of its owner, and its edges have begun to cool. */
function glowing(tint: Color) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 });
  m.onBeforeCompile = (s) => {
    withNoise(s);
    s.uniforms.heat = { value: tint };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOwn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOwn; uniform vec3 heat;\n${NOISE}`)
      .replace(
        '#include <emissivemap_fragment>',
        `float ash = noise(vOwn * .16) * .6 + noise(vOwn * .5 + 3.) * .4;
        totalEmissiveRadiance += mix(heat * heat * .12, heat * .8, smoothstep(.38, .7, ash)) * (.4 + .6 * abs(normalize(vNormal).z));`,
      );
  };
  return m;
}

export class Flying {
  readonly root = new Group();
  loose: Loose[] = [];
  private made = new Map<ThrownId, { shape: BufferGeometry; all: Mesh[] }>();
  private skin;
  private hot = new Map<Color, MeshStandardMaterial>();
  private seen = new Map<Proj, ThrownId>();
  private turn = new Euler();
  private last = 0;

  constructor(s: Shared) {
    this.skin = stuff(s, {}, { wear: -0.16 });
  }

  private mesh(id: ThrownId, n: number, tint: Color | null) {
    let kind = this.made.get(id);
    if (!kind) this.made.set(id, (kind = { shape: THROWN[id].shape(), all: [] }));
    let m = kind.all[n];
    if (!m) {
      m = kind.all[n] = new Mesh(kind.shape, this.skin);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.root.add(m);
    }
    if (tint && !this.hot.has(tint)) this.hot.set(tint, glowing(tint));
    m.material = tint ? this.hot.get(tint)! : this.skin;
    m.visible = true;
    return m;
  }

  /** `flying` is all that is in the air, with the colour of whoever threw it. */
  update(
    flying: { q: Proj; id: ThrownId; tint: Color; big: number }[],
    t: number,
    edge: number,
    out: Puff[],
  ) {
    // nothing falls while the game is paused
    const steps = Math.min(4, Math.max(0, t - this.last));
    this.last = t;
    for (const { all } of this.made.values()) for (const m of all) m.visible = false;
    const used: Partial<Record<ThrownId, number>> = {},
      next = (id: ThrownId) => (used[id] = (used[id] ?? 0) + 1) - 1;
    for (const { q, id, tint, big } of flying) {
      const { spin, flock = [[0, 0, 0]], hot } = THROWN[id];
      this.seen.set(q, id);
      flock.forEach(([x, y, z], i) => {
        const m = this.mesh(id, next(id), hot ? tint : null);
        m.position.set(q.x + x * q.dir * big, -q.y + y * big, z * big);
        spin(q.t + i * 3.7, this.turn);
        m.rotation.copy(this.turn);
        if (q.dir < 0) {
          // the same throw in a mirror
          m.rotation.y *= -1;
          m.rotation.z *= -1;
        }
        m.scale.setScalar(big);
        wake(id, { x: m.position.x, y: m.position.y, z: m.position.z }, q, tint, big, i, out);
      });
    }
    // what is no longer in the air has hit something, unless it left the arena
    for (const [q, id] of this.seen) {
      if (flying.some((f) => f.q === q)) continue;
      this.seen.delete(q);
      if (Math.abs(q.x) > edge) continue;
      const big = q.amp ? BIG : 1;
      const flock: Thrown['flock'] = THROWN[id].flock ?? [[0, 0, 0]];
      flock.forEach(([x, y, z], i) =>
        this.loose.push({
          id,
          x: q.x + x * q.dir - q.dir * 14,
          y: Math.max(THROWN[id].lies, -q.y + y),
          z: z + 34 + i * 7,
          vx: -q.dir * (2.4 + r(q.t + i) * 2.4),
          vy: 5 + r(q.t * 3 + i) * 4,
          spin: q.dir * (0.16 + r(i + q.t) * 0.16),
          turn: -q.t * 0.3,
          t: 0,
          big,
        }),
      );
    }
    this.loose = this.loose.filter((q) => q.t < LIES);
    for (const q of this.loose) {
      const m = this.mesh(q.id, next(q.id), null),
        left = Math.min(1, (LIES - q.t) / 12);
      for (let i = 0; i < steps; i++) fall(q);
      m.position.set(q.x, q.y, q.z);
      // cards and shoes end up flat, with their broad side up
      m.rotation.set(THROWN[q.id].lies < 8 ? (-Math.PI / 2) * Math.min(1, q.t / 26) : 0, 0.4, q.turn);
      m.scale.setScalar(q.big * left);
    }
  }

  /** Nothing lies about in a new round. */
  clear() {
    this.loose = [];
    this.seen.clear();
  }

  sample(tint: Color) {
    for (const id of Object.keys(THROWN) as ThrownId[]) this.mesh(id, 0, THROWN[id].hot ? tint : null);
  }
}
/** How much bigger the powered-up ones are. */
export const BIG = 1.45;

function wake(
  id: ThrownId,
  { x, y, z }: { x: number; y: number; z: number },
  q: Proj,
  tint: Color,
  big: number,
  i: number,
  out: Puff[],
) {
  const { wake: kind, tail } = THROWN[id],
    [long, wide] = tail,
    turn = Math.atan2(-q.vy, q.vx),
    grown = Math.min(1, q.t / 6);
  out.push({
    kind: 'streak',
    x,
    y,
    z: z - 3,
    w: long * big * grown,
    h: wide * 2 * big,
    there: kind === 'burns' ? 1 : kind === 'light' ? 0.55 : 0.28,
    seed: 0.13 + i * 0.31,
    tint: kind === 'spit' ? SPIT : tint,
    turn,
  });
  // sparks, or drops
  for (let k = 0; k < (kind === 'light' ? 2 : 7); k++) {
    const life = 14 + r(k * 3 + i) * 12,
      age = (q.t + k * 5.3) % life,
      far = age / life;
    if (age > q.t) continue;
    out.push({
      kind: 'ember',
      x: x - q.vx * age * 0.8 + (r(k + 5) - 0.5) * 12,
      y: y + q.vy * age * 0.8 + (kind === 'spit' ? -0.35 * age * age * 0.5 : (r(k + 1) - 0.3) * 40 * far),
      z: z + (r(k + 9) - 0.5) * 40 * far,
      w: (kind === 'spit' ? 8 : 7) * big,
      h: (kind === 'spit' ? 8 : 7) * big,
      there: (1 - far) * (kind === 'spit' ? 0.6 : 1),
      seed: 0,
      tint: kind === 'spit' ? SPIT : tint,
    });
  }
}
const SPIT = new Color(0.5, 0.42, 0.3);
