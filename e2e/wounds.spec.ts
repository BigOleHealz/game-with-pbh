import { expect, test } from '@playwright/test';
import { run, setup } from './drive.ts';

test('wounds stay for the whole match and heal for the next one', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  const r = await run(page, (w) => {
    const g = w.g;
    w.key('Enter'); w.key('Space');
    g.inputs = () => [w.noInput(), w.noInput()];
    while (g.sim.phase === 'intro') w.step();
    const look = () => { const v = g.views[1]; return { lost: v.wounds.lost, dmg: v.dmg, scars: v.wounds.fresh.length + v.wounds.marks.length, guts: g.fx.gore.ropes.filter((q: any) => q.who === 1).length }; };
    const clean = look();
    g.sim.f[1].hp = 40;
    g.on({ e: 'hit', x: g.sim.f[1].x, y: -190, dir: 1, gore: 5, kind: 'slash', vic: 1, dmg: 60, power: 'heavy' });
    for (let i = 0; i < 40; i++) w.step();
    const hurt = look();
    g.draw();
    g.sim.round++; g.sim.startRound();
    w.step(5);
    const next = { ...look(), hp: g.sim.f[1].hp };
    g.sim.sudden = true; g.sim.startRound();
    w.step(5);
    const sudden = look();
    g.draw();
    g.again();
    return { clean, hurt, next, sudden, fresh: look() };
  });
  const none = { lost: 0, dmg: 0, scars: 0, guts: 0 };
  expect(r.clean).toEqual(none);
  expect(r.hurt.lost).toBeCloseTo(60, 3);
  expect(r.hurt.scars).toBe(1);
  expect(r.hurt.guts).toBeGreaterThan(0);
  expect(r.next.hp).toBe(100);
  expect(r.next).toMatchObject({ lost: r.hurt.lost, scars: 1 });
  expect(r.next.guts).toBeGreaterThan(0);
  // sudden death takes health without a blow
  expect(r.sudden.lost).toBe(r.hurt.lost);
  expect(r.fresh).toEqual(none);
  expect(errors).toEqual([]);
});
