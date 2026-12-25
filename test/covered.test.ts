// Skin under loose clothes (src/world/covered.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferAttribute, BufferGeometry } from 'three';
import { dress } from '../src/world/covered.ts';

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
