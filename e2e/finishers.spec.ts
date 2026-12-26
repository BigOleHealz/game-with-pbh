import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { coarse, run, setup as start } from './drive.ts';

const setup = async (page: Page) => { await start(page); await coarse(page); };

for (const [who, foe] of [['vesna', 'gozan'], ['gozan', 'vesna']])
  test(`${who}'s new finishers play as cutscenes, and the secret is remembered`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await setup(page);
    await page.evaluate((names) => { (window as any).names = names; }, [who, foe]);
    const r = await run(page, (w) => {
      const g = w.g, seen: unknown[] = [];
      for (const down of [false, true]) {
        g.begin(...w.names, '2p', 'lake');
        let press: string | null = null;
        g.inputs = () => { const i = { ...w.noInput(), press, d: down && !!press }; press = null; return [i, w.noInput()]; };
        const [a, b] = g.sim.f;
        for (let i = 0; i < 1200 && g.sim.phase !== 'dizzy'; i++) {
          if (g.sim.phase === 'fight') { a.wins = 1; b.hp = 1; a.x = b.x - 100; if (i % 30 === 0) { press = 'lp'; } }
          w.step();
        }
        for (let i = 0; i < 300 && g.sim.phase === 'dizzy'; i++) { a.x = b.x - 120; if (i % 20 === 0) press = 'lk'; w.step(); }
        const { ending } = g.sim;
        for (let i = 0; i < 1500 && g.sim.phase !== 'end'; i++) { w.step(); if (i % 45 === 0) g.draw(); }
        w.step(30);
        g.draw();
        seen.push([ending, g.sim.phase]);
      }
      return { seen, found: Object.values({ ...localStorage }).join().includes(`"found":["${w.names[0]}"]`) };
    });
    expect(r.seen).toEqual([['second', 'end'], ['secret', 'end']]);
    expect(r.found).toBe(true);
    expect(errors).toEqual([]);
  });

for (const arena of ['lake', 'abattoir', 'carnival'])
  test(`${arena} plays its own finisher, with its machinery on show from END THEM on`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await setup(page);
    await page.evaluate((id) => { (window as any).arena = id; }, arena);
    const r = await run(page, (w) => {
      const g = w.g;
      g.begin('vesna', 'gozan', '2p', w.arena);
      let press: string | null = null;
      g.inputs = () => { const i = { ...w.noInput(), press }; press = null; return [i, w.noInput()]; };
      const [a, b] = g.sim.f, machine = () => g.stage.finisher.object.visible;
      g.draw();
      const before = machine();
      for (let i = 0; i < 1200 && g.sim.phase !== 'dizzy'; i++) {
        if (g.sim.phase === 'fight') { a.wins = 1; b.hp = 1; a.x = b.x - 100; if (i % 30 === 0) press = 'lp'; }
        w.step();
      }
      for (let i = 0; i < 6; i++) g.draw();
      const offered = machine();
      for (let i = 0; i < 300 && g.sim.phase === 'dizzy'; i++) { a.x = b.x - 120; if (i % 20 === 0) press = 'th'; w.step(); }
      const { fed } = g.sim;
      for (let i = 0; i < 1500 && g.sim.phase !== 'end'; i++) { w.step(); if (i % 45 === 0) g.draw(); }
      w.step(30);
      g.draw();
      return [before, offered, fed, g.sim.phase];
    });
    expect(r).toEqual([false, true, true, 'end']);
    expect(errors).toEqual([]);
  });

test('a finisher can be skipped, with the ultra button or from the pause menu, and ends the same way', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  const r = await run(page, (w) => {
    const g = w.g, seen: unknown[] = [];
    for (const how of ['watch', 'button', 'menu']) {
      g.begin('vesna', 'gozan', '2p', 'lake');
      let press: string | null = null;
      g.inputs = () => { const i = { ...w.noInput(), press }; press = null; return [i, w.noInput()]; };
      const [a, b] = g.sim.f;
      for (let i = 0; i < 1200 && g.sim.phase !== 'dizzy'; i++) {
        if (g.sim.phase === 'fight') { a.wins = 1; b.hp = 1; a.x = b.x - 100; if (i % 30 === 0) press = 'lp'; }
        w.step();
      }
      for (let i = 0; i < 300 && g.sim.phase === 'dizzy'; i++) { a.x = b.x - 120; if (i % 20 === 0) press = 'lk'; w.step(); }
      press = 'su';
      w.step(5);
      // too early: whoever is still mashing shouldn't miss it
      const early = g.sim.phase;
      w.step(60);
      if (how === 'button') { press = 'su'; w.step(3); }
      else if (how === 'watch') { for (let i = 0; i < 1500 && g.sim.phase === 'finisher'; i++) w.step(); }
      else { w.key('KeyP'); w.key('ArrowDown'); w.key('Enter'); w.step(3); }
      g.draw();
      seen.push({ early, phase: g.sim.phase, winner: g.sim.winner, paused: g.paused, left: g.sim.f.map((f: any) => [f.x, f.y, f.hp, f.hidden, f.st]) });
    }
    return seen;
  });
  const [watched, button, menu] = r;
  expect(watched).toMatchObject({ early: 'finisher', phase: 'end', winner: 0, paused: false });
  expect(button).toEqual(watched);
  expect(menu).toEqual(watched);
  expect(errors).toEqual([]);
});

test('a finisher skipped before the head comes off leaves nobody with their head back on', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  const seen = await run(page, (w) => {
    const g = w.g, left: unknown[] = [];
    // both scenes take the head off without cutting the body to pieces
    for (const [who, ending] of [['gozan', 'second'], ['nibbles', 'secret']])
      for (const skip of [false, true]) {
        g.begin(who, 'vesna', '2p', 'lake');
        let press: string | null = null;
        g.inputs = () => { const i = { ...w.noInput(), press }; press = null; return [w.noInput(), i]; };
        const [a, b] = g.sim.f;
        while (g.sim.phase !== 'fight') w.step();
        a.wins = 1;
        b.hp = 0;
        g.sim.kill(b, false);
        w.step(30);
        a.x = b.x - 120;
        g.sim.execute(a, ending);
        w.step(45);
        const { head } = g.views[1].warp;
        // either player may have had enough
        if (skip) press = 'su';
        for (let i = 0; i < 1500 && g.sim.phase === 'finisher'; i++) w.step();
        w.step(5);
        g.draw();
        left.push([who, head, g.views[1].warp.head, g.views[1].spent]);
      }
    return left;
  });
  expect(seen).toEqual([
    ['gozan', 1, 0, true], ['gozan', 1, 0, true],
    ['nibbles', 1, 0, true], ['nibbles', 1, 0, true],
  ]);
  expect(errors).toEqual([]);
});

test('a victory scene keeps clear of the dead boss and of the walls', async ({ page }) => {
  // these two have scenes that need the space, and their models are not in the repository
  test.skip(!['snooze', 'dusty'].every((c) => existsSync(`models/${c}.glb`)), 'no models of them here');
  await setup(page);
  const r = await run(page, (w) => {
    const g = w.g,
      out: Record<string, number> = {};
    for (const [who, foe, x] of [['snooze', 'swine', 0], ['snooze', 'vesna', 1], ['dusty', 'vesna', 1], ['dusty', 'vesna', -1]] as const) {
      g.begin(who, foe, '2p', 'carnival');
      g.inputs = () => [w.noInput(), w.noInput()];
      const [a, b] = g.sim.f,
        { half } = g.stage.def;
      while (g.sim.phase !== 'fight') w.step();
      a.wins = 1;
      a.x = x * (half - 200) - 60;
      b.x = a.x + 120;
      b.hp = 0;
      g.sim.kill(b, false);
      w.step(30);
      g.sim.collapse(b);
      for (let i = 0; i < 600 && !g.encore; i++) w.step();
      const { home } = g.encore, { hip, head } = g.views[1].j;
      out[`${who} ${foe} ${x}`] = x ? half - Math.abs(home) : Math.min(Math.abs(home - hip.x), Math.abs(home - head.x));
    }
    return out;
  });
  expect(r['snooze swine 0']).toBeGreaterThan(300);
  expect(r['snooze vesna 1']).toBeGreaterThanOrEqual(300);
  expect(r['dusty vesna 1']).toBeGreaterThanOrEqual(420);
  expect(r['dusty vesna -1']).toBeGreaterThanOrEqual(420);
});
