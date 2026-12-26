import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI, CPU } from '../src/ai.ts';
import { ROSTER } from '../src/moves.ts';
import { DIFFICULTIES, type Difficulty } from '../src/settings.ts';
import { noInput, Sim, type Input } from '../src/sim.ts';
import { STAGES } from '../src/stages.ts';

const IDS = ROSTER;

/** What the CPU would press, frame by frame, while the other fighter stands there or starts an attack. Its
 *  presses are not acted on, so all that can differ between the two is what it sees. */
function presses(level: Difficulty, seed: number, attack: Input['press'], frames: number) {
  const s = new Sim('vesna', 'gozan', seed),
    cpu = new AI(1, CPU[level]);
  while (s.phase !== 'fight') s.step([noInput(), noInput()]);
  // close enough to be a threat, too far for a light attack to connect
  s.f[0].x = -140;
  s.f[1].x = 140;
  const out: string[] = [];
  for (let n = 0; n < 40 + frames; n++) {
    out.push(JSON.stringify(cpu.think(s)));
    s.step([n === 40 ? { ...noInput(), press: attack } : noInput(), noInput()]);
  }
  return out.slice(40);
}

test('no level answers a button before it has had time to see what it did', () => {
  for (const level of DIFFICULTIES) {
    const { see } = CPU[level];
    assert.ok(see >= 10, `${level} sees after ${see} frames`);
    for (let seed = 1; seed <= 40; seed++)
      // a light attack moves nobody and here reaches nobody, so only reading the button could tell it apart.
      // It starts on the first frame, and shows one frame later.
      assert.deepEqual(presses(level, seed, 'lp', see + 1), presses(level, seed, null, see + 1), `${level} ${seed}`);
  }
});

test('the harder the level, the sooner it sees', () => {
  const sees = DIFFICULTIES.map((d) => CPU[d].see);
  assert.deepEqual(sees, [...sees].sort((a, b) => b - a));
});

test('and once it has seen it, a good player answers', () => {
  let answered = 0;
  for (let seed = 1; seed <= 40; seed++)
    if (JSON.stringify(presses('nightmare', seed, 'lp', 16)) !== JSON.stringify(presses('nightmare', seed, null, 16)))
      answered++;
  assert.ok(answered > 20, `${answered} of 40`);
});

/** How many of 60 ultimates, from each fighter in turn, a CPU of this level lets through. Each is used
 *  while the CPU is free to act. */
function caught(level: Difficulty) {
  let n = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = new Sim(IDS[seed % IDS.length], 'gozan', seed),
      cpu = new AI(1, CPU[level]);
    const hold = () => {
      s.f[0].x = -110;
      s.f[0].meter = 100;
      s.f[1].meter = 0;
    };
    while (s.phase !== 'fight') s.step([noInput(), noInput()]);
    s.f[1].x = 110;
    // let it settle in against someone standing there
    for (let t = 0; t < 60 || !['idle', 'walk', 'crouch'].includes(s.f[1].st); t++) {
      hold();
      s.f[1].hp = s.f[0].hp = 100;
      s.step([noInput(), cpu.think(s)]);
      s.ev.length = 0;
    }
    hold();
    s.f[1].x = 110;
    let through = false;
    for (let t = 0; t < 400; t++) {
      s.step([{ ...noInput(), press: t ? null : 'su' }, cpu.think(s)]);
      for (const e of s.ev.splice(0)) if (e.e === 'superEnd' && e.who === 0) through = true;
    }
    n += +through;
  }
  return n;
}

test('a harder CPU gets caught by fewer ultimates', () => {
  const [easy, normal, hard, nightmare] = DIFFICULTIES.map(caught);
  assert.ok(easy > 30 && nightmare < 10 && normal < easy && hard < normal, `${easy} ${normal} ${hard} ${nightmare}`);
});

/** Matches between two levels, over every pairing and arena, with the sides swapped halfway. */
function duel(a: Difficulty, b: Difficulty) {
  let wins = 0,
    matches = 0;
  const used = new Set<string>(),
    stages = Object.values(STAGES);
  for (const x of IDS)
    for (const y of IDS)
      for (let seed = 1; seed <= 2; seed++) {
        const first = seed === 1 ? 0 : 1,
          s = new Sim(x, y, seed, stages[(IDS.indexOf(x) + seed) % stages.length]),
          ais = [new AI(0, CPU[first ? b : a]), new AI(1, CPU[first ? a : b])] as const;
        for (let n = 0; n < 72000 && s.f[0].wins < 2 && s.f[1].wins < 2; n++) {
          s.step([ais[0].think(s), ais[1].think(s)]);
          for (const e of s.ev.splice(0)) used.add(e.e);
        }
        matches++;
        if (s.f[first].wins >= 2) wins++;
      }
  return { rate: wins / matches, used };
}

test('each level beats the one below it, and all of them use the whole game', () => {
  for (let n = 1; n < DIFFICULTIES.length; n++) {
    const [low, high] = [DIFFICULTIES[n - 1], DIFFICULTIES[n]],
      { rate, used } = duel(high, low);
    assert.ok(rate > 0.65, `${high} beat ${low} only ${Math.round(rate * 100)}% of the time`);
    // throws, boulders, ultimates, traits, powered-up specials, blocking and the walls
    for (const e of ['grab', 'lift', 'hurl', 'superStart', 'trait', 'amp', 'block', 'splat'])
      assert.ok(used.has(e), `${high} against ${low}: no ${e}`);
  }
});

test('specials that no block stops come out against someone who blocks', () => {
  for (const ch of ['gozan', 'nibbles'] as const) {
    let used = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const s = new Sim(ch, 'folly', seed),
        cpu = new AI(0, CPU.hard);
      while (s.phase !== 'fight') s.step([noInput(), noInput()]);
      for (let n = 0; n < 1200; n++) {
        for (const f of s.f) f.hp = 100;
        s.step([cpu.think(s), { ...noInput(), r: true, d: true }]);
        s.ev.length = 0;
        if (s.f[0].mv === 'bsp' && s.f[0].t === 1 && !s.hitstop) used++;
      }
    }
    // left to chance it was 2 or 3
    assert.ok(used >= 8, `${ch}: ${used}`);
  }
});

test('and the one that catches blows comes out against someone who has just swung', () => {
  let used = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const s = new Sim('stache', 'folly', seed),
      cpu = new AI(0, CPU.nightmare);
    while (s.phase !== 'fight') s.step([noInput(), noInput()]);
    s.f[0].x = -75;
    s.f[1].x = 75;
    for (let n = 0; n < 70 && s.f[0].mv !== 'bsp'; n++)
      s.step([cpu.think(s), { ...noInput(), press: n ? null : 'lp' }]);
    used += +(s.f[0].mv === 'bsp');
  }
  assert.ok(used >= 20, `${used} of 100`);
});
