import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Gore, INNARDS, KINDS, MAX_PIECES, MAX_ROPES } from '../src/gore.ts';

const make = () => {
  const settled: string[] = [];
  const gore = new Gore({ stain() {}, drip() {}, smack() {}, settle: (p) => settled.push(p ? p.kind : 'rope') });
  const run = (n: number) => { for (let i = 0; i < n; i++) gore.update(); };
  return { gore, settled, run };
};

test('spilled innards land and stay on the floor', () => {
  const { gore, run } = make();
  gore.spill(0, -180, 1, INNARDS.length, 1);
  gore.rope(0, -180, 18, 5, -5);
  run(400);
  assert.equal(gore.pieces.length, INNARDS.length);
  for (const p of gore.pieces) {
    assert.ok(p.rest, `${p.kind} still moves`);
    assert.ok(Math.abs(p.y - (p.fl - KINDS[p.kind].r * p.s)) < 0.01, `${p.kind} is off the floor`);
  }
  const [r] = gore.ropes;
  assert.ok(r.p.every((q) => q.y <= r.fl && Number.isFinite(q.x)));
  assert.ok(r.still > 0, 'the rope never comes to rest');
});

test('gore is capped, and what makes room is pressed into the floor', () => {
  const { gore, settled, run } = make();
  for (let i = 0; i < 6; i++) {
    gore.spill(0, -100, 1, 40, 1);
    for (let k = 0; k < 5; k++) gore.rope(0, -100, 14, 2, 2);
    run(300);
  }
  assert.equal(gore.pieces.length, MAX_PIECES);
  assert.equal(gore.ropes.length, MAX_ROPES);
  assert.ok(settled.includes('rope') && settled.some((k) => k !== 'rope'));
});

test('a new round leaves the mess as a stain, a new match wipes it', () => {
  const { gore, settled, run } = make();
  gore.spill(0, -100, 1, 5, 1);
  run(300);
  gore.clear(false);
  assert.equal(settled.length, 5);
  assert.equal(gore.pieces.length, 0);
  gore.spill(0, -100, 1, 5, 1);
  run(300);
  gore.clear(true);
  assert.equal(settled.length, 5);
});

test('hanging guts follow the fighter, grow to a limit, and fall when dropped', () => {
  const { gore, run } = make();
  const belly = { x: 0, y: -140 };
  for (let i = 0; i < 20; i++) gore.hang(1, () => belly);
  assert.equal(gore.ropes.length, 2);
  assert.ok(gore.ropes.every((r) => r.p.length <= 26));
  belly.x = 900; // a teleport
  run(2);
  assert.ok(gore.ropes.every((r) => r.p.every((q) => Math.abs(q.x - 900) < 60)), 'guts whipped across the arena');
  gore.drop(1);
  run(300);
  assert.ok(gore.ropes.every((r) => r.p[0].y > 0), 'guts still float');
});

test('guts between two halves snap when pulled too far', () => {
  const { gore, run } = make();
  const a = { x: 0, y: -50 }, b = { x: 10, y: -50 };
  const r = gore.rope(0, -50, 20, 0, 0, { a: () => a, b: () => b });
  run(5);
  assert.ok(r.b);
  b.x = 1000;
  run(1);
  assert.equal(r.b, undefined);
});
