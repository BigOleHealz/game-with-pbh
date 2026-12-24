import { expect, test, type Page } from '@playwright/test';

/** `window.g` only exists with `?debug`, so look for what the game draws instead: it sizes the HUD canvas. */
const started = (page: Page) => page.evaluate(() => document.querySelector<HTMLCanvasElement>('#hud')!.width > 300);

test('the content warning comes before the game, and Enter accepts it', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('dialog', { name: 'CONTENT WARNING' })).toBeVisible();
  expect(await started(page)).toBe(false);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect.poll(() => started(page), { timeout: 90_000 }).toBe(true); // the 3D arena is slow to build without a graphics card
});

test('a controller accepts the warning when A is let go', async ({ page }) => {
  await page.addInitScript(() => {
    const a = { pressed: false, value: 0 };
    Object.assign(window, { a });
    const pad = { index: 0, id: 'Xbox', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: [a] };
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  const press = (down: boolean) => page.evaluate((v) => { (window as unknown as { a: { pressed: boolean } }).a.pressed = v; }, down);
  await page.goto('/');
  await press(true);
  await page.waitForTimeout(300);
  await expect(page.getByRole('dialog')).toBeVisible();
  await press(false);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('a browser without WebGL2 is told why the game will not run', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type === 'webgl2' ? null : (get as Function).call(this, type, ...rest);
    } as typeof get;
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('needs WebGL2');
  await expect(page.getByRole('dialog')).toBeHidden();
});
