import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Euler, Vector3 } from 'three';
import { BOSS, moveOf, ROSTER, SPECIALS } from '../src/moves.ts';
import { piglet } from '../src/piglet.ts';
import { pigLegShape, pigShape, pigWingShape } from '../src/world/piglets.ts';
import type { Placed } from '../src/world/props.ts';
import { solidShot } from '../src/world/shots.ts';

/** Where a point on a part ends up, with y up. */
const spot = (p: Placed, x: number, y: number, z: number) =>
  new Vector3(x, y, z)
    .multiply(new Vector3(...(p.s as [number, number, number])))
    .applyEuler(new Euler(p.rx, p.ry, p.rz))
    .add(new Vector3(p.x, -p.y, p.z));

test('nothing that anyone sends across the arena is a drawing', () => {
  for (const ch of [...ROSTER, BOSS])
    for (const mv of SPECIALS) if (moveOf(ch, mv).proj) assert.ok(solidShot({ ch, mv }), `${ch} ${mv}`);
});

test('a piglet looks where it runs, on its feet, with a wing on either side', () => {
  for (const dir of [1, -1])
    for (let t = 0; t < 40; t++) {
      const [body, ...rest] = piglet({ x: 100, y: 0, size: 1.1, dir, t }),
        legs = rest.filter((p) => p.id === 'pigLeg'),
        wings = rest.filter((p) => p.id === 'pigWing');
      assert.ok((spot(body, 57, 9, 0).x - 100) * dir > 50, 'the snout goes first');
      const feet = legs.map((p) => spot(p, 0, -23, 0).y);
      assert.equal(feet.length, 4);
      assert.ok(Math.min(...feet) > -6 && Math.min(...feet) < 22, `${Math.min(...feet)}`);
      const tips = wings.map((p) => spot(p, 0, 0, 38));
      assert.ok(tips[0].z > 20 && tips[1].z < -20);
      assert.ok(tips.every((q) => q.y > 30));
    }
});

test('its parts are closed, coloured shapes of the right size', () => {
  for (const [make, wide] of [
    [pigShape, 90],
    [pigLegShape, 12],
    [pigWingShape, 30],
  ] as const) {
    const g = make();
    g.computeBoundingBox();
    assert.ok(g.boundingBox!.getSize(new Vector3()).x > wide);
    assert.equal(g.attributes.color.count, g.attributes.position.count);
    // every edge has a triangle on both sides
    const edges = new Map<string, number>(),
      ix = g.index!.array;
    for (let i = 0; i < ix.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const [a, b] = [ix[i + k], ix[i + ((k + 1) % 3)]],
          key = a < b ? `${a} ${b}` : `${b} ${a}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    assert.ok([...edges.values()].every((n) => n % 2 === 0));
  }
});
