import { expect, test } from '@playwright/test';
import { coarse, run, setup } from './drive.ts';

test('controllers shake harder for harder hits, and ones that cannot shake do no harm', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  const got = await run(page, (w) => {
    const felt: { pad: number; force: number; ms: number }[] = [];
    const listen = (i: number) => {
      w.slots[i].vibrationActuator.playEffect = async (_: string, o: any) => { felt.push({ pad: i, force: o.strongMagnitude + o.weakMagnitude, ms: o.duration }); };
    };
    w.plug(0); w.plug(1); listen(0); listen(1);
    w.key('ArrowDown'); w.key('ArrowDown'); w.key('Enter');
    w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.tap(1, 0);
    if (w.g.screen === 'arena') w.tap(0, 0);
    w.skip();
    felt.length = 0;
    const hit = (power: string, counter = false, off = false): any => {
      felt.length = 0;
      w.g.on({ e: 'hit', x: 0, y: -150, dir: 1, gore: 1, kind: 'blunt', vic: 1, dmg: 5, power, counter });
      if (off) return felt.length;
      const [a, b] = [0, 1].map((i) => felt.find((f) => f.pad === i)!);
      return { hurt: b.force * b.ms, gave: a.force * a.ms };
    };
    const all = [hit('light'), hit('heavy'), hit('special'), hit('special', true), hit('kill')];
    // switched off in the settings
    w.key('KeyP'); w.g.page = 'settings'; w.g.menu = 2; w.key('Enter'); w.key('Enter'); // full, reduced, off
    const off = hit('kill', false, true);
    w.key('Enter'); w.key('Escape'); w.key('KeyP');
    // a browser with no actuator, one without playEffect, one that throws and one that refuses
    for (const v of [undefined, null, {}, { playEffect() { throw new Error('no'); } }, { playEffect: () => Promise.reject(new Error('no')) }, { playEffect: () => undefined }]) {
      w.slots[1].vibrationActuator = v;
      w.g.on({ e: 'hit', x: 0, y: -150, dir: 1, gore: 1, kind: 'blunt', vic: 1, dmg: 5, power: 'kill' });
    }
    w.step(2);
    return { all, off, screen: w.g.screen };
  });
  expect(got.screen).toBe('fight');
  expect(got.off).toBe(0);
  for (const [i, h] of got.all.entries()) {
    expect(h.hurt).toBeGreaterThan(h.gave);
    if (i) expect(h.hurt).toBeGreaterThan(got.all[i - 1].hurt);
  }
  expect(errors).toEqual([]);
});

test('during a fight, blood on the camera stays out of the way', async ({ page }) => {
  await setup(page);
  const r = await run(page, (w) => {
    w.key('Enter'); w.key('Space');
    while (w.g.sim.phase === 'intro') w.g.tick();
    for (let n = 0; n < 30; n++) w.g.on({ e: 'hit', x: 0, y: -150, dir: 1, gore: 7, kind: 'blunt', vic: 1, dmg: 5, power: 'special', counter: true });
    w.g.draw();
    const { lens } = w.g.fx;
    return { n: lens.length, inWay: lens.filter((l: any) => l.x > 150 && l.x < 1130).length };
  });
  expect(r).toEqual({ n: 22, inWay: 0 });
});

test('during a fight, the only words are the clock and one short callout at the top', async ({ page }) => {
  await setup(page);
  const r = await run(page, (w) => {
    const g = w.g, ctx = g.hudC, seen: { s: string; y: number }[] = [], fill = ctx.fillText.bind(ctx);
    w.settings.volume.voices = 0; // a call the announcer makes out loud isn't written at all
    w.key('Enter'); w.key('Space');
    ctx.fillText = (s: string, x: number, y: number) => {
      const m = ctx.getTransform();
      seen.push({ s, y: m.f / (ctx.canvas.height / 720) });
      fill(s, x, y);
    };
    const words = (all = true) => { seen.length = 0; if (all) g.draw(); else g.hud.draw(ctx, g.sim, g.t); return seen.splice(0).filter((q) => !/^\d\d$/.test(q.s)); };
    g.inputs = () => [w.noInput(), w.noInput()];
    w.step(200);
    const quiet = words(), out: Record<string, { said: string[]; low: number; ms: number }> = {};
    const [a, b] = g.sim.f;
    // everything that used to put words up: a full meter, a long combo, a boulder in reach, a hazard waking
    a.meter = b.meter = 100; a.combo = 12; a.comboT = 50;
    a.x = g.sim.arena.objects[0].x;
    for (const h of g.sim.arena.hazards) { h.st = 'warn'; h.t = 60; }
    const busy = words();
    const hit = { e: 'hit', x: 0, y: -150, dir: 1, gore: 7, kind: 'blunt', vic: 1, dmg: 5, power: 'special', counter: true };
    for (const e of [hit, { ...hit, e: 'splat' }, { e: 'superStart', who: 0 }, { e: 'finishThem' }, { e: 'crush', vic: 1, x: 0 }, { e: 'dice', vic: 1, style: 'burst' }, { e: 'ko' }] as any[]) {
      g.hud.call = null; g.slow = 0;
      g.on(e);
      const now = words(false); // drawing the whole scene is slow
      let n = 0;
      while (g.hud.call && n < 300) { w.step(); n++; }
      out[e.e] = { said: now.map((q) => q.s), low: Math.max(0, ...now.map((q) => q.y)), ms: (n * 1000) / 60 };
    }
    return { quiet, busy, out };
  });
  expect(r.quiet).toEqual([]);
  expect(r.busy).toEqual([]);
  expect(r.out.hit.said).toEqual([]);
  expect(r.out.splat.said).toEqual([]);
  for (const e of ['superStart', 'finishThem', 'crush', 'dice', 'ko']) {
    expect(r.out[e].said).toHaveLength(1);
    expect(r.out[e].low).toBeLessThan(80);
    expect(r.out[e].ms).toBeLessThan(1100); // slow motion included
  }
});

test('the lake fills as blood is spilled, the eye turns to a big hit, and both start afresh in the next match', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  const r = await run(page, (w) => {
    const g = w.g, hit = (x: number, power: string, dmg: number) => g.on({ e: 'hit', x, y: -150, dir: 1, gore: 1, kind: 'blunt', vic: 1, dmg, power });
    w.key('Enter'); w.key('Space');
    g.inputs = () => [w.noInput(), w.noInput()];
    w.step(200);
    const draw = g.render; g.render = () => {}; // only the frames that matter
    const calm = [g.p.spill, g.p.shock];
    hit(0, 'light', 40);
    const light = g.p.shock;
    hit(900, 'special', 40);
    w.step(20);
    const right = g.p.look[0], shock = g.p.shock;
    hit(-900, 'special', 60);
    w.step(20);
    const left = g.p.look[0];
    w.step(200);
    const spill = g.p.spill;
    g.render = draw;
    // a gate in pieces, and the eye burning the floor
    g.sim.arena.shatter(g.sim.arena.objects[2], g.sim.ev);
    const eye = g.sim.arena.hazards[1];
    eye.st = 'warn'; eye.t = 3;
    w.step(6);
    const glare = g.p.glare;
    g.again();
    return { calm, light, right, left, shock, spill, glare, fresh: [g.p.spill, g.p.shock] };
  });
  expect(r.calm).toEqual([0, 0]);
  expect(r.light).toBe(0);
  expect(r.shock).toBeGreaterThan(0.3);
  expect(r.right).toBeGreaterThan(r.left + 0.5);
  expect(r.spill).toBeGreaterThan(0.4);
  expect(r.glare).toBeGreaterThan(0.5);
  expect(r.fresh).toEqual([0, 0]);
  expect(errors).toEqual([]);
});

test('the slaughterhouse draws its saws, cleaver, carcasses and finisher without a hitch', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  const r = await run(page, (w) => {
    const g = w.g;
    g.begin('vesna', 'gozan', '2p', 'abattoir');
    let press: string | null = null;
    g.inputs = () => { const i = { ...w.noInput(), press }; press = null; return [i, w.noInput()]; };
    w.step(200);
    g.draw();
    const { arena } = g.sim, [a, b] = g.sim.f, seen: string[] = [];
    // each hazard as it warns, strikes and rests
    for (const h of [arena.hazards[0], arena.hazards[2]]) {
      a.x = -840; b.x = 840;
      h.st = 'warn'; h.t = 12;
      w.step(8);
      w.step(10); g.draw();
      seen.push(`${h.spec.kind} ${h.st}`);
      h.st = 'rest'; h.t = 9000;
      w.step(4);
    }
    // a carcass and a drum burst into gore, and a wall smash throws sparks
    const before = g.fx.gore.pieces.length;
    arena.shatter(arena.objects[0], g.sim.ev);
    arena.shatter(arena.objects[2], g.sim.ev);
    g.on({ e: 'splat', x: 800, y: -150, dir: 1, vic: 1 });
    w.step(3); g.draw();
    const gore = g.fx.gore.pieces.length - before;
    a.wins = 1;
    for (let i = 0; i < 900 && g.sim.phase !== 'dizzy'; i++) {
      if (g.sim.phase === 'fight') { b.hp = 1; a.x = b.x - 100; if (i % 30 === 0) press = 'lp'; }
      w.step();
    }
    // slow motion skips frames, so one press may fall on a frame that doesn't count
    for (let i = 0; i < 300 && g.sim.phase === 'dizzy'; i++) { a.x = b.x - 120; if (i % 20 === 0) press = 'th'; w.step(); }
    const fed = g.sim.fed && g.sim.phase;
    for (let i = 0; i < 1500 && g.sim.phase !== 'end'; i++) { w.step(); if (i % 90 === 0) g.draw(); }
    return { seen, gore, fed, end: g.sim.phase };
  });
  expect(r.seen).toEqual(['saw on', 'cleaver on']);
  expect(r.gore).toBeGreaterThan(10);
  expect([r.fed, r.end]).toEqual(['finisher', 'end']);
  expect(errors).toEqual([]);
});

test('everything that can be thrown draws in the hands, in the air, stuck to someone and broken, with no words', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  await coarse(page);
  const r = await run(page, (w) => {
    const g = w.g, out: Record<string, { hurt: boolean; stuck: boolean; said: boolean }> = {};
    let press: string | null = null;
    g.inputs = () => { const i = { ...w.noInput(), press }; press = null; return [i, w.noInput()]; };
    for (const [stage, kinds] of [['lake', ['bell', 'pole', 'lantern']], ['abattoir', ['head', 'fish']]] as const)
      for (const kind of kinds) {
        g.hazards = false;
        g.begin('vesna', 'gozan', '2p', stage);
        w.step(200);
        const { arena, f: [a, b] } = g.sim, o = arena.objects.find((q: any) => q.spec.kind === kind && q.x < 0);
        a.x = o.x; b.x = o.x + 400;
        w.step(30); press = 'gr'; w.step(40); g.draw();
        press = 'hp'; w.step(18); g.draw();
        let stuck = false;
        for (let i = 0; i < 90; i++) { w.step(); stuck ||= o.on === 1; if (i % 30 === 0) g.draw(); }
        out[kind] = { hurt: b.hp < 100, stuck, said: !!g.hud.call };
        if (!o.gone) arena.shatter(o, g.sim.ev);
        w.step(3); g.draw();
      }
    return out;
  });
  const stuck = { bell: true, pole: true, lantern: false, head: false, fish: true };
  for (const [k, v] of Object.entries(stuck)) expect(r[k], k).toEqual({ hurt: true, stuck: v, said: false });
  expect(errors).toEqual([]);
});

test('the carnival springs its clowns, swings its mallet, and gives out a grand prize without a hitch', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  const r = await run(page, (w) => {
    const g = w.g;
    g.begin('vesna', 'gozan', '2p', 'carnival');
    let press: string | null = null;
    g.inputs = () => { const i = { ...w.noInput(), press }; press = null; return [i, w.noInput()]; };
    w.step(200);
    g.draw();
    const { arena } = g.sim, [a, b] = g.sim.f, seen: string[] = [];
    for (const h of [arena.hazards[0], arena.hazards[2]]) {
      a.x = -640; b.x = 640;
      h.st = 'warn'; h.t = 12;
      w.step(18); g.draw();
      seen.push(`${h.spec.kind} ${h.st}`);
      h.st = 'rest'; h.t = 9000;
      w.step(4);
    }
    // a horse and the popcorn burst into gore, and so does the crowd
    const before = g.fx.gore.pieces.length;
    arena.shatter(arena.objects[0], g.sim.ev);
    arena.shatter(arena.objects[2], g.sim.ev);
    g.on({ e: 'splat', x: 800, y: -150, dir: 1, vic: 1 });
    g.shock(0, 1);
    w.step(3); g.draw();
    const gore = g.fx.gore.pieces.length - before;
    a.wins = 1;
    for (let i = 0; i < 900 && g.sim.phase !== 'dizzy'; i++) {
      if (g.sim.phase === 'fight') { b.hp = 1; a.x = b.x - 100; if (i % 30 === 0) press = 'lp'; }
      w.step();
    }
    for (let i = 0; i < 300 && g.sim.phase === 'dizzy'; i++) { a.x = b.x - 120; if (i % 20 === 0) press = 'th'; w.step(); }
    const fed = g.sim.fed && g.sim.phase;
    for (let i = 0; i < 1500 && g.sim.phase !== 'end'; i++) { w.step(); if (i % 90 === 0) g.draw(); }
    return { seen, gore, fed, end: g.sim.phase };
  });
  expect(r.seen).toEqual(['jack on', 'mallet on']);
  expect(r.gore).toBeGreaterThan(10);
  expect([r.fed, r.end]).toEqual(['finisher', 'end']);
  expect(errors).toEqual([]);
});

test('nobody pops into the air while they get up off the floor', async ({ page }) => {
  await setup(page);
  const r = await run(page, (w) => {
    const g = w.g, out: Record<string, { most: number; up: number }> = {};
    g.inputs = () => [w.noInput(), w.noInput()];
    for (const id of ['folly', 'vesna']) {
      g.begin(id, 'gozan', '2p', 'lake');
      w.step(200);
      const [f] = g.sim.f, height = () => -g.views[0].j.hip.y;
      Object.assign(f, { st: 'down', t: 0 });
      let most = 0, was = 0, up = 0;
      for (let i = 0; i < 160 && f.st !== 'idle'; i++) {
        w.step(1);
        if (f.st === 'getup') { up++; if (was) most = Math.max(most, height() - was); }
        was = height();
      }
      out[id] = { most, up };
    }
    return out;
  });
  for (const [id, { most, up }] of Object.entries(r as Record<string, { most: number; up: number }>)) {
    expect(up, id).toBeGreaterThan(10);
    expect(most, id).toBeLessThan(14);
  }
});
