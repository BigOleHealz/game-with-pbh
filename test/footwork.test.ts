// Feet on the floor, and what blows, jumps and falls do to a body. None of it touches the rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ankle, bend, coast, Footwork, type Gait, type Ground } from '../src/footwork.ts';
import {
  bent,
  clear,
  drape,
  flung,
  leap,
  legsUp,
  prop,
  Recoil,
  sit,
  struck,
  tumble,
  type Struck, elbows } from '../src/motion.ts';
import { beatOf } from '../src/acting.ts';
import { ace, dusty, folly, gozan, snooze, stache, stances, swine } from '../src/looks/acts.ts';
import { rad } from '../src/rig.ts';

/** Flat on their back. */
const DOWN = [0, 0, -20, -30, -160, -150, 4, -4, 12, 0, -90, 90];
const gait: Gait = { stride: 200, duty: 0.6, apart: 70, wide: 14, lift: 14, heel: 40, bob: 4, tip: 3, turn: 8, arms: 10, nod: 2 };
/** Someone standing at x with their feet 80 apart, about to do what `more` says. */
const on = (x: number, more: Partial<Ground> = {}): Ground => {
  const spots = (): Ground['want'] => [{ x: x - 40, up: 0 }, { x: x + 40, up: 0 }];
  return { x, vx: 0, face: 1, keep: 0.8, on: true, walk: 0, want: spots(), now: spots(), quick: 8, slack: 14, hurry: false, drag: 0, ...more };
};

for (const walk of [1, -1] as const)
  test(`walking ${walk > 0 ? 'forwards' : 'backwards'}, a foot on the floor never moves`, () => {
    const w = new Footwork(gait);
    let x = 0, stood = 0;
    w.update(on(x));
    for (let i = 0; i < 240; i++) {
      const before = w.feet.map((f, n) => ({ x: f.x, down: w.down(n) && f.up === 0 }));
      x += walk * 4;
      w.update(on(x, { vx: walk * 4, walk }));
      w.feet.forEach((f, n) => {
        if (before[n].down && w.down(n)) { stood++; assert.equal(f.x, before[n].x); }
        assert.ok(f.up >= 0, 'nor goes through it');
        if (i > 60) assert.ok(Math.abs(f.x - x) < 160, 'and neither is left behind');
      });
      if (i > 60) assert.ok(w.down(0) || w.down(1), 'one of them is always down');
    }
    assert.ok(stood > 200);
  });

test('a small shove leaves the feet where they are, and a big one makes them step after it, one at a time', () => {
  const w = new Footwork(gait);
  w.update(on(0));
  for (let i = 0; i < 20; i++) w.update(on(8));
  assert.deepEqual(w.feet.map((f) => f.x), [-40, 40]);
  let both = 0;
  for (let i = 0; i < 60; i++) { w.update(on(38)); both += +(!w.down(0) && !w.down(1)); }
  assert.equal(both, 0);
  w.feet.forEach((f, i) => assert.ok(Math.abs(f.x - (i ? 78 : -2)) <= 14));
});

test('a foot that is sent somewhere else in the middle of a step goes there from where it is', () => {
  const w = new Footwork(gait);
  w.update(on(0));
  let most = 0;
  const go = (x: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const was = w.feet.map((f) => f.x);
      w.update(on(x));
      w.feet.forEach((f, k) => (most = Math.max(most, Math.abs(f.x - was[k]))));
    }
  };
  // caught late in its step, when it used to cover nearly all of the new way at once
  go(60, 7);
  assert.ok(!w.down(0) || !w.down(1));
  go(-5, 40);
  assert.ok(most < 40, `${most}`);
  w.feet.forEach((f, i) => assert.ok(Math.abs(f.x - (i ? 35 : -45)) <= 14));
});

test('a kicking foot goes where the pose has it, and the other one stands', () => {
  const w = new Footwork(gait);
  w.update(on(0));
  const kick = on(0, { busy: 1 });
  kick.want[1] = kick.now[1] = { x: 120, up: 90 };
  for (let i = 0; i < 15; i++) w.update(kick);
  assert.ok(Math.abs(w.feet[1].x - 120) < 1 && w.feet[1].k < 0.05);
  assert.ok(w.down(0) && w.feet[0].x === -40);
});

test('legs reach the place they are given, and stretch towards one that is too far', () => {
  for (const [ahead, below] of [[0, 140], [60, 120], [-50, 100], [30, 60]]) {
    const [a, b] = bend(ahead, below, 82, 80);
    assert.ok(Math.abs(Math.sin(a * rad) * 82 + Math.sin(b * rad) * 80 - ahead) < 0.01);
    assert.ok(Math.abs(Math.cos(a * rad) * 82 + Math.cos(b * rad) * 80 - below) < 0.01);
    assert.ok(a >= b, 'and the knee bends the right way');
  }
  assert.ok(bend(300, 300, 82, 80).every((v) => Math.abs(v - 45) < 6));
});

test('a heel that comes up takes the ankle forwards over the ball of the foot', () => {
  const foot = { x: 10, up: 0, z: 0, pitch: 40, k: 1 };
  assert.ok(ankle(foot, 1).x > 10 && ankle(foot, -1).x < 10 && ankle(foot, 1).up > 0);
  assert.deepEqual(ankle({ ...foot, pitch: 0 }, 1), { x: 10, up: 0 });
});

test('coasting adds up what friction leaves', () => {
  let x = 0, v = 10;
  for (let i = 0; i < 6; i++) { v *= 0.8; x += v; }
  assert.ok(Math.abs(coast(10, 0.8, 6) - x) < 1e-9);
});

const still = Array(12).fill(0);
const shoved = (ahead: number, up: number, at: number) => {
  const r = new Recoil();
  r.push({ ahead, up, at, force: 1 });
  for (let i = 0; i < 3; i++) r.step();
  return { pose: r.on(still), give: r.give.x, r };
};
test('a blow sends the body the way it was going, from where it landed', () => {
  const face = shoved(-1, 0, 1.3), gut = shoved(-1, 0, 0.4), shin = shoved(-1, 0, -0.8), behind = shoved(1, 0, 1.3);
  assert.ok(face.pose[1] < -5, 'the head snaps back');
  assert.ok(gut.pose[1] > 5, 'or drops forwards over a blow to the body');
  assert.ok(shin.pose[0] * gut.pose[0] < 0, 'with the legs taken away the top falls the other way');
  assert.ok(face.give < 0 && behind.give > 0);
  assert.ok(Math.abs(behind.pose[1] + face.pose[1]) < 1e-9);
  assert.ok(shoved(-1, 1, 1.3).pose[1] < face.pose[1], 'and an uppercut takes the head further');
  for (let i = 0; i < 200; i++) face.r.step();
  assert.ok(face.r.on(still).every((v) => Math.abs(v) < 0.05), 'then it all settles');
});

test('a jump leaves the floor with long legs, folds, and reaches for the floor again', () => {
  const tuck = [10, 0, 60, 90, 20, 80, 90, -20, 70, -40, 0, 90],
    fold = (p: number[]) => p[6] - p[7] + p[8] - p[9];
  assert.ok(fold(leap(tuck, 0, -20, 0)) < fold(leap(tuck, 20, 0, 0)));
  assert.ok(fold(leap(tuck, 40, 18, 0)) < fold(leap(tuck, 20, 0, 0)));
  assert.ok(leap(tuck, 10, 0, 1)[0] > leap(tuck, 10, 0, -1)[0]);
});

test('a jump never waits at the top', () => {
  const tuck = [10, 0, 60, 90, 20, 80, 40, -60, 70, -40, 0, 0];
  for (let vy = -12; vy < 12; vy++) {
    const [a, b] = [vy, vy + 1].map((v) => leap(tuck, 20, v, 0));
    assert.ok(Math.max(...a.map((v, i) => Math.abs(v - b[i]))) > 1, `at ${vy}`);
  }
});

test('someone thrown through the air trails their arms and legs', () => {
  const [slow, fast] = [1, 30].map((v) => tumble(DOWN, -v, 0, 1));
  const off = (p: number[]) => Math.abs(p[2] - DOWN[2]);
  assert.ok(off(fast) > off(slow));
});

test('there is no lying down through a wall, or through the floor', () => {
  assert.equal(prop(DOWN, 200, 150), DOWN);
  assert.ok(prop(DOWN, 60, 150)[0] > prop(DOWN, 120, 150)[0]);
  const [a, b] = clear(0, 0, 40, [50, 45], 0);
  const elbow = 40 - Math.cos(a * rad) * 50, hand = elbow - Math.cos(b * rad) * 45;
  assert.ok(elbow > 6.9 && hand > 6.9);
  assert.deepEqual(clear(120, 100, 40, [50, 45], 0), [120, 100]);
});

test('someone who falls next to a thing rests on it or against it, and out of reach lies flat', () => {
  assert.equal(drape(200, 100, 180), 0);
  // a low thing is lain over, and a tall one is leant against
  const low = drape(90, 40, 180), tall = drape(90, 400, 180);
  assert.ok(Math.abs(Math.tan(low * rad) * 90 - 40) < 1e-6);
  assert.ok(Math.abs(Math.cos(tall * rad) * 180 - 90) < 1e-6);
  assert.ok(drape(-50, 400, 180) < 75, 'on top of it they still lean, and never sit bolt upright');
  assert.equal(sit(DOWN, low)[0], DOWN[0] + low);
  const over = legsUp(DOWN, 50, true), against = legsUp(DOWN, 50, false);
  assert.deepEqual([over[6], against[6], against[7]], [DOWN[6] + 50, DOWN[6] + 50, DOWN[7] + 50]);
  assert.ok(over[7] < against[7], 'the knees hang over an edge');
  assert.deepEqual(over.slice(0, 6), DOWN.slice(0, 6));
});

test('every 3D fighter gets up in a way of their own, and is on their feet in time', () => {
  const ways = [dusty, ace, stache, snooze, folly].map((c) => c.acting.rise!);
  assert.equal(new Set(ways.map((w) => JSON.stringify(w))).size, 5);
  for (const way of ways) {
    assert.ok(way[0][1][10] < -80, 'from the floor');
    assert.equal(beatOf(way, 16)![1][10], 0, 'upright before they can be hit');
    assert.ok(beatOf(way, 20), 'and never without a pose');
  }
});

test('a harder blow bends a body further, wherever it lands', () => {
  const rest = [4, -2, -30, 34, 40, 146, -16, -36, 25, -8, 0, 0],
    far = (how: Struck, force: number) =>
      struck(rest, how, bent(force)).reduce((sum, v, i) => sum + Math.abs(v - rest[i]), 0);
  for (const how of ['high', 'up', 'mid', 'low', 'trip', 'behind'] as const) {
    const steps = [0.12, 0.5, 0.7, 1].map((force) => far(how, force));
    steps.forEach((v, i) => assert.ok(v > (steps[i - 1] ?? 40), `${how}: ${steps}`));
  }
  // back for the face, over for the belly
  assert.ok(struck(rest, 'high', 1)[1] < -40 && struck(rest, 'mid', 1)[0] > 40);
});

test('what knocked someone down shows in how they fly, and everybody lands the same way', () => {
  const launched = [-20, -30, -120, -150, 150, 190, 50, 10, 15, -40, -65, 0],
    ways = ['high', 'up', 'mid', 'trip'] as const,
    rising = ways.map((how) => flung(launched, how, -8));
  rising.forEach((a, i) =>
    rising.slice(i + 1).forEach((b) => assert.ok(a.reduce((sum, v, n) => sum + Math.abs(v - b[n]), 0) > 150)),
  );
  // folded over a body blow, and arched by an uppercut
  assert.ok(rising[2][0] > 40 && rising[1][0] < -20);
  for (const how of ways) assert.deepEqual(flung(launched, how, 12), launched);
  assert.deepEqual(flung(launched, 'behind', -8), launched);
});

test('no elbow bends backwards, and none jumps on the way', () => {
  const arm = (upper: number, bent: number) => [0, 0, upper, upper + bent, 0, 60, 0, 0, 0, 0, 0, 0];
  let was: number[] | null = null;
  for (let bent = 170; bent >= -170; bent--) {
    const now = elbows(arm(40, bent)), d = now[3] - now[2];
    if (bent > -70) assert.ok(d >= -8.001, `${bent}: ${d}`);
    if (bent > -8) assert.deepEqual(now, arm(40, bent));
    assert.ok(Math.abs(now[2] + now[3] - 80 - bent) < 1e-6, 'the hand stays on its line');
    if (was) assert.ok(Math.abs(now[3] - was[3]) < 6 && Math.abs(now[2] - was[2]) < 6, `jumps at ${bent}`);
    was = now;
  }
});

test('each guards in a way of their own, with a hand up by their head', () => {
  const guards = [dusty, ace, stache, snooze, folly, gozan, swine].map((c) => stances(c).block!);
  assert.equal(new Set(guards.map((g) => g.slice(0, 6).join())).size, guards.length);
  for (const g of guards) {
    assert.equal(g.length, 12);
    assert.ok(g[3] > 90, 'the near forearm is up');
    assert.deepEqual(elbows(g), g);
  }
});
