import { expect, test, type Page } from '@playwright/test';
import { run, setup } from './drive.ts';

const heard = (page: Page) => page.waitForFunction(() => (window as any).g.snd.on, null, { polling: 100 });

test('the first key press turns sound on, and every sound plays without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  await page.keyboard.press('KeyB'); // a real press: made-up ones don't count for the browser
  await heard(page);
  const repeats = await run(page, (w) => {
    const { snd } = w.g;
    for (const f of ['whoosh', 'squelch', 'knock', 'crash', 'scrape', 'hurl', 'fall', 'splat', 'bite', 'strain', 'cut', 'boom', 'gore', 'dismember', 'crush'])
      snd[f]();
    const takes = [...Array(12)].map(() => { snd.last.forEach((l: any) => { l.at = -1; }); snd.hit(false, 'light'); return snd.last.get('smack').take; });
    return takes.filter((t, i) => i && t === takes[i - 1]).length;
  });
  expect(repeats).toBe(0);
  expect(errors).toEqual([]);
});

test('a big hit pushes the music down, a smaller one does not bring it back early, and it recovers', async ({ page }) => {
  await setup(page);
  await page.keyboard.press('KeyB');
  await heard(page);
  const level = () => run(page, (w) => w.g.snd.duck.gain.value);
  expect(await level()).toBe(1);
  await run(page, (w) => { w.g.snd.hit(false, 'kill'); w.g.snd.hit(false, 'special'); });
  await page.waitForFunction(() => (window as any).g.snd.duck.gain.value < 0.3, null, { polling: 10 });
  await page.waitForFunction(() => (window as any).g.snd.duck.gain.value === 1, null, { polling: 50 });
});

test('holding a controller button keeps asking for sound until the browser allows it', async ({ page }) => {
  await setup(page);
  const asked = await run(page, (w) => {
    let n = 0;
    w.g.snd.start = () => n++;
    w.plug(0); w.step(3);
    const idle = n;
    w.hold(0, 7, true); w.step(5); w.hold(0, 7, false); w.step(3);
    return [idle, n];
  });
  expect(asked).toEqual([0, 5]);
});
