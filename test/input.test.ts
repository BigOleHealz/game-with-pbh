import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { clearQueue, held, queueKey, queuePad, readPads, readPlayer, stick } from '../src/input.ts';
import { Seats } from '../src/seats.ts';

const seats = new Seats();
seats.duo = ['keys', 'keys'];
const frame = (...keys: string[]) => { readPads(); for (const k of keys) queueKey(k, seats, '2p'); };
const step = (i: 0 | 1 = 0) => readPlayer(seats, '2p', i, []);
const dirs = (x: number, y: number, was?: ReturnType<typeof stick>) =>
  Object.entries(stick(x, y, was)).filter(([, on]) => on).map(([k]) => k).join('');
const at = (deg: number, size = 1) => dirs(Math.cos((deg * Math.PI) / 180) * size, -Math.sin((deg * Math.PI) / 180) * size);

beforeEach(() => { clearQueue(); held.clear(); });

test('presses on separate frames between two steps all arrive, in order', () => {
  frame('KeyF'); frame('KeyR'); frame(); frame('KeyF');
  assert.deepEqual([step(), step(), step(), step()].map((i) => i.press), ['lp', 'sp', 'lp', null]);
});

test('of attacks pressed on the same frame the stronger wins, in any order and on any device', () => {
  const rank = [['KeyF', 2, 'lp'], ['KeyH', 0, 'lk'], ['KeyG', 3, 'hp'], ['KeyR', 1, 'sp'], ['KeyT', 5, 'su']] as const;
  for (const [n, weak] of rank.entries())
    for (const strong of rank.slice(n + 1)) {
      if (weak[2] === 'lp' && (strong[2] === 'hp' || strong[2] === 'lk')) continue; // together these lift or throw
      if (weak[2] === 'hp' && strong[2] === 'sp') continue; // and these power up a special
      for (const [a, b] of [[weak, strong], [strong, weak]]) {
        clearQueue();
        frame(a[0], b[0]);
        assert.deepEqual([step().press, step().press], [strong[2], null]);
        clearQueue();
        frame(); queuePad(a[1], 0, 0); queuePad(b[1], 0, 0);
        assert.deepEqual([step().press, step().press], [strong[2], null]);
      }
    }
});

test('both players pressing on the same frame do not affect each other', () => {
  frame('KeyF', 'KeyK');
  assert.deepEqual([step(0).press, step(1).press], ['lp', 'hp']);
});

test('a direction tapped and released between steps counts for exactly one step', () => {
  frame('KeyD'); queuePad(20, 0, 0);
  const { r, d, l } = step();
  assert.deepEqual([r, d, l, step().r], [true, true, false, false]);
});

test('nothing is stored while no player is fighting, or after a clear', () => {
  readPads(); queueKey('KeyF', seats, 'demo');
  assert.equal(step().press, null);
  frame('KeyF', 'KeyD'); clearQueue();
  assert.deepEqual([step().press, step().r], [null, false]);
});

test('stick: a round dead zone, all eight directions, and no hop when walking slightly upward', () => {
  assert.equal(at(0, 0.39), '');
  assert.deepEqual([0, 45, 90, 135, 180, 225, 270, 315].map((a) => at(a, 0.45)), ['r', 'ru', 'u', 'lu', 'l', 'ld', 'd', 'rd']);
  assert.deepEqual([at(25), at(35)], ['r', 'ru']);
  assert.deepEqual([at(-20), at(-25)], ['r', 'rd']);
});

test('stick: resting on the edge does not flicker', () => {
  const r = stick(0.41, 0);
  assert.equal(dirs(0.35, 0, r), 'r');
  assert.equal(dirs(0.29, 0, r), '');
  assert.equal(dirs(0.35, 0), '');
  assert.equal(dirs(-0.35, 0, r), '', 'a stick springing back past the centre is not a press');
  assert.equal(dirs(-0.45, 0, r), 'l');
});

test('light and heavy together, or a few frames apart, lift on either device', () => {
  for (const [a, b] of [['KeyF', 'KeyG'], ['KeyG', 'KeyF']]) {
    frame(a, b);
    assert.deepEqual([step().press, step().press], ['gr', null]);
    frame(a); frame(b); // both still waiting
    assert.deepEqual([step().press, step().press, step().press], [a === 'KeyF' ? 'lp' : 'hp', 'gr', null]);
    clearQueue();
    frame(a); // the first one already went to the fight
    assert.equal(step().press, a === 'KeyF' ? 'lp' : 'hp');
    frame(b);
    assert.equal(step().press, 'gr');
  }
  clearQueue();
  frame(); queuePad(2, 0, 1000); queuePad(3, 0, 1060);
  assert.equal(step().press, 'gr');
  frame(); queuePad(2, 0, 2000); frame(); queuePad(3, 0, 2200);
  assert.deepEqual([step().press, step().press], ['lp', 'hp']);
});

test('light and kick together, or a few frames apart, throw on either device', () => {
  for (const [a, b, first] of [['KeyF', 'KeyH', 'lp'], ['KeyH', 'KeyF', 'lk']]) {
    frame(a, b);
    assert.deepEqual([step().press, step().press], ['th', null]);
    frame(a); frame(b);
    assert.deepEqual([step().press, step().press, step().press], [first, 'th', null]);
    clearQueue();
  }
  frame(); queuePad(2, 0, 1000); queuePad(0, 0, 1060);
  assert.equal(step().press, 'th');
  frame(); queuePad(2, 0, 2000); frame(); queuePad(0, 0, 2100);
  assert.deepEqual([step().press, step().press], ['lp', 'lk'], 'slower than that is a combo');
  clearQueue(); // heavy and kick make nothing
  frame('KeyG', 'KeyH');
  assert.deepEqual([step().press, step().press], ['hp', null]);
});

test('heavy and special together are a powered-up special, in any order and on any device', () => {
  for (const [a, b] of [['KeyG', 'KeyR'], ['KeyR', 'KeyG']]) {
    clearQueue();
    frame(a, b);
    assert.deepEqual([step().press, step().press], ['ex', null]);
  }
  for (const [a, b] of [[3, 1], [1, 3]]) {
    clearQueue();
    frame(); queuePad(a, 0, 0); queuePad(b, 0, 0);
    assert.deepEqual([step().press, step().press], ['ex', null]);
    clearQueue();
    frame(); queuePad(a, 0, 0); frame(); queuePad(b, 0, 40);
    assert.equal([step().press, step().press][1], 'ex');
    clearQueue();
    frame(); queuePad(a, 0, 0); frame(); queuePad(b, 0, 200);
    assert.notEqual([step().press, step().press][1], 'ex');
  }
});
