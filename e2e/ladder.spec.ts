import { expect, test } from '@playwright/test';
import { run, setup } from './drive.ts';

/** Decide the fight under way, and wait until the choices work. */
const over = (winner: 0 | 1) => `
  { const { sim } = w.g, [a, b] = sim.f;
    sim.phase = 'end'; sim.pt = 0; sim.winner = ${winner};
    (${winner} ? b : a).st = 'win'; (${winner} ? a : b).st = 'dead';
    w.step(70); w.g.draw(); }`;
const see = (w: any) => [w.g.screen, w.g.run?.at ?? null, w.g.run?.deaths ?? null];

test('climb the ladder with a loss on the way, beat the boss, and see the ending', async ({ page }) => {
  const wrong: string[] = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  await setup(page);
  const end = (winner: 0 | 1) => page.evaluate(`{ const w = window; ${over(winner)} }`);
  await run(page, (w) => { w.key('ArrowDown'); w.g.draw(); w.key('Enter'); w.g.draw(); w.key('Enter'); w.step(200); w.g.draw(); });
  expect(await run(page, see)).toEqual(['ladder', 0, 0]);
  // nobody has been hurt behind the screen between fights
  expect(await run(page, (w) => w.g.sim.f.map((f: any) => f.hp))).toEqual([100, 100]);

  const foes = await run(page, (w) => w.g.run.foes), skills: number[] = [];
  for (let at = 0; at < foes.length; at++) {
    await run(page, (w) => { w.key('Enter'); w.step(5); });
    // only the boss makes an entrance, and that can be skipped like any other
    expect(await run(page, (w) => w.g.screen === 'versus' && [w.g.bill.late, ...w.g.sim.f.map((f: any) => !f.hidden)])).toEqual(at === foes.length - 1 && [true, false, true]);
    if (at === foes.length - 1) await run(page, (w) => { w.step(20); w.key('Enter'); w.step(5); });
    expect(await run(page, (w) => [w.g.screen, w.g.mode, ...w.g.sim.f.map((f: any) => f.ch)])).toEqual(['fight', '1p', 'vesna', foes[at]]);
    skills.push(await run(page, (w) => w.g.ais[1].skill));
    if (at === 1) {
      await end(1);
      // there is no way out of a run by accident
      await run(page, (w) => { w.key('Escape'); w.key('Enter'); });
      expect(await run(page, see)).toEqual(['fight', 1, 1]);
      expect(await run(page, (w) => w.g.ais[1].skill)).toBeLessThan(skills[1]);
    }
    await end(0);
    await run(page, (w) => { w.key('Enter'); w.step(30); w.g.draw(); });
  }
  expect(skills).toEqual([...skills].sort((a, b) => a - b));
  expect(await run(page, (w) => [w.g.screen, w.g.sim.f[0].ch, w.g.tale.lines])).toEqual(['ending', 'vesna', 1]);
  // it can be read at any speed
  await run(page, (w) => { w.key('Enter'); w.key('Enter'); w.g.draw(); });
  expect(await run(page, (w) => [w.g.screen, w.g.tale.lines])).toEqual(['ending', 3]);
  await run(page, (w) => w.key('Enter'));
  expect(await run(page, (w) => [w.g.screen, w.g.run, w.g.climbing])).toEqual(['title', null, false]);
  expect(wrong).toEqual([]);
});

test('giving up takes asking twice, and an ordinary fight afterwards is an ordinary fight, by controller', async ({ page }) => {
  await setup(page);
  await run(page, (w) => { w.plug(0); w.step(); w.tap(0, 13); w.tap(0, 0); w.tap(0, 0); w.step(5); w.g.draw(); });
  expect(await run(page, see)).toEqual(['ladder', 0, 0]);
  await run(page, (w) => { w.tap(0, 1); w.g.draw(); });
  expect(await run(page, see)).toEqual(['ladder', 0, 0]);
  await run(page, (w) => w.tap(0, 1));
  expect(await run(page, see)).toEqual(['title', null, null]);
  await run(page, (w) => { w.tap(0, 0); w.tap(0, 9); });
  expect(await run(page, (w) => [w.g.screen, w.g.run, w.g.ais[1].skill])).toEqual(['fight', null, 0.42]);
});
