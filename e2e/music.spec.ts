import { expect, test } from '@playwright/test';
import { run, setup } from './drive.ts';

test('the music follows the game: a track for the menus, one for the arena, harder as it gets bloodier, muffled when paused', async ({ page }) => {
  await setup(page);
  const r = await run(page, (w) => {
    const { g } = w;
    let now: any[] = [];
    g.snd.music = (...a: any[]) => { now = a; };
    const at = (n = 1) => { w.step(n); return now; };
    const title = at(), out: Record<string, any[]> = { title };
    w.key('Enter');
    out.select = at();
    w.key('Space');
    g.inputs = () => [w.noInput(), w.noInput()];
    out.intro = at();
    out.fight = at(200);
    g.sim.f[1].hp = 25;
    out.hurt = at();
    g.sim.f.forEach((f: any) => { f.wins = 1; });
    out.final = at();
    w.key('KeyP');
    out.paused = at();
    w.key('KeyP');
    g.sim.f[1].hp = 0; g.sim.judge();
    out.finish = at();
    return out;
  });
  expect(r.title[0]).toBe('menu');
  expect(r.select[0]).toBe('menu');
  for (const k of ['intro', 'fight', 'hurt', 'final', 'paused', 'finish']) expect(r[k][0], k).toBe('lake');
  const order = ['intro', 'fight', 'hurt', 'final'].map((k) => r[k][1]);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  expect(new Set(order).size).toBe(4);
  expect(r.finish[1]).toBe(1);
  expect([r.final[2], r.paused[2], r.finish[2]]).toEqual([false, true, false]);
});

test('every track plays past its end and into the next without a gap', async ({ page }) => {
  await setup(page);
  await page.keyboard.press('KeyB'); // a real press: made-up ones don't count for the browser
  await page.waitForFunction(() => (window as any).g.snd.band);
  const quietest = await run(page, async (w) => {
    const rate = 22050, each = 29, ids = ['menu', 'lake', 'abattoir', 'carnival'], // the longest loop is 26 seconds
      c = new OfflineAudioContext(1, each * ids.length * rate, rate),
      band = new w.g.snd.band.constructor(c, c.destination);
    // called only now and then, like by a game that stutters
    for (let t = 0; t < each * ids.length; t += 0.4) band.play(ids[Math.floor(t / each)], 0.12, t);
    const d = (await c.startRendering()).getChannelData(0), n = rate / 10;
    let low = 1;
    for (let i = n * 2; i + n < d.length; i += n) {
      let sum = 0;
      for (let k = i; k < i + n; k++) sum += d[k] ** 2;
      low = Math.min(low, Math.sqrt(sum / n));
    }
    return low;
  });
  expect(quietest).toBeGreaterThan(0.01);
});
