import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Seats } from '../src/seats.ts';

const xbox = (index: number, id = 'Xbox') => ({ index, id });
const both = () => { const s = new Seats(); s.claim(xbox(0)); s.claim(xbox(1)); return s; };

test('controllers are seated in the order they join, once each', () => {
  const s = new Seats();
  assert.equal(s.claim(xbox(2)), 0);
  assert.equal(s.claim(xbox(2)), 0);
  assert.equal(s.claim(xbox(0)), 1);
  assert.equal(s.claim(xbox(1)), -1);
  assert.deepEqual([s.player('2p', 2), s.player('2p', 0), s.player('2p', 1)], [0, 1, -1]);
});

test('losing controller 1 leaves controller 2 as player 2', () => {
  const s = both();
  s.sync([1]);
  assert.deepEqual(s.missing('2p'), [0]);
  assert.equal(s.player('2p', 1), 1);
  assert.equal(s.padOf('2p', 0), -1);
  assert.equal(s.padOf('2p', 1), 1);
});

test('a returning controller gets its seat back in any slot, but only by claiming it', () => {
  const s = both();
  s.sync([1]);
  s.sync([0, 1]);
  assert.deepEqual(s.missing('2p'), [0]);
  assert.equal(s.claim(xbox(3)), 0);
  assert.deepEqual(s.missing('2p'), []);
  assert.equal(s.player('2p', 3), 0);
});

test('with both lost, player 1 reclaims first unless the controllers can be told apart', () => {
  const s = both();
  s.sync([]);
  assert.deepEqual(s.missing('2p'), [0, 1]);
  assert.equal(s.claim(xbox(0)), 0);
  assert.equal(s.claim(xbox(1)), 1);

  const t = new Seats();
  t.claim(xbox(0, 'Xbox'));
  t.claim(xbox(1, 'Elite'));
  t.sync([]);
  assert.equal(t.claim(xbox(0, 'Elite')), 1);
  assert.equal(t.claim(xbox(1, 'Xbox')), 0);
});

test('a drop and reconnect between two frames still counts as lost', () => {
  const s = both();
  s.drop(1);
  s.sync([0, 1]);
  assert.deepEqual(s.missing('2p'), [1]);
});

test('the keyboard splits between two players, and is whole against a controller', () => {
  const s = new Seats();
  s.duo = ['keys', 'keys'];
  assert.deepEqual([s.keySeat(0), s.keySeat(1)], [0, 1]);
  s.freeKeys();
  s.claim(xbox(0));
  assert.deepEqual([s.keySeat(0), s.keySeat(1)], [1, 1]);
  s.duo[1] = 'keys';
  s.sync([]); // the other player's keys must not slip into the lost seat
  assert.deepEqual([s.keySeat(0), s.keySeat(1)], [1, 1]);
  s.keysForLost('2p');
  assert.deepEqual(s.duo, ['keys', 'keys']);
  assert.deepEqual([both().keySeat(0), both().keySeat(1)], [-1, -1]);
});

test('a solo fight follows one controller and leaves the two-player seats alone', () => {
  const s = both();
  s.takeSolo(xbox(1));
  assert.deepEqual([s.player('1p', 0), s.player('1p', 1)], [-1, 0]);
  assert.deepEqual([s.padOf('1p', 0), s.padOf('1p', 1)], [1, -1]);
  s.sync([0]);
  assert.deepEqual(s.missing('1p'), [0]);
  s.keysForLost('1p');
  s.keysForLost('1p');
  assert.deepEqual(s.missing('1p'), []);
  assert.equal(s.player('2p', 0), 0);
  assert.deepEqual([s.missing('demo'), s.player('demo', 0), s.padOf('demo', 0)], [[], -1, -1]);
});
