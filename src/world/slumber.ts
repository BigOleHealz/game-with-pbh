// A yawn that has left whoever yawned it: a slow cloud of sleep, thick enough to have a near and a far side.
import { Color } from 'three';
import type { Proj } from '../sim.ts';
import { rand as r } from './materials.ts';
import type { Puff } from './soft.ts';

const FADES = 22,
  LUMPS = 26;
interface Cloud {
  q: Proj;
  tint: Color;
  big: number;
  over: number;
}
export class Slumber {
  private all: Cloud[] = [];
  update(there: { q: Proj; tint: Color; big: number }[], t: number, out: Puff[]) {
    for (const v of there) if (!this.all.some((w) => w.q === v.q)) this.all.push({ ...v, over: -1 });
    for (const a of this.all) if (a.over < 0 && !there.some((v) => v.q === a.q)) a.over = t;
    this.all = this.all.filter((a) => a.over < 0 || (t >= a.over && t - a.over < FADES));
    for (const { q, tint, big, over } of this.all) {
      const gone = over < 0 ? 0 : (t - over + 1) / FADES,
        grow = Math.min(1, 0.35 + q.t / 24) * big * (1 + gone * 0.7),
        age = q.t + (over < 0 ? 0 : t - over);
      for (let i = 0; i < LUMPS; i++) {
        // lumps that roll round each other, small ones on the outside
        const k = Math.sqrt((i + 0.5) / LUMPS),
          a = i * 2.4 + age * 0.03 * (1.3 - k),
          up = Math.sin(i * 1.7 + age * 0.022),
          far = Math.cos(a),
          size = (74 - k * 34 + r(i) * 16) * grow;
        out.push({
          kind: 'cloud',
          x: q.x + Math.sin(a) * 50 * k * grow - q.dir * k * k * 14,
          y: -q.y + up * 42 * k * grow + Math.sin(age * 0.07) * 5,
          z: far * 44 * k * grow,
          w: size,
          h: size,
          there: (1 - gone) * 0.8,
          seed: r(i + 3),
          // deep inside it is darker
          tint: SHADES.get(tint)?.[far > 0.2 ? 0 : 1] ?? shades(tint)[0],
        });
      }
      for (let i = 0; i < 12; i++) {
        const k = (age * 0.02 + r(i)) % 1;
        out.push({
          kind: 'ember',
          x: q.x + Math.sin(i * 2.4 + age * 0.05) * 66 * grow,
          y: -q.y + (k * 130 - 60) * grow,
          z: Math.cos(i * 2.4 + age * 0.05) * 60 * grow,
          w: 8,
          h: 8,
          there: Math.sin(k * Math.PI) * (1 - gone),
          seed: 0,
          tint,
        });
      }
    }
  }
  clear() {
    this.all = [];
  }
}
const SHADES = new WeakMap<Color, [Color, Color]>();
function shades(tint: Color) {
  const pair: [Color, Color] = [
    tint.clone().lerp(new Color('#efe6ff'), 0.35),
    tint.clone().multiplyScalar(0.55),
  ];
  SHADES.set(tint, pair);
  return pair;
}
