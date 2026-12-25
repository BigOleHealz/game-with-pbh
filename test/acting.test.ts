// How fighters move and feel: wind-ups, follow-through, weight and faces.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beatOf, FACES, looped, spring, strike, swung, wring, type Act } from '../src/acting.ts';
import type { Pose } from '../src/poses.ts';

const rest: Pose = [6, 0, 30, 80, -20, 60, -24, -50, 30, -10, 0, 90],
  wind: Pose = [-16, 0, -60, 20, 60, 90, -30, -50, 20, -10, 0, 90],
  hit: Pose = [36, 0, 90, 92, -50, 20, -44, -60, 60, 0, 0, 90],
  timing = { s: 12, a: 4, r: 20 };

test('a heavy blow coils back, snaps through just before contact, and carries on past', () => {
  const at = (t: number) => strike(t, timing, { wind, hit }, rest, true)!;
  assert.ok(at(9)[0][0] < wind[0], 'leans back further than the drawn wind-up');
  assert.ok(at(9)[1] < 0.5, 'and gets there gradually');
  assert.deepEqual(at(11)[0], hit, 'on its way a frame before contact');
  assert.ok(at(11)[1] >= 0.6);
  assert.deepEqual(at(12)[0], hit);
  assert.ok(at(17)[0][2] > hit[2], 'the arm swings on past the target');
  assert.equal(strike(12 + 4 + 15, timing, { wind, hit }, rest, true), null, 'then goes home');
});

test('nothing hangs still after contact: the elbow folds first, on an arc of its own', () => {
  for (const big of [true, false])
    for (let t = 17; t < 24; t++) {
      const [now] = strike(t, timing, { wind, hit }, rest, big)!, [next] = strike(t + 1, timing, { wind, hit }, rest, big)!;
      assert.ok(Math.abs(next[2] - now[2]) > 0.5 && Math.abs(next[3] - now[3]) > 0.1, `moves on frame ${t}`);
    }
  const guard = [12, -10, 14, -12] as const,
    at = (t: number) => swung(t, timing, { wind, hit }, [...guard], true);
  assert.ok(at(8)[0] > 40 && at(13)[0] < 10 && at(18)[0] > 25, 'out, in, and out again');
  assert.deepEqual(at(35), [...guard]);
  assert.deepEqual(at(13).slice(2), guard.slice(2), 'the other arm keeps its guard');
});

test('a light blow keeps its own poses', () => {
  assert.deepEqual(strike(3, timing, { wind, hit }, rest, false)![0], wind);
  assert.deepEqual(strike(13, timing, { wind, hit }, rest, false)![0], hit);
});

test('the body turns with the arms, and rests when they rest', () => {
  const still = wring(rest, rest);
  assert.equal(still.hips, 0);
  assert.equal(still.roll, 0);
  assert.ok(wring(wind, rest).chest < still.chest && wring(hit, rest).chest > still.chest);
  assert.ok(wring(wind, rest).hips < 0 && wring(hit, rest).hips > 0);
});

test('weight arrives late, swings a little past and settles', () => {
  for (const [stiff, keep] of [
    [0.75, 0.8],
    [0.55, 0.84],
    [0.24, 0.68],
    [0.16, 0.74],
    [0.12, 0.76],
  ]) {
    const o = { x: 0, v: 0 };
    let most = 0;
    for (let i = 0; i < 90; i++) {
      spring(o, 10, stiff, keep);
      most = Math.max(most, o.x);
    }
    assert.ok(Math.abs(o.x - 10) < 0.05, `settles at ${stiff}`);
    assert.ok(most > 10 && most < 20, `swings past at ${stiff}, but not wildly: ${most}`);
  }
});

test('performances run in order and loop from where they should', () => {
  const act: Act = [
    [10, rest, 0.2],
    [20, wind, 0.2],
    [30, hit, 0.2],
  ];
  assert.equal(beatOf(act, 5)?.[1], rest);
  assert.equal(beatOf(act, 25)?.[1], hit);
  assert.equal(beatOf(act, 40), undefined);
  assert.equal(looped(act, 31, 20)?.[1], wind, 'over again from the last 20 frames, not from the start');
});

test('every feeling shows, and a calm face is left as it was made', () => {
  assert.ok(Object.values(FACES.cool).every((v) => v === 0));
  for (const k of ['hurt', 'rage', 'smug', 'terror'] as const)
    assert.ok(Object.values(FACES[k]).filter((v) => Math.abs(v) > 0.2).length >= 2, k);
});
