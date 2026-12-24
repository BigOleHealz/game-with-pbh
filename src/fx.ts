// Gore, sparks, manga lettering and dismemberment.
import type { FighterView } from './fighterView.ts';
import type { DiceStyle } from './moves.ts';
import type { Pt } from './rig.ts';
import type { StageDef } from './stages.ts';
type C2 = CanvasRenderingContext2D;
const R = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const INK = '#1a0008';
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  fl: number;
  hi: boolean;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  r: number;
  c: string;
  k: 'spark' | 'mist' | 'ring' | 'splash' | 'petal' | 'slash';
  a: number;
}
interface Gib {
  img?: HTMLCanvasElement;
  kind: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  fl: number;
  wait: number;
  rest: boolean;
  s: number;
  bleed: number;
  sx: number;
  sy: number;
}
interface Word {
  s: string;
  x: number;
  y: number;
  t: number;
  rot: number;
  size: number;
  c: string;
}
interface Burst {
  x: number;
  y: number;
  a: number;
  dir: number;
  r: number;
  t: number;
  life: number;
  seed: number;
}
interface Lens {
  x: number;
  y: number;
  r: number;
  t: number;
  drip: number;
  seed: number;
}
interface Gut {
  p: { x: number; y: number; ox: number; oy: number }[];
  a: Gib;
  b: Gib;
}

const SFX = {
  slash: ['ザシュッ', 'ズバァ', 'ザクッ', '斬'],
  blunt: ['ドゴォ', 'バキッ', 'グシャ', '破'],
  block: ['ガキン', 'ギンッ'],
  kill: ['グチャァ', 'ブシャァ', '死'],
} as const;

export class Fx {
  drops: Drop[] = [];
  bits: Bit[] = [];
  gibs: Gib[] = [];
  words: Word[] = [];
  lens: Lens[] = [];
  guts: Gut[] = [];
  bursts: Burst[] = [];
  fountains: { x: number; y: number; t: number; dir: number }[] = [];
  floor: HTMLCanvasElement;
  fc: C2;
  private reach = 0;
  private splashes: string[] = [];
  private sprite: HTMLCanvasElement;

  constructor() {
    this.floor = document.createElement('canvas');
    this.floor.height = 130;
    this.fc = this.floor.getContext('2d')!;
    this.sprite = document.createElement('canvas');
    this.sprite.width = this.sprite.height = 128;
    const c = this.sprite.getContext('2d')!,
      g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(220,0,40,.75)');
    g.addColorStop(0.5, 'rgba(150,0,40,.3)');
    g.addColorStop(1, 'rgba(90,0,30,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }

  /** Fit the blood on the floor to a stage. */
  fit(stage: StageDef) {
    this.reach = stage.half + 200;
    this.floor.width = this.reach * 2;
    this.splashes = stage.floor.splash;
  }

  /** Between rounds, blood stains on the floor stay. `all` wipes those too. */
  clear(all = false) {
    this.gibs = [];
    this.guts = [];
    this.words = [];
    this.fountains = [];
    this.bursts = [];
    if (all) {
      this.drops = [];
      this.bits = [];
      this.lens = [];
      this.fc.clearRect(0, 0, this.floor.width, 130);
    }
  }

  blood(x: number, y: number, dir: number, n: number, pow = 1, spread = 1) {
    for (let i = 0; i < n && this.drops.length < 1100; i++) {
      const a = R(-0.75, 0.6) * spread,
        v = R(3, 21) * pow,
        big = Math.random() < 0.16;
      this.drops.push({
        x: x + R(-8, 8),
        y: y + R(-8, 8),
        vx: Math.cos(a) * v * dir + R(-1, 1),
        vy: Math.sin(a) * v - R(2, 8) * pow,
        r: big ? R(7, 14) : R(1.8, 6),
        fl: R(4, 105),
        hi: big,
      });
    }
  }
  burst(x: number, y: number, dir: number, r: number) {
    this.bursts.push({ x, y, dir, a: R(-0.45, 0.25) * dir, r, t: 0, life: 15 + r * 0.025, seed: R(0, 999) });
  }
  mist(x: number, y: number, n: number, s = 1) {
    for (let i = 0; i < n; i++)
      this.bits.push({
        x: x + R(-30, 30),
        y: y + R(-30, 30),
        vx: R(-2, 2),
        vy: R(-2, 1),
        t: 0,
        life: R(24, 55),
        r: R(50, 120) * s,
        c: '',
        k: 'mist',
        a: R(0, 6),
      });
  }
  sparks(x: number, y: number, dir: number, n: number, c: string[]) {
    for (let i = 0; i < n; i++) {
      const a = R(-1.4, 1.4),
        v = R(5, 24);
      this.bits.push({
        x,
        y,
        vx: Math.cos(a) * v * dir,
        vy: Math.sin(a) * v,
        t: 0,
        life: R(8, 22),
        r: R(2, 5),
        c: pick(c),
        k: 'spark',
        a: 0,
      });
    }
  }
  ring(x: number, y: number, r: number, c: string) {
    this.bits.push({ x, y, vx: 0, vy: 0, t: 0, life: 18, r, c, k: 'ring', a: 0 });
  }
  slash(x: number, y: number, a: number, len: number, c: string, life = 14) {
    this.bits.push({ x, y, vx: 0, vy: 0, t: 0, life, r: len, c, k: 'slash', a });
  }
  splash(x: number, n: number, pow = 1) {
    for (let i = 0; i < n; i++)
      this.bits.push({
        x: x + R(-30, 30),
        y: 0,
        vx: R(-5, 5) * pow,
        vy: R(-9, -2) * pow,
        t: 0,
        life: 40,
        r: R(2, 5),
        c: pick(this.splashes),
        k: 'splash',
        a: 0,
      });
  }
  /** Chunks of broken stone, which stay on the floor until the next round. */
  rubble(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++)
      this.gibs.push({
        kind: 7,
        x: x + R(-35, 35),
        y: y - R(10, 100),
        vx: R(-13, 13),
        vy: -R(4, 17),
        rot: R(0, 6),
        vr: R(-0.35, 0.35),
        fl: R(6, 85),
        wait: 0,
        rest: false,
        s: R(0.5, 1.7),
        bleed: 0,
        sx: 0,
        sy: 0,
      });
  }
  /** Someone has been squashed flat at x: eyes pop out, blood goes everywhere. */
  crush(x: number) {
    for (let i = 0; i < 12; i++)
      this.gibs.push({
        kind: i < 2 ? 3 : 1 + (i % 6),
        x: x + R(-30, 30),
        y: -20,
        vx: i < 2 ? (i ? 5 : -5) : R(-12, 12),
        vy: i < 2 ? -22 : -R(6, 18),
        rot: R(0, 6),
        vr: R(-0.3, 0.3),
        fl: R(6, 95),
        wait: 0,
        rest: false,
        s: i < 2 ? 1.9 : R(0.8, 1.3),
        bleed: 30,
        sx: 0,
        sy: 0,
      });
    for (const d of [1, -1]) {
      this.blood(x, -20, d, 130, 1.2, 1.3);
      this.burst(x, -20, d, 380);
      this.burst(x, -40, d, 260);
    }
    for (let i = 0; i < 26; i++) this.splat(x + R(-170, 170), R(4, 60), R(14, 34));
    this.mist(x, -60, 14, 2);
    this.splatLens(11, 1.2);
    this.fountains.push({ x, y: -10, t: 45, dir: 0 });
    this.word('kill', x, -120, 130);
  }
  petals(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++)
      this.bits.push({
        x: x + R(-500, 500),
        y: y - R(0, 500),
        vx: R(-2, 2),
        vy: R(0.6, 2.4),
        t: 0,
        life: R(120, 260),
        r: R(5, 11),
        c: pick(['#ff1f4b', '#ff7aa8', '#ffd1e4', '#a0002c']),
        k: 'petal',
        a: R(0, 6),
      });
  }
  word(k: keyof typeof SFX, x: number, y: number, size: number) {
    this.words.push({
      s: pick(SFX[k]),
      x: x + pick([-1, 1]) * R(110, 190),
      y: y - R(90, 150),
      t: 0,
      rot: R(-0.35, 0.35),
      size,
      c: k === 'block' ? '#8ff4ff' : pick(['#ffec3d', '#ff2a4d', '#ffffff']),
    });
  }
  splatLens(n: number, big = 1) {
    for (let i = 0; i < n; i++)
      this.lens.push({
        x: R(0, 1280),
        y: R(20, 520),
        r: R(14, 62) * big,
        t: 0,
        drip: R(20, 190),
        seed: R(0, 99),
      });
    if (this.lens.length > 22) this.lens.splice(0, this.lens.length - 22);
  }

  private splat(x: number, fl: number, r: number) {
    const c = this.fc,
      q = x + this.reach;
    c.globalAlpha = R(0.65, 0.95);
    c.fillStyle = pick(['#a30022', '#c00028', '#7a001c']);
    c.beginPath();
    c.ellipse(q, fl + 6, r * R(1.5, 3), r * 0.55, 0, 0, 7);
    if (r > 5)
      for (let i = 0; i < 4; i++)
        c.ellipse(q + R(-5, 5) * r, fl + 6 + R(-1, 1) * r, r * R(0.2, 0.6), r * 0.2, 0, 0, 7);
    c.fill();
    c.globalAlpha = 1;
  }

  /** Render the fighter once, then cut that picture into real pieces. */
  dismember(v: FighterView, style: DiceStyle, dir: number) {
    const S = 1.5,
      W = 1200,
      H = 1200,
      ctr = { x: (v.j.hip.x + v.j.chest.x) / 2, y: (v.j.hip.y + v.j.chest.y) / 2 };
    const src = document.createElement('canvas');
    src.width = W;
    src.height = H;
    const c = src.getContext('2d')!;
    c.translate(W / 2, H / 2);
    c.scale(S, S);
    c.translate(-ctr.x, -ctr.y);
    v.draw(c);
    let polys: Pt[][] = [
      [
        { x: 0, y: 0 },
        { x: W, y: 0 },
        { x: W, y: H },
        { x: 0, y: H },
      ],
    ];
    const cuts: [Pt, number][] = [];
    if (style === 'tear') cuts.push([{ x: (v.j.hip.x - ctr.x) * S + W / 2, y: H / 2 }, Math.PI / 2 + 0.12]);
    else {
      const n = style === 'petals' ? 6 : 8;
      for (let i = 0; i < n; i++)
        cuts.push([
          { x: W / 2 + R(-20, 20), y: H / 2 - 230 + (i / (n - 1)) * 430 },
          (i % 2 ? 1 : -1) * R(0.15, 0.75),
        ]);
      if (style === 'burst') cuts.push([{ x: W / 2, y: H / 2 }, Math.PI / 2 + R(-0.2, 0.2)]);
    }
    for (const [o, a] of cuts) polys = polys.flatMap((p) => split(p, o, { x: Math.cos(a), y: Math.sin(a) }));
    polys = polys.map(ragged);
    const made: Gib[] = [];
    for (const p of polys) {
      const xs = p.map((q) => q.x),
        ys = p.map((q) => q.y),
        x0 = Math.floor(Math.min(...xs)),
        y0 = Math.floor(Math.min(...ys)),
        w = Math.ceil(Math.max(...xs)) - x0,
        h = Math.ceil(Math.max(...ys)) - y0;
      if (w < 6 || h < 6) continue;
      const m = document.createElement('canvas');
      m.width = w;
      m.height = h;
      const g = m.getContext('2d', { willReadFrequently: true })!;
      g.translate(-x0, -y0);
      g.beginPath();
      p.forEach((q) => g.lineTo(q.x, q.y));
      g.closePath();
      g.save();
      g.clip();
      g.drawImage(src, 0, 0);
      g.restore();
      const px = g.getImageData(0, 0, w, h).data;
      let sx = 0,
        sy = 0,
        k = 0;
      for (let y = 0; y < h; y += 6)
        for (let x = 0; x < w; x += 6)
          if (px[(y * w + x) * 4 + 3] > 200) {
            sx += x;
            sy += y;
            k++;
          }
      if (k < 45) continue;
      sx /= k;
      sy /= k;
      // raw flesh along the cut faces only (source-atop keeps it on the body)
      g.globalCompositeOperation = 'source-atop';
      g.lineJoin = 'round';
      for (const [col, lw] of [
        ['#3a000c', 27],
        ['#c80028', 20],
        ['#ff5f74', 9],
        ['#ffe9d2', 3.5],
      ] as const) {
        g.strokeStyle = col;
        g.lineWidth = lw;
        if (lw === 3.5) g.setLineDash([7, 5, 3, 40]);
        g.stroke();
      }
      g.setLineDash([]);
      g.globalCompositeOperation = 'source-over';
      const wx = ctr.x + (x0 + sx - W / 2) / S,
        wy = ctr.y + (y0 + sy - H / 2) / S;
      const G: Gib = {
        img: m,
        kind: 0,
        x: wx,
        y: wy,
        vx: 0,
        vy: 0,
        rot: 0,
        vr: 0,
        fl: R(6, 70),
        wait: 0,
        rest: false,
        s: 1 / S,
        bleed: R(60, 130),
        sx,
        sy,
      };
      const out = (wx - ctr.x) * 0.05,
        up = (ctr.y - wy) * 0.03;
      if (style === 'petals') {
        G.wait = 16 + Math.floor((wy - ctr.y + 200) * 0.04);
        G.vx = out + R(-3.5, 3.5);
        G.vy = -R(3, 9) - up;
        G.vr = R(-0.11, 0.11);
      } else if (style === 'tear') {
        const s = Math.sign(wx - v.j.hip.x) || 1;
        G.vx = s * R(5, 7);
        G.vy = -R(4, 7);
        G.vr = s * R(0.03, 0.06);
        G.bleed = 190;
      } else {
        G.vx = out * 2 + R(-10, 10) + dir * 6;
        G.vy = -R(8, 21);
        G.vr = R(-0.3, 0.3);
      }
      made.push(G);
    }
    this.gibs.push(...made);
    if (style === 'tear' && made.length >= 2) {
      const [a, b] = made;
      for (let k = 0; k < 3; k++)
        this.guts.push({
          a,
          b,
          p: Array.from({ length: 22 }, (_, i) => ({
            x: ctr.x + R(-9, 9),
            y: ctr.y + i,
            ox: ctr.x + R(-3, 3),
            oy: ctr.y + i,
          })),
        });
    }
    const organs = style === 'burst' ? 20 : 11;
    for (let i = 0; i < organs; i++)
      this.gibs.push({
        kind: 1 + (i % 6),
        x: ctr.x + R(-20, 20),
        y: ctr.y + R(-60, 60),
        vx: R(-10, 10) + (style === 'burst' ? dir * 5 : 0),
        vy: -R(5, 20),
        rot: R(0, 6),
        vr: R(-0.3, 0.3),
        fl: R(6, 95),
        wait: style === 'petals' ? 20 : 0,
        rest: false,
        s: R(0.8, 1.35),
        bleed: 26,
        sx: 0,
        sy: 0,
      });
    const boom = style === 'petals' ? 170 : 330;
    this.blood(ctr.x, ctr.y, 1, boom / 2, 1.25, 2.4);
    this.blood(ctr.x, ctr.y, -1, boom / 2, 1.25, 2.4);
    for (const s of [1, -1, 1, -1]) this.burst(ctr.x, ctr.y + R(-60, 60), s, R(260, 420));
    this.mist(ctr.x, ctr.y, 16, 2);
    this.splatLens(style === 'petals' ? 6 : 13, 1.25);
    this.fountains.push({
      x: ctr.x,
      y: style === 'tear' ? ctr.y : -70,
      t: style === 'burst' ? 50 : 105,
      dir: 0,
    });
    this.word('kill', ctr.x, ctr.y - 60, 130);
  }

  update() {
    this.bursts = this.bursts.filter((b) => ++b.t < b.life);
    for (const f of this.fountains) {
      f.t--;
      const k = 0.55 + 0.45 * Math.sin(f.t * 0.7);
      for (let i = 0; i < 7; i++)
        if (this.drops.length < 1200)
          this.drops.push({
            x: f.x + R(-14, 14),
            y: f.y,
            vx: R(-4.5, 4.5),
            vy: -R(8, 23) * k,
            r: R(2, 9),
            fl: R(4, 105),
            hi: Math.random() < 0.2,
          });
    }
    this.fountains = this.fountains.filter((f) => f.t > 0);
    this.drops = this.drops.filter((d) => {
      d.vy += 0.72;
      d.vx *= 0.992;
      d.x += d.vx;
      d.y += d.vy;
      if (d.y > d.fl && d.vy > 0) {
        this.splat(d.x, d.fl, d.r);
        return false;
      }
      return true;
    });
    this.bits = this.bits.filter((b) => {
      b.t++;
      b.x += b.vx;
      b.y += b.vy;
      if (b.k === 'spark') {
        b.vx *= 0.88;
        b.vy = b.vy * 0.88 + 0.3;
      } else if (b.k === 'splash') {
        b.vy += 0.5;
        if (b.y > 20) return false;
      } else if (b.k === 'petal') {
        b.x += Math.sin(b.t * 0.06 + b.a) * 1.6;
        if (b.y > 60) return false;
      }
      return b.t < b.life;
    });
    for (const g of this.gibs) {
      if (g.wait > 0) {
        g.wait--;
        if (g.img && g.wait < 14) {
          g.x += Math.sign(g.vx) * 0.9;
          g.y += 0.3;
        }
        if (g.wait === 0 && g.img) this.blood(g.x, g.y, Math.sign(g.vx) || 1, 9);
        continue;
      }
      if (g.rest) {
        if (g.bleed > 0 && --g.bleed % 7 === 0) this.splat(g.x + R(-30, 30), g.fl + R(-3, 6), R(4, 9));
        continue;
      }
      g.vy += 0.6;
      g.x += g.vx;
      g.y += g.vy;
      g.rot += g.vr;
      if (g.bleed > 0) {
        g.bleed--;
        if (Math.random() < 0.55)
          this.drops.push({
            x: g.x,
            y: g.y,
            vx: g.vx * 0.3 + R(-2, 2),
            vy: g.vy * 0.3 - R(0, 3),
            r: R(2, 6),
            fl: g.fl,
            hi: false,
          });
      }
      const h = g.img ? 14 : 5;
      if (g.y > g.fl - h) {
        g.y = g.fl - h;
        if (Math.abs(g.vy) > 5 && g.kind < 7) this.blood(g.x, g.fl - 6, 1, g.img ? 8 : 2, 0.45, 3);
        g.vy *= -0.32;
        g.vx *= 0.62;
        g.vr *= 0.5;
        if (Math.abs(g.vy) < 1.6) g.rest = true;
      }
    }
    for (const r of this.guts) {
      const n = r.p.length;
      for (const q of r.p) {
        const vx = (q.x - q.ox) * 0.96,
          vy = (q.y - q.oy) * 0.96;
        q.ox = q.x;
        q.oy = q.y;
        q.x += vx;
        q.y += vy + 0.6;
      }
      for (let k = 0; k < 5; k++) {
        r.p[0].x = r.a.x;
        r.p[0].y = r.a.y;
        if (Math.hypot(r.a.x - r.b.x, r.a.y - r.b.y) < 330) {
          r.p[n - 1].x = r.b.x;
          r.p[n - 1].y = r.b.y;
        }
        for (let i = 1; i < n; i++) {
          const a = r.p[i - 1],
            b = r.p[i],
            dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy) || 1,
            e = (d - 15) / d / 2;
          a.x += dx * e;
          a.y += dy * e;
          b.x -= dx * e;
          b.y -= dy * e;
          if (b.y > 34) b.y = 34;
        }
      }
    }
    this.words = this.words.filter((w) => ++w.t < 38);
    this.lens = this.lens.filter((l) => ++l.t < 260);
  }

  drawFloor(c: C2) {
    c.globalAlpha = 0.85;
    c.drawImage(this.floor, -this.reach, -6);
    c.globalAlpha = 1;
  }

  drawGibs(c: C2) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const g of this.guts)
      for (const [w, col] of [
        [17, INK],
        [11, '#c43a56'],
        [4, '#ff9aa8'],
      ] as const) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        g.p.forEach((q, i) => {
          const a = g.p[Math.max(0, i - 1)];
          c.quadraticCurveTo(a.x, a.y, (a.x + q.x) / 2, (a.y + q.y) / 2);
        });
        c.stroke();
      }
    for (const g of this.gibs) {
      c.save();
      c.translate(g.x, g.y);
      c.rotate(g.rot);
      c.scale(g.s, g.s);
      if (g.img) c.drawImage(g.img, -g.sx, -g.sy);
      else organ(c, g.kind);
      c.restore();
    }
  }

  drawBlood(c: C2) {
    for (const b of this.bits)
      if (b.k === 'mist') {
        const k = b.t / b.life,
          s = b.r * (0.6 + k);
        c.globalAlpha = (1 - k) * 0.55;
        c.drawImage(this.sprite, b.x - s, b.y - s, s * 2, s * 2);
      }
    c.globalAlpha = 1;
    c.lineCap = 'round';
    for (const b of this.bursts) this.drawBurst(c, b);
    // teardrops in merged passes, so neighbouring drops fuse into one inked shape
    const pass = (col: string, grow: number, mul: number, ox: number, oy: number, big = false) => {
      c.fillStyle = col;
      c.beginPath();
      for (const d of this.drops) {
        if (big && d.r < 5) continue;
        const v = Math.hypot(d.vx, d.vy) || 1,
          ux = d.vx / v,
          uy = d.vy / v,
          r = d.r * mul * (d.hi ? 1 : 0.8) + grow,
          tail = r + Math.min(v * (d.hi ? 1.5 : 2.6), 46) * (big ? 0.4 : 1) + grow;
        const x = d.x + ox,
          y = d.y + oy,
          a = Math.atan2(uy, ux);
        c.moveTo(x - ux * tail, y - uy * tail);
        c.quadraticCurveTo(x - ux * r - uy * -r * 0.55, y - uy * r - ux * r * 0.55, x + uy * r, y - ux * r);
        c.arc(x, y, r, a - Math.PI / 2, a + Math.PI / 2);
        c.quadraticCurveTo(
          x - ux * r - uy * r * 0.55,
          y - uy * r + ux * r * 0.55,
          x - ux * tail,
          y - uy * tail,
        );
      }
      c.fill();
    };
    pass(INK, 2.2, 1, 0, 0);
    pass('#9c0020', 0, 1, 0, 0);
    pass('#e8062f', 0, 0.78, -0.8, -1.2);
    pass('#ff8a98', 0, 0.24, -2, -3, true);
  }

  /** The hand-drawn looking sheet of blood that follows a cut. */
  private drawBurst(c: C2, b: Burst) {
    const k = b.t / b.life,
      grow = 1 - (1 - k) ** 3,
      N = 15;
    c.save();
    c.translate(b.x, b.y + k * k * 60);
    c.rotate(b.a);
    c.scale(b.dir, 1);
    for (const [col, m, off] of [
      [INK, 1.05, 5],
      ['#8a001c', 1, 0],
      ['#e8062f', 0.8, 0],
    ] as const) {
      c.fillStyle = col;
      c.beginPath();
      const hole = Math.max(0, k - 0.25) * 1.33;
      for (let i = 0; i <= N; i++) {
        const q = -1.15 + (i / N) * 2.3,
          n = hash(b.seed + i * 3.7),
          L = b.r * (0.35 + 0.95 * n) * Math.cos(q * 0.8) * grow * m + off,
          q2 = q + 1.15 / N,
          V = b.r * (0.16 + 0.2 * hash(b.seed + i)) * grow * m + off;
        const w = 0.035 * (1 - k) + 0.012;
        c.lineTo(Math.cos(q - w) * L * 0.85, Math.sin(q - w) * L * 0.85);
        c.quadraticCurveTo(
          Math.cos(q) * L * 1.12,
          Math.sin(q) * L * 1.12,
          Math.cos(q + w) * L * 0.85,
          Math.sin(q + w) * L * 0.85,
        );
        c.quadraticCurveTo(
          Math.cos(q2 - 0.03) * V,
          Math.sin(q2 - 0.03) * V,
          Math.cos(q2) * V,
          Math.sin(q2) * V,
        );
      }
      for (let i = N; i >= 0; i--) {
        const q = -1.15 + (i / N) * 2.3,
          L = b.r * (0.14 + 0.95 * hole * (0.6 + 0.5 * hash(b.seed + i * 5))) * grow - (off ? 5 : 0);
        c.lineTo(Math.cos(q) * L * hole * 1.2 - 8, Math.sin(q) * L * hole * 1.2);
      }
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  drawBits(c: C2) {
    c.save();
    c.lineCap = 'round';
    for (const b of this.bits) {
      const k = b.t / b.life;
      if (b.k === 'spark') {
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = b.c;
        c.lineWidth = b.r * (1 - k);
        c.beginPath();
        c.moveTo(b.x, b.y);
        c.lineTo(b.x - b.vx * 2.4, b.y - b.vy * 2.4);
        c.stroke();
      } else if (b.k === 'ring') {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 1 - k;
        c.strokeStyle = b.c;
        c.lineWidth = 16 * (1 - k);
        c.beginPath();
        c.arc(b.x, b.y, b.r * (0.2 + k), 0, 7);
        c.stroke();
        c.globalAlpha = 1;
      } else if (b.k === 'splash') {
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = b.c;
        c.beginPath();
        c.arc(b.x, b.y, b.r, 0, 7);
        c.fill();
      } else if (b.k === 'petal') {
        c.globalCompositeOperation = 'source-over';
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.a + b.t * 0.05);
        c.scale(1, Math.sin(b.t * 0.09 + b.a));
        c.fillStyle = b.c;
        c.beginPath();
        c.moveTo(-b.r, 0);
        c.quadraticCurveTo(0, -b.r, b.r, 0);
        c.quadraticCurveTo(0, b.r, -b.r, 0);
        c.fill();
        c.restore();
      } else if (b.k === 'slash') {
        c.globalCompositeOperation = 'source-over';
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.a);
        const w = 13 * (1 - k) ** 1.5,
          L = b.r * (0.75 + 0.35 * k);
        for (const [col, m] of [
          [b.c, 1.9],
          ['#ffffff', 1],
        ] as const) {
          c.fillStyle = col;
          c.beginPath();
          c.moveTo(-L, 0);
          c.quadraticCurveTo(0, -w * m, L, 0);
          c.quadraticCurveTo(0, w * m, -L, 0);
          c.fill();
        }
        c.restore();
      }
    }
    c.restore();
    for (const w of this.words) {
      const k = w.t < 6 ? 1.9 - w.t * 0.15 : 1 + (w.t - 6) * 0.004;
      c.save();
      c.translate(w.x + R(-2, 2), w.y + R(-2, 2));
      c.rotate(w.rot);
      c.transform(1, 0, -0.22, 1, 0, 0);
      c.scale(k, k);
      c.globalAlpha = w.t > 28 ? (38 - w.t) / 10 : 1;
      c.font = `900 ${w.size}px "Hiragino Kaku Gothic StdN","Hiragino Sans","Yu Gothic","Noto Sans CJK JP",sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.strokeStyle = '#fff';
      c.lineWidth = w.size * 0.3;
      c.strokeText(w.s, 0, 0);
      c.strokeStyle = '#0a0010';
      c.lineWidth = w.size * 0.2;
      c.strokeText(w.s, 0, 0);
      c.fillStyle = w.c;
      c.fillText(w.s, 0, 0);
      c.restore();
    }
  }

  /** Blood hitting the "camera". Drawn in screen space. */
  drawLens(c: C2) {
    for (const l of this.lens) {
      const pop = Math.min(1, l.t / 4),
        a = l.t > 170 ? 1 - (l.t - 170) / 90 : 1,
        len = l.drip * Math.min(1, l.t / 130);
      c.globalAlpha = a * 0.86;
      for (const [col, g] of [
        ['#3a0010', 4],
        ['#b80024', 0],
      ] as const) {
        c.fillStyle = col;
        c.beginPath();
        for (let i = 0; i < 48; i++) {
          const q = (i / 48) * Math.PI * 2,
            n =
              0.62 +
              0.16 * Math.sin(q * 3 + l.seed) +
              0.1 * Math.sin(q * 7 + l.seed * 3) +
              0.75 * hash(Math.floor(i / 2) + l.seed) ** 6 * (i % 2 ? 1 : 0.35),
            r = (l.r * n + g) * pop;
          c.lineTo(l.x + Math.cos(q) * r, l.y + Math.sin(q) * r);
        }
        for (let i = 0; i < 7; i++) {
          const q = hash(l.seed + i) * 7,
            D = l.r * (0.95 + hash(l.seed * 2 + i) * 1.1) * pop,
            r = l.r * 0.13 * hash(l.seed * 3 + i) + 1.5 + g * 0.6;
          c.moveTo(l.x + Math.cos(q) * D + r, l.y + Math.sin(q) * D);
          c.arc(l.x + Math.cos(q) * D, l.y + Math.sin(q) * D, r, 0, 7);
        }
        c.fill();
        c.beginPath();
        c.moveTo(l.x - l.r * 0.3 - g, l.y);
        c.quadraticCurveTo(l.x - 4 - g, l.y + len * 0.5, l.x - 5 - g, l.y + len);
        c.arc(l.x, l.y + len, 6 + g, Math.PI, 0, true);
        c.quadraticCurveTo(l.x + 4 + g, l.y + len * 0.5, l.x + l.r * 0.3 + g, l.y);
        c.fill();
      }
      c.fillStyle = '#ff6f86';
      c.beginPath();
      c.ellipse(l.x - l.r * 0.3, l.y - l.r * 0.3, l.r * 0.2 * pop, l.r * 0.1 * pop, -0.6, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }
}

/** Roughen straight cuts so they read as torn meat. Shared edges get the same noise on both sides. */
function ragged(p: Pt[]): Pt[] {
  return p.flatMap((q, i) => {
    const n = p[(i + 1) % p.length],
      fwd = q.x < n.x || (q.x === n.x && q.y < n.y),
      [a, b] = fwd ? [q, n] : [n, q],
      L = Math.hypot(b.x - a.x, b.y - a.y),
      k = Math.floor(L / 13),
      o: Pt[] = [];
    for (let j = 1; j < k; j++) {
      const t = j / k,
        w = (hash(Math.round(a.x + b.y) + j * 1.7) - 0.5) * 9;
      o.push({
        x: a.x + (b.x - a.x) * t - ((b.y - a.y) / L) * w,
        y: a.y + (b.y - a.y) * t + ((b.x - a.x) / L) * w,
      });
    }
    return [q, ...(fwd ? o : o.reverse())];
  });
}

function split(p: Pt[], o: Pt, d: Pt): Pt[][] {
  const side = (q: Pt) => (q.x - o.x) * d.y - (q.y - o.y) * d.x,
    A: Pt[] = [],
    B: Pt[] = [];
  p.forEach((q, i) => {
    const n = p[(i + 1) % p.length],
      a = side(q),
      b = side(n);
    (a >= 0 ? A : B).push(q);
    if (a >= 0 !== b >= 0) {
      const t = a / (a - b),
        m = { x: q.x + (n.x - q.x) * t, y: q.y + (n.y - q.y) * t };
      A.push(m);
      B.push(m);
    }
  });
  return [A, B].filter((q) => q.length > 2);
}

function organ(c: C2, k: number) {
  const s = (d: string, f: string, w = 5) => {
    const p = new Path2D(d);
    c.strokeStyle = INK;
    c.lineWidth = w;
    c.stroke(p);
    c.fillStyle = f;
    c.fill(p);
  };
  if (k === 7) {
    s('M-15,4 L-9,-12 L6,-14 L16,-2 L11,11 L-6,13 Z', '#6f5a80');
    s('M-9,-10 L5,-12 L1,-3 L-9,0 Z', '#a58fb4', 0.1);
  } else if (k === 1) {
    s(
      'M-26,-5 C-36,-14 -20,-20 -18,-8 L18,-6 C22,-18 36,-10 26,-1 C36,8 22,16 18,6 L-18,5 C-22,16 -36,10 -26,-5 Z',
      '#f6e8d2',
    );
    s('M12,-4 L20,-4 L20,4 L12,4 Z', '#c8102e', 1);
  } else if (k === 2) {
    s('M0,14 C-22,0 -16,-16 -4,-10 C2,-20 20,-12 14,2 C12,8 6,12 0,14 Z', '#b0102c');
    s('M-2,-10 L-4,-20 L4,-20 L5,-11 Z', '#6a1a50', 3);
    c.fillStyle = '#ff7a8c';
    c.beginPath();
    c.ellipse(-6, -3, 3, 5, 0.5, 0, 7);
    c.fill();
  } else if (k === 3) {
    c.fillStyle = INK;
    c.beginPath();
    c.arc(0, 0, 11, 0, 7);
    c.fill();
    c.fillStyle = '#fff4ee';
    c.beginPath();
    c.arc(0, 0, 8.5, 0, 7);
    c.fill();
    c.fillStyle = '#ff2f5a';
    c.beginPath();
    c.arc(3, 0, 4.5, 0, 7);
    c.fill();
    c.fillStyle = '#000';
    c.beginPath();
    c.arc(4, 0, 2, 0, 7);
    c.fill();
    c.strokeStyle = '#d00028';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-9, 0);
    c.quadraticCurveTo(-20, 5, -26, -4);
    c.stroke();
  } else if (k === 4) {
    for (let i = 0; i < 4; i++) {
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.arc(0, i * 11 - 16, 17, 0.4, 2.7);
      c.stroke();
      c.strokeStyle = '#f3e2c8';
      c.lineWidth = 4.5;
      c.stroke();
    }
    s('M-4,-14 L4,-14 L4,34 L-4,34 Z', '#e0c8a8', 4);
  } else
    s(
      'M-14,-6 C-8,-18 12,-14 16,-2 C18,10 -2,14 -12,8 C-20,4 -18,-2 -14,-6 Z',
      k === 5 ? '#8a1030' : '#d23a50',
    );
}
