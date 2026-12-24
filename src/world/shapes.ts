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
  PlaneGeometry,
  Quaternion,
  type Material,
  type Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Wall } from '../arena.ts';
import { painted, rand as r, solid, v3, type Shared } from './materials.ts';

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

/** What the last few fighters to hit a wall left on it, at x = `face`, for walls that face left. Returns a function to
 *  call every frame, which gives how hard the wall is shaking from the latest hit, 0 to 1. */
export function smears(s: Shared, body: Object3D, face: number) {
  const gore = s.once('wallGore', () =>
    solid({
      alphaTest: 0.5,
      roughness: 0.18,
      map: painted(256, 512, (c) => {
        const blob = (x: number, y: number, q: number) => {
          c.beginPath();
          c.arc(x, y, q, 0, 7);
          c.fill();
        };
        for (const [col, k] of [
          ['#5c0012', 1],
          ['#a80020', 0.78],
        ] as const) {
          c.fillStyle = col;
          blob(128, 120, 62 * k);
          for (let i = 0; i < 34; i++) {
            const a = i * 2.4,
              d = 50 + r(i) * 66;
            blob(128 + Math.cos(a) * d, 120 + Math.sin(a) * d, (3 + r(i + 5) * 17) * k);
          }
          for (let i = 0; i < 9; i++) {
            const x = 72 + i * 14,
              l = 120 + r(i + 8) * 250,
              w = (3 + r(i + 1) * 7) * k;
            c.fillRect(x - w, 120, w * 2, l);
            blob(x, 120 + l, w * 1.5);
          }
        }
      }),
    }),
  );
  const marks = [0, 1, 2, 3].map((i) => {
    const q = new Mesh(new PlaneGeometry(230, 460).translate(0, -120, 0).rotateY(-Math.PI / 2), gore);
    q.position.set(face - i * 0.6, 0, 0);
    q.receiveShadow = true;
    q.visible = false;
    body.add(q);
    return q;
  });
  let seen = 0,
    shock = 0;
  return (w: Wall) => {
    if (w.hits > seen) {
      const q = marks[(w.hits - 1) % marks.length];
      q.visible = true;
      q.position.y = 150 - w.y;
      q.position.z = (r(w.hits) - 0.5) * 70 - 10;
      q.scale.setScalar(0.85 + r(w.hits + 4) * 0.4);
      shock = 1;
    } else if (w.hits < seen) for (const q of marks) q.visible = false; // a new match
    seen = w.hits;
    return (shock *= 0.86);
  };
}
