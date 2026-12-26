import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { CHARS, BOSS, ROSTER, SPECIALS, type CharId } from '../src/moves.ts';
import { ESCAPE, GRAB, LIFT, noInput, Sim, type Btn, type Ev, type Input } from '../src/sim.ts';

/** The boss of the ladder has to work like everyone else. */
const ALL = [...ROSTER, BOSS];

const BOTH = [0, 1] as const;
const SIDES = ['fwd', 'back'] as const;
/** A round under way, with `me` close enough to throw. Inputs are given from my side: r is towards the other. */
function setup(me: 0 | 1 = 0, a: CharId = 'vesna', b: CharId = 'vesna', gap = CHARS[a].half + CHARS[b].half + 30, at = 0) {
  const s = me ? new Sim(b, a) : new Sim(a, b);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  const f = s.f[me], v = s.f[me ? 0 : 1], dir = me ? -1 : 1;
  f.x = at - (dir * gap) / 2;
  v.x = f.x + dir * gap;
  const seen: Ev[] = [];
  const turn = (i: Partial<Input>): Input => ({ ...noInput(), ...i, l: !!(me ? i.r : i.l), r: !!(me ? i.l : i.r) });
  /** Directions are held for n steps. A press happens on the first. */
  const run = (n: number, mine: Partial<Input> = {}, theirs: Partial<Input> = {}) => {
    for (let i = 0; i < n; i++) {
      const p = turn({ ...mine, press: i ? null : mine.press }), q = turn({ ...theirs, press: i ? null : theirs.press });
      s.step(me ? [q, p] : [p, q]);
      seen.push(...s.ev.splice(0));
    }
  };
  const until = (done: () => boolean, mine: Partial<Input> = {}, theirs: Partial<Input> = {}) => {
    for (let n = 0; !done(); n++) {
      assert.ok(n < 400, `stuck: ${f.st} ${v.st}`);
      run(1, n ? { ...mine, press: null } : mine, n ? { ...theirs, press: null } : theirs);
    }
  };
  return { s, f, v, dir, seen, run, until };
}
const count = (ev: Ev[], e: Ev['e']) => ev.filter((x) => x.e === e).length;

for (const id of ALL)
  test(`${id}'s throws hurt every fighter, and end on the right side of them`, () => {
    for (const foe of ALL)
      for (const side of SIDES)
        for (const me of BOTH) {
          const g = setup(me, id, foe), name = `${side} on ${foe}`;
          g.run(1, { press: 'th', l: side === 'back' });
          g.until(() => g.f.st === 'idle');
          assert.ok(g.v.hp < 95 && g.v.hp > 80, `${name} left ${g.v.hp}`);
          assert.equal(g.f.hp, 100);
          assert.equal(Math.sign(g.v.x - g.f.x), side === 'back' ? -g.dir : g.dir, name);
          assert.deepEqual([g.f.lift, g.v.rot, g.v.lift], [0, 0, 0]);
          g.until(() => g.v.st === 'idle');
          assert.equal(g.v.y, 0);
        }
  });

test('throw data makes sense', () => {
  for (const id of ALL)
    for (const side of SIDES) {
      const { path, hits, end, turn = ESCAPE + 1, done } = CHARS[id].throws[side], name = `${id} ${side}`;
      const ats = path.map((p) => p.at);
      assert.deepEqual(ats, [...ats].sort((a, b) => a - b), name);
      for (const p of path) {
        assert.ok(p.y <= 0, name);
        if (p.at <= ESCAPE) assert.deepEqual([p.y, p.rot], [0, 0], `${name} waits until the escape is over`);
      }
      for (const h of hits) assert.ok(h.at > ESCAPE && h.at < end.at, name);
      assert.ok(turn > ESCAPE && turn < end.at && end.at < done, name);
    }
  const names = ALL.flatMap((id) => SIDES.map((k) => CHARS[id].throws[k].name));
  assert.equal(new Set(names).size, ALL.length * 2);
});

/** Every special that keeps hold of whoever it hits. */
const HOLDS = ALL.flatMap((id) => SPECIALS.flatMap((mv) => (CHARS[id].moves[mv].hold ? [{ id, mv, hold: CHARS[id].moves[mv].hold!, strong: CHARS[id].amped[mv].hold }] : [])));

test('a special that keeps hold of someone has sensible data too, and hurts more when powered up', () => {
  assert.ok(HOLDS.length >= 4);
  for (const { id, mv, hold, strong } of HOLDS) {
    const name = `${id} ${mv}`, ats = hold.path.map((p) => p.at);
    assert.deepEqual(ats, [...ats].sort((a, b) => a - b), name);
    for (const { y, up = 0 } of hold.path) assert.ok(y <= 0 && up <= 0, `${name} stays above the floor`);
    for (const h of hold.hits) assert.ok(h.at > 0 && h.at < hold.end.at, name);
    assert.ok((hold.turn ?? 1) < hold.done && hold.end.at < hold.done, name);
    const all = (h: typeof hold) => h.hits.reduce((sum, q) => sum + q.dmg, h.end.dmg);
    assert.ok(strong && all(strong) > all(hold) * 1.25, name);
  }
});

test('it takes hold of anyone it hits, from either side, and lets go of them on their back', () => {
  for (const { id, mv } of HOLDS)
    for (const foe of ALL)
      for (const me of BOTH) {
        const g = setup(me, id, foe), name = `${id} ${mv} on ${foe}`;
        g.run(1, { press: 'sp', r: mv === 'fsp', l: mv === 'bsp', d: mv === 'dsp' });
        g.until(() => g.v.st === 'held');
        assert.deepEqual([g.f.st, g.f.toss], ['throw', mv], name);
        // too late to get out of it
        g.run(12, {}, { press: 'th' });
        assert.equal(count(g.seen, 'part'), 0, name);
        g.until(() => g.f.st === 'idle');
        assert.ok(g.v.hp < 95 && g.v.hp > 72, `${name} left ${g.v.hp}`);
        assert.deepEqual([g.f.hp, g.f.lift, g.v.rot, g.v.lift], [100, 0, 0, 0], name);
        g.until(() => g.v.st === 'idle');
        assert.equal(g.v.y, 0);
      }
});

test('someone who blocks it, or is in the air, is not held', () => {
  for (const { id, mv } of HOLDS) {
    if (CHARS[id].moves[mv].lvl === 'crush') continue; // nobody blocks that
    const g = setup(0, id), { lvl } = CHARS[id].moves[mv];
    g.run(1, { press: 'sp', r: mv === 'fsp', l: mv === 'bsp', d: mv === 'dsp' }, { r: true, d: lvl === 'low' });
    g.until(() => g.f.landed || g.f.st === 'idle', {}, { r: true, d: lvl === 'low' });
    assert.equal(g.v.st, 'block', `${id} ${mv}`);
  }
  const g = setup(0, 'dusty');
  g.s.set(g.v, 'launched');
  Object.assign(g.v, { y: -90, vy: -4 });
  g.run(1, { press: 'sp', r: true });
  g.until(() => g.f.st === 'idle');
  assert.equal(g.f.toss === 'fsp' && g.f.st === 'throw', false);
});

test('no throw puts anyone under the floor', () => {
  for (const c of ALL)
    for (const side of SIDES)
      for (const { at, y, up = 0 } of CHARS[c].throws[side].path) {
        assert.ok(y <= 0, `${c} ${side} ${at}: the victim`);
        assert.ok(up <= 0, `${c} ${side} ${at}: the thrower`);
      }
});

test('blocking, standing or crouching, does not stop a throw', () => {
  for (const me of BOTH)
    for (const d of [false, true]) {
      const g = setup(me);
      g.run(1, { press: 'th' }, { r: true, d });
      g.until(() => g.v.st === 'held', {}, { r: true, d });
    }
});

test('the same buttons escape during a short window, and not after it', () => {
  for (const me of BOTH)
    for (const [wait, out] of [[1, true], [ESCAPE - 1, true], [ESCAPE + 1, false]] as const) {
      const g = setup(me);
      g.run(1, { press: 'th' });
      g.until(() => g.v.st === 'held');
      g.until(() => g.f.t === wait);
      g.run(20, {}, { press: 'th' });
      assert.equal(count(g.seen, 'part'), +out, `after ${wait}`);
      assert.equal(g.v.hp === 100, out);
      if (!out) continue;
      g.until(() => g.f.st === 'idle' && g.v.st === 'idle');
      assert.ok(Math.abs(g.f.x - g.v.x) > 180, 'pushed apart');
    }
});

test('other buttons do not escape', () => {
  for (const press of ['lp', 'lk', 'hp', 'gr', 'sp', 'su'] as Btn[]) {
    const g = setup();
    g.run(1, { press: 'th' });
    g.until(() => g.v.st === 'held');
    g.run(10, {}, { press });
    assert.equal(count(g.seen, 'part'), 0, press);
  }
});

test('two throws at once cancel out', () => {
  for (const late of [0, 3]) {
    const g = setup();
    if (late) g.run(late, { press: 'th' });
    g.run(12, late ? {} : { press: 'th' }, { press: 'th' });
    assert.equal(count(g.seen, 'part'), 1);
    assert.deepEqual([g.f.hp, g.v.hp], [100, 100]);
  }
});

test('a jump gets away, and leaves the thrower open', () => {
  for (const me of BOTH) {
    const g = setup(me);
    g.run(1, { press: 'th' }, { u: true });
    g.run(GRAB.to + 4);
    assert.equal(count(g.seen, 'grab'), 0);
    assert.equal(g.f.st, 'grab');
    assert.equal(g.v.st, 'jump');
  }
});

test('a light attack pressed at the same time beats a throw, for every fighter', () => {
  for (const id of ALL)
    for (const me of BOTH) {
      const g = setup(me, 'gozan', id);
      g.run(20, { press: 'th' }, { press: 'lp' });
      assert.equal(count(g.seen, 'grab'), 0, id);
      assert.ok(g.f.hp < 100, id);
    }
});

test('being hit out of a grab is a counter hit', () => {
  const g = setup();
  g.run(1, { press: 'th' }, { press: 'lp' });
  g.until(() => g.f.st === 'hurt');
  const hit = g.seen.find((e) => e.e === 'hit');
  assert.ok(hit?.e === 'hit' && hit.counter);
});

test('the last blow of a throw is the hardest', () => {
  for (const id of ALL)
    for (const side of SIDES) {
      const g = setup(0, id);
      g.run(1, { press: 'th', l: side === 'back' });
      g.until(() => g.f.st === 'idle');
      const powers = g.seen.flatMap((e) => (e.e === 'hit' ? [e.power] : []));
      assert.equal(powers.pop(), 'special', `${id} ${side}`);
      assert.ok(powers.every((p) => p === 'light' || p === 'heavy'), `${id} ${side}`);
    }
});

test('a throw beats a slow attack', () => {
  const g = setup();
  g.run(1, { press: 'th' }, { press: 'hp' });
  g.until(() => g.v.st === 'held');
});

test('a throw out of reach misses, and can be punished', () => {
  const g = setup(0, 'vesna', 'vesna', 300);
  g.run(GRAB.end - 1, { press: 'th' });
  assert.equal(g.f.st, 'grab');
  assert.equal(count(g.seen, 'grab'), 0);
  g.run(2);
  assert.equal(g.f.st, 'idle');
});

test('nobody can be thrown while blocking a hit, being hit, or just getting up', () => {
  for (const st of ['block', 'hurt', 'down', 'getup', 'launched'] as const) {
    const g = setup();
    g.s.set(g.v, st);
    g.v.stun = 30;
    if (st === 'launched') g.v.y = -50;
    g.s.set(g.f, 'grab');
    g.f.t = GRAB.from - 1;
    g.run(1);
    assert.equal(g.f.st, 'grab', st);
  }
  const g = setup();
  g.s.set(g.v, 'getup');
  g.until(() => g.v.st === 'idle');
  g.s.set(g.f, 'grab');
  g.f.t = GRAB.from - 1;
  g.run(1);
  assert.equal(g.f.st, 'grab', 'time to jump after getting up');
});

test('buttons pressed a few frames apart still throw', () => {
  for (const press of ['lp', 'lk'] as const) {
    const g = setup();
    g.run(3, { press });
    g.run(1, { press: 'th' });
    g.until(() => g.v.st === 'held');
    assert.equal(g.v.hp, 100);
  }
});

test('in the middle of a combo, light and kick pressed together are a kick', () => {
  const g = setup();
  g.run(1, { press: 'lp' });
  g.until(() => g.f.landed);
  g.run(1, { press: 'th' });
  g.until(() => g.f.mv === 'lk');
  g.until(() => g.f.landed);
  assert.equal(g.f.combo, 2);
});

test('in the air it is an air kick', () => {
  const g = setup();
  g.run(6, { u: true });
  g.run(1, { press: 'th' });
  g.until(() => g.f.mv === 'alk');
});

test('lifting a boulder still works next to one, and throwing works on someone carrying one', () => {
  const g = setup(0, 'vesna', 'vesna', 100, 0);
  const stone = g.s.arena.objects[1];
  g.v.x = stone.x;
  g.f.x = stone.x - 100;
  g.run(LIFT + 2, {}, { press: 'gr' });
  assert.equal(g.v.st, 'carry');
  g.run(1, { press: 'th' });
  g.until(() => g.v.st === 'held');
  g.run(8);
  assert.equal(stone.by, null, 'dropped');
});

test('everyone stays inside the arena when thrown against either wall', () => {
  for (const id of ALL)
    for (const side of SIDES)
      for (const wall of [-1, 1]) {
        const g = setup(0, id, 'gozan');
        const lim = g.s.arena.def.half - 60;
        g.f.x = wall < 0 ? -lim : lim - 120;
        g.v.x = g.f.x + 120;
        g.run(1, { press: 'th', l: side === 'back' });
        g.until(() => {
          for (const q of g.s.f) assert.ok(Math.abs(q.x) <= lim + 1, `${id} ${side} ${q.st} at ${q.x}`);
          return g.f.st === 'idle';
        });
        assert.ok(count(g.seen, 'grab') === 1);
      }
});

test('a throw can win a round, but only with its last blow', () => {
  for (const id of ALL)
    for (const side of SIDES)
      for (const wins of BOTH) {
        const g = setup(0, id, 'vesna');
        g.v.hp = 1;
        g.f.wins = wins;
        g.run(1, { press: 'th', l: side === 'back' });
        g.until(() => g.s.phase !== 'fight');
        assert.equal(g.f.t, CHARS[id].throws[side].end.at, id);
        assert.equal(g.s.phase, wins ? 'dizzy' : 'ko');
        g.until(() => g.f.st === 'idle');
        assert.equal(g.v.hp, 0);
      }
});

test('if time runs out during a throw, nobody is left hanging', () => {
  for (const leader of BOTH) {
    const g = setup(0, 'gozan');
    g.s.f[leader].hp = 100;
    g.s.f[leader ? 0 : 1].hp = 50;
    g.run(1, { press: 'th' });
    g.until(() => g.v.y < -150);
    g.s.clock = 1;
    g.run(90);
    assert.equal(g.s.phase, 'ko');
    assert.deepEqual([g.f.y, g.v.y, g.f.lift, g.v.rot], [0, 0, 0, 0]);
    assert.notEqual(g.v.st, 'held');
  }
});

test('the CPU throws someone who only blocks, and more than someone who fights', () => {
  let walls = 0, fights = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = new Sim('vesna', 'gozan', seed), cpu = new AI(0, 0.42);
    let throws = 0;
    for (let n = 0; n < 60 * 30 && s.f[0].wins === 0; n++) {
      const i = noInput();
      if (s.phase === 'fight') { i[s.f[0].x < s.f[1].x ? 'r' : 'l'] = true; i.d = n % 200 < 100; }
      s.step([cpu.think(s), i]);
      throws += count(s.ev.splice(0), 'grab');
    }
    assert.ok(throws > 0, `seed ${seed}`);
    walls += throws;
    const t = new Sim('vesna', 'gozan', seed), a = new AI(0, 0.42), b = new AI(1, 0.42);
    for (let n = 0; n < 60 * 30 && t.f[0].wins === 0; n++) {
      t.step([a.think(t), b.think(t)]);
      for (const e of t.ev.splice(0)) if (e.e === 'grab' && t.f[0].st === 'throw') fights++;
    }
  }
  assert.ok(walls > fights * 2, `${walls} against ${fights}`);
});

test('the CPU escapes some throws, and better players escape more', () => {
  const escapes = (skill: number) => {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = setup();
      g.s.seed = seed;
      const cpu = new AI(1, skill);
      g.run(1, { press: 'th' });
      g.until(() => g.v.st === 'held');
      for (let k = 0; k < 30; k++) g.s.step([noInput(), cpu.think(g.s)]);
      n += +(g.v.hp === 100);
    }
    return n;
  };
  const weak = escapes(0.3), strong = escapes(0.9);
  assert.ok(weak > 10 && strong > weak + 30 && strong < 190, `${weak} ${strong}`);
});
