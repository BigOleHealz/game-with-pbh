// How everyone comes on, and what they do with a win.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENTRANCES } from '../src/entrances.ts';
import { BOSS, ROSTER } from '../src/moves.ts';
import { whereabouts, type Turn } from '../src/onstage.ts';
import { met, shotOf } from '../src/posing.ts';
import { TRIUMPHS } from '../src/triumphs.ts';

const ALL = [...ROSTER, BOSS];

/** What has to hold for anything that somebody does on their own on stage. */
function sound(who: string, turn: Turn) {
  const { ends, beats, shots, cues = [], says, legs = [] } = turn;
  for (const [what, times] of [
    ['poses', beats.map((b) => b[0])],
    ['legs', legs.map((l) => l.until)],
    ['shots', shots.map((s) => s.at)],
  ] as const)
    assert.deepEqual([...times], [...times].sort((a, b) => a - b), `${who}: ${what} in order`);
  assert.ok(beats.at(-1)![0] >= ends, `${who} has a pose to the end`);
  assert.equal(shots[0].at, 0, `${who} is in the picture from the start`);
  assert.ok(shots.at(-1)!.at <= ends - 25, `${who}: long enough to see the last shot`);
  for (const [at] of cues) assert.ok(at < ends, `${who}: a cue on tick ${at} is never reached`);
  assert.ok(says === undefined || says < ends - 30, `${who} gets to finish their line`);
}

for (const ch of ALL)
  test(`${ch} makes an entrance and enjoys a win, and neither takes long`, () => {
    const on = ENTRANCES[ch],
      won = TRIUMPHS[ch];
    sound(`${ch} coming on`, on);
    sound(`${ch} winning`, won);
    assert.ok(on.ends >= 90 && on.ends <= 160, `${on.ends} ticks to come on`);
    assert.ok(won.ends >= 90 && won.ends <= 180, `${won.ends} ticks to celebrate`);
    // the fight begins where everyone belongs, on their feet and there, give or take a step that the last cut hides
    const at = whereabouts(on, on.ends - 1);
    assert.ok(Math.abs(at.x) < 60 && Math.abs(at.y) < 12 && !at.gone, `${ch} ends at ${at.x}, ${at.y}`);
  });

test('no two fighters do the same', () => {
  for (const all of [ENTRANCES, TRIUMPHS]) {
    const seen = ALL.map((ch) => JSON.stringify(all[ch].beats.map((b) => b[1])));
    assert.equal(new Set(seen).size, ALL.length);
  }
});

test('both fighters come on in turn, and only the second when the first needs no introduction', () => {
  const bill = { n: 0, cast: ['dusty', 'vesna'] as ['dusty', 'vesna'], stage: 'lake' as const, late: false },
    a = ENTRANCES.dusty.ends,
    b = ENTRANCES.vesna.ends;
  assert.deepEqual(shotOf(bill), { shot: 0, t: 0 });
  assert.deepEqual(shotOf({ ...bill, n: a }), { shot: 1, t: 0 });
  assert.deepEqual(shotOf({ ...bill, n: a + b }), { shot: 2, t: 0 });
  assert.deepEqual(shotOf({ ...bill, late: true }), { shot: 1, t: 0 });
  assert.equal(met({ ...bill, n: a + b }), false);
  assert.equal(met({ ...bill, n: a + b + 60 }), true);
});
