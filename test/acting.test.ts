// How fighters move and feel: wind-ups, follow-through, weight and faces.
import { specials } from '../src/looks/basics.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  beatOf,
  crossing,
  FACES,
  feeling,
  habitual,
  looped,
  ouch,
  quiver,
  spring,
  strike,
  suffering,
  sway,
  swing,
  swung,
  wring,
  type Act,
  type Expr,
} from '../src/acting.ts';
import { ace, dusty, snooze, stache } from '../src/looks/acts.ts';
import type { Pose } from '../src/poses.ts';
import { Sim } from '../src/sim.ts';

const rest: Pose = [6, 0, 30, 80, -20, 60, -24, -50, 30, -10, 0, 90],
  wind: Pose = [-16, 0, -60, 20, 60, 90, -30, -50, 20, -10, 0, 90],
  hit: Pose = [36, 0, 90, 92, -50, 20, -44, -60, 60, 0, 0, 90],
  timing = { s: 12, a: 4, r: 20 };

test('a heavy blow coils back, crosses in a few frames, arrives on time and carries on past', () => {
  const at = (t: number) => swing(t, timing, { wind, hit }, rest, true),
    off = timing.s - crossing(timing, true);
  assert.ok(at(off - 1)[0] < wind[0], 'leans back further than the drawn wind-up');
  assert.deepEqual(at(12), hit, 'there on the frame of contact');
  assert.ok(
    strike(17, timing, { wind, hit }, rest, true)![0][2] > hit[2],
    'the arm swings on past the target',
  );
  assert.equal(strike(12 + 4 + 15, timing, { wind, hit }, rest, true), null, 'then goes home');
});

test('no blow starts with a jerk, stops in its wind-up or skips its swing', () => {
  for (const [big, s] of [
    [true, 12],
    [true, 20],
    [true, 34],
    [false, 8],
  ] as const) {
    const m = { ...timing, s },
      off = s - crossing(m, big),
      arm = Array.from({ length: s + 1 }, (_, t) => swing(t, m, { wind, hit }, rest, big)[2]),
      steps = arm.map((v, t) => Math.abs(v - (t ? arm[t - 1] : rest[2]))),
      coil = steps.slice(0, off);
    assert.ok(steps[0] < Math.max(...coil), `${s}: gathers speed`);
    assert.ok(Math.min(...coil) > 0.05, `${s}: never quite still`);
    const all = Math.abs(hit[2] - arm[off - 1]);
    assert.ok(Math.max(...steps.slice(off)) < all * 0.65, `${s}: seen on its way`);
  }
});

test('the legs of a blow go before its arm', () => {
  const p = swing(10, timing, { wind, hit }, rest, true),
    way = (i: number) => (p[i] - wind[i]) / (hit[i] - wind[i]);
  assert.ok(way(6) > way(2) && way(2) > way(3));
});

test('a blow that follows another starts from wherever that one was', () => {
  const from = hit.map((v) => v + 7);
  const first = swing(3, timing, { wind, hit }, from, true, 3);
  assert.ok(Math.abs(first[2] - from[2]) < Math.abs(wind[2] - from[2]) * 0.25);
});

test('nothing hangs still after contact: the elbow folds first, on an arc of its own', () => {
  for (const big of [true, false])
    for (let t = 17; t < 24; t++) {
      const [now] = strike(t, timing, { wind, hit }, rest, big)!,
        [next] = strike(t + 1, timing, { wind, hit }, rest, big)!;
      assert.ok(Math.abs(next[2] - now[2]) > 0.5 && Math.abs(next[3] - now[3]) > 0.1, `moves on frame ${t}`);
    }
  const guard = [12, -10, 14, -12] as const,
    at = (t: number) => swung(t, timing, { wind, hit }, [...guard], true);
  assert.ok(at(8)[0] > 40 && at(13)[0] < 10 && at(18)[0] > 25, 'out, in, and out again');
  assert.deepEqual(at(35), [...guard]);
  assert.deepEqual(at(13).slice(2), guard.slice(2), 'the other arm keeps its guard');
});

test('a light blow keeps its own poses', () => {
  assert.deepEqual(swing(9, timing, { wind, hit }, rest, false), wind);
  assert.deepEqual(swing(12, timing, { wind, hit }, rest, false), hit);
});

test('the body turns with the arms, and rests when they rest', () => {
  const still = wring(rest, rest);
  assert.equal(still.hips, 0);
  assert.equal(still.roll, 0);
  assert.ok(wring(wind, rest).chest < still.chest && wring(hit, rest).chest > still.chest);
  assert.ok(wring(wind, rest).hips < 0 && wring(hit, rest).hips > 0);
});

test('weight arrives late, swings a little past and settles', () => {
  for (const [stiff, keep] of [
    [0.75, 0.8],
    [0.55, 0.84],
    [0.24, 0.68],
    [0.16, 0.74],
    [0.12, 0.76],
  ]) {
    const o = { x: 0, v: 0 };
    let most = 0;
    for (let i = 0; i < 90; i++) {
      spring(o, 10, stiff, keep);
      most = Math.max(most, o.x);
    }
    assert.ok(Math.abs(o.x - 10) < 0.05, `settles at ${stiff}`);
    assert.ok(most > 10 && most < 20, `swings past at ${stiff}, but not wildly: ${most}`);
  }
});

test('performances run in order and loop from where they should', () => {
  const act: Act = [
    [10, rest, 0.2],
    [20, wind, 0.2],
    [30, hit, 0.2],
  ];
  assert.equal(beatOf(act, 5)?.[1], rest);
  assert.equal(beatOf(act, 25)?.[1], hit);
  assert.equal(beatOf(act, 40), undefined);
  assert.equal(looped(act, 31, 20)?.[1], wind, 'over again from the last 20 frames, not from the start');
});

test('every feeling shows, and a calm face is left as it was made', () => {
  assert.ok(Object.values(FACES.cool).every((v) => v === 0));
  for (const k of ['hurt', 'rage', 'smug', 'terror'] as const)
    assert.ok(Object.values(FACES[k]).filter((v) => Math.abs(v) > 0.2).length >= 2, k);
});

test('nobody who waits stands still, and their feet are asked for no more than a shift of weight', () => {
  const r = { beat: 0.1, sink: 6, shift: 5, lean: 4, hands: 12 };
  let still = 0;
  for (let t = 0; t < 260; t++) {
    const a = sway(t * r.beat, r),
      b = sway((t + 1) * r.beat, r);
    if (Math.max(...a.map((v, i) => Math.abs(v - b[i]))) < 0.4) still++;
    a.forEach((v, i) =>
      assert.ok(Math.abs(v) <= (i > 5 && i < 10 ? r.sink * 1.3 + r.shift : 12), `${i} at ${t}`),
    );
    assert.equal(a[10], 0);
  }
  assert.equal(still, 0);
});

test('no two forward or plain specials look alike', () => {
  const all = Object.values(specials),
    apart = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0);
  for (const mv of ['sp', 'fsp'] as const) {
    const hits = all.flatMap((s) => (s[mv] ? [s[mv].hit] : []));
    hits.forEach((a, i) => hits.slice(i + 1).forEach((b) => assert.ok(apart(a, b) > 150, mv)));
  }
  assert.ok(all.every((s) => s.fsp));
});

test('a face shows how hard a blow was and where it landed, and then the pain', () => {
  assert.equal(ouch({ ago: 0, force: 0.12, at: 'high' }), 'wince');
  assert.equal(ouch({ ago: 0, force: 0.7, at: 'mid' }), 'gasp', 'it takes their breath');
  assert.equal(ouch({ ago: 0, force: 0.7, at: 'high' }), 'agony');
  for (const at of ['high', 'mid', 'low'] as const) assert.equal(ouch({ ago: 40, force: 0.7, at }), 'hurt');
});

test('the victim of a scene dreads it, screams at every blow and goes under, but a joke keeps its face', () => {
  const felt = (ago: number) => ({ ago, force: 1, at: 'mid' as const });
  assert.equal(suffering('terror', felt(99), 0), 'terror');
  assert.equal(suffering('terror', felt(2), 1), 'agony');
  assert.equal(suffering(undefined, felt(2), 3), 'agony');
  assert.equal(suffering(undefined, felt(60), 8), 'fading');
  for (const e of ['smug', 'cool', 'asleep'] as Expr[]) assert.equal(suffering(e, felt(2), 8), e);
});

test('a blow is a set jaw, a shout and a breath, and one that was taken still rankles', () => {
  const s = new Sim('dusty', 'ace'),
    [f] = s.f,
    long = { ago: 999, force: 0, at: 'high' as const };
  s.phase = 'fight';
  s.set(f, 'attack');
  const seen = (['before', 'on', 'after'] as const).map((stage) => feeling(f, s, true, long, stage));
  assert.equal(new Set(seen).size, 3, seen.join());
  assert.equal(seen[1], 'rage');
  s.set(f, 'idle');
  assert.equal(feeling(f, s, false, long), 'cool');
  assert.equal(feeling(f, s, false, { ...long, ago: 40 }), 'stung');
});

test('no living face is ever quite still, and a dead one is', () => {
  for (const e of Object.keys(FACES) as Expr[]) {
    const at = (t: number) => {
        const f = { ...FACES[e] };
        quiver(f, e, t);
        return f;
      },
      moves = Object.entries(at(3)).some(([k, v]) => v !== at(20)[k as 'open']);
    assert.equal(moves, e !== 'dead', e);
    for (let t = 0; t < 400; t++) assert.ok(at(t).open >= 0, e + ' closes its jaw through its teeth');
  }
});

test('the four each have a habit that comes and goes without a jump, and faces of their own', () => {
  const four = { dusty, ace, stache, snooze };
  for (const [id, { acting }] of Object.entries(four)) {
    const h = acting.habit!;
    assert.ok(h.lasts < h.every / 2, id);
    assert.equal(habitual(0, h), 0);
    assert.ok(habitual(h.lasts - 1, h) < 0.15, id);
    assert.ok(Math.max(...Array.from({ length: h.lasts }, (_, t) => habitual(t, h))) > 0.8, id);
  }
  for (const e of ['cool', 'smug', 'stung', 'terror'] as Expr[])
    assert.equal(new Set(Object.values(four).map((c) => JSON.stringify(c.faces?.[e]))).size, 4, e);
});
