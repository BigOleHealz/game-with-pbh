import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANTIC_IDS, Antics, deal, type AnticId, type AnticWorld } from '../src/antics.ts';
import { Gore } from '../src/gore.ts';
import { Sim, type Ev } from '../src/sim.ts';
import { STAGES, type StageDef } from '../src/stages.ts';

const silent = () => ({ stain() {}, drip() {}, smack() {}, slap() {} });
function setup(seed = 1, stage: StageDef = STAGES.lake, seen: AnticId[] = []) {
  const sim = new Sim('vesna', 'gozan', seed, stage),
    gore = new Gore(silent()),
    sounds: string[] = [],
    to: AnticWorld = { gore, blood() {}, stain() {}, sound: (s) => sounds.push(s) };
  return { sim, gore, sounds, antics: new Antics(seed, to, seen) };
}
const blow = (x = 0): Ev & { e: 'hit' } => ({ e: 'hit', x, y: -170, dir: 1, gore: 4, kind: 'blunt', vic: 1, dmg: 9, power: 'heavy' });
const EVERY = Array.from({ length: 4000 }, (_, i) => i * 7919);

test('there are at least six surprises, and each of them comes up', () => {
  assert.ok(ANTIC_IDS.length >= 6);
  const n = Object.fromEntries(ANTIC_IDS.map((id) => [id, 0]));
  for (const seed of EVERY) for (const s of deal(seed)) n[s.id]++;
  const most = Math.max(...Object.values(n));
  for (const id of ANTIC_IDS) assert.ok(n[id] > most * 0.6, `${id} hardly ever happens`);
});

test('they stay rare', () => {
  const counts = [0, 0, 0];
  for (const seed of EVERY) counts[deal(seed).length]++;
  const part = counts.map((n) => n / EVERY.length);
  assert.ok(part[0] > 0.4 && part[0] < 0.5, `${part[0]} of matches have none`);
  assert.ok(part[2] > 0.05 && part[2] < 0.15, `${part[2]} of matches have two`);
});

test('the same fight always has the same surprises, and none that players just had', () => {
  const seen: AnticId[] = ['duck', 'crow', 'arm'];
  for (const seed of EVERY.slice(0, 500)) {
    assert.deepEqual(deal(seed), deal(seed));
    const got = deal(seed, seen);
    assert.ok(got.every((s) => !seen.includes(s.id)));
    assert.equal(new Set(got.map((s) => s.id)).size, got.length);
  }
});

test('one waits for a hard hit in the middle of a fight', () => {
  const seed = EVERY.find((s) => deal(s).length === 1)!,
    { sim, antics } = setup(seed),
    [slot] = deal(seed);
  const tried = (why: string, e: Ev, run: boolean) => {
    antics.on(e, sim);
    assert.equal(antics.done.length, run ? 1 : 0, why);
  };
  sim.phase = 'fight';
  sim.round = slot.round;
  sim.pt = slot.after - 1;
  tried('it came too early', blow(), false);
  sim.pt = slot.after;
  tried('a light hit set it off', { ...blow(), power: 'light' }, false);
  sim.phase = 'dizzy';
  tried('it came before a finisher', blow(), false);
  sim.phase = 'fight';
  tried('it never came', blow(), true);
  assert.deepEqual(antics.done, [slot.id]);
  for (let i = 0; i < 1200; i++) antics.update();
  tried('it came again', blow(), true);
});

for (const id of ANTIC_IDS)
  test(`the ${id} ends by itself, stays behind the fighters and changes nothing in the fight`, () => {
    for (const stage of Object.values(STAGES))
      for (const seed of [1, 2, 3])
        for (const x of [-stage.half, -200, 0, 200, stage.half]) {
          const { sim, gore, sounds, antics } = setup(seed, stage),
            before = JSON.stringify(sim);
          antics.play(id, sim, blow(x));
          let n = 0,
            shown = 0;
          for (; antics['now']; n++) {
            assert.ok(n < 1100, `it is still going at x ${x}`);
            antics.update();
            gore.update();
            for (const p of antics.placed) {
              shown++;
              for (const v of [p.x, p.y, p.z, p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, ...[p.s ?? 1].flat()]) assert.ok(Number.isFinite(v), `${p.id} is nowhere`);
              assert.ok(p.z! < -55, `${p.id} comes too close: z ${p.z}`);
              // birds may come from outside
              if (id !== 'crow') assert.ok(Math.abs(p.x) < stage.half + 60, `${p.id} is in the wall at ${p.x}`);
            }
          }
          assert.ok(shown > 100 && sounds.length > 2, 'nobody would notice');
          assert.equal(JSON.stringify(sim), before);
          assert.ok(gore.pieces.every((p) => !p.held), 'a piece still hangs in the air');
          assert.ok(gore.ropes.every((r) => !r.a && !r.b), 'something still pulls at a rope');
        }
  });

test('it is over at once when a scene needs the floor, and drops what it held', () => {
  for (const id of ANTIC_IDS)
    for (const at of [30, 90, 150, 210]) {
      const { sim, gore, antics } = setup();
      antics.play(id, sim, blow(50));
      for (let i = 0; i < at; i++) {
        antics.update();
        gore.update();
      }
      antics.on({ e: 'round' } as Ev, sim);
      assert.equal(antics.placed.length, 0);
      assert.ok(gore.pieces.every((p) => !p.held));
      for (let i = 0; i < 300; i++) gore.update();
      assert.ok(gore.pieces.every((p) => p.rest), `the ${id} left something moving`);
    }
});
