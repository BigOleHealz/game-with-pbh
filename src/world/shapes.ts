// Building blocks shared by the arenas: ways to put geometry together, and the blood left on the walls.
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Quaternion,
  type Material,
  type Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Wall } from '../arena.ts';
import { v3 } from './materials.ts';

export const at = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
export const merge = (g: BufferGeometry[]) =>
  mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))!;
/** Give a shape one colour, so that shapes of several colours can be merged and share a material. */
export function dye(g: BufferGeometry, color: string) {
  const q = g.index ? g.toNonIndexed() : g,
    c = new Color(color).toArray(),
    n = q.attributes.position.count;
  q.setAttribute('color', new Float32BufferAttribute(Array.from({ length: n }, () => c).flat(), 3));
  return q;
}
export const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);

/** A curved spike, thick at its root. */
export function horn(points: Vector3[], thick: number, seg = 22) {
  const c = new CatmullRomCurve3(points),
    f = c.computeFrenetFrames(seg),
    pos: number[] = [],
    uv: number[] = [],
    ix: number[] = [],
    N = 9;
  for (let i = 0; i <= seg; i++) {
    const p = c.getPoint(i / seg),
      k = thick * (1 - (i / seg) ** 2 * 0.93) * (1 + 0.1 * Math.sin(i * 2.1));
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * Math.PI * 2,
        q = f.normals[i]
          .clone()
          .multiplyScalar(Math.cos(a) * k)
          .addScaledVector(f.binormals[i], Math.sin(a) * k * 0.7);
      pos.push(p.x + q.x, p.y + q.y, p.z + q.z);
      uv.push(j / N, (i / seg) * 4);
      if (i < seg && j < N) {
        const o = i * (N + 1) + j;
        ix.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** Casts the shadow of something with many more triangles, and is never seen itself. */
export function shade(g: BufferGeometry) {
  const m = new Mesh(g, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  m.castShadow = true;
  return m;
}

/** Many copies of one shape, one at each of `where`. */
export function spread(g: BufferGeometry, m: Material, where: Matrix4[], cast = false) {
  const q = new InstancedMesh(g, m, where.length);
  where.forEach((w, i) => q.setMatrixAt(i, w));
  q.castShadow = cast;
  q.receiveShadow = cast;
  q.frustumCulled = false;
  return q;
}
export const put = (x: number, y: number, z: number, s = 1, ry = 0, rz = 0, rx = 0) =>
  new Matrix4().compose(
    v3(x, y, z),
    new Quaternion().setFromEuler(Object.assign(new Object3D().rotation, {}).set(rx, ry, rz)),
    v3(s, s, s),
  );

/** How hard a wall shakes right now, from 1 as somebody hits it down to 0. */
export function shaken() {
  let seen = 0,
    shock = 0;
  return (w: Wall) => {
    if (w.hits > seen) shock = 1;
    seen = w.hits;
    return (shock *= 0.86);
  };
}
