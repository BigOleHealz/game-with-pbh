// A cut that has left the sword: a crescent of light, sharp on both edges and thick in the middle, with where it has
// just been hanging in the air behind it.
import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, ShaderMaterial } from 'three';
import type { Proj } from '../sim.ts';
import { NOISE, see, type Shared } from './materials.ts';
import type { Puff } from './soft.ts';

/** How tall it is, from tip to tip, and how many of it are seen at once. */
const HIGH = 156,
  ECHOES = 4,
  /** For how many frames it is still there once it has cut something. */
  FADES = 9;

/** Bent back at both tips, along the way it flies and away from the viewer too. */
export function crescent(n = 44, m = 10) {
  const pos: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 - 1,
      out = Math.cos(a * 1.4),
      wide = 40 * Math.cos((a * Math.PI) / 2) ** 0.8;
    for (let j = 0; j <= m * 2; j++) {
      // round one face and back over the other
      const k = j <= m ? j / m : 2 - j / m,
        thick = Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5) * Math.cos(k * Math.PI * 0.5) * wide * 0.3;
      pos.push(out * 74 - 46 - k * wide, a * (HIGH / 2), (j <= m ? 1 : -1) * thick - a * a * 16);
      uv.push(a, k);
      if (i === n || j === m * 2) continue;
      const o = i * (m * 2 + 1) + j,
        q = o + m * 2 + 1;
      ix.push(o, q, o + 1, o + 1, q, q + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

const light = (s: Shared) =>
  new ShaderMaterial({
    ...see(false),
    uniforms: { time: s.time, tint: { value: new Color() }, there: { value: 1 }, old: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN, vTo;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.);
        vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vTo = cameraPosition - at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time, there, old; uniform vec3 tint; varying vec2 vUv; varying vec3 vN, vTo;
      ${NOISE}
      void main() {
        // light streams from the edge to the back and out along both horns
        float n = n2(vec2(vUv.x * 5., vUv.y * 2.2 - time * 3.4)) * .6 + n2(vec2(vUv.x * 17., vUv.y * 4. - time * 6.)) * .4;
        vec3 N = normalize(vN), V = normalize(vTo); N *= sign(dot(N, V));
        float rim = pow(1. - dot(N, V), 2.5);
        // ground like a blade: a bevel along the edge, a ridge, and a hollow behind it
        float edge = smoothstep(.13, .0, vUv.y), ridge = smoothstep(.05, .0, abs(vUv.y - .3)), back = smoothstep(.5, 1., vUv.y);
        float face = .35 + .65 * max(0., dot(N, normalize(vec3(-.35, .8, .5))));
        vec3 deep = tint * tint * .16 + tint * .07;
        vec3 c = mix(deep, tint * .5, face * (.35 + .65 * smoothstep(.3, .75, n)) * (1. - back * .5));
        c += tint * (ridge * .55 + rim * .35);
        c = mix(c, vec3(1.8, 1.9, 2.), max(edge, smoothstep(.72, .86, n) * .35) * (1. - old));
        // it frays at the back
        float a = (1. - back * smoothstep(.25, .75, n + old * .4)) * mix(.95, .35 * edge + .2, old) * there;
        gl_FragColor = vec4(c * a, a * mix(.97, .3, old));
      }`,
  });

interface Moon {
  q: Proj;
  tint: Color;
  big: number;
  over: number;
}

export class Moons {
  readonly root = new Group();
  private all: Moon[] = [];
  private made: Mesh<BufferGeometry, ShaderMaterial>[] = [];
  private shape = crescent();
  private s: Shared;
  constructor(s: Shared) {
    this.s = s;
  }

  update(there: { q: Proj; tint: Color; big: number }[], t: number, out: Puff[]) {
    for (const v of there) if (!this.all.some((w) => w.q === v.q)) this.all.push({ ...v, over: -1 });
    for (const a of this.all) if (a.over < 0 && !there.some((v) => v.q === a.q)) a.over = t;
    this.all = this.all.filter((a) => a.over < 0 || (t >= a.over && t - a.over < FADES));
    for (const m of this.made) m.visible = false;
    let n = 0;
    for (const { q, tint, big, over } of this.all) {
      const gone = over < 0 ? 0 : (t - over + 1) / FADES,
        grown = Math.min(1, (q.t + 2) / 5);
      for (let i = 0; i < ECHOES; i++) {
        if (i > q.t) break;
        const m = this.mesh(n++),
          back = i / ECHOES,
          { tint: c, there: k, old } = m.material.uniforms;
        m.position.set(q.x - q.vx * i * 0.62 + q.dir * gone * 46, -q.y, -i * 2);
        // never quite side on, and always turning a little
        m.rotation.set(0.24 + Math.sin(q.t * 0.16 - i * 0.12) * 0.2, 0.42 + i * 0.03, -0.16, 'YXZ');
        m.scale.set(
          q.dir * big * (1 - back * 0.25),
          big * grown * (1 - back * 0.3 + gone * 0.35),
          big * (1 - gone * 0.6),
        );
        c.value = tint;
        k.value = (1 - gone) ** 1.5 * (i ? 0.55 * (1 - back) : 1);
        old.value = i ? 0.5 + back * 0.5 : gone * 0.6;
      }
      // sparks off both horns
      for (let i = 0; i < 12; i++) {
        const age = (q.t * 1.3 + i * 4.1) % 14,
          side = i % 2 ? 1 : -1;
        if (age > q.t || gone) continue;
        out.push({
          kind: 'ember',
          x: q.x - q.vx * age * 0.75 - q.dir * 34,
          y: -q.y + side * (HIGH / 2 - 6 + age * (i % 5) * 0.5) * big,
          z: -14 + ((i * 7) % 11) * 3,
          w: 9 * big,
          h: 9 * big,
          there: 1 - age / 14,
          seed: 0,
          tint,
        });
      }
    }
  }

  private mesh(n: number) {
    if (!this.made[n]) {
      const m = new Mesh(this.shape, light(this.s));
      m.frustumCulled = false;
      m.renderOrder = 2;
      this.root.add((this.made[n] = m));
    }
    this.made[n].visible = true;
    return this.made[n];
  }

  clear() {
    this.all = [];
  }

  sample(tint: Color) {
    this.mesh(0).material.uniforms.tint.value = tint;
  }
}
