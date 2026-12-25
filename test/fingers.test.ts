import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { chart, type Digit } from '../src/world/fingers.ts';

const LONG = 0.09,
  THICK = 0.01;

/** Five round fingers beside each other that hang down, with an edge sticking out of the second. */
function hand() {
  const at: number[] = [],
    normal: number[] = [],
    bone: number[] = [],
    part: number[] = [],
    digits: Digit[] = [];
  let edge = -1;
  for (let d = 0; d < 5; d++) {
    const x = d * 0.03,
      down = (k: number) => new Vector3(x, (-LONG * k) / 3, 0);
    digits.push({
      joints: [down(0), down(1), down(2), down(3)],
      back: new Vector3(0, 0, 1),
      bones: [1, 2, 3].map((k) => d * 3 + k),
    });
    for (let i = 0; i <= 45; i++)
      for (let j = 0; j < 24; j++) {
        const a = (j / 24) * Math.PI * 2;
        at.push(x + Math.sin(a) * THICK, (-LONG * i) / 45, Math.cos(a) * THICK);
        normal.push(Math.sin(a), 0, Math.cos(a));
        bone.push(d * 3 + 1 + Math.min(2, Math.floor(i / 15)), 0, 0, 0);
        part.push(0, 0, 0);
      }
    if (d === 1) {
      edge = at.length / 3;
      at.push(x + THICK * 1.8, -LONG * 0.6, 0);
      normal.push(1, 0, 0);
      bone.push(d * 3 + 2, 0, 0, 0);
      part.push(6, 0, 0);
    }
  }
  const g = new BufferGeometry(),
    set = (name: string, list: number[], n: number) =>
      g.setAttribute(name, new BufferAttribute(new Float32Array(list), n));
  set('position', at, 3);
  set('normal', normal, 3);
  set('_part', part, 3);
  set('skinIndex', bone, 4);
  set(
    'skinWeight',
    bone.map((_, i) => (i % 4 ? 0 : 1)),
    4,
  );
  chart(g, digits, 0);
  return { g, edge, at };
}

test('every point of a finger knows how far along and how far round it is', () => {
  const { position, _part } = hand().g.attributes;
  for (let v = 0; v < 46 * 24; v++) {
    const along = 1 + (-position.getY(v) / LONG) * 3,
      round = Math.abs(Math.atan2(position.getX(v), position.getZ(v))) / Math.PI;
    assert.ok(Math.abs(_part.getY(v) - along) < 0.02, `along ${_part.getY(v)} ${along}`);
    assert.ok(Math.abs(_part.getZ(v) - round) < 0.06, `round ${_part.getZ(v)} ${round}`);
  }
});

test('an edge left over from cutting fingers apart is laid against the finger', () => {
  const { g, edge, at } = hand(),
    out = g.attributes.position.getX(edge) - 0.03;
  assert.ok(at[edge * 3] - 0.03 > THICK * 1.7);
  assert.ok(out < THICK * 1.35 && out > THICK * 0.8, `${out}`);
});
