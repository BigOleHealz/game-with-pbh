import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { Fx, MAX_DROPS, type Drop } from '../src/fx.ts';
import { DEPTH, Gore, INNARDS, KINDS, MAX_PIECES, MAX_ROPES } from '../src/gore.ts';
import type { Part } from '../src/world/ragdoll.ts';

const make = () => {
  const stains: { x: number; z: number }[] = [],
    slaps: number[] = [];
  const gore = new Gore({
    stain: (x, z) => stains.push({ x, z }),
    drip() {},
    smack() {},
    slap: (_, side) => slaps.push(side),
  });
  const run = (n: number) => {
    for (let i = 0; i < n; i++) gore.update();
  };
  return { gore, stains, slaps, run };
};

test('spilled innards land and stay on the floor, spread over its depth', () => {
  const { gore, run } = make();
  gore.spill(0, -180, 1, INNARDS.length, 1);
  gore.rope(0, -180, 18, 5, -5);
  run(400);
  assert.equal(gore.pieces.length, INNARDS.length);
  for (const p of gore.pieces) {
    assert.ok(p.rest, `${p.kind} still moves`);
    assert.ok(Math.abs(p.y + KINDS[p.kind].r * p.s) < 0.01, `${p.kind} is off the floor`);
    assert.ok(p.z >= DEPTH.back - 20 && p.z <= DEPTH.front + 20, `${p.kind} left the floor at z ${p.z}`);
  }
  const zs = gore.pieces.map((p) => p.z);
  assert.ok(Math.max(...zs) - Math.min(...zs) > 40, 'they all lie in one row');
  const [r] = gore.ropes;
  assert.ok(r.p.every((q) => q.y <= -r.r + 0.01 && Number.isFinite(q.x + q.z)));
  assert.ok(r.still > 0, 'the rope never comes to rest');
});

test('whatever is flat comes to lie on its flat side', () => {
  const { gore, run } = make();
  for (let i = 0; i < 30; i++) gore.add('ribs', 0, -150, 3, -4);
  run(500);
  for (const p of gore.pieces) {
    const up = Math.abs(new Vector3(0, 0, 1).applyQuaternion(p.turn).y);
    assert.ok(up > 0.97, `it stands on its edge: ${up}`);
  }
});

test('gore is capped, and what makes room leaves a stain', () => {
  const { gore, stains, run } = make();
  for (let i = 0; i < 6; i++) {
    gore.spill(0, -100, 1, 40, 1);
    for (let k = 0; k < 5; k++) gore.rope(0, -100, 14, 2, 2);
    run(300);
  }
  assert.equal(gore.pieces.length, MAX_PIECES);
  assert.equal(gore.ropes.length, MAX_ROPES);
  assert.ok(stains.length > 0);
});

test('a new round leaves the innards but clears the bodies, a new match clears it all', () => {
  const { gore, run } = make();
  gore.spill(0, -100, 1, 5, 1);
  gore.rope(0, -100, 12, 1, 1);
  gore.hang(1, () => ({ x: 0, y: -140 }));
  run(300);
  gore.add('body', 0, -100, 0, 0, { part: {} as Part });
  gore.clear(false);
  assert.equal(gore.pieces.length, 5);
  assert.equal(gore.ropes.length, 1);
  gore.clear(true);
  assert.equal(gore.pieces.length + gore.ropes.length, 0);
});

test('gore slaps against a wall, and stays inside it', () => {
  const { gore, slaps, run } = make();
  gore.half = 300;
  for (let i = 0; i < 20; i++) gore.add('liver', 200, -200, 14, -4);
  run(400);
  assert.ok(slaps.length >= 20 && slaps.every((s) => s === 1));
  assert.ok(gore.pieces.every((p) => p.rest && Math.abs(p.x) < 300));
});

test('hanging guts follow the fighter, grow to a limit, and fall when dropped', () => {
  const { gore, run } = make();
  const belly = { x: 0, y: -140, z: 30 };
  for (let i = 0; i < 20; i++) gore.hang(1, () => belly);
  assert.equal(gore.ropes.length, 2);
  assert.ok(gore.ropes.every((r) => r.p.length <= 26));
  belly.x = 900; // a teleport
  run(2);
  assert.ok(
    gore.ropes.every((r) => r.p.every((q) => Math.abs(q.x - 900) < 60)),
    'guts whipped across the arena',
  );
  run(100);
  assert.ok(
    gore.ropes.every((r) => r.p.every((q) => q.z > 20)),
    'guts hang through the body',
  );
  gore.drop(1);
  run(300);
  assert.ok(
    gore.ropes.every((r) => r.p[0].y > -r.r - 1),
    'guts still float',
  );
});

test('guts between two halves snap when pulled too far', () => {
  const { gore, run } = make();
  const a = { x: 0, y: -50 },
    b = { x: 10, y: -50 };
  const r = gore.rope(0, -50, 20, 0, 0, { a: () => a, b: () => b });
  run(5);
  assert.ok(r.b);
  b.x = 1000;
  run(1);
  assert.equal(r.b, undefined);
});

/** Something to bleed on, 40 units wide at x. */
const post = (x: number, sticks = true) => {
  const took: Drop[] = [];
  return {
    took,
    holds: (px: number) => Math.abs(px - x) < 20,
    take: (d: Drop) => sticks && !!took.push(d),
  };
};

test('blood lands on what it flies into, but not on what it came out of', () => {
  const fx = new Fx(),
    from = post(0),
    to = post(120);
  fx.solids = [from, to];
  fx.blood(0, -150, 1, 60);
  for (let i = 0; i < 90; i++) fx.update();
  assert.ok(to.took.length > 5, `${to.took.length} drops hit`);
  assert.equal(from.took.length, 0);
  assert.ok(fx.stains.length > 0, 'none reached the floor');
  assert.equal(fx.drops.length, 0);
});

test('blood flies on past what it leaves no mark on', () => {
  const fx = new Fx();
  fx.solids = [post(120, false)];
  fx.blood(0, -150, 1, 60);
  for (let i = 0; i < 90; i++) fx.update();
  assert.ok(fx.stains.some((s) => s.x > 140));
  assert.equal(fx.stains.length, 60);
});

test('blood spreads toward the camera and away from it, and is capped', () => {
  const fx = new Fx();
  for (let i = 0; i < 20; i++) {
    fx.blood(0, -150, 1, 100);
    fx.burst(0, -150, 1, 400);
  }
  assert.ok(fx.drops.length <= 620);
  assert.ok(fx.strands.length <= 30);
  for (let i = 0; i < 100; i++) fx.update();
  assert.ok(fx.stains.some((s) => s.z > 60) && fx.stains.some((s) => s.z < -20));
  assert.equal(fx.strands.length, 0);
});

test('guts stay as long as they are, however hard the body is thrown about', () => {
  const { gore } = make();
  const at = { x: 0, y: -140 };
  gore.hang(1, () => at);
  const [r] = gore.ropes;
  for (let i = 0; i < 300; i++) {
    // slammed from side to side and up and down, with stops in between
    if (i % 40 < 24) Object.assign(at, { x: Math.sin(i / 2) * 110, y: -160 + Math.cos(i / 1.7) * 110 });
    gore.update();
    for (let k = 1; k < r.p.length; k++) {
      const [u, v] = [r.p[k - 1], r.p[k]],
        d = Math.hypot(u.x - v.x, u.y - v.y, u.z - v.z);
      assert.ok(d < 16, `a piece is ${d} long at step ${i}`);
    }
  }
});

test('organs that hit a wall never put more blood in the air than the graphics card has room for', () => {
  const fx = new Fx(),
    piece = { x: 900, y: -200, z: 0 },
    { on } = fx.gore as unknown as { on: { slap(p: object, side: number): void } };
  for (let i = 0; i < 200; i++) fx.blood(0, -200, 1, 60, 1, 1);
  assert.equal(fx.drops.length, MAX_DROPS);
  for (let i = 0; i < 9; i++) on.slap(piece, 1);
  assert.equal(fx.drops.length, MAX_DROPS);
  assert.equal(fx.drops.at(-1)!.x, 900);
});
