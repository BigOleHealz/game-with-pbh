// Whatever comes at a fighter, something they can do gets them out of it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI, CPU } from '../src/ai.ts';
import { CHARS, moveOf, ROSTER, type CharId, type MoveId } from '../src/moves.ts';
import { noInput, Sim, type Btn, type Ev, type Input } from '../src/sim.ts';

type Hold = Partial<Input>;
function setup(a: CharId, b: CharId = 'vesna', gap = 140) {
  const s = new Sim(a, b), [f, v] = s.f, seen: Ev[] = [];
  s.arena.hazards.length = 0;
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  f.x = -gap / 2; v.x = gap / 2;
  const step = (mine: Hold = {}, theirs: Hold = {}) => {
    s.step([{ ...noInput(), ...mine }, { ...noInput(), ...theirs }]);
    seen.push(...s.ev.splice(0));
  };
  const until = (done: () => unknown, mine: Hold = {}, theirs: Hold = {}) => {
    for (let n = 0; n < 500; n++) { if (done()) return; step(mine, theirs); }
    throw new Error('never happened');
  };
  /** Hits on the second fighter. */
  const hits = () => seen.filter((e) => e.e === 'hit' && e.vic === 1).length;
  const count = (e: Ev['e']) => seen.filter((q) => q.e === e).length;
  return { s, f, v, step, until, hits, count };
}

test('the next blow of a string can be blocked low, even if the last one was blocked standing', () => {
  for (const [id, first, next] of [['stache', { d: true, press: 'lp' }, { press: 'lk' }], ['dusty', { d: true, press: 'lp' }, { d: true, press: 'lk' }]] as [CharId, Hold, Hold][]) {
    for (const d of [true, false]) {
      const g = setup(id);
      g.step(first, { r: true });
      g.until(() => g.v.st === 'block', {}, { r: true });
      g.until(() => g.s.hitstop === 0, {}, { r: true });
      g.step(next, { r: true, d });
      for (let n = 0; n < 60; n++) g.step({}, { r: true, d });
      assert.equal(g.hits(), d ? 0 : 1, `${id}, ${d ? 'crouching' : 'standing'}`);
    }
  }
});

/** Knock them down, then attack `wait` ticks after they hit the floor. */
function ambush(id: CharId, press: Btn, dir: Hold, wait: number, theirs: (g: ReturnType<typeof setup>) => Hold) {
  const g = setup(id);
  g.step({ d: true, press: 'lk' });
  g.until(() => g.v.st === 'down');
  const before = g.hits();
  for (let n = 0; n < wait; n++) g.step({}, theirs(g));
  g.until(() => g.f.st === 'idle', {}, theirs(g));
  g.step({ ...dir, press }, theirs(g));
  for (let n = 0; n < 90; n++) g.step({}, theirs(g));
  return g.hits() - before;
}

test('getting up into an attack: holding back the right way blocks it on the very first tick', () => {
  const away = (g: ReturnType<typeof setup>): Hold => (g.v.x >= g.f.x ? { r: true, d: true } : { l: true, d: true });
  for (let wait = 0; wait < 50; wait++) {
    // low, and out of thin air behind them
    assert.equal(ambush('vesna', 'lk', { d: true }, wait, away), 0, `sweep after ${wait}`);
    assert.equal(ambush('vesna', 'sp', { d: true }, wait, away), 0, `blink after ${wait}`);
  }
});

test("getting up into Skull Splitter, which can't be blocked: a jump always gets away", () => {
  const up = (g: ReturnType<typeof setup>): Hold => (g.v.st === 'getup' || g.v.st === 'idle' ? { u: true, r: true } : { d: true });
  const still = (): Hold => ({ r: true, d: true });
  let caught = 0;
  for (let wait = 0; wait < 26; wait++) {
    // it is over by the time they land
    assert.equal(ambush('gozan', 'sp', { l: true }, wait, up), 0, `after ${wait}`);
    caught += ambush('gozan', 'sp', { l: true }, wait, still);
  }
  assert.ok(caught > 5, 'and it does catch someone who only blocks');
});

test('nobody is put to sleep twice in one combo', () => {
  const g = setup('snooze');
  g.f.pips = 2;
  g.step({ press: 'hp' });
  g.until(() => g.v.st === 'asleep');
  g.until(() => g.f.st === 'idle');
  g.f.x = g.v.x - 120;
  g.f.pips = 2;
  g.step({ press: 'hp' });
  g.until(() => g.hits() === 2);
  assert.equal(g.v.st, 'hurt');
  assert.equal(g.count('trait'), 1);
});

test('someone caught in the air by jab after jab falls out after two', () => {
  for (const id of ROSTER) {
    if (moveOf(id, 'cl').lvl === 'low') continue; // too close to the floor
    const g = setup(id, 'vesna', 120);
    g.step({}, { u: true });
    g.v.y = -60; g.v.vy = 0;
    for (let n = 0; n < 160 && !(g.hits() && g.v.st === 'down'); n++) {
      g.f.x = g.v.x - 120;
      g.step({ d: true, press: ['idle', 'crouch'].includes(g.f.st) ? 'lp' : null });
    }
    assert.ok(g.hits() >= 1 && g.hits() <= 2, `${id}: ${g.hits()}`);
  }
});

test('every plain shot that flies straight can be ducked or jumped by everyone', () => {
  /** Whether it goes by without being touched or blocked. */
  const clears = (a: CharId, b: CharId, mv: MoveId, wait: number | 'duck') => {
    const g = setup(a, b, 560);
    g.step({ press: 'sp' });
    g.until(() => g.s.proj.length, {}, { d: wait === 'duck' });
    for (let n = 0; g.s.proj.length; n++) g.step({}, wait === 'duck' ? { d: true } : { u: n === wait, l: n >= wait });
    return !g.hits() && !g.count('block');
  };
  for (const a of ROSTER) {
    const { proj } = moveOf(a, 'sp');
    if (!proj?.speed) continue;
    for (const b of ROSTER) {
      const jumps = Array.from({ length: 60 }, (_, n) => n).filter((n) => clears(a, b, 'sp', n)).length;
      assert.ok(clears(a, b, 'sp', 'duck') || jumps >= 10, `${CHARS[a].name} at ${CHARS[b].name}: ${jumps} ways to jump it`);
    }
  }
});

test('the hardest CPU has an answer to one shot over and over', () => {
  // by name, so that a new fighter doesn't change which matches these are
  const as: CharId[] = ['vesna', 'gozan', 'dusty', 'ace', 'stache', 'snooze'];
  for (const id of ['ace', 'vesna', 'dusty', 'folly'] as const) {
    let won = 0;
    const N = ROSTER.length * 4; // everybody as often as the next
    for (let seed = 1; seed <= N; seed++) {
      const s = new Sim(id, as[seed % as.length], seed), cpu = new AI(1, CPU.nightmare);
      for (let n = 0; n < 72000 && s.f.every((f) => f.wins < 2); n++) {
        s.step([{ ...noInput(), press: n % 12 ? null : 'sp' }, cpu.think(s)]);
        s.ev.length = 0;
      }
      won += +(s.f[1].wins >= 2);
    }
    assert.ok(won > N / 2, `it beat ${id} ${won} times out of ${N}`);
  }
});

test('the hardest CPU is not fooled by someone who only blocks and hits back', () => {
  for (const id of ['ace', 'stache'] as const) {
    let lost = 0;
    const N = 12;
    for (let seed = 1; seed <= N; seed++) {
      const s = new Sim(id, ROSTER[seed % ROSTER.length], seed), cpu = new AI(1, CPU.nightmare), [f, o] = s.f;
      for (let n = 0; n < 72000 && s.f.every((q) => q.wins < 2); n++) {
        const i = noInput(), m = o.st === 'attack' ? moveOf(o.ch, o.mv!) : null;
        i[o.x >= f.x ? 'l' : 'r'] = true;
        i.d = !o.y;
        if (m && o.t > m.s + m.a && Math.abs(o.x - f.x) < 230 && !f.buf.length) {
          i.l = i.r = i.d = false;
          i.press = 'lk';
        }
        s.step([i, cpu.think(s)]);
        s.ev.length = 0;
      }
      lost += +(f.wins >= 2);
    }
    assert.ok(lost <= N / 4, `${id} beat it ${lost} times out of ${N}`);
  }
});

test('the hardest CPU blocks an attack that keeps coming, and hits back', () => {
  for (const [id, mv] of [['dusty', 'lp'], ['snooze', 'cl'], ['snooze', 'lk'], ['stache', 'lk'], ['ace', 'lp'], ['vesna', 'hp'], ['vesna', 'sp'], ['dusty', 'dsp']] as const) {
    let lost = 0;
    // one trap leads into the next, so it can't be shut out like the rest. Before it had an answer, half got through
    const [N, most] = mv === 'dsp' ? [42, 14] : [12, 3], m = CHARS[id].moves[mv];
    for (let seed = 1; seed <= N; seed++) {
      const s = new Sim(id, ROSTER[seed % ROSTER.length], seed), cpu = new AI(1, CPU.nightmare), [f, o] = s.f;
      const range = m.proj ? Infinity : m.box[0] + m.box[2] + (m.adv ?? 0) * m.a + CHARS[o.ch].half - 15;
      for (let n = 0; n < 72000 && s.f.every((q) => q.wins < 2); n++) {
        const i = noInput();
        if (Math.abs(o.x - f.x) > range) i[o.x > f.x ? 'r' : 'l'] = true;
        else if (['idle', 'walk', 'crouch'].includes(f.st) && !f.buf.length) {
          i.d = mv === 'cl' || mv === 'dsp';
          i.press = mv === 'cl' ? 'lp' : mv === 'dsp' ? 'sp' : mv;
        }
        s.step([i, cpu.think(s)]);
        s.ev.length = 0;
      }
      lost += +(f.wins >= 2);
    }
    assert.ok(lost <= most, `${mv} from ${id} beat it ${lost} times out of ${N}`);
  }
});
