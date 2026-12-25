import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color } from 'three';
import { solidShot } from '../src/world/shots.ts';
import { blaze, heave, STEP, Trail } from '../src/world/waves.ts';

const tint = new Color('#ff8a1f'),
  fire = { kind: 'fire', dir: 1, big: 1, tint } as const;

test('a wave opens the floor all along its way, whatever its speed', () => {
  for (const dir of [1, -1] as const) {
    const trail = new Trail(),
      wave = {};
    for (let t = 0; t < 20; t++) trail.run(wave, dir * t * 15, { ...fire, dir, born: t });
    const at = trail.vents.map((v) => v.x * dir);
    assert.equal(at[0], 0);
    at.slice(1).forEach((x, i) => assert.ok(Math.abs(x - at[i] - STEP.fire) < 1e-6));
    assert.ok(285 - at.at(-1)! < STEP.fire, 'up to where it is now');
  }
});

test('it bursts where it ends, and only once', () => {
  const trail = new Trail(),
    wave = {};
  trail.run(wave, 100, { ...fire, born: 3 });
  trail.stop([wave], 4);
  assert.equal(trail.vents.length, 1);
  trail.stop([], 5);
  assert.equal(trail.vents.length, 3);
  assert.ok(trail.vents.slice(1).every((v) => v.big > 1 && v.x > 100 && v.born === 5));
  trail.stop([], 6);
  assert.equal(trail.vents.length, 3);
});

test('the floor closes again, also when a new match starts its clock over', () => {
  const trail = new Trail();
  trail.run({}, 0, { ...fire, born: 500 });
  trail.prune(520);
  assert.equal(trail.vents.length, 1);
  trail.prune(600);
  assert.equal(trail.vents.length, 0);
  trail.run({}, 0, { ...fire, born: 500 });
  trail.prune(2);
  assert.equal(trail.vents.length, 0);
});

test('fire and stone come up fast and are gone in the end', () => {
  assert.ok(blaze(4) > 0.95 && heave(5) > 1);
  assert.ok(blaze(25) < 0.6 && heave(25) < 1);
  assert.equal(blaze(90), 0);
  assert.equal(heave(90), 0);
});

test('the two that run along the floor are solid', () => {
  for (const ch of ['gozan', 'stache'] as const) assert.ok(solidShot({ ch, mv: 'sp' }));
});
