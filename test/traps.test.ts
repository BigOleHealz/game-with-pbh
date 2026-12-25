import assert from 'node:assert/strict';
import { test } from 'node:test';
import { solidShot } from '../src/world/shots.ts';
import { jaws, pops } from '../src/world/traps.ts';

test('a bear trap opens until it is ready, and shuts at once', () => {
  let last = 0;
  for (let age = 0; age <= 18; age++) {
    const lean = jaws(age, 18, -1);
    assert.ok(lean > last);
    last = lean;
  }
  assert.equal(jaws(300, 18, -1), last, 'it waits like that');
  assert.ok(jaws(300, 18, 2) < 0.2);
  for (let i = 2; i < 60; i++) assert.ok(jaws(300, 18, i) > 0, 'the jaws never go through each other');
});

test('what is in the box hides, peeps out once it is ready, springs out, and goes back in', () => {
  for (let age = 0; age < 26; age++) assert.equal(pops(age, 26, -1), 0);
  for (let age = 40; age < 500; age++) {
    const out = pops(age, 26, -1);
    assert.ok(out > 0.14 && out < 0.2);
  }
  assert.ok(
    Math.max(...Array.from({ length: 8 }, (_, i) => pops(90, 26, i))) > 1,
    'further than it can stay',
  );
  assert.ok(Math.abs(pops(90, 26, 45) - 1) < 0.05);
  assert.equal(pops(90, 26, 62), 0);
});

test('traps are solid', () => {
  assert.ok(solidShot({ ch: 'dusty', mv: 'dsp' }));
  assert.ok(solidShot({ ch: 'folly', mv: 'dsp' }));
});
