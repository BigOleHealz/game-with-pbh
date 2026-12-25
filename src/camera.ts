import { PerspectiveCamera, Vector3 } from 'three';
import type { Sim } from './sim.ts';

/** Where an ultimate wants the camera. Orbit and roll are as the camera has them, whichever way anyone faces. */
export interface Aim {
  x: number;
  zoom: number;
  orbit: number;
  /** Height to look at. Without one, the floor stays where it is. */
  h?: number;
  rise: number;
  roll: number;
  /** Jump there instead of gliding. */
  cut: boolean;
  ease: number;
}

/** The game's logical screen size, and where the floor sits on it. */
export const W = 1280,
  H = 720,
  GROUND = 596;

/** Field of view, and how far back the eye stands at zoom 1. World units are pixels at the fight line then. */
export const FOV = 36,
  /** Also how far the eye is from the fight line. */
  DIST = H / 2 / Math.tan((FOV * Math.PI) / 360);
/** How far the eye is above what it looks at, so that the floor reads as a floor. */
const RISE = 62;
/** How far to the right of the middle the winner of a match stands, in pixels. */
const ASIDE = 300;

export class Camera {
  x = 0;
  z = 1;
  shake = 0;
  /** Where a blow has thrown it, and how much closer. */
  thrown = { x: 0, y: 0, z: 0 };
  roll = 0;
  y = 0;
  /** Swing around the fighters, in radians. Positive looks from the right. */
  orbit = 0;
  /** How much higher or lower than usual the eye is. */
  rise = 0;
  eye = new PerspectiveCamera(FOV, W / H, 60, 16000);
  /** Leave out scenery that would be right in front of the lens. */
  clear = false;
  /** How far the picture has moved to the right to leave room for text, from 0 to 1. */
  aside = 0;
  private p = new Vector3();
  private drift = 0;

  constructor() {
    this.place();
  }

  /** World position (y down, as in the fight rules) to 0..1 screen position, with y up as the shaders want it. */
  toScreen(x: number, y: number): [number, number] {
    this.p.set(x, -y, 0).project(this.eye);
    return [this.p.x / 2 + 0.5, this.p.y / 2 + 0.5];
  }

  /** Throw it the way a blow goes, `by` pixels. `rise` is how much of that is upwards. A weaker blow doesn't stop a
   *  stronger one. */
  kick(dir: number, by: number, rise = 0) {
    const t = this.thrown;
    if (by < Math.hypot(t.x, t.y)) return;
    t.x = dir * by * (1 - Math.abs(rise) * 0.6);
    t.y = by * rise;
    t.z = by / 1000;
  }
  /** Put the 3D camera where the numbers above say. sx and sy shake it, and `felt` is how much of a throw to show. */
  place(sx = 0, sy = 0, felt = 1) {
    const { eye, orbit, thrown: t } = this,
      z = this.z * (1 + t.z * felt),
      d = DIST / z,
      x = this.x + (t.x * felt - sx) / z,
      y = (GROUND - H / 2 + this.y + t.y * felt + sy) / z;
    eye.position.set(x + Math.sin(orbit) * d, Math.max(24, y + RISE + this.rise), Math.cos(orbit) * d);
    eye.up.set(Math.sin(this.roll), Math.cos(this.roll), 0);
    eye.lookAt(x, y, 0);
    if (this.aside) eye.setViewOffset(W, H, -this.aside * ASIDE, 0, W, H);
    else if (eye.view?.enabled) eye.clearViewOffset();
    const near = this.clear ? Math.max(60, d * 0.55) : 60;
    if (eye.near !== near) {
      eye.near = near;
      eye.updateProjectionMatrix();
    }
    eye.updateMatrixWorld();
  }

  /** The part of the fight line that is on screen: left, top, right, bottom, with y down. */
  view(): [number, number, number, number] {
    const { eye, p } = this,
      o = eye.position;
    let l = 1e9,
      t = 1e9,
      r = -1e9,
      b = -1e9;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      p.set(u, v, 0.5).unproject(eye).sub(o);
      const k = -o.z / p.z,
        x = o.x + p.x * k,
        y = -(o.y + p.y * k);
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
    }
    return [l, t, r, b];
  }

  /** Ease towards the action, once per tick. Returns the x it is aiming for. */
  follow(s: Sim, t: number, calm = false, aim: Aim | null = null): number {
    this.shake *= 0.87;
    for (const k of ['x', 'y', 'z'] as const) this.thrown[k] *= k === 'z' ? 0.92 : 0.84;
    // a scene has its own idea of where to look
    if (aim) this.thrown = { x: 0, y: 0, z: 0 };
    if (aim) {
      const k = aim.cut && !calm ? 1 : aim.ease,
        to = (was: number, at: number) => was + (at - was) * k;
      this.x = to(this.x, aim.x);
      this.z = to(this.z, aim.zoom);
      this.y = to(this.y, aim.h === undefined ? 0 : aim.h * this.z - (GROUND - H / 2));
      this.orbit = to(this.orbit, calm ? aim.orbit * 0.3 : aim.orbit);
      this.rise = to(this.rise, aim.rise);
      this.roll = to(this.roll, calm ? 0 : aim.roll);
      this.drift = 0;
      return aim.x;
    }
    this.rise *= 0.85;
    const [a, b] = s.f,
      fin = s.phase === 'finisher' || s.phase === 'dizzy',
      d = Math.abs(a.x - b.x);
    const vh = s.f.find((f) => f.hidden),
      wf = s.f[s.winner],
      cx = s.phase === 'end' || vh ? wf.x * 0.7 + (vh?.x ?? wf.x) * 0.3 : (a.x + b.x) / 2;
    const tz = fin ? 1.3 : Math.max(0.82, Math.min(1.24, 760 / (d + 330)));
    // the scenery goes on past the ends of the arena, so the big moments can always be centred
    const lim = s.arena.def.half - W / 2 / this.z + (fin || s.phase === 'end' ? 420 : 160),
      was = this.x;
    this.x += (Math.max(-lim, Math.min(lim, cx)) - this.x) * 0.1;
    // step back to fit someone held overhead
    const hoisted = s.f.some((f) => f.st === 'held' && f.y < -200) && s.f.some((f) => f.st === 'throw');
    this.z += ((hoisted ? 0.86 : tz) - this.z) * (hoisted ? 0.12 : 0.07);
    const topY = Math.min(a.y, b.y);
    this.y += ((topY < -160 ? (-topY - 160) * 0.35 : 0) - this.y) * 0.1;
    this.roll += ((fin ? Math.sin(t * 0.02) * 0.02 : 0) - this.roll) * 0.1;
    // Lean into sideways movement, and swing round the fighters for the big moments
    this.drift += (this.x - was - this.drift) * 0.12;
    const thrower = s.f.find((f) => f.st === 'throw'),
      big =
        s.phase === 'finisher'
          ? -wf.face * 0.3
          : thrower
            ? -thrower.face * 0.16
            : s.phase === 'end'
              ? Math.sin(t * 0.006) * 0.3
              : s.phase === 'dizzy'
                ? Math.sin(t * 0.012) * 0.2
                : s.phase === 'intro'
                  ? 0.26 * Math.max(0, 1 - s.pt / 110)
                  : Math.sin(t * 0.004) * 0.03 - this.drift * 0.012;
    this.orbit += ((calm ? big * 0.3 : big) - this.orbit) * (fin ? 0.045 : 0.06);
    return cx;
  }
}
