import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { CHARS, BOSS, ROSTER, type Basic, type CharDef, type CharId } from '../src/moves.ts';
import { noInput, Sim, type Ev, type Input } from '../src/sim.ts';

/** The boss of the ladder has to work like everyone else. */
const ALL = [...ROSTER, BOSS];

// Made up for these tests. Uses the data in ways neither Vesna nor Gozan does.
const moves = structuredClone(CHARS.vesna.moves);
moves.sp = { ...moves.lk };
moves.fsp = { ...moves.hp, s: 6, adv: 0, proj: { y: -100, speed: 20, box: [0, -30, 60, 60], hitY: -5 } };
const dummy: CharDef = {
  ...CHARS.vesna, name: 'DUMMY', moves,
  ultra: {
    name: 'THREE TAPS', room: [100, 100],
    own: [{ at: 0, x: -105 }], foe: [{ at: 0, x: 0 }, { at: 20, x: 0, y: -50, rot: 40 }],
    hits: [5, 10, 15].map((at) => ({ at, dmg: 4, y: -200, gore: 1, kind: 'blunt' as const, stop: 0 })),
    end: { at: 20, dmg: 9, y: -200, gore: 5, kind: 'blunt', vx: 10, vy: -12 },
    fatal: { own: [{ at: 0, x: -105 }], foe: [{ at: 0, x: 0 }], hits: [], kill: { at: 10, style: 'waist', stop: 4 }, end: 30 },
  },
  finisher: {
    name: 'TEST', zoom: 1,
    beats: [{ do: 'strain', from: 2, to: 6, every: 2, y: -99 }, { do: 'blink', at: 8, past: -50 }, { do: 'hit', at: 9, y: -70, gore: 2, kind: 'slash' }],
    kill: { at: 12, style: 'burst', stop: 3 }, end: 30,
  },
};
const ID = 'dummy' as CharId;
(CHARS as Record<string, CharDef>)[ID] = dummy;

const setup = (a: CharId, b: CharId) => {
  const s = new Sim(a, b);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  s.f[0].x = -70; s.f[1].x = 70; s.ev.length = 0;
  return s;
};
const run = (s: Sim, first: Partial<Input>, until: () => boolean) => {
  s.step([{ ...noInput(), ...first }, noInput()]);
  for (let i = 0; i < 900 && !until(); i++) s.step([noInput(), noInput()]);
};
const only = <K extends Ev['e']>(s: Sim, e: K) => s.ev.filter((x): x is Extract<Ev, { e: K }> => x.e === e);
const finisher = (a: CharId) => {
  const s = setup(a, 'vesna');
  s.f[0].wins = 1; s.f[1].hp = 1;
  run(s, { press: 'lp' }, () => s.phase === 'dizzy');
  assert.equal(s.phase, 'dizzy');
  s.f[0].x = s.f[1].x - 100;
  while (s.f[0].st !== 'idle') s.step([noInput(), noInput()]);
  s.ev.length = 0;
  run(s, { press: 'hp' }, () => s.phase === 'end');
  return s;
};

test('the core rules name no fighter', () => {
  for (const file of ['sim', 'ai']) {
    const code = readFileSync(new URL(`../src/${file}.ts`, import.meta.url), 'utf8').toLowerCase();
    for (const id of ALL) assert.ok(!new RegExp(`\\b${id}\\b`).test(code), `${file}.ts mentions ${id}`);
  }
});

for (const id of ALL)
  test(`${id}'s data makes sense`, () => {
    const { moves, ultra, finisher } = CHARS[id];
    for (const [k, m] of Object.entries(moves)) assert.ok(m.proj ? (m.proj.speed > 0 || m.proj.life) && !k.startsWith('a') && k !== 'super' : m.rest || (m.box[2] > 0 && m.box[3] > 0), k);
    for (const { own, foe, hits, last } of [{ ...ultra, last: ultra.end.at }, { ...ultra.fatal, last: ultra.fatal.kill.at }]) {
      for (const path of [own, foe]) path.forEach((p, i) => assert.ok(i ? p.at > path[i - 1].at : p.at === 0, `${id}: ${p.at} comes in order`));
      for (const h of hits) assert.ok(h.at < last, 'the last blow comes after the other hits');
    }
    assert.ok(ultra.fatal.end > ultra.fatal.kill.at);
    for (const b of finisher.beats) assert.ok(('at' in b ? b.at : b.to) < (b.do === 'blink' ? finisher.end : finisher.kill.at), `${b.do} is over before the kill`);
    assert.ok(finisher.end > finisher.kill.at);
  });

const BASICS: Basic[] = ['lp', 'hp', 'lk', 'cl', 'chp', 'clk', 'alp', 'alk', 'ahp'];
test('no two fighters share a punch or a kick', () => {
  for (const k of BASICS) {
    const seen = ALL.map((id) => { const { s, a, r, dmg, box } = CHARS[id].moves[k]; return [s, a, r, dmg, ...box].join(); });
    assert.equal(new Set(seen).size, ALL.length, k);
  }
});

test('some punches and kicks do what nobody else\'s can', () => {
  const only = (k: Basic, has: (id: CharId) => unknown) => ALL.filter((id) => CHARS[id].moves[k] && has(id));
  assert.deepEqual(only('hp', (id) => CHARS[id].moves.hp.kd), ['dusty']);
  assert.deepEqual(only('cl', (id) => CHARS[id].moves.cl.lvl === 'low'), ['ace']);
  assert.deepEqual(only('lk', (id) => CHARS[id].moves.lk.lvl === 'low'), ['stache']);
  assert.deepEqual(only('hp', (id) => CHARS[id].moves.hp.duck), ['snooze']);
  assert.deepEqual(only('chp', (id) => CHARS[id].moves.chp.box[0] < -50), ['snooze']);
});

/** Start a's attack from a crouch or standing, with b holding `theirs`, and see what comes of it. */
const attack = (a: CharId, first: Partial<Input>, theirs: Partial<Input>, gap = 140) => {
  const s = setup(a, 'vesna');
  s.f[0].x = -gap / 2; s.f[1].x = gap / 2;
  for (let i = 0; i < 12; i++) s.step([noInput(), { ...noInput(), ...theirs }]);
  s.f[0].x = s.f[1].x - gap; s.ev.length = 0;
  s.step([{ ...noInput(), ...first }, { ...noInput(), ...theirs }]);
  for (let i = 0; i < 40 && !only(s, 'hit').length && !only(s, 'block').length; i++) s.step([noInput(), { ...noInput(), ...theirs }]);
  return s;
};
test('a tag on the floor and a kick to the thigh have to be blocked low', () => {
  for (const [id, first] of [['ace', { press: 'lp', d: true }], ['stache', { press: 'lk' }]] as const) {
    assert.equal(only(attack(id, first, { r: true }, 110), 'hit').length, 1, `${id}, blocked standing`);
    assert.equal(only(attack(id, first, { r: true, d: true }, 110), 'block').length, 1, `${id}, blocked crouching`);
  }
});

test('nodding off goes under a jab, and a stretch reaches whoever is behind', () => {
  const s = setup('snooze', 'vesna');
  s.f[0].x = -60; s.f[1].x = 60;
  s.step([{ ...noInput(), press: 'hp' }, noInput()]);
  for (let i = 0; i < 4; i++) s.step([noInput(), noInput()]);
  s.step([noInput(), { ...noInput(), press: 'lp' }]);
  for (let i = 0; i < 30 && !only(s, 'hit').length; i++) s.step([noInput(), noInput()]);
  assert.equal(only(s, 'hit')[0].vic, 1);
  const g = setup('snooze', 'vesna');
  g.f[0].x = -50; g.f[1].x = 50;
  g.step([{ ...noInput(), press: 'hp', d: true }, noInput()]);
  g.f[1].x = g.f[0].x - 100; // jumped over
  for (let i = 0; i < 20 && !only(g, 'hit').length; i++) g.step([noInput(), noInput()]);
  assert.equal(only(g, 'hit').length, 1);
});

test('any move can fire a projectile, with its own height, speed and hitbox', () => {
  const s = setup(ID, 'gozan');
  s.f[0].x = -300; s.f[1].x = 300;
  run(s, { press: 'sp', r: true }, () => s.proj.length > 0);
  const [p] = s.proj;
  assert.deepEqual([p.mv, p.y, p.vx], ['fsp', -100, 20]);
  run(s, {}, () => only(s, 'hit').length > 0);
  assert.equal(only(s, 'hit')[0].y, -105);
  // front edge is 60 ahead of the shot, so it lands before its centre arrives
  assert.ok(only(s, 'hit')[0].x < 300 - CHARS.gozan.half);
});

test('a projectile facing left mirrors its hitbox', () => {
  const s = setup('gozan', ID);
  s.f[0].x = -300; s.f[1].x = 300;
  s.step([noInput(), { ...noInput(), press: 'sp', l: true }]);
  for (let i = 0; i < 90 && !only(s, 'hit').length; i++) s.step([noInput(), noInput()]);
  assert.ok(only(s, 'hit')[0].x > -300 + CHARS.gozan.half);
});

test('an ultimate follows its own hits, timing and damage', () => {
  const s = setup(ID, 'vesna');
  s.f[0].meter = 100;
  run(s, { press: 'su' }, () => only(s, 'superEnd').length > 0);
  assert.deepEqual(only(s, 'hit').map((e) => e.dmg), [1, 4, 4, 4, 9]);
  assert.equal(only(s, 'blink').length, 0);
  assert.ok(Math.abs(s.f[1].hp - (100 - (3 * 4 + 9) * CHARS.vesna.dmgTaken)) < 1e-9, String(s.f[1].hp));
});

test('a finisher plays its beats in order, then the kill, then the win', () => {
  const s = finisher(ID);
  assert.deepEqual(s.ev.map((e) => e.e).filter((e) => e !== 'whoosh'), ['finisherStart', 'strain', 'strain', 'strain', 'blink', 'hit', 'dice', 'win']);
  assert.equal(only(s, 'dice')[0].style, 'burst');
  assert.equal(s.pt, 0);
});

test('Vesna and Gozan keep their finishers', () => {
  const v = finisher('vesna'), g = finisher('gozan');
  assert.deepEqual([only(v, 'blink').length, only(v, 'cut').length, only(v, 'dice')[0].style], [2, 14, 'petals']);
  assert.deepEqual([only(g, 'hit').length, only(g, 'strain').length, only(g, 'dice')[0].style], [1, 11, 'tear']);
  assert.deepEqual([Math.round(g.f[1].lift), g.f[1].rot], [-305, -90]);
});

test('the CPU can fight as a fighter it has never heard of', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const s = new Sim(ID, seed % 2 ? 'vesna' : 'gozan', seed), a = new AI(0), b = new AI(1);
    for (let n = 0; s.phase !== 'end' && n < 90000; n++) { s.step([a.think(s), b.think(s)]); s.ev.length = 0; }
    assert.equal(s.phase, 'end');
  }
});
