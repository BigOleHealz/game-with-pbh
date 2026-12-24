import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { ROSTER, type CharId } from '../src/moves.ts';
import { HURL, LIFT, noInput, Sim, type Btn, type Ev, type Input } from '../src/sim.ts';
import { STAGES, type StageDef } from '../src/stages.ts';

const STAGE: StageDef = STAGES.abattoir;
const BOTH = [0, 1] as const;
const start = (a: CharId = 'vesna', b: CharId = 'gozan', stage = STAGE) => {
  const s = new Sim(a, b, 1, stage);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  return s;
};
const idle = (s: Sim) => s.step([noInput(), noInput()]);
/** `me` presses something, the other does nothing. */
const press = (s: Sim, me: 0 | 1, mine: Partial<Input>) => {
  const a = { ...noInput(), ...mine };
  s.step(me ? [noInput(), a] : [a, noInput()]);
};

test('it is the same for both players', () => {
  const mirror = (xs: (number | undefined)[]) => xs.map((x) => -x! || 0).sort((a, b) => a - b);
  const sorted = (xs: (number | undefined)[]) => xs.map((x) => x!).sort((a, b) => a - b);
  for (const kind of new Set(STAGE.objects.map((o) => o.kind))) {
    const xs = STAGE.objects.filter((o) => o.kind === kind).map((o) => o.x);
    assert.deepEqual(mirror(xs), sorted(xs), kind);
  }
  const saws = STAGE.hazards.filter((h) => h.x !== undefined);
  assert.deepEqual(mirror(saws.map((h) => h.x)), sorted(saws.map((h) => h.x)));
  assert.ok(saws.every((h) => h.to === -h.x!));
  assert.ok(STAGE.hazards.every((h) => h.warn >= 60));
});

test('everything in it can be lifted and thrown', () => {
  for (const [i, o] of STAGE.objects.entries()) {
    const s = start();
    s.f[0].x = s.arena.objects[i].x;
    s.f[1].x = o.x > 0 ? o.x - 330 : o.x + 330;
    const seen: Ev[] = [];
    press(s, 0, { press: 'gr' });
    for (let n = 0; n < LIFT + 1; n++) idle(s);
    assert.equal(s.f[0].st, 'carry', o.kind);
    press(s, 0, { press: 'hp' });
    for (let n = 0; n < HURL.end + 60; n++) { idle(s); seen.push(...s.ev.splice(0)); }
    assert.ok(seen.some((e) => e.e === 'object' && e.kind === o.kind && e.st === 'break'), o.kind);
    assert.ok(s.f[1].hp < 100, o.kind);
  }
});

test('the saws run the whole floor, pass each other in the middle, and go back to their ends', () => {
  const s = start(), [left, right] = s.arena.hazards;
  s.f[0].x = -855; s.f[1].x = 855;
  while (left.st !== 'on') idle(s);
  assert.deepEqual([left.x, right.x], [-790, 790]);
  while (left.st === 'on') {
    assert.ok(Math.abs(left.x + right.x) < 1e-6);
    idle(s);
  }
  assert.ok(left.x > 750 && right.x < -750, 'all the way across');
  while (left.st !== 'warn') idle(s);
  assert.deepEqual([left.x, right.x], [-790, 790]);
});

test('everyone can jump a saw, and it cuts whoever stays on the floor, once', () => {
  for (const id of ROSTER) {
    for (const jump of [true, false]) {
      const s = start(id, id), saw = s.arena.hazards[0];
      s.arena.hazards.splice(1); // one saw at a time
      while (saw.st !== 'on') { idle(s); s.f[0].x = 0; s.f[1].x = 850; }
      while (saw.x < -130) idle(s);
      press(s, 0, { u: jump });
      const seen: Ev[] = [];
      while (saw.st === 'on') { idle(s); seen.push(...s.ev.splice(0)); }
      assert.equal(s.f[0].hp === 100, jump, `${id} ${jump ? 'jumps' : 'stands'}`);
      assert.equal(seen.filter((e) => e.e === 'hit' && e.vic === 0).length, jump ? 0 : 1);
    }
  }
});

test('there is time to walk out from under the cleaver, for everyone', () => {
  for (const id of ROSTER) {
    const s = start(id, id), cleaver = s.arena.hazards[2];
    s.arena.hazards.splice(0, 2);
    while (cleaver.st === 'rest') { idle(s); s.f[0].x = 195; s.f[1].x = 205; }
    assert.ok(Math.abs(cleaver.x - 200) < 1);
    s.f[1].x = 800;
    const over = () => cleaver.st === 'rest';
    while (!over()) press(s, 0, { l: true });
    assert.deepEqual(s.f.map((f) => f.hp), [100, 100], id);
  }
});

test('the saws and the cleaver take turns', () => {
  const s = start(), seen = new Set<string>();
  while (s.clock > 60) {
    idle(s);
    for (const f of s.f) f.hp = 100;
    const awake = new Set(s.arena.hazards.filter((h) => h.st !== 'rest').map((h) => h.spec.kind));
    assert.ok(awake.size < 2);
    for (const kind of awake) seen.add(kind);
  }
  assert.deepEqual([...seen], ['saw', 'cleaver']);
});

test('a good CPU jumps the saws, from anywhere', () => {
  for (const x of [-500, -200, 0, 200, 500])
    for (const me of BOTH) {
      const s = start(), ai = new AI(me, 1), saw = s.arena.hazards[me];
      s.arena.hazards = [saw];
      while (saw.st !== 'on') idle(s);
      s.f[me].x = x; s.f[me ? 0 : 1].x = 855;
      const hurt: Ev[] = [];
      while (saw.st === 'on') {
        const mine = { ...ai.think(s), press: null };
        s.step(me ? [noInput(), mine] : [mine, noInput()]);
        hurt.push(...s.ev.splice(0).filter((e) => e.e === 'hit' && e.vic === me));
      }
      assert.deepEqual(hurt, [], `player ${me + 1} at ${x}`);
    }
});

/** Player `me` has won the match and stands `gap` from a dizzy opponent, who is at x. */
function won(id: CharId, me: 0 | 1, x: number, gap: number, stage = STAGE) {
  const s = start(id, id, stage), w = s.f[me], v = s.f[me ? 0 : 1];
  w.wins = 1;
  v.hp = 1;
  w.x = 0;
  v.x = me ? -100 : 100;
  press(s, me, { press: 'lp' });
  for (let i = 0; i < 300 && s.phase !== 'dizzy'; i++) idle(s);
  assert.equal(s.phase, 'dizzy');
  while (w.st !== 'idle') idle(s);
  v.x = x;
  w.x = x + (me ? gap : -gap);
  idle(s);
  s.ev.length = 0;
  return { s, w, v };
}

test('light + kick in END THEM feeds the loser to the arena, for every winner, either side, anywhere', () => {
  for (const id of ROSTER)
    for (const me of BOTH)
      for (const x of [-830, 0, 830]) {
        const { s, v } = won(id, me, x, Math.abs(x) > 800 && Math.sign(x) === (me ? 1 : -1) ? -120 : 150);
        press(s, me, { press: 'th' });
        assert.deepEqual([s.phase, s.fed, s.finale.name], ['finisher', true, 'PRIME CUTS'], id);
        const seen: Ev[] = [];
        let hung = 0;
        for (let i = 0; i < 900 && s.phase === 'finisher'; i++) {
          idle(s);
          seen.push(...s.ev.splice(0));
          hung = Math.min(hung, v.lift);
          assert.ok(Math.abs(v.x) <= STAGE.half, 'inside the arena');
        }
        assert.equal(s.phase, 'end');
        assert.equal(s.winner, me);
        assert.ok(hung < -150, 'off the floor');
        assert.equal(seen.filter((e) => e.e === 'dice').length, 1);
        s.startRound();
        assert.equal(s.fed, false);
      }
});

test('the two buttons may be a few frames apart, and too far away they do nothing special', () => {
  for (const first of ['lp', 'lk'] as Btn[]) {
    const { s } = won('gozan', 0, 100, 150);
    press(s, 0, { press: first });
    idle(s);
    press(s, 0, { press: 'th' });
    assert.ok(s.fed, first);
  }
  const { s } = won('gozan', 0, 100, 600);
  press(s, 0, { press: 'th' });
  assert.deepEqual([s.phase, s.fed], ['dizzy', false]);
});

test('heavy is still the fighter’s own finisher, and the lake has none of its own', () => {
  const own = won('vesna', 0, 100, 150).s;
  press(own, 0, { press: 'hp' });
  assert.deepEqual([own.phase, own.fed], ['finisher', false]);
  assert.notEqual(own.finale.name, 'PRIME CUTS');
  const lake = won('vesna', 0, 100, 150, STAGES.lake).s;
  press(lake, 0, { press: 'th' });
  assert.equal(lake.phase, 'dizzy');
});

test('the CPU uses the arena finisher some of the time', () => {
  const used = new Set<boolean>();
  for (let seed = 1; seed < 40 && used.size < 2; seed++) {
    const { s } = won('vesna', 0, 100, 200), ai = new AI(0, 1);
    s.seed = seed;
    for (let i = 0; i < 400 && s.phase === 'dizzy'; i++) s.step([ai.think(s), noInput()]);
    if (s.phase === 'finisher') used.add(s.fed);
  }
  assert.equal(used.size, 2);
});
