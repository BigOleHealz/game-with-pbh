// Skin under loose clothes (src/world/covered.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferAttribute, BufferGeometry } from 'three';
import { dress, trim, tuck } from '../src/world/covered.ts';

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
  body.setIndex([4, 5, 6]);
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
  // a triangle that is partly dressed has no stripes, and the skin next to it keeps its own
  assert.deepEqual(
    [0, 1, 2].map((i) => body.attributes.uv.getX(body.index!.getX(i))),
    [0.25, 0.25, 0.25],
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

test('a hem is even, clean, and its lining is sewn on', () => {
  // a strip of hanging cloth 20 wide and 8 high, with a saw for an edge, and its lining just inside with another one
  const W = 20,
    at: number[] = [],
    parts: number[] = [],
    uvs: number[] = [],
    chains: number[] = [],
    index: number[] = [];
  for (const [part, z] of [
    [0, 0.2],
    [8, 0.196],
  ])
    for (let row = 0; row <= 8; row++)
      for (let x = 0; x <= W; x++) {
        const v = at.length / 3;
        at.push(x * 0.01, row * 0.01 - (row || x % 2 === (part ? 1 : 0) ? 0 : 0.004), z);
        parts.push(part, 0, 0);
        uvs.push(x / W, row / 8);
        chains.push(x % 2, 0, 0, 0);
        if (x < W && row < 8) index.push(v, v + 1, v + W + 1, v + 1, v + W + 2, v + W + 1);
      }
  const n = at.length / 3,
    body = new BufferGeometry(),
    set = (name: string, list: number[], size: number) =>
      body.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  set('position', at, 3);
  set('normal', Array.from({ length: n }, () => [0, 0, 1]).flat(), 3);
  set('uv', uvs, 2);
  set('_part', parts, 3);
  set('_shade', Array(n).fill(1), 1);
  set('_looseat', chains, 4);
  set('_looseby', Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4);
  set('skinIndex', Array(n * 4).fill(0), 4);
  set('skinWeight', Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4);
  body.setIndex(index);
  // black shreds along the bottom of the picture
  assert.ok(trim(body, (_, v) => (v < 0.1 ? 0 : 1)) > 0);
  const { position, uv, _looseat, _looseby, _part } = body.attributes,
    low = Array.from({ length: n }, (_, v) => v).filter((v) => at[v * 3 + 1] < 0.005),
    inner = low.filter((v) => position.getX(v) > 0.05 && position.getX(v) < 0.15),
    heights = inner.map((v) => position.getY(v));
  assert.ok(Math.max(...heights) - Math.min(...heights) < 0.0005, 'the edge is even');
  for (const v of inner) {
    if (_part.getX(v) === 8) assert.ok(Math.abs(position.getZ(v) - 0.2) < 1e-6, 'the lining is on the cloth');
    let odd = 0;
    for (let k = 0; k < 4; k++) if (_looseat.getComponent(v, k) === 1) odd += _looseby.getComponent(v, k);
    assert.ok(Math.abs(odd - 0.5) < 0.02, 'neighbours swing alike');
  }
  for (let i = 0; i < body.index!.count; i++) assert.ok(uv.getY(body.index!.getX(i)) >= 0.1, 'no shreds');
});
