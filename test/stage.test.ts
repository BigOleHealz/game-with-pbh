import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Arena, settled } from '../src/arena.ts';
import { noInput, Sim, type Ev } from '../src/sim.ts';
import { STAGES, type HazardSpec, type ObjectSpec, type StageDef } from '../src/stages.ts';

const rock: ObjectSpec = { kind: 'rock', x: 0, half: 50, height: 120, hp: 2, back: 100 };
const geyser: HazardSpec = {
  kind: 'geyser', x: 0, half: 150, height: 300, first: 30, warn: 40, on: 10, rest: 60, dmg: 12, gore: 3, hit: 'blunt', up: 14, kb: 6,
};
const stage = (o: Partial<StageDef>): StageDef => ({ ...STAGES.lake, ...o });

function fight(def: StageDef) {
  const s = new Sim('vesna', 'vesna', 1, def);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  s.ev.length = 0;
  return s;
}
/** Run until something happens, and return the events from that tick. */
function until(s: Sim, done: () => boolean, max = 2000): Ev[] {
  for (let i = 0; i < max; i++) {
    s.ev.length = 0;
    s.step([noInput(), noInput()]);
    if (done()) return [...s.ev];
  }
  assert.fail('never happened');
}
const burst = (s: Sim) => until(s, () => s.ev.some((e) => e.e === 'hazard' && e.st === 'on'));
/** Throw a fighter through the middle of the stage. */
function toss(s: Sim, id: 0 | 1) {
  s.set(s.f[id], 'launched');
  Object.assign(s.f[id], { x: -120, y: -60, vx: 12, vy: -6, juggle: 0 });
}

test('fighters cannot leave a stage of any size', () => {
  const s = fight(stage({ half: 400 }));
  for (let i = 0; i < 300; i++) s.step([{ ...noInput(), l: true }, { ...noInput(), r: true }]);
  assert.deepEqual(s.f.map((f) => f.x), [-340, 340]);
});

test('a hazard warns first, then hurts both fighters equally, once per burst, from either side', () => {
  const s = fight(stage({ hazards: [geyser] }));
  s.f[0].x = -90;
  s.f[1].x = 90;
  const seen = until(s, () => s.arena.hazards[0].st === 'warn');
  assert.ok(seen.some((e) => e.e === 'hazard' && e.st === 'warn'));
  const hits = burst(s).filter((e) => e.e === 'hit');
  assert.equal(hits.length, 2);
  assert.equal(s.f[0].hp, s.f[1].hp);
  assert.ok(s.f[0].hp < 100);
  assert.deepEqual(s.f.map((f) => f.st), ['launched', 'launched']);
  assert.ok(s.f[0].vx < 0 && s.f[1].vx > 0, 'thrown away from the middle');
  const hp = s.f[0].hp;
  until(s, () => s.arena.hazards[0].st === 'rest');
  assert.equal(s.f[0].hp, hp);
});

test('a hazard with no place of its own strikes midway between the fighters, and stays there', () => {
  const s = fight(stage({ hazards: [{ ...geyser, x: undefined }] })), h = s.arena.hazards[0];
  s.f[0].x = 300;
  s.f[1].x = 500;
  until(s, () => h.st === 'warn');
  assert.equal(h.x, 400);
  s.f[0].x = 200;
  assert.equal(burst(s).filter((e) => e.e === 'hit').length, 1);
  assert.equal(h.x, 400);
  assert.deepEqual([s.f[0].hp, s.f[1].hp < 100, s.f[1].vx > 0], [100, true, true]);
});

test('a hazard spares fighters outside it, and ones who are already down', () => {
  const s = fight(stage({ hazards: [geyser] }));
  s.f[0].x = -400;
  s.f[1].x = 0;
  until(s, () => s.arena.hazards[0].t === 1 && s.arena.hazards[0].st === 'warn');
  s.set(s.f[1], 'down');
  until(s, () => s.arena.hazards[0].st === 'rest');
  assert.deepEqual(s.f.map((f) => f.hp), [100, 100]);
});

test('a hazard can win a round for the other fighter', () => {
  for (const loser of [0, 1] as const) {
    const s = fight(stage({ hazards: [geyser] }));
    s.f[0].x = -90;
    s.f[1].x = 90;
    s.f[loser].hp = 3;
    s.f[loser ? 0 : 1].hp = 100;
    burst(s);
    assert.equal(s.phase, 'ko');
    assert.equal(s.winner, loser ? 0 : 1);
  }
});

test('a hazard that kills both fighters goes to sudden death, whatever health they had', () => {
  const s = fight(stage({ hazards: [geyser] }));
  s.f[0].x = -90;
  s.f[1].x = 90;
  s.f[0].hp = 3;
  s.f[1].hp = 4;
  until(s, () => s.phase === 'intro');
  assert.ok(s.sudden);
  assert.deepEqual(s.f.map((f) => f.wins), [0, 0]);
  assert.equal(s.round, 1);
});

test('a thrown body cracks an object, then breaks it, and it returns on a timer', () => {
  for (const id of [0, 1] as const) {
    const s = fight(stage({ objects: [rock] }));
    s.f[id ? 0 : 1].x = 600;
    const o = s.arena.objects[0];
    const state = () => s.ev.flatMap((e) => (e.e === 'object' ? [e.st] : []));
    toss(s, id);
    assert.deepEqual(until(s, () => state().length > 0).map((e) => e.e), ['object']);
    assert.equal(o.hp, 1);
    until(s, () => o.cool === 0 && s.f[id].st === 'idle');
    assert.equal(o.hp, 1, 'one throw counts once');
    toss(s, id);
    until(s, () => state().includes('break'));
    assert.equal(o.gone, rock.back);
    until(s, () => state().includes('return'));
    assert.deepEqual([o.gone, o.hp], [0, 2]);
  }
});

test('walking past an object leaves it alone, and one without hp never breaks', () => {
  const s = fight(stage({ objects: [rock, { ...rock, hp: undefined }] }));
  s.f[1].x = 600;
  s.f[0].x = -200;
  for (let i = 0; i < 80; i++) s.step([{ ...noInput(), r: true }, noInput()]);
  assert.ok(s.f[0].x > 0);
  assert.equal(s.arena.objects[0].hp, 2);
  toss(s, 0);
  until(s, () => s.arena.objects[0].hp === 1);
  assert.equal(s.arena.objects[1].gone, 0);
  assert.equal(s.arena.objects[1].cool, 0);
});

test('a new round puts the stage back as it began', () => {
  const s = fight(stage({ objects: [rock], hazards: [geyser] }));
  until(s, () => s.arena.hazards[0].st === 'warn');
  Object.assign(s.arena.objects[0], { gone: 50, x: 300, hp: 0 });
  s.startRound();
  const [o, h] = [s.arena.objects[0], s.arena.hazards[0]];
  assert.deepEqual([o.gone, o.x, o.hp], [0, rock.x, rock.hp]);
  assert.deepEqual([h.st, h.t], ['rest', geyser.first]);
});

test('nothing on the stage moves until the round starts', () => {
  const s = new Sim('vesna', 'gozan', 1, stage({ hazards: [geyser] }));
  while (s.phase === 'intro') {
    assert.deepEqual([s.arena.hazards[0].st, s.arena.hazards[0].t], ['rest', geyser.first]);
    s.step([noInput(), noInput()]);
  }
});

test('the lake has a gate and a boulder on each side, the same distance away', () => {
  const xs = (kind: string) => STAGES.lake.objects.filter((o) => o.kind === kind).map((o) => o.x);
  for (const kind of ['boulder', 'gate']) assert.deepEqual(xs(kind), [xs(kind)[0], -xs(kind)[0]]);
});

test('a thrown boulder knocks a gate down and flies on, and a carried one leaves it alone', () => {
  for (const side of [0, 1] as const) {
    const s = fight(STAGES.lake), stone = s.arena.objects[side], gate = s.arena.objects[2 + side], out = side ? 1 : -1;
    s.f[side].x = -out * 900;
    Object.assign(stone, { x: gate.x, y: -200, by: side });
    s.arena.plough({ ...stone, x: 0 }, s.ev);
    assert.equal(gate.gone, 0);
    Object.assign(stone, { x: gate.x - out * 300, by: null, hot: side, vx: out * 19, vy: -4 });
    until(s, () => gate.gone > 0, 40);
    assert.ok(stone.gone === 0 && stone.vx * out > 0);
    assert.equal(s.arena.objects[3 - side].gone, 0, 'the other gate still stands');
  }
});

test('a hazard gets out of the way once the round is over, and does not strike again', () => {
  for (const def of Object.values(STAGES) as StageDef[])
    for (const [i, spec] of def.hazards.entries()) {
      const h = new Arena(def).hazards[i];
      assert.equal(settled(h, 0).st, 'rest');
      assert.ok(settled(h, 0).t <= spec.rest - 46, 'away before its first strike');
      for (const [st, t] of [['warn', 40], ['on', spec.on], ['on', 1], ['rest', spec.rest], ['rest', 5]] as const) {
        const live = { ...h, st, t, x: spec.x ?? 100 };
        assert.deepEqual(settled(live, 0), live);
        for (let over = 1; over < 2000; over++) assert.notEqual(settled(live, over).st, 'warn');
        const late = settled(live, spec.on + 60);
        assert.equal(late.st, 'rest', `${spec.kind} from ${st}`);
        assert.ok(late.t > 0 && late.t <= spec.rest - 60);
        // what moves as it strikes gets to the end of its way
        if (st === 'on' && t === spec.on) assert.ok(Math.abs(late.x - (spec.to ?? live.x)) < 1e-6);
      }
    }
});
