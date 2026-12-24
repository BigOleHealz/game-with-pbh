// Turns sim state into a posed, inked, cel-shaded character with cloth and hair physics.
import { CHARS, type CharId } from './moves.ts';
import { ATK, FIN, mix, POSES, type Pose } from './poses.ts';
import type { Fighter, Sim } from './sim.ts';

export interface Pt {
  x: number;
  y: number;
}
type C2 = CanvasRenderingContext2D;
const INK = '#07020f';
const rad = Math.PI / 180;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

interface Dim {
  thigh: number;
  shin: number;
  torso: number;
  ua: number;
  fa: number;
  head: number;
  neck: number;
}
const DIM: Record<CharId, Dim> = {
  vesna: { thigh: 80, shin: 80, torso: 84, ua: 52, fa: 50, head: 30, neck: 30 },
  gozan: { thigh: 74, shin: 76, torso: 108, ua: 74, fa: 76, head: 31, neck: 34 },
};
export interface Palette {
  skin: string;
  skinS: string;
  a: string;
  aS: string;
  b: string;
  bS: string;
  hair: string;
  hairS: string;
  rim: string;
  glow: string;
  glow2: string;
}
export const PAL: Record<CharId, [Palette, Palette]> = {
  vesna: [
    {
      skin: '#ffe9e2',
      skinS: '#c98fb0',
      a: '#352b66',
      aS: '#140d33',
      b: '#ff1f4b',
      bS: '#86042f',
      hair: '#f7f3ff',
      hairS: '#9c8fd8',
      rim: '#6ff3ff',
      glow: '#36f0ff',
      glow2: '#ff2fd0',
    },
    {
      skin: '#ffdcc4',
      skinS: '#b9787c',
      a: '#5b1230',
      aS: '#22051a',
      b: '#ffd23a',
      bS: '#a35a00',
      hair: '#2d2140',
      hairS: '#0e0820',
      rim: '#ffb0e8',
      glow: '#ff4fa0',
      glow2: '#ffe14a',
    },
  ],
  gozan: [
    {
      skin: '#7f9fb4',
      skinS: '#33406e',
      a: '#ece2cf',
      aS: '#8d7698',
      b: '#c22a1a',
      bS: '#5a0a1c',
      hair: '#ff7a1a',
      hairS: '#c31c1c',
      rim: '#ffc46b',
      glow: '#ff8a1f',
      glow2: '#ff2a2a',
    },
    {
      skin: '#c2465a',
      skinS: '#5b1140',
      a: '#2c2b45',
      aS: '#100e22',
      b: '#22c7a9',
      bS: '#08504f',
      hair: '#c9ffe9',
      hairS: '#4fb3a6',
      rim: '#a9ffef',
      glow: '#3dffc8',
      glow2: '#9a4dff',
    },
  ],
};

class Chain {
  p: { x: number; y: number; ox: number; oy: number }[] = [];
  seg: number;
  w0: number;
  w1: number;
  stiff: number;
  constructor(n: number, seg: number, w0: number, w1: number, stiff = 0) {
    this.seg = seg;
    this.w0 = w0;
    this.w1 = w1;
    this.stiff = stiff;
    for (let i = 0; i < n; i++) this.p.push({ x: 0, y: 0, ox: 0, oy: 0 });
  }
  reset(x: number, y: number, dx: number) {
    this.p.forEach((q, i) => {
      q.x = q.ox = x + dx * i * this.seg * 0.7;
      q.y = q.oy = y + i * this.seg * 0.7;
    });
  }
  step(x: number, y: number, wx: number, g: number, dirX: number, dirY: number) {
    const p = this.p;
    if (Math.hypot(p[0].x - x, p[0].y - y) > 260) this.reset(x, y, Math.sign(wx) || 1);
    p[0].x = x;
    p[0].y = y;
    for (let i = 1; i < p.length; i++) {
      const q = p[i],
        vx = (q.x - q.ox) * 0.93,
        vy = (q.y - q.oy) * 0.93;
      q.ox = q.x;
      q.oy = q.y;
      q.x += vx + wx * (0.5 + i / p.length) + (dirX * this.stiff) / i;
      q.y += vy + g + (dirY * this.stiff) / i;
    }
    for (let k = 0; k < 3; k++)
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1],
          b = p[i],
          dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy) || 1,
          e = (d - this.seg) / d;
        if (i === 1) {
          b.x -= dx * e;
          b.y -= dy * e;
        } else {
          a.x += dx * e * 0.5;
          a.y += dy * e * 0.5;
          b.x -= dx * e * 0.5;
          b.y -= dy * e * 0.5;
        }
        if (b.y > -3) b.y = -3;
      }
  }
  path(flare = 0): Path2D {
    const p = this.p,
      n = p.length,
      L: Pt[] = [],
      R: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(n - 1, i + 1)],
        d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const t = i / (n - 1),
        w = this.w0 + (this.w1 - this.w0) * t + Math.sin(t * Math.PI) * flare;
      const nx = (-(b.y - a.y) / d) * w,
        ny = ((b.x - a.x) / d) * w;
      L.push({ x: p[i].x + nx, y: p[i].y + ny });
      R.push({ x: p[i].x - nx, y: p[i].y - ny });
    }
    const o = new Path2D();
    smooth(o, L, true);
    smooth(o, R.reverse(), false);
    o.closePath();
    return o;
  }
}
function smooth(o: Path2D, q: Pt[], first: boolean) {
  if (first) o.moveTo(q[0].x, q[0].y);
  else o.lineTo(q[0].x, q[0].y);
  for (let i = 1; i < q.length - 1; i++)
    o.quadraticCurveTo(q[i].x, q[i].y, (q[i].x + q[i + 1].x) / 2, (q[i].y + q[i + 1].y) / 2);
  o.lineTo(q[q.length - 1].x, q[q.length - 1].y);
}
/** Tapered limb with a muscle bulge. */
function limb(a: Pt, b: Pt, r1: number, r2: number, bulge = 0): Path2D {
  const an = Math.atan2(b.y - a.y, b.x - a.x),
    nx = -Math.sin(an),
    ny = Math.cos(an);
  const mx = a.x + (b.x - a.x) * 0.4,
    my = a.y + (b.y - a.y) * 0.4,
    rm = (r1 + r2) / 2 + bulge;
  const p = new Path2D();
  p.moveTo(a.x + nx * r1, a.y + ny * r1);
  p.quadraticCurveTo(mx + nx * rm, my + ny * rm, b.x + nx * r2, b.y + ny * r2);
  p.arc(b.x, b.y, r2, an + Math.PI / 2, an - Math.PI / 2, true);
  p.quadraticCurveTo(mx - nx * rm, my - ny * rm, a.x - nx * r1, a.y - ny * r1);
  p.arc(a.x, a.y, r1, an - Math.PI / 2, an + Math.PI / 2, true);
  p.closePath();
  return p;
}
const inverse = (p: Path2D, dx: number, dy: number) => {
  const o = new Path2D();
  o.rect(-9999, -9999, 19998, 19998);
  o.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy]));
  return o;
};
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

interface Part {
  p: Path2D;
  c: string;
  s: string;
  w?: { a: Pt; b: Pt; r: number; seed: number };
  post?: () => void;
}

export interface Joints {
  hip: Pt;
  chest: Pt;
  head: Pt;
  s1: Pt;
  e1: Pt;
  h1: Pt;
  s2: Pt;
  e2: Pt;
  h2: Pt;
  k1: Pt;
  f1: Pt;
  k2: Pt;
  f2: Pt;
  tip: Pt;
  grip: Pt;
}

export class FighterView {
  ch: CharId;
  pal: Palette;
  pose: Pose;
  j!: Joints;
  headRot = 0;
  face = 1;
  trail: { a: Pt; b: Pt; on: boolean }[] = [];
  back: Chain[] = [];
  scarf: Chain[] = [];
  tails: Chain[] = [];
  time = Math.random() * 100;
  dmg = 0;
  expr: 'cool' | 'hurt' | 'rage' | 'dead' = 'cool';
  aura = 0;
  bloody = 0;
  shadow = 0;

  constructor(ch: CharId, alt: boolean) {
    this.ch = ch;
    this.pal = PAL[ch][alt ? 1 : 0];
    this.pose = [...POSES[ch].idle];
    if (ch === 'vesna') {
      for (let i = 0; i < 6; i++) this.back.push(new Chain(9, 17 + (i % 3) * 2, 11 - (i % 2) * 2, 0.6, 1.6));
      for (let i = 0; i < 2; i++) this.scarf.push(new Chain(10, 17, 6, 11 - i * 3));
      for (let i = 0; i < 4; i++) this.tails.push(new Chain(6, 20, 13, 15, 0.8));
    } else {
      for (let i = 0; i < 5; i++) this.back.push(new Chain(6, 15, 13, 1, 2));
      for (let i = 0; i < 2; i++) this.scarf.push(new Chain(7, 14, 7, 10));
      for (let i = 0; i < 4; i++) this.tails.push(new Chain(6, 17, 17, 19, 0.6));
    }
  }

  private target(f: Fighter, s: Sim): [Pose, number] {
    const P = POSES[this.ch],
      t = this.time;
    if (f.st === 'finish') {
      const q = s.pt;
      if (this.ch === 'vesna')
        return q < 46
          ? [FIN.sheath, 0.2]
          : q < 108
            ? [FIN.through, 0.8]
            : q < 132
              ? [FIN.flick, 0.3]
              : [P.win, 0.12];
      return q < 24
        ? [FIN.grab, 0.25]
        : q < 72
          ? [FIN.lift, 0.12]
          : q < 140
            ? [mix(FIN.lift, FIN.tear, 0.25 + Math.sin(q * 1.9) * 0.08), 0.4]
            : [FIN.tear, 0.5];
    }
    if (f.st === 'attack' && f.mv) {
      const m = CHARS[this.ch].moves[f.mv],
        a = ATK[this.ch][f.mv];
      if (f.lock) {
        const seq = [ATK[this.ch].hp, ATK[this.ch].lp, ATK[this.ch].chp, ATK[this.ch].lk],
          q = seq[Math.floor(f.lock / 7) % 4];
        if (f.lock > 74) return f.lock < 88 ? [ATK[this.ch].chp.wind, 0.4] : [ATK[this.ch].chp.hit, 0.9];
        return f.lock % 7 < 3 ? [q.wind, 0.7] : [q.hit, 0.85];
      }
      if (f.t < m.s - 2) return [a.wind, 0.45];
      if (f.t < m.s + m.a) return [a.hit, 0.62];
      if (f.t < m.s + m.a + m.r * 0.45) return [a.follow ?? a.hit, 0.35];
      return [P.idle, 0.2];
    }
    const breathe = Math.sin(t * 0.08);
    if (f.st === 'walk') {
      const p = f.phase,
        q = [...P.walk];
      q[6] = 6 + 34 * Math.sin(p);
      q[7] = q[6] - 14 - 38 * Math.max(0, Math.cos(p));
      q[8] = 6 - 34 * Math.sin(p);
      q[9] = q[8] - 14 - 38 * Math.max(0, -Math.cos(p));
      return [q, 0.35];
    }
    const key = f.st in P ? f.st : 'idle',
      q = [...P[key]];
    if (f.st === 'idle') {
      q[0] += breathe * 2;
      q[2] += breathe * 4;
      q[3] += breathe * 5;
      q[5] += breathe * 5;
      q[6] += breathe * 2;
      q[7] -= breathe * 2;
      q[8] -= breathe * 2;
      q[9] -= breathe * 2;
      q[11] += breathe * 4;
    }
    if (f.st === 'dizzy') {
      const w = Math.sin(t * 0.05);
      q[0] += w * 14;
      q[1] += Math.cos(t * 0.05) * 12;
      q[2] += w * 14;
      q[4] += w * 10;
      q[6] += w * 6;
    }
    if (f.st === 'held') {
      const k = Math.sin(t * 1.1);
      q[0] += k * 10;
      q[1] -= k * 14;
      q[2] += k * 30;
      q[4] -= k * 30;
      if (f.rot) {
        q[6] += k * 25;
        q[8] -= k * 25;
      }
    }
    if (f.st === 'win') {
      q[0] += breathe * 3;
      q[1] += breathe * 3;
    }
    if (f.st === 'hurt' && f.low) {
      q[6] = 85;
      q[7] = -30;
      q[8] = 40;
      q[9] = -78;
    }
    if (f.st === 'block' && f.low) {
      q[0] += 22;
      q[6] = 85;
      q[7] = -30;
      q[8] = 40;
      q[9] = -78;
    }
    const rate =
      f.st === 'hurt'
        ? 0.5
        : f.st === 'launched'
          ? 0.3
          : f.st === 'dizzy'
            ? 0.1
            : f.st === 'down' || f.st === 'dead'
              ? 0.4
              : 0.24;
    return [q, rate];
  }

  update(f: Fighter, s: Sim) {
    this.time++;
    const [t, k] = this.target(f, s);
    this.pose = mix(this.pose, t, k);
    if (f.rot) this.pose[10] = f.rot;
    this.face = f.face;
    this.dmg = 1 - f.hp / 100;
    this.bloody = Math.max(0, this.bloody - 0.0004);
    this.expr =
      f.st === 'dead'
        ? 'dead'
        : f.st === 'hurt' || f.st === 'launched' || f.st === 'held' || f.st === 'dizzy' || f.st === 'down'
          ? 'hurt'
          : f.st === 'finish' || f.st === 'win' || f.mv === 'super'
            ? 'rage'
            : 'cool';
    this.aura += ((f.mv === 'super' || f.st === 'finish' ? 1 : f.meter >= 100 ? 0.45 : 0) - this.aura) * 0.1;
    this.shadow = clamp(1 + f.y / 500);
    this.solve(f);
    const a = f.st === 'attack' && f.mv ? CHARS[this.ch].moves[f.mv] : null;
    const on =
      (!!a && f.mv !== 'lk' && f.mv !== 'clk' && (f.lock > 0 || (f.t > a.s * 0.55 && f.t < a.s + a.a + 5))) ||
      (f.st === 'finish' && this.ch === 'vesna' && s.pt > 44 && s.pt < 62);
    const j = this.j;
    if (this.ch === 'vesna')
      this.trail.push({
        a: { x: j.h1.x + (j.tip.x - j.h1.x) * 0.35, y: j.h1.y + (j.tip.y - j.h1.y) * 0.35 },
        b: { ...j.tip },
        on,
      });
    else {
      const d = Math.hypot(j.h1.x - j.e1.x, j.h1.y - j.e1.y) || 1,
        nx = (-(j.h1.y - j.e1.y) / d) * 22,
        ny = ((j.h1.x - j.e1.x) / d) * 22;
      this.trail.push({ a: { x: j.h1.x + nx, y: j.h1.y + ny }, b: { x: j.h1.x - nx, y: j.h1.y - ny }, on });
    }
    if (this.trail.length > 9) this.trail.shift();
    this.cloth();
  }

  private solve(f: Fighter) {
    const p = this.pose,
      D = DIM[this.ch],
      big = this.ch === 'gozan',
      s = this.face;
    const d = (o: Pt, a: number, l: number): Pt => ({
      x: o.x + Math.sin(a * rad) * l,
      y: o.y + Math.cos(a * rad) * l,
    });
    const O = { x: 0, y: 0 },
      up = 180 - p[0];
    const chest = d(O, up, D.torso),
      ax = { x: Math.cos(p[0] * rad), y: Math.sin(p[0] * rad) };
    const off = (o: Pt, k: number, dn: number): Pt => ({
      x: o.x + ax.x * k - Math.sin(up * rad) * dn,
      y: o.y + ax.y * k - Math.cos(up * rad) * dn,
    });
    const s1 = off(chest, big ? -20 : -9, big ? 12 : 8),
      s2 = off(chest, big ? 24 : 11, big ? 12 : 8);
    const e1 = d(s1, p[2], D.ua),
      h1 = d(e1, p[3], D.fa),
      e2 = d(s2, p[4], D.ua),
      h2 = d(e2, p[5], D.fa);
    const l1 = { x: big ? -8 : -4, y: 4 },
      l2 = { x: big ? 10 : 6, y: 4 };
    const k1 = d(l1, p[6], D.thigh),
      f1 = d(k1, p[7], D.shin),
      k2 = d(l2, p[8], D.thigh),
      f2 = d(k2, p[9], D.shin);
    const head = d(chest, up - p[1] * 0.5, D.neck + 6);
    const j: Joints = {
      hip: O,
      chest,
      head,
      s1,
      e1,
      h1,
      s2,
      e2,
      h2,
      k1,
      f1,
      k2,
      f2,
      tip: d(h1, p[11], 132),
      grip: d(h1, p[11] + 180, 22),
    };
    const c = Math.cos(p[10] * rad),
      n = Math.sin(p[10] * rad);
    let low = -1e9;
    const rad2: Partial<Record<keyof Joints, number>> = {
      hip: 18,
      chest: 20,
      head: 26,
      f1: 13,
      f2: 13,
      k1: 12,
      k2: 12,
    };
    for (const key of Object.keys(j) as (keyof Joints)[]) {
      const q = j[key],
        x = q.x * c - q.y * n,
        y = q.x * n + q.y * c;
      j[key] = { x: f.x + x * s, y };
      const r = rad2[key];
      if (r) low = Math.max(low, y + r);
    }
    const seen = new Set<Pt>();
    for (const q of Object.values(j))
      if (!seen.has(q)) {
        seen.add(q);
        q.y += f.y + f.lift - low;
      }
    this.headRot = (p[0] * 0.45 + p[1] * 0.8 + p[10]) * rad;
    this.j = j;
  }

  private cloth() {
    const { j, face: s } = this,
      t = this.time,
      wind = -s * 0.22 + Math.sin(t * 0.045) * 0.16 + Math.sin(t * 0.13) * 0.07;
    const r = this.headRot,
      H = (x: number, y: number): Pt => ({
        x: j.head.x + (x * Math.cos(r) - y * Math.sin(r)) * s,
        y: j.head.y + x * Math.sin(r) + y * Math.cos(r),
      });
    const v = this.ch === 'vesna';
    this.back.forEach((c, i) => {
      const a = v ? H(-20 + i * 2, -18 + i * 6) : H(-16 + i, -22 + i * 9);
      c.step(a.x, a.y, wind * (1 + i * 0.12) + Math.sin(t * 0.09 + i) * 0.12, v ? 0.3 : 0.34, -s, -0.5);
    });
    this.scarf.forEach((c, i) => {
      const a = v
        ? { x: j.chest.x - s * 8, y: j.chest.y - 8 + i * 5 }
        : { x: j.hip.x + s * (6 + i * 10), y: j.hip.y - 2 };
      c.step(a.x, a.y, wind * (v ? 1.9 : 0.5) + Math.sin(t * 0.12 + i * 2) * 0.2, v ? 0.16 : 0.5, 0, 0);
    });
    this.tails.forEach((c, i) =>
      c.step(
        j.hip.x + (i - 1.5) * (v ? 9 : 15),
        j.hip.y + 2,
        wind * 0.9 + (i - 1.5) * 0.1,
        0.55,
        (i - 1.5) * 0.5,
        0.6,
      ),
    );
  }

  private paint(c: C2, parts: Part[], ink: number, rimC = this.pal.rim) {
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.lineWidth = ink;
    for (const q of parts) c.stroke(q.p);
    for (const q of parts) {
      c.fillStyle = q.c;
      c.fill(q.p);
      c.save();
      c.clip(q.p);
      c.fillStyle = q.s;
      c.fill(inverse(q.p, this.face * 5, -7), 'evenodd');
      if (q.w) this.wound(c, q.w);
      c.globalAlpha = 0.9;
      c.fillStyle = rimC;
      c.fill(inverse(q.p, -this.face * 0.5, 2.4), 'evenodd');
      c.globalAlpha = 1;
      q.post?.();
      c.restore();
    }
  }

  /** Blood soaks in as the fighter loses health. */
  private wound(c: C2, w: { a: Pt; b: Pt; r: number; seed: number }) {
    const lvl = clamp(this.dmg * 0.95 + this.bloody * 0.6);
    for (let i = 0; i < 7; i++) {
      const h = hash(w.seed * 13 + i * 7.7);
      if (lvl < 0.12 + h * 0.8) continue;
      const t = hash(w.seed + i * 3.1),
        x = w.a.x + (w.b.x - w.a.x) * t + (hash(i + w.seed * 5) - 0.5) * w.r * 1.7,
        y = w.a.y + (w.b.y - w.a.y) * t + (hash(i * 2 + w.seed) - 0.5) * w.r * 1.5;
      const r = w.r * (0.18 + 0.34 * hash(i * 9 + w.seed));
      c.fillStyle = i % 3 ? '#c4001f' : '#7a0018';
      c.beginPath();
      c.ellipse(x, y, r * 1.3, r, h * 3, 0, 7);
      c.ellipse(x + r * 1.4, y - r * 0.6, r * 0.45, r * 0.35, 0, 0, 7);
      c.fill();
      c.fillRect(x - r * 0.3, y, r * 0.5, r * (1.5 + h * 3));
    }
  }

  private boot(a: Pt, k: Pt, seed: number): Part {
    const s = this.face,
      big = this.ch === 'gozan',
      an = Math.atan2(a.x - k.x, a.y - k.y);
    const near = clamp(1 - (-a.y - 14) / 40) * (Math.abs(this.pose[10]) > 30 ? 0 : 1);
    let dx = Math.cos(an) * s,
      dy = -Math.sin(an) * s; // perpendicular to the shin, toes forward
    dx = dx * (1 - near) + near;
    dy *= 1 - near;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const P = (f: number, u: number): [number, number] => [
      a.x + (dx * f + dy * u) * s,
      a.y + dy * f - Math.abs(dx) * u + (Math.abs(dx) < 0.3 ? 0 : 0),
    ];
    const p = new Path2D(),
      L = big ? 44 : 38;
    p.moveTo(...P(-13, 10));
    p.lineTo(...P(-14, -11));
    p.lineTo(...P(L, -11));
    p.quadraticCurveTo(...P(L + 3, -2), ...P(L - 14, 3));
    p.quadraticCurveTo(...P(14, 8), ...P(12, 14));
    p.closePath();
    return {
      p,
      c: big ? this.pal.skin : this.pal.aS,
      s: big ? this.pal.skinS : '#05030f',
      w: { a, b: { x: a.x + s * 30, y: a.y }, r: 12, seed },
    };
  }

  private leg(c: C2, h: Pt, k: Pt, f: Pt, seed: number, far: boolean) {
    const P = this.pal,
      big = this.ch === 'gozan',
      base = big ? P.a : P.a,
      sh = P.aS;
    const col = far ? sh : base;
    const parts: Part[] = [this.boot(f, k, seed + 2)];
    if (big) {
      parts.push({
        p: limb(k, f, 19, 14, 4),
        c: far ? P.skinS : P.skin,
        s: P.skinS,
        w: { a: k, b: f, r: 18, seed: seed + 1 },
      });
      parts.push({
        p: limb(h, { x: k.x + (f.x - k.x) * 0.35, y: k.y + (f.y - k.y) * 0.35 }, 31, 33, 5),
        c: col,
        s: sh,
        w: { a: h, b: k, r: 30, seed },
      });
    } else {
      parts.push({ p: limb(h, k, 20, 13, 3), c: col, s: sh, w: { a: h, b: k, r: 18, seed } });
      parts.push({
        p: limb(k, f, 14, 10, 4),
        c: P.aS,
        s: '#05030f',
        w: { a: k, b: f, r: 13, seed: seed + 1 },
        post: () => {
          c.strokeStyle = P.b;
          c.lineWidth = 4;
          for (const t of [0.12, 0.3, 0.8]) {
            const x = k.x + (f.x - k.x) * t,
              y = k.y + (f.y - k.y) * t;
            c.beginPath();
            c.moveTo(x - 20, y + 3);
            c.lineTo(x + 20, y - 3);
            c.stroke();
          }
        },
      });
    }
    this.paint(c, parts, 9);
  }

  private arm(c: C2, s: Pt, e: Pt, h: Pt, seed: number, far: boolean) {
    const P = this.pal,
      L = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    if (this.ch === 'vesna') {
      this.paint(
        c,
        [
          { p: limb(e, h, 10, 7, 2), c: P.skin, s: P.skinS, w: { a: e, b: h, r: 10, seed: seed + 1 } },
          { p: limb(s, e, 14, 11, 2), c: far ? P.aS : P.a, s: P.aS, w: { a: s, b: e, r: 13, seed } },
          {
            p: limb(e, L(e, h, 0.6), 12, 17, 0),
            c: far ? P.aS : P.a,
            s: P.aS,
            post: () => {
              const q = L(e, h, 0.55);
              c.strokeStyle = P.b;
              c.lineWidth = 4;
              c.beginPath();
              c.arc(q.x, q.y, 16, 0, 7);
              c.stroke();
            },
          },
          { p: limb(L(e, h, 0.95), L(e, h, 1.12), 8.5, 8, 0), c: P.aS, s: '#05030f' },
        ],
        8,
      );
      return;
    }
    const g = 0.6 + 0.4 * Math.sin(this.time * 0.1);
    this.paint(
      c,
      [
        {
          p: limb(s, e, 30, 21, 6),
          c: far ? P.skinS : P.skin,
          s: P.skinS,
          w: { a: s, b: e, r: 28, seed },
          post: () => this.tattoo(c, s, e, 15, g),
        },
        {
          p: limb(e, h, 22, 25, 8),
          c: '#4a4258',
          s: '#1b1428',
          w: { a: e, b: h, r: 26, seed: seed + 1 },
          post: () => {
            c.strokeStyle = '#120a1e';
            c.lineWidth = 4;
            for (const t of [0.15, 0.45, 0.72]) {
              const q = L(e, h, t);
              c.beginPath();
              c.arc(q.x, q.y, 27, 0, 7);
              c.stroke();
            }
            c.strokeStyle = P.glow;
            c.lineWidth = 3;
            c.globalAlpha = g;
            const q = L(e, h, 0.3),
              z = L(e, h, 0.9);
            c.beginPath();
            c.moveTo(q.x, q.y);
            c.lineTo((q.x + z.x) / 2 + 6, (q.y + z.y) / 2 - 4);
            c.lineTo(z.x, z.y);
            c.stroke();
          },
        },
        {
          p: limb(L(e, h, 0.95), L(e, h, 1.2), 24, 21, 2),
          c: far ? '#3a3248' : '#5c5470',
          s: '#241b34',
          w: { a: h, b: L(e, h, 1.2), r: 22, seed: seed + 2 },
        },
      ],
      10,
    );
    // knuckle spikes
    const an = Math.atan2(h.y - e.y, h.x - e.x),
      q = L(e, h, 1.35);
    c.fillStyle = '#efe6d8';
    c.strokeStyle = INK;
    c.lineWidth = 4;
    for (const o of [-14, 0, 14]) {
      const x = q.x - Math.sin(an) * o,
        y = q.y + Math.cos(an) * o;
      c.beginPath();
      c.moveTo(x - Math.sin(an) * 7, y + Math.cos(an) * 7);
      c.lineTo(x + Math.cos(an) * 20, y + Math.sin(an) * 20);
      c.lineTo(x + Math.sin(an) * 7, y - Math.cos(an) * 7);
      c.closePath();
      c.stroke();
      c.fill();
    }
  }

  private tattoo(c: C2, a: Pt, b: Pt, w: number, g: number) {
    c.strokeStyle = this.pal.glow;
    c.lineWidth = 3.4;
    c.globalAlpha = g;
    c.beginPath();
    for (let i = 0; i <= 5; i++) {
      const t = 0.1 + i * 0.16,
        k = i % 2 ? w : -w * 0.3;
      c.lineTo(a.x + (b.x - a.x) * t + k * this.face, a.y + (b.y - a.y) * t);
    }
    c.stroke();
    c.globalAlpha = 1;
  }

  private torso(c: C2) {
    const { j, pal: P } = this,
      s = this.face,
      dx = j.chest.x - j.hip.x,
      dy = j.chest.y - j.hip.y,
      l = Math.hypot(dx, dy) || 1;
    const u = { x: dx / l, y: dy / l },
      r = { x: -u.y * s, y: u.x * s };
    const A = (t: number, k: number): [number, number] => [
      j.hip.x + dx * t + r.x * k,
      j.hip.y + dy * t + r.y * k,
    ];
    const p = new Path2D();
    if (this.ch === 'vesna') {
      p.moveTo(...A(-0.14, -17));
      p.quadraticCurveTo(...A(0.35, -11), ...A(0.7, -20));
      p.quadraticCurveTo(...A(1.02, -24), ...A(1.06, -8));
      p.lineTo(...A(1.06, 9));
      p.quadraticCurveTo(...A(1.0, 24), ...A(0.72, 24));
      p.quadraticCurveTo(...A(0.4, 12), ...A(-0.14, 20));
      p.closePath();
      this.paint(
        c,
        [
          {
            p,
            c: P.a,
            s: P.aS,
            w: { a: j.hip, b: j.chest, r: 22, seed: 40 },
            post: () => {
              c.strokeStyle = P.b;
              c.lineWidth = 4;
              c.beginPath();
              c.moveTo(...A(1.05, 12));
              c.quadraticCurveTo(...A(0.6, 2), ...A(-0.2, 8));
              c.stroke();
              c.strokeStyle = P.glow;
              c.lineWidth = 2;
              c.beginPath();
              c.moveTo(...A(0.95, -14));
              c.lineTo(...A(0.5, 14));
              c.stroke();
            },
          },
          {
            p: limb({ x: A(0.1, -17)[0], y: A(0.1, -17)[1] }, { x: A(0.08, 17)[0], y: A(0.08, 17)[1] }, 7, 7),
            c: P.b,
            s: P.bS,
          },
        ],
        9,
      );
      return;
    }
    p.moveTo(...A(-0.1, -30));
    p.quadraticCurveTo(...A(0.4, -30), ...A(0.72, -50));
    p.quadraticCurveTo(...A(1.1, -52), ...A(1.16, -14));
    p.lineTo(...A(1.14, 16));
    p.quadraticCurveTo(...A(1.08, 52), ...A(0.74, 50));
    p.quadraticCurveTo(...A(0.4, 34), ...A(-0.1, 32));
    p.closePath();
    const g = 0.6 + 0.4 * Math.sin(this.time * 0.1);
    this.paint(
      c,
      [
        {
          p,
          c: P.skin,
          s: P.skinS,
          w: { a: j.hip, b: j.chest, r: 44, seed: 41 },
          post: () => {
            c.strokeStyle = P.skinS;
            c.lineWidth = 4;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(...A(0.66, -28));
            c.quadraticCurveTo(...A(0.56, 2), ...A(0.68, 14));
            c.quadraticCurveTo(...A(0.56, 30), ...A(0.7, 44));
            c.moveTo(...A(0.95, 13));
            c.lineTo(...A(0.05, 11));
            for (const t of [0.46, 0.3, 0.15]) {
              c.moveTo(...A(t, -8));
              c.quadraticCurveTo(...A(t - 0.04, 2), ...A(t, 10));
              c.quadraticCurveTo(...A(t - 0.04, 20), ...A(t, 27));
            }
            c.stroke();
            c.strokeStyle = P.glow;
            c.lineWidth = 4;
            c.globalAlpha = g;
            c.beginPath();
            c.arc(...A(0.82, -10), 13, 0, 5.2);
            c.moveTo(...A(0.7, -10));
            c.lineTo(...A(0.42, -20));
            c.lineTo(...A(0.24, -10));
            c.lineTo(...A(0.05, -22));
            c.stroke();
            c.globalAlpha = 1;
          },
        },
      ],
      10,
    );
    // rope belt
    const q = (k: number): Pt => {
      const [x, y] = A(0.02, k);
      return { x, y };
    };
    this.paint(
      c,
      [
        {
          p: limb(q(-32), q(34), 12, 12),
          c: '#d9b56a',
          s: '#7a4a2a',
          post: () => {
            c.strokeStyle = '#5a3018';
            c.lineWidth = 3;
            for (let i = -40; i < 44; i += 11) {
              c.beginPath();
              c.moveTo(...A(-0.12, i));
              c.lineTo(...A(0.16, i + 8));
              c.stroke();
            }
          },
        },
      ],
      7,
    );
  }

  /** Head is drawn in its own space so it can be reused at any size for super cut-ins. */
  drawHead(c: C2, x: number, y: number, scale: number, rot: number, face: number) {
    c.save();
    c.translate(x, y);
    c.scale(face * scale, scale);
    c.rotate(rot);
    const P = this.pal,
      e = this.expr,
      f = this.face;
    this.face = 1; // local space faces +x
    const hurt = e === 'hurt',
      dead = e === 'dead',
      rage = e === 'rage';
    const line = (d: string, w: number, col = INK) => {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.lineCap = 'round';
      c.stroke(new Path2D(d));
    };
    const fill = (d: string, col: string) => {
      c.fillStyle = col;
      c.fill(new Path2D(d));
    };
    const w = { a: { x: -10, y: -20 }, b: { x: 16, y: 24 }, r: 22, seed: 60 };
    if (this.ch === 'vesna') {
      this.paint(
        c,
        [
          {
            p: new Path2D('M-30,-4 C-36,-34 -8,-50 12,-44 C30,-38 34,-14 26,4 L-16,22 Z'),
            c: P.hairS,
            s: P.hairS,
          },
        ],
        6,
      );
      this.paint(
        c,
        [
          {
            p: new Path2D(
              'M-19,-16 C-16,-38 22,-38 25,-12 L25.500,-1 L29,8 L24.500,11 L23,18 L11,31 C1,28 -12,18 -17,6 Z',
            ),
            c: P.skin,
            s: P.skinS,
            w,
          },
        ],
        5,
      );
      // hair cast shadow
      c.save();
      c.clip(new Path2D('M-19,-16 C-16,-38 22,-38 25,-12 L25.500,-1 L23,18 L11,31 C1,28 -12,18 -17,6 Z'));
      fill(
        'M-24,-40 L34,-40 L30,-12 L24,-7 L19,-15 L16,0 L11,-14 L6,-8 L0,-14 L-5,2 L-12,24 L-22,20 Z',
        P.skinS,
      );
      c.restore();
      if (dead) {
        fill('M3,-1 L16,-2 L14,7 L6,7 Z', '#fff');
        line('M2,-2 L17,-3', 2.6);
      } else if (hurt) {
        line('M4,-3 L14,2 L4,7', 2.8);
        line('M25,-3 L20,2 L25,6', 2.4);
      } else {
        fill('M2,-1 C6,-6 13,-6 17,-1 L15,8 C11,10 7,10 5,8 Z', '#fff');
        fill('M20,-1 C22,-5 25,-4 26,-1 L25,7 L21,8 Z', '#fff');
        for (const [ex, rx] of [
          [11.5, 4.6],
          [23.6, 2.5],
        ]) {
          c.fillStyle = rage ? P.glow2 : P.bS;
          c.beginPath();
          c.ellipse(ex, 2.4, rx, 6, 0, 0, 7);
          c.fill();
          c.fillStyle = P.b;
          c.beginPath();
          c.ellipse(ex, 4.8, rx * 0.72, 3.2, 0, 0, 7);
          c.fill();
          c.fillStyle = '#12000a';
          c.beginPath();
          c.ellipse(ex, 2, rx * 0.3, 4, 0, 0, 7);
          c.fill();
          c.fillStyle = '#fff';
          c.beginPath();
          c.arc(ex - rx * 0.4, -0.6, 1.3, 0, 7);
          c.fill();
        }
        line('M0,1 C4,-6 12,-7 18,-2', 3);
        line('M19,-2 C22,-6 25,-5 27,-3', 2.6);
        line('M1,-9 L16,-7', 1.8, P.hairS);
        line('M19,-6 L26,-9', 1.6, P.hairS);
        line('M4,10 L15,10', 0.8, P.skinS);
      }
      line('M8,12 L7,16 M11,12 L10,17', 1.1, '#e0486a');
      if (hurt) {
        fill('M13,18 Q18,15 22,19 Q18,26 13,22 Z', '#5a0014');
        line('M15,24 L14,34', 3, '#d00024');
      } else if (rage) {
        fill('M8,19 Q17,23 23,16 Q20,26 13,24 Z', '#5a0014');
        line('M10.5,20.300 Q16,22.500 20.5,18.800', 1.8, '#fff');
      } else line('M14,20 Q18,21 22,18.500', 1.6);
      // fringe, side locks, ahoge
      this.paint(
        c,
        [
          {
            p: new Path2D(
              'M-31,8 C-42,-28 -20,-54 6,-51 C28,-50 42,-30 34,6 L28,-20 L20,-8 L17,-22 L15,-3 L4,-22 L-2,-4 L-7,-16 L-8,10 L-13,38 L-18,10 L-25,32 Z',
            ),
            c: P.hair,
            s: P.hairS,
            post: () => {
              line('M-22,-26 C-8,-40 14,-40 27,-28', 3.5, '#ffffff');
              line('M-14,-36 L-10,-14 M2,-42 L5,-22 M16,-41 L18,-22', 1.4, P.hairS);
            },
          },
        ],
        3.6,
      );
      line('M4,-48 C2,-62 16,-66 24,-58', 5);
      line('M4,-48 C2,-62 16,-66 24,-58', 2.4, P.hair);
      fill('M-24,-22 l7,-5 l2,8 l7,5 l-8,3 l-3,8 l-5,-7 l-8,-1 l6,-5 Z', P.b);
    } else {
      const t = this.time,
        m = new Path2D();
      m.moveTo(-26, 26);
      const spikes: [number, number][] = [
        [-52, 20],
        [-30, 6],
        [-60, -8],
        [-32, -14],
        [-54, -40],
        [-24, -34],
        [-30, -66],
        [-8, -42],
        [0, -74],
        [10, -42],
        [26, -60],
        [24, -32],
      ];
      spikes.forEach(([sx, sy], i) => {
        const k = i % 2 ? 0 : 1,
          a = Math.sin(t * 0.17 + i * 1.7) * 5 * k;
        m.lineTo(sx + a - k * 3, sy + Math.cos(t * 0.13 + i) * 4 * k);
      });
      m.lineTo(28, -12);
      m.closePath();
      this.paint(
        c,
        [
          {
            p: m,
            c: P.hair,
            s: P.hairS,
            post: () => {
              c.fillStyle = '#ffd45a';
              c.globalAlpha = 0.8;
              c.beginPath();
              c.ellipse(-4, -28, 22, 18, 0.4, 0, 7);
              c.fill();
              c.globalAlpha = 1;
            },
          },
        ],
        7,
        '#fff0a0',
      );
      const horn = (d: string) => this.paint(c, [{ p: new Path2D(d), c: '#efe0c8', s: '#7a4a5a' }], 6);
      horn('M14,-24 C22,-40 38,-42 46,-66 C54,-42 44,-24 26,-14 Z');
      this.paint(
        c,
        [
          {
            p: new Path2D(
              'M-22,-16 C-18,-34 20,-34 26,-16 L30,-8 L29,0 L34,9 L28,12 L30,24 L18,34 L-3,30 L-20,12 Z',
            ),
            c: P.skin,
            s: P.skinS,
            w,
          },
        ],
        6,
      );
      horn('M-6,-22 C-2,-44 14,-50 18,-80 C32,-52 26,-28 10,-18 Z');
      const eye = dead ? '#fff' : rage ? '#fff6c0' : P.glow;
      if (hurt) {
        line('M4,-5 L14,0 L4,4', 3.2);
        line('M28,-5 L22,0 L28,3', 2.8);
      } else {
        fill('M2,-5 L17,0 L15,6 L5,5 Z', INK);
        fill('M22,0 L30,-5 L29,4 L23,5 Z', INK);
        fill('M5,-2 L15,1 L13,4.500 L7,4 Z', eye);
        fill('M24,1 L29,-2 L28,3 L25,4 Z', eye);
      }
      line('M-2,-11 L18,-3 L21,-3 L31,-10', 5, INK);
      line('M0,9 L10,13 M-6,2 L-2,16', 2, P.glow2);
      if (hurt) {
        fill('M8,18 Q18,14 28,18 Q24,29 10,27 Z', '#4a0010');
        line('M20,28 L20,38', 4, '#d00024');
      } else {
        fill('M4,17 Q18,20 30,15 L28,25 Q16,30 5,25 Z', '#2a000c');
        fill(
          'M5,18 L9,22 L12,18.700 L15,22.500 L18,18.800 L21,22 L24,17.800 L27,21 L29,16 Q18,20 5,18 Z',
          '#fff7e6',
        );
        fill('M6,25 L10,21.500 L13,26 L17,22.500 L20,26 L24,21 L27,24.500 Q16,29 6,25 Z', '#e8dcc6');
      }
      this.paint(
        c,
        [
          { p: new Path2D('M9,26 L8,8 L15,25 Z'), c: '#fff4dc', s: '#a08078' },
          { p: new Path2D('M26,24 L30,8 L30,23 Z'), c: '#fff4dc', s: '#a08078' },
        ],
        3.5,
      );
    }
    this.face = f;
    c.restore();
  }

  drawTrail(c: C2) {
    const T = this.trail,
      P = this.pal,
      v = this.ch === 'vesna';
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1],
        b = T[i];
      if (!a.on || !b.on || Math.hypot(a.b.x - b.b.x, a.b.y - b.b.y) > 320) continue;
      const k = i / T.length;
      for (const [col, m, al] of [
        [P.glow2, 0, 0.55],
        [P.glow, 0.35, 0.8],
        ['#ffffff', 0.75, 0.95],
      ] as const) {
        if (!v && m > 0.7) continue;
        const L = (t: { a: Pt; b: Pt }) =>
          [t.a.x + (t.b.x - t.a.x) * m, t.a.y + (t.b.y - t.a.y) * m] as const;
        c.globalAlpha = al * k * k;
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(...L(a));
        c.lineTo(a.b.x, a.b.y);
        c.lineTo(b.b.x, b.b.y);
        c.lineTo(...L(b));
        c.fill();
      }
    }
    c.restore();
  }

  draw(c: C2) {
    const { j, pal: P } = this,
      v = this.ch === 'vesna';
    if (this.aura > 0.02) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      const t = this.time;
      for (let i = 0; i < 16; i++) {
        const q = (t * 0.03 + i / 16) % 1,
          x = j.hip.x + Math.sin(i * 2.4) * (v ? 48 : 66) * (1 - q * 0.6),
          y = -10 - q * 360 + (j.hip.y + 160) * 0.8,
          h = 70 * (1 - q) + 14;
        c.globalAlpha = this.aura * (1 - q) * 0.55;
        c.fillStyle = i % 2 ? P.glow : P.glow2;
        c.beginPath();
        c.moveTo(x - 13 * (1 - q), y);
        c.quadraticCurveTo(x + Math.sin(t * 0.2 + i) * 14, y - h, x, y - h * 1.7);
        c.quadraticCurveTo(x + 8, y - h * 0.6, x + 13 * (1 - q), y);
        c.fill();
      }
      c.restore();
    }
    if (v)
      this.paint(
        c,
        this.back.map((h, i) => ({ p: h.path(3), c: i % 2 ? P.hairS : P.hair, s: P.hairS })),
        7,
      );
    else
      this.paint(
        c,
        this.back.map((h) => ({ p: h.path(4), c: P.hairS, s: '#7a0a1c' })),
        8,
        '#ffb04a',
      );
    this.paint(
      c,
      this.tails.slice(0, 2).map((h, i) => ({
        p: h.path(),
        c: v ? P.bS : P.aS,
        s: v ? P.bS : P.aS,
        w: { a: h.p[0], b: h.p[5], r: 18, seed: 70 + i },
      })),
      8,
    );
    this.arm(c, j.s2, j.e2, j.h2, 10, true);
    this.leg(c, { x: j.hip.x + this.face * 6, y: j.hip.y + 4 }, j.k2, j.f2, 20, true);
    this.leg(c, { x: j.hip.x - this.face * 4, y: j.hip.y + 4 }, j.k1, j.f1, 30, false);
    this.paint(
      c,
      this.tails
        .slice(2)
        .map((h, i) => ({ p: h.path(), c: P.a, s: P.aS, w: { a: h.p[0], b: h.p[5], r: 18, seed: 80 + i } })),
      8,
    );
    this.paint(c, [{ p: limb(j.chest, j.head, v ? 9 : 22, v ? 8 : 18), c: P.skinS, s: P.skinS }], 7);
    if (!v)
      this.paint(
        c,
        this.scarf.map((h) => ({ p: h.path(), c: P.b, s: P.bS })),
        7,
      );
    this.torso(c);
    if (v)
      this.paint(
        c,
        this.scarf.map((h, i) => ({ p: h.path(3), c: i ? P.bS : P.b, s: P.bS })),
        7,
        '#ff9ab0',
      );
    this.drawHead(c, j.head.x, j.head.y, v ? 1.08 : 1.12, this.headRot, this.face);
    if (v) {
      this.paint(
        c,
        [
          {
            p: limb(
              { x: j.chest.x - this.face * 14, y: j.chest.y - 6 },
              { x: j.chest.x + this.face * 13, y: j.chest.y - 1 },
              12,
              10,
              3,
            ),
            c: P.b,
            s: P.bS,
          },
        ],
        7,
        '#ff9ab0',
      );
      const a = Math.atan2(j.tip.y - j.h1.y, j.tip.x - j.h1.x),
        L = Math.hypot(j.tip.x - j.h1.x, j.tip.y - j.h1.y);
      c.save();
      c.translate(j.h1.x, j.h1.y);
      c.rotate(a);
      c.scale(1, this.face);
      c.shadowColor = P.glow;
      c.shadowBlur = 18;
      this.paint(
        c,
        [
          {
            p: new Path2D(`M12,-4.500 L${L - 14},-8 L${L + 2},-13 L${L - 8},0 Q60,4 12,4.500 Z`),
            c: '#e9feff',
            s: P.glow,
          },
        ],
        5,
        '#ffffff',
      );
      c.shadowBlur = 0;
      if (this.bloody > 0.1 || this.dmg > 0.3) {
        c.fillStyle = '#d00024';
        c.beginPath();
        c.ellipse(L * 0.7, -2, 26, 3.4, -0.05, 0, 7);
        c.ellipse(L * 0.45, -1, 9, 3, 0, 0, 7);
        c.fill();
      }
      this.paint(
        c,
        [
          { p: new Path2D('M-26,-4.500 L10,-4.500 L10,4.500 L-26,4.500 Z'), c: P.b, s: P.bS },
          { p: new Path2D('M7,-11 L13,-11 L13,11 L7,11 Z'), c: '#f0c85a', s: '#8a4a10' },
        ],
        5,
      );
      c.restore();
    }
    this.arm(c, j.s1, j.e1, j.h1, 50, false);
    if (!v) {
      // spiked pauldron
      const s = this.face;
      const p = new Path2D();
      p.ellipse(j.s1.x - s * 4, j.s1.y - 8, 34, 25, -0.3 * s, 0, 7);
      const sp = [-1, 0, 1].map((k) => {
        const x = j.s1.x - s * 6 + k * 20,
          y = j.s1.y - 26 + Math.abs(k) * 7,
          q = new Path2D();
        q.moveTo(x - 8, y + 6);
        q.lineTo(x + k * 9 - s * 5, y - 26);
        q.lineTo(x + 8, y + 6);
        q.closePath();
        return { p: q, c: '#efe0c8', s: '#7a4a5a' };
      });
      this.paint(c, sp, 6);
      this.paint(c, [{ p, c: '#5c5470', s: '#241b34', w: { a: j.s1, b: j.s1, r: 30, seed: 90 } }], 8);
    }
  }
}
