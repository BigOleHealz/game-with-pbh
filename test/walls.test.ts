import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { CHARS, BOSS, ROSTER, type CharId } from '../src/moves.ts';
import { noInput, Sim, SPLAT, type Ev, type Input } from '../src/sim.ts';
import { STAGES } from '../src/stages.ts';

/** The boss of the ladder has to work like everyone else. */
const ALL = [...ROSTER, BOSS];

/** A round under way with fighter 0 attacking towards the wall on side `dir`, `gap` from a victim `off` it. */
function setup(dir: 1 | -1, off = 60, gap = 150, a: CharId = 'vesna', b: CharId = 'gozan') {
  const s = new Sim(a, b);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  const [f, v] = s.f, seen: Ev[] = [];
  v.x = dir * (s.arena.def.half - off);
  f.x = v.x - dir * gap;
  s.ev.length = 0;
  const step = (mine: Partial<Input> = {}) => { s.step([{ ...noInput(), ...mine }, noInput()]); seen.push(...s.ev.splice(0)); };
  const until = (done: () => boolean, mine: Partial<Input> = {}) => {
    for (let i = 0; i < 400; i++) { if (done()) return i; step(mine); }
    throw new Error('never happened');
  };
  const toward: Partial<Input> = { [dir === 1 ? 'r' : 'l']: true };
  return { s, f, v, seen, step, until, toward };
}
const splats = (ev: Ev[]) => ev.filter((e) => e.e === 'splat').length;

/** Their forward specials put people under their boots, or to sleep, and not into walls. */
const GENTLE: CharId[] = ['dusty', 'snooze'];

test('everyone can launch someone into either wall and land exactly one more hit', () => {
  for (const id of ALL)
    for (const dir of [1, -1] as const) {
      const { s, f, v, seen, step, until, toward } = setup(dir, 200, 150, id);
      if (GENTLE.includes(id)) {
        s.set(v, 'launched');
        Object.assign(v, { y: -120, vx: dir * 14, vy: -3 });
      } else step({ ...toward, press: 'sp' }); // the rush
      until(() => v.st === 'splat');
      assert.equal(v.face, -dir, 'back to the wall');
      const hp = v.hp;
      until(() => f.st === 'idle' || f.st === 'walk', toward);
      until(() => Math.abs(v.x - f.x) < 150, toward);
      assert.equal(v.st, 'splat', `${id} gets there in time`);
      seen.length = 0;
      for (let i = 0; i < 140; i++) step(i % 6 ? {} : { press: 'lp' });
      const landed = seen.findIndex((e) => e.e === 'slam'),
        hits = seen.slice(0, landed).filter((e) => e.e === 'hit').length;
      assert.ok(landed > 0 && v.hp < hp);
      assert.equal(hits, 1, `${id}: one hit before they land`);
      assert.equal(splats(seen), 0, 'the follow-up does not stick them to the wall again');
    }
});

test('a wall smash hurts, once, and leaves its mark on that wall', () => {
  const { s, v, seen, until } = setup(1, 300);
  s.set(v, 'launched');
  Object.assign(v, { y: -120, vx: 14, vy: -3 });
  until(() => v.st === 'splat');
  assert.equal(v.hp, 100 - SPLAT.dmg * CHARS[v.ch].dmgTaken);
  assert.deepEqual(s.arena.walls.map((w) => w.hits), [0, 1]);
  until(() => v.st === 'down');
  assert.equal(splats(seen), 1);
  s.startRound();
  assert.equal(s.arena.walls[1].hits, 1, 'the blood stays for the next round');
});

test('drifting into the edge slowly, or walking into it, is not a wall smash', () => {
  const { s, v, seen, until, step } = setup(1, 90);
  s.set(v, 'launched');
  Object.assign(v, { y: -120, vx: SPLAT.speed - 1, vy: -3 });
  until(() => v.st === 'down');
  for (let i = 0; i < 60; i++) s.step([noInput(), { ...noInput(), r: true }]);
  step();
  assert.equal(splats(seen), 0);
});

test('a wall smash can win the round, and the loser still ends up on the floor', () => {
  const { s, v, until } = setup(-1, 300);
  v.hp = 2;
  s.set(v, 'launched');
  Object.assign(v, { y: -120, vx: -14, vy: -3 });
  until(() => s.phase === 'ko');
  assert.equal(s.winner, 0);
  until(() => v.st === 'dead');
  assert.equal(v.y, 0);
});

test('the lake hazards are as far from one player as the other, warn for over a second, and can be switched off', () => {
  const { hazards } = STAGES.lake;
  assert.deepEqual(hazards.map((h) => [h.kind, h.x]), [['maw', 0], ['glare', undefined]]);
  assert.ok(hazards.every((h) => h.warn >= 60));
  const s = new Sim('vesna', 'gozan', 1, STAGES.lake, false);
  for (let i = 0; i < 1500; i++) s.step([noInput(), noInput()]);
  s.startRound();
  assert.deepEqual(s.arena.hazards, []);
  assert.ok(!s.ev.some((e) => e.e === 'hazard'));
});

test('there is time to walk out of the lake hazard once it warns, for everyone', () => {
  for (const id of ALL) {
    const s = new Sim(id, id), now = () => s.arena.hazards[0].st;
    while (now() !== 'warn') s.step([noInput(), noInput()]);
    s.f[0].x = -5; s.f[1].x = 700;
    while (now() !== 'rest') s.step([{ ...noInput(), l: true }, noInput()]);
    assert.equal(s.f[0].hp, 100, id);
  }
});

test('there is time to walk out of the stare of the eye, for everyone', () => {
  for (const id of ALL) {
    const s = new Sim(id, id), eye = s.arena.hazards[1], now = () => eye.st;
    while (now() === 'rest') { s.step([noInput(), noInput()]); s.f[0].x = 395; s.f[1].x = 405; }
    assert.ok(Math.abs(eye.x - 400) < 1, 'it aims at the middle of them');
    s.f[1].x = 900;
    while (now() !== 'rest') s.step([{ ...noInput(), l: true }, noInput()]);
    assert.deepEqual(s.f.map((f) => f.hp), [100, 100], id);
  }
});

test('the two lake hazards take turns', () => {
  const s = new Sim('vesna', 'gozan'), [maw, eye] = s.arena.hazards;
  const seen = new Set<string>();
  while (s.clock > 60) {
    s.step([noInput(), noInput()]);
    for (const f of s.f) f.hp = 100;
    assert.ok(maw.st === 'rest' || eye.st === 'rest');
    for (const h of [maw, eye]) if (h.st === 'on') seen.add(h.spec.kind);
  }
  assert.deepEqual([...seen], ['maw', 'glare']);
});

test('a good CPU gets out of the way of a hazard', () => {
  const s = new Sim('vesna', 'gozan'), ai = new AI(0, 1), now = () => s.arena.hazards[0].st;
  while (now() !== 'warn') s.step([noInput(), noInput()]);
  s.f[0].x = 20; s.f[1].x = 800;
  while (now() !== 'rest') s.step([ai.think(s), noInput()]);
  assert.equal(s.f[0].hp, 100);
});
