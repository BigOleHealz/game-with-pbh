import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferAttribute, IcosahedronGeometry } from 'three';
import { comb, layDown } from '../src/world/comb.ts';
import { onHat } from '../src/world/strands.ts';

/** A round head with a lock that stands off the back of it. Below y = 0.8 it is skin. */
function head() {
  const g = new IcosahedronGeometry(0.09, 24),
    { position } = g.attributes,
    n = position.count;
  let tip = 0;
  for (let v = 0; v < n; v++) {
    const [x, y, z] = [position.getX(v), position.getY(v), position.getZ(v)],
      by = 0.025 * Math.exp(-(x * x + (y - 0.05) ** 2) / 0.00005) * (z < 0 ? 1 : 0);
    position.setXYZ(v, x, y + 0.8, z - by);
    if (position.getZ(v) < position.getZ(tip)) tip = v;
  }
  g.setAttribute('_part', new BufferAttribute(new Float32Array(n * 3), 3));
  // the test paints by height, so the texture is read at the place itself
  g.setAttribute(
    'uv',
    new BufferAttribute(
      Float32Array.from({ length: n * 2 }, (_, i) => (i % 2 ? position.getY(i >> 1) : 0)),
      2,
    ),
  );
  return { g, tip, was: Float32Array.from(position.array) };
}

test('a lock that stands off the head is drawn in, and the rest of the head stays as it is', () => {
  const { g, tip, was } = head(),
    combed = comb(g, (_, y, channel) => (channel === 1 && y > 0.8 ? 1 : 0), { brow: 0.7, chin: 0.6 }),
    { position } = g.attributes;
  assert.ok(combed.out[tip] > 0.9);
  assert.deepEqual([...position.array], [...was], 'the strands still have to grow on the old shape');
  combed.apply();
  const moved = (v: number) =>
    Math.hypot(...[0, 1, 2].map((k) => position.getComponent(v, k) - was[v * 3 + k]));
  assert.ok(moved(tip) > 0.01, `${moved(tip)}`);
  for (let v = 0; v < position.count; v++) {
    if (was[v * 3 + 1] <= 0.8) assert.equal(moved(v), 0);
    if (was[v * 3 + 2] > 0) assert.ok(moved(v) < 0.006, `${moved(v)}`);
  }
});

test('no hair grows on a hat, and the hair under it stays', () => {
  const brow = 0.77;
  assert.ok(onHat(0.78, 0, 0.9, brow));
  assert.ok(onHat(0.76, -0.12, 0.1, brow));
  assert.ok(!onHat(0.76, 0, 0.1, brow));
  assert.ok(!onHat(0.7, -0.1, -0.7, brow));
});

test('a horn is laid down on the head, near and far, and nothing else moves', () => {
  const { g, tip, was } = head(),
    far = g.clone(),
    { position, normal } = g.attributes;
  layDown([g, far], [0, 0.85, -0.075], (_, y, channel) => (channel === (y > 0.8 ? 1 : 0) ? 1 : 0));
  const out = (v: number) => Math.hypot(position.getX(v), position.getY(v) - 0.8, position.getZ(v)) - 0.09;
  assert.ok(out(tip) < 0.01, `${out(tip)}`);
  assert.deepEqual([...far.attributes.position.array], [...position.array]);
  for (let v = 0; v < position.count; v++) {
    const moved = Math.hypot(...[0, 1, 2].map((k) => position.getComponent(v, k) - was[v * 3 + k]));
    if (was[v * 3 + 1] <= 0.8 || was[v * 3 + 2] > 0) assert.equal(moved, 0);
    assert.ok(Math.abs(Math.hypot(normal.getX(v), normal.getY(v), normal.getZ(v)) - 1) < 1e-3);
  }
});
