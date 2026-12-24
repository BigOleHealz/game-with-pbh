import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { ANTIC_IDS } from '../src/antics.ts';
import { Awards, GUESTS, PRIZES } from '../src/awards.ts';
import { Sim } from '../src/sim.ts';

/** A whole CPU match, watched from start to finish. */
function match(seed: number) {
  const sim = new Sim('vesna', 'gozan', seed),
    ais = [new AI(0), new AI(1)],
    awards = new Awards();
  for (let n = 0; sim.phase !== 'end' && n < 90000; n++) {
    const frozen = sim.hitstop > 0 || sim.freeze > 0;
    sim.step([ais[0].think(sim), ais[1].think(sim)]);
    for (const e of sim.ev.splice(0)) awards.on(e, sim);
    if (!frozen) awards.tick(sim);
  }
  return { sim, awards };
}

test('every match has a prize for blood, and rarely nothing else', () => {
  const seen = new Set<string>();
  let more = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { sim, awards } = match(seed),
      got = awards.give(sim),
      [a, b] = awards.deeds;
    assert.equal(got[0].title, 'MOST BLOOD LOST');
    assert.equal(got[0].who, a.lost > b.lost ? 0 : 1);
    assert.ok(got.length <= 3);
    assert.equal(new Set(got.map((p) => p.title)).size, got.length);
    if (got.length === 3) more++;
    for (const p of got) seen.add(p.title);
    // the loser of a round lost all their health in it, give or take what sudden death took
    assert.ok(Math.max(a.lost, b.lost) > 100);
  }
  assert.ok(more > 25, `only ${more} of 40 matches have three prizes`);
  assert.ok(seen.size > 6, `always the same ones: ${[...seen]}`);
});

test('nothing done, no prize for it', () => {
  const sim = new Sim('vesna', 'gozan', 1),
    awards = new Awards();
  sim.winner = 0;
  awards.deeds[0].hits = awards.deeds[1].hits = 9;
  assert.deepEqual(awards.give(sim).map((p) => p.title), ['MOST BLOOD LOST']);
});

test('each prize goes to whoever did more of it', () => {
  for (const { what, from, title } of PRIZES)
    for (const who of [0, 1] as const) {
      const sim = new Sim('vesna', 'gozan', 1),
        awards = new Awards();
      sim.winner = 0;
      awards.deeds[0].hits = awards.deeds[1].hits = 9;
      awards.deeds[who][what] = from * 2;
      assert.ok(awards.give(sim).some((p) => p.title === title && p.who === who), title);
    }
});

test('a surprise gets a mention, and leaves room for the players', () => {
  for (const id of ANTIC_IDS) {
    const { sim, awards } = match(3),
      got = awards.give(sim, [id]);
    assert.equal(got.length, 3);
    assert.deepEqual(got[2], { who: null, ...GUESTS[id] });
    assert.ok(got[1].who !== null);
  }
});
