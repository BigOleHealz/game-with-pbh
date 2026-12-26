// Skin under loose clothes (src/world/covered.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferAttribute, BufferGeometry } from 'three';
import { dress, tuck } from '../src/world/covered.ts';

test('only skin well inside a sleeve is dressed', () => {
  const body = new BufferGeometry(),
    // a sleeve from .3 to .6 up around an arm, then the arm: well inside, near the hem, below it. Then a bare hip
    at = [0.3, 0.4, 0.5, 0.6, 0.45, 0.31, 0.1].map((y) => [0.3, y, 0]).concat([[0, 0.45, 0]]),
    parts = [8, 8, 8, 8, 7, 7, 7, 7];
  body.setAttribute('position', new BufferAttribute(new Float32Array(at.flat()), 3));
  body.setAttribute('_part', new BufferAttribute(new Float32Array(parts.flatMap((p) => [p, 0, 0])), 3));
  // the right half of the texture is skin
  body.setAttribute(
    'uv',
    new BufferAttribute(new Float32Array(parts.flatMap((p) => [p === 7 ? 0.75 : 0.25, 0.5])), 2),
  );
  const done = dress(
    body,
    (u, _, channel) => (channel === 0 && u > 0.5 ? 1 : 0),
    () => 0.2,
  );
  assert.equal(done, 1);
  assert.deepEqual(
    [4, 5, 6, 7].map((v) => body.attributes.uv.getX(v)),
    [0.25, 0.75, 0.75, 0.75],
  );
});

test('a shirt goes down behind the belt, and has no dents', () => {
  const body = new BufferGeometry(),
    // 5 by 5 points of shirt with a dent in the middle
    at = Array.from({ length: 25 }, (_, i) => [
      (i % 5) * 0.02,
      0.12 + Math.floor(i / 5) * 0.04,
      i === 12 ? 0.05 : 0.1,
    ]),
    index = Array.from({ length: 16 }, (_, q) => {
      const a = Math.floor(q / 4) * 5 + (q % 4);
      return [a, a + 1, a + 5, a + 1, a + 6, a + 5];
    });
  body.setAttribute('position', new BufferAttribute(new Float32Array(at.flat()), 3));
  body.setAttribute('normal', new BufferAttribute(new Float32Array(at.flatMap(() => [0, 0, 1])), 3));
  body.setAttribute('_part', new BufferAttribute(new Float32Array(at.flatMap(() => [7, 0, 0])), 3));
  body.setIndex(index.flat());
  assert.equal(tuck(body, 0.13), 5);
  const { position } = body.attributes;
  for (let v = 0; v < 5; v++) assert.ok(position.getY(v) < 0.11);
  assert.ok(Math.abs(position.getY(22) - 0.28) < 1e-6);
  assert.ok(position.getZ(12) > 0.09);
});
