// Simple shapes in one colour each, which props and small creatures are put together from.
import {
  CapsuleGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { dye } from './shapes.ts';

export const BONE = '#f3e2c4';

export const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const slab = (w: number, h: number, d: number, r = 6) => new RoundedBoxGeometry(w, h, d, 3, r);
export const ball = (r: number, col: string, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) =>
  dye(new SphereGeometry(r, 18, 12).scale(sx, sy, sz).translate(x, y, z), col);
export const pill = (r: number, l: number, col: string) => dye(new CapsuleGeometry(r, l, 6, 14), col);
export const tube = (pts: Vector3[], r: number, col: string, n = 40) =>
  dye(new TubeGeometry(new CatmullRomCurve3(pts), n, r, 8), col);
export const disc = (r: number, h: number, col: string, r2 = r) =>
  dye(new CylinderGeometry(r2, r, h, 26), col);
