import { expect, test, type Page } from '@playwright/test';

/** The part of the game object that `?debug` puts on `window.g`. */
interface Game { tick(): void; screen: string; mode: string; sim: { phase: string; f: { hp: number }[] } }

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()} ${m.location().url}`); });
  page.on('pageerror', (e) => errors.push(`uncaught: ${e.stack ?? e.message}`));
  return errors;
}

const state = (page: Page) => page.evaluate(() => {
  const g = (window as unknown as { g: Game }).g;
  return { screen: g.screen, mode: g.mode, phase: g.sim.phase, hurt: g.sim.f.some((f) => f.hp < 100) };
});

test('a fight against the CPU starts from the title screen and runs with no console errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?debug&seed=1');
  await page.waitForFunction(() => 'g' in window);
  expect(await state(page)).toMatchObject({ screen: 'title' });

  await page.keyboard.press('Enter'); // FIGHT THE CPU
  await expect.poll(async () => (await state(page)).screen).toBe('select');
  await page.keyboard.press('Enter'); // FIGHT
  await expect.poll(async () => await state(page)).toMatchObject({ screen: 'fight', mode: '1p' });
  await expect.poll(async () => (await state(page)).phase).toBe('fight');

  // Keep attacking until someone is hurt, so hit effects, blood and sound run too.
  await expect.poll(async () => {
    await page.keyboard.press('KeyF');
    // Drawn frames can be seconds apart here, so run the fight ahead between them.
    await page.evaluate(() => { const { g } = window as unknown as { g: Game }; for (let i = 0; i < 20; i++) g.tick(); });
    return (await state(page)).hurt;
  }).toBe(true);
  await page.waitForTimeout(1000);

  expect(errors).toEqual([]);
});
