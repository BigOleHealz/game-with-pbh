import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bindKey, bindPad, defaults, parse, reset, settings } from '../src/settings.ts';

test('nothing saved, or nonsense, gives the defaults', () => {
  for (const bad of [null, '', 'no json', '7', 'null', '{"volume":{"master":99},"shake":"lots"}'])
    assert.deepEqual(parse(bad), defaults());
  assert.equal(parse(null, true).calm, true);
  assert.equal(parse(null, true).shake, 'reduced');
});

test('saved choices come back, and bad ones are dropped one by one', () => {
  const s = parse(
    JSON.stringify({
      volume: { master: 3, music: 0 },
      calm: true,
      rumble: 'off',
      quality: 'low',
      cpu: 'nightmare',
      keys: [{ lp: ['KeyV'], hp: ['Escape'] }],
      pads: [null, { su: [4], lp: [9] }],
      found: ['gozan', 7],
    }),
  );
  assert.deepEqual(s.found, ['gozan']);
  assert.deepEqual(s.volume, { master: 3, music: 0, effects: 10, voices: 10 });
  assert.deepEqual([s.calm, s.rumble, s.quality, s.cpu], [true, 'off', 'low', 'nightmare']);
  assert.equal(parse('{"cpu":"impossible"}').cpu, 'normal');
  assert.deepEqual([s.keys[0].lp, s.keys[0].hp], [['KeyV'], ['KeyG']]);
  assert.deepEqual([s.pads[1].su, s.pads[1].lp], [[4], [2]]);
});

test('a key that is taken changes places, across both halves of the keyboard', () => {
  reset();
  assert.ok(bindKey(0, 'lp', 'KeyJ'));
  assert.deepEqual([settings.keys[0].lp, settings.keys[1].lp], [['KeyJ'], ['KeyF']]);
  assert.equal(bindKey(0, 'lp', 'KeyP'), false);
  assert.deepEqual(settings.keys[0].lp, ['KeyJ']);
});

test('resetting the settings does not take away the secrets someone has found', () => {
  settings.found.push('vesna');
  reset();
  assert.deepEqual(settings.found, ['vesna']);
  settings.found.length = 0;
});

test('a button that is taken changes places, for that player only', () => {
  reset();
  assert.ok(bindPad(0, 'lp', 3));
  assert.deepEqual([settings.pads[0].lp, settings.pads[0].hp, settings.pads[1].hp], [[3], [2], [3]]);
  // the ultra has two buttons: taking one leaves it the other
  assert.ok(bindPad(0, 'lk', 7));
  assert.deepEqual([settings.pads[0].lk, settings.pads[0].su], [[7], [5]]);
  assert.equal(bindPad(0, 'lk', 9), false);
});
