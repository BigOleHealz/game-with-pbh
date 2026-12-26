import assert from 'node:assert/strict';
import { test } from 'node:test';
import { solids, TRIPS, type TripId } from '../src/trips.ts';
import { BROUGHT } from '../src/world/brought.ts';

const ids = Object.keys(TRIPS) as TripId[];

test('what stands in the world of an ultimate is well behind the fighters', () => {
  for (const id of ids)
    for (const t of [0, 77, 5000])
      for (const p of solids(id, 1, t, t ? 1 : 0)) {
        assert.ok(p.id in BROUGHT, `${id} has a ${p.id}`);
        assert.ok(p.z! < -200, `${p.id} in ${id} is at ${p.z}`);
      }
});

test('it rises out of the floor as the world opens, and is gone with it', () => {
  for (const id of ids) {
    assert.deepEqual(solids(id, 0, 0, 0), []);
    const [half, open] = [0.7, 1].map((gone) => solids(id, gone, 0, 0));
    half.forEach((p, i) => assert.ok(p.y > open[i].y, id));
  }
});

test('every world says what the sky and the ground are', () => {
  for (const id of ids) {
    assert.match(TRIPS[id].glsl, /vec3 sky\(vec2 \w+\)/, id);
    assert.match(TRIPS[id].glsl, /vec4 ground\(vec2 \w+\)/, id);
  }
});
