// What the finishers share: ways to bleed, and pieces of people drawn in the hands of others.
import { Matrix4, type Vector3 } from 'three';
import type { Layer } from '../audio.ts';
import type { FighterView, Pressed } from '../fighterView.ts';
import type { Piece, PieceKind } from '../gore.ts';
import type { MoveId } from '../moves.ts';
import type { Atk, Pose } from '../poses.ts';
import type { C2, Pt } from '../rig.ts';
import type { Organ } from '../world/organs.ts';
import { shown, type Place } from '../shown.ts';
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

/** Pull a piece to a place (y is up), and let the rest of it hang. */
export function haul(p: Piece, to: Pt, z = 0) {
  const pull = (d: number) => Math.max(-26, Math.min(26, d * 0.22));
  p.rest = false;
  if (p.part) {
    const { limp } = p.part,
      s = limp.solids[0];
    limp.wake();
    // weightless enough for its joints to hold
    for (const q of limp.solids) q.v.multiplyScalar(0.94).setY(q.v.y + 0.3);
    s.v.set(pull(to.x - s.at.x), pull(to.y - s.at.y), pull(z - s.at.z));
    s.w.multiplyScalar(0.8);
  } else {
    p.vx = pull(to.x - p.x);
    p.vy = pull(-to.y - p.y) - 0.6;
    p.vz = pull(z - p.z);
    p.spin.multiplyScalar(0.8);
  }
}

/** An organ or a bone, held up in 3D. */
export function organ(c: C2, k: Organ, at: Place, s = 1, rot = 0) {
  shown.organ(c, k, at, s, rot);
}
/** Bare muscle, thickest between its joints. w is how wide it is. */
export function sinew(c: C2, pts: Place[], w: number) {
  shown.cord(c, pts, w / 2, true);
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
/** A loop of intestine, w wide. */
export function guts(c: C2, pts: Place[], w = 15) {
  shown.cord(c, pts, w / 2);
}

/** A severed head, held up by the hair or on the end of something, with a ragged neck. */
export function severed(c: C2, v: FighterView, at: Place, rot: number, size = 1, face = v.face) {
  if (v.look.actor) {
    // the real one
    v.headAt = shown.place(c, at, size, rot);
    v.headFace = face;
    return;
  }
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
  v.drawHead(c, 0, 0, 1, 0, face);
  c.restore();
}
/** Somebody who has been pressed flat, as a sheet that is somewhere else. Their hips are at `p`, in world units with y up.
 *  It is turned about its own middle first, then tipped, then turned. */
export const sheet = (
  p: Vector3,
  turn: { rx?: number; ry?: number; rz?: number },
  bend: Pressed['bend'],
): Pressed => ({
  at: new Matrix4()
    .makeTranslation(p)
    .multiply(new Matrix4().makeRotationY(turn.ry ?? 0))
    .multiply(new Matrix4().makeRotationX(turn.rx ?? 0))
    .multiply(new Matrix4().makeRotationZ(turn.rz ?? 0)),
  bend,
});
/** What is left where a head was. */
export function stump(c: C2, v: FighterView, s = 1) {
  // 3D bodies have one of their own
  if (v.look.actor) return;
  const { x, y } = neck(v),
    { chest, head } = v.j,
    a = Math.atan2(head.y - chest.y, head.x - chest.x) + Math.PI / 2;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, s);
  sinew(
    c,
    [
      { x: 0, y: 14, z: 0 },
      { x: 0, y: -5, z: 0 },
    ],
    34,
  );
  for (const [dx, z, turn] of [
    [-9, 8, 1.3],
    [10, 5, 1.9],
    [1, -9, 1.6],
  ])
    organ(c, 'strip', { x: dx, y: -5, z }, 0.42, turn);
  organ(c, 'vertebra', { x: 0, y: -9, z: 1 }, 0.62);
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
  sinew(c, all, 11 * s);
  all.forEach((p, i) => {
    const q = all[i + 1] ?? all[i - 1],
      turn = Math.atan2((q.y - p.y) * (i + 1 < n ? 1 : -1), (q.x - p.x) * (i + 1 < n ? 1 : -1));
    organ(c, 'vertebra', { ...p, z: 18 }, s * (1.15 - (i / n) * 0.5), turn - Math.PI / 2);
  });
  return all;
}
