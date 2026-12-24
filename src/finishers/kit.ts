// What the finishers share: ways to bleed, and pieces of people drawn in the hands of others.
import type { Layer } from '../audio.ts';
import type { FighterView } from '../fighterView.ts';
import type { PieceKind } from '../gore.ts';
import { picture } from '../goreArt.ts';
import type { MoveId } from '../moves.ts';
import type { Atk, Pose } from '../poses.ts';
import type { C2, Pt } from '../rig.ts';
import { between, type Cue, type Cut } from '../ultimates/show.ts';

export type Cues = Cut['act']['cues'];
export type Attacks = Record<MoveId, Atk>;
export type Poses = Record<string, Pose>;

/** The same thing on several frames. i counts them. */
export const times = (at: number[], go: (q: Cue, i: number) => void): Cues =>
  at.map((n, i) => [n, (q) => go(q, i)]);
/** 0 until `from`, 1 after `to`, and smooth in between. */
export const ramp = (n: number, from: number, to: number) => {
  const k = Math.min(1, Math.max(0, (n - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
export const neck = (v: FighterView): Pt => between(v.j.chest, v.j.head, 0.3);

const WET: Layer[] = [
  ['stretch', 0.6],
  ['squish', 0.7],
];
/** Bone and meat giving way at a point, with a sound of its own. k is how badly, from 0 to 1. */
export function give(
  q: Cue,
  at: Pt,
  k: number,
  layers: Layer[] = WET,
  kinds: PieceKind[] = ['meat', 'strip'],
) {
  q.blow('flesh', 0.15 + k * 0.4, layers, at);
  // a few at a time, since this is often seen from close by
  if (k > 0.4)
    q.fx.gore.spill(at.x, at.y, Math.random() < 0.5 ? 1 : -1, Math.round(k * 2), 0.6 + k * 0.5, kinds);
}
/** The blow that does it: everything at once, out of one point. */
export function erupt(q: Cue, at: Pt, k = 1) {
  for (const s of [1, -1]) {
    q.fx.blood(at.x, at.y, s, Math.round(60 * k), 1.15, 2.2);
    q.fx.burst(at.x, at.y, s, 280 * k);
  }
  q.fx.mist(at.x, at.y, Math.round(12 * k), 1.6);
  q.fx.splatLens(Math.round(5 * k), 1.1);
  q.wave(at, 1.6 * k);
  q.shake(30 * k);
}
/** Something heavy meets the floor. */
export function thump(q: Cue, x: number, k: number) {
  q.fx.splash(x, Math.round(16 + k * 34), 1.2 + k * 0.6);
  q.fx.gore.jolt(x, 180 + k * 260, 6 + k * 11);
  q.shake(8 + k * 20);
}

/** An organ or a bone, as in the gore that flies about. */
export function organ(c: C2, k: Exclude<PieceKind, 'body'>, at: Pt, s = 1, rot = 0) {
  c.save();
  c.translate(at.x, at.y);
  c.rotate(rot);
  c.scale(s, s);
  c.drawImage(picture(k), -48, -48, 96, 96);
  c.restore();
}
/** An inked shape, wet inside. */
export function wound(c: C2, p: Path2D, fill: string) {
  c.lineJoin = 'round';
  c.strokeStyle = '#1a0008';
  c.lineWidth = 9;
  c.stroke(p);
  c.fillStyle = fill;
  c.fill(p);
}
/** A thick inked line with a highlight. */
export function gutLine(c: C2, p: Path2D, w: number, colour = '#d8566c', shine = '#ffc2c8') {
  c.lineCap = c.lineJoin = 'round';
  for (const [col, l] of [
    ['#1a0008', w + 6],
    [colour, w],
    [shine, w * 0.28],
  ] as const) {
    c.strokeStyle = col;
    c.lineWidth = l;
    c.stroke(p);
  }
}
/** A loop of intestine, bulging along its length. */
export function guts(c: C2, pts: Pt[], w = 15) {
  c.save();
  for (const [col, r, oy] of [
    ['#1a0008', w / 2 + 3, 0],
    ['#b8405a', w / 2, 0],
    ['#ee8092', w / 2 - 2.4, -1.4],
    ['#ffdcdc', w * 0.13, -3],
  ] as const) {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i],
        b = pts[i + 1],
        n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (w * 0.55)));
      for (let k = 0; k < n; k++) {
        const p = between(a, b, k / n),
          q = r * (1 + 0.13 * Math.sin((i * n + k) * 1.35));
        c.moveTo(p.x + q, p.y + oy);
        c.arc(p.x, p.y + oy, q, 0, 7);
      }
    }
    c.fill();
  }
  c.restore();
}

/** A severed head, held up by the hair or on the end of something, with a ragged neck. */
export function severed(c: C2, v: FighterView, at: Pt, rot: number, size = 1, face = v.face) {
  const s = v.look.headScale * size;
  c.save();
  c.translate(at.x, at.y);
  c.rotate(rot);
  c.scale(s, s);
  // what the neck was attached to
  c.fillStyle = '#1a0008';
  c.fill(new Path2D('M-17,16 L17,16 L15,40 L8,33 L3,46 L-4,35 L-10,43 L-15,32 Z'));
  c.fillStyle = '#c4122e';
  c.fill(new Path2D('M-14,16 L14,16 L12,34 L7,29 L3,40 L-4,31 L-9,38 L-12,29 Z'));
  if (v.look.actor) {
    // a model's portrait has shoulders too
    c.beginPath();
    c.ellipse(0, -4, 36, 37, 0, 0, 7);
    c.clip();
  }
  v.drawHead(c, 0, 0, 1, 0, face);
  c.restore();
}
/** What is left where a head was. */
export function stump(c: C2, v: FighterView, s = 1) {
  const { x, y } = neck(v),
    { chest, head } = v.j,
    a = Math.atan2(head.y - chest.y, head.x - chest.x) + Math.PI / 2;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, s);
  for (const [col, d] of [
    ['#1a0008', 'M-23,9 L-20,-7 L-13,-2 L-7,-13 L0,-4 L7,-14 L13,-3 L20,-9 L23,9 Z'],
    ['#a80f2a', 'M-19,8 L-17,-3 L-12,2 L-7,-8 L0,0 L7,-9 L12,1 L17,-4 L19,8 Z'],
    ['#ff5f74', 'M-12,6 L-7,-3 L0,3 L7,-4 L12,6 Z'],
    ['#f3e2c4', 'M-5,6 L-6,-9 L-1,-6 L2,-11 L6,-7 L5,6 Z'],
  ]) {
    c.fillStyle = col;
    c.fill(new Path2D(d));
  }
  c.restore();
}
/** A backbone hanging from a point, swinging. Returns its bones from top to bottom. */
export function backbone(c: C2, from: Pt, angle: number, n: number, sway: number, s = 1): Pt[] {
  const all: Pt[] = [];
  let { x, y } = from,
    a = angle;
  for (let i = 0; i < n; i++) {
    all.push({ x, y });
    a += sway * (0.4 + i / n);
    x += Math.sin(a) * 13 * s;
    y += Math.cos(a) * 13 * s;
  }
  const line = new Path2D();
  all.forEach((p) => line.lineTo(p.x, p.y));
  gutLine(c, line, 8 * s, '#c4122e', '#ff7a8c');
  all.forEach((p, i) => {
    const q = all[i + 1] ?? all[i - 1],
      turn = Math.atan2((q.y - p.y) * (i + 1 < n ? 1 : -1), (q.x - p.x) * (i + 1 < n ? 1 : -1)),
      k = s * (1.15 - (i / n) * 0.5);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(turn - Math.PI / 2);
    c.scale(k, k);
    c.fillStyle = '#1a0008';
    c.fill(new Path2D('M-10,-7 L10,-7 L19,-3 L18,4 L9,8 L-9,8 L-18,4 L-19,-3 Z'));
    c.fillStyle = i % 4 === 3 ? '#e8b0a0' : '#f8ead2';
    c.fill(new Path2D('M-8,-4 L8,-4 L15,-1 L14,2 L7,5 L-7,5 L-14,2 L-15,-1 Z'));
    c.restore();
  });
  return all;
}
