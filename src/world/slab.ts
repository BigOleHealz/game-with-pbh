// A severed body part made from a picture of the fighter. The flat picture is puffed up into a solid, thickest in the
// middle of a limb, with a back to it and a wall of raw flesh wherever it was cut.
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three';
import { flesh } from './flesh.ts';
import { rand } from './materials.ts';

/** Pixels between the corners of the mesh, and half the thickness of a whole body in world units. */
const STEP = 9,
  DEEP = 21;

/** How thick the body in a picture is at each place, from the picture's opacity. Half of it, in world units. */
export function thickness({ width, height, data }: ImageData, density: number) {
  const w = Math.ceil(width / STEP) + 1,
    h = Math.ceil(height / STEP) + 1,
    /** How many steps in from the outline each place is. */
    far = new Float32Array(w * h);
  for (let y = 0; y * STEP < height; y++)
    for (let x = 0; x * STEP < width; x++)
      if (data[(y * STEP * width + x * STEP) * 4 + 3] > 128) far[y * w + x] = 1e3;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : far[y * w + x]);
  for (const s of [-1, 1])
    for (let i = 0; i < w * h; i++) {
      const k = s > 0 ? w * h - 1 - i : i,
        x = k % w,
        y = Math.floor(k / w);
      far[k] = Math.min(
        far[k],
        at(x + s, y) + 1,
        at(x, y + s) + 1,
        at(x + s, y + s) + 1.4,
        at(x - s, y + s) + 1.4,
      );
    }
  const full = (DEEP * density) / STEP;
  return (px: number, py: number) => {
    const x = px / STEP,
      y = py / STEP,
      i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j,
      d =
        (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
        (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v,
      t = 1 - Math.min(1, d / full);
    return DEEP * Math.sqrt(1 - t * t);
  };
}

/** A picture that severed parts are cut from. They all wear it, so it only goes to the graphics card once. */
export function hide(img: HTMLCanvasElement) {
  const map = new CanvasTexture(img);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshStandardMaterial({
    map,
    roughness: 0.55,
    // the picture has been lit once already
    emissive: '#ffffff',
    emissiveMap: map,
    emissiveIntensity: 0.22,
  });
}

/** The part of a picture that belongs to one piece. */
export interface Cutout {
  /** Its top left corner in the picture, and its size. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Whether there is any of the piece at a place in the picture. */
  solid(x: number, y: number): boolean;
}

/** `mid` is the middle of the flesh in the picture, and `density` the picture's pixels per world unit. */
export function slab(
  skin: MeshStandardMaterial,
  cut: Cutout,
  mid: { x: number; y: number },
  density: number,
  thick: (x: number, y: number) => number,
) {
  const { width, height } = skin.map!.image as HTMLCanvasElement;
  // one row of corners more on every side, for the outline to be pulled in from
  const w = Math.ceil(cut.w / STEP) + 3,
    h = Math.ceil(cut.h / STEP) + 3,
    solid = (x: number, y: number) =>
      x >= cut.x && y >= cut.y && x < cut.x + cut.w && y < cut.y + cut.h && cut.solid(x, y),
    X = (i: number) => cut.x + ((i % w) - 1) * STEP,
    Y = (i: number) => cut.y + (Math.floor(i / w) - 1) * STEP,
    full = Uint8Array.from({ length: w * h }, (_, i) => +solid(X(i), Y(i))),
    pos: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    corner = new Int32Array(w * h).fill(-1);
  const put = (x: number, y: number, z: number) => {
    pos.push((x - mid.x) / density, (mid.y - y) / density, z);
    uv.push(x / width, 1 - y / height);
    return pos.length / 3 - 1;
  };
  /** The corner's place on the front. The one on the back follows it. Those outside move to the outline. */
  const make = (i: number) => {
    if (corner[i] >= 0) return corner[i];
    let x = X(i),
      y = Y(i);
    if (!full[i]) {
      let n = 0,
        ax = 0,
        ay = 0;
      for (const d of [-w - 1, -w, 1 - w, -1, 1, w - 1, w, w + 1])
        if (full[i + d]) {
          n++;
          ax += X(i + d);
          ay += Y(i + d);
        }
      ax /= n;
      ay /= n;
      for (let k = 0; k < 6; k++) {
        const [mx, my] = [(x + ax) / 2, (y + ay) / 2];
        if (solid(mx, my)) [ax, ay] = [mx, my];
        else [x, y] = [mx, my];
      }
      [x, y] = [ax, ay];
    }
    const z = Math.max(0.4, thick(x, y));
    corner[i] = put(x, y, z);
    put(x, y, -z);
    return corner[i];
  };
  /** Edges that only one triangle has are where the front ends. */
  const rim = new Map<number, [number, number]>(),
    edge = (p: number, q: number) => p * 2 ** 26 + q;
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const o = y * w + x;
      if (!(full[o] || full[o + 1] || full[o + w] || full[o + w + 1])) continue;
      const [a, b, c, d] = [o, o + 1, o + w, o + w + 1].map(make);
      for (const t of [
        [a, c, b],
        [b, c, d],
      ]) {
        index.push(...t, t[0] + 1, t[2] + 1, t[1] + 1);
        t.forEach((p, i) => {
          const q = t[(i + 1) % 3];
          if (!rim.delete(edge(q, p))) rim.set(edge(p, q), [p, q]);
        });
      }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new Mesh(g, skin),
    raw = new Mesh(wall(pos, [...rim.values()]), flesh);
  m.add(raw);
  for (const q of [m, raw]) q.castShadow = q.receiveShadow = true;
  return m;
}

/** From the front to the back of a cut: how far through, how far it bulges, and what is there. */
const LAYERS: [z: number, out: number, color: string][] = [
  [1, 0, '#d9a878'],
  [0.86, 0.5, '#d8a24f'],
  [0.72, 1.6, '#a3142a'],
  [0.3, 2.6, '#c4263a'],
  [-0.3, 2.6, '#8f1022'],
  [-0.72, 1.6, '#b3122a'],
  [-0.86, 0.5, '#d8a24f'],
  [-1, 0, '#d9a878'],
];
/** Raw flesh along the edge of the front, wherever the body is thick there, through to the back. */
function wall(pos: number[], rim: [number, number][]) {
  const at: number[] = [],
    color: number[] = [],
    index: number[] = [],
    row = LAYERS.length,
    dyes = LAYERS.map((l) => new Color(l[2])),
    first = new Map<number, number>(),
    /** The way out at each corner, from the edges on either side of it. */
    out = new Map<number, [number, number]>();
  for (const [p, q] of rim) {
    const dx = pos[q * 3] - pos[p * 3],
      dy = pos[q * 3 + 1] - pos[p * 3 + 1],
      l = Math.hypot(dx, dy) || 1;
    for (const k of [p, q]) {
      const o = out.get(k) ?? [0, 0];
      out.set(k, [o[0] + dy / l, o[1] - dx / l]);
    }
  }
  const column = (p: number) => {
    let v = first.get(p);
    if (v !== undefined) return v;
    first.set(p, (v = at.length / 3));
    const [ox, oy] = out.get(p)!,
      l = Math.hypot(ox, oy) || 1,
      x = pos[p * 3],
      y = pos[p * 3 + 1],
      z = pos[p * 3 + 2],
      // nothing bulges where the body simply ends
      much = Math.min(1, z / 8);
    LAYERS.forEach(([k, by], i) => {
      const lump = by * much * (0.5 + rand(p * 7 + i * 3) * 0.9);
      at.push(x + (ox / l) * lump, y + (oy / l) * lump, z * k);
      color.push(dyes[i].r, dyes[i].g, dyes[i].b);
    });
    return v;
  };
  for (const [p, q] of rim) {
    if (Math.max(pos[p * 3 + 2], pos[q * 3 + 2]) < 1) continue;
    const a = column(p),
      b = column(q);
    for (let i = 0; i < row - 1; i++) index.push(a + i, a + i + 1, b + i, b + i, a + i + 1, b + i + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('color', new Float32BufferAttribute(color, 3));
  g.setAttribute('rest', new Float32BufferAttribute(at, 3));
  g.setAttribute('soft', new Float32BufferAttribute(new Float32Array(at.length / 3).fill(1), 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
