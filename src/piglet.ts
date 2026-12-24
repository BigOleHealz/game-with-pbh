// The boss's congregation. Thrown at people, rained on people, and generally not consulted.
import { INK, type C2 } from './rig.ts';

/** One piglet with its feet at x, y, running (or falling, with its wings out) towards `dir`. */
export function piglet(c: C2, x: number, y: number, size: number, dir: number, t: number, falling = false) {
  c.save();
  c.translate(x, y);
  c.scale(size * dir, size);
  const run = Math.sin(t * 0.8),
    hop = falling ? 0 : Math.abs(run) * 9;
  c.translate(0, -hop);
  c.rotate(falling ? Math.sin(t * 0.3) * 0.5 : run * 0.1);
  c.lineJoin = c.lineCap = 'round';
  const blob = (p: Path2D, col: string, w = 6) => {
    c.strokeStyle = INK;
    c.lineWidth = w;
    c.stroke(p);
    c.fillStyle = col;
    c.fill(p);
  };
  const oval = (cx: number, cy: number, rx: number, ry: number, turn = 0) => {
    const p = new Path2D();
    p.ellipse(cx, cy, rx, ry, turn, 0, 7);
    return p;
  };
  // legs, going like mad
  for (const [i, lx] of [-22, -10, 12, 24].entries()) {
    const k = Math.sin(t * 0.8 + i * 1.7) * 14,
      p = new Path2D(`M${lx - 5},-22 L${lx - 4 + k},0 L${lx + 5 + k},0 L${lx + 6},-22 Z`);
    blob(p, i % 2 ? '#c8577f' : '#ff9dbe', 5);
  }
  c.strokeStyle = INK;
  c.lineWidth = 7;
  const tail = new Path2D('M-36,-42 q-14,-12 -4,-18 q10,-2 4,8 q-6,8 -18,-2');
  c.stroke(tail);
  c.strokeStyle = '#ff9dbe';
  c.lineWidth = 3;
  c.stroke(tail);
  blob(oval(-4, -38, 36, 24), '#ff9dbe', 7);
  c.fillStyle = '#ffc9dc';
  c.fill(oval(-6, -46, 24, 11));
  const flap = Math.sin(t * (falling ? 1.4 : 0.5)) * 0.6;
  c.save();
  c.translate(-8, -56);
  c.rotate(-0.5 + flap);
  blob(new Path2D('M0,4 Q-10,-26 -34,-30 Q-28,-18 -34,-14 Q-24,-8 -24,-2 Q-12,2 0,4 Z'), '#fff4e2', 5);
  c.restore();
  blob(oval(30, -50, 22, 20), '#ff9dbe', 7);
  blob(new Path2D('M18,-66 L14,-86 L32,-72 Z'), '#e06a92', 5);
  blob(oval(49, -46, 8, 10), '#ff7fa8', 5);
  c.fillStyle = INK;
  c.fill(oval(48, -49, 2, 3));
  c.fill(oval(52, -43, 2, 3));
  // it has seen what happens to pigs here
  blob(oval(34, -58, 7, 8), '#ffffff', 3);
  c.fillStyle = INK;
  c.fill(oval(36, -58, 2.4, 3));
  c.fill(oval(36, -38, 6, 5 + run * 2));
  c.restore();
}
