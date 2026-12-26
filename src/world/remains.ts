// A 3D fighter in pieces. Butcher cuts the body ahead of time, and Remains is one that has been cut: every piece keeps
// its skin, clothes, wounds and blood, bends at its own joints, and moves by itself.
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
  type Material,
  type TypedArray,
} from 'three';
import { joints as hinges } from './between.ts';
import { backOf, bonesOf, type BodyBone, type Rest } from './anatomy.ts';
import type { PartId, Plain } from './ahead.ts';
import type { BonesOrder, Done, Order, PartOrder } from './carver.ts';
import { carve, weld, type Carved, type Chunk, type Flesh } from './cutting.ts';
import { bonesGeometry } from './inside.ts';
import { planOf, type PlanId } from './plans.ts';
import { rawMaterial } from './raw.ts';
import { splinters, type Frame } from './skeleton.ts';
import { parted } from './strands.ts';

/** The limbs that a loose part can bend between. */
export const LIMBS = [
  'pelvis',
  'chest',
  'head',
  'uarmL',
  'farmL',
  'thighL',
  'shinL',
  'uarmR',
  'farmR',
  'thighR',
  'shinR',
] as const;
export type Limb = (typeof LIMBS)[number];
/** Which limb a bone of the rig goes along with. */
export function limbOf(bone: string): Limb {
  const n = bone.slice(-1);
  if (/^(uarm|elbow)/.test(bone)) return `uarm${n}` as Limb;
  if (/^(farm|hand|thumb|index|middle|ring|little)/.test(bone)) return `farm${n}` as Limb;
  if (/^(thigh|knee)/.test(bone)) return `thigh${n}` as Limb;
  if (/^(shin|foot)/.test(bone)) return `shin${n}` as Limb;
  if (/^(head|jaw|eye|lid)/.test(bone)) return 'head';
  return bone === 'pelvis' ? 'pelvis' : 'chest';
}

/** What Butcher needs to know about a fighter. */
export interface Carcass {
  /** Different for each fighter. */
  name: string;
  near: BufferGeometry;
  far: BufferGeometry;
  /** How many numbers at the start of their triangles close up the body, if there is more to it than that. */
  solid?: [near: number, far: number];
  rest: Rest;
  /** Joints of the rig, in order. */
  joints: string[];
  brow: number;
  chin: number;
  /** Single hairs. See strands.ts. */
  hairs?: BufferGeometry | null;
  /** See ModelLook. */
  scarf?: number;
}
interface Cutup {
  carved: Carved;
  body: BufferGeometry;
  edge: BufferGeometry;
  raw: BufferGeometry;
  hairs?: BufferGeometry;
  near: { body: BufferAttribute; edge: BufferAttribute };
  far: { body: BufferAttribute; edge: BufferAttribute };
}

let thread: Worker | null | undefined;
const waiting = new Map<number, (d: Done) => void>();
/** The other thread. Null where there is none. */
function helper() {
  if (thread !== undefined) return thread;
  try {
    thread = new Worker(new URL('./carver.ts', import.meta.url), { type: 'module' });
    thread.onmessage = ({ data }: MessageEvent<Done>) => {
      waiting.get(data.id)?.(data);
      waiting.delete(data.id);
    };
    thread.onerror = () => {
      thread = null;
      waiting.clear();
    };
  } catch {
    thread = null;
  }
  return thread;
}
let orders = 0;
/** Have the other thread sculpt a prop. */
export function sculptPart(part: PartId, take: (made: Plain) => void) {
  const worker = helper();
  if (!worker) return;
  const order: PartOrder = { id: ++orders, part };
  waiting.set(order.id, (d) => take(d.part!));
  worker.postMessage(order);
}

const SHARED = ['position', 'normal', 'uv', '_part', '_shade', 'skinWeight', '_looseat', '_looseby'] as const;

export class Butcher {
  readonly it: Carcass;
  readonly bones: BodyBone[];
  /** What the flesh is made of, the same for every cut through this body. */
  readonly raw: Material;
  private body: Flesh;
  private same?: Uint32Array;
  private sent = false;
  private frameSent = false;
  private inner?: BufferGeometry;
  private done = new Map<PlanId, Cutup>();
  private asked = new Set<PlanId>();

  constructor(it: Carcass) {
    this.it = it;
    const a = it.near.attributes,
      list = (n: string) => a[n].array as Float32Array,
      { rest } = it,
      position = list('position'),
      back = backOf(position);
    this.body = {
      position,
      normal: list('normal'),
      uv: list('uv'),
      skinIndex: a.skinIndex.array,
      skinWeight: list('skinWeight'),
      part: list('_part'),
      shade: list('_shade'),
      near: it.near.index!.array,
      far: it.far.index!.array,
      solid: it.solid,
      looseAt: a._looseat?.array,
      // the file has these as whole numbers up to 255
      looseBy:
        a._looseby &&
        Float32Array.from({ length: a._looseby.count * 4 }, (_, i) => a._looseby.getComponent(i >> 2, i & 3)),
      rig: it.joints.length,
      limbs: Uint8Array.from(it.joints, (j) => LIMBS.indexOf(limbOf(j))),
    };
    this.bones = bonesOf(rest, back);
    this.raw = rawMaterial({
      bones: this.bones,
      crotch: rest.pelvis.y - 0.1,
      waist: rest.spine.y + 0.075,
      collar: rest.neck.y - 0.045,
      jaw: it.chin,
      brow: it.brow,
      headZ: rest.head.z + 0.03,
      chestZ: back(rest.chest.y) + 0.12,
      scarf: it.scarf,
    });
  }

  private frame(): Frame {
    const { rest, joints, brow, chin } = this.it,
      { position, near, solid } = this.body,
      own: number[] = [];
    // bones have to fit into the body, without what clothes hide
    for (const v of new Set(Array.from(near).slice(0, solid?.[0])))
      own.push(position[v * 3], position[v * 3 + 1], position[v * 3 + 2]);
    return { rest, joints, position: Float32Array.from(own), brow, chin };
  }
  /** Whether the skeleton can be shown without having to wait for it. */
  get boned() {
    return !!this.inner || !helper();
  }
  /** Have the skeleton ready for later. */
  bone() {
    const worker = helper();
    if (!worker || this.frameSent) return;
    this.frameSent = true;
    const order: BonesOrder = { id: ++orders, frame: this.frame() };
    waiting.set(order.id, ({ bones }) => (this.inner ??= bonesGeometry(bones!)));
    worker.postMessage(order);
  }
  /** The skeleton, broken into splinters that are all still in place. */
  skeleton() {
    return (this.inner ??= bonesGeometry(splinters(this.frame())));
  }

  private cuts(id: PlanId) {
    return planOf(id, this.it.rest, this.it.joints, (n) => this.it.joints.indexOf(n));
  }
  /** Have a body ready in pieces for later. */
  prepare(ids: readonly PlanId[]) {
    const { joints, name } = this.it,
      worker = helper();
    if (!worker) return;
    for (const id of ids) {
      if (this.done.has(id) || this.asked.has(id)) continue;
      this.asked.add(id);
      const n = ++orders,
        order: Order = { id: n, who: name, bones: this.bones, joints, cuts: this.cuts(id) };
      if (!this.sent) order.body = this.body;
      this.sent = true;
      waiting.set(n, ({ carved }) => {
        // it may have been needed so soon that the game did it itself
        if (this.asked.delete(id) && !this.done.has(id)) this.done.set(id, this.pack(carved!));
      });
      worker.postMessage(order);
    }
  }
  /** Throw away whatever isn't in the list. */
  keep(ids: readonly PlanId[]) {
    for (const [id, c] of this.done)
      if (!ids.includes(id)) {
        this.done.delete(id);
        // the skin itself belongs to the fighter
        for (const n of SHARED) c.body.deleteAttribute(n);
        for (const g of [c.body, c.edge, c.raw]) g.dispose();
        if (c.hairs) {
          for (const n in c.hairs.attributes) if (n !== 'skinIndex') c.hairs.deleteAttribute(n);
          c.hairs.index = null;
          c.hairs.dispose();
        }
      }
  }
  cut(id: PlanId): Cutup {
    let c = this.done.get(id);
    if (!c) {
      const { joints } = this.it;
      this.same ??= weld(this.body.position);
      const inside = { bones: this.bones, joint: (n: string) => joints.indexOf(n) };
      this.asked.delete(id);
      this.done.set(id, (c = this.pack(carve(this.body, this.cuts(id), inside, this.same))));
    }
    return c;
  }
  /** A scrap of flesh, to get the graphics card ready for the real thing. */
  sample() {
    const g = new BufferGeometry();
    for (const [n, size] of [
      ['position', 3],
      ['normal', 3],
      ['tissue', 3],
      ['uv', 2],
      ['skinIndex', 4],
      ['skinWeight', 4],
    ] as const)
      g.setAttribute(n, new BufferAttribute(new Float32Array(size * 3), size));
    const all = new Group(),
      dot = new DataTexture(new Uint8Array(4), 1, 1);
    dot.needsUpdate = true;
    const skin = new MeshBasicMaterial({ map: dot }),
      still = new Mesh(g, skin);
    still.castShadow = true;
    // Anything with a picture on it, like skin, casts its shadow with a shader of its own. three.js only looks for
    // another one when something with a skeleton follows something without, so each needs its turn.
    all.add(still, skinned(g, skin, new Joints(1)), still.clone(), skinned(g, this.raw, new Joints(1)));
    return all;
  }
  private pack(carved: Carved): Cutup {
    const { edge, raw } = carved,
      list = (a: TypedArray, size = 1) => new BufferAttribute(a, size),
      make = (all: Record<string, BufferAttribute>) => {
        const g = new BufferGeometry();
        for (const k in all) g.setAttribute(k, all[k]);
        return g;
      },
      mesh = (m: Pick<typeof raw, 'position' | 'normal' | 'skinIndex' | 'skinWeight'>) => ({
        position: list(m.position, 3),
        normal: list(m.normal, 3),
        skinIndex: list(m.skinIndex, 4),
        skinWeight: list(m.skinWeight, 4),
      }),
      own = this.it.near.attributes as Record<string, BufferAttribute>,
      body = make({
        ...Object.fromEntries(SHARED.filter((n) => own[n]).map((n) => [n, own[n]])),
        skinIndex: list(carved.skinIndex, 4),
      }),
      near = { body: list(carved.near), edge: list(edge.near) },
      flesh = make({ ...mesh(raw), tissue: list(raw.tissue, 3) });
    flesh.setIndex(list(raw.index));
    const strip = make({
      ...mesh(edge),
      uv: list(edge.uv, 2),
      _part: list(edge.part, 3),
      _shade: list(edge.shade),
      _looseat: list(edge.looseAt, 4),
      _looseby: list(edge.looseBy, 4),
    });
    body.setIndex(near.body);
    strip.setIndex(near.edge);
    return {
      carved,
      body,
      edge: strip,
      raw: flesh,
      hairs: this.it.hairs ? parted(this.it.hairs, carved.label, this.it.joints.length) : undefined,
      near,
      far: { body: list(carved.far), edge: list(edge.far) },
    };
  }
}

/** Bones that are only numbers: a set of matrices for each piece, written straight into what the graphics card reads. */
class Joints extends Skeleton {
  constructor(count: number) {
    super([]);
    const size = Math.max(4, Math.ceil(Math.sqrt(count * 4) / 4) * 4);
    this.boneMatrices = new Float32Array(size * size * 4);
    // three.js counts these to find out how big the texture has to be
    this.bones = { length: count } as never;
  }
  override init() {}
  override calculateInverses() {}
  override pose() {}
  override update() {}
}

function skinned(g: BufferGeometry, m: Material, joints: Joints) {
  const o = new SkinnedMesh(g, m);
  o.bind(joints, new Matrix4());
  o.frustumCulled = false;
  o.castShadow = o.receiveShadow = true;
  // three.js would look at every vertex to find out, and a loose part can be anywhere
  o.boundingSphere = new Sphere(new Vector3(), 1e6);
  return o;
}
const ZERO = new Float32Array(16),
  M = new Matrix4();

export class Remains {
  readonly object = new Group();
  /** The pieces, and what each has of every limb. */
  readonly names: string[];
  readonly chunks: Chunk[];
  readonly mouths: Carved['mouths'];
  readonly it: Carcass;
  /** Where every joint was at the moment of the cut. */
  readonly was: Matrix4[];
  private made: Cutup;
  private joints: Joints;
  private rig: number;
  private close = true;
  private hairs?: SkinnedMesh;

  /** Let loose hair and clothes come to rest, a bit further each time. */
  readonly settle: () => void;

  /** `skin` is what the fighter wears, and `bones` where their joints are now. */
  constructor(
    butcher: Butcher,
    plan: PlanId,
    skin: Material,
    bones: readonly { matrixWorld: Matrix4 }[],
    settle = () => {},
  ) {
    this.settle = settle;
    this.it = butcher.it;
    this.made = butcher.cut(plan);
    const { carved, body, edge, raw } = this.made;
    this.names = carved.parts;
    this.chunks = carved.chunks;
    this.mouths = carved.mouths;
    this.rig = bones.length;
    this.was = bones.map((b) => b.matrixWorld.clone());
    this.joints = new Joints(this.names.length * this.rig);
    for (const [g, m] of [
      [body, skin],
      [edge, skin],
      [raw, butcher.raw],
    ] as const) {
      this.object.add(skinned(g, m, this.joints));
    }
    hinges.set(this.joints, {
      rest: Float32Array.from(this.it.joints.flatMap((j) => this.it.rest[j].toArray())),
    });
    if (this.made.hairs) {
      this.hairs = skinned(this.made.hairs, skin, this.joints);
      this.hairs.castShadow = false;
      this.object.add(this.hairs);
    }
    this.names.forEach((_, i) => this.was.forEach((m, b) => this.put(i, b, m)));
  }

  /** Move one joint of one piece. */
  put(part: number, bone: number, m: Matrix4) {
    m.toArray(this.joints.boneMatrices!, (part * this.rig + bone) * 16);
    if (this.joints.boneTexture) this.joints.boneTexture.needsUpdate = true;
  }
  /** Move a whole piece from where it was cut. */
  carry(part: number, by: Matrix4) {
    this.was.forEach((m, b) => this.put(part, b, M.multiplyMatrices(by, m)));
  }
  hide(part: number) {
    const to = this.joints.boneMatrices!;
    for (let b = 0; b < this.rig; b++) to.set(ZERO, (part * this.rig + b) * 16);
    if (this.joints.boneTexture) this.joints.boneTexture.needsUpdate = true;
  }

  /** The full model, or the lighter one. */
  detail(near: boolean) {
    if (near === this.close) return;
    this.close = near;
    const { body, edge, near: full, far } = this.made,
      list = near ? full : far;
    body.setIndex(list.body);
    edge.setIndex(list.edge);
    if (this.hairs) this.hairs.visible = near;
  }
  /** The mesh stays, for the next time. */
  dispose() {
    this.joints.dispose();
    this.detail(true);
  }
}
