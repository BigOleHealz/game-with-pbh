// Draws the gore: organs, bones and guts from gore.ts, and the blood in the air from fx.ts. Everything is a solid
// shape that the arena lights, so it looks right from any side.
import {
  BatchedMesh,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  LatheGeometry,
  LinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RedFormat,
  RepeatWrapping,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Material,
} from 'three';
import { MAX_DROPS, MAX_STRANDS, type Fx, type Strand } from '../fx.ts';
import { KINDS, MAX_PIECES, MAX_ROPES, SLEEP, type Piece, type Rope } from '../gore.ts';
import { shown, type Cord } from '../shown.ts';
import { MOVES } from './between.ts';
import { flesh, heldFlesh, TISSUE, type Tissue } from './flesh.ts';
import { rand, see, type Shared } from './materials.ts';
import { organs, type Organ } from './organs.ts';
import type { Remains } from './remains.ts';
import type { Part } from './ragdoll.ts';
import { NODES, SHREDS, SLACK, type Shred } from './shreds.ts';

/** Blood with nothing in it: dark where it is thick, bright where light gets through the edge. */
function bloodMaterial() {
  const m = new MeshStandardMaterial({ color: '#4d000a', roughness: 0.08, envMapIntensity: 1.8 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      float thin = pow(1. - clamp(dot(normal, geometryViewDir), 0., 1.), 1.6);
      reflectedLight.indirectDiffuse += mix(vec3(.05, .0, .002), vec3(.34, .003, .01), thin);`,
    );
  };
  return m;
}

/** Round, bending bars of any thickness, a fixed number of them in one mesh. */
class Tubes {
  readonly mesh: Mesh;
  private rings: number;
  private sides: number;
  private at: BufferAttribute;
  private normal: BufferAttribute;
  /** Which of them there is something to see of. */
  private full: boolean[];

  constructor(
    count: number,
    rings: number,
    sides: number,
    m: Material,
    /** Its colour, by ring and by how far round it is, from 0 to 1. */
    tint: (ring: number, tube: number, round: number) => Color,
    of: (tube: number) => Tissue = () => 'gut',
    /** How far apart the rings usually are, so that the pattern on it isn't squeezed. */
    apart = 3.3,
  ) {
    this.rings = rings;
    this.sides = sides;
    this.full = Array(count).fill(false);
    const row = sides + 1,
      n = count * rings * row,
      g = new BufferGeometry(),
      rest = new Float32Array(n * 3),
      colour = new Float32Array(n * 3),
      index: number[] = [];
    this.at = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
    this.at.name = MOVES;
    this.normal = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
    for (let t = 0, v = 0; t < count; t++)
      for (let i = 0; i < rings; i++) {
        for (let k = 0; k < row; k++, v++) {
          const a = (k / sides) * Math.PI * 2,
            c = tint(i, t, (k % sides) / sides);
          rest.set([i * apart + t * 50, Math.cos(a) * 7, Math.sin(a) * 7], v * 3);
          colour.set([c.r, c.g, c.b], v * 3);
          if (i < rings - 1 && k < sides) index.push(v, v + 1, v + row, v + 1, v + row + 1, v + row);
        }
      }
    g.setAttribute('position', this.at);
    g.setAttribute('normal', this.normal);
    g.setAttribute('rest', new BufferAttribute(rest, 3));
    g.setAttribute('color', new BufferAttribute(colour, 3));
    g.setAttribute(
      'made',
      new Float32BufferAttribute(
        Array.from({ length: n }, (_, v) => [1, TISSUE[of(Math.floor(v / (rings * row)))], 1]).flat(),
        3,
      ),
    );
    g.setIndex(index);
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
  }

  /** Lay tube `t` through n places. `line` has x, y, z and thickness for each. With `frill`, what held it to the back of
   *  the belly still hangs along one side of it. */
  lay(t: number, line: Float32Array, n: number, frill = false) {
    this.full[t] = true;
    const { rings, sides } = this,
      row = sides + 1,
      P = this.at.array as Float32Array,
      N = this.normal.array as Float32Array;
    let v = t * rings * row * 3,
      // a direction across the tube, carried along it so that it never twists
      ax = 0,
      ay = 0,
      az = 1;
    this.at.addUpdateRange(v, rings * row * 3);
    this.normal.addUpdateRange(v, rings * row * 3);
    for (let i = 0; i < rings; i++) {
      const o = Math.min(i, n - 1) * 4,
        b = Math.max(0, Math.min(i, n - 1) - 1) * 4,
        f = Math.min(n - 1, i + 1) * 4;
      let tx = line[f] - line[b],
        ty = line[f + 1] - line[b + 1],
        tz = line[f + 2] - line[b + 2];
      const l = Math.hypot(tx, ty, tz) || 1;
      tx /= l;
      ty /= l;
      tz /= l;
      let d = ax * tx + ay * ty + az * tz;
      if (i === 0 && Math.abs(d) > 0.9) {
        [ax, ay, az] = [1, 0, 0];
        d = tx;
      }
      ax -= tx * d;
      ay -= ty * d;
      az -= tz * d;
      const al = Math.hypot(ax, ay, az) || 1;
      ax /= al;
      ay /= al;
      az /= al;
      const bx = ty * az - tz * ay,
        by = tz * ax - tx * az,
        bz = tx * ay - ty * ax,
        r = i < n ? line[o + 3] : 0;
      for (let k = 0; k < row; k++, v += 3) {
        const c = COS[sides][k],
          s = SIN[sides][k],
          nx = ax * c + bx * s,
          ny = ay * c + by * s,
          nz = az * c + bz * s;
        N[v] = nx;
        N[v + 1] = ny;
        N[v + 2] = nz;
        const off = Math.abs(k - FRILL),
          out = frill && off < 2 ? r * (1 + (frilled(i, t) - 1) * (off ? 0.45 : 1)) : r;
        P[v] = line[o] + nx * out;
        P[v + 1] = line[o + 1] + ny * out;
        P[v + 2] = line[o + 2] + nz * out;
      }
    }
    this.at.needsUpdate = this.normal.needsUpdate = true;
  }
  hide(t: number) {
    if (!this.full[t]) return;
    this.full[t] = false;
    const size = this.rings * (this.sides + 1) * 3,
      from = t * size;
    (this.at.array as Float32Array).fill(0, from, from + size);
    this.at.addUpdateRange(from, size);
    this.at.needsUpdate = true;
  }
  /** Leave out the empty ones after the last that shows. Call it once all are laid for this frame. */
  trim() {
    const last = this.full.lastIndexOf(true);
    this.mesh.visible = last >= 0;
    this.mesh.geometry.setDrawRange(0, (last + 1) * (this.rings - 1) * this.sides * 6);
  }
}
/** Which side of a gut the fat hangs from, and how far out: in lobes, with bare stretches in between. */
const FRILL = 3,
  SIDES = 12;
const frilled = (ring: number, tube: number) =>
  1 +
  Math.max(0, 0.16 + 0.2 * Math.sin(ring * 0.9 + tube) + 0.3 * Math.sin(ring * 0.37 + tube * 2)) *
    Math.min(1, ring / 6);
const COS: Record<number, number[]> = {},
  SIN: Record<number, number[]> = {};
for (const n of [6, SIDES]) {
  COS[n] = Array.from({ length: n + 1 }, (_, k) => Math.cos((k / n) * Math.PI * 2));
  SIN[n] = Array.from({ length: n + 1 }, (_, k) => Math.sin((k / n) * Math.PI * 2));
}

/** Rings between two nodes of a rope, and the most nodes a rope has. */
const FINE = 4,
  LONG = 34;
/** Cords that a scene can hold up at once: intestines, and as many muscles after them. Rings in each. */
const CORDS = 12,
  RINGS = 150;
/** Shreds that hang out of torn flesh, and rings in each. */
const RAGS = 72,
  RAG_RINGS = (NODES - 1) * 3 + 1;
/** Drawn after the sheet in front of the fighters. */
const HELD = 32;
/** Screen pixels to a world unit from which loose organs need all of their triangles. In a fight there are 1.6 to
 *  2.5, and in an ultimate mostly up to 3.6. Only close-ups go beyond that. */
const CLOSE = 3.8;
/** And from which the parts of 3D bodies do, as for the fighters themselves. */
const NEAR = 3.7;
/** How much smaller a drop is drawn than the stain it makes. */
const DROP = 0.62;

export class GoreView {
  readonly object = new Group();
  private pieces: BatchedMesh;
  /** Each organ's place in the batch, in full and roughly. */
  private ids = {} as Record<Organ, [fine: number, rough: number]>;
  /** Which of the two is shown. */
  private rough = false;
  /** Which place in the batch each piece has, for as long as it exists. */
  private slots = new Map<Piece, number>();
  private free: number[] = [];
  /** Parts of 3D fighters, by the body that they came from. */
  private bodies = new Map<Remains, Set<Part>>();
  /** Whether those are drawn with all of their triangles. */
  private near = false;
  private ropes: Tubes;
  private laid: (Rope | null)[] = new Array(MAX_ROPES).fill(null);
  private rags: Tubes;
  private hung: (Shred | null)[] = new Array(RAGS).fill(null);
  private strands: Tubes;
  private strung: (Strand | null)[] = new Array(MAX_STRANDS).fill(null);
  private drops: InstancedMesh;
  private mist: InstancedBufferGeometry;
  private line = new Float32Array(LONG * FINE * 4 + 16);
  private organs: Record<Organ, BufferGeometry>;
  private held = new Map<Organ, Mesh[]>();
  private cords: Tubes;
  private long = new Float32Array(RINGS * 4);

  constructor(shared: Shared) {
    this.organs = organs();
    const far = organs(true),
      shapes = [...Object.values(this.organs), ...Object.values(far)],
      total = (f: (g: BufferGeometry) => number) => shapes.reduce((s, g) => s + f(g), 0);
    this.pieces = new BatchedMesh(
      MAX_PIECES,
      total((g) => g.attributes.position.count),
      total((g) => g.index!.count),
      flesh,
    );
    this.pieces.sortObjects = this.pieces.perObjectFrustumCulled = false;
    for (const k of Object.keys(far) as Organ[])
      this.ids[k] = [this.pieces.addGeometry(this.organs[k]), this.pieces.addGeometry(far[k])];
    for (let i = 0; i < MAX_PIECES; i++) {
      this.free.push(this.pieces.addInstance(this.ids.heart[0]));
      this.pieces.setVisibleAt(i, false);
    }
    const gut = [new Color('#b56c5c'), new Color('#8c3f39'), new Color('#bd8a72')],
      lard = new Color('#dcb878'),
      bowel = (i: number, t: number, round: number) => {
        const c = gut[0].clone().lerp(gut[1 + (t % 2)], 0.5 + 0.5 * Math.sin(i * 0.17 + t * 2)),
          far = Math.abs(round * SIDES - FRILL);
        // each stretch of it is another colour, from pale to nearly black
        const dark = 0.5 + 0.3 * Math.sin(i * 0.11 + t * 1.7) + 0.2 * Math.sin(i * 0.29 + t * 4.1),
          deep = MathUtils.smoothstep(dark, 0.5, 0.95),
          red = 0.8 * MathUtils.smoothstep(1 - dark, 0.5, 0.9);
        c.r *= 1 - 0.5 * deep + 0.04 * red;
        c.g *= (1 - 0.76 * deep) * (1 - 0.38 * red);
        c.b *= (1 - 0.72 * deep) * (1 - 0.42 * red);
        return far < 1.5 ? c.lerp(lard, Math.min(0.8, (frilled(i, t) - 1) * 1.7) * (far < 0.5 ? 1 : 0.4)) : c;
      };
    this.ropes = new Tubes(MAX_ROPES, LONG * FINE, SIDES, flesh, bowel);
    const muscle = [new Color('#6c1418'), new Color('#8c2022')];
    // the two kinds of cord share a mesh
    this.cords = new Tubes(
      CORDS * 2,
      RINGS,
      SIDES,
      heldFlesh,
      (i, t, round) =>
        t < CORDS
          ? bowel(i, t, round)
          : muscle[0].clone().lerp(muscle[1], 0.5 + 0.5 * Math.sin(i * 0.31 + t)),
      (t) => (t < CORDS ? 'gut' : 'muscle'),
      1.1,
    );
    this.cords.mesh.renderOrder = HELD;
    const rag = ['#7a171a', '#b99a80', '#5a1522', '#a5402f'].map((c) => new Color(c));
    this.rags = new Tubes(
      RAGS,
      RAG_RINGS,
      6,
      flesh,
      // pale where a sinew starts, and dark at the end
      (i, t) => rag[t % SHREDS].clone().multiplyScalar(1.15 - (i / RAG_RINGS) * 0.55),
      (t) => (t % SHREDS === 2 ? 'organ' : 'muscle'),
      1.6,
    );
    this.rags.mesh.receiveShadow = true;
    const blood = bloodMaterial();
    this.strands = new Tubes(MAX_STRANDS, 20, 6, blood, () => gut[0]);
    // a drop: round in front, drawn out to a point behind
    this.drops = new InstancedMesh(
      new LatheGeometry(
        [
          [0, 1],
          [0.5, 0.87],
          [0.87, 0.5],
          [1, 0],
          [0.8, -0.6],
          [0.42, -1.4],
          [0, -2.4],
        ]
          .reverse()
          .map(([x, y]) => new Vector2(x, y)),
        8,
      ),
      blood,
      MAX_DROPS,
    );
    this.drops.instanceMatrix.setUsage(DynamicDrawUsage);
    this.drops.userData.from = new Int32Array(MAX_DROPS);

    // an octagon around each puff, since many of them overlap and the corners of a square would be empty
    const puff = new CircleGeometry(1 / Math.cos(Math.PI / 8), 8),
      /** The same clouds as `n2` makes, but looked up. Working them out for every puff took 2 ms in the worst fights. */
      clouds = new DataTexture(
        Uint8Array.from({ length: 64 * 64 }, (_, i) => rand(i) * 255),
        64,
        64,
        RedFormat,
      );
    clouds.wrapS = clouds.wrapT = RepeatWrapping;
    clouds.minFilter = clouds.magFilter = LinearFilter;
    clouds.needsUpdate = true;
    this.mist = new InstancedBufferGeometry();
    this.mist.index = puff.index;
    this.mist.setAttribute('position', puff.attributes.position);
    for (const k of ['at', 'look'])
      this.mist.setAttribute(
        k,
        new InstancedBufferAttribute(new Float32Array(4 * 64), 4).setUsage(DynamicDrawUsage),
      );
    const mist = new Mesh(
      this.mist,
      new ShaderMaterial({
        ...see(false),
        uniforms: { time: shared.time, clouds: { value: clouds } },
        vertexShader: /* glsl */ `
          attribute vec4 at, look; varying vec2 q; varying vec4 vLook;
          void main() { q = position.xy; vLook = look; vec4 v = viewMatrix * vec4(at.xyz, 1.); v.xy += q * at.w; gl_Position = projectionMatrix * v; }`,
        fragmentShader: /* glsl */ `
          varying vec2 q; varying vec4 vLook; uniform float time; uniform sampler2D clouds;
          float cloud(vec2 p) { vec2 i = floor(p), f = p - i; return texture2D(clouds, (i + f * f * (3. - 2. * f) + .5) / 64.).r; }
          void main() {
            float r = length(q); if (r > 1.) discard;
            float d = cloud(q * 2.2 + vLook.y) * .6 + cloud(q * 5. - vLook.y + time * .4) * .4;
            float a = smoothstep(1., .1, r) * smoothstep(.22, .75, d) * vLook.x;
            gl_FragColor = vec4(mix(vec3(.12, .0, .004), vec3(.32, .006, .016), d) * a, a);
          }`,
      }),
    );
    mist.renderOrder = 15;
    for (const m of [this.pieces, this.ropes.mesh, this.cords.mesh]) m.castShadow = m.receiveShadow = true;
    this.strands.mesh.castShadow = true;
    for (const m of [
      this.pieces,
      this.ropes.mesh,
      this.cords.mesh,
      this.rags.mesh,
      this.strands.mesh,
      this.drops,
      mist,
    ]) {
      m.frustumCulled = false;
      this.object.add(m);
    }
  }

  /** `density` is screen pixels per world unit on the fight line. */
  update(fx: Fx, density: number) {
    const rough = density < CLOSE;
    this.near = density > (this.near ? NEAR * 0.9 : NEAR);
    this.drawParts(fx.gore.pieces);
    this.detail(true);
    this.drawPieces(fx.gore.pieces, rough, rough !== this.rough);
    this.rough = rough;
    this.drawRopes(fx.gore.ropes);
    this.drawRags(fx.gore.pieces);
    this.drawStrands(fx.strands);
    this.drawDrops(fx);
    this.drawMist(fx);
    this.show();
  }

  /** What the scene of this frame holds up. */
  show({ organs, cords }: Pick<typeof shown, 'organs' | 'cords'> = shown) {
    for (const all of this.held.values()) for (const m of all) m.visible = false;
    for (const { kind, at } of organs) {
      const all = this.held.get(kind) ?? [];
      this.held.set(kind, all);
      let m = all.find((q) => !q.visible);
      if (!m) {
        all.push((m = new Mesh(this.organs[kind], heldFlesh)));
        m.matrixAutoUpdate = m.frustumCulled = false;
        m.castShadow = m.receiveShadow = true;
        m.renderOrder = HELD;
        this.object.add(m);
      }
      m.visible = true;
      m.matrix.copy(at);
    }
    this.cords.mesh.visible = cords.length > 0;
    if (!cords.length) return;
    for (const meat of [false, true]) {
      const some = cords.filter((c) => c.meat === meat);
      for (let i = 0; i < CORDS; i++) {
        const t = i + (meat ? CORDS : 0);
        if (some[i]) this.cords.lay(t, this.thread(some[i], t), RINGS, !meat);
        else this.cords.hide(t);
      }
    }
    this.cords.trim();
  }
  /** A smooth line through the places of a cord. */
  private thread({ p, r, meat }: Cord, seed: number) {
    const { long } = this;
    for (let i = 0; i < RINGS; i++) {
      const u = (i / (RINGS - 1)) * (p.length - 1),
        k = Math.min(p.length - 2, Math.floor(u)),
        t = u - k,
        [a, b, c, d] = [p[Math.max(0, k - 1)], p[k], p[k + 1], p[Math.min(p.length - 1, k + 2)]];
      long[i * 4] = smooth(a.x, b.x, c.x, d.x, t);
      long[i * 4 + 1] = -smooth(a.y, b.y, c.y, d.y, t);
      long[i * 4 + 2] = smooth(a.z, b.z, c.z, d.z, t);
      // muscles are thickest halfway between two joints, and intestines bulge all along
      const thick = meat
        ? 0.78 + 0.34 * Math.sin(t * Math.PI) + 0.04 * Math.sin(i * 0.13 + seed)
        : 1 + 0.1 * Math.sin(i * 0.8 + seed) + 0.07 * Math.sin(i * 0.31);
      // closed and rounded at both ends
      long[i * 4 + 3] = r * thick * Math.min(1, Math.sqrt((Math.min(i, RINGS - 1 - i) + 0.05) / 4));
    }
    return long;
  }

  /** For the reflection, which never needs all of the triangles. */
  detail(near: boolean) {
    for (const r of this.bodies.keys()) r.detail(near && this.near);
  }
  private drawParts(pieces: Piece[]) {
    const now = new Set<Part>();
    for (const { part } of pieces) {
      if (!part) continue;
      now.add(part);
      let all = this.bodies.get(part.remains);
      if (!all) {
        this.bodies.set(part.remains, (all = new Set()));
        this.object.add(part.remains.object);
      }
      all.add(part);
      part.pose();
    }
    for (const [r, all] of this.bodies) {
      r.settle();
      for (const p of all)
        if (!now.has(p)) {
          all.delete(p);
          r.hide(p.index);
        }
      if (all.size) continue;
      this.bodies.delete(r);
      this.object.remove(r.object);
      r.dispose();
    }
  }

  private drawPieces(pieces: Piece[], rough: boolean, changed: boolean) {
    const now = new Set(pieces);
    for (const [p, slot] of this.slots)
      if (!now.has(p)) {
        this.pieces.setVisibleAt(slot, false);
        this.free.push(slot);
        this.slots.delete(p);
      }
    for (const p of pieces) {
      if (p.part) continue;
      let slot = this.slots.get(p),
        fresh = changed;
      if (slot === undefined) {
        slot = this.free.pop()!;
        this.slots.set(p, slot);
        fresh = true;
      }
      if (fresh) this.pieces.setGeometryIdAt(slot, this.ids[p.kind as Organ][+rough]);
      this.pieces.setVisibleAt(slot, !p.wait);
      // squash toward the floor, whichever way up it is
      const wide = 1 + p.sq * 0.45;
      M.makeRotationFromQuaternion(p.turn).scale(V.setScalar(p.s));
      M.premultiply(SQUASH.makeScale(wide, 1 - p.sq, wide));
      M.setPosition(p.x, -p.y - KINDS[p.kind].r * p.s * p.sq, p.z);
      this.pieces.setMatrixAt(slot, M);
    }
  }

  private drawRopes(ropes: Rope[]) {
    const { laid } = this;
    laid.forEach((r, i) => {
      if (!r || (ropes.includes(r) && !r.hidden)) return;
      laid[i] = null;
      this.ropes.hide(i);
    });
    for (const r of ropes) {
      if (r.hidden) continue;
      let i = laid.indexOf(r);
      if (i >= 0 && r.still > SLEEP) continue;
      if (i < 0) laid[(i = laid.indexOf(null))] = r;
      this.ropes.lay(i, this.line, this.coil(r), true);
    }
    this.ropes.trim();
  }
  /** The line of a rope with its loops added: they pull straight as it stretches. */
  private coil(r: Rope): number {
    const { line } = this,
      n = Math.min(LONG - 1, r.p.length),
      at: number[][] = [];
    for (let i = 0; i < n; i++) {
      const q = r.p[i],
        a = r.p[Math.max(0, i - 1)],
        b = r.p[Math.min(n - 1, i + 1)],
        dx = b.x - a.x,
        dy = a.y - b.y,
        dz = b.z - a.z,
        d = Math.hypot(dx, dy, dz) || 1,
        slack = Math.max(0.12, Math.min(1, 2.3 - d / 17)),
        // no loop at the ends, where it is attached
        w = r.r * 1.9 * slack * Math.min(1, i / 2, (n - 1 - i) / 2) * (r.a ? 0.75 : 1),
        // across the line, sideways and upward
        ul = Math.hypot(dx, dy) || 1,
        ux = dy / ul,
        uy = -dx / ul,
        vx = (-uy * dz) / d,
        vy = (ux * dz) / d,
        vz = (uy * dx - ux * dy) / d,
        // two waves that never line up, or it would look like a spring
        c = Math.sin(i * 1.45 + r.seed + Math.sin(i * 0.4 + r.seed)) * w,
        s = Math.sin(i * 1.93 + r.seed * 1.7) * w * 0.75;
      at.push([q.x + ux * c + vx * s, Math.max(r.r * 0.9, -q.y + uy * c + vy * s), q.z + vz * s]);
    }
    let o = 0;
    for (let i = 0; i < n; i++)
      for (let k = 0; k < (i < n - 1 ? FINE : 1); k++, o += 4) {
        const t = k / FINE,
          [a, b, c, d] = [
            at[Math.max(0, i - 1)],
            at[i],
            at[Math.min(n - 1, i + 1)],
            at[Math.min(n - 1, i + 2)],
          ];
        for (let e = 0; e < 3; e++) line[o + e] = smooth(a[e], b[e], c[e], d[e], t);
        // it bulges, and is pinched in between
        const j = i * FINE + k;
        line[o + 3] = r.r * (1 + 0.1 * Math.sin(j * 1.5 + r.seed) + 0.07 * Math.sin(j * 0.53));
      }
    line[3] = line[o - 1] = 0.4;
    line[7] *= 0.75;
    line[o - 5] *= 0.75;
    return o / 4;
  }

  private drawRags(pieces: Piece[]) {
    const { hung, line } = this,
      now = new Map<Shred, Vector3>();
    // scenes may have moved the piece since the last tick
    for (const { part } of pieces)
      if (part) for (const s of part.shreds) now.set(s, part.root(s, new Vector3()).sub(s.p[0]));
    hung.forEach((s, i) => {
      if (!s || now.has(s)) return;
      hung[i] = null;
      this.rags.hide(i);
    });
    for (const [s, off] of now) {
      let i = hung.indexOf(s);
      if (i >= 0 && s.still > SLACK && off.lengthSq() < 0.01) continue;
      if (i < 0) {
        i = hung.findIndex((q, k) => !q && k % SHREDS === s.kind);
        if (i < 0) continue;
        hung[i] = s;
      }
      const { p } = s,
        last = NODES - 1;
      for (let j = 0, o = 0; j < RAG_RINGS; j++, o += 4) {
        const k = Math.min(last - 1, Math.floor(j / 3)),
          t = j / 3 - k,
          [a, b, c, d] = [p[Math.max(0, k - 1)], p[k], p[k + 1], p[Math.min(last, k + 2)]],
          u = j / (RAG_RINGS - 1);
        line[o] = off.x + smooth(a.x, b.x, c.x, d.x, t);
        line[o + 1] = Math.max(s.r * 0.5, off.y + smooth(a.y, b.y, c.y, d.y, t));
        line[o + 2] = off.z + smooth(a.z, b.z, c.z, d.z, t);
        // meat is thick where it starts, and frays. The others end in a stump
        const thick =
          s.kind % 3
            ? 1 - 0.35 * u + 0.12 * Math.sin(j * 2.1 + i)
            : 1.35 - 1.05 * u + 0.28 * Math.sin(j * 1.7 + i);
        line[o + 3] = j === RAG_RINGS - 1 ? 0 : s.r * Math.max(0.15, thick);
      }
      this.rags.lay(i, line, RAG_RINGS);
    }
    this.rags.trim();
  }

  private drawStrands(strands: Strand[]) {
    const { strung, line } = this;
    strung.forEach((s, i) => {
      if (!s || strands.includes(s)) return;
      strung[i] = null;
      this.strands.hide(i);
    });
    for (const s of strands) {
      let i = strung.indexOf(s);
      if (i < 0) strung[(i = strung.indexOf(null))] = s;
      const { p } = s,
        n = p.length;
      let o = 0;
      for (let j = 0; j < n; j++)
        for (let k = 0; k < (j < n - 1 ? 3 : 1); k++, o += 4) {
          const t = k / 3,
            [a, b, c, d] = [
              p[Math.max(0, j - 1)],
              p[j],
              p[Math.min(n - 1, j + 1)],
              p[Math.min(n - 1, j + 2)],
            ],
            far = Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z);
          line[o] = smooth(a.x, b.x, c.x, d.x, t);
          line[o + 1] = -smooth(a.y, b.y, c.y, d.y, t);
          line[o + 2] = smooth(a.z, b.z, c.z, d.z, t);
          // it hangs together in beads, thins out in between, and tears
          const thin = Math.min(1, 15 / (far || 1)),
            neck = Math.sin(t * Math.PI);
          line[o + 3] =
            b.down && c.down
              ? 0
              : s.r *
                (0.45 + j * 0.1) *
                (1 - neck * (1 - thin * 0.8)) *
                Math.sqrt(thin) *
                (far > 62 && k ? 0 : 1);
        }
      line[3] = line[o - 1] = 0;
      this.strands.lay(i, line, o / 4);
    }
    this.strands.trim();
  }

  /** Which place in the list each drop had the last time. They move up as others land. */
  private was = new Map<Fx['drops'][number], number>();
  private drawDrops({ drops }: Fx) {
    const from = this.drops.userData.from as Int32Array;
    drops.forEach((d, i) => (from[i] = this.was.get(d) ?? -1));
    this.was = new Map(drops.map((d, i) => [d, i]));
    drops.forEach((d, i) => {
      const v = Math.hypot(d.vx, d.vy, d.vz) || 1,
        r = d.r * DROP,
        long = r * (1 + Math.min(1.4, v * 0.07)),
        thin = r * (1 - Math.min(0.35, v * 0.014));
      V.set(d.vx / v, -d.vy / v, d.vz / v);
      M.compose(AT.set(d.x, -d.y, d.z), TURN.setFromUnitVectors(UP, V), V.set(thin, long, thin));
      this.drops.setMatrixAt(i, M);
    });
    this.drops.count = drops.length;
    this.drops.instanceMatrix.clearUpdateRanges();
    this.drops.instanceMatrix.addUpdateRange(0, drops.length * 16);
    this.drops.instanceMatrix.needsUpdate = drops.length > 0;
  }

  private drawMist({ bits }: Fx) {
    const { at, look } = this.mist.attributes;
    let n = 0;
    for (const b of bits) {
      if (b.k !== 'mist' || n === 64) continue;
      const k = b.t / b.life;
      at.setXYZW(n, b.x, -b.y, b.z ?? 0, b.r * (0.6 + k));
      look.setXYZW(n++, (1 - k) * 0.3, b.a * 9, 0, 0);
    }
    this.mist.instanceCount = n;
    at.needsUpdate = look.needsUpdate = n > 0;
  }
}

const M = new Matrix4(),
  SQUASH = new Matrix4(),
  V = new Vector3(),
  AT = new Vector3(),
  UP = new Vector3(0, 1, 0),
  TURN = new Quaternion();
/** A curve through b and c, with a and d on either side. */
function smooth(a: number, b: number, c: number, d: number, t: number) {
  return (
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
  );
}
