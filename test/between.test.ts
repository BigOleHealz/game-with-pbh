import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Mesh, PerspectiveCamera, Quaternion, Scene, Vector3 } from 'three';
import { Between, mix } from '../src/world/between.ts';

const Z = new Vector3(0, 0, 1);
const turned = (a: number, at = new Vector3()) =>
  new Matrix4().compose(at, new Quaternion().setFromAxisAngle(Z, a), new Vector3(1, 1, 1));
const near = (a: Vector3, x: number, y: number, z = 0) =>
  assert.ok(a.distanceTo(new Vector3(x, y, z)) < 0.01, `${a.toArray()} is not ${[x, y, z]}`);

test('a limb goes round its joint, and keeps its length', () => {
  const a = turned(0),
    b = turned(Math.PI / 2),
    out = new Matrix4();
  // the joint is at (10, 0), and stays where it is
  const rest = [10, 0, 0];
  const about = (m: Matrix4) =>
    new Matrix4().makeTranslation(10, 0, 0).multiply(m).multiply(new Matrix4().makeTranslation(-10, 0, 0));
  mix(out.elements, 0, about(a).elements, 0, about(b).elements, 0, 0.5, rest);
  near(new Vector3(10, 0, 0).applyMatrix4(out), 10, 0);
  near(new Vector3(20, 0, 0).applyMatrix4(out), 10 + 10 * Math.SQRT1_2, 10 * Math.SQRT1_2);
});

test('all of the way is exactly where the rules have it', () => {
  const a = turned(0.3, new Vector3(1, 2, 3)),
    b = turned(1.1, new Vector3(4, 5, 6)),
    out = new Matrix4();
  mix(out.elements, 0, a.elements, 0, b.elements, 0, 1);
  assert.deepEqual(out.elements, b.elements);
});

test('something squashed flat still ends up between the two', () => {
  const a = new Matrix4().makeScale(1, 0.001, 1),
    b = new Matrix4().makeScale(3, 0.001, 1).setPosition(4, 0, 0),
    out = new Matrix4();
  mix(out.elements, 0, a.elements, 0, b.elements, 0, 0.5);
  near(new Vector3(1, 0, 0).applyMatrix4(out), 4, 0);
});

/** A thing that goes from one place to another in a tick. Says where it is half of the way, and after. */
function step(from: number, to: number, still = false) {
  const scene = new Scene(),
    lens = new PerspectiveCamera(),
    thing = new Mesh(),
    b = new Between();
  thing.userData.still = still;
  scene.add(thing);
  const at = (x: number) => {
    thing.position.x = x;
    scene.updateMatrixWorld();
    lens.updateMatrixWorld();
    return b.keep(scene, lens);
  };
  at(from);
  const joined = at(to);
  b.put(0.5, lens);
  const half = thing.matrixWorld.elements[12];
  b.settle();
  return { joined, half, after: thing.matrixWorld.elements[12] };
}

test('things are shown on their way, and put back before the next tick', () => {
  assert.deepEqual(step(0, 20), { joined: true, half: 10, after: 20 });
});

test('what jumps to another place, or is marked as still, is never shown in between', () => {
  assert.equal(step(0, 500).half, 500);
  assert.equal(step(0, 20, true).half, 20);
});

test('another shot is not joined to the one before', () => {
  const scene = new Scene(),
    lens = new PerspectiveCamera(),
    b = new Between(),
    look = (x: number, turn = 0) => {
      lens.position.x = x;
      lens.rotation.y = turn;
      lens.updateMatrixWorld();
      return b.keep(scene, lens);
    };
  look(0);
  assert.equal(look(30), true);
  assert.equal(look(400), false);
  assert.equal(look(410, 1), false);
  assert.equal(look(420, 1.05), true);
});
