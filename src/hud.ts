import { H, W } from './camera.ts';
import { CHARS, type Trait } from './moves.ts';
import { AMP, BREAKER, type Fighter, type Sim } from './sim.ts';
type C2 = CanvasRenderingContext2D;
const LAT = 'Impact,"Haettenschweiler","Arial Narrow Bold","Anton",sans-serif',
  JP = '"Hiragino Mincho ProN","Hiragino Mincho StdN","Yu Mincho","Noto Serif CJK JP",serif';

/** The colours of player 1 and player 2. */
export const P_COL = ['#ffec3d', '#36f0ff'];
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
  hunger: '#ff7ac0',
  swaps: '#4affc0',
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
/** Text with blood running off the bottom edge. It gets smaller if it would be wider than `max`. */
export function drip(
  c: C2,
  s: string,
  x: number,
  y: number,
  size: number,
  t: number,
  col = '#e0002d',
  max = Infinity,
) {
  c.save();
  c.font = `400 ${size}px ${LAT}`;
  let w = c.measureText(s).width;
  c.restore();
  if (w > max) [size, w] = [(size * max) / w, max];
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

/** Ticks into a knockout that blood starts to run down the picture, until it covers all of it, and into the next
 *  round until it has run off again. The fighters go back to their places behind it. */
export const CURTAIN = { from: 144, shut: 166, open: 3, gone: 27 };
/** Blood running down over everything between two rounds. */
export function curtain(c: C2, s: Sim) {
  const { from, shut, open, gone } = CURTAIN,
    next = s.drawn || s.f[s.winner].wins < 2;
  let [top, low] = [0, 0];
  if (s.phase === 'ko' && next) low = (s.pt - from) / (shut - from);
  else if (s.phase === 'intro' && (s.round > 1 || s.sudden)) [top, low] = [(s.pt - open) / (gone - open), 1];
  if (low <= 0 || top >= 1) return;
  const wide = 58,
    /** How far down it has come at x. It runs in fingers with round ends, and some are quicker than others. */
    at = (k: number, x: number) => {
      const i = Math.floor(x / wide),
        side = (x / wide - i) * 2 - 1,
        slow = (Math.abs(Math.sin(i * 12.9 + s.round * 3.1) * 437.5) % 1) * 260 * Math.min(1, k * 3);
      return -90 + (H + 360) * Math.max(0, k) ** 1.5 - slow + Math.sqrt(1 - side * side) * 44;
    },
    sheet = (up: number, down: number, fill: string | CanvasGradient) => {
      c.fillStyle = fill;
      c.beginPath();
      for (let x = 0; x <= W; x += 4) c.lineTo(x, top > 0 ? at(top, x) + up : -90);
      for (let x = W; x >= 0; x -= 4) c.lineTo(x, Math.max(at(low, x) + down, -90));
      c.fill();
    };
  c.save();
  sheet(-7, 7, '#12000a');
  sheet(0, 0, '#b3062a');
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#4e0012');
  g.addColorStop(1, '#8a0020');
  sheet(12, -12, g);
  c.restore();
}

/** What shows during a fight. The gore is the point of the game, so this is two slim bars per player, the
 *  round marks and the clock, all at the very edge, plus one small callout that is gone within a second. */
export class Hud {
  call: { s: string; t: number; life: number } | null = null;
  /** Flash a few words under the clock. Keep it for rounds, ultimates and kills. */
  say(s: string, life = MAX_CALL) {
    this.call = { s, t: 0, life: Math.min(life, MAX_CALL) };
  }
  /** `pace` is how many ticks of real time this tick takes, so slow motion doesn't hold a callout up. */
  update(pace = 1) {
    if (this.call && (this.call.t += pace) >= this.call.life) this.call = null;
  }

  private bar(c: C2, s: Sim, f: Fighter, t: number) {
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
      full = f.meter >= 100,
      out = s.breakable(f) && t % 8 < 5; // flickers while it can buy a way out of the combo
    c.fillStyle = '#0a0014';
    c.beginPath();
    c.moveTo(mx - 3 * d, my - 3);
    c.lineTo(mx + d * (mw + 7), my - 3);
    c.lineTo(mx + d * (mw + 2), my + 9);
    c.lineTo(mx - 3 * d, my + 9);
    c.closePath();
    c.fill();
    c.strokeStyle = out ? '#ffffff' : '#f7e9ff';
    c.lineWidth = out ? 4 : 1;
    c.stroke();
    const g = c.createLinearGradient(mx, 0, mx + d * mw, 0);
    if (full) for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${(t * 5 + i * 60) % 360} 100% 62%)`);
    else {
      g.addColorStop(0, '#5b1fff');
      g.addColorStop(1, '#36f0ff');
    }
    c.fillStyle = out ? '#ffffff' : g;
    const mm = (mw * f.meter) / 100;
    c.beginPath();
    c.moveTo(mx, my);
    c.lineTo(mx + d * (mm + 2), my);
    c.lineTo(mx + d * mm, my + 6);
    c.lineTo(mx, my + 6);
    c.fill();
    c.fillStyle = '#0a0014';
    for (let k = AMP; k < 99; k += AMP) c.fillRect(mx + (d * mw * k) / 100 - 1, my, 2, 6);
    // and at half, the price of a combo breaker
    c.fillStyle = f.meter >= BREAKER.cost ? '#ffffff' : 'rgba(255,255,255,.5)';
    c.fillRect(mx + (d * mw * BREAKER.cost) / 100 - 1.5, my + 3, 3, 3);
  }

  /** `endless` is for practice, where the clock never moves. */
  draw(c: C2, s: Sim, t: number, endless = false) {
    if (s.phase !== 'finisher' && s.phase !== 'end') {
      this.bar(c, s, s.f[0], t);
      this.bar(c, s, s.f[1], t);
      const n = Math.ceil(s.clock / 60);
      text(c, endless ? '∞' : String(n).padStart(2, '0'), 640, 20, 28, n < 11 ? '#ff1f4b' : '#fff', {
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
}
