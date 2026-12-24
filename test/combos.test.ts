import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ComboPlayer } from '../src/combos.ts';
import { CHARS, BOSS, ROSTER, type CharDef, type CharId, type Combo } from '../src/moves.ts';
import { COMBO, noInput, Sim, type Btn, type Input } from '../src/sim.ts';

/** The boss of the ladder has to work like everyone else. */
const ALL = [...ROSTER, BOSS];

function setup(a: CharId = 'vesna', b: CharId = 'gozan', x = 0, gap = 140) {
  const s = new Sim(a, b);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  s.f[0].x = x - gap / 2; s.f[1].x = x + gap / 2; s.ev.length = 0;
  const [f, v] = s.f;
  const step = (mine: Partial<Input> = {}, theirs: Partial<Input> = {}) => { s.step([{ ...noInput(), ...mine }, { ...noInput(), ...theirs }]); s.ev.length = 0; };
  const until = (done: () => boolean, mine: Partial<Input> = {}, theirs: Partial<Input> = {}) => {
    for (let i = 0; i < 300; i++) { if (done()) return i; step(mine, theirs); }
    throw new Error('never happened');
  };
  return { s, f, v, step, until };
}
/** Plays a combo from standing next to each other and reports the longest unbroken string of hits. */
function perform(a: CharId, b: CharId, combo: Combo, x = 0) {
  const { f, v, step } = setup(a, b, x), p = new ComboPlayer(combo);
  let hits = 0, dmg = 0;
  for (let i = 0; i < 400; i++) {
    step(p.think(f));
    if (v.reel) { hits = Math.max(hits, f.combo); dmg = Math.max(dmg, f.comboDmg); }
    else if (hits) break;
  }
  return { hits, dmg };
}
const blows = (c: Combo) => c.filter((m) => m !== 'jump').length;

for (const a of ALL)
  test(`${a} has an easy, a medium and a hard combo that work on everyone, anywhere`, () => {
    const { easy, medium, hard } = CHARS[a].combos;
    assert.equal(blows(easy), 3);
    assert.ok(CHARS[a].moves[medium[0] as 'chp'].up && medium[1] === 'jump', 'medium starts with a launcher');
    assert.ok(blows(hard) > blows(medium));
    for (const b of ALL)
      for (const x of [-700, 0, 700]) {
        const got = [easy, medium, hard].map((c) => perform(a, b, c, x));
        assert.deepEqual(got.map((g) => g.hits), [easy, medium, hard].map(blows), `on ${b} at ${x}`);
        assert.ok(got[0].dmg < got[1].dmg && got[1].dmg < got[2].dmg && got[2].dmg <= COMBO.dmg, `${got.map((g) => g.dmg)}`);
      }
  });

test('what a beginner learns with one fighter works with every other', () => {
  const chain: Combo = ['lp', 'lk', 'hp'], launch: Combo = ['lp', 'lk', 'chp', 'jump', 'alp', 'alk', 'ahp'];
  for (const a of ALL)
    for (const b of ALL)
      for (const x of [-700, 0, 700])
        for (const c of [chain, launch]) assert.equal(perform(a, b, c, x).hits, blows(c), `${a} on ${b} at ${x}: ${c}`);
});

test('no string of attacks loops or takes more than 40% without an ultimate', () => {
  let seed = 7, longest = 0, most = 0;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const moves: Combo = ['lp', 'cl', 'lk', 'clk', 'hp', 'chp', 'sp', 'fsp', 'alp', 'alk', 'ahp', 'jump'];
  for (const a of ALL)
    for (const b of ALL)
      for (const x of [0, 700])
        for (let n = 0; n < 30; n++) {
          const { s, f, v, step } = setup(a, b, x);
          // press whatever could come next, walking or dashing after them in between
          for (let i = 0; i < 400 && s.phase === 'fight'; i++) {
            f.meter = 0;
            const can = moves.map((m) => new ComboPlayer([m]).think(f)).filter((q) => q.press || q.u);
            const go = v.x > f.x ? 'r' : 'l';
            step(can.length && rnd() < 0.4 ? can[Math.floor(rnd() * can.length)] : { [go]: rnd() < 0.7 });
            if (v.reel) { longest = Math.max(longest, f.combo); most = Math.max(most, f.comboDmg); }
          }
        }
  assert.ok(longest >= 7, `the test should find long combos, got ${longest}`);
  assert.ok(longest <= COMBO.hits, String(longest));
  assert.ok(most <= COMBO.dmg + 1e-9, String(most));
});

test('even a move that would loop forever is cut off by the limits', () => {
  const id = 'looper' as CharId;
  for (const dmg of [1, 30]) {
    const moves = structuredClone(CHARS.vesna.moves);
    moves.lp = { ...moves.lp, dmg, hs: 90, kb: 0 };
    (CHARS as Record<string, CharDef>)[id] = { ...CHARS.vesna, moves };
    const { f, v, step } = setup(id);
    let hits = 0, took = 0;
    for (let i = 0; i < 900 && v.st !== 'down'; i++) {
      step({ press: i % 4 ? null : 'lp' });
      if (v.reel) { hits = f.combo; took = f.comboDmg; }
    }
    assert.equal(v.st, 'down', 'knocked away');
    if (dmg === 1) assert.equal(hits, COMBO.hits);
    else assert.ok(Math.abs(took - COMBO.dmg) < 1e-9, String(took));
  }
  delete (CHARS as Record<string, CharDef>)[id];
});

test('a new combo starts once the victim could act again', () => {
  const { f, v, step, until } = setup();
  step({ press: 'lp' });
  until(() => v.st === 'hurt');
  until(() => v.st === 'idle');
  f.x = v.x - 140;
  until(() => f.st === 'idle');
  step({ press: 'lp' });
  until(() => v.st === 'hurt');
  assert.equal(f.combo, 1);
});

test('light, heavy and kick are different attacks in the air', () => {
  for (const [press, mv] of [['lp', 'alp'], ['hp', 'ahp'], ['lk', 'alk'], ['sp', 'ahp']] as const) {
    const { f, step } = setup('vesna', 'gozan', 0, 700);
    step({ u: true });
    for (let i = 0; i < 9; i++) step();
    step({ press });
    assert.equal(f.mv, mv);
  }
  for (const id of ALL) {
    const { alp, alk, ahp } = CHARS[id].moves;
    assert.ok(alp.s < alk.s && alk.s < ahp.s && alp.dmg < alk.dmg && alk.dmg < ahp.dmg, id);
  }
});

test('missing with an air attack leaves you open on landing, longer the heavier it was', () => {
  const stuck = (press: Btn | null) => {
    const { f, step, until } = setup('vesna', 'gozan', 0, 700);
    step({ u: true });
    for (let i = 0; i < 20; i++) step();
    step({ press });
    until(() => f.st === 'land');
    return until(() => f.st === 'idle');
  };
  const [none, light, kick, heavy] = [null, 'lp', 'lk', 'hp'].map((b) => stuck(b as Btn | null));
  assert.ok(none <= 2 && none < light && light < kick && kick < heavy, [none, light, kick, heavy].join());
});

test('a jump can be bent in the air but not turned around, and falls faster than it rises', () => {
  const jump = (hold: Partial<Input>) => {
    const { f, step, until } = setup('vesna', 'gozan', -300, 700), from = f.x;
    step({ u: true, r: true });
    const up = until(() => f.vy >= 0, hold), down = until(() => f.st === 'land', hold);
    return { far: f.x - from, up, down };
  };
  const [back, none, on] = [jump({ l: true }), jump({}), jump({ r: true })];
  assert.ok(back.far > 0 && back.far < none.far * 0.75, `${back.far} ${none.far}`);
  assert.equal(on.far, none.far);
  assert.ok(none.down < none.up);
});

test('a launcher that hits can be followed with a jump; one that is blocked cannot', () => {
  for (const block of [false, true]) {
    const { f, v, step, until } = setup(), guard = { r: block };
    step({}, guard);
    step({ press: 'hp', d: true }, guard);
    until(() => f.landed, {}, guard);
    assert.equal(v.st, block ? 'block' : 'launched');
    step({ u: true }, guard); // tapped during the hit pause
    for (let i = 0; i < 18; i++) step({}, guard);
    assert.equal(f.st === 'jump', !block);
  }
});

test('an air heavy bounces an airborne opponent off the floor once, and only staggers a standing one', () => {
  const { v, f, step } = setup(), p = new ComboPlayer(CHARS.vesna.combos.medium);
  const seen: string[] = [];
  let floor = 0;
  for (let i = 0; i < 200; i++) {
    const vy = v.vy;
    step(p.think(f));
    if (vy > 0 && v.vy < 0 && v.st === 'launched' && f.mv !== 'alp' && f.mv !== 'alk') floor++;
    if (seen.at(-1) !== v.st) seen.push(v.st);
  }
  assert.equal(floor, 1);
  assert.deepEqual(seen, ['idle', 'launched', 'down', 'getup', 'idle']);
  const g = setup('vesna', 'gozan', 0, 120);
  g.s.set(g.f, 'jump'); g.f.y = -120;
  g.step({ press: 'hp' });
  g.until(() => g.f.landed);
  assert.equal(g.v.st, 'hurt');
});

test('an attack uses the directions held when it was pressed, not when it comes out', () => {
  const { f, step, until } = setup();
  step({ press: 'lp' });
  until(() => f.landed);
  step({ press: 'sp', r: true }); // the hit pause is still on
  until(() => f.mv !== 'lp');
  assert.equal(f.mv, 'fsp');
  const g = setup();
  g.step({ press: 'lp' });
  g.until(() => g.f.landed);
  g.step({ press: 'hp', d: true });
  g.until(() => g.f.mv !== 'lp');
  assert.equal(g.f.mv, 'chp');
});

test('light, kick, heavy pressed in quick succession all come out', () => {
  for (const id of ALL) {
    const { f, v, step } = setup(id), done: string[] = [];
    const presses: Record<number, Btn> = { 0: 'lp', 4: 'lk', 8: 'hp' };
    for (let i = 0; i < 90; i++) { step({ press: presses[i] ?? null }); if (f.mv && done.at(-1) !== f.mv) done.push(f.mv); }
    assert.deepEqual(done, ['lp', 'lk', 'hp'], id);
    assert.ok(v.hp < 100);
  }
});

test('attacks only chain upwards, with up to three lights', () => {
  const g = setup('vesna', 'gozan', 700);
  let lights = 0, was = 0;
  for (let i = 0; i < 60; i++) { g.step({ press: 'lp' }); if (g.v.reel && g.f.combo > was) lights = was = g.f.combo; }
  assert.equal(lights, 3);
  const h = setup();
  h.step({ press: 'hp' });
  h.until(() => h.f.landed);
  h.step({ press: 'lk' });
  h.until(() => h.f.mv !== 'hp');
  assert.equal(h.f.st, 'idle');
});

test('an ultimate catches a launched opponent, for less damage at the end of a combo', () => {
  const ult = (lead: Combo) => {
    const { f, v, step, until } = setup(), p = new ComboPlayer([...lead, 'super']);
    f.meter = 100;
    for (let i = 0; i < 200 && !f.lock; i++) step(p.think(f));
    assert.equal(v.st, 'held', lead.join());
    const hp = v.hp;
    until(() => !f.lock);
    assert.equal(v.st, 'launched');
    return hp - v.hp;
  };
  const alone = ult([]), after = ult(['lp', 'chp']);
  assert.ok(after < alone && after >= alone * 0.6, `${after} ${alone}`);
});

test('a dash tapped while recovering waits its turn, and can be jumped out of', () => {
  const { f, step, until } = setup('vesna', 'gozan', -300, 700);
  step({ press: 'lp' });
  for (let i = 0; i < 11; i++) step();
  step({ r: true }); step(); step({ r: true });
  assert.equal(f.st, 'attack');
  until(() => f.st === 'dash');
  for (let i = 0; i < 5; i++) step();
  step({ u: true });
  assert.equal(f.st, 'jump');
  assert.ok(f.vx > CHARS.vesna.speed * 1.35, 'further than a walking jump');
});
