import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { PRIZE } from '../src/finishers/carnival.ts';
import { BOSS, ROSTER, type CharId } from '../src/moves.ts';
import { HURL, LIFT, noInput, Sim, type Ev, type Input } from '../src/sim.ts';
import { STAGES, type StageDef } from '../src/stages.ts';

const ALL = [...ROSTER, BOSS];
const STAGE: StageDef = STAGES.carnival;
const start = (a: CharId = 'vesna', b: CharId = 'gozan') => {
  const s = new Sim(a, b, 1, STAGE);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  return s;
};
const resting = (h: Sim['arena']['hazards'][number]) => h.st === 'rest';
const idle = (s: Sim) => s.step([noInput(), noInput()]);
const press = (s: Sim, mine: Partial<Input>) => s.step([{ ...noInput(), ...mine }, noInput()]);

test('it is the same for both players', () => {
  const sorted = (xs: number[]) => xs.sort((a, b) => a - b);
  for (const list of [STAGE.objects, STAGE.hazards.filter((h) => h.x !== undefined)] as { kind: string; x?: number }[][])
    for (const kind of new Set(list.map((o) => o.kind))) {
      const xs = list.filter((o) => o.kind === kind).map((o) => o.x!);
      assert.deepEqual(sorted(xs.map((x) => -x || 0)), sorted(xs), kind);
    }
  assert.ok(STAGE.hazards.every((h) => h.warn >= 60));
});

test('horses and popcorn can be lifted and thrown, and come back', () => {
  for (const [i, o] of STAGE.objects.entries()) {
    if (o.kind === 'head') continue; // things.test.ts has those
    const s = start(), thing = s.arena.objects[i];
    s.arena.hazards.splice(0);
    s.f[0].x = o.x;
    s.f[1].x = o.x > 0 ? o.x - 330 : o.x + 330;
    const seen: Ev[] = [];
    press(s, { press: 'gr' });
    for (let n = 0; n < LIFT + 1; n++) idle(s);
    assert.equal(s.f[0].st, 'carry', o.kind);
    press(s, { press: 'hp' });
    for (let n = 0; n < HURL.end + 60; n++) { idle(s); seen.push(...s.ev.splice(0)); }
    assert.ok(seen.some((e) => e.e === 'object' && e.kind === o.kind && e.st === 'break'), o.kind);
    assert.ok(s.f[1].hp < 100, o.kind);
    assert.ok(thing.gone);
    for (let n = 0; n < o.back + 60; n++) idle(s);
    assert.ok(!thing.gone, `${o.kind} is back`);
  }
});

test('there is time to walk off a trapdoor and out from under the mallet, for everyone', () => {
  for (const id of ALL)
    for (const at of [0, 2]) {
      const s = start(id, id), h = s.arena.hazards[at];
      s.arena.hazards = [h];
      const x = h.spec.x ?? 200;
      while (resting(h)) { idle(s); s.f[0].x = x - 5; s.f[1].x = x + 5; }
      assert.ok(Math.abs(h.x - x) < 1);
      s.f[1].x = 800;
      while (!resting(h)) press(s, { l: true });
      assert.deepEqual(s.f.map((f) => f.hp), [100, 100], `${id} ${h.spec.kind}`);
    }
});

test('whoever stays is hit, once', () => {
  for (const at of [0, 2]) {
    const s = start(), h = s.arena.hazards[at], x = h.spec.x ?? 0;
    s.arena.hazards = [h];
    const seen: Ev[] = [];
    while (h.st !== 'on') { idle(s); s.f[0].x = x - 5; s.f[1].x = h.spec.x === undefined ? x + 5 : 800; }
    while (h.st === 'on') { idle(s); seen.push(...s.ev.splice(0)); }
    assert.ok(s.f[0].hp < 100, h.spec.kind);
    assert.equal(seen.filter((e) => e.e === 'hit' && e.vic === 0).length, 1);
  }
});

test('the clowns and the mallet take turns', () => {
  const s = start(), seen = new Set<string>();
  while (s.clock > 60) {
    idle(s);
    for (const f of s.f) f.hp = 100;
    const awake = new Set(s.arena.hazards.filter((h) => h.st !== 'rest').map((h) => h.spec.kind));
    assert.ok(awake.size < 2);
    for (const kind of awake) seen.add(kind);
  }
  assert.deepEqual([...seen], ['jack', 'mallet']);
});

test('a good CPU gets off a trapdoor', () => {
  for (const x of [-240, 240]) {
    const s = start(), ai = new AI(0, 1), h = s.arena.hazards[x < 0 ? 0 : 1];
    s.arena.hazards = [h];
    while (resting(h)) idle(s);
    s.f[0].x = x; s.f[1].x = x < 0 ? 855 : -855;
    const seen: Ev[] = [];
    while (!resting(h)) {
      s.step([{ ...ai.think(s), press: null }, noInput()]);
      seen.push(...s.ev.splice(0));
    }
    assert.ok(!seen.some((e) => e.e === 'hit' && e.vic === 0));
  }
});

test('the claws have room for both halves and the winner, even against a wall', () => {
  for (const id of ALL)
    for (const x of [30 - STAGE.half, 0, STAGE.half - 30]) {
      const s = start(id, id), [w, v] = s.f;
      w.wins = 1;
      v.hp = 1;
      w.x = 0;
      v.x = 100;
      press(s, { press: 'lp' });
      for (let i = 0; i < 300 && s.phase !== 'dizzy'; i++) idle(s);
      while (w.st !== 'idle') idle(s);
      v.x = x;
      w.x = x + (x < 0 ? 120 : -120);
      idle(s);
      press(s, { press: 'th' });
      assert.ok(s.fed);
      while (s.phase === 'finisher' && s.pt < PRIZE.kill - 2) idle(s);
      assert.ok(Math.abs(v.x) <= STAGE.half - 300, `${id} at ${x}: the legs are clear of the wall`);
      assert.ok(Math.abs(w.x) <= STAGE.half - 150);
      assert.ok(Math.abs(w.x - v.x) > 300, `${id} at ${x}: the winner is ${Math.abs(w.x - v.x)} away`);
      assert.equal(Math.sign(v.x - w.x), w.face);
    }
});
