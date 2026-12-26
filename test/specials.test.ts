import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { CHARS, isSpecial, lands, moveOf, BOSS, ROSTER, SPECIALS, type CharId, type Move, type MoveId, type SpecialId } from '../src/moves.ts';
import { AMP, noInput, Sim, type Ev, type Input } from '../src/sim.ts';

/** The boss of the ladder has to work like everyone else. */
const ALL = [...ROSTER, BOSS];

function setup(a: CharId, b: CharId = 'vesna', gap = 140, x = 0) {
  const s = new Sim(a, b);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  const [f, v] = s.f, seen: Ev[] = [];
  f.x = x - gap / 2; v.x = x + gap / 2; s.ev.length = 0;
  s.arena.hazards.length = 0; // nothing but the two of them
  const step = (mine: Partial<Input> = {}, theirs: Partial<Input> = {}) => {
    s.step([{ ...noInput(), ...mine }, { ...noInput(), ...theirs }]);
    seen.push(...s.ev.splice(0));
  };
  const until = (done: () => boolean, theirs: Partial<Input> = {}) => {
    for (let i = 0; i < 400; i++) { if (done()) return i; step({}, theirs); }
    throw new Error('never happened');
  };
  const only = <K extends Ev['e']>(e: K) => seen.filter((q): q is Extract<Ev, { e: K }> => q.e === e);
  const use = (mv: SpecialId, press: 'sp' | 'ex' = 'sp', theirs: Partial<Input> = {}) => {
    until(() => f.st === 'idle', theirs);
    const r = v.x > f.x;
    step({ press, r: mv === 'fsp' ? r : mv === 'bsp' ? !r : false, l: mv === 'fsp' ? !r : mv === 'bsp' ? r : false, d: mv === 'dsp' }, theirs);
  };
  return { s, f, v, step, until, use, seen, only };
}
/** Hit with a special and report the damage. */
const hurt = (a: CharId, mv: SpecialId, press: 'sp' | 'ex' = 'sp', gap = 140) => {
  const g = setup(a, 'vesna', gap);
  g.f.meter = 50;
  g.use(mv, press);
  g.until(() => g.only('hit').length > 0);
  return g;
};

for (const id of ALL)
  test(`${id} has four different specials, named, each stronger when powered up`, () => {
    const { moves, amped, trait } = CHARS[id];
    assert.equal(new Set(SPECIALS.map((k) => moves[k].name)).size, 4);
    for (const k of SPECIALS) {
      const g = setup(id), m = moves[k], p = moveOf(id, k, true);
      g.use(k);
      assert.equal(g.f.mv, k);
      assert.ok(m.name && !g.f.amp);
      if (m.rest) assert.ok(p.rest!.meter > m.rest.meter || (p.rest!.hp ?? 0) > 0);
      else assert.ok(power(p) > power(m) * 1.25, `${k} ${power(m)} ${power(p)}`);
      assert.ok(Object.keys(amped[k]).length > 1 || m.rest, `${k} gains more than damage`);
    }
    assert.ok(trait.name && trait.tip && trait.max > 0);
  });

/** All the damage of a move, with what it does to someone it keeps hold of. */
const power = (m: Move) => m.dmg + (m.hold ? m.hold.hits.reduce((sum, h) => sum + h.dmg, m.hold.end.dmg) : 0);

/** Everything that can make a move worth using. Bigger is better in all of them. */
const worth = (m: Move, mv: MoveId) => {
  const shot = m.proj, far = shot ? (shot.speed ? (shot.life ? 90 + shot.speed * shot.life : lands(shot) + 0) : shot.at!) : m.box[0] + m.box[2] + (m.adv ?? 0) * m.a;
  return [
    -m.s, -(m.s + m.a + m.r), power(m), m.hs, m.kb, Math.min(far, 2000), shot ? 0 : -m.box[0], -m.box[1] - (shot?.y ?? 0), m.up ?? 0,
    +!!m.kd, +(m.lvl === 'low' || m.lvl === 'crush'), +(m.lvl === 'over' || m.lvl === 'crush'), +(m.lvl === 'crush'),
    +!!m.armor, +!!m.pull, +!!m.blink, +!!m.ghost, m.duck ? 1 - m.duck : 0, +!!m.parry, m.rest?.meter ?? 0,
    +!!m.hold, +!!m.bats, m.over ?? 0, +!!m.through, +!!m.drop, +!!m.stops,
    +!!shot, +(shot?.speed === 0), +!!shot?.g,
    isSpecial(mv) ? 0 : mv.endsWith('hp') ? 1 : 2, // weaker attacks lead into stronger ones
  ];
};
test('every move has a use: none is beaten by another in every way', () => {
  for (const id of ALL) {
    const { moves, trait } = CHARS[id], keys = (Object.keys(moves) as MoveId[]).filter((k) => k !== 'super');
    for (const a of keys)
      for (const b of keys) {
        if (a === b || a.startsWith('a') !== b.startsWith('a')) continue;
        const [p, q] = [worth(moves[a], a), worth(moves[b], b)];
        for (const [k, w] of [[a, p], [b, q]] as const) w.push(trait.from?.[k] ?? 0, trait.spend === k ? 1 : 0, trait.kind === 'ammo' && k === 'sp' ? 1 : 0);
        assert.ok(q.some((v, i) => v > p[i]), `${id}: ${a} is better than ${b} in every way`);
      }
  }
});

test('heavy and special together powers up a special for a third of the meter', () => {
  for (const id of ALL)
    for (const k of SPECIALS) {
      if (CHARS[id].trait.kind === 'temper') continue; // tested below
      const g = setup(id);
      g.f.meter = AMP - 1;
      g.use(k, 'ex');
      assert.deepEqual([g.f.mv, g.f.amp, g.f.meter], [k, false, AMP - 1], 'not enough: a plain one');
      const h = setup(id);
      h.f.meter = 50;
      h.use(k, 'ex');
      assert.deepEqual([h.f.mv, h.f.amp, h.f.meter, h.only('amp').length], [k, true, 50 - AMP, 1]);
      h.until(() => h.f.st === 'idle');
      assert.equal(h.f.amp, false);
    }
  assert.ok(AMP * 3 <= 100);
});

test('it works whichever button came first, and never costs twice', () => {
  for (const [first, d] of [['sp', false], ['hp', false], ['hp', true]] as const) {
    const g = setup('vesna', 'gozan', 500);
    g.f.meter = 100;
    g.step({ press: first, d });
    g.step({ press: 'ex', d });
    g.step({ press: 'ex', d });
    assert.deepEqual([g.f.mv, g.f.amp, g.f.meter], [d ? 'dsp' : 'sp', true, 100 - AMP], first);
  }
});

test('a powered-up special hits harder and does not pay for the next one', () => {
  const plain = hurt('ace', 'fsp'), strong = hurt('ace', 'fsp', 'ex');
  assert.ok(strong.v.hp < plain.v.hp);
  assert.ok(plain.f.meter > 50 && strong.f.meter === 50 - AMP);
});

test("Vesna's cuts add up, survive a block, and all open at once", () => {
  const g = setup('vesna', 'gozan', 420);
  for (let n = 1; n <= 4; n++) {
    g.f.x = g.v.x - 420;
    g.use('sp');
    g.until(() => g.only('hit').length === n);
    assert.equal(g.f.pips, Math.min(3, n));
    g.until(() => g.v.st === 'idle' && g.f.st === 'idle');
  }
  g.f.x = g.v.x - 140;
  g.use('bsp', 'sp', { r: true });
  g.until(() => g.v.st === 'block', { r: true });
  assert.equal(g.f.pips, 3);
  g.until(() => g.v.st === 'idle' && g.f.st === 'idle');
  g.f.x = g.v.x - 140;
  g.use('bsp');
  g.until(() => g.f.landed);
  const { bsp } = CHARS.vesna.moves, last = g.only('hit').at(-1)!;
  assert.deepEqual([last.dmg, g.f.pips, g.v.st, g.only('trait').length], [bsp.dmg + 3 * CHARS.vesna.trait.worth!, 0, 'launched', 1]);
  assert.equal(hurt('vesna', 'bsp').only('trait').length, 0, 'nothing to open');
});

test('Petal Step goes through a shot and strikes from behind, or in front if a wall is there', () => {
  const g = setup('vesna', 'dusty', 500);
  g.step({}, { press: 'sp' });
  g.use('dsp');
  let gone = 0;
  g.until(() => { gone += +g.f.hidden; return g.f.landed; });
  assert.ok(gone > 6 && g.f.x > g.v.x && g.f.face === -1 && !g.f.hidden);
  assert.equal(g.f.hp, 100);
  const h = setup('vesna', 'dusty', 300, 1000);
  h.v.x = h.s.arena.clamp(9999); h.f.x = h.v.x - 300;
  h.use('dsp');
  h.until(() => h.f.landed);
  assert.ok(h.f.x < h.v.x);
});

test("Gozan's charge goes through a hit for each plate, for half the damage, and plates grow back", () => {
  const g = setup('gozan', 'vesna', 170);
  g.f.pips = 1;
  g.use('fsp');
  for (let i = 0; i < 4; i++) g.step();
  g.step({}, { press: 'lp' });
  g.until(() => g.only('armor').length > 0);
  assert.deepEqual([g.f.st, g.f.pips], ['attack', 0]);
  const { dmg } = CHARS.vesna.moves.lp;
  assert.ok(Math.abs(100 - g.f.hp - (dmg * CHARS.gozan.dmgTaken) / 2) < 1e-9);
  g.until(() => g.v.st === 'launched');
  const n = CHARS.gozan.trait.every!;
  for (let i = 0; i < n * 4; i++) g.step();
  assert.equal(g.f.pips, 3);
  const h = setup('gozan', 'vesna', 170);
  h.f.pips = 0;
  h.use('fsp');
  for (let i = 0; i < 4; i++) h.step();
  h.step({}, { press: 'lp' });
  h.until(() => h.f.st === 'hurt');
});

test('Skull Splitter cannot be blocked, and Grave Stomp has to be blocked low', () => {
  const g = setup('gozan', 'vesna', 150);
  g.use('bsp', 'sp', { r: true, d: true });
  g.until(() => g.f.landed, { r: true, d: true });
  assert.equal(g.v.st, 'launched');
  for (const d of [false, true]) {
    const h = setup('gozan', 'vesna', 140);
    h.use('dsp', 'sp', { r: true, d });
    h.until(() => h.f.landed, { r: true, d });
    assert.equal(h.v.st, d ? 'block' : 'launched');
  }
});

test('Dusty throws three horseshoes in a row, then runs out until he finds more', () => {
  const g = setup('dusty', 'gozan', 900);
  let t = 0;
  while (g.only('shoot').length < 3 && t < 200) g.step({ press: t++ % 6 ? null : 'sp' });
  assert.equal(g.f.pips, 0);
  assert.ok(t < 90, `${t}`);
  assert.ok(g.s.proj.length >= 2);
  g.until(() => g.f.st === 'idle' && !g.s.proj.length && !g.s.hitstop);
  g.f.pips = 0;
  g.use('sp');
  assert.equal(g.f.mv, 'fsp');
  const e = CHARS.dusty.trait.every!;
  for (let i = 0; i < e * 3 + 9; i++) g.step();
  assert.equal(g.f.pips, 3);
});

test('a bear trap waits for someone to step in it, can be jumped, and there is only ever one', () => {
  const g = setup('dusty', 'vesna', 700);
  for (let n = 0; n < 2; n++) { g.use('dsp'); g.until(() => g.f.st === 'idle'); }
  assert.equal(g.s.proj.length, 1);
  const at = g.s.proj[0].x;
  g.v.x = at + 120;
  g.step({}, { u: true, l: true });
  g.until(() => g.v.st === 'idle' && g.v.y === 0, { l: true });
  assert.ok(g.v.x < at && g.v.hp === 100, 'jumped');
  g.until(() => g.v.st === 'hurt', { r: true });
  assert.ok(g.v.stun > 40 && !g.s.proj.length);
});

test('a trap laid under someone who is still caught in the last one gives them time to get off it', () => {
  for (const leave of ['jump', 'block'] as const) {
    const g = setup('dusty', 'vesna', 330);
    let hits = 0;
    for (let n = 0; n < 600; n++) {
      const free = !g.v.reel;
      if (g.f.st === 'idle' && !g.f.buf.length) g.use('dsp');
      else if (!hits) g.step({}, { l: true });
      else g.step({}, free ? (leave === 'jump' ? { u: true, r: true } : { d: true, r: true }) : {});
      hits = g.only('hit').length;
    }
    assert.equal(hits, 1, leave);
  }
});

test('the lasso brings anyone it catches within reach', () => {
  for (const gap of [220, 440]) {
    const g = hurt('dusty', 'bsp', 'sp', gap);
    for (let i = 0; i < 45; i++) g.step();
    assert.ok(Math.abs(g.v.x - g.f.x) < 175, `${gap}: ${g.v.x - g.f.x}`);
  }
});

test("Ace's third special to land is a strikeout; blocked ones don't count", () => {
  const g = setup('ace', 'gozan', 420);
  g.use('sp', 'sp', { r: true });
  g.until(() => g.v.st === 'block', { r: true });
  assert.equal(g.f.pips, 0);
  for (let n = 1; n <= 3; n++) {
    g.until(() => g.v.st === 'idle' && g.f.st === 'idle');
    g.f.x = g.v.x - 420;
    g.use('sp');
    g.until(() => g.only('hit').length === n);
    assert.equal(g.f.pips, n % 3);
  }
  const [a, , c] = g.only('hit');
  assert.deepEqual([c.dmg / a.dmg, g.v.st, g.only('trait').length], [CHARS.ace.trait.worth, 'launched', 1]);
});

test('Steal Home slides under a shot, and the curveball drops onto someone crouching', () => {
  const g = setup('ace', 'dusty', 330);
  g.step({}, { press: 'sp' });
  for (let i = 0; i < 8; i++) g.step();
  g.use('dsp');
  g.until(() => g.f.landed);
  assert.equal(g.f.hp, 100);
  const far = lands(CHARS.ace.moves.bsp.proj!);
  for (const d of [false, true]) {
    const h = setup('ace', 'vesna', far - 60), guard = { r: true, d };
    h.use('bsp', 'sp', guard);
    // hold still, so that it lands where it was aimed
    h.until(() => { h.v.x = far / 2 - 30; return h.v.hp < 100; }, guard);
    assert.equal(h.v.st, d ? 'hurt' : 'block');
  }
  const miss = setup('ace', 'vesna', 1300);
  miss.use('bsp');
  miss.until(() => miss.s.proj.length > 0);
  miss.until(() => !miss.s.proj.length);
  assert.equal(miss.v.hp, 100);
});

test("Stache's temper grows with the damage he takes, and pays for his next special", () => {
  const g = setup('stache', 'gozan', 500);
  for (let n = 0; g.f.pips < 3; n++) {
    assert.ok(n < 20);
    g.v.x = g.f.x + 150;
    g.until(() => g.v.st === 'idle' && g.f.st === 'idle');
    g.v.x = g.f.x + 150;
    g.step({}, { press: 'hp' });
    g.until(() => g.f.st === 'hurt');
  }
  assert.ok(100 - g.f.hp >= 3 * CHARS.stache.trait.every!);
  g.until(() => g.v.st === 'idle' && g.f.st === 'idle');
  g.f.meter = 100;
  g.use('sp');
  assert.deepEqual([g.f.amp, g.f.meter, g.f.pips], [true, 100, 0]);
  g.until(() => g.f.st === 'idle');
  g.until(() => !g.s.proj.length);
  g.use('sp');
  assert.equal(g.f.amp, false);
});

test('Come On Then answers a strike, knocks a shot aside, and does nothing to someone who waits', () => {
  const g = setup('stache', 'vesna', 150);
  g.use('bsp');
  for (let i = 0; i < 4; i++) g.step();
  g.step({}, { press: 'lp' });
  g.until(() => g.v.hp < 100);
  assert.deepEqual([g.f.hp, g.v.st, g.only('parry').length], [100, 'launched', 1]);
  const h = setup('stache', 'dusty', 300);
  h.step({}, { press: 'sp' });
  for (let i = 0; i < 14; i++) h.step();
  h.use('bsp');
  h.until(() => h.only('parry').length > 0);
  assert.deepEqual([h.f.hp, h.v.hp, h.s.proj.length], [100, 100, 0]);
  const w = setup('stache');
  w.use('bsp');
  w.until(() => w.f.st === 'idle');
  assert.equal(w.v.hp, 100);
  const t = setup('stache', 'vesna', 130);
  t.use('bsp');
  for (let i = 0; i < 6; i++) t.step();
  t.step({}, { press: 'th' });
  t.until(() => t.f.st === 'held');
});

test('nothing can touch the Flying Knee on its way up, and an ultimate goes through a stance', () => {
  const g = setup('stache');
  g.step({}, { press: 'lp' });
  g.use('dsp');
  g.until(() => g.f.landed);
  assert.deepEqual([g.f.hp, g.v.st], [100, 'launched']);
  const h = setup('stache');
  h.v.meter = 100;
  h.step({}, { press: 'su' });
  h.until(() => h.s.freeze === 0);
  h.step({ press: 'sp', l: true });
  h.until(() => h.f.st === 'held');
});

test('three marks from Snooze put you to sleep once, in reach of one free combo, and wear off', () => {
  const g = setup('snooze', 'vesna', 200);
  g.use('bsp');
  g.until(() => g.f.pips === 2);
  g.until(() => g.v.st === 'idle' && g.f.st === 'idle');
  g.f.x = g.v.x - 200;
  g.use('bsp');
  g.until(() => g.v.st === 'asleep');
  assert.deepEqual([g.f.pips, g.only('trait').length], [0, 1]);
  const slept = g.until(() => g.v.st === 'idle');
  assert.ok(slept >= CHARS.snooze.trait.worth!);
  g.until(() => g.f.st === 'idle');
  g.f.x = g.v.x - 200;
  g.use('bsp');
  g.until(() => g.only('hit').length === 3);
  assert.equal(g.f.pips, 0, 'wide awake for a while');
  const h = setup('snooze', 'vesna', 200);
  h.use('bsp');
  h.until(() => h.f.pips === 2);
  for (let i = 0; i < CHARS.snooze.trait.every! * 2 + 60; i++) h.step();
  assert.equal(h.f.pips, 0);
});

test('a nap ducks under shots and gives meter or health, unless someone wakes him', () => {
  const { rest } = CHARS.snooze.moves.dsp, g = setup('snooze', 'dusty', 500);
  g.step({}, { press: 'sp' });
  g.use('dsp');
  g.until(() => g.f.st === 'idle');
  assert.deepEqual([g.f.hp, g.f.meter, g.only('rest').length], [100, rest!.meter, 1]);
  const h = setup('snooze', 'dusty', 500);
  h.f.hp = 50; h.f.meter = 50;
  h.use('dsp', 'ex');
  h.until(() => h.f.st === 'idle');
  assert.deepEqual([h.f.hp, h.f.meter], [50 + moveOf('snooze', 'dsp', true).rest!.hp!, 50 - AMP]);
  const w = setup('snooze', 'dusty', 130);
  w.use('dsp');
  for (let i = 0; i < 12; i++) w.step();
  w.step({}, { press: 'lk', d: true });
  w.until(() => w.f.hp < 100);
  w.until(() => w.f.st === 'idle');
  assert.equal(w.only('rest').length, 0);
  assert.ok(w.only('hit')[0].counter);
});

test('Line Drive sends a shot back to whoever threw it, and only while the bat is swinging', () => {
  const g = setup('ace', 'snooze', 520);
  g.step({}, { press: 'sp' });
  g.until(() => g.s.proj.length > 0);
  const { s } = moveOf('ace', 'fsp'), [p] = g.s.proj;
  // begun so that the slipper gets there in the middle of the swing
  g.until(() => Math.abs(p.x - g.f.x) < Math.abs(p.vx) * (s + 3) + 130);
  g.use('fsp');
  g.until(() => g.only('bat').length > 0);
  assert.deepEqual([p.owner, Math.sign(p.vx)], [0, 1]);
  g.until(() => g.v.hp < 100);
  assert.equal(g.f.hp, 100);
  const late = setup('ace', 'snooze', 300);
  late.step({}, { press: 'sp' });
  late.until(() => late.s.proj.length > 0);
  late.use('fsp');
  late.until(() => late.f.hp < 100);
  assert.equal(late.only('bat').length, 0);
});

/** Dusty throws the boulder at his end at Ace, who may do something about it. */
function pitch(theirs: (s: Sim) => Partial<Input>, seed = 1) {
  const s = new Sim('dusty', 'ace', seed), seen: Ev[] = [];
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  s.arena.hazards.length = 0;
  const [f, v] = s.f, [stone] = s.arena.objects;
  f.x = stone.x; v.x = stone.x + 480;
  for (let i = 0; i < 150; i++) {
    const press = i === 0 ? 'gr' : f.st === 'carry' ? 'hp' : null;
    s.step([{ ...noInput(), press }, { ...noInput(), ...theirs(s) }]);
    seen.push(...s.ev.splice(0));
  }
  return { f, v, bats: seen.filter((e) => e.e === 'bat').length };
}
test('Line Drive sends a thrown boulder back too, into whoever threw it', () => {
  const { s } = moveOf('ace', 'fsp');
  let swung = false;
  const g = pitch((q) => {
    const [stone] = q.arena.objects;
    if (swung || stone.hot !== 0 || Math.abs(stone.x - q.f[1].x) > Math.abs(stone.vx) * (s + 3) + 150) return {};
    swung = true;
    return { press: 'sp', l: true };
  });
  assert.deepEqual([g.bats, g.v.hp], [1, 100]);
  assert.ok(g.f.hp < 85, String(g.f.hp));
  const without = pitch(() => ({}));
  assert.ok(without.bats === 0 && without.v.hp < 85 && without.f.hp === 100);
});
test('a good CPU sometimes bats a boulder back', () => {
  let n = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const ai = new AI(1, 0.9);
    n += pitch((s) => (s.arena.objects[0].hot === 0 ? ai.think(s) : {}), seed).bats;
  }
  assert.ok(n > 3 && n < 20, String(n));
});

test('Sleepwalk goes through a shot, and stops at the first person he bumps into', () => {
  const g = setup('snooze', 'dusty', 420);
  g.step({}, { press: 'sp' });
  g.until(() => g.s.proj.length > 0);
  g.use('fsp');
  g.until(() => g.f.landed);
  assert.equal(g.f.hp, 100);
  const m = moveOf('snooze', 'fsp'), at = g.f.x;
  assert.ok(g.f.t >= m.s + m.a - 1, 'the walk is over');
  g.until(() => g.f.st === 'idle');
  assert.ok(Math.abs(g.f.x - at) < 40);
});

test('Stache goes under a high shot and over a low one', () => {
  const under = setup('stache', 'dusty', 330);
  under.step({}, { press: 'sp' });
  for (let i = 0; i < 8; i++) under.step();
  under.use('sp');
  under.until(() => under.v.st === 'held');
  assert.equal(under.f.hp, 100);
  const over = setup('stache', 'gozan', 400);
  over.step({}, { press: 'sp' });
  over.until(() => over.s.proj.length > 0);
  over.use('fsp');
  over.until(() => over.f.st === 'idle');
  assert.equal(over.f.hp, 100);
});

test('Pork Drop comes down on where you are, unless you move, and nothing reaches him up there', () => {
  const still = setup('swine', 'ace', 600);
  still.use('dsp');
  let high = 0;
  still.until(() => {
    high = Math.min(high, still.f.lift);
    return still.v.st === 'held';
  });
  assert.ok(high < -600);
  const away = setup('swine', 'ace', 600);
  away.use('dsp');
  away.until(() => away.f.t === 35);
  away.v.x += 260;
  away.until(() => away.f.st === 'idle');
  assert.equal(away.v.hp, 100);
  assert.equal(away.only('quake').length, 1);
  assert.equal(away.f.lift, 0);
});

test('a good CPU bats shots back, and a weak one hardly ever does', () => {
  const bats = (skill: number) => {
    let n = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const s = new Sim('ace', 'snooze', seed), ais = [new AI(0, skill), new AI(1, 0.5)];
      for (let i = 0; s.phase !== 'end' && i < 40000; i++) {
        s.step([ais[0].think(s), ais[1].think(s)]);
        n += s.ev.splice(0).filter((e) => e.e === 'bat').length;
      }
    }
    return n;
  };
  const good = bats(0.9), weak = bats(0.1);
  assert.ok(good > weak && good > 5, `${good} ${weak}`);
});

test('the CPU uses all four specials of every fighter, and powers some up', () => {
  for (const id of ALL) {
    const used = new Set<string>();
    let amps = 0;
    for (let seed = 1; seed <= 24 && (used.size < 4 || !amps); seed++) {
      const s = new Sim(id, ALL[seed % ALL.length], seed), ais = [new AI(0), new AI(1)];
      for (let n = 0; s.phase !== 'end' && n < 40000; n++) {
        s.step([ais[0].think(s), ais[1].think(s)]);
        if (isSpecial(s.f[0].mv)) used.add(s.f[0].mv);
        amps += s.ev.splice(0).filter((e) => e.e === 'amp' && !e.who).length;
      }
    }
    assert.deepEqual([...used].sort(), [...SPECIALS].sort(), id);
    assert.ok(amps, id);
  }
});

test('Nibbles swallows after five marks, and gets health back', () => {
  const g = setup('nibbles', 'gozan', 120), { max, worth } = CHARS.nibbles.trait;
  g.f.hp = 50;
  for (let n = 0; g.f.hp === 50; n++) {
    assert.ok(n <= max, 'should have swallowed by now');
    g.v.hp = 100;
    g.until(() => g.v.st === 'idle' && g.f.st === 'idle');
    g.v.x = g.f.x + 120;
    g.step({ press: 'hp' });
    g.until(() => g.f.landed);
  }
  assert.deepEqual([g.f.hp, g.f.pips], [50 + worth!, 0]);
});

test('nobody has a punch or kick that goes over the head of the smallest', () => {
  for (const id of ROSTER)
    for (const [k, d] of [['lp', false], ['hp', false], ['lk', false], ['lp', true], ['hp', true], ['lk', true]] as const) {
      const g = setup(id, 'nibbles', 110);
      g.step({ press: k, d });
      g.until(() => g.f.st === 'idle' || g.f.landed);
      assert.ok(g.f.landed, `${id} ${d ? 'low ' : ''}${k}`);
    }
});

test('no shot flies over the head of the smallest', () => {
  for (const id of ROSTER) {
    const g = setup(id, 'nibbles', 420), { proj } = CHARS[id].moves.sp;
    if (!proj || !proj.speed) continue;
    g.use('sp');
    g.until(() => g.f.landed || !g.s.proj.length && g.f.st === 'idle');
    assert.ok(g.v.hp < 100, id);
  }
});

test('whoever swaps trades places with their own trap, which then takes a moment to work again', () => {
  const g = setup('folly', 'vesna', 420);
  const swaps = () => g.only('blink').length;
  g.use('dsp');
  g.until(() => g.f.st === 'idle');
  assert.deepEqual([g.s.proj.length, swaps(), g.f.pips], [1, 0, 2], 'the first time it is only set');
  const box = g.s.proj[0], put = box.x;
  // they walk past it, and are shut in between the two
  g.v.x = put + 170;
  for (let i = 0; i < 40; i++) g.step();
  const was = g.f.x;
  g.use('dsp');
  const quick = g.until(() => swaps() > 0) + g.until(() => g.f.st === 'idle');
  assert.ok(Math.abs(g.f.x - put) < 40 && Math.abs(box.x - was) < 40, 'they changed places');
  assert.deepEqual([g.s.proj.length, g.f.pips], [1, 1], 'still one box, and one swap spent');
  assert.equal(g.f.face, 1, 'facing them');
  assert.ok(quick < CHARS.folly.moves.dsp.s + CHARS.folly.moves.dsp.r, 'quicker than setting one');
  // out of swaps, a new box takes the place of the old one
  g.use('dsp'); g.until(() => g.f.st === 'idle');
  assert.equal(g.f.pips, 0);
  const before = g.f.x;
  g.use('dsp'); g.until(() => g.f.st === 'idle');
  assert.equal(swaps(), 2);
  assert.ok(Math.abs(g.f.x - before) < 5 && g.s.proj.length === 1);
});
