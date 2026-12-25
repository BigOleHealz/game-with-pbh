import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fall, LIES, type Loose } from '../src/world/flying.ts';
import { solidShot } from '../src/world/shots.ts';
import { THROWN, type ThrownId } from '../src/world/thrown.ts';

const ids = Object.keys(THROWN) as ThrownId[];

test('every thrown thing is a closed-in shape about as big as what a hand can throw', () => {
  for (const id of ids) {
    const g = THROWN[id].shape();
    g.computeBoundingSphere();
    const { radius, center } = g.boundingSphere!;
    assert.ok(radius > 14 && radius < 60, `${id} ${radius}`);
    assert.ok(center.length() < 14, `${id} spins round its middle`);
    assert.ok(g.index!.count / 3 < 40000, `${id} has ${g.index!.count / 3} triangles`);
    for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v));
  }
});

test('what has hit someone falls, comes to rest on the floor and never goes through it', () => {
  for (const id of ids) {
    const q: Loose = { id, x: 0, y: 200, z: 30, vx: -4, vy: 7, spin: 0.3, turn: -5, t: 0, big: 1.45 },
      floor = THROWN[id].lies * q.big;
    while (q.t < LIES) {
      fall(q);
      assert.ok(q.y >= floor - 1e-9);
    }
    assert.equal(q.y, floor);
    assert.ok(Math.abs(q.vx) < 0.01, 'and lies still');
    assert.ok(Math.abs(Math.sin(q.turn)) < 0.01, 'the right way up, or upside down');
  }
});

test('a powered-up throw is the same thing', () => {
  assert.ok(solidShot({ ch: 'ace', mv: 'bsp' }));
  assert.ok(solidShot({ ch: 'folly', mv: 'sp' }));
  assert.ok(!solidShot({ ch: 'folly', mv: 'fsp' }));
});
