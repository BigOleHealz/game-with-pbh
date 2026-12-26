import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { dangle, NODES, shred, SLACK } from '../src/world/shreds.ts';

const up = new Vector3(0, 1, 0),
  out = new Vector3(1, 0, 0);

test('a shred hangs from where it is held, and comes to rest', () => {
  for (let seed = 0; seed < 20; seed++) {
    const at = new Vector3(0, 90, 0),
      s = shred(at, out, 20, seed);
    for (let t = 0; t < 400; t++) dangle(s, at, out);
    assert.ok(s.p[0].distanceTo(at) < 1e-6);
    assert.ok(s.p[NODES - 1].y < at.y - s.seg, 'it hangs down');
    assert.ok(s.still > SLACK, 'nothing moves any more');
    for (let i = 1; i < NODES; i++)
      assert.ok(s.p[i].distanceTo(s.p[i - 1]) < s.seg * 1.4, 'it hardly stretches');
  }
});

test('a shred lies on the floor, and keeps up with whatever it is on', () => {
  const at = new Vector3(0, 4, 0),
    s = shred(at, up, 24, 3);
  for (let t = 0; t < 200; t++) {
    dangle(s, at, out);
    for (const p of s.p.slice(2)) assert.ok(p.y >= s.r - 1e-6);
  }
  at.x += 500;
  dangle(s, at, out);
  for (const p of s.p) assert.ok(Math.abs(p.x - 500) < s.seg * NODES * 1.5);
});
