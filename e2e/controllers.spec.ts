import { expect, test, type Page } from '@playwright/test';

/** Simulated controllers. Frames are stepped by hand (`?step`), so nothing here depends on timing. */
const setup = async (page: Page) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.slots = [null, null, null, null];
    w.shakes = [];
    navigator.getGamepads = () => w.slots;
    w.plug = (i: number, id = 'Xbox') => {
      w.slots[i] = {
        index: i, id, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
        vibrationActuator: { playEffect: async () => { w.shakes.push(i); } },
      };
    };
    w.unplug = (i: number) => { w.slots[i] = null; };
    w.step = (n = 1) => { for (let k = 0; k < n; k++) w.g.frame(1000 / 60 + 0.01); };
    w.hold = (i: number, n: number, on: boolean) => { w.slots[i].buttons[n] = { pressed: on, value: +on }; };
    w.tap = (i: number, n: number) => { w.hold(i, n, true); w.step(); w.hold(i, n, false); w.step(); };
    w.key = (code: string) => {
      dispatchEvent(new KeyboardEvent('keydown', { code })); w.step();
      dispatchEvent(new KeyboardEvent('keyup', { code })); w.step();
    };
    w.look = () => ({
      screen: w.g.screen, mode: w.g.mode, paused: w.g.paused, missing: w.g.missing(),
      pads: [w.g.seats.padOf('2p', 0), w.g.seats.padOf('2p', 1)],
    });
    /** Walk into range and hit until the match is over. Pad i must be the only one attacking. */
    w.win = (i: number) => {
      const s = () => w.g.sim;
      const [me, foe] = [w.g.seats.player('2p', i), w.g.seats.player('2p', i) ? 0 : 1];
      const phases = new Set<string>();
      for (let n = 0; n < 20000 && s().phase !== 'end'; n++) {
        phases.add(s().phase);
        const right = s().f[foe].x > s().f[me].x;
        const far = Math.abs(s().f[foe].x - s().f[me].x) > 100;
        w.hold(i, 15, far && right); w.hold(i, 14, far && !right);
        w.hold(i, s().phase === 'dizzy' ? 3 : 2, !far && n % 12 === 0);
        w.step();
        w.hold(i, 2, false); w.hold(i, 3, false);
      }
      w.hold(i, 14, false); w.hold(i, 15, false);
      return { winner: s().winner, me, phases: [...phases] };
    };
  });
  await page.goto('/?debug&step&seed=1');
  await page.waitForFunction(() => 'g' in window);
  await page.evaluate(() => { const g = (window as any).g; g.draw = g.render; g.render = () => {}; });
};
/** Runs in the page, where setup put its helpers on window. */
const run = <T,>(page: Page, f: (w: any) => T) => page.evaluate(`(${f})(window)`) as Promise<T>;
const twoPads = (page: Page) => run(page, (w) => {
  w.plug(0); w.plug(1); w.step();
  w.tap(0, 13); w.tap(0, 0); // TWO PLAYERS, which also seats this controller
  w.tap(1, 0);
  return w.look();
});

test('two controllers play a whole session, title to rematch', async ({ page }) => {
  await setup(page);
  expect(await twoPads(page)).toMatchObject({ screen: 'select', mode: '2p', pads: [0, 1] });
  expect(await run(page, (w) => w.shakes)).toEqual([0, 1]);
  expect(await run(page, (w) => { w.tap(1, 14); return w.g.pick; })).toEqual(['vesna', 'vesna']);
  expect(await run(page, (w) => { w.tap(1, 14); w.tap(0, 0); w.tap(1, 0); return w.look(); })).toMatchObject({ screen: 'fight' });
  const r = await run(page, (w) => w.win(1));
  expect(r).toMatchObject({ winner: 1, me: 1 });
  expect(r.phases).toContain('finisher');
  expect(await run(page, (w) => { w.step(60); w.tap(0, 0); return [w.g.sim.phase, w.look()]; }))
    .toMatchObject(['intro', { screen: 'fight', pads: [0, 1], paused: false }]);
});

test('a lost controller pauses the fight, and comes back as the same player', async ({ page }) => {
  await setup(page);
  await twoPads(page);
  await run(page, (w) => { w.tap(0, 0); w.tap(1, 0); w.step(200); });
  expect(await run(page, (w) => { w.unplug(0); w.step(); return w.look(); })).toMatchObject({ paused: true, missing: [0] });
  // the other player mashing can neither resume, quit, nor take over player 1
  expect(await run(page, (w) => { for (const n of [0, 1, 2, 9]) w.tap(1, n); return w.look(); }))
    .toMatchObject({ screen: 'fight', paused: true, missing: [0], pads: [-1, 1] });
  // back in another slot: nothing until it presses a button, and that press doesn't resume by itself
  expect(await run(page, (w) => { w.plug(2); w.step(5); return w.look(); })).toMatchObject({ missing: [0] });
  expect(await run(page, (w) => { w.tap(2, 1); return w.look(); })).toMatchObject({ screen: 'fight', paused: true, missing: [], pads: [2, 1] });
  expect(await run(page, (w) => { w.tap(2, 9); return w.look(); })).toMatchObject({ paused: false });
  // seats survive a trip to the title screen, whoever opens the menu
  expect(await run(page, (w) => { w.tap(1, 9); w.step(40); w.tap(1, 1); w.tap(1, 0); return w.look(); }))
    .toMatchObject({ screen: 'select', pads: [2, 1] });
});

test('mashing as someone pauses does not resume or quit', async ({ page }) => {
  await setup(page);
  await twoPads(page);
  expect(await run(page, (w) => { w.tap(0, 0); w.tap(1, 0); w.step(200); w.tap(0, 9); w.tap(1, 1); w.tap(1, 0); return w.look(); }))
    .toMatchObject({ screen: 'fight', paused: true });
  expect(await run(page, (w) => { w.step(40); w.tap(1, 0); return w.look(); })).toMatchObject({ paused: false });
});

test('one controller plus keyboard, with either as player 1', async ({ page }) => {
  await setup(page);
  expect(await run(page, (w) => {
    w.plug(0); w.step();
    w.tap(0, 13); w.tap(0, 0);
    w.key('KeyF'); w.key('Enter'); w.tap(0, 0);
    return [w.look(), w.g.seats.duo[1]];
  })).toMatchObject([{ screen: 'fight', pads: [0, -1] }, 'keys']);
  // the keyboard player keeps playing with their own keys when the controller drops, and Enter hands it over
  expect(await run(page, (w) => { w.unplug(0); w.step(); w.key('KeyF'); w.key('KeyJ'); return w.look(); })).toMatchObject({ paused: true, missing: [0] });
  expect(await run(page, (w) => { w.key('Enter'); w.key('KeyP'); return [w.look(), w.g.seats.duo]; })).toMatchObject([{ paused: false, missing: [] }, ['keys', 'keys']]);

  await run(page, (w) => { w.key('KeyP'); w.key('Escape'); w.key('Enter'); });
  expect(await run(page, (w) => {
    w.key('KeyF'); w.plug(0); w.tap(0, 0); w.key('KeyF'); w.tap(0, 0);
    return [w.look(), w.g.seats.duo[0]];
  })).toMatchObject([{ screen: 'fight', pads: [-1, 0] }, 'keys']);
});

test('keyboard only, two players on one keyboard', async ({ page }) => {
  await setup(page);
  expect(await run(page, (w) => {
    w.key('KeyS'); w.key('Enter');
    w.key('KeyF'); w.key('KeyJ'); w.key('KeyF'); w.key('KeyJ');
    w.step(200);
    const presses: unknown[] = [], think = w.g.inputs.bind(w.g);
    w.g.inputs = () => { const i = think(); presses.push([i[0].press, i[1].press]); return i; };
    w.key('KeyF'); w.key('KeyL');
    return [w.look(), presses.filter((p: any) => p[0] || p[1])];
  })).toMatchObject([{ screen: 'fight', paused: false }, [['lp', null], [null, 'lk']]]);
});

test('a solo fight can move from keyboard to controller and back', async ({ page }) => {
  await setup(page);
  expect(await run(page, (w) => { w.key('Enter'); w.key('Enter'); w.step(200); w.plug(1); w.tap(1, 2); return [w.look(), w.g.seats.padOf('1p', 0)]; }))
    .toMatchObject([{ screen: 'fight', mode: '1p' }, 1]);
  expect(await run(page, (w) => { w.unplug(1); w.step(); return w.look(); })).toMatchObject({ paused: true, missing: [0] });
  expect(await run(page, (w) => { w.key('Enter'); w.key('KeyP'); return w.look(); })).toMatchObject({ paused: false, missing: [] });
});

test('watching a fight lets one controller pick both fighters', async ({ page }) => {
  await setup(page);
  const see = () => run(page, (w) => [w.g.screen, w.g.mode, w.g.pick, w.g.locked]);
  await run(page, (w) => { w.plug(0); w.step(); w.tap(0, 13); w.tap(0, 13); w.tap(0, 0); }); // WATCH A SLAUGHTER
  expect(await see()).toEqual(['select', 'demo', ['vesna', 'gozan'], [false, false]]);
  await run(page, (w) => { w.tap(0, 15); w.tap(0, 0); w.tap(0, 14); });
  expect(await see()).toEqual(['select', 'demo', ['gozan', 'vesna'], [true, false]]);
  // B takes back the first pick, and then leaves
  await run(page, (w) => w.tap(0, 1));
  expect(await see()).toEqual(['select', 'demo', ['gozan', 'vesna'], [false, false]]);
  await run(page, (w) => { w.tap(0, 0); w.tap(0, 0); });
  expect(await see()).toEqual(['fight', 'demo', ['gozan', 'vesna'], [true, true]]);
  expect(await run(page, (w) => w.g.sim.f.map((f: any) => f.ch))).toEqual(['gozan', 'vesna']);
});
