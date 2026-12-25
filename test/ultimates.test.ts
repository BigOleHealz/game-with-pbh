import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARS, BOSS, ROSTER, type CharId } from '../src/moves.ts';
import { noInput, Sim, type Ev, type Input } from '../src/sim.ts';

/** The boss of the ladder has to work like everyone else. */
const ALL = [...ROSTER, BOSS];

/** a uses their ultimate on b from `gap` away, while b does what `foe` says. Plays until `until`, or 900 ticks. */
function play(a: CharId, b: CharId, o: { gap?: number; hp?: number; wins?: number; at?: number; foe?: (s: Sim, n: number) => Input; until?: (s: Sim) => boolean } = {}) {
  const s = new Sim(a, b, 5);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  const [f, v] = s.f, gap = o.gap ?? 130, ev: Ev[] = [];
  f.x = o.at ?? -gap / 2; v.x = f.x + gap;
  f.wins = o.wins ?? 0; v.hp = o.hp ?? 100; f.meter = 100;
  s.ev.length = 0;
  let ticks = 0;
  for (; ticks < 900 && !(o.until ?? ((s) => s.f[0].st === 'idle' && ticks > 5))(s); ticks++) {
    s.step([{ ...noInput(), press: ticks ? null : 'su' }, o.foe?.(s, ticks) ?? noInput()]);
    ev.push(...s.ev.splice(0));
  }
  return { s, f, v, ev, ticks, saw: (e: Ev['e']) => ev.filter((x) => x.e === e).length };
}
/** Step with nothing pressed for as long as `while_` holds. Fails instead of waiting for ever. */
function wait(s: Sim, while_: () => boolean) {
  for (let i = 0; while_(); i++) { assert.ok(i < 900, 'it never came'); s.step([noInput(), noInput()]); }
}
const freed = (s: Sim) => s.f[0].landed && !s.f[0].lock;

for (const a of ALL) {
  test(`${a}'s ultimate takes 3 to 5 seconds, and leaves everyone on the floor`, () => {
    for (const b of ALL) {
      const { ticks, v, ev } = play(a, b, { until: freed });
      assert.ok(ticks >= 180 && ticks <= 290, `${b}: ${ticks} ticks`);
      assert.equal(v.st, 'launched');
      assert.ok(v.hp > 45 && v.hp < 80, `${b}: ${v.hp} left`);
      assert.equal(ev.filter((e) => e.e === 'hit').length, 2 + CHARS[a].ultra.hits.length);
    }
  });

  test(`${a}'s ultimate can be blocked, and is punished for it`, () => {
    const { v, saw, s } = play(a, 'vesna', { foe: () => ({ ...noInput(), r: true }), until: (s) => s.f[1].st === 'idle' && s.f[0].landed });
    assert.equal(saw('superEnd'), 0);
    assert.equal(saw('block'), 1);
    assert.ok(v.hp > 95);
    // the blocker can act, and has time for their slowest attack
    const { s: startup, a: active, r } = CHARS[a].moves.super;
    assert.ok(startup + active + r - s.f[0].t >= 12, `${startup + active + r - s.f[0].t} frames to spare`);
  });

  test(`${a}'s ultimate can be jumped over by anyone who sees it coming`, () => {
    for (const b of ALL) {
      let dodged = 0;
      for (let wait = 0; wait < 14; wait++) {
        let up = 0;
        const { saw } = play(a, b, { gap: 200, foe: (s) => ({ ...noInput(), u: s.freeze === 0 && s.f[0].mv === 'super' && up++ >= wait && up < wait + 4 }) });
        if (!saw('superEnd') && !saw('block')) dodged++;
      }
      assert.ok(dodged >= 3, `${b} has ${dodged} frames to jump on`);
    }
  });

  test(`${a}'s ultimate has its own ending when it kills, in any round`, () => {
    for (const wins of [0, 1]) {
      const { s, ev, saw, v } = play(a, 'gozan', { hp: 8, wins, until: (s) => s.phase === 'end' || (s.phase === 'intro' && s.round === 2) });
      const { style } = CHARS[a].ultra.fatal.kill;
      assert.equal(saw('ko'), 0);
      if (style === 'flat') assert.equal(saw('crush'), 1);
      else assert.deepEqual(ev.filter((e) => e.e === 'dice').map((e) => e.e === 'dice' && e.style), [style]);
      assert.deepEqual([s.phase, s.f[0].wins, s.fatal], [wins ? 'end' : 'intro', wins + 1, false]);
      // the winner's trophy stays for the results, and not for another round
      assert.equal(s.spoils, !!wins);
      if (!wins) assert.deepEqual([v.hidden, v.flat, v.hp, v.rot, s.f[0].lift], [false, false, 100, 0, 0]);
    }
  });

  test(`${a}'s ultimate stays inside the arena, whichever wall it starts at`, () => {
    for (const dir of [1, -1]) {
      const s = new Sim(a, 'gozan', 3), { half } = s.arena.def;
      while (s.phase === 'intro') s.step([noInput(), noInput()]);
      const [f, v] = s.f;
      v.x = dir * (half - 60); f.x = v.x - dir * 120; f.meter = 100;
      s.step([{ ...noInput(), press: 'su' }, noInput()]);
      const was = [f.x, v.x];
      for (let i = 0; !freed(s); i++) {
        assert.ok(i < 900, `it missed at ${dir}`);
        const lock = f.lock;
        s.step([noInput(), noInput()]);
        for (const q of s.f) assert.ok(Math.abs(q.x) <= half && q.y <= 0, `${q.ch} at ${q.x}`);
        // nobody jumps across the screen as it begins
        if (lock && lock < 9) s.f.forEach((q, i) => assert.ok(Math.abs(q.x - was[i]) < 110, `${q.ch} moved ${q.x - was[i]}`));
        was.splice(0, 2, f.x, v.x);
      }
    }
  });
}

test('every ultimate comes apart in a different way', () => {
  assert.equal(new Set(ROSTER.map((id) => CHARS[id].ultra.fatal.kill.style)).size, ROSTER.length);
});

test('the clock waits for an ultimate', () => {
  const { s } = play('vesna', 'gozan', { until: (s) => s.f[0].lock > 1 }), { clock } = s;
  wait(s, () => s.f[0].lock > 0);
  assert.ok(clock - s.clock <= 1);
});

test('nothing in the air gets in the way of an ultimate', () => {
  const s = new Sim('vesna', 'gozan', 5);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  const [f, v] = s.f;
  f.x = -300; v.x = 300;
  s.step([noInput(), { ...noInput(), press: 'sp' }]);
  wait(s, () => !s.proj.length);
  const [shot] = s.proj.splice(0);
  f.x = 100; v.x = 230; f.meter = 100;
  s.set(v, 'idle');
  s.step([{ ...noInput(), press: 'su' }, noInput()]);
  wait(s, () => !f.lock);
  s.proj.push({ ...shot, x: f.x + 200, vx: -14, dead: false });
  wait(s, () => f.lock > 0);
  assert.ok(f.landed && f.hp > 90);
});
