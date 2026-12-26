import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Vector3, type BufferAttribute } from 'three';
import { Splashes } from '../src/world/blood.ts';
import type { Shared } from '../src/world/materials.ts';

/** A wall of `n` by `n` squares that faces left, and blood to throw at it. */
function wall(n: number) {
  const root = new Group(),
    face = new Mesh(new PlaneGeometry(400, 400, n, n).rotateY(-Math.PI / 2), new MeshStandardMaterial()),
    on = new Splashes({ time: { value: 0 } } as Shared);
  root.add(face);
  const hit = (size: number, dir = 1, body = false) =>
      on.splat(root, new Vector3(0, 0, 0), new Vector3(dir, 0, 0), size, body),
    coat = (k = 0) => (face.children[k] as Mesh).geometry.attributes.position as BufferAttribute;
  return { on, hit, coat, face };
}

/** How many triangles are in use. */
const worn = (q: BufferAttribute) =>
  Array.from({ length: q.count }, (_, i) => q.getY(i)).filter((y) => y !== 0).length / 3;

test('a smashed body bloodies all of a finely made wall that it reaches, and only sides that face it', () => {
  const w = wall(60);
  assert.equal(w.hit(170, -1, true), false);
  assert.equal(w.face.children.length, 0);
  assert.equal(w.hit(170, 1, true), true);
  // two triangles in each square of 400 / 60: 5200 in reach, and the splash is about half of that
  const laid = worn(w.coat());
  assert.ok(laid > 2400 && laid < 3400, `${laid} triangles`);
});

test('drops have little room, and never take the place of what a body left', () => {
  const w = wall(60);
  w.hit(170, 1, true);
  const before = w.coat().array.slice();
  for (let i = 0; i < 40; i++) w.hit(60);
  assert.deepEqual(w.coat().array, before);
  assert.equal(w.coat(1).count, 1100 * 3);
});

test('new blood takes the place of the oldest when there is no more room, and can be wiped off', () => {
  const w = wall(8);
  for (let i = 0; i < 40; i++) w.hit(300, 1, i % 2 > 0);
  assert.equal(w.face.children.length, 2);
  for (const k of [0, 1])
    for (const { start, count } of w.coat(k).updateRanges)
      assert.ok(start >= 0 && count >= 0 && start + count <= w.coat(k).array.length);
  w.on.wipe();
  assert.equal(w.face.children.length, 0);
});

test('blood lands on glass, and not on what is behind it', () => {
  const w = wall(8),
    pane = new Mesh(new PlaneGeometry(400, 400), new ShaderMaterial());
  // the glass is drawn from behind, so its own shape faces the wrong way
  pane.geometry.rotateY(Math.PI / 2);
  w.face.parent!.add(pane);
  w.face.userData.dry = true;
  assert.equal(w.hit(60), false);
  pane.userData.wet = w.face.geometry;
  assert.equal(w.hit(60), true);
  assert.equal(w.face.children.length, 0);
  assert.equal(pane.children.length, 1);
});
