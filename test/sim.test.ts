import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { noInput, Sim, type Input } from '../src/sim.ts';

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
  press(s, { press: 'su' }, 330);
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

test('a double knockout gives the round to one side only, and either side can get it', () => {
  const winners = new Set<number>();
  for (let seed = 1; seed <= 20; seed++) {
    const s = new Sim('gozan', 'gozan', seed); fight(s);
    s.f[0].x = -70; s.f[1].x = 70;
    s.f[0].hp = s.f[1].hp = 1;
    s.step([{ ...noInput(), press: 'lp' }, { ...noInput(), press: 'lp' }]);
    for (let i = 0; i < 12; i++) s.step([noInput(), noInput()]);
    assert.equal(s.phase, 'ko');
    assert.equal(s.f[0].wins + s.f[1].wins, 1);
    assert.ok(s.f[s.winner].hp > 0);
    winners.add(s.winner);
  }
  assert.equal(winners.size, 2);
});

test('an ultimate beats a normal hit landing on the same frame', () => {
  for (const who of [0, 1] as const) {
    const s = new Sim('vesna', 'vesna'); fight(s);
    s.f[0].x = -70; s.f[1].x = 70;
    const [u, n] = [s.f[who], s.f[who ? 0 : 1]];
    s.set(u, 'attack'); u.mv = 'super'; u.t = 5;
    s.set(n, 'attack'); n.mv = 'lp'; n.t = 4;
    s.step([noInput(), noInput()]);
    assert.equal(n.st, 'held');
    assert.equal(u.hp, 100);
  }
});
