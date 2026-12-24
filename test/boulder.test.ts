import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { BOSS, ROSTER } from '../src/moves.ts';
import { HURL, LIFT, noInput, Sim, SMASH, type Btn, type Ev, type Input } from '../src/sim.ts';

/** The boss of the ladder has to work like everyone else. */
const ALL = [...ROSTER, BOSS];

const BOTH = [0, 1] as const;
/** A round under way, with fighter `me` standing at their boulder and the other `gap` in front of them. */
function setup(me: 0 | 1, gap = 500) {
  const s = new Sim('vesna', 'vesna');
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  const stone = s.arena.objects[me], f = s.f[me], v = s.f[me ? 0 : 1], dir = me ? -1 : 1;
  f.x = stone.x;
  v.x = stone.x + dir * gap;
  const seen: Ev[] = [];
  /** Step n times. `mine` is pressed once, on the first step. */
  const run = (n: number, mine: Partial<Input> = {}, theirs: Partial<Input> = {}) => {
    for (let i = 0; i < n; i++) {
      const a = { ...noInput(), ...mine, press: i ? null : (mine.press ?? null) }, b = { ...noInput(), ...theirs, press: i ? null : (theirs.press ?? null) };
      s.step(me ? [b, a] : [a, b]);
      seen.push(...s.ev.splice(0));
    }
  };
  const lift = () => { run(LIFT + 2, { press: 'gr' }); assert.equal(f.st, 'carry'); };
  return { s, stone, f, v, dir, seen, run, lift, away: { [me ? 'l' : 'r']: true } as Partial<Input> };
}
const breaks = (ev: Ev[]) => ev.filter((e) => e.e === 'object' && e.st === 'break').length;

test('the boulders are the same distance from both players', () => {
  const { s } = setup(0);
  const xs = s.arena.objects.map((o) => o.x);
  assert.equal(xs[0], -xs[1]);
  assert.deepEqual(s.arena.objects[0].spec.lift, s.arena.objects[1].spec.lift);
});

test('light + heavy lifts a boulder in reach, and it is carried slowly', () => {
  for (const me of BOTH) {
    const g = setup(me);
    assert.equal(g.s.reachable(g.f), g.stone);
    g.lift();
    assert.equal(g.stone.by, me);
    assert.ok(g.stone.y < -250, 'overhead');
    const from = g.f.x;
    g.run(20, { [me ? 'l' : 'r']: true });
    const walked = Math.abs(g.f.x - from) / 20;
    assert.ok(walked > 1 && walked < 5.4 * 0.7, String(walked));
    assert.ok(Math.abs(g.stone.x - g.f.x) < 20, 'goes with them');
  }
});

test('light + heavy is a heavy when nothing is in reach', () => {
  const g = setup(0);
  g.f.x = 0;
  g.run(1, { press: 'gr' });
  assert.deepEqual([g.f.st, g.f.mv], ['attack', 'hp']);
});

test('buttons that go down a few frames apart still lift', () => {
  for (const first of ['lp', 'hp'] as const) {
    const g = setup(0);
    g.run(3, { press: first });
    assert.equal(g.f.st, 'attack');
    g.run(1, { press: 'gr' });
    assert.equal(g.f.st, 'lift');
  }
});

test('when both reach for one boulder on the same frame, either can get it', () => {
  const got = new Set<number>();
  for (let seed = 1; seed <= 20; seed++) {
    const s = new Sim('vesna', 'vesna', seed);
    while (s.phase === 'intro') s.step([noInput(), noInput()]);
    s.f[0].x = -530; s.f[1].x = -410;
    const press: Input = { ...noInput(), press: 'gr' };
    s.step([press, press]);
    assert.equal(s.f.filter((f) => f.st === 'lift').length, 1);
    got.add(s.arena.objects[0].by!);
  }
  assert.equal(got.size, 2);
});

test('any attack button throws it from range: heavy damage, a knockdown, and it shatters', () => {
  for (const me of BOTH) for (const press of ['lp', 'hp', 'lk', 'sp', 'su', 'gr'] as Btn[]) {
    const g = setup(me, 420);
    g.lift();
    g.run(HURL.at + 1, { press });
    assert.equal(g.f.st, 'hurl');
    assert.equal(g.stone.hot, me);
    g.run(50);
    assert.ok(g.v.hp < 83 && g.v.hp > 60, `${me} ${press} ${g.v.hp}`);
    assert.ok(['launched', 'down'].includes(g.v.st), g.v.st);
    assert.equal(breaks(g.seen), 1);
    assert.equal(g.f.hp, 100);
  }
});

test('up close it is slammed down instead, for more damage', () => {
  for (const me of BOTH) {
    const thrown = setup(me, 420), g = setup(me, 150);
    for (const [q, n] of [[thrown, 60], [g, SMASH.to + 40]] as const) { q.lift(); q.run(n, { press: 'hp' }); }
    assert.ok(g.v.hp < thrown.v.hp, `${g.v.hp} ${thrown.v.hp}`);
    assert.equal(breaks(g.seen), 1);
    assert.ok(g.seen.some((e) => e.e === 'hurl' && e.slam));
  }
});

test('blocking a thrown or slammed boulder takes a quarter of the damage', () => {
  for (const me of BOTH) for (const gap of [420, 150]) {
    const open = setup(me, gap), g = setup(me, gap);
    open.lift(); g.lift();
    open.run(60, { press: 'hp' });
    // hold back only while it is coming, so the blocker does not walk off, but too early for a parry
    g.run(4, { press: 'hp' });
    g.run(40, {}, g.away);
    assert.ok(g.v.hp < 100, 'chip');
    assert.ok(Math.abs((100 - g.v.hp) * 4 - (100 - open.v.hp)) < 0.01, `${g.v.hp} ${open.v.hp}`);
    assert.ok(!g.seen.some((e) => e.e === 'hit'));
    assert.equal(breaks(g.seen), 1);
  }
});

test('a throw can be ducked, then cracks, and the other player can pick it up', () => {
  for (const me of BOTH) {
    const g = setup(me, 380);
    g.lift();
    g.run(40, { press: 'hp' }, { d: true });
    g.run(120);
    assert.equal(g.v.hp, 100);
    assert.deepEqual([g.stone.hp, g.stone.hot, g.stone.vx, g.stone.y], [1, null, 0, 0]);
    g.v.x = g.stone.x;
    g.run(1, {}, { press: 'gr' });
    assert.equal(g.stone.by, g.v.id);
  }
});

test('a slam that misses hits the floor, and a boulder that misses twice breaks', () => {
  const g = setup(0, 170);
  for (const left of [1, 0]) {
    g.lift();
    g.run(2, { press: 'hp' });
    g.v.x = 700;
    g.run(SMASH.end + 10);
    assert.equal(g.stone.hp, left);
    g.f.x = g.stone.x;
    g.v.x = g.stone.x + 170;
  }
  assert.equal(breaks(g.seen), 1);
  assert.equal(g.v.hp, 100);
});

test('hitting the carrier makes them drop it, harmlessly, at any point', () => {
  for (const me of BOTH) for (const when of ['lift', 'carry', 'hurl'] as const) {
    const g = setup(me, 130);
    if (when === 'lift') g.run(10, { press: 'gr' });
    else g.lift();
    if (when === 'hurl') { g.v.x = g.stone.x + g.dir * 300; g.run(2, { press: 'hp' }); g.v.x = g.f.x + g.dir * 130; }
    assert.equal(g.f.st, when);
    g.run(8, {}, { press: 'lp' });
    assert.ok(g.f.hp < 100, when);
    g.run(70);
    assert.equal(g.stone.by, null);
    assert.equal(g.stone.y, 0);
    assert.equal(g.stone.hp, 2);
    assert.equal(g.v.hp, 100);
  }
});

test('a broken boulder returns to its place on a timer', () => {
  const g = setup(1, 420);
  g.lift();
  g.run(60, { press: 'hp' });
  assert.ok(g.stone.gone > 0);
  g.run(g.stone.spec.back);
  assert.ok(g.seen.some((e) => e.e === 'object' && e.st === 'return'));
  assert.deepEqual([g.stone.gone, g.stone.x, g.stone.hp], [0, g.stone.spec.x, 2]);
});

test('a killing hit crushes the victim flat, and the match goes on', () => {
  for (const me of BOTH) for (const gap of [420, 150]) {
    const g = setup(me, gap);
    g.v.hp = 5;
    g.lift();
    g.run(70, { press: 'hp' });
    assert.deepEqual([g.s.phase, g.s.winner, g.v.st, g.v.flat, g.v.y], ['ko', me, 'dead', true, 0]);
    assert.equal(g.seen.filter((e) => e.e === 'crush' && e.vic === g.v.id).length, 1);
    g.run(200);
    assert.deepEqual([g.s.round, g.v.flat, g.v.hp, g.f.wins], [2, false, 100, 1]);
  }
});

test('on match point a crush is the finish, whether it kills or lands on a dizzy opponent', () => {
  for (const dizzy of [false, true]) {
    const g = setup(0, 420);
    g.f.wins = 1;
    g.v.hp = 5;
    g.lift();
    if (dizzy) {
      g.v.hp = 0;
      g.run(1);
      assert.equal(g.s.phase, 'dizzy');
    }
    g.run(60, { press: 'hp' });
    assert.ok(g.v.flat);
    g.run(200);
    assert.equal(g.s.phase, 'end');
    assert.ok(g.seen.some((e) => e.e === 'win' && e.who === 0 && e.gore));
    assert.equal(g.f.wins, 2);
  }
});

test('two boulders thrown at each other shatter, and one smashes through a projectile', () => {
  const g = setup(0, 940);
  g.run(LIFT + 2, { press: 'gr' }, { press: 'gr' });
  g.f.x = -250; g.v.x = 250;
  g.run(12);
  g.run(40, { press: 'hp' }, { press: 'hp' });
  assert.equal(breaks(g.seen), 2);
  assert.deepEqual(g.s.f.map((f) => f.hp), [100, 100]);

  const p = setup(0, 500);
  p.lift();
  p.run(HURL.at + 16, { press: 'hp' });
  p.s.proj.push({ owner: 1, x: p.stone.x + 60, y: p.stone.y, vx: -14, vy: 0, dir: -1, amp: false, t: 0, dead: false, ch: 'vesna', mv: 'sp' });
  p.run(50);
  assert.equal(p.f.hp, 100);
  assert.ok(p.v.hp < 100);
});

test('the CPU lifts, throws and lands boulders', () => {
  const n = { lift: 0, throw: 0, slam: 0 };
  for (let seed = 1; seed <= 20; seed++) {
    const s = new Sim(ALL[0], ALL[1], seed), ais = [new AI(0), new AI(1)];
    for (let i = 0; i < 90000 && s.phase !== 'end'; i++) {
      s.step([ais[0].think(s), ais[1].think(s)]);
      for (const e of s.ev.splice(0)) if (e.e === 'lift') n.lift++; else if (e.e === 'hurl') n[e.slam ? 'slam' : 'throw']++;
    }
    assert.equal(s.phase, 'end');
  }
  assert.ok(n.lift > 10 && n.throw > 5 && n.slam > 0, JSON.stringify(n));
});
