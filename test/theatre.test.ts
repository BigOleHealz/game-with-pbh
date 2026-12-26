import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { OP } from '../src/finishers/theatre.ts';
import { BOSS, ROSTER, type CharId } from '../src/moves.ts';
import { HURL, LIFT, noInput, Sim, type Ev, type Input } from '../src/sim.ts';
import { STAGES, type StageDef } from '../src/stages.ts';

const ALL = [...ROSTER, BOSS];
const STAGE: StageDef = STAGES.theatre;
const start = (a: CharId = 'vesna', b: CharId = 'gozan') => {
  const s = new Sim(a, b, 1, STAGE);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  return s;
};
const resting = (h: Sim['arena']['hazards'][number]) => h.st === 'rest';
const idle = (s: Sim) => s.step([noInput(), noInput()]);
const press = (s: Sim, mine: Partial<Input>) => s.step([{ ...noInput(), ...mine }, noInput()]);
/** A theatre with one of its two hazards. */
const only = (s: Sim, kind: string) => {
  const h = s.arena.hazards.find((h) => h.spec.kind === kind)!;
  s.arena.hazards = [h];
  return h;
};

test('it is the same for both players', () => {
  const sorted = (xs: number[]) => xs.sort((a, b) => a - b);
  for (const list of [STAGE.objects, STAGE.hazards.filter((h) => h.x !== undefined)] as { kind: string; x?: number }[][])
    for (const kind of new Set(list.map((o) => o.kind))) {
      const xs = list.filter((o) => o.kind === kind).map((o) => o.x!);
      assert.deepEqual(sorted(xs.map((x) => -x || 0)), sorted(xs), kind);
    }
  assert.ok(STAGE.hazards.every((h) => h.warn >= 60));
});

test('gas and jars can be lifted and thrown, and come back', () => {
  for (const [i, o] of STAGE.objects.entries()) {
    if (o.kind === 'scalpel') continue; // things.test.ts has those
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
    assert.equal(s.arena.fires.length > 0, o.kind === 'tank', 'gas burns, and brine does not');
    assert.ok(thing.gone);
    for (let n = 0; n < o.back + 60; n++) idle(s);
    assert.ok(!thing.gone, `${o.kind} is back`);
  }
});

test('there is time to walk out of both hazards, for everyone', () => {
  for (const id of ALL)
    for (const kind of ['paddles', 'syringe']) {
      const s = start(id, id), h = only(s, kind), x = h.spec.x ?? 200;
      while (resting(h)) { idle(s); s.f[0].x = x - 5; s.f[1].x = x + 5; }
      assert.ok(Math.abs(h.x - x) < 1);
      s.f[1].x = 800;
      while (!resting(h)) press(s, { l: true });
      assert.deepEqual(s.f.map((f) => f.hp), [100, 100], `${id} ${kind}`);
    }
});

test('whoever stays is hit, once', () => {
  for (const kind of ['paddles', 'syringe']) {
    const s = start(), h = only(s, kind), x = h.spec.x ?? 0;
    const seen: Ev[] = [];
    while (h.st !== 'on') { idle(s); s.f[0].x = x - 5; s.f[1].x = h.spec.x === undefined ? x + 5 : 800; }
    while (h.st === 'on') { idle(s); seen.push(...s.ev.splice(0)); }
    assert.ok(s.f[0].hp < 100, kind);
    assert.equal(seen.filter((e) => e.e === 'hit' && e.vic === 0).length, 1);
  }
});

test('everyone can jump over the current', () => {
  for (const id of ALL) {
    let safe = 0;
    // some moment to jump works, and it doesn't have to be one exact frame
    for (let at = 1; at < 40; at++) {
      const s = start(id, id), h = only(s, 'paddles');
      while (resting(h)) { idle(s); s.f[0].x = 0; s.f[1].x = 800; }
      while (h.st === 'warn' && h.t > at) idle(s);
      press(s, { u: true });
      while (!resting(h)) idle(s);
      if (s.f[0].hp === 100) safe++;
    }
    assert.ok(safe >= 8, `${id} has ${safe} frames to do it in`);
  }
});

test('the paddles and the syringe take turns', () => {
  const s = start(), seen = new Set<string>();
  while (s.clock > 60) {
    idle(s);
    for (const f of s.f) f.hp = 100;
    const awake = new Set(s.arena.hazards.filter((h) => h.st !== 'rest').map((h) => h.spec.kind));
    assert.ok(awake.size < 2);
    for (const kind of awake) seen.add(kind);
  }
  assert.deepEqual([...seen], ['paddles', 'syringe']);
});

test('a good CPU gets away from both, and jumps when it is too late to walk', () => {
  for (const [kind, left] of [['paddles', 100], ['syringe', 100], ['paddles', 12]] as const) {
    const s = start(), ai = new AI(0, 1), h = only(s, kind);
    while (resting(h) || h.t > left) { idle(s); s.f[0].x = h.spec.x ?? 100; s.f[1].x = 100; if (kind === 'paddles') s.f[1].x = 855; }
    s.f[1].x = 855;
    const seen: Ev[] = [];
    while (!resting(h)) {
      s.step([{ ...ai.think(s), press: null }, noInput()]);
      seen.push(...s.ev.splice(0));
    }
    assert.ok(!seen.some((e) => e.e === 'hit' && e.vic === 0), `${kind} with ${left} to go`);
  }
});

test('there is room to be operated on, even against a wall', () => {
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
      while (s.phase === 'finisher' && s.pt < OP.kill - 2) idle(s);
      assert.ok(Math.abs(v.x) <= STAGE.half - 200, `${id} at ${x}: both halves are clear of the wall`);
      assert.ok(Math.abs(w.x) <= STAGE.half - 60);
      assert.ok(Math.abs(w.x - v.x) > 220, `${id} at ${x}: the winner is ${Math.abs(w.x - v.x)} away`);
      assert.equal(Math.sign(v.x - w.x), w.face);
    }
});
