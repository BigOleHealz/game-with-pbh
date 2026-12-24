import { CHARS, type CharId, type Trait } from './moves.ts';
import type { FighterView } from './fighterView.ts';
import { AMP, type Fighter, type Sim } from './sim.ts';
type C2 = CanvasRenderingContext2D;
const LAT = 'Impact,"Haettenschweiler","Arial Narrow Bold","Anton",sans-serif',
  JP = '"Hiragino Mincho ProN","Hiragino Mincho StdN","Yu Mincho","Noto Serif CJK JP",serif';

const COUNTER_LIFE = 55;
const MARKS: Record<Trait['kind'], string> = {
  wounds: '#ff1f4b',
  plates: '#b9b2cc',
  ammo: '#ff9a3a',
  count: '#ffffff',
  temper: '#ff5a1f',
  drowsy: '#b48aff',
};

export interface Banner {
  s: string;
  k?: string;
  t: number;
  life: number;
  c: string;
  size: number;
  y: number;
}
export function text(
  c: C2,
  s: string,
  x: number,
  y: number,
  size: number,
  fill: string | CanvasGradient,
  o: { al?: CanvasTextAlign; ink?: string; w?: number; jp?: boolean; skew?: number } = {},
) {
  c.save();
  c.translate(x, y);
  if (o.skew !== 0) c.transform(1, 0, o.skew ?? -0.16, 1, 0, 0);
  c.font = `${o.jp ? 900 : 400} ${size}px ${o.jp ? JP : LAT}`;
  c.textAlign = o.al ?? 'left';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.strokeStyle = o.ink ?? '#0a0014';
  c.lineWidth = o.w ?? size * 0.2;
  c.strokeText(s, 0, 0);
  c.fillStyle = fill;
  c.fillText(s, 0, 0);
  c.restore();
}
/** Text with blood running off the bottom edge. */
export function drip(c: C2, s: string, x: number, y: number, size: number, t: number, col = '#e0002d') {
  c.save();
  c.font = `400 ${size}px ${LAT}`;
  const w = c.measureText(s).width;
  c.restore();
  const n = Math.floor(w / 26);
  for (let i = 0; i < n; i++) {
    const h = Math.abs(Math.sin(i * 12.9 + s.length) * 437.5) % 1;
    if (h < 0.35) continue;
    const X = x - w / 2 + 14 + i * 26,
      L = size * (0.3 + h * 0.5) * Math.min(1, t / 70) + Math.sin(t * 0.03 + i) * 3,
      Y = y + size * 0.12;
    for (const [q, g] of [
      ['#12000a', 3],
      [col, 0],
    ] as const) {
      c.fillStyle = q;
      c.beginPath();
      c.moveTo(X - 6 - g, Y);
      c.lineTo(X - 2.5 - g, Y + L);
      c.arc(X, Y + L, 4 + g, Math.PI, 0, true);
      c.lineTo(X + 6 + g, Y);
      c.fill();
    }
  }
  text(c, s, x, y, size, col, { al: 'center', w: size * 0.17, ink: '#12000a' });
}

export class Hud {
  banners: Banner[] = [];
  /** Ticks left of each player's COUNTER call. */
  counter = [0, 0];
  cut: { v: FighterView; ch: CharId; t: number; side: number } | null = null;
  say(s: string, life: number, size = 120, c = '#ffffff', k?: string, y = 0, delay = 0) {
    this.banners = [{ s, k, t: -delay, life, c, size, y }];
  }
  callCounter(who: 0 | 1) {
    this.counter[who] = COUNTER_LIFE;
  }
  update() {
    this.banners = this.banners.filter((b) => ++b.t < b.life);
    this.counter = this.counter.map((t) => Math.max(0, t - 1));
    if (this.cut && ++this.cut.t > 62) this.cut = null;
  }

  private bar(c: C2, f: Fighter, t: number, cpu: boolean) {
    const L = f.id === 0,
      W = 500,
      x0 = L ? 48 : 1232,
      d = L ? 1 : -1,
      y = 40,
      H = 30;
    const X = (k: number) => x0 + d * W * k,
      sl = 14 * d;
    // bars drain toward the outer edge, so both sides empty away from the timer
    const quad = (a: number, b: number, m = 0) => {
      c.beginPath();
      c.moveTo(X(a) - m * d, y - m);
      c.lineTo(X(b) + sl + m * d * 1.5, y - m);
      c.lineTo(X(b) + m * d * 0.5, y + H + m);
      c.lineTo(X(a) - m * d - (a ? sl : 0), y + H + m);
      c.closePath();
    };
    c.fillStyle = '#0a0014';
    quad(0, 1, 6);
    c.fill();
    c.strokeStyle = '#f7e9ff';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#2a0a26';
    quad(0, 1);
    c.fill();
    const hp = f.hp / 100,
      lag = f.lag / 100;
    if (lag > 0.002) {
      c.fillStyle = '#ffffff';
      quad(0, lag);
      c.fill();
    }
    if (hp > 0.002) {
      const g = c.createLinearGradient(0, y, 0, y + H),
        low = hp < 0.28 && Math.sin(t * 0.25) > 0;
      g.addColorStop(0, low ? '#ffd0d8' : '#ff5a78');
      g.addColorStop(0.45, '#e3002f');
      g.addColorStop(1, '#7a0020');
      c.fillStyle = g;
      quad(0, hp);
      c.fill();
      c.save();
      quad(0, hp);
      c.clip();
      c.fillStyle = 'rgba(255,255,255,.28)';
      c.beginPath();
      c.moveTo(x0, y);
      for (let i = 0; i <= 50; i++) c.lineTo(X(i / 50), y + 7 + Math.sin(i * 0.8 + t * 0.12) * 3);
      c.lineTo(X(1), y);
      c.fill();
      c.restore();
    }
    if (hp < 0.75)
      for (let i = 0; i < 6; i++) {
        const q = ((t * 0.7 + i * 37) % 90) / 90,
          xx = X(hp * (0.15 + i * 0.16));
        c.globalAlpha = 1 - q;
        c.fillStyle = '#c40028';
        c.beginPath();
        c.ellipse(xx, y + H + 6 + q * 44, 2.6, 6, 0, 0, 7);
        c.fill();
        c.globalAlpha = 1;
      }
    const C = CHARS[f.ch];
    text(c, C.name + (cpu ? '  ·  CPU' : ''), x0 + d * 2, y + 54, 27, '#fff', { al: L ? 'left' : 'right' });
    text(c, C.kanji, x0 + d * -8, y + 13, 62, '#ff1f4b', {
      jp: true,
      al: 'center',
      skew: 0,
      ink: '#fff',
      w: 7,
    });
    for (let i = 0; i < 2; i++) {
      const px = X(0.93 - i * 0.07),
        py = y + 54;
      c.fillStyle = f.wins > i ? '#ff1f4b' : '#1c0a26';
      c.strokeStyle = '#fff';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(px, py - 13);
      c.lineTo(px + 11, py);
      c.lineTo(px, py + 13);
      c.lineTo(px - 11, py);
      c.closePath();
      c.fill();
      c.stroke();
    }
    // marks of what only this fighter has
    const { kind, max } = C.trait;
    for (let i = 0; i < max; i++) {
      const on = f.pips > i,
        px = X(0.78 - i * 0.045),
        py = y + 54,
        r = on && f.pips === max ? 8 + Math.sin(t * 0.25) : 7;
      c.fillStyle = on ? MARKS[kind] : '#1c0a26';
      c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.55)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(px, py, r, 0, 7);
      c.fill();
      c.stroke();
    }
    // super meter, in thirds: each powers up a special
    const mx = L ? 48 : 1232,
      my = 684,
      mw = 330,
      full = f.meter >= 100;
    c.fillStyle = '#0a0014';
    c.beginPath();
    c.moveTo(mx - 5 * d, my - 5);
    c.lineTo(mx + d * (mw + 16), my - 5);
    c.lineTo(mx + d * (mw + 4), my + 21);
    c.lineTo(mx - 5 * d, my + 21);
    c.fill();
    c.strokeStyle = '#f7e9ff';
    c.lineWidth = 2;
    c.stroke();
    const g = c.createLinearGradient(mx, 0, mx + d * mw, 0);
    if (full) for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${(t * 5 + i * 60) % 360} 100% 62%)`);
    else {
      g.addColorStop(0, '#5b1fff');
      g.addColorStop(1, '#36f0ff');
    }
    c.fillStyle = g;
    const mm = (mw * f.meter) / 100;
    c.beginPath();
    c.moveTo(mx, my);
    c.lineTo(mx + d * (mm + 6), my);
    c.lineTo(mx + d * mm, my + 16);
    c.lineTo(mx, my + 16);
    c.fill();
    c.strokeStyle = '#0a0014';
    c.lineWidth = 3;
    for (let k = AMP; k < 99; k += AMP) {
      const x = mx + (d * mw * k) / 100;
      c.beginPath();
      c.moveTo(x + 4 * d, my);
      c.lineTo(x, my + 16);
      c.stroke();
    }
    if (full)
      text(c, 'ULTRA READY', mx + d * 8, my - 24, 26 + Math.sin(t * 0.2) * 2, '#fff', {
        al: L ? 'left' : 'right',
        ink: '#b1003c',
      });
    const called = this.counter[f.id];
    if (called) {
      const age = COUNTER_LIFE - called,
        big = age < 6 ? 1.9 - age * 0.15 : 1;
      c.globalAlpha = Math.min(1, called / 10);
      text(c, 'COUNTER!', L ? 60 : 1220, 142, 58 * big, age % 6 < 3 && age < 18 ? '#fff' : '#36f0ff', {
        al: L ? 'left' : 'right',
        ink: '#12004a',
      });
      c.globalAlpha = 1;
    }
    if (f.combo > 1 && f.comboT > 0) {
      const p = 1 + Math.max(0, f.comboT - 49) * 0.09,
        x = L ? 60 : 1220;
      text(c, `${f.combo}`, x, 210, 104 * p, '#ffec3d', { al: L ? 'left' : 'right', ink: '#a8002c' });
      text(c, f.combo > 9 ? 'HIT SLAUGHTER' : 'HITS', x, 276, 38, '#fff', {
        al: L ? 'left' : 'right',
        ink: '#a8002c',
      });
    }
  }

  draw(c: C2, s: Sim, t: number, mode: '1p' | '2p' | 'demo') {
    const fin = s.phase === 'finisher';
    if (!fin && s.phase !== 'end') {
      this.bar(c, s.f[0], t, mode === 'demo');
      this.bar(c, s.f[1], t, mode !== '2p');
      const n = Math.ceil(s.clock / 60);
      text(c, String(n).padStart(2, '0'), 640, 56, 66, n < 11 ? '#ff1f4b' : '#fff', {
        al: 'center',
        skew: 0,
        w: 14,
      });
    }
    if (this.cut) this.cutin(c, t);
    for (const b of this.banners) {
      if (b.t < 0) continue;
      const k = b.t < 9 ? 3.2 - 2.2 * (1 - (1 - b.t / 9) ** 3) : 1 + b.t * 0.0012,
        o = b.life - b.t < 12 ? (b.life - b.t) / 12 : 1,
        j = b.t < 18 ? (18 - b.t) * 0.5 : 0;
      c.save();
      c.globalAlpha = o;
      c.translate(640 + (Math.random() - 0.5) * j, 300 + b.y + (Math.random() - 0.5) * j);
      c.scale(k, k);
      if (b.k) {
        c.globalAlpha = o * 0.9;
        text(c, b.k, 0, 0, b.size * 2.5, '#d4002c', {
          al: 'center',
          jp: true,
          skew: 0,
          ink: 'rgba(10,0,14,.65)',
          w: 14,
        });
        c.globalAlpha = o;
      }
      if (b.c === 'blood') drip(c, b.s, 0, 0, b.size, b.t);
      else text(c, b.s, 0, 0, b.size, b.c, { al: 'center', ink: '#0a0014' });
      c.restore();
    }
  }

  private cutin(c: C2, t: number) {
    const q = this.cut!,
      k = Math.min(1, q.t / 7),
      out = q.t > 52 ? (q.t - 52) / 10 : 0,
      d = q.side,
      e = 1 - (1 - k) ** 3,
      P = q.v.pal;
    c.save();
    c.translate(640 - d * (1 - e) * 1400 + d * out * out * 1600, 355);
    c.rotate(-0.09 * d);
    c.beginPath();
    c.moveTo(-820, -150);
    c.lineTo(820, -168);
    c.lineTo(820, 168);
    c.lineTo(-820, 150);
    c.closePath();
    c.save();
    c.shadowColor = P.glow2;
    c.shadowBlur = 40;
    c.fillStyle = '#fff';
    c.fill();
    c.restore();
    c.save();
    c.clip();
    const g = c.createLinearGradient(-700, 0, 700, 0);
    g.addColorStop(0, '#12001f');
    g.addColorStop(0.5, P.glow2);
    g.addColorStop(1, '#12001f');
    c.fillStyle = g;
    c.fillRect(-900, -200, 1800, 400);
    for (let i = 0; i < 46; i++) {
      const y = -170 + ((i * 53) % 340),
        x = ((i * 197 + t * (46 + (i % 5) * 14)) % 2000) - 1000;
      c.fillStyle = i % 3 ? 'rgba(255,255,255,.5)' : '#0a0014';
      c.fillRect(-x * d - 170, y, 340, 1 + (i % 4) * 2.2);
    }
    const ex = q.v.expr;
    q.v.expr = 'rage';
    q.v.drawHead(c, -d * (190 - q.t * 1.3), 12, 6.4 + q.t * 0.012, -0.06, d);
    q.v.expr = ex;
    text(c, CHARS[q.ch].kanji, d * 390, -8, 280, '#fff', {
      jp: true,
      al: 'center',
      ink: '#c0002a',
      w: 26,
      skew: 0,
    });
    c.restore();
    c.strokeStyle = '#fff';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(-820, -150);
    c.lineTo(820, -168);
    c.moveTo(-820, 150);
    c.lineTo(820, 168);
    c.stroke();
    text(c, CHARS[q.ch].ultra.name, d * 210, 128, 74, '#ffec3d', { al: 'center', ink: '#0a0014' });
    c.restore();
  }
}
