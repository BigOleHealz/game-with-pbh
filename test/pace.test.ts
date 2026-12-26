import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pace } from '../src/pace.ts';

/** A screen of `hz` for some seconds, with pictures that take `cost` ms each. Says how often `smooth` changed. */
function run(p: Pace, hz: number, seconds: number, cost: number) {
  const beat = 1000 / hz,
    end = Math.round(seconds * hz);
  let ready = 0,
    last = 0,
    owed = 0,
    turns = 0,
    on = 0,
    asked = 0;
  for (let n = 1; n <= end; n++) {
    const now = n * beat;
    // the card is still busy, so the screen shows the last picture again
    if (ready > now + 0.01) continue;
    const was = p.smooth;
    p.mark(now - last);
    if (p.smooth !== was) turns++;
    asked++;
    if (p.smooth) on++;
    owed += now - last;
    last = now;
    if (p.smooth || owed > 1000 / 60 - 0.5) {
      ready = Math.max(ready, now - beat) + cost;
      owed = 0;
    }
  }
  return { turns, on: on / asked };
}

test('a computer that keeps up always gets the pictures in between', () => {
  for (const hz of [90, 120, 144]) {
    const p = new Pace();
    assert.deepEqual(run(p, hz, 20, 900 / hz), { turns: 0, on: 1 });
    assert.ok(Math.abs(p.beat - 1000 / hz) < 0.3, `${hz}: ${p.beat}`);
  }
});

test('a heavy scene settles on one picture for each tick, and rarely tries again', () => {
  const p = new Pace(),
    { turns, on } = run(p, 120, 60, 13);
  assert.ok(turns <= 16, `${turns}`);
  assert.ok(on < 0.05, `${on}`);
});

test('a fight that is just too heavy, on and off, rarely changes back and forth', () => {
  for (const mid of [7.8, 8.3, 8.8, 9.5]) {
    const p = new Pace();
    let turns = 0;
    // pieces of half a second, each a little heavier or lighter, as in the carnival
    for (let n = 0; n < 240; n++)
      turns += run(p, 120, 0.5, mid + 1.2 * Math.sin(n * 0.9) + 0.6 * Math.sin(n * 2.3)).turns;
    assert.ok(turns <= 16, `${mid}: ${turns} in two minutes`);
  }
});

test('it comes back when the scene gets lighter, and at once in a new one', () => {
  const p = new Pace();
  run(p, 120, 3, 13);
  run(p, 120, 5, 6);
  assert.equal(p.smooth, true);
  run(p, 120, 0.3, 13);
  assert.equal(p.smooth, false);
  p.reset();
  assert.equal(p.smooth, true);
});

test('one slow picture, or a page that was away, changes nothing', () => {
  const p = new Pace();
  for (let n = 0; n < 600; n++) p.mark(n % 40 ? 1000 / 120 : 25);
  p.mark(5000);
  assert.equal(p.smooth, true);
});
