import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color, Vector3 } from 'three';
import type { Proj } from '../src/sim.ts';
import { crescent } from '../src/world/moon.ts';
import { solidShot } from '../src/world/shots.ts';
import { Slumber } from '../src/world/slumber.ts';
import type { Puff } from '../src/world/soft.ts';

test('the blade of light is thick in the middle and sharp at both ends', () => {
  const g = crescent();
  g.computeBoundingBox();
  const size = g.boundingBox!.getSize(new Vector3());
  assert.ok(size.y > 140 && size.x > 60 && size.z > 16);
  const p = g.attributes.position,
    row = 21,
    deep = (i: number) => {
      const z = Array.from({ length: row }, (_, j) => p.getZ(i * row + j));
      return Math.max(...z) - Math.min(...z);
    };
  assert.ok(deep(22) > 10);
  assert.ok(deep(0) < 0.01 && deep(44) < 0.01);
});

test('a yawn has a near and a far side, and thins out when it is over', () => {
  const s = new Slumber(),
    q = { x: 0, y: -210, vx: 4, dir: 1, t: 30 } as Proj,
    tint = new Color('#a080ff'),
    at = (there: Parameters<Slumber['update']>[0], t: number) => {
      const out: Puff[] = [];
      s.update(there, t, out);
      return out;
    },
    thick = (all: Puff[]) => all.reduce((sum, v) => sum + v.there, 0),
    whole = at([{ q, tint, big: 1 }], 1);
  assert.ok(Math.min(...whole.map((v) => v.z)) < -25 && Math.max(...whole.map((v) => v.z)) > 25);
  assert.ok(thick(at([], 10)) < thick(whole));
  assert.equal(at([], 60).length, 0);
});

test('every shot of the eight fighters is solid', () => {
  for (const [ch, mv] of [
    ['gozan', 'sp'],
    ['stache', 'sp'],
    ['vesna', 'sp'],
    ['snooze', 'bsp'],
  ] as const)
    assert.ok(solidShot({ ch, mv }));
});
