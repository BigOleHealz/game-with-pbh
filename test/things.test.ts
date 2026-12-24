import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import { HURL, LIFT, noInput, Sim, type Ev, type Input } from '../src/sim.ts';
import { STAGES, type StageDef } from '../src/stages.ts';
import { FIRE, pair, THINGS, type ThingId } from '../src/things.ts';

const BOTH = [0, 1] as const;
/** A round under way with one pair of things, fighter `me` at theirs and the other `gap` in front of them. */
function setup(kind: ThingId, me: 0 | 1 = 0, gap = 400) {
  const stage: StageDef = { ...STAGES.lake, objects: pair(kind, 500), hazards: [], finisher: undefined };
  const s = new Sim('vesna', 'vesna', 1, stage);
  while (s.phase === 'intro') s.step([noInput(), noInput()]);
  const o = s.arena.objects[me], f = s.f[me], v = s.f[me ? 0 : 1], dir = me ? -1 : 1;
  f.x = o.x;
  v.x = o.x + dir * gap;
  const seen: Ev[] = [];
  const run = (n: number, mine: Partial<Input> = {}, theirs: Partial<Input> = {}) => {
    for (let i = 0; i < n; i++) {
      const a = { ...noInput(), ...mine, press: i ? null : (mine.press ?? null) }, b = { ...noInput(), ...theirs, press: i ? null : (theirs.press ?? null) };
      s.step(me ? [b, a] : [a, b]);
      seen.push(...s.ev.splice(0));
    }
  };
  const until = (ok: () => boolean, max = 400) => { for (let i = 0; !ok(); i++) { assert.ok(i < max, 'never happened'); run(1); } };
  const lift = () => { run(LIFT + 2, { press: 'gr' }); assert.equal(f.st, 'carry'); };
  /** Lift it and hit them with it: thrown, or slammed if they are close. */
  const hit = () => { lift(); run(1, { press: 'hp' }); until(() => v.hp < 100, 80); };
  const count = (e: Ev['e'], st?: string) => seen.filter((q) => q.e === e && (!st || ('st' in q && q.st === st))).length;
  return { s, o, f, v, dir, seen, run, until, lift, hit, count, back: { [me ? 'l' : 'r']: true } as Partial<Input> };
}

test('there are at least five, every arena has two or three kinds to lift, and each is as far from both players', () => {
  assert.ok(Object.keys(THINGS).length >= 5);
  for (const { objects } of Object.values(STAGES) as StageDef[]) {
    const lifts = new Set(objects.filter((o) => o.lift).map((o) => o.kind));
    assert.ok(lifts.size >= 2, [...lifts].join());
    for (const k of new Set(objects.map((o) => o.kind))) {
      const [a, b, ...more] = objects.filter((o) => o.kind === k);
      assert.ok(a.x === -b.x && !more.length, k);
    }
  }
});

test('all of them hurt whoever they hit, from range and up close, for either player', () => {
  for (const kind of Object.keys(THINGS) as ThingId[]) for (const me of BOTH) for (const gap of [400, 150]) {
    const g = setup(kind, me, gap);
    g.hit();
    assert.ok(g.v.hp < 98 && g.v.hp > 75, `${kind} ${gap} ${g.v.hp}`);
    assert.equal(g.f.hp, 100);
    g.run(1200);
    assert.ok(g.s.arena.objects.every((o) => o.on === null && o.hot === null && o.by === null && o.y === 0), kind);
  }
});

test('all of them can be blocked, and then nothing sticks, stuns or keeps bouncing', () => {
  for (const kind of Object.keys(THINGS) as ThingId[]) {
    const g = setup(kind, 0, 400);
    g.lift();
    g.run(8, { press: 'hp' });
    g.run(44, {}, g.back);
    assert.equal(g.count('block'), 1, kind);
    assert.ok(g.v.hp > 94 && !g.v.rung, kind);
    assert.deepEqual([g.o.on, g.o.hot], [null, null], kind);
  }
});

test('a bell goes over the head and leaves them helpless on their feet, until it falls off or is struck', () => {
  const g = setup('bell');
  g.hit();
  g.run(12);
  assert.deepEqual([g.v.st, g.v.rung, g.o.on, g.v.y], ['hurt', true, 1, 0]);
  const at = g.v.x;
  g.run(20, {}, { l: true, press: 'hp' });
  assert.ok(g.v.rung && Math.abs(g.v.x - at) < 25, 'no way out of it');
  g.until(() => !g.v.rung, 80);
  assert.deepEqual([g.v.st, g.o.on, g.count('object', 'crack')], ['idle', null, 1]);

  const q = setup('bell');
  q.hit();
  q.run(12);
  q.f.x = q.v.x - 100;
  q.until(() => q.f.st === 'idle');
  q.run(30, { press: 'lp' });
  assert.ok(!q.v.rung);
  assert.equal(q.count('object', 'break'), 1);
});

test('a pole sticks in them, bleeds and slows them, but never kills by itself', () => {
  const g = setup('pole');
  g.hit();
  assert.equal(g.o.on, 1);
  g.until(() => g.v.st === 'idle');
  assert.equal(g.o.on, 1, 'still there when they get up');
  const from = g.v.x, hp = g.v.hp;
  g.run(20, {}, { r: true });
  const slow = Math.abs(g.v.x - from);
  g.v.hp = 1.5;
  g.until(() => g.o.on === null);
  assert.ok(g.count('gnaw') >= 5 && hp < 92);
  assert.equal(g.v.hp, 1);
  const free = g.v.x;
  g.run(20, {}, { l: true });
  assert.ok(slow < Math.abs(g.v.x - free) * 1.1, 'slower with it, even going forwards');
});

test('whoever has something stuck to them can pull it off and throw it back', () => {
  for (const kind of ['pole', 'fish'] as const) {
    const g = setup(kind);
    g.hit();
    g.until(() => g.v.st === 'idle');
    assert.equal(g.o.on, 1, kind);
    g.run(LIFT + 2, {}, { press: 'gr' });
    assert.deepEqual([g.v.st, g.o.by, g.o.on, g.count('pull')], ['carry', 1, null, 1], kind);
    g.f.x = g.v.x - 400;
    g.run(60, {}, { press: 'hp' });
    assert.ok(g.f.hp < 100, kind);
  }
});

test('a head bounces off them and can come down on them again', () => {
  const g = setup('head');
  g.hit();
  assert.ok(g.count('object', 'bounce') >= 1);
  assert.deepEqual([g.o.gone, g.o.hot], [0, 0]);
  const hp = g.v.hp;
  g.run(80);
  assert.ok(g.v.hp < hp, 'twice');
  const wall = setup('head', 0, 500);
  wall.lift();
  wall.v.x = 900;
  wall.v.y = -600;
  wall.run(1, { press: 'hp' });
  let back = false;
  for (let i = 0; i < 160; i++) { wall.v.y = -600; wall.v.vy = 0; wall.run(1); back ||= wall.o.vx < 0; }
  assert.ok(back, 'off the wall');
});

test('a fish that misses goes after them, bites, and hangs on', () => {
  const g = setup('fish', 0, 380);
  g.lift();
  g.run(HURL.at + 24, { press: 'hp' }, { d: true });
  g.v.x = g.o.x - 260; // they have gone the other way
  g.until(() => g.o.on === 1, 160);
  const hp = g.v.hp;
  g.until(() => g.o.on === null);
  assert.ok(g.count('gnaw') >= 4);
  assert.ok(g.v.hp < hp - 5);
});

test('a lantern sets the floor on fire, which burns both of them until it goes out', () => {
  const g = setup('lantern');
  g.hit();
  assert.equal(g.s.arena.fires.length, 1);
  const { x } = g.s.arena.fires[0];
  g.until(() => g.v.st === 'idle');
  const hp = [g.f.hp, g.v.hp];
  g.f.x = x - 50; g.v.x = x + 50;
  g.run(FIRE.every * 2);
  assert.ok(g.f.hp < hp[0] && g.v.hp < hp[1]);
  g.until(() => !g.s.arena.fires.length);
  const now = g.f.hp;
  g.run(60);
  assert.equal(g.f.hp, now);
});

test('light things kill without flattening, heavy ones flatten', () => {
  for (const kind of Object.keys(THINGS) as ThingId[]) {
    const g = setup(kind), light = 'light' in THINGS[kind].lift;
    g.v.hp = 2;
    g.lift();
    g.run(60, { press: 'hp' });
    assert.deepEqual([g.s.phase, g.v.flat], ['ko', !light], kind);
    g.run(200);
    assert.ok(g.s.round === 2 && g.s.arena.objects.every((o) => o.on === null), kind);
  }
});

test('nothing is left sticking out of anyone when a throw, an ultimate or a finisher begins', () => {
  const g = setup('pole');
  g.f.wins = 1;
  g.v.hp = 2;
  g.lift();
  g.run(80, { press: 'hp' });
  assert.equal(g.s.phase, 'dizzy');
  g.f.x = g.v.x - 120;
  g.run(60);
  g.run(1, { press: 'hp' });
  assert.equal(g.s.phase, 'finisher');
  assert.equal(g.o.on, null);
});

test('a body that is thrown through things breaks them, even by the blow that ends the round', () => {
  const g = setup('lantern');
  g.f.x = 440 - 60; g.v.x = 440;
  g.v.hp = 1;
  g.s.arena.objects[1].x = 520;
  g.run(60, { press: 'hp' });
  assert.equal(g.s.phase, 'ko');
  assert.equal(g.count('object', 'break'), 1);
  assert.equal(g.s.arena.fires.length, 1);
});

/** Does nothing but fetch things and throw them. */
class Hoarder extends AI {
  override think(s: Sim): Input {
    const i = noInput(), f = s.f[this.id], o = s.f[this.id ? 0 : 1];
    if (s.phase !== 'fight') return super.think(s);
    if (f.st === 'carry') return { ...i, press: s.pt % 12 ? null : 'hp' };
    if (s.reachable(f)) return { ...i, press: s.pt % 6 ? null : 'gr' };
    const [q] = s.arena.objects.filter((x) => x.spec.lift && !x.gone && x.y === 0 && x.by === null).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x));
    if (q) i[q.x > f.x ? 'r' : 'l'] = true;
    else i[o.x > f.x ? 'l' : 'r'] = true;
    return i;
  }
}
test('throwing things is not a plan by itself: whoever does nothing else mostly loses', () => {
  const report: string[] = [];
  for (const [id, stage] of Object.entries(STAGES) as [string, StageDef][])
    for (const kind of ['all', ...new Set(stage.objects.filter((o) => o.lift).map((o) => o.kind))]) {
      const only = kind === 'all' ? stage : { ...stage, objects: stage.objects.filter((o) => o.kind === kind) };
      let won = 0;
      const N = 40;
      for (let seed = 1; seed <= N; seed++) {
        const me = (seed % 2) as 0 | 1, s = new Sim('ace', 'ace', seed, only), ais = [new AI(0), new AI(1)];
        ais[me] = new Hoarder(me);
        for (let n = 0; n < 90000 && s.f.every((f) => f.wins < 2); n++) { s.step([ais[0].think(s), ais[1].think(s)]); s.ev.length = 0; }
        won += +(s.f[me].wins >= 2);
      }
      report.push(`${id} ${kind} ${won}/${N}`);
      assert.ok(won < N * 0.4, report.join(', '));
    }
  if (process.env.SHOW) console.log(report.join('\n'));
});

test('the CPU uses all of them, and pulls out what sticks in it', () => {
  const used = new Set<string>();
  let pulled = 0;
  for (const stage of Object.values(STAGES) as StageDef[])
    for (let seed = 1; seed <= 24; seed++) {
      const s = new Sim('dusty', 'snooze', seed, stage), ais = [new AI(0), new AI(1)];
      for (let i = 0; i < 60000 && s.phase !== 'end'; i++) {
        s.step([ais[0].think(s), ais[1].think(s)]);
        for (const o of s.arena.objects) if (o.hot !== null) used.add(o.spec.kind);
        for (const e of s.ev.splice(0)) if (e.e === 'pull') pulled++;
      }
      assert.equal(s.phase, 'end');
    }
  for (const k of Object.keys(THINGS)) assert.ok(used.has(k), `${k} of ${[...used]}`);
  assert.ok(pulled > 0);
});
