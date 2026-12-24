import { expect, test } from '@playwright/test';

/** Drives frames by hand at each refresh rate. Both players, one on a controller and one on the keyboard,
 *  press pairs of attacks one frame apart, through normal play, slow motion and hit pauses. */
for (const hz of [60, 120])
  for (const when of ['normal', 'slow motion', 'hit pause', 'freeze'])
    test(`no press is lost or late at ${hz} Hz, ${when}`, async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as any;
        w.pad = {
          index: 0, id: 'Xbox', connected: true, mapping: 'standard', axes: [0, 0],
          buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
        };
        navigator.getGamepads = () => [w.pad];
      });
      await page.goto('/?debug&step&seed=1');
      await page.waitForFunction(() => 'g' in window);
      const r = await page.evaluate(({ hz, when }) => {
        const w = window as any, g = w.g;
        g.render = () => {};
        g.mode = '2p';
        g.seats.duo = [{ pad: 0, id: 'Xbox', lost: false }, 'keys'];
        g.begin('vesna', 'gozan', g.mode);
        while (g.sim.phase === 'intro') g.tick();
        // frame lengths wobble like a real screen's
        let n = 0;
        const frame = () => g.frame(1000 / hz + (n++ % 2 ? 0.07 : -0.07));
        const sent: string[][] = [[], []], got: string[][] = [[], []];
        let late = 0;
        const read = g.inputs.bind(g);
        g.inputs = () => {
          const i = read();
          i.forEach((p: any, k: number) => {
            if (p.press) got[k].push(p.press === 'gr' ? 'hp' : p.press === 'th' ? 'lp' : p.press); // a heavy right after a light also lifts, and a light right after a kick throws
            else if (got[k].length < sent[k].length) late++; // a step ran without a press that was waiting
          });
          return i;
        };
        const buttons = [[2, 'lp'], [3, 'hp'], [0, 'lk']] as const;
        const keys = [['KeyJ', 'lp'], ['KeyK', 'hp'], ['KeyL', 'lk']] as const;
        const press = (k: number) => {
          const [b, name] = buttons[k % 3], [code, kname] = keys[(k + 1) % 3];
          w.pad.buttons[b] = { pressed: true, value: 1 };
          dispatchEvent(new KeyboardEvent('keydown', { code }));
          dispatchEvent(new KeyboardEvent('keyup', { code })); // released before the frame even starts
          sent[0].push(name); sent[1].push(kname);
          frame();
          w.pad.buttons[b] = { pressed: false, value: 0 };
        };
        for (let k = 0; k < 60; k += 2) {
          if (when === 'slow motion') g.slow = 50;
          if (when === 'hit pause') g.sim.hitstop = 9;
          if (when === 'freeze') g.sim.freeze = 9;
          press(k);
          press(k + 1);
          for (let f = 0; f < (hz / 60) * 7 + (k % 3); f++) frame(); // rest, ending at a different point in a step
        }
        return { sent, got, late };
      }, { hz, when });
      expect(r.got).toEqual(r.sent);
      expect(r.late).toBe(0);
    });

test('a 60 Hz screen with wobbly frame times runs exactly one step per frame', async ({ page }) => {
  await page.goto('/?debug&step&seed=1');
  await page.waitForFunction(() => 'g' in window);
  const steps = await page.evaluate(() => {
    const g = (window as any).g;
    g.render = () => {};
    g.acc = 0;
    return Array.from({ length: 200 }, (_, n) => {
      const t = g.t;
      g.frame(n % 3 ? 16.7 : 16.6);
      return g.t - t;
    });
  });
  expect(new Set(steps)).toEqual(new Set([1]));
});

test('every step of the fight is drawn once, whatever the screen', async ({ page }) => {
  await page.goto('/?debug&step&seed=1');
  await page.waitForFunction(() => 'g' in window);
  const seen = await page.evaluate(() => {
    const g = (window as any).g;
    let drawn: number[] = [];
    g.render = () => drawn.push(g.t);
    g.begin('vesna', 'gozan', 'demo');
    return [60, 75, 90, 120, 144, 240].flatMap((hz) =>
      ['play', 'pause'].map((what) => {
        g.paused = what === 'pause';
        // out of step with whatever came before
        g.frame(5);
        drawn = [];
        for (let n = 0; n < hz * 3; n++) g.frame(1000 / hz + (n % 2 ? 0.07 : -0.07));
        return { hz, what, drawn: drawn.length, steps: new Set(drawn).size };
      }),
    );
  });
  for (const s of seen) {
    const why = JSON.stringify(s);
    expect(Math.abs(s.drawn - 180), why).toBeLessThan(4);
    if (s.what === 'play') expect(s.drawn - s.steps, why).toBeLessThan(3);
  }
});

test('the input overlay shows holds, buffer, move and frame', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug&step&seed=1');
  await page.waitForFunction(() => 'g' in window);
  const text = await page.evaluate(() => {
    const g = (window as any).g, seen: string[] = [], draw = g.hudC.fillText.bind(g.hudC);
    const key = (code: string) => dispatchEvent(new KeyboardEvent('keydown', { code }));
    g.mode = '1p';
    g.begin('vesna', 'gozan', g.mode);
    while (g.sim.phase === 'intro') g.tick();
    key('Backquote'); key('KeyS'); key('KeyG');
    g.frame(17);
    key('KeyH');
    g.hudC.fillText = (s: string, x: number, y: number) => { seen.push(s); draw(s, x, y); };
    g.frame(17);
    return seen.join('\n');
  });
  expect(errors).toEqual([]);
  expect(text).toMatch(/holding +↓/);
  expect(text).toMatch(/buffered +kick, 9 left/);
  expect(text).toMatch(/move +chp 1\/\d+ startup/);
  expect(text).toMatch(/pressed +kick, [\d.]+ ms/);
});
