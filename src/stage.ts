// Parallax silhouettes standing in the blood lake. The sky itself lives in post.ts.
type C2 = CanvasRenderingContext2D;
const r = (n: number) => {
  const s = Math.sin(n * 91.7) * 4375.5;
  return s - Math.floor(s);
};

function torii(c: C2, x: number, w: number, h: number, col: string, lit: string) {
  c.fillStyle = col;
  const p = (d: [number, number][]) => {
    c.beginPath();
    d.forEach(([a, b]) => c.lineTo(x + a, -b));
    c.fill();
  };
  p([
    [-w * 0.4, 0],
    [-w * 0.33, h * 0.95],
    [-w * 0.26, h * 0.95],
    [-w * 0.29, 0],
  ]);
  p([
    [w * 0.4, 0],
    [w * 0.33, h * 0.95],
    [w * 0.26, h * 0.95],
    [w * 0.29, 0],
  ]);
  p([
    [-w * 0.43, h * 0.67],
    [w * 0.43, h * 0.67],
    [w * 0.43, h * 0.74],
    [-w * 0.43, h * 0.74],
  ]);
  c.beginPath();
  c.moveTo(x - w * 0.62, -h * 1.08);
  c.quadraticCurveTo(x, -h * 0.9, x + w * 0.62, -h * 1.08);
  c.lineTo(x + w * 0.57, -h * 0.95);
  c.quadraticCurveTo(x, -h * 0.82, x - w * 0.57, -h * 0.95);
  c.fill();
  c.strokeStyle = lit;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x - w * 0.62, -h * 1.08);
  c.quadraticCurveTo(x, -h * 0.9, x + w * 0.62, -h * 1.08);
  c.stroke();
}
function pagoda(c: C2, x: number, w: number, n: number, col: string, win: string, seed: number) {
  let y = 0;
  c.save();
  c.translate(x, 0);
  c.rotate((r(seed) - 0.5) * 0.12);
  for (let i = 0; i < n; i++) {
    const k = 1 - i / (n + 1.4),
      W = w * k,
      H = 62 * k + 16;
    c.fillStyle = col;
    c.fillRect(-W * 0.36, -y - H, W * 0.72, H + 2);
    c.beginPath();
    c.moveTo(-W * 0.72, -y - H - 12);
    c.quadraticCurveTo(-W * 0.35, -y - H + 6, 0, -y - H - 24 * k);
    c.quadraticCurveTo(W * 0.35, -y - H + 6, W * 0.72, -y - H - 12);
    c.lineTo(W * 0.4, -y - H + 8);
    c.lineTo(-W * 0.4, -y - H + 8);
    c.fill();
    c.fillStyle = win;
    for (let j = -1; j <= 1; j++)
      if (r(seed + i * 7 + j) > 0.35) c.fillRect(j * W * 0.2 - 5, -y - H * 0.62, 10, H * 0.32);
    y += H;
  }
  c.fillStyle = col;
  c.fillRect(-3, -y - 80, 6, 80);
  c.restore();
}

export class Stage {
  private far: HTMLCanvasElement;
  private mid: HTMLCanvasElement;
  constructor() {
    this.far = this.layer(2600, (c) => {
      for (let i = 0; i < 13; i++)
        pagoda(
          c,
          90 + i * 205 + r(i) * 80,
          110 + r(i + 5) * 80,
          3 + Math.floor(r(i + 9) * 4),
          '#1b0a3a',
          'rgba(255,90,140,.75)',
          i * 3,
        );
    });
    this.mid = this.layer(3200, (c) => {
      for (const [x, w, h] of [
        [420, 300, 330],
        [1080, 220, 250],
        [1620, 460, 430],
        [2230, 230, 270],
        [2800, 320, 340],
      ])
        torii(c, x, w, h, '#12041f', '#ff2f6a');
      c.strokeStyle = '#12041f';
      c.fillStyle = '#12041f'; // impaled skulls on poles
      for (let i = 0; i < 22; i++) {
        const x = 60 + i * 145 + r(i * 2) * 60,
          h = 60 + r(i * 3) * 110;
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + (r(i) - 0.5) * 24, -h);
        c.stroke();
        const X = x + (r(i) - 0.5) * 24;
        c.fillStyle = '#2a1238';
        c.beginPath();
        c.arc(X, -h - 8, 13, 0, 7);
        c.fill();
        c.fillRect(X - 7, -h, 14, 12);
        c.fillStyle = '#ff2f6a';
        c.beginPath();
        c.arc(X - 5, -h - 7, 3, 0, 7);
        c.arc(X + 5, -h - 7, 3, 0, 7);
        c.fill();
      }
    });
  }
  private layer(w: number, f: (c: C2) => void) {
    const k = document.createElement('canvas');
    k.width = w;
    k.height = 620;
    const c = k.getContext('2d')!;
    c.translate(0, 620);
    f(c);
    return k;
  }
  /** y=0 is the horizon line here. */
  draw(c: C2, camx: number, t: number) {
    for (const [im, p, s, y] of [
      [this.far, 0.18, 0.62, 0],
      [this.mid, 0.42, 0.8, 6],
    ] as const) {
      const x = (-im.width * s) / 2 - camx * p;
      c.drawImage(im, x, y - im.height * s, im.width * s, im.height * s);
      const g = c.createLinearGradient(0, -150, 0, 0);
      g.addColorStop(0, 'rgba(255,60,120,0)');
      g.addColorStop(1, p < 0.3 ? 'rgba(255,70,130,.5)' : 'rgba(190,20,80,.28)');
      c.fillStyle = g;
      c.fillRect(-1100, -150, 2200, 150);
      c.save();
      c.globalAlpha = 0.42;
      c.translate(0, y);
      c.scale(1, -0.34);
      c.drawImage(im, x + Math.sin(t * 0.04) * 2, -im.height * s, im.width * s, im.height * s);
      c.restore();
    }
  }
}
