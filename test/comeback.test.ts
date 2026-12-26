import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { CHARS, BOSS, ROSTER, type CharId } from '../src/moves.ts';
import { AMP, BREAKER, noInput, PARRY, ROLL, Sim, type Btn, type Ev, type Input } from '../src/sim.ts';

/** The boss of the ladder has to work like everyone else. */
const ALL = [...ROSTER, BOSS];

const BOTH = [0, 1] as const;
/** A round under way, `gap` apart. f attacks and v defends. Inputs are given from f's side: r is towards v,
 *  and is also the way v holds to block. */
function setup(me: 0 | 1 = 0, a: CharId = 'vesna', b: CharId = 'vesna', gap = 110, at = 0) {
  const s = me ? new Sim(b, a) : new Sim(a, b);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  const f = s.f[me], v = s.f[me ? 0 : 1], dir = me ? -1 : 1, seen: Ev[] = [];
  f.x = at - (dir * gap) / 2;
  v.x = f.x + dir * gap;
  const turn = (i: Partial<Input>): Input => ({ ...noInput(), ...i, l: !!(me ? i.r : i.l), r: !!(me ? i.l : i.r) });
  const step = (mine: Partial<Input> = {}, theirs: Partial<Input> = {}) => {
    const p = turn(mine), q = turn(theirs);
    s.step(me ? [q, p] : [p, q]);
    seen.push(...s.ev.splice(0));
  };
  const until = (done: () => boolean, mine: Partial<Input> = {}, theirs: Partial<Input> = {}) => {
    for (let n = 0; !done(); n++) {
      assert.ok(n < 600, `stuck: ${f.st} ${v.st}`);
      step(mine, theirs);
    }
  };
  const count = (e: Ev['e']) => seen.filter((x) => x.e === e).length;
  return { s, f, v, dir, seen, step, until, count };
}
type G = ReturnType<typeof setup>;

/** Knock v down, holding `i` on the floor, until they are up. Returns how far they went, away from f. */
function rise(g: G, i: Partial<Input>) {
  g.v.y = -1;
  g.s.set(g.v, 'launched');
  g.until(() => g.v.st === 'down');
  const x = g.v.x, ways = new Set<string>();
  g.until(() => g.v.st !== 'down', {}, i);
  let t = 0;
  g.until(() => (ways.add(g.v.st), t++, ['idle', 'walk', 'crouch'].includes(g.v.st)), {}, i);
  return { gone: (g.v.x - x) * g.dir, way: [...ways][0], t };
}

test('a knocked-down fighter gets up in place, or rolls either way', () => {
  for (const me of BOTH) {
    const stay = rise(setup(me, 'vesna', 'vesna', 500), {});
    assert.equal(stay.way, 'getup');
    assert.ok(Math.abs(stay.gone) < 1);
    assert.equal(rise(setup(me, 'vesna', 'vesna', 500), { r: true, d: true }).way, 'getup', 'down holds them in place');
    const away = rise(setup(me, 'vesna', 'vesna', 500), { r: true }), near = rise(setup(me, 'vesna', 'vesna', 500), { l: true });
    assert.deepEqual([away.way, near.way], ['roll', 'roll']);
    assert.ok(away.gone > 180 && near.gone < -180, `${away.gone} ${near.gone}`);
    assert.ok(away.t > stay.t, 'rolling takes longer');
  }
});

test('a roll goes past someone standing over them, and never out of the arena', () => {
  for (const me of BOTH) {
    const g = setup(me);
    rise(g, { l: true });
    assert.equal(Math.sign(g.v.x - g.f.x), -g.dir);
    const c = setup(me, 'vesna', 'vesna', 110, (me ? -1 : 1) * 2000);
    rise(c, { r: true });
    assert.ok(Math.abs(c.v.x) <= c.s.arena.def.half);
  }
});

test('nothing hits the start of a roll, and its end is open to strikes and throws', () => {
  const at = (t: number) => {
    const g = setup();
    g.s.set(g.v, 'roll');
    g.v.t = t;
    g.v.rollDir = 1;
    return g;
  };
  const early = at(1);
  early.f.st = 'attack';
  early.f.mv = 'lp';
  early.f.t = CHARS.vesna.moves.lp.s - 1;
  early.step();
  assert.equal(early.v.hp, 100);
  const late = at(ROLL.free);
  late.f.st = 'attack';
  late.f.mv = 'lp';
  late.f.t = CHARS.vesna.moves.lp.s - 1;
  late.step({}, { r: true });
  assert.ok(late.v.hp < 100, 'holding back is no help yet');
  const thrown = at(ROLL.free - 6);
  thrown.v.x = thrown.f.x + 40;
  thrown.step({ press: 'th' });
  thrown.until(() => thrown.v.st === 'held' || thrown.f.st === 'idle');
  assert.equal(thrown.v.st, 'held');
});

/** v is hit twice, and has this much meter. */
function comboed(meter: number, me: 0 | 1 = 0, a: CharId = 'vesna', b: CharId = 'vesna') {
  const g = setup(me, a, b);
  g.v.meter = meter;
  g.step({ press: 'lp' });
  g.until(() => g.f.combo === 1);
  g.step({ press: 'lk' });
  g.until(() => g.f.combo === 2);
  return g;
}

test('light + kick breaks out of any fighter\'s combo for half the meter', () => {
  for (const id of ALL)
    for (const foe of ALL)
      for (const me of BOTH) {
        const g = comboed(60, me, id, foe), { hp, meter } = g.v, mine = g.f.hp;
        g.step({}, { press: 'th' });
        g.until(() => g.count('breaker') > 0);
        assert.ok(Math.abs(meter - BREAKER.cost - g.v.meter) < 1e-9);
        assert.deepEqual([g.v.hp, g.f.hp, g.f.combo], [hp, mine, 0], 'nobody is hurt');
        g.until(() => g.f.st === 'idle' && g.v.st === 'idle');
        assert.ok(Math.abs(g.f.x - g.v.x) > 200, `${id} v ${foe}: thrown apart`);
      }
});

test('a breaker works in the air, and brings both of them down standing', () => {
  for (const me of BOTH) {
    const g = setup(me);
    g.v.meter = 100;
    g.step({ d: true, press: 'hp' });
    g.until(() => g.v.st === 'launched');
    g.until(() => g.f.y < -40, { u: true });
    g.step({ press: 'lp' });
    g.until(() => g.f.combo === 2);
    g.step({}, { press: 'th' });
    g.until(() => g.count('breaker') > 0);
    const ways = new Set<string>();
    g.until(() => (ways.add(g.v.st), ways.add(g.f.st), g.f.st === 'idle' && g.v.st === 'idle'));
    assert.deepEqual([...ways].sort(), ['idle', 'part']);
    assert.deepEqual([g.f.y, g.v.y], [0, 0]);
  }
});

test('no breaker without the meter, on the first hit, with other buttons, or from a throw tried too late', () => {
  const poor = comboed(BREAKER.cost - 20);
  poor.step({}, { press: 'th' });
  poor.until(() => poor.v.st === 'idle');
  assert.equal(poor.count('breaker'), 0);

  const once = setup();
  once.v.meter = 100;
  once.step({ press: 'lp' });
  once.until(() => once.f.combo === 1);
  once.step({}, { press: 'th' });
  once.until(() => once.v.st === 'idle' || once.v.st === 'grab');
  assert.equal(once.count('breaker'), 0);

  for (const press of ['lp', 'lk', 'hp', 'gr', 'sp', 'ex'] as Btn[]) {
    const g = comboed(60);
    g.step({}, { press });
    g.until(() => g.v.st !== 'hurt');
    assert.equal(g.count('breaker'), 0, press);
  }

  const late = setup();
  late.v.meter = 100;
  late.v.buf = [{ b: 'th', l: false, r: false, d: false, t: 9 }];
  late.s.set(late.v, 'land');
  late.v.stun = 99;
  late.step({ press: 'lp' });
  late.until(() => late.f.combo === 1);
  assert.equal(late.v.buf.length, 0);
});

test('an ultimate and a throw cannot be broken with meter', () => {
  const g = comboed(100);
  g.f.meter = 100;
  g.step({ press: 'su' });
  g.until(() => g.f.mv === 'super');
  assert.ok(!g.s.breakable(g.v));
  g.step({}, { press: 'th' });
  g.until(() => g.f.lock > 5);
  g.step({}, { press: 'th' });
  g.until(() => g.count('superEnd') > 0);
  assert.equal(g.count('breaker'), 0);
});

test('breaking out over and over runs out of meter', () => {
  const g = setup();
  g.v.meter = 100;
  let broke = 0;
  // f does the same combo again and again, and v does nothing but break out of it
  for (let n = 0; n < 6 && g.v.hp > 0; n++) {
    const was = g.count('breaker');
    g.f.x = g.v.x - 110;
    g.step({ press: 'lp' });
    g.until(() => g.f.combo === 1);
    g.step({ press: 'lk' });
    g.until(() => g.f.combo === 2);
    g.step({}, { press: 'th' });
    g.until(() => g.f.st === 'idle' && g.v.st === 'idle');
    broke += g.count('breaker') - was;
  }
  assert.equal(broke, 2);
});

/** f does `mv` while v presses back `early` ticks before it lands (or holds it all along, for Infinity). */
function guard(early: number, press: Btn = 'hp', me: 0 | 1 = 0, a: CharId = 'vesna', b: CharId = 'vesna') {
  const g = setup(me, a, b), lands = CHARS[a].moves[press as 'hp'].s;
  g.step({ press });
  g.until(() => !g.f.t || g.f.st === 'attack');
  while (g.f.st === 'attack' && g.f.t < lands + 3 && !g.count('block') && !g.count('deflect') && !g.count('hit'))
    g.step({}, { r: g.f.t + 1 >= lands - early });
  return g;
}

test('pressing back just before a hit parries it', () => {
  for (const id of ALL)
    for (const me of BOTH) {
      const g = guard(2, 'hp', me, id);
      assert.equal(g.count('deflect'), 1, id);
      assert.equal(g.v.hp, 100, 'not even a scratch');
      let lead = 0;
      g.until(() => g.f.st === 'idle', {}, {});
      lead = g.v.t;
      assert.ok(lead >= PARRY.foe - PARRY.own - 1, `${id}: free ${lead} ticks sooner`);
    }
});

test('a block held from earlier is only a block', () => {
  for (const early of [PARRY.window + 1, Infinity]) {
    const g = guard(early);
    assert.deepEqual([g.count('deflect'), g.count('block')], [0, 1]);
    assert.ok(g.v.hp < 100);
  }
});

test('tapping back over and over never parries', () => {
  for (const every of [2, 3, 5, 8, 12, PARRY.lock])
    for (let shift = 0; shift < every; shift++) {
      const g = setup();
      // tapping since well before the attack
      let n = shift;
      const tap = () => ({ r: n++ % every === 0 });
      for (let i = 0; i < 60; i++) g.step({}, tap());
      g.v.x = g.f.x + g.dir * 110;
      g.step({ press: 'hp' }, tap());
      while (g.f.st === 'attack') g.step({}, tap());
      assert.equal(g.count('deflect'), 0, `every ${every}`);
    }
});

test('a parry knocks a shot aside and leaves the shooter alone', () => {
  const g = setup(0, 'vesna', 'vesna', 500);
  g.step({ press: 'sp' });
  g.until(() => g.s.proj.length > 0);
  g.until(() => g.s.proj.length === 0 || g.v.x - g.s.proj[0].x < 110);
  g.until(() => g.s.proj.length === 0, {}, { r: true });
  assert.equal(g.count('deflect'), 1);
  assert.equal(g.v.hp, 100);
  assert.notEqual(g.f.st, 'part');
});

test('a parry is worth less than a powered-up special', () => assert.ok(PARRY.meter < AMP / 3));

test('the CPU uses all three, and good players more than weak ones', () => {
  const seen = (skill: number) => {
    const n = { breaker: 0, deflect: 0, roll: 0, block: 0 };
    // everyone fights: a single pairing has too few parries to tell luck from skill
    const pairs = [['dusty', 'stache'], ['vesna', 'gozan'], ['ace', 'snooze'], ['stache', 'ace'], ['gozan', 'dusty'], ['snooze', 'vesna']] as const;
    for (let seed = 1; seed <= 120; seed++) {
      const [a, b] = pairs[seed % pairs.length], s = new Sim(a, b, seed), ais = [new AI(0, skill), new AI(1, skill)] as const;
      for (let i = 0; i < 40000 && s.phase !== 'end'; i++) {
        s.step([ais[0].think(s), ais[1].think(s)]);
        for (const e of s.ev.splice(0)) if (e.e in n) n[e.e as keyof typeof n]++;
      }
    }
    return n;
  };
  const weak = seen(0.2), good = seen(0.9);
  for (const e of ['breaker', 'deflect', 'roll'] as const) assert.ok(good[e] > 0, e);
  assert.ok(good.breaker > weak.breaker, `${good.breaker} ${weak.breaker}`);
  // how many of their blocks are parries is too close to tell apart in this many matches
  assert.ok(good.deflect > weak.deflect * 1.5, `${good.deflect} ${weak.deflect}`);
  assert.ok(good.deflect < good.block, 'a parry stays special');
  if (process.env.SHOW) console.log(weak, seen(0.55), good);
});
