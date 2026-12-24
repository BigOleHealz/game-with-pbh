// Draws the solid gore from gore.ts. Each organ is painted once, then reused as a picture.
import { KINDS, type Piece, type PieceKind, type Rope } from './gore.ts';
import type { Pt } from './rig.ts';
type C2 = CanvasRenderingContext2D;
const INK = '#1a0008';
const SIZE = 96; // world units across one picture
const RES = 3;

/** An inked shape: flat colour, a shadow along the bottom, wet highlights on top. */
function blob(c: C2, d: string, base: string, shade: string, shine: string, more = '') {
  const p = new Path2D(d);
  c.lineWidth = 5.5;
  c.strokeStyle = INK;
  c.stroke(p);
  c.fillStyle = shade;
  c.fill(p);
  c.save();
  c.clip(p);
  c.translate(-2.5, -4.5);
  c.fillStyle = base;
  c.fill(p);
  c.translate(2.5, 4.5);
  if (more) {
    c.lineWidth = 2;
    c.strokeStyle = shade;
    c.stroke(new Path2D(more));
  }
  c.translate(3, 5);
  c.lineWidth = 2.6;
  c.strokeStyle = shine;
  c.setLineDash([13, 9, 4, 400]);
  c.stroke(p);
  c.restore();
}
const tube = (c: C2, d: string, w: number, col: string, shine = '#ffb0b8') => {
  const p = new Path2D(d);
  for (const [k, q] of [
    [INK, w + 5],
    [col, w],
    [shine, w * 0.25],
  ] as const) {
    c.strokeStyle = k;
    c.lineWidth = q;
    c.stroke(p);
  }
};
const BONE = ['#f8ead2', '#c9a184', '#ffffff'] as const;

const ART: Record<Exclude<PieceKind, 'body'>, (c: C2) => void> = {
  stone: (c) => blob(c, 'M-15,4 L-9,-12 L6,-14 L16,-2 L11,11 L-6,13 Z', '#a58fb4', '#6f5a80', '#c9b6d6'),
  heart(c) {
    tube(c, 'M-4,-8 C-6,-18 2,-24 9,-19', 7, '#5a63b8', '#aab4ff');
    tube(c, 'M3,-9 L-9,-20', 6, '#d8203c');
    blob(
      c,
      'M2,17 C-20,6 -20,-14 -6,-13 C2,-20 20,-14 17,1 C15,9 9,14 2,17 Z',
      '#d01232',
      '#7a0826',
      '#ff96a2',
      'M-9,-8 C-2,-2 -4,6 2,14 M8,-10 C6,-2 10,2 6,9',
    );
  },
  liver: (c) =>
    blob(
      c,
      'M-27,-5 C-24,-18 -2,-15 10,-12 C24,-9 30,-1 25,5 C17,11 6,3 0,9 C-9,17 -29,11 -27,-5 Z',
      '#9a2438',
      '#560c24',
      '#ff8a90',
      'M3,-11 C0,-3 4,1 0,9',
    ),
  lung(c) {
    tube(c, 'M-6,-12 L-13,-23', 6, '#e9c9b4', '#fff');
    blob(
      c,
      'M-9,-15 C2,-19 16,-3 18,13 C15,20 2,14 -8,17 C-20,16 -20,-9 -9,-15 Z',
      '#f0808e',
      '#a83a58',
      '#ffdbe0',
      'M-8,-12 C-4,-2 2,2 6,12 M-4,-2 C-10,2 -12,6 -12,11 M0,3 C6,1 9,3 13,8',
    );
  },
  stomach(c) {
    tube(c, 'M-6,-9 C-6,-18 -14,-19 -18,-24', 7, '#e08a86');
    tube(c, 'M14,6 C22,8 25,2 29,6', 6, '#e08a86');
    blob(
      c,
      'M-10,-12 C2,-15 6,-4 16,1 C22,10 9,17 -5,15 C-21,12 -23,-8 -10,-12 Z',
      '#e8968c',
      '#a8465a',
      '#ffe2d8',
      'M-14,-2 C-10,4 -4,8 6,8 M-10,-8 C-6,0 2,4 11,4',
    );
  },
  kidney(c) {
    tube(c, 'M3,1 C12,1 14,9 21,7', 3.5, '#e8c24a', '#fff2b0');
    blob(
      c,
      'M-7,-11 C5,-14 11,-5 5,0 C11,6 4,14 -7,11 C-17,7 -17,-7 -7,-11 Z',
      '#a82a3c',
      '#5e1028',
      '#ff9aa0',
    );
  },
  brain: (c) =>
    blob(
      c,
      'M-20,3 C-25,-5 -18,-13 -11,-12 C-7,-19 4,-19 8,-14 C17,-16 24,-6 20,2 C21,10 11,13 6,10 C1,16 -8,14 -10,10 C-15,12 -20,9 -20,3 Z',
      '#f2a0a8',
      '#b04a68',
      '#fff0ee',
      'M-16,-3 C-10,-8 -8,0 -3,-5 C1,-10 4,-2 9,-7 C13,-9 16,-4 18,-2 M-15,5 C-10,1 -6,8 -1,3 C4,-1 6,6 12,2 M-4,-15 C-6,-10 0,-10 -1,-6 M3,9 C5,5 9,8 10,4',
    ),
  eye(c) {
    tube(c, 'M-7,1 C-16,6 -21,-3 -29,3', 4, '#d00028');
    blob(
      c,
      'M-10,0 A10,10 0 1 1 10,0 A10,10 0 1 1 -10,0 Z',
      '#fff6ee',
      '#e0a8a8',
      '#ffffff',
      'M-9,-2 L-3,-1 M-8,4 L-2,3',
    );
    for (const [x, r, k] of [
      [4, 5.2, '#ff2f5a'],
      [5, 2.6, '#000'],
      [3.4, 1.3, '#fff'],
    ] as const) {
      c.fillStyle = k;
      c.beginPath();
      c.arc(x, r === 1.3 ? -2 : 0, r, 0, 7);
      c.fill();
    }
  },
  meat(c) {
    blob(
      c,
      'M-17,-4 C-13,-15 -2,-9 4,-13 C13,-14 20,-4 15,4 C17,12 4,10 -2,13 C-12,14 -21,6 -17,-4 Z',
      '#c81e38',
      '#74081f',
      '#ff97a0',
      'M-11,-6 C-4,-3 2,-7 10,-5 M-12,2 C-4,5 4,1 12,3',
    );
    c.fillStyle = '#f7d9a4';
    c.fill(new Path2D('M-15,-5 C-11,-13 -3,-9 2,-11 C-3,-5 -9,-7 -15,-5 Z'));
  },
  strip: (c) =>
    blob(
      c,
      'M-28,-1 C-20,-9 -13,2 -4,-5 C5,-11 14,1 27,-5 C31,1 20,7 11,5 C2,3 -4,8 -13,6 C-20,4 -27,7 -28,-1 Z',
      '#d8344c',
      '#86122c',
      '#ffb4b8',
      'M-22,1 C-12,3 -6,-1 2,-2 C10,-2 16,2 23,-1',
    ),
  bone(c) {
    blob(
      c,
      'M-24,-4 C-33,-14 -18,-18 -16,-6 L9,-4 L15,-9 L14,-2 L20,1 L13,5 L-16,5 C-18,16 -33,12 -24,4 Z',
      ...BONE,
      'M-10,0 L4,0',
    );
    c.fillStyle = '#c8102e';
    c.fill(new Path2D('M8,-4 L15,-9 L14,-2 L20,1 L13,5 L7,5 C10,2 5,0 8,-4 Z'));
  },
  ribs(c) {
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const y = -17 + i * 9,
          w = (i === 0 ? 17 : 24) * s;
        tube(c, `M0,${y} C${w},${y - 7} ${w * 1.15},${y + 9} ${w * 0.55},${y + 12}`, 4.6, BONE[0], '#fff');
      }
    c.fillStyle = '#c8102e';
    c.fill(new Path2D('M-9,-12 C-2,-7 -5,2 -10,9 C-3,5 3,8 8,13 C4,3 9,-3 8,-12 C3,-7 -3,-8 -9,-12 Z'));
    blob(c, 'M-4,-21 L4,-21 L5,20 L0,25 L-5,20 Z', ...BONE);
  },
  spine(c) {
    tube(c, 'M-34,3 C-15,-7 12,8 34,-3', 6, '#c8203c');
    for (let i = 0; i < 7; i++) {
      const x = -29 + i * 9.7,
        y = -Math.sin(((x + 6) / 34) * 2.6) * 2.4;
      c.save();
      c.translate(x, y);
      blob(c, 'M-4,-5 L-1,-12 L2,-5 L5,-4 L4,5 L1,6 L-1,10 L-4,5 Z', ...BONE);
      c.restore();
    }
  },
  jaw(c) {
    blob(
      c,
      'M-20,-12 L-13,-13 C-13,1 -6,5 0,5 C6,5 13,1 13,-13 L20,-12 C21,6 10,15 0,15 C-10,15 -21,6 -20,-12 Z',
      ...BONE,
    );
    c.fillStyle = '#c8203c';
    c.fill(new Path2D('M-13,-6 C-11,3 -5,6 0,6 C5,6 11,3 13,-6 L10,-5 C8,0 4,2 0,2 C-4,2 -8,0 -10,-5 Z'));
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    for (let i = -3; i <= 3; i++) {
      const p = new Path2D(`M${i * 3.3 - 1.6},${2 - i * i * 0.6} l0,-6 l3.2,0 l0,6 Z`);
      c.fillStyle = '#fffbe8';
      c.fill(p);
      c.stroke(p);
    }
  },
  tooth: (c) => blob(c, 'M-4,-5 C-1,-7 2,-7 5,-5 L3,6 L1,1 L-2,6 Z', '#fffbe8', '#d8b89a', '#fff'),
};

const made = new Map<PieceKind, HTMLCanvasElement>();
/** The picture of an organ or bone, SIZE world units across with the piece in the middle. */
export function picture(k: Exclude<PieceKind, 'body'>): HTMLCanvasElement {
  let m = made.get(k);
  if (!m) {
    m = document.createElement('canvas');
    m.width = m.height = SIZE * RES;
    const c = m.getContext('2d')!;
    c.scale(RES, RES);
    c.translate(SIZE / 2, SIZE / 2);
    c.lineCap = c.lineJoin = 'round';
    ART[k](c);
    made.set(k, m);
  }
  return m;
}

/** Where on the sheet to draw something, given its place in the fight. */
export type Place = (q: Pt) => Pt;
const same: Place = (q) => q;

export function drawPiece(c: C2, p: Piece, place = same) {
  const { x, y } = place(p);
  c.save();
  if (p.sq) {
    // squash toward the floor, whichever way up it is
    const r = KINDS[p.kind].r * p.s;
    c.translate(x, y + r * p.sq);
    c.scale(1 + p.sq * 0.8, 1 - p.sq);
  } else c.translate(x, y);
  c.rotate(p.rot);
  c.scale(p.s, p.s);
  if (p.img) c.drawImage(p.img, -p.sx, -p.sy);
  else if (p.kind !== 'body') c.drawImage(picture(p.kind), -SIZE / 2, -SIZE / 2, SIZE, SIZE);
  c.restore();
}

/** The rope's line with its loops added: they pull straight as it stretches. */
function coils(r: Rope, place: Place): Pt[] {
  const n = r.p.length,
    at = r.p.map(place);
  return at.map((q, i) => {
    const a = at[Math.max(0, i - 1)],
      b = at[Math.min(n - 1, i + 1)],
      dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.hypot(dx, dy) || 1,
      slack = Math.max(0.15, Math.min(1, 2.3 - d / 17)),
      // no loop at the ends, where it is attached
      w = Math.sin(i * 1.45 + r.fl) * r.r * 1.7 * slack * Math.min(1, i / 2, (n - 1 - i) / 2);
    return { x: q.x - (dy / d) * w, y: q.y + (dx / d) * w * 0.8 };
  });
}

/** Bulging coils: overlapping beads along the rope, each layer painted in one go. */
export function drawRope(c: C2, r: Rope, place = same) {
  if (r.hidden) return;
  const p = coils(r, place),
    n = p.length,
    beads: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const q = p[i],
      m = p[i + 1];
    beads.push([q.x, q.y, r.r * (i % 2 ? 1.1 : 0.94)]);
    if (!m) break;
    // beads between, so it never comes apart when stretched
    const k = Math.min(4, Math.ceil(Math.hypot(m.x - q.x, m.y - q.y) / (r.r * 1.15)));
    for (let j = 1; j < k; j++)
      beads.push([q.x + ((m.x - q.x) * j) / k, q.y + ((m.y - q.y) * j) / k, r.r * 0.9]);
  }
  const layer = (col: string, grow: number, ox: number, oy: number, step = 1) => {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < beads.length; i += step) {
      const [x, y, b] = beads[i],
        a = b + grow;
      c.moveTo(x + ox + a, y + oy);
      c.arc(x + ox, y + oy, a, 0, 7);
    }
    c.fill();
  };
  layer(INK, 2.6, 0, 0);
  layer('#a83450', 0, 0, 0);
  layer('#ee8092', -2.2, -0.8, -1.4);
  layer('#ffdcdc', -r.r * 0.74, -1.8, -3, 3);
}
