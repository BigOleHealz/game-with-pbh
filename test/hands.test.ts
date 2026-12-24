import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closed, HANDS, mixed } from '../src/hands.ts';

test('every hand shape is complete and bends no joint further than a finger goes', () => {
  for (const [name, h] of Object.entries(HANDS)) {
    assert.equal(h.length, 26, name);
    h.slice(0, 12).forEach((v) => assert.ok(v >= -15 && v <= 110, `${name} bends ${v}`));
    h.slice(12, 16).forEach((v) => assert.ok(Math.abs(v) <= 25, `${name} spreads ${v}`));
    for (let i = 16; i < 25; i += 3) {
      const long = Math.hypot(h[i], h[i + 1], h[i + 2]);
      assert.ok(Math.abs(long - 1) < 0.06, `the thumb of ${name} points ${long} far`);
    }
    // neighbours lean apart, never through each other
    for (let i = 12; i < 15; i++) assert.ok(h[i] >= h[i + 1], name);
  }
});

test('a hand closes evenly from open to a fist', () => {
  assert.deepEqual(closed(0), [...HANDS.open]);
  closed(1).forEach((v, i) => assert.ok(Math.abs(v - HANDS.fist[i]) < 1e-9));
  mixed(HANDS.open, HANDS.fist, 0.5).forEach((v, i) =>
    assert.ok(Math.abs(v - (HANDS.open[i] + HANDS.fist[i]) / 2) < 1e-9),
  );
});
