// Blood, sparks, manga lettering and dismemberment. The solid gore lives in gore.ts.
import type { FighterView } from './fighterView.ts';
import { Gore, INNARDS, type Anchor, type Piece } from './gore.ts';
import { drawPiece, drawRope, type Place } from './goreArt.ts';
import type { DiceStyle } from './moves.ts';
import type { Pt } from './rig.ts';
import type { StageDef } from './stages.ts';
type C2 = CanvasRenderingContext2D;
const R = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const INK = '#1a0008';
const MAX_DROPS = 620;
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
  k: 'spark' | 'mist' | 'ring' | 'splash' | 'petal' | 'slash' | 'guard';
  a: number;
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
export class Fx {
  drops: Drop[] = [];
  bits: Bit[] = [];
  lens: Lens[] = [];
  bursts: Burst[] = [];
  /** Told of every piece that hits the floor. main.ts gives it a sound. */
  landed: (p: Piece) => void = () => {};
  /** Organs, bones, severed parts and intestines. */
  gore = new Gore({
    stain: (x, fl, r) => this.splat(x, fl, r),
    drip: (x, y, vx, vy, fl) => {
      if (this.drops.length < MAX_DROPS) this.drops.push({ x, y, vx, vy, r: R(2, 6), fl, hi: false });
    },
    smack: (p) => {
      this.landed(p);
      if (p.wait === 0 && p.y < p.fl - 40) this.blood(p.x, p.y, Math.sign(p.vx) || 1, 6);
      else this.blood(p.x, p.fl - 6, 1, p.img ? 6 : 2, 0.45, 3);
    },
    settle: (p, r) => {
      // pressed into the floor picture, which outlives the round and costs nothing to keep
      const c = this.fc;
      c.save();
      c.lineCap = c.lineJoin = 'round';
      c.translate(this.reach, 6 + Math.max(0, 24 - (p ?? r)!.fl));
      if (r) drawRope(c, r);
      else if (p && !p.img) drawPiece(c, p);
      c.restore();
    },
  });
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
    this.splashes = stage.splash;
  }

  /** Between rounds, the blood and guts on the floor stay. `all` wipes those too. */
  clear(all = false) {
    this.gore.clear(all);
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
    for (let i = 0; i < n && this.drops.length < MAX_DROPS; i++) {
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
  /** `life` is how long it hangs in the air at most. */
  mist(x: number, y: number, n: number, s = 1, life = 55) {
    for (let i = 0; i < n; i++)
      this.bits.push({
        x: x + R(-30, 30),
        y: y + R(-30, 30),
        vx: R(-2, 2),
        vy: R(-2, 1),
        t: 0,
        life: R(0.45, 1) * life,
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
  /** A blocked hit: a curved plate of light on the side it came from. */
  guard(x: number, y: number, dir: number, r: number) {
    this.bits.push({
      x,
      y,
      vx: 0,
      vy: 0,
      t: 0,
      life: 12,
      r,
      c: '#8ff4ff',
      k: 'guard',
      a: dir < 0 ? 0 : Math.PI,
    });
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
      this.gore.add('stone', x + R(-35, 35), y - R(10, 100), R(-13, 13), -R(4, 17), {
        fl: R(6, 85),
        s: R(0.5, 1.7),
        bleed: 0,
      });
  }
  /** A carcass or a drum of guts bursts: all of its insides, `coils` of them still joined up. */
  butcher(x: number, y: number, coils: number) {
    for (const s of [1, -1]) {
      this.gutHit(x, y - 40, s, 6);
      this.gutSpill(x, y - 40, s, coils);
      this.blood(x, y - 40, s, 34, 0.9, 1.6);
      this.burst(x, y - 40, s, 220);
    }
    this.gore.add('ribs', x, y - 40, R(-6, 6), -R(9, 15), { s: 1.3 });
    this.mist(x, y - 50, 6, 1.2);
  }
  /** Someone has been squashed flat at x: eyes pop out, blood goes everywhere. */
  crush(x: number) {
    const { gore } = this;
    for (const s of [1, -1]) {
      gore.add('eye', x, -20, s * 5, -22, { s: 1.9 });
      gore.spill(x, -20, s, 9, 1.35);
      gore.rope(x, -16, 20, s * R(11, 16), -R(5, 9));
      gore.rope(x, -16, 14, s * R(5, 9), -R(9, 13));
    }
    gore.add('brain', x, -20, R(-3, 3), -19, { s: 1.4 });
    gore.add('jaw', x, -20, R(-7, 7), -15);
    for (let i = 0; i < 7; i++) gore.add('tooth', x, -20, R(-10, 10), -R(8, 20), { bleed: 0 });
    for (const d of [1, -1]) {
      this.blood(x, -20, d, 80, 1.2, 1.3);
      this.burst(x, -20, d, 380);
      this.burst(x, -40, d, 260);
    }
    for (let i = 0; i < 26; i++) this.splat(x + R(-170, 170), R(4, 60), R(14, 34));
    this.mist(x, -60, 14, 2);
    this.splatLens(11, 1.2);
    this.fountains.push({ x, y: -10, t: 45, dir: 0 });
  }
  /**
   * Solid gore for a hit. `g` is how gory the move is: light hits cost a scrap of meat,
   * heavy ones bring out teeth, bone and organs.
   */
  gutHit(x: number, y: number, dir: number, g: number) {
    if (g < 2) return;
    this.gore.spill(x, y, dir, Math.min(4, g >> 1), 0.75, ['meat', 'strip']);
    if (g > 2) this.gore.spill(x, y, dir, 1 + (g >> 2), 0.9, [pick(['tooth', 'bone', 'eye']), 'tooth']);
    if (g > 4) this.gore.spill(x, y, dir, g - 3, 0.95, [pick(INNARDS), pick(INNARDS), pick(INNARDS)]);
    if (g > 5) this.gore.rope(x, y, 13, dir * R(6, 11), -R(5, 9));
  }
  /** A belly opens: organs and a long coil or two pour out. */
  gutSpill(x: number, y: number, dir: number, coils: number) {
    this.gore.spill(x, y, dir, 4 + coils * 2, 0.7);
    for (let i = 0; i < coils; i++) this.gore.rope(x, y, 18, dir * R(2, 8), -R(2, 8));
  }
  /** Guts hang out of a living fighter until `gore.drop`. */
  hang(who: number, a: Anchor) {
    this.gore.hang(who, a);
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
  /** Blood on the camera. While the fight is `live` it stays small, brief and in the upper corners. */
  splatLens(n: number, big = 1, live = false) {
    for (let i = 0; i < n; i++)
      this.lens.push(
        live
          ? {
              x: pick([R(0, 110), R(1170, 1280)]),
              y: R(120, 250),
              r: R(14, 38),
              t: 120,
              drip: R(20, 70),
              seed: R(0, 99),
            }
          : {
              // the middle is where the gore is
              x: pick([R(0, 340), R(940, 1280)]),
              y: R(20, 520),
              r: R(14, 62) * big,
              t: 0,
              drip: R(20, 190),
              seed: R(0, 99),
            },
      );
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
    const { hip, chest, head } = v.j,
      at = (a: Pt, b: Pt, k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }),
      neck = at(chest, head, 0.3),
      /** A cut square across the line from a to b. */
      across = (o: Pt, a: Pt, b: Pt): [Pt, number] => [
        { x: (o.x - ctr.x) * S + W / 2, y: (o.y - ctr.y) * S + H / 2 },
        Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2 + R(-0.12, 0.12),
      ],
      beheaded = style === 'head' || style === 'pop';
    if (style === 'tear') cuts.push([{ x: (hip.x - ctr.x) * S + W / 2, y: H / 2 }, Math.PI / 2 + 0.12]);
    else if (style === 'waist') cuts.push(across(at(hip, chest, 0.35), hip, chest));
    else if (style === 'thirds')
      cuts.push(across(at(hip, chest, 0.3), hip, chest), across(neck, chest, head));
    // from the top of the head to between the legs
    else if (style === 'split')
      cuts.push([{ x: W / 2, y: H / 2 }, Math.atan2(head.y - hip.y, head.x - hip.x) + R(-0.05, 0.05)]);
    else if (beheaded) cuts.push(across(neck, chest, head));
    else if (style === 'cubes') {
      for (let i = 0; i < 7; i++) cuts.push([{ x: W / 2, y: H / 2 - 215 + i * 74 }, R(-0.07, 0.07)]);
      for (const x of [-34, 34]) cuts.push([{ x: W / 2 + x, y: H / 2 }, Math.PI / 2 + R(-0.06, 0.06)]);
    } else {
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
    const made: Piece[] = [];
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
      // getImageData moved this picture off the graphics card; a fresh copy is quicker to draw every frame
      const img = document.createElement('canvas');
      img.width = w;
      img.height = h;
      img.getContext('2d')!.drawImage(m, 0, 0);
      const wx = ctr.x + (x0 + sx - W / 2) / S,
        wy = ctr.y + (y0 + sy - H / 2) / S;
      const G = this.gore.add('body', wx, wy, 0, 0, {
        img,
        rot: 0,
        vr: 0,
        fl: R(6, 70),
        s: 1 / S,
        bleed: R(60, 130),
        sx,
        sy,
      });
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
      } else if (style === 'cubes') {
        // it holds together for a moment, and then the top slides off, and the next
        G.wait = 12 + Math.floor((wy - ctr.y + 200) * 0.11);
        G.vx = out * 0.9 + R(-1.5, 1.5);
        G.vy = -R(0, 3);
        G.vr = R(-0.07, 0.07);
      } else if (style === 'waist') {
        const top = Math.hypot(wx - chest.x, wy - chest.y) < Math.hypot(wx - hip.x, wy - hip.y);
        G.wait = top ? 0 : 44;
        G.vx = dir * (top ? 5 : 1);
        G.vy = top ? -9 : 0;
        G.vr = dir * (top ? 0.075 : -0.07);
        G.bleed = 190;
      } else if (style === 'thirds') {
        // three strikes, and each part goes its own way
        const part = Math.hypot(wx - head.x, wy - head.y) < 60 ? 2 : wy < (hip.y + chest.y) / 2 + 20 ? 1 : 0;
        G.vx = dir * [-3, 9, 5][part];
        G.vy = [-6, -15, -25][part];
        G.vr = dir * [-0.05, 0.11, 0.42][part];
        G.bleed = 190;
      } else if (style === 'split') {
        // it stands there for a moment, and then the halves peel apart
        const s = Math.sign(wx - ctr.x) || 1;
        G.wait = 26;
        G.vx = s * R(3, 4);
        G.vy = -R(2, 3);
        G.vr = s * 0.035;
        G.bleed = 190;
      } else if (beheaded) {
        const lying = Math.abs(chest.y - hip.y) < 50;
        if (Math.hypot(wx - head.x, wy - head.y) < 60) {
          if (style === 'pop') {
            this.gore.pieces.splice(this.gore.pieces.indexOf(G), 1);
            continue;
          }
          // out of the park
          G.vx = dir * 15;
          G.vy = -21;
          G.vr = dir * 0.38;
        } else if (!lying) {
          // the rest hasn't been told yet
          G.wait = 46;
          G.vr = dir * 0.068;
        }
        G.bleed = 190;
      } else {
        G.vx = out * 2 + R(-10, 10) + dir * 6;
        G.vy = -R(8, 21);
        G.vr = R(-0.3, 0.3);
      }
      made.push(G);
    }
    const { gore } = this,
      late = style === 'petals' ? 20 : style === 'cubes' ? 16 : style === 'split' ? 26 : 0,
      [a, b] = made;
    if ((style === 'tear' || style === 'waist' || style === 'split') && b)
      // the halves stay tied together by the guts until those snap
      for (let k = 0; k < 4; k++)
        gore.rope(ctr.x, ctr.y, 22 + k * 3, 0, 0, { a: () => a, b: () => b, fl: 24 + k * 16 });
    else if (!beheaded)
      for (let k = 0; k < 4; k++)
        gore.rope(ctr.x, ctr.y + R(-20, 20), 18 + k * 2, (k % 2 ? 1 : -1) * R(3, 12), -R(6, 15));
    if (beheaded) {
      this.behead(neck, style === 'pop', dir);
      return;
    }
    const kinds = [...INNARDS, 'brain', 'eye', 'eye', 'jaw'] as const,
      n = style === 'burst' ? 30 : 22;
    for (let i = 0; i < n; i++)
      gore.add(
        kinds[i % kinds.length],
        ctr.x + R(-20, 20),
        ctr.y + R(-60, 60),
        R(-10, 10) + (style === 'burst' ? dir * 5 : 0),
        -R(5, 20),
        { wait: late },
      );
    const boom = style === 'petals' || style === 'cubes' ? 110 : 200;
    this.blood(ctr.x, ctr.y, 1, boom / 2, 1.25, 2.4);
    this.blood(ctr.x, ctr.y, -1, boom / 2, 1.25, 2.4);
    // a clean cut shows for a moment before the blood does
    if (style !== 'cubes')
      for (const s of [1, -1, 1, -1]) this.burst(ctr.x, ctr.y + R(-60, 60), s, R(260, 420));
    this.mist(ctr.x, ctr.y, 16, 2);
    this.splatLens(style === 'petals' ? 6 : 13, 1.25);
    this.fountains.push({
      x: ctr.x,
      y: style === 'tear' ? ctr.y : -70,
      t: style === 'burst' ? 50 : style === 'waist' ? 70 : 105,
      dir: 0,
    });
  }

  /** Blood keeps coming out of here for t ticks, straight up or towards `dir`. */
  fountain(x: number, y: number, t: number, dir = 0) {
    this.fountains.push({ x, y, t, dir });
  }
  /** What comes out of a neck, and out of a head that has burst. */
  private behead({ x, y }: Pt, burst: boolean, dir: number) {
    const { gore } = this;
    if (burst) {
      gore.add('brain', x, y, dir * 3, -17, { s: 1.5 });
      gore.add('jaw', x, y, dir * 8, -13);
      for (const s of [1, -1]) {
        gore.add('eye', x, y, s * 7, -20, { s: 1.6 });
        gore.spill(x, y, s, 7, 1.2, ['meat', 'bone', 'strip', 'meat']);
      }
      for (let i = 0; i < 9; i++) gore.add('tooth', x, y, R(-11, 11), -R(6, 20), { bleed: 0 });
    } else {
      gore.add('spine', x, y, dir * 3, -11);
      gore.spill(x, y, dir, 5, 1, ['meat', 'strip', 'tooth']);
    }
    for (const s of [1, -1]) {
      this.blood(x, y, s, burst ? 90 : 55, 1.15, 2.2);
      this.burst(x, y, s, burst ? 380 : 260);
    }
    this.mist(x, y, 12, 1.6);
    this.splatLens(burst ? 11 : 7, 1.2);
    this.fountains.push({ x, y, t: 58, dir: 0 });
  }

  update() {
    this.bursts = this.bursts.filter((b) => ++b.t < b.life);
    for (const f of this.fountains) {
      f.t--;
      const k = 0.55 + 0.45 * Math.sin(f.t * 0.7);
      for (let i = 0; i < 4; i++)
        if (this.drops.length < MAX_DROPS)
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
    this.gore.update();
    this.lens = this.lens.filter((l) => ++l.t < 260);
  }

  drawFloor(c: C2) {
    c.globalAlpha = 0.85;
    c.drawImage(this.floor, -this.reach, -6);
    c.globalAlpha = 1;
  }

  /** `place` keeps what lies on the floor on its blood stains, wherever the camera is. */
  drawGibs(c: C2, place: Place) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const r of this.gore.ropes) if (r.who === undefined) drawRope(c, r, place);
    for (const p of this.gore.pieces) if (p.rest || p.img || p.kind === 'stone') drawPiece(c, p, place);
  }

  drawBlood(c: C2, place: Place) {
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
    // guts hanging from a fighter, and organs in the air, go in front so the blood can't hide them
    for (const r of this.gore.ropes) if (r.who !== undefined) drawRope(c, r, place);
    for (const p of this.gore.pieces)
      if (!p.rest && !p.img && p.kind !== 'stone' && p.wait === 0) drawPiece(c, p, place);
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
      } else if (b.k === 'guard') {
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = b.c;
        for (const [w, al, r] of [
          [22, 0.35, 1],
          [8, 1, 1],
          [4, 0.6, 1.25],
        ]) {
          c.globalAlpha = al * (1 - k);
          c.lineWidth = w * (1 - k * 0.6);
          c.beginPath();
          c.arc(b.x - Math.cos(b.a) * b.r, b.y, b.r * r * (1 + k * 0.25), b.a - 0.85, b.a + 0.85);
          c.stroke();
        }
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
