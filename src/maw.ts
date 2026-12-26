// The mouth in the floor of the blood lake: its lips and teeth, which are also a hazard, and what comes out of it
// when it is given someone to eat.
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Feast, Prop } from './backdrops.ts';
import { EAT, REACH } from './finishers/lake.ts';
import { ramp } from './finishers/kit.ts';
import type { Pt } from './rig.ts';
import { NOISE, painted, rand as r, see, v3, type Shared } from './world/materials.ts';
import { tusk } from './world/relics.ts';
import { detailMap, stuff } from './world/stuff.ts';

/** Bloodshot, with a burning iris. It looks along +z. */
export const eyeball = (s: Shared) =>
  s.once(
    'eye',
    () =>
      new MeshStandardMaterial({
        roughness: 0.07,
        envMapIntensity: 1.6,
        map: painted(1024, 512, (c) => {
          c.scale(4, 4);
          const white = c.createRadialGradient(64, 64, 14, 64, 64, 66);
          white.addColorStop(0, '#f4dccb');
          white.addColorStop(0.55, '#dcb3a0');
          white.addColorStop(1, '#8e2a2c');
          c.fillStyle = white;
          c.fillRect(0, 0, 256, 128);
          for (let i = 0; i < 90; i++) {
            c.strokeStyle = i % 3 ? '#a8122a' : '#6e0a1c';
            c.lineWidth = 0.15 + r(i) ** 3 * 1.3;
            c.beginPath();
            c.moveTo(64 + Math.cos(i) * 60, 64 + Math.sin(i) * 60);
            c.quadraticCurveTo(
              64 + Math.cos(i + 0.3) * 42,
              64 + Math.sin(i + 0.2) * 42,
              64 + Math.cos(i) * 24,
              64 + Math.sin(i) * 24,
            );
            c.stroke();
          }
          for (const [q, col] of [
            [21, '#2a0408'],
            [18.5, '#a3141c'],
            [12, '#d8641c'],
          ] as const) {
            c.fillStyle = col;
            c.beginPath();
            c.arc(64, 64, q, 0, 7);
            c.fill();
          }
          // the fibres of its iris, then a slit
          for (let i = 0; i < 150; i++) {
            const a = i * 2.4,
              d = 13 + r(i) * 6;
            c.strokeStyle = ['#ffb347', '#5a0a10', '#ff5a2a', '#2e0508'][i % 4];
            c.globalAlpha = 0.7;
            c.lineWidth = 0.25 + r(i + 7) * 0.45;
            c.beginPath();
            c.moveTo(64 + Math.cos(a) * 6, 64 + Math.sin(a) * 6);
            c.lineTo(64 + Math.cos(a + 0.05) * d, 64 + Math.sin(a + 0.05) * d);
            c.stroke();
          }
          c.globalAlpha = 1;
          c.fillStyle = '#050002';
          c.beginPath();
          c.ellipse(64, 64, 4.6, 14, 0, 0, 7);
          c.fill();
        }),
      }),
  );

export interface Bite {
  /** How far out the teeth are, and how far they lean in over the middle. */
  out: number;
  lean?: number;
  shake?: number;
  /** How far the lips are parted, and how hot the throat glows. */
  open: number;
  heat: number;
}
/** Lips and a ring of teeth. */
export function jaws(s: Shared) {
  const object = new Group(),
    TEETH = 18,
    TALL = 235,
    WIDE = 118,
    DEEP = 78,
    open = { value: 0 },
    heat = { value: 0 };
  const ACROSS = WIDE * 1.3,
    ALONG = DEEP * 1.45,
    /** How far q is from the opening, under 0 inside it. The edge wanders a little, as skin does. */
    EDGE = /* glsl */ `
      uniform float time, open;
      float edge(vec2 q) { return abs(q.y + (n2(q * 3. + time * .3) - .5) * .09) - open * .74 * sqrt(max(0., 1. - q.x * q.x * 1.45)); }`;
  const lips = new Mesh(
    new PlaneGeometry(2, 2, 96, 72).rotateX(-Math.PI / 2).scale(ACROSS, 1, ALONG),
    new ShaderMaterial({
      ...see(false),
      uniforms: { time: s.time, open, heat, detail: detailMap() },
      // The lips stand up out of the floor, thickest where they part, and swell with every breath. Folds of skin run
      // away from the opening.
      vertexShader: /* glsl */ `
        varying vec2 q; varying vec3 vAt, vN; ${NOISE} ${EDGE}
        float tall(vec2 q) {
          float e = edge(q), r = length(q), roll = smoothstep(-.05, .13, e) * smoothstep(.66, .12, e) * smoothstep(1., .66, r);
          float fold = sin(q.x * 25. + sin(q.x * 7.) * 1.6 + (e - .2) * 5. * q.x);
          return roll * (21. + 4. * sin(time * 1.7 + q.x * 3.) + 7. * n2(q * vec2(4., 3.) + 2.) + 2.6 * fold * smoothstep(.02, .3, e));
        }
        void main() {
          q = vec2(uv.x, 1. - uv.y) * 2. - 1.;
          float h = tall(q), d = .02;
          vN = vec3((h - tall(q + vec2(d, 0.))) / (d * ${ACROSS.toFixed(1)}), 1., (h - tall(q + vec2(0., d))) / (d * ${ALONG.toFixed(1)}));
          vec4 at = modelMatrix * vec4(position + vec3(0., h, 0.), 1.); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at;
        }`,
      fragmentShader: /* glsl */ `
        uniform float heat; uniform highp sampler2DArray detail; varying vec2 q; varying vec3 vAt, vN; ${NOISE} ${EDGE}
        void main() {
          float r = length(q), e = edge(q), w = n2(q * 5. + time * .4) - .5;
          // raw muscle by the opening, creased hide further out
          float raw = smoothstep(.26, .04, e);
          vec2 along = vec2(vAt.x, vAt.z - vAt.y * sign(vN.z) * 1.2); // so that nothing is stretched where the lips are steep
          vec4 hide = texture(detail, vec3(along / 62., 4.)), meat = texture(detail, vec3(along * vec2(1., .7) / 120., 5.)), big = texture(detail, vec3(along / 230., 4.));
          vec2 lean = mix((hide.xy - .5) * 1.1, (meat.xy - .5) * .45, raw) + (big.xy - .5) * .5;
          float high = mix(hide.z, meat.z, raw);
          vec3 n = normalize(vN), side = normalize(vec3(n.y, -n.x, 0.)); n = normalize(n + side * lean.x + cross(side, n) * lean.y);
          vec3 v = normalize(cameraPosition - vAt), l1 = normalize(vec3(-.42, .62, .7)), l2 = normalize(vec3(-.26, .7, -.6));
          vec3 skin = mix(vec3(.06, .011, .016), vec3(.125, .012, .016), raw) * mix(.3, 1.5, high) * mix(.7, 1.25, big.w);
          skin = mix(skin, vec3(.05, .0, .004), smoothstep(.52, .7, n2(q * vec2(7., 4.) + 11.)) * .6); // where blood has dried
          // light wraps around flesh, and what comes through it is red
          float a1 = dot(n, l1), a2 = dot(n, l2);
          vec3 flesh = skin * (.3 + vec3(1., .86, .78) * max(0., a1) * 1.7 + vec3(1., .3, .4) * max(0., a2) * 1.2 + vec3(.5, .04, .03) * smoothstep(-.5, .3, a1) * raw);
          float slick = mix(.14, .11, raw) * mix(.35, 1., high);
          flesh += slick * (vec3(1., .88, .82) * pow(max(0., dot(n, normalize(l1 + v))), 70.) + vec3(1., .4, .5) * pow(max(0., dot(n, normalize(l2 + v))), 40.) * .8);
          flesh *= mix(.35, 1., smoothstep(-.02, .1, e)) * mix(1., .55, smoothstep(.72, .95, r));
          flesh += vec3(.5, .03, .02) * heat * smoothstep(.3, .0, e) * .4; // the glow shines through
          // down the throat: rings of muscle, lit from far below
          float d = clamp(-e * 2.4, 0., 1.), ring = sin(length(q * vec2(1., 1.5)) * 26. + time * 9. + w * 5.);
          vec3 throat = mix(vec3(.05, .0, .012), vec3(.9, .07, .03), heat * smoothstep(.1, 1., ring) * (.25 + d)) + vec3(1.5, .35, .06) * heat * d * d * .7;
          vec3 c = mix(flesh, throat, smoothstep(.0, -.04, e));
          float a = smoothstep(.98, .74, r + w * .25 + (.5 - high) * .12);
          c += vec3(1.8, .12, .1) * heat * heat * smoothstep(.1, .0, abs(r - .86)) * .7;
          gl_FragColor = vec4(c * a, a);
        }`,
    }),
  );
  lips.position.y = 1.5;
  lips.renderOrder = 1;
  const teeth = new InstancedMesh(
    tusk([v3(0, -30, 0), v3(16, 70, 0), v3(6, 160, 0), v3(-34, TALL, 0)], 21, 18, '#c9ad7c', 0.62),
    s.once('teeth', () => stuff(s)),
    TEETH,
  );
  teeth.instanceMatrix.setUsage(DynamicDrawUsage);
  teeth.castShadow = true;
  teeth.frustumCulled = false;
  object.add(lips, teeth);
  const m = new Matrix4(),
    turn = new Quaternion(),
    tilt = new Quaternion(),
    up = v3(0, 1, 0),
    side = v3(0, 0, 1);
  return {
    object,
    lips,
    set({ out, lean = 0, shake = 0, open: o, heat: h }: Bite, t: number) {
      open.value = o;
      heat.value = h;
      teeth.visible = out > 0.01;
      for (let i = 0; i < TEETH; i++) {
        const a = ((i + 0.5) / TEETH) * Math.PI * 2,
          k = 0.72 + r(i + 3) * 0.36,
          // they lean in as they come up, so that they meet over the middle
          reach = 1 - 0.16 * out;
        turn.setFromAxisAngle(up, -a);
        if (lean) turn.multiply(tilt.setFromAxisAngle(side, lean * (0.34 + 0.2 * Math.abs(Math.cos(a)))));
        m.compose(
          v3(
            Math.cos(a) * WIDE * reach,
            (out - 1) * TALL * k + Math.sin(t * 1.4 + i * 2.3) * shake,
            Math.sin(a) * DEEP * reach,
          ),
          turn,
          v3(k, k, k),
        );
        teeth.setMatrixAt(i, m);
      }
      teeth.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Raw nerve, with veins along it. */
const flesh = (s: Shared) =>
  s.once('feeler', () => {
    const map = painted(256, 1024, (c) => {
      c.scale(4, 4);
      c.fillStyle = '#7c1422';
      c.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 130; i++) {
        const y = r(i) * 256;
        c.strokeStyle = ['#5a0a18', '#a83c48', '#3c0614', '#c06a66'][i % 4];
        c.lineWidth = 0.4 + r(i + 5) ** 2 * 3.4;
        c.beginPath();
        c.moveTo(-2, y);
        c.bezierCurveTo(20, y + 14 * r(i + 2), 44, y - 14 * r(i + 3), 66, y);
        c.stroke();
      }
      c.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        c.strokeStyle = i % 2 ? '#2c0a30' : '#c98f78';
        c.beginPath();
        c.moveTo(6 + i * 13, 0);
        c.bezierCurveTo(16 + i * 13, 80, i * 13 - 6, 170, 6 + i * 13, 256);
        c.stroke();
      }
    });
    map.wrapS = map.wrapT = RepeatWrapping;
    return new MeshStandardMaterial({ map, bumpMap: map, bumpScale: 5, roughness: 0.24 });
  });

const LONG = 54,
  ROUND = 9;
/** A tube that is bent into a new shape on every frame. */
class Feeler {
  readonly mesh: Mesh;
  /** The middle of each ring, from root to tip, and which way the tip points. */
  private line = Array.from({ length: LONG + 1 }, () => new Vector3());
  readonly tip = this.line[LONG];
  private pos = new Float32Array((LONG + 1) * (ROUND + 1) * 3);
  private nor = new Float32Array(this.pos.length);
  private thick: number;
  private end: number;
  // scratch
  private a = new Vector3();
  private b = new Vector3();
  private n = new Vector3();
  private q = new Vector3();

  constructor(s: Shared, thick: number, end: number) {
    this.thick = thick;
    this.end = end;
    const g = new BufferGeometry(),
      uv: number[] = [],
      ix: number[] = [];
    for (let i = 0; i <= LONG; i++)
      for (let j = 0; j <= ROUND; j++) {
        uv.push(j / ROUND, (i / LONG) * 5);
        if (i === LONG || j === ROUND) continue;
        const o = i * (ROUND + 1) + j;
        ix.push(o, o + ROUND + 1, o + 1, o + 1, o + ROUND + 1, o + ROUND + 2);
      }
    g.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('normal', new BufferAttribute(this.nor, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(ix);
    this.mesh = new Mesh(g, flesh(s));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  /** From the root to `to`, by way of two points that pull it. With an `axis`, it then winds round that
   *  `wound` times, going along it. */
  reach(
    root: Vector3,
    p1: Vector3,
    p2: Vector3,
    to: Vector3,
    axis: Vector3 | null,
    wound: number,
    t: number,
  ) {
    const { line, a, b, n, q } = this,
      free = axis ? 0.66 : 1,
      R = 17;
    if (axis) {
      a.set(axis.y, -axis.x, 0).normalize(); // across the limb, and towards the viewer
      b.crossVectors(axis, a);
    }
    line.forEach((p, i) => {
      const s = i / LONG;
      if (axis && s > free) {
        const k = (s - free) / (1 - free),
          w = k * wound * Math.PI * 2;
        p.copy(to)
          .addScaledVector(a, Math.cos(w) * R)
          .addScaledVector(b, Math.sin(w) * R)
          .addScaledVector(axis, k * wound * 17);
        return;
      }
      const k = s / free,
        o = 1 - k;
      p.set(0, 0, 0)
        .addScaledVector(root, o * o * o)
        .addScaledVector(p1, 3 * o * o * k)
        .addScaledVector(p2, 3 * o * k * k)
        .addScaledVector(to, k * k * k);
      if (axis) p.addScaledVector(a, R * k * k * k);
      // it is never still
      const sway = Math.sin(k * Math.PI) * 13;
      p.x += Math.sin(t * 0.19 + k * 9) * sway;
      p.z += Math.cos(t * 0.16 + k * 7) * sway;
    });
    n.set(0, 0, 1);
    let at = 0;
    for (let i = 0; i <= LONG; i++) {
      // carry the same "up" along the line, so that it doesn't twist
      a.subVectors(line[Math.min(LONG, i + 1)], line[Math.max(0, i - 1)]).normalize();
      n.addScaledVector(a, -n.dot(a));
      if (n.lengthSq() < 1e-4) n.set(a.y, -a.x, 0.01);
      n.normalize();
      b.crossVectors(a, n);
      const s = i / LONG,
        thin = i === LONG && this.end < 10 ? 0.15 : 1,
        w = (this.thick + (this.end - this.thick) * s) * thin * (1 + 0.1 * Math.sin(i * 1.7 - t * 0.35));
      for (let j = 0; j <= ROUND; j++, at += 3) {
        const c = (j / ROUND) * Math.PI * 2;
        q.set(0, 0, 0).addScaledVector(n, Math.cos(c)).addScaledVector(b, Math.sin(c));
        q.toArray(this.nor, at);
        q.multiplyScalar(w).add(line[i]).toArray(this.pos, at);
      }
    }
    const { position, normal } = this.mesh.geometry.attributes;
    position.needsUpdate = normal.needsUpdate = true;
  }
}

/** How big the mouth gets for a meal. */
const SIZE = 1.35;
/** 1 as something snaps shut on frame `at`, and back to 0 as it opens again. */
const snap = (n: number, at: number, hold: number) =>
  ramp(n, at - 4, at) * (1 - ramp(n, at + hold, at + hold + 8));

/** The mouth, taking what it is given. While that is only on offer it opens under the loser and licks its lips. */
export function eater(s: Shared): Prop<Feast> {
  const object = new Group(),
    { object: mouth, lips, set } = jaws(s),
    // two for the ankles, two for the wrists, and one to see with
    feelers = [0, 1, 2, 3, 4].map((i) => new Feeler(s, i === 4 ? 21 : 24, i === 4 ? 13 : 7)),
    eye = new Mesh(new SphereGeometry(31, 28, 20), eyeball(s)),
    look = new Vector3(),
    to = new Vector3(),
    p1 = new Vector3(),
    p2 = new Vector3(),
    root = new Vector3(),
    axis = new Vector3(),
    state = { out: 0, open: 0, heat: 0 },
    E = EAT;
  mouth.scale.setScalar(SIZE);
  mouth.position.y = 1;
  lips.renderOrder = 0.5; // under everything that lies on the floor
  eye.castShadow = true;
  object.add(mouth, eye, ...feelers.map((f) => f.mesh));
  let x = 0,
    shown = 0;
  /** Wind feeler i round a limb, from one joint towards the next. g is how far out of the mouth it is. */
  const take = (i: number, g: number, at: Pt, next: Pt | null, z: number, t: number, over = 80) => {
    const f = feelers[i],
      side = i % 2 ? 1 : -1;
    f.mesh.visible = g > 0.01;
    if (!f.mesh.visible) return;
    root.set(x + side * (i < 2 ? 78 : 44), -40, i < 2 ? -18 : 34);
    to.set(at.x, -at.y, z).lerp(root, 1 - g);
    p1.set(root.x + side * 150 * g, root.y + 40 + 0.45 * Math.max(120, to.y) * g, root.z - 30);
    p2.set(to.x + side * 120 * g, to.y + over * g, to.z + 20);
    if (next) axis.set(next.x - at.x, at.y - next.y, 0).normalize();
    f.reach(root, p1, p2, to, next ? axis : null, 0.3 + 2.1 * ramp(g, 0.7, 1), t);
  };
  return {
    object,
    update({ sim, own, foe, part, n, pieces }, t) {
      const w = sim.f[sim.winner],
        v = sim.f[sim.winner ? 0 : 1],
        eating = part === 'scene';
      shown += ((part === 'none' ? 0 : 1) - shown) * (part === 'none' ? 0.2 : 0.06);
      object.visible = shown > 0.02;
      if (!object.visible) return;
      if (part === 'offer') {
        const dir = v.x >= w.x ? 1 : -1,
          want = sim.arena.clamp(v.x + dir * (REACH - 105), 130);
        // it can't be seen moving: it shuts, and opens where it is needed
        if (Math.abs(want - x) > 60 && shown > 0.12) shown *= 0.7;
        else x = shown < 0.13 ? want : x + (want - x) * 0.08;
      } else if (eating) x = n < E.grab ? sim.arena.clamp(w.x + w.face * REACH, 130) : v.x;
      object.position.x = 0;
      mouth.position.x = x;

      const bite = E.bites.reduce((k, at) => Math.max(k, snap(n, at, 3)), snap(n, E.kill, 12)),
        fed = eating && n < E.gulp,
        burp = eating ? ramp(n, E.burp - 4, E.burp) * (1 - ramp(n, E.burp + 14, E.burp + 40)) : 0,
        // wide open for the drop and the catch, lower while it only waits
        out = !eating
          ? 0.13 + 0.04 * Math.sin(t * 0.12)
          : !fed
            ? 0
            : n < E.grab
              ? 0.15
              : n < E.drop - 16
                ? 0.4
                : n < E.drag
                  ? 1
                  : 0.55,
        open = !eating ? 0.5 + 0.16 * Math.sin(t * 0.09) : fed ? 1 - bite * 0.45 : 0.06 + burp * 0.7,
        heat = !eating
          ? 0.6 + 0.4 * Math.sin(t * 0.16)
          : fed
            ? 0.8 + 0.2 * Math.sin(t * 0.4)
            : 0.15 + burp * 0.8;
      state.out += (out * shown - state.out) * 0.22;
      state.open += (open * shown - state.open) * (bite || !fed ? 0.4 : 0.2);
      state.heat += (heat * shown - state.heat) * 0.2;
      set(
        {
          ...state,
          lean: eating && fed ? bite * 1.05 - 0.35 * ramp(n, E.drop - 16, E.drop) * (1 - bite) : 0,
          shake: eating ? 3 : 1.5,
        },
        t,
      );

      const { f1, f2, k1, k2, h1, h2, e1, e2, head } = foe.j,
        legs = eating ? ramp(n, E.grab - 7, E.grab) * (1 - ramp(n, E.drop + 3, E.drop + 11)) : 0,
        arms = eating ? ramp(n, E.look - 4, E.look + 8) * (1 - ramp(n, E.drop - 2, E.drop + 6)) : 0,
        again = eating ? ramp(n, E.drag - 14, E.drag - 2) * (1 - ramp(n, E.gulp - 16, E.gulp)) : 0;
      if (again > 0) {
        // back for the two halves, and whatever is attached to them
        const halves = pieces.filter((p) => p.shape && Math.abs(p.x - x) < 700).slice(-2);
        [0, 1].forEach((i) => {
          const p = halves.find((h) => h.x > x === !!i) ?? halves[i];
          if (p) take(i, again, { x: p.x, y: p.y - 14 }, { x: p.x + 40, y: p.y - 14 }, 30, t, 130);
          else take(i, 0, h1, null, 0, t);
        });
      } else {
        // each takes the one on its own side, whichever way they hang
        const cross = f1.x > f2.x ? 1 : 0;
        take(cross, legs, f1, k1, 16, t);
        take(1 - cross, legs, f2, k2, -16, t);
      }
      const cross = h1.x > h2.x ? 1 : 0;
      take(2 + cross, arms, h1, e1, 18, t, 40);
      take(3 - cross, arms, h2, e2, -18, t, 40);

      // face to face with the loser. Once it is full, it turns to whoever fed it
      const stare = eating ? ramp(n, E.look, E.look + 18) * (1 - ramp(n, E.drop - 8, E.drop + 4)) : 0,
        thanks = eating ? ramp(n, E.burp + 22, E.burp + 44) : 0,
        g = Math.max(stare, thanks),
        side = w.face;
      if (thanks) {
        look.set(own.j.head.x, -own.j.head.y, 420);
        to.set(x - side * 20, 190 + Math.sin(t * 0.07) * 12, 50);
      } else {
        // not quite at them, or nobody would see its iris
        look.set(head.x, -head.y, 190);
        to.set(
          head.x - side * (128 - 40 * ramp(n, E.look + 24, E.pull + 14)),
          -head.y + 8 + Math.sin(t * 0.1) * 6,
          62,
        );
      }
      const f = feelers[4];
      f.mesh.visible = eye.visible = g > 0.01;
      if (!f.mesh.visible) return;
      root.set(x - side * 20, -45, 44);
      to.lerp(root, 1 - g);
      p1.set(root.x - side * 190 * g, root.y + 0.35 * to.y + 60 * g, root.z + 40);
      p2.set(to.x - side * 130 * g, to.y - 20 * g, to.z + 20);
      f.reach(root, p1, p2, to, null, 0, t);
      eye.position.copy(f.tip);
      eye.lookAt(look);
      eye.rotateY(Math.sin(t * 0.23) * 0.12);
    },
  };
}
