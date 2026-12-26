import { expect, test, type Page } from '@playwright/test';
import { run, setup } from './drive.ts';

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
    g.render = g.show = () => {};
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
    for (let n = 0; n < 500 && g.screen === 'versus'; n++) { g.frame(1000 / 60 + 0.01); if (n % 60 === 0) show(); }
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

test('the picture is as bright as before once the graphics card has been reset', async ({ page }) => {
  await setup(page);
  await run(page, (w) => {
    w.g.begin('vesna', 'gozan', '2p', 'theatre');
    w.g.inputs = () => [w.noInput(), w.noInput()];
    while (w.g.sim.phase !== 'fight') w.step();
  });
  const bright = () =>
    run(page, (w) => {
      const c = document.createElement('canvas'), x = c.getContext('2d')!;
      c.width = 64;
      c.height = 36;
      // the exposure and the lamps settle over a few frames
      for (let i = 0; i < 5; i++) w.g.draw();
      x.drawImage(document.getElementById('gl') as HTMLCanvasElement, 0, 0, 64, 36);
      const { data } = x.getImageData(0, 0, 64, 36);
      return data.reduce((sum: number, v: number, i: number) => sum + (i % 4 < 3 ? v : 0), 0) / (64 * 36 * 3);
    });
  const before = await bright();
  await page.evaluate(async () => {
    const canvas = document.getElementById('gl')!,
      lost = (window as any).g.world.gl.getContext().getExtension('WEBGL_lose_context'),
      when = (name: string) => new Promise((done) => canvas.addEventListener(name, done, { once: true })),
      gone = when('webglcontextlost');
    lost.loseContext();
    await gone;
    // it can't be given back while the page is still being told
    await new Promise((done) => setTimeout(done, 50));
    const back = when('webglcontextrestored');
    lost.restoreContext();
    await back;
  });
  expect(before).toBeGreaterThan(20);
  expect(Math.abs((await bright()) / before - 1)).toBeLessThan(0.03);
});
