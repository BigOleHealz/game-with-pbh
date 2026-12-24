import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inside } from '../src/fx.ts';

const box = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
];

test('a cut through a body leaves every spot of it in exactly one piece', () => {
  // a jagged line that both pieces share, the other way around in the second
  const cut = Array.from({ length: 21 }, (_, i) => ({ x: 50 + (i % 2 ? 12 : -9), y: i * 5 })),
    left = inside([{ x: 0, y: 0 }, ...cut, { x: 0, y: 100 }]),
    right = inside([{ x: 100, y: 100 }, ...[...cut].reverse(), { x: 100, y: 0 }]);
  for (let y = 0; y < 100; y++)
    for (let x = 0; x < 100; x++) assert.equal(+left(x, y) + +right(x, y), 1, `${x},${y}`);
});

test('nothing outside of a piece belongs to it, in whatever order it is asked', () => {
  const within = inside(box);
  assert.deepEqual(
    [
      [50, 50],
      [-1, 50],
      [101, 50],
      [50, -1],
      [50, 101],
      [1, 99],
      [50, 50],
    ].map(([x, y]) => within(x, y)),
    [true, false, false, false, false, true, true],
  );
});
