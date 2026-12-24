import { CHARS } from './moves.ts';
import type { Sim } from './sim.ts';

/** The game's logical screen size, and where the floor sits on it. */
export const W = 1280,
  H = 720,
  GROUND = 596;

export class Camera {
  x = 0;
  z = 1;
  shake = 0;
  roll = 0;
  y = 0;

  /** World position to 0..1 screen position, with y up as the shaders want it. */
  toScreen(x: number, y: number): [number, number] {
    return [(W / 2 + (x - this.x) * this.z) / W, 1 - (GROUND + this.y + y * this.z) / H];
  }

  /** Ease towards the action, once per tick. Returns the x it is aiming for. */
  follow(s: Sim, t: number): number {
    const [a, b] = s.f,
      fin = s.phase === 'finisher' || s.phase === 'dizzy',
      d = Math.abs(a.x - b.x),
      sup = a.lock > 0 || b.lock > 0;
    const vh = s.f.find((f) => f.hidden),
      wf = s.f[s.winner],
      cx = s.phase === 'end' || vh ? wf.x * 0.7 + (vh?.x ?? wf.x) * 0.3 : (a.x + b.x) / 2;
    const tz =
      s.phase === 'finisher'
        ? s.pt < 1000
          ? CHARS[wf.ch].finisher.zoom
          : 1.24
        : sup || fin
          ? 1.3
          : Math.max(0.82, Math.min(1.24, 760 / (d + 330)));
    const lim = s.arena.def.half - W / 2 / this.z + 90;
    this.x += (Math.max(-lim, Math.min(lim, cx)) - this.x) * 0.1;
    this.z += (tz - this.z) * 0.07;
    this.shake *= 0.87;
    const topY = Math.min(a.y, b.y);
    this.y += ((topY < -160 ? (-topY - 160) * 0.35 : 0) - this.y) * 0.1;
    this.roll += ((sup ? Math.sin(t * 0.07) * 0.045 : fin ? Math.sin(t * 0.02) * 0.02 : 0) - this.roll) * 0.1;
    return cx;
  }
}
