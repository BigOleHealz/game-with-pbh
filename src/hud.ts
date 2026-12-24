import { CHARS, type Trait } from './moves.ts';
import type { FighterView } from './fighterView.ts';
import { AMP, type Fighter, type Sim } from './sim.ts';
type C2 = CanvasRenderingContext2D;
const LAT = 'Impact,"Haettenschweiler","Arial Narrow Bold","Anton",sans-serif',
  JP = '"Hiragino Mincho ProN","Hiragino Mincho StdN","Yu Mincho","Noto Serif CJK JP",serif';

/** Ticks a callout may stay: never more than a second. */
const MAX_CALL = 60;
/** The colour of a mark of what only one fighter has. */
const MARKS: Record<Trait['kind'], string> = {
  wounds: '#ff1f4b',
  plates: '#b9b2cc',
  ammo: '#ff9a3a',
  count: '#ffffff',
  temper: '#ff5a1f',
  drowsy: '#b48aff',
};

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

/** What shows during a fight. The gore is the point of the game, so this is two slim bars per player, the
 *  round marks and the clock, all at the very edge, plus one small callout that is gone within a second. */
export class Hud {
  call: { s: string; t: number; life: number } | null = null;
  cut: { v: FighterView; t: number; side: number } | null = null;
  /** Flash a few words under the clock. Keep it for rounds, ultimates and kills. */
  say(s: string, life = MAX_CALL) {
    this.call = { s, t: 0, life: Math.min(life, MAX_CALL) };
  }
  /** `pace` is how many ticks of real time this tick takes, so slow motion doesn't hold a callout up. */
  update(pace = 1) {
    if (this.call && (this.call.t += pace) >= this.call.life) this.call = null;
    if (this.cut && ++this.cut.t > 62) this.cut = null;
  }

  private bar(c: C2, f: Fighter, t: number) {
    const L = f.id === 0,
      W = 500,
      x0 = L ? 20 : 1260,
      d = L ? 1 : -1,
      y = 12,
      H = 10;
    const X = (k: number) => x0 + d * W * k,
      sl = 5 * d;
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
    quad(0, 1, 3);
    c.fill();
    c.strokeStyle = '#f7e9ff';
    c.lineWidth = 1;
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
      for (let i = 0; i <= 50; i++) c.lineTo(X(i / 50), y + 3 + Math.sin(i * 0.8 + t * 0.12));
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
        c.ellipse(xx, y + H + 4 + q * 14, 1.6, 3.5, 0, 0, 7);
        c.fill();
        c.globalAlpha = 1;
      }
    for (let i = 0; i < 2; i++) {
      const px = X(0.98 - i * 0.04),
        py = y + H + 13;
      c.fillStyle = f.wins > i ? '#ff1f4b' : '#1c0a26';
      c.strokeStyle = '#fff';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(px, py - 6);
      c.lineTo(px + 5, py);
      c.lineTo(px, py + 6);
      c.lineTo(px - 5, py);
      c.closePath();
      c.fill();
      c.stroke();
    }
    // marks of what only this fighter has
    const { kind, max } = CHARS[f.ch].trait;
    for (let i = 0; i < max; i++) {
      const on = f.pips > i;
      c.fillStyle = on ? MARKS[kind] : '#1c0a26';
      c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.5)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(X(0.86 - i * 0.035), y + H + 13, on && f.pips === max ? 5 + Math.sin(t * 0.25) : 4.5, 0, 7);
      c.fill();
      c.stroke();
    }
    // super meter, in thirds: each powers up a special
    const mx = x0,
      my = 704,
      mw = 300,
      full = f.meter >= 100;
    c.fillStyle = '#0a0014';
    c.beginPath();
    c.moveTo(mx - 3 * d, my - 3);
    c.lineTo(mx + d * (mw + 7), my - 3);
    c.lineTo(mx + d * (mw + 2), my + 9);
    c.lineTo(mx - 3 * d, my + 9);
    c.closePath();
    c.fill();
    c.strokeStyle = '#f7e9ff';
    c.lineWidth = 1;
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
    c.lineTo(mx + d * (mm + 2), my);
    c.lineTo(mx + d * mm, my + 6);
    c.lineTo(mx, my + 6);
    c.fill();
    c.fillStyle = '#0a0014';
    for (let k = AMP; k < 99; k += AMP) c.fillRect(mx + (d * mw * k) / 100 - 1, my, 2, 6);
  }

  draw(c: C2, s: Sim, t: number) {
    if (this.cut) this.cutin(c, t);
    if (s.phase !== 'finisher' && s.phase !== 'end') {
      this.bar(c, s.f[0], t);
      this.bar(c, s.f[1], t);
      const n = Math.ceil(s.clock / 60);
      text(c, String(n).padStart(2, '0'), 640, 20, 28, n < 11 ? '#ff1f4b' : '#fff', {
        al: 'center',
        skew: 0,
        w: 6,
      });
    }
    if (this.call) {
      const { s, t, life } = this.call;
      c.save();
      c.globalAlpha = Math.min(1, (life - t) / 10);
      text(c, s, 640, 66, 34 * (1 + 0.5 * Math.max(0, 1 - t / 6)), '#ff1f4b', { al: 'center', w: 7 });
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
    q.v.drawHead(c, -d * (40 - q.t * 1.3), 12, 6.4 + q.t * 0.012, -0.06, d);
    q.v.expr = ex;
    c.restore();
    c.strokeStyle = '#fff';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(-820, -150);
    c.lineTo(820, -168);
    c.moveTo(-820, 150);
    c.lineTo(820, 168);
    c.stroke();
    c.restore();
  }
}
