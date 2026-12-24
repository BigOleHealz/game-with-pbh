import { expect, test } from '@playwright/test';
import { ANTIC_IDS } from '../src/antics.ts';
import { run, setup } from './drive.ts';

test('every surprise can be drawn, and the results screen hands out prizes', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  const r = await run(page, (w) => {
    const g = w.g;
    w.key('Enter'); w.key('Space');
    g.inputs = () => [w.noInput(), w.noInput()];
    while (g.sim.phase === 'intro') w.step();
    return { phase: g.sim.phase, prizes: g.prizes.length };
  });
  expect(r).toEqual({ phase: 'fight', prizes: 0 });
  for (const id of ANTIC_IDS) {
    const shown = await page.evaluate((id) => {
      const { g } = window as any;
      g.antics.play(id, g.sim, { x: 0, y: -170, dir: 1 });
      let most = 0;
      for (let i = 0; i < 1100 && g.antics.now; i++) {
        g.sim.clock = 3000;
        g.tick();
        most = Math.max(most, g.antics.placed.length);
        if (i % 110 === 50) g.draw();
      }
      return { most, over: !g.antics.now, phase: g.sim.phase };
    }, id);
    expect(shown, id).toMatchObject({ over: true, phase: 'fight' });
    expect(shown.most, id).toBeGreaterThan(0);
  }
  const end = await run(page, (w) => {
    const g = w.g;
    g.sim.f[0].hp = 1; g.sim.f[1].wins = 1; g.sim.clock = 1;
    for (let i = 0; i < 2500 && g.sim.phase !== 'end'; i++) w.step();
    w.step(130);
    g.draw();
    return { phase: g.sim.phase, titles: g.prizes.map((p: any) => p.title) };
  });
  expect(end.phase).toBe('end');
  expect(end.titles[0]).toBe('MOST BLOOD LOST');
  // the last surprise of the match is on show as well
  expect(end.titles).toContain('BEST DUCK');
  expect(errors).toEqual([]);
});
