import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Joints } from '../src/rig.ts';
import { MAX_WOUNDS, opened, within, Wounds, type Mark } from '../src/wounds.ts';

const at = (x: number, y: number) => ({ x, y });
const body: Joints = {
  hip: at(0, -160), chest: at(0, -245), head: at(0, -290), s1: at(10, -240), e1: at(40, -200), h1: at(80, -230),
  s2: at(-10, -240), e2: at(20, -200), h2: at(50, -235), k1: at(20, -80), f1: at(20, -10), k2: at(-20, -80), f2: at(-30, -10),
  tip: at(90, -230), grip: at(80, -230),
};
const blow = (x: number, y: number, force = 0.5) => ({ x, y, dir: 1, force, slash: false });

test('a blow leaves its mark on the part of the body it hit', () => {
  for (const [x, y, part] of [[0, -292, 60], [0, -190, 40], [22, -45, 31], [80, -230, 51]]) {
    const w = new Wounds();
    w.strike(blow(x, y), body);
    assert.deepEqual(w.scars.map((s) => s.part), [part]);
  }
});

test('harder blows cut deeper, and deeper still into someone already wrecked', () => {
  const w = new Wounds(), fresh = w.bite(0.5);
  assert.ok(w.bite(0.12) < 0.2, 'a jab only bruises');
  assert.ok(w.bite(1) > fresh);
  w.lost = 150;
  assert.ok(w.bite(0.5) > fresh);
  assert.ok(w.bite(1.2) <= 1);
});

test('the toll keeps rising through a long match without ever running out', () => {
  const w = new Wounds();
  let last = w.level;
  assert.equal(last, 0);
  for (let i = 0; i < 6; i++) {
    w.lost += 50;
    assert.ok(w.level > last && w.level < 1);
    last = w.level;
  }
  assert.equal(opened(0.3, 0.3, 1), 0);
  assert.ok(opened(0.5, 0.3, 1) > opened(0.4, 0.3, 1));
  assert.equal(opened(1, 0.3, 0.6), 0.6);
});

test('wounds are capped, and past that the nearest one gets worse', () => {
  const w = new Wounds();
  const mark = (x: number): Mark => ({ at: [x, 0, 0], r: 0.04, depth: 0.3, cut: [0, 0, 0], grain: [0, 1, 0], inside: 'ribs' });
  for (let i = 0; i < MAX_WOUNDS; i++) w.mark(mark(i));
  const before = w.marks[5].depth, key = w.key;
  w.mark(mark(5.2));
  assert.equal(w.marks.length, MAX_WOUNDS);
  assert.ok(w.marks[5].depth > before);
  assert.notEqual(w.key, key);
  for (let i = 0; i < 200; i++) { w.mark(mark(5)); w.strike(blow(0, -190, 1), body); }
  assert.ok(w.marks.every((m) => m.depth <= 1 && m.r <= 0.095));
  assert.ok(w.scars.length <= MAX_WOUNDS && w.scars.every((s) => s.depth <= 1 && s.r <= 1));
  assert.ok(w.fresh.length <= 4, 'blows nobody drew do not pile up');
});

test('blood sticks to the part of the body it lands on, and does not pile up', () => {
  for (const [x, y, part] of [[0, -292, 60], [0, -190, 40], [22, -45, 31]]) {
    const w = new Wounds();
    w.splash({ x, y, z: 0, r: 6 }, body);
    assert.deepEqual(w.spots.map((s) => s.part), [part]);
    assert.equal(w.scars.length, 0, 'a splash is not a wound');
  }
  const w = new Wounds();
  for (let i = 0; i < 300; i++) w.splash({ x: 0, y: -190, z: 0, r: 6 }, body);
  assert.ok(w.spots.length <= 46 && w.splashes.length <= 24);
});

test('blood dries, and wounds stay', () => {
  const w = new Wounds();
  w.strike(blow(0, -190), body);
  for (let i = 0; i < 10; i++) w.splash({ x: 0, y: -190, z: 0, r: 5 }, body);
  for (let i = 0; i < 60 * 30; i++) w.dry();
  assert.equal(w.spots.length, 0);
  assert.equal(w.dried, 60 * 30, 'the 3D figure is told as well');
  assert.equal(w.scars.length, 1);
});

test('a body only catches what flies into it', () => {
  assert.ok(within(0, -200, 0, body));
  assert.ok(!within(200, -200, 0, body));
  assert.ok(!within(0, -200, 90, body), 'blood passes in front of it');
});
