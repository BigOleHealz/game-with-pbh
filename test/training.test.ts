import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { ComboPlayer } from '../src/combos.ts';
import { CHARS, ROSTER, type CharId, type ComboLevel } from '../src/moves.ts';
import { noInput, ROUND_TIME, Sim, type Input } from '../src/sim.ts';
import { blows, strikeBox, Training, type Dummy } from '../src/training.ts';

const LEVELS: ComboLevel[] = ['easy', 'medium', 'hard'];

function setup(a: CharId = ROSTER[0], b: CharId = ROSTER[1], gap = 140, dummy: Dummy = 'stand') {
  const s = new Sim(a, b, 1, undefined, false),
    t = new Training(),
    ai = new AI(1);
  t.dummy = dummy;
  t.reset(s);
  const [you, them] = s.f;
  you.x = -gap / 2;
  them.x = gap / 2;
  const step = (mine: Partial<Input> = {}) => {
    s.step([{ ...noInput(), ...mine }, t.input(s, ai)]);
    s.ev.length = 0;
    t.after(s);
  };
  const run = (n: number, mine: Partial<Input> = {}) => {
    for (let i = 0; i < n; i++) step(mine);
  };
  return { s, t, you, them, step, run };
}

test('practice starts at once, and health, meter and the clock never run out', () => {
  const { s, you, them, step, run } = setup();
  assert.equal(s.phase, 'fight');
  for (let n = 0; n < 40; n++) {
    step({ press: 'hp' });
    run(60);
    if (Math.abs(them.x - you.x) > 160) you.x = them.x - 140;
    assert.ok(them.hp > 0, 'never dies');
  }
  run(90);
  assert.equal(them.hp, 100);
  assert.equal(you.meter, 100);
  assert.equal(s.clock, ROUND_TIME);
  assert.equal(s.phase, 'fight');
});

test('even the last point of health is safe', () => {
  const { s, them, step, run } = setup();
  them.hp = 1;
  step({ press: 'hp' });
  run(40);
  assert.equal(s.phase, 'fight');
  assert.ok(them.hp > 0);
});

test('a reset puts both fighters back with everything full', () => {
  const { s, t, you, them, run } = setup();
  run(60, { r: true });
  them.hp = 30;
  you.meter = 3;
  t.done = 2;
  t.reset(s);
  assert.deepEqual([s.f[0].x, s.f[1].x, s.f[0].meter, s.f[1].hp, s.phase, t.done], [-210, 210, 100, 100, 'fight', 0]);
  assert.equal(s.ev.length, 0);
});

test('the dummy stands, crouches, jumps or fights back', () => {
  const seen = (dummy: Dummy) => {
    const { them, step } = setup(ROSTER[0], ROSTER[1], 500, dummy),
      states = new Set<string>();
    for (let i = 0; i < 300; i++) {
      step();
      states.add(them.st);
    }
    return states;
  };
  assert.deepEqual([...seen('stand')], ['idle']);
  assert.deepEqual([...seen('crouch')], ['crouch']);
  assert.ok(seen('jump').has('jump'));
  assert.ok(seen('fight back').has('attack'));
});

test('a blocking dummy blocks high, low and from above, without parrying', () => {
  for (const a of ROSTER)
    for (const [name, inputs] of [
      ['light', [{ press: 'lp' }]],
      ['sweep', [{ d: true, press: 'lk' }]],
      ['air heavy', [{ u: true, r: true }, ...Array(20).fill({}), { press: 'hp' }]],
    ] as [string, Partial<Input>[]][]) {
      const { them, step } = setup(a, ROSTER[1], name === 'air heavy' ? 280 : 140, 'block'),
        states = new Set<string>();
      for (const i of inputs) step(i);
      for (let i = 0; i < 60; i++) {
        step();
        states.add(them.st);
      }
      assert.ok(states.has('block'), `${a} ${name}: ${[...states]}`);
      assert.ok(!states.has('hurt') && !states.has('down'), `${a} ${name}: ${[...states]}`);
      assert.equal(them.hp, 100);
    }
});

test('every fighter can finish all three challenges on the standing dummy', () => {
  for (const a of ROSTER)
    for (const level of LEVELS) {
      const { t, you, step } = setup(a, a),
        p = new ComboPlayer(CHARS[a].combos[level]);
      t.challenge = level;
      let most = 0;
      for (let i = 0; i < 400 && !t.cleared.size; i++) {
        step(p.think(you));
        most = Math.max(most, t.done);
      }
      assert.deepEqual([...t.cleared], [`${a} ${level}`], `${a} ${level}: got ${most} of ${blows(you, level).length}`);
    }
});

test('a wrong hit or a dropped combo starts the challenge over', () => {
  const { t, you, them, step, run } = setup();
  const want = blows(you, 'easy');
  step({ press: 'lp' });
  run(8);
  assert.equal(t.done, want[0] === 'lp' ? 1 : 0);
  run(90);
  assert.equal(them.st, 'idle');
  assert.equal(t.done, 0);
  assert.equal(t.cleared.size, 0);
});

test('hits, damage and frame advantage are kept for the last attack', () => {
  const { s, t, you, step, run } = setup();
  step({ press: 'lp' });
  assert.ok(strikeBox(s, 0) === null, 'nothing to hit with while winding up');
  run(CHARS[you.ch].moves.lp.s - 1);
  run(80);
  assert.equal(t.combo.hits, 1);
  assert.ok(t.combo.dmg > 0);
  assert.equal(t.last?.mv, 'lp');
  assert.equal(typeof t.last?.adv, 'number');
  // a sweep floors them
  you.x = s.f[1].x - 120;
  step({ d: true, press: 'lk' });
  run(80);
  assert.equal(t.last?.adv, 'down');
});
