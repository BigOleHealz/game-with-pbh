import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Joints } from '../src/rig.ts';
import { share, skin, trunk } from '../src/touch.ts';

const at = (x: number, y: number) => ({ x, y }),
  /** Upright at x = 100, one leg ahead of the other. */
  body = {
    head: at(100, -300), chest: at(100, -260), hip: at(100, -165),
    k1: at(80, -90), f1: at(70, -13), k2: at(120, -90), f2: at(150, -13),
  } as Joints;

test('a blow meets the skin on the side that it comes from, at its own height', () => {
  for (const y of [-300, -260, -210, -165]) {
    const left = skin(body, y, 0, 1), right = skin(body, y, 200, -1);
    assert.ok(left.x < 100 && left.x > 60, `${y}: ${left.x}`);
    assert.ok(right.x > 100 && right.x < 140, `${y}: ${right.x}`);
    assert.ok(Math.abs(left.y - y) < 2);
  }
});

test('a sweep finds the nearest leg, and nothing lands in the air above or below someone', () => {
  assert.ok(trunk(body, -40, 0).x < 85);
  assert.ok(trunk(body, -40, 220).x > 125);
  assert.equal(skin(body, -500, 0, 1).y, -300);
  assert.equal(skin(body, 90, 0, 1).y, -13);
});

test('someone folded over is hit where their body is now, and a small body is thinner', () => {
  const folded = { ...body, head: at(20, -215), chest: at(40, -230) };
  assert.ok(skin(folded, -220, -80, 1).x < 60);
  assert.ok(trunk(body, -260, 0, 0.5).r < trunk(body, -260, 0).r);
});

test('two bodies give way to each other, but only so far', () => {
  assert.deepEqual(share(0), { own: 0, theirs: 0 });
  for (const over of [10, 60, 400]) {
    const { own, theirs } = share(over);
    assert.ok(own < 0 && own >= -34 && theirs > 0 && theirs <= 26 && theirs - own <= over);
  }
  assert.ok(share(-30).own > 0 && share(-300).own <= 26);
});
