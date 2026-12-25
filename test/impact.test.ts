import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Camera } from '../src/camera.ts';
import { blockFeel, hitFeel, impactFrames, POWERS, type Feel } from '../src/impact.ts';
import { CHARS, BOSS, ROSTER } from '../src/moves.ts';
import { noInput, Sim, type Btn, type Ev, type Input } from '../src/sim.ts';

/** The boss of the ladder has to work like everyone else. */
const ALL = [...ROSTER, BOSS];

const sizes = (f: Feel) => [f.stop, f.shake, f.jolt, f.sparks, f.kick, ...f.rumble];

test('every step up is stronger in every way, a counter beats the same hit, and a block is weaker', () => {
  POWERS.forEach((p, i) => {
    const hit = hitFeel(p), counter = hitFeel(p, true), next = POWERS[i + 1];
    if (next) sizes(hit).forEach((v, n) => assert.ok(sizes(hitFeel(next))[n] > v || (n === 6 && next !== 'kill'), `${p} ${n}`));
    if (next) assert.ok(hitFeel(next).gore > hit.gore);
    assert.ok(counter.stop > hit.stop && counter.shake > hit.shake && counter.gore > hit.gore && counter.sparks > hit.sparks);
    assert.ok(blockFeel(p).stop < hit.stop && blockFeel(p).shake < hit.shake && blockFeel(p).gore === 0);
    assert.ok([hit, counter, blockFeel(p)].every((f) => f.rumble[0] <= 1 && f.rumble[1] <= 1 && f.rumble[2] <= 600));
  });
  assert.ok(hitFeel('kill').stop > hitFeel('special', true).stop);
});

test('full-screen frames end before anyone can move again', () => {
  for (const p of POWERS) for (const c of [false, true]) assert.ok(impactFrames(p, c).length < hitFeel(p, c).stop);
  // nothing covers the gore of an ordinary hit
  for (const p of ['light', 'heavy', 'special'] as const) {
    assert.deepEqual(impactFrames(p), []);
    assert.ok(impactFrames(p, true).length && impactFrames(p, true).length < impactFrames('kill').length);
  }
});

function setup(a = ALL[0], b = ALL[0]) {
  const s = new Sim(a, b);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  s.f[0].x = -70; s.f[1].x = 70; s.ev.length = 0;
  const seen: Ev[] = [];
  const step = (mine: Partial<Input> = {}, theirs: Partial<Input> = {}) => {
    s.step([{ ...noInput(), ...mine }, { ...noInput(), ...theirs }]);
    seen.push(...s.ev.splice(0));
  };
  const hits = () => seen.filter((e) => e.e === 'hit');
  const hit = (n = 1) => { for (let i = 0; i < 60 && hits().length < n; i++) step(); return hits(); };
  return { s, me: s.f[0], foe: s.f[1], step, hits, hit, seen };
}

test('light, heavy and special pause the fight for longer and longer', () => {
  const stops = (['lp', 'hp', 'sp'] as Btn[]).map((press) => {
    const g = setup();
    g.step({ press, r: true });
    const [e] = g.hit();
    return [e.power, g.s.hitstop];
  });
  assert.deepEqual(stops, (['light', 'heavy', 'special'] as const).map((p) => [p, hitFeel(p).stop]));
});

test('hitting someone out of their attack is a counter: more damage, a longer pause and more stun', () => {
  const take = (busy: boolean) => {
    const g = setup();
    if (busy) g.step({}, { press: 'hp' });
    g.step({ press: 'lp' });
    const [e] = g.hit();
    return { e, stop: g.s.hitstop, stun: g.foe.stun, lost: 100 - g.foe.hp };
  };
  const plain = take(false), counter = take(true);
  assert.deepEqual([plain.e.counter, counter.e.counter], [false, true]);
  assert.ok(counter.stop > plain.stop && counter.stun > plain.stun);
  assert.ok(Math.abs(counter.lost / plain.lost - 1.2) < 1e-9);
});

test('it is no counter once their attack has landed or is over', () => {
  for (const landed of [false, true]) {
    const g = setup();
    g.s.set(g.foe, 'attack');
    const m = CHARS[g.foe.ch].moves.hp;
    Object.assign(g.foe, { mv: 'hp', landed: true, t: landed ? m.s : m.s + m.a });
    if (!landed) g.foe.landed = false;
    g.step({ press: 'lp' });
    assert.equal(g.hit()[0].counter, false);
  }
});

test('when two attacks land on the same frame, both are counters', () => {
  const g = setup();
  g.step({ press: 'lp' }, { press: 'lp' });
  assert.deepEqual(g.hit(2).map((e) => [e.vic, e.counter]), [[1, true], [0, true]]);
});

test('the blow that ends a round is a killing blow, on match point too', () => {
  for (const wins of [0, 1]) {
    const g = setup();
    g.me.wins = wins; g.foe.hp = 1;
    g.step({ press: 'lp' });
    assert.equal(g.hit()[0].power, 'kill');
    assert.equal(g.s.hitstop, hitFeel('kill').stop);
    assert.equal(g.s.phase, wins ? 'dizzy' : 'ko');
  }
});

test('a blocked hit says how hard it was, and pauses for less', () => {
  for (const [press, power] of [['lp', 'light'], ['hp', 'heavy']] as const) {
    const g = setup();
    g.step({}, { r: true });
    g.step({ press }, { r: true });
    for (let i = 0; i < 40 && !g.seen.some((e) => e.e === 'block'); i++) g.step({}, { r: true });
    const e = g.seen.find((q) => q.e === 'block')!;
    assert.deepEqual([e.power, e.vic, g.s.hitstop, g.hits().length], [power, 1, blockFeel(power).stop, 0]);
  }
});

test('the camera is thrown the way a blow goes, comes back, and stays put with shaking off', () => {
  const cam = new Camera(),
    { s } = setup(),
    at = (felt?: number) => (cam.place(0, 0, felt), cam.eye.position.x);
  for (let i = 0; i < 200; i++) cam.follow(s, 0);
  const rest = at();
  cam.kick(1, hitFeel('special').kick);
  assert.ok(at() > rest + 20);
  assert.ok(Math.abs(at(0) - rest) < 1e-6);
  // a jab in the middle of it changes nothing
  cam.kick(-1, hitFeel('light').kick);
  assert.ok(at() > rest + 20);
  for (let i = 0; i < 40; i++) cam.follow(s, 0);
  assert.ok(Math.abs(at() - rest) < 1);
});
