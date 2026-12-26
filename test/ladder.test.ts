import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI, CPU } from '../src/ai.ts';
import { ENDINGS, LINES_AT } from '../src/endings.ts';
import { arenaOf, atTop, between, climb, clock, foe, GRADES, grade, levelOf, lost, RUNGS, won } from '../src/ladder.ts';
import { BOSS, ROSTER, type CharId } from '../src/moves.ts';
import { DIFFICULTIES } from '../src/settings.ts';
import { Sim } from '../src/sim.ts';
import { STAGES } from '../src/stages.ts';

/** The same dice every time. */
const dice = (s: number) => () => (s = (s * 48271) % 2147483647) / 2147483647;

test('everyone climbs past different people to the boss, who is nowhere else', () => {
  assert.ok(!ROSTER.includes(BOSS));
  for (const you of ROSTER) for (let n = 1; n < 30; n++) {
    const { foes } = climb(you, ROSTER, 'normal', dice(n));
    assert.equal(foes.length, RUNGS + 1);
    assert.equal(foes.indexOf(BOSS), RUNGS);
    assert.equal(new Set([you, ...foes]).size, RUNGS + 2);
  }
  // and not always the same ones
  assert.ok(new Set(Array.from({ length: 20 }, (_, n) => climb('vesna', ROSTER, 'normal', dice(n + 1)).foes.join())).size > 5);
});

test('it works without the fighters whose models are missing', () => {
  for (const two of [['vesna', 'gozan'], ['gozan', 'vesna']] as CharId[][]) {
    const [you, other] = two;
    assert.deepEqual(climb(you, two, 'normal').foes, [other, you, other, BOSS]);
  }
});

test('every fight is harder than the last, and a higher level is harder all the way up', () => {
  for (const [n, d] of DIFFICULTIES.entries()) {
    assert.equal(GRADES[d].length, RUNGS + 1);
    GRADES[d].forEach((g, i) => {
      if (i) assert.ok(g > GRADES[d][i - 1], `${d} ${i}`);
      if (n) assert.ok(g > GRADES[DIFFICULTIES[n - 1]][i], `${d} ${i}`);
    });
  }
  const r = climb('vesna', ROSTER, 'normal'), skills: number[] = [];
  for (; ; won(r)) { skills.push(levelOf(r).skill); if (atTop(r)) break; }
  assert.deepEqual(skills, [...skills].sort((a, b) => a - b));
});

test('a mix of two difficulties is between them, and whole numbers are the real thing', () => {
  DIFFICULTIES.forEach((d, n) => assert.deepEqual(between(n), CPU[d]));
  for (let g = -1; g < 3; g += 0.1) {
    const a = between(g), b = between(g + 0.1);
    assert.ok(b.skill > a.skill && b.see <= a.see && b.idle <= a.idle && b.guard >= a.guard);
    // both count frames
    assert.ok([a.see, ...a.wait].every(Number.isInteger));
  }
});

test('losing keeps your place and wears the opponent down a little, until you win', () => {
  const r = climb('gozan', ROSTER, 'hard', dice(3));
  won(r);
  const who = foe(r), was = grade(r);
  lost(r);
  assert.equal(foe(r), who);
  assert.ok(grade(r) < was);
  for (let i = 0; i < 20; i++) lost(r);
  assert.ok(grade(r) > was - 2.5);
  won(r);
  assert.deepEqual([r.falls, r.deaths, grade(r)], [0, 21, GRADES.hard[2]]);
});

test('the way up goes through every arena, and the boss is at home', () => {
  const r = climb('vesna', ROSTER, 'easy'), seen = new Set<string>();
  while (!atTop(r)) { seen.add(arenaOf(r)); won(r); }
  // which is the only fight there
  assert.equal(arenaOf(r), 'abattoir');
  assert.ok(!seen.has('abattoir'));
  assert.deepEqual([...seen, arenaOf(r)].sort(), Object.keys(STAGES).sort());
});

test('a run takes under 15 minutes for someone as good as the level they chose, losses and menus included', () => {
  for (const [level, skill] of [['easy', 0.5], ['normal', 1], ['hard', 2]] as const) {
    const times = Array.from({ length: 18 }, (_, n) => {
      const r = climb(ROSTER[n % ROSTER.length], ROSTER, level, dice(n + 1));
      let ticks = 0, seed = n * 100 + 1;
      for (; ;) {
        const s = new Sim(r.you, foe(r), seed++, STAGES[arenaOf(r)]), a = new AI(0, between(skill)), b = new AI(1, levelOf(r));
        for (; s.phase !== 'end'; ticks++) { s.step([a.think(s), b.think(s)]); s.ev.length = 0; }
        ticks += 10 * 60; // the results, and the way to the next fight
        if (s.winner) lost(r);
        else if (atTop(r)) break;
        else won(r);
      }
      return ticks / 3600;
    }).sort((a, b) => a - b);
    assert.ok(times[9] < 12, `${level}: half of them take ${times[9].toFixed(1)} minutes`);
  }
});

test('every fighter has an ending of their own', () => {
  for (const id of ROSTER) {
    const e = ENDINGS[id];
    assert.ok(e, id);
    assert.equal(e.lines.length, LINES_AT.length);
    // it has to fit on one line of the screen
    for (const l of e.lines) assert.ok(l.length < 70, l);
    for (let n = 0; n < 900; n += 7)
      for (const p of e.set(n)) assert.ok([p.x, p.y, p.z ?? 0, p.rz ?? 0].every(Number.isFinite) && p.y < 800, `${id} ${p.id}`);
  }
  assert.equal(new Set(ROSTER.map((id) => ENDINGS[id]!.lines[0])).size, ROSTER.length);
});

test('the clock reads minutes and seconds', () => assert.deepEqual([0, 3599, 3600, 40000].map(clock), ['0:00', '0:59', '1:00', '11:06']));
