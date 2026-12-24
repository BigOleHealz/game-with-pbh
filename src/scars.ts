// Draws wounds on the 2D fighters: a ragged hole in the cloth, bruised skin, raw flesh, and what is inside.
import { clamp, hash, type C2, type Pt } from './rig.ts';
import { opened, type Inside, type Scar, type Wounds } from './wounds.ts';

/** Where the toll of the match shows, whatever was hit. */
const TOLL: (Omit<Scar, 'depth'> & { from: number; most: number })[] = [
  { part: 60, t: 0.15, off: 0.35, r: 0.3, slash: true, inside: 'skull', seed: 3, from: 0.15, most: 0.5 },
  { part: 40, t: 0.75, off: 0.1, r: 0.75, slash: true, inside: 'meat', seed: 11, from: 0.28, most: 0.55 },
  { part: 30, t: 0.55, off: 0.1, r: 0.7, slash: false, inside: 'meat', seed: 17, from: 0.36, most: 0.6 },
  { part: 51, t: 0.45, off: 0, r: 0.85, slash: false, inside: 'limb', seed: 23, from: 0.45, most: 1 },
  { part: 40, t: 0.62, off: -0.25, r: 0.8, slash: false, inside: 'ribs', seed: 29, from: 0.52, most: 1 },
  { part: 31, t: 0.4, off: 0, r: 0.85, slash: false, inside: 'limb', seed: 31, from: 0.62, most: 1 },
  { part: 60, t: 0.85, off: 0.1, r: 0.4, slash: false, inside: 'teeth', seed: 37, from: 0.7, most: 1 },
  { part: 50, t: 0.5, off: 0.1, r: 0.8, slash: false, inside: 'limb', seed: 41, from: 0.76, most: 0.9 },
];

const shapes = new Map<string, Path2D>();
/** A torn outline about 1 across. Slashes are long and thin. */
function rag(seed: number, slash: boolean) {
  const key = `${seed}${slash}`;
  let p = shapes.get(key);
  if (!p) {
    p = new Path2D();
    const n = 15;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        r = (i % 2 ? 0.76 : 1) * (0.8 + hash(seed + i * 3.3) * 0.35);
      p.lineTo(Math.cos(a) * r * (slash ? 1.7 : 1), Math.sin(a) * r * (slash ? 0.42 : 0.85));
    }
    p.closePath();
    if (shapes.size > 200) shapes.clear();
    shapes.set(key, p);
  }
  return p;
}

/** Everything open on one limb, which runs from a to b and is r wide. Call it clipped to that limb. */
export function drawScars(c: C2, w: Wounds, part: number, a: Pt, b: Pt, r: number, skin: string) {
  const on = part === 41 ? 40 : part, // the two drawn fighters number their bodies differently
    level = w.level,
    L = Math.hypot(b.x - a.x, b.y - a.y) || 1,
    ux = (b.x - a.x) / L,
    uy = (b.y - a.y) / L;
  const one = (s: Omit<Scar, 'depth'>, depth: number) => {
    const x = a.x + (b.x - a.x) * s.t - uy * s.off * r,
      y = a.y + (b.y - a.y) * s.t + ux * s.off * r,
      turn = Math.atan2(uy, ux) + (s.slash ? 0.5 + hash(s.seed) * 0.9 : 0);
    gash(c, x, y, r * s.r * (0.7 + depth * 0.45), turn, depth, s, skin);
  };
  for (const s of w.spots) {
    if (s.part !== on) continue;
    const x = a.x + ux * L * s.t - uy * s.off * r,
      y = a.y + uy * L * s.t + ux * s.off * r;
    c.save();
    c.translate(x, y);
    c.scale(s.r, s.r);
    c.fillStyle = '#5a000f';
    c.fill(rag(s.seed, false));
    // it runs down
    c.beginPath();
    c.moveTo(-0.45, 0);
    c.quadraticCurveTo(-0.1, 0.8, -0.12, 1.2 + hash(s.seed) * 2.4);
    c.lineTo(0.12, 1.2 + hash(s.seed) * 2.4);
    c.quadraticCurveTo(0.1, 0.8, 0.45, 0);
    c.fill();
    c.fillStyle = '#a3001d';
    c.scale(0.62, 0.62);
    c.fill(rag(s.seed, false));
    c.restore();
  }
  for (const s of w.scars) if (s.part === on) one(s, s.depth);
  for (const s of TOLL) {
    if (s.part !== on) continue;
    const d = opened(level, s.from, s.most);
    if (d) one(s, d);
  }
  if (on === 40 && w.belly)
    one({ part, t: 0.3, off: 0.15, r: 0.62, slash: false, inside: 'guts', seed: 53 }, w.belly);
}

/** `turn` points along the bone. */
function gash(
  c: C2,
  x: number,
  y: number,
  r: number,
  turn: number,
  depth: number,
  s: { seed: number; slash: boolean; inside: Inside },
  skin: string,
) {
  const p = rag(s.seed, s.slash),
    open = clamp((depth - 0.2) / 0.55);
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(r, r);
  const layer = (col: string, k: number, alpha = 1) => {
    c.save();
    c.scale(k, k);
    c.globalAlpha = alpha;
    c.fillStyle = col;
    c.fill(p);
    c.restore();
  };
  layer('#4a1248', 1.35, 0.35 + open * 0.2);
  if (depth > 0.2) {
    layer('#12030c', 1.12);
    layer(skin, 1);
  }
  if (open) {
    layer('#3a000e', 0.45 + open * 0.43);
    layer('#c2102c', 0.36 + open * 0.4);
    layer('#7c0a1e', 0.2 + open * 0.34);
  } else layer('#8a0a28', 0.5, 0.8);
  if (depth > 0.62) inside(c, s.inside, 0.5 + open * 0.25);
  c.restore();
}

/** One unit is the size of the wound. */
function inside(c: C2, what: Inside, k: number) {
  const stroke = (d: string, w: number, ink = true, col = '#f8ead2') => {
    const p = new Path2D(d);
    c.lineCap = 'round';
    if (ink) {
      c.strokeStyle = '#1a0008';
      c.lineWidth = w + 0.13;
      c.stroke(p);
    }
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke(p);
  };
  c.scale(k, k);
  if (what === 'limb') stroke('M-0.95,0.03 L-0.1,-0.04 M0.12,0.1 L0.95,0', 0.34);
  else if (what === 'ribs')
    for (const x of [-0.72, -0.24, 0.24, 0.72]) stroke(`M${x},-0.72 Q${x + 0.2},0 ${x - 0.06},0.72`, 0.2);
  else if (what === 'skull') stroke('M-0.4,0 L0.4,0.05', 0.7);
  else if (what === 'teeth')
    for (const y of [-0.24, 0.24])
      for (let i = -2; i <= 2; i++) stroke(`M${y * 1.4},${i * 0.34} l${y * 0.9},0`, 0.22);
  else if (what === 'guts')
    for (const [i, q] of [-0.5, 0, 0.5].entries())
      stroke(`M${q},-0.6 Q${q + (i % 2 ? 0.4 : -0.4)},0 ${q},0.6`, 0.36, true, '#ee8092');
}
