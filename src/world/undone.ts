// A 3D fighter who is in pieces, but whom the fight still moves: crushed under something, or on their feet without a
// head. The real figure is posed as always, and its pieces are shown in its place. Pieces that fly off are in
// ragdoll.ts.
import { Euler, Group, Matrix4, Vector3 } from 'three';
import type { Actor } from '../puppet.ts';
import { rand } from './materials.ts';
import type { PlanId } from './plans.ts';
import type { Remains } from './remains.ts';

type Bones = readonly { matrixWorld: Matrix4 }[];

export class Undone {
  readonly object = new Group();
  private plan?: PlanId;
  private remains?: Remains;

  /** Put the figure back together. */
  mend() {
    if (!this.remains) return;
    this.object.remove(this.remains.object);
    this.remains.dispose();
    this.remains = this.plan = undefined;
  }
  detail(near: boolean) {
    this.remains?.detail(near);
  }
  private cut(actor: Actor, plan: PlanId) {
    if (this.plan === plan) return this.remains!;
    this.mend();
    this.plan = plan;
    this.object.add((this.remains = actor.carve(plan)).object);
    return this.remains;
  }

  /** Pressed into the floor around `x`, with every bone in them broken. */
  crushed(actor: Actor, bones: Bones, x: number) {
    // nothing about it changes any more
    if (this.plan === 'burst crushed') return;
    const r = this.cut(actor, 'burst crushed'),
      lay = new Matrix4()
        .makeTranslation(x, 0, 150)
        .multiply(T.makeRotationX(-Math.PI / 2))
        .scale(new Vector3(1.12, 1, 1))
        .multiply(T.makeTranslation(-x, 0, 0)),
      mid = new Vector3(),
      { joints } = r.it;
    r.names.forEach((name, i) => {
      const own = r.chunks.filter((c) => c.part === i).sort((a, b) => b.share - a.share)[0];
      if (!own) return r.hide(i);
      const trunk = /^(ribs|hip)/.test(name),
        on = joints.indexOf(
          name === 'head' ? 'head' : trunk ? (name.startsWith('hip') ? 'pelvis' : 'chest') : joint(name),
        );
      mid
        .set(...own.mid)
        .applyMatrix4(bones[on].matrixWorld)
        .applyMatrix4(lay);
      const k = trunk ? 0.4 : name === 'head' ? 0.5 : 0.62,
        d = (n: number) => rand(i * 7.3 + n) - 0.5,
        // squeezed towards the floor, which pushes it outwards
        by = new Matrix4()
          .makeTranslation(x + (mid.x - x) * 1.16 + d(1) * 14, 0, 150 + (mid.z - 150) * 1.1 + d(2) * 14)
          .scale(new Vector3(1.14, k, 1.14))
          .multiply(T.makeRotationFromEuler(new Euler(d(3) * 0.3, d(4) * 0.5, d(5) * 0.3)))
          .multiply(new Matrix4().makeTranslation(-mid.x, trunk ? 22 - mid.y : 12 - mid.y, -mid.z))
          .multiply(lay);
      bones.forEach((b, j) => r.put(i, j, T.multiplyMatrices(by, b.matrixWorld)));
    });
  }

  /** Still standing, or not there at all, with the head somewhere else, or gone. */
  headless(actor: Actor, bones: Bones, head: Matrix4 | null, face: number, body: boolean) {
    const r = this.cut(actor, 'head torn'),
      { it } = r,
      top = it.joints.indexOf('head');
    r.names.forEach((name, i) => {
      if (name !== 'head') {
        if (body) bones.forEach((b, j) => r.put(i, j, b.matrixWorld));
        else r.hide(i);
        return;
      }
      if (!head) return r.hide(i);
      const was = bones[top].matrixWorld,
        s = was.getMaxScaleOnAxis(),
        at = new Matrix4()
          .copy(head)
          .multiply(T.makeRotationY(face * 0.5))
          .scale(new Vector3(s, s, s))
          .multiply(T.makeTranslation(0, -(it.brow + it.chin) / 2 - 0.02, -it.rest.head.z - 0.03)),
        // the face goes on doing whatever it did
        move = new Matrix4().multiplyMatrices(at, was.clone().invert());
      bones.forEach((b, j) =>
        r.put(i, j, /^(jaw|eye|lid)/.test(it.joints[j]) ? T.multiplyMatrices(move, b.matrixWorld) : at),
      );
    });
  }
}
const T = new Matrix4();
/** The joint that a limb of the crushing plan hangs from: armL is the upper arm, for one. */
const joint = (part: string) => (part.startsWith('arm') ? `u${part}` : part).split(' ')[0];
