import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { run, setup as start } from './drive.ts';

/** These tests draw whole scenes without a graphics card, so they draw them at a quarter of the usual pixels. */
const setup = async (page: Page) => {
  await start(page);
  await run(page, (w) => { w.settings.quality = 'low'; w.g.setQuality(); });
};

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
