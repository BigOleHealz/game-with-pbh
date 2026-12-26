import { expect, test, type Page } from '@playwright/test';

/*
 * Without a graphics card a frame can take seconds to draw, so the fight is not played in real time:
 * `?step` stops the game loop, the test advances it by hand and draws only some of the frames.
 * The result is the same on a fast or a slow machine.
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()} ${m.location().url}`); });
  page.on('pageerror', (e) => errors.push(`uncaught: ${e.stack ?? e.message}`));
  return errors;
}

test('the game loop runs on its own with no console errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?debug&seed=1');
  await page.waitForFunction(() => (window as any).g?.t > 0, null, { polling: 250 });
  expect(errors).toEqual([]);
});

test('a fight against the CPU starts from the title screen and plays to the end with no console errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?debug&step&seed=1');
  await page.waitForFunction(() => 'g' in window);

  const result = await page.evaluate(() => {
    const g = (window as any).g;
    g.scale = 1; // fewer pixels, same drawing code
    g.resize();
    const draw = g.render.bind(g);
    g.render = () => {};
    let frames = 0;
    const show = () => { draw(); frames++; };
    const key = (type: 'keydown' | 'keyup', code: string) => dispatchEvent(new KeyboardEvent(type, { code }));
    const tap = (code: string) => { key('keydown', code); g.frame(1000 / 60 + 0.01); key('keyup', code); };

    show();
    const screens = [g.screen];
    tap('Enter'); // FIGHT THE CPU
    show();
    screens.push(g.screen);
    tap('Enter'); // lock in
    tap('Enter'); // against a random CPU fighter
    show();
    screens.push(g.screen);
    tap('Enter'); // FIGHT
    screens.push(g.screen);
    for (let n = 0; n < 250 && g.screen === 'versus'; n++) { g.frame(1000 / 60 + 0.01); if (n % 60 === 0) show(); }
    screens.push(g.screen);
    const mode = g.mode;
    for (let n = 0; n < 1000 && g.sim.phase === 'intro'; n++) g.tick();

    // Walk at the CPU and attack until it is hurt.
    const [me, foe] = g.sim.f;
    let landed = false;
    for (let n = 0; n < 3000 && !landed; n++) {
      const toward = foe.x > me.x ? 'KeyD' : 'KeyA';
      key('keydown', toward);
      if (n % 12 === 0) tap('KeyF');
      else g.tick();
      key('keyup', toward);
      landed = foe.hp < 100;
    }
    // Draw the hit effects as they play out.
    for (let n = 0; n < 6; n++) { for (let k = 0; k < 8; k++) g.tick(); show(); }

    // Stand still and let the CPU win, drawing each new phase (knockouts, finisher) and now and then.
    let phase = '';
    const phases = new Set<string>();
    for (let n = 0; n < 20_000 && g.sim.phase !== 'end'; n++) {
      g.tick();
      if (g.sim.phase !== phase || n % 240 === 0) show();
      phase = g.sim.phase;
      phases.add(phase);
    }
    for (let n = 0; n < 4; n++) { for (let k = 0; k < 40; k++) g.tick(); show(); }
    return { screens, mode, landed, phase: g.sim.phase, phases: [...phases], frames };
  });

  expect(result).toMatchObject({ screens: ['title', 'select', 'arena', 'versus', 'fight'], mode: '1p', landed: true, phase: 'end' });
  expect(errors).toEqual([]);
});
