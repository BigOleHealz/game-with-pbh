import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { CHARS } from '../src/moves.ts';
import { noInput, Sim, type Input, ROUND_TIME, SUDDEN } from '../src/sim.ts';

const fight = (s: Sim) => { while (s.phase === 'intro') s.step([noInput(), noInput()]); };
const press = (s: Sim, p: Partial<Input>, n = 60) => { s.step([{ ...noInput(), ...p }, noInput()]); for (let i = 0; i < n; i++) s.step([noInput(), noInput()]); };

test('CPU vs CPU matches always reach an end, in bounds, for many seeds', () => {
  const styles = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) {
    const s = new Sim(seed % 2 ? 'vesna' : 'gozan', seed % 3 ? 'gozan' : 'vesna', seed);
    const a = new AI(0), b = new AI(1);
    let n = 0;
    while (s.phase !== 'end' && n++ < 90000) {
      s.step([a.think(s), b.think(s)]);
      for (const f of s.f) {
        assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y));
        assert.ok(f.hp >= 0 && f.hp <= 100 && f.y <= 0);
        assert.ok(Math.abs(f.x) <= s.arena.def.half + 220);
      }
      for (const e of s.ev) if (e.e === 'dice') styles.add(e.style);
      s.ev.length = 0;
    }
    assert.equal(s.phase, 'end', `seed ${seed} never finished`);
    assert.equal(s.f[s.winner].wins, 2);
  }
  assert.ok(styles.has('petals') && styles.has('tear'), [...styles].join());
});

test('a light attack in range hurts; holding back blocks it', () => {
  for (const block of [false, true]) {
    const s = new Sim('vesna', 'gozan'); fight(s);
    s.f[0].x = -70; s.f[1].x = 70;
    const hold = { ...noInput(), r: block };
    s.step([noInput(), hold]);
    s.step([{ ...noInput(), press: 'lp' }, hold]);
    for (let i = 0; i < 12; i++) s.step([noInput(), hold]);
    assert.equal(s.f[1].hp > 99, block);
    assert.equal(s.f[1].st === 'block', block);
  }
});

test('super needs full meter, then lands its whole sequence', () => {
  const s = new Sim('gozan', 'vesna'); fight(s);
  s.f[0].x = -70; s.f[1].x = 70;
  press(s, { press: 'su' });
  assert.equal(s.f[1].hp, 100);
  s.f[0].meter = 100;
  press(s, { press: 'su' }, 360);
  assert.ok(s.f[1].hp < 75 && s.f[1].hp > 0, String(s.f[1].hp));
  assert.notEqual(s.f[1].st, 'held');
});

test('hits on the same frame trade, whichever side each player is on', () => {
  for (const press of ['lp', 'hp'] as const) {
    const s = new Sim('vesna', 'vesna'); fight(s);
    s.f[0].x = -70; s.f[1].x = 70;
    s.step([{ ...noInput(), press }, { ...noInput(), press }]);
    for (let i = 0; i < 30; i++) s.step([noInput(), noInput()]);
    assert.ok(s.f[0].hp < 100, press);
    assert.equal(s.f[0].hp, s.f[1].hp, press);
  }
});

test('a double knockout wins the round for nobody, and goes to sudden death', () => {
  const s = new Sim('gozan', 'gozan'); fight(s);
  s.f[0].x = -70; s.f[1].x = 70;
  s.f[0].hp = s.f[1].hp = 1;
  s.step([{ ...noInput(), press: 'lp' }, { ...noInput(), press: 'lp' }]);
  for (let i = 0; i < 12; i++) s.step([noInput(), noInput()]);
  assert.equal(s.phase, 'ko');
  assert.deepEqual(s.f.map((f) => [f.st, f.wins]), [['dead', 0], ['dead', 0]]);
  while (s.phase === 'ko') s.step([noInput(), noInput()]);
  assert.ok(s.sudden);
  assert.equal(s.round, 1);
  assert.equal(s.clock, SUDDEN.time);
  assert.deepEqual(s.f.map((f) => f.hp), [SUDDEN.hp, SUDDEN.hp]);
});

test('time out on equal health goes to sudden death, the first hit wins it, and the next round is normal', () => {
  const s = new Sim('vesna', 'vesna'); fight(s);
  const idle = () => s.step([noInput(), noInput()]);
  s.clock = 1;
  idle();
  assert.equal(s.phase, 'ko');
  while ((s.phase as string) !== 'fight') idle();
  assert.ok(s.sudden);
  s.f[0].x = -70; s.f[1].x = 70;
  s.step([{ ...noInput(), press: 'lp' }, noInput()]);
  for (let i = 0; i < 30; i++) idle();
  assert.deepEqual(s.f.map((f) => f.wins), [1, 0]);
  while ((s.phase as string) !== 'intro') idle();
  assert.equal(s.sudden, false);
  assert.equal(s.round, 2);
  assert.equal(s.clock, ROUND_TIME);
  assert.deepEqual(s.f.map((f) => f.hp), [100, 100]);
});

test('the last ten seconds tick, once each', () => {
  const s = new Sim('vesna', 'vesna'); fight(s);
  s.clock = 12 * 60;
  const ticks: number[] = [];
  for (let i = 0; i < 12 * 60; i++) {
    s.step([noInput(), noInput()]);
    for (const e of s.ev.splice(0)) if (e.e === 'tick') ticks.push(e.n);
  }
  assert.deepEqual(ticks, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
});

test('an ultimate beats a normal hit landing on the same frame', () => {
  for (const who of [0, 1] as const) {
    const s = new Sim('vesna', 'vesna'); fight(s);
    s.f[0].x = -70; s.f[1].x = 70;
    const [u, n] = [s.f[who], s.f[who ? 0 : 1]];
    s.set(u, 'attack'); u.mv = 'super'; u.t = CHARS.vesna.moves.super.s - 1;
    s.set(n, 'attack'); n.mv = 'lp'; n.t = 4;
    s.step([noInput(), noInput()]);
    assert.equal(n.st, 'held');
    assert.equal(u.hp, 100);
  }
});
