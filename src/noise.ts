// Smooth 3D noise for shaders, looked up in a small texture. Working it out takes eight random numbers each time, and
// skin, fur and torn flesh ask for it several times in every pixel, or for hundreds of scattered points.
import {
  Data3DTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from 'three';

/** Points along each side before it repeats, which is far more than shows on a body at once. */
const SIZE = 64;
let made: Data3DTexture | undefined;

const fract = (v: number) => v - Math.floor(v);
function random(x: number, y: number, z: number) {
  const a = fract(x * 0.1031),
    b = fract(y * 0.103),
    c = fract(z * 0.0973),
    d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33);
  return fract((a + b + 2 * d) * (c + d));
}

function numbers(): Data3DTexture {
  if (made) return made;
  const data = new Uint16Array(SIZE ** 3 * 4);
  let n = 0;
  for (let z = 0; z < SIZE; z++)
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++)
        // four that have nothing to do with each other
        for (const k of [0, 17.3, 41.7, 5.1]) data[n++] = DataUtils.toHalfFloat(random(x + k, y + k, z + k));
  made = new Data3DTexture(data, SIZE, SIZE, SIZE);
  made.format = RGBAFormat;
  made.type = HalfFloatType;
  made.minFilter = made.magFilter = LinearFilter;
  made.wrapS = made.wrapT = made.wrapR = RepeatWrapping;
  made.needsUpdate = true;
  return made;
}

/** Cells along each side of the table of small cells, and points along each cell. */
const CELLS = 12,
  FINE = 8;
let sponge: Data3DTexture | undefined;
/** Scattered cells: how far the nearest wall is, a number for the cell, and how far its middle is. */
function small(): Data3DTexture {
  if (sponge) return sponge;
  const side = CELLS * FINE,
    data = new Uint8Array(side ** 3 * 4),
    wrap = (v: number) => (v + CELLS) % CELLS,
    at = new Float32Array(CELLS ** 3 * 4);
  for (let i = 0; i < at.length; i++) {
    const c = i >> 2,
      k = [0, 17.3, 41.7, 5.1][i & 3];
    at[i] = random((c % CELLS) + k, (((c / CELLS) | 0) % CELLS) + k, ((c / CELLS ** 2) | 0) + k);
  }
  let n = 0;
  const gap = (g: number, f: number) => (g < 0 ? f : g > 0 ? 1 - f : 0);
  for (let z = 0; z < side; z++)
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        const cell = [x, y, z].map((v) => (v / FINE) | 0),
          [fx, fy, fz] = [x, y, z].map((v, i) => (v + 0.5) / FINE - cell[i]);
        let a = 9,
          b = 9,
          id = 0;
        for (const k of [0, -1, 1])
          for (const j of [0, -1, 1])
            for (const i of [0, -1, 1]) {
              if (gap(i, fx) ** 2 + gap(j, fy) ** 2 + gap(k, fz) ** 2 >= b) continue;
              const o = 4 * ((wrap(cell[2] + k) * CELLS + wrap(cell[1] + j)) * CELLS + wrap(cell[0] + i)),
                d = (i + at[o] - fx) ** 2 + (j + at[o + 1] - fy) ** 2 + (k + at[o + 2] - fz) ** 2;
              if (d < a) {
                b = a;
                a = d;
                id = at[o + 3];
              } else if (d < b) b = d;
            }
        data[n++] = Math.min(1, Math.sqrt(b) - Math.sqrt(a)) * 255;
        data[n++] = id * 255;
        data[n++] = Math.min(1, Math.sqrt(a)) * 255;
        n++;
      }
  sponge = new Data3DTexture(data, side, side, side);
  sponge.format = RGBAFormat;
  sponge.type = UnsignedByteType;
  sponge.minFilter = sponge.magFilter = LinearFilter;
  sponge.wrapS = sponge.wrapT = sponge.wrapR = RepeatWrapping;
  sponge.needsUpdate = true;
  return sponge;
}
/** Looked up, which costs next to nothing. The table is coarse, so `smallCells` are best a few pixels wide on the screen,
 *  and `cells` bent out of shape and seen for a moment. */
export const SMALL_CELLS = /* glsl */ `
    uniform highp sampler3D cellMap;
    vec2 smallCells(vec3 p) { return textureLod(cellMap, p / ${CELLS}.0, 0.0).rg; }
    vec3 cells(vec3 p) { return textureLod(cellMap, p / ${CELLS}.0, 0.0).rgb; }`;
export const withSmallCells = (s: { uniforms: Record<string, { value: unknown }> }) =>
  (s.uniforms.cellMap = { value: small() });

/** Every shader with NOISE in it needs this among its uniforms. */
export const withNoise = (s: { uniforms: Record<string, { value: unknown }> }) =>
  (s.uniforms.noiseMap = { value: numbers() });

/** `noise` goes from 0 to 1, with a random value at every whole number and smooth in between. */
export const NOISE = /* glsl */ `
    uniform highp sampler3D noiseMap;
    float noise(vec3 p) {
      vec3 i = floor(p), f = p - i;
      return textureLod(noiseMap, (i + f * f * (3.0 - 2.0 * f) + .5) / ${SIZE}.0, 0.0).r;
    }`;
