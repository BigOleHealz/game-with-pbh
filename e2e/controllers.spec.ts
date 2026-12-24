import { expect, test, type Page } from '@playwright/test';
import { run, setup } from './drive.ts';

const twoPads = (page: Page) => run(page, (w) => {
  w.plug(0); w.plug(1); w.step();
  w.tap(0, 13); w.tap(0, 13); w.tap(0, 0); // TWO PLAYERS, which also seats this controller
  w.tap(1, 0);
  return w.look();
});

test('two controllers play a whole session, title to rematch', async ({ page }) => {
  await setup(page);
  expect(await twoPads(page)).toMatchObject({ screen: 'select', mode: '2p', pads: [0, 1] });
  expect(await run(page, (w) => w.shakes)).toEqual([0, 1]);
  expect(await run(page, (w) => { w.tap(1, 14); return w.g.pick; })).toEqual(['vesna', 'vesna']);
  expect(await run(page, (w) => { w.tap(1, 14); w.tap(0, 0); w.tap(1, 0); w.tap(1, 0); return w.look(); })).toMatchObject({ screen: 'fight' });
  const r = await run(page, (w) => w.win(1));
  expect(r).toMatchObject({ winner: 1, me: 1 });
  expect(r.phases).toContain('finisher');
  expect(await run(page, (w) => { w.step(60); w.tap(0, 0); return [w.g.sim.phase, w.look()]; }))
    .toMatchObject(['intro', { screen: 'fight', pads: [0, 1], paused: false }]);
});

test('a lost controller pauses the fight, and comes back as the same player', async ({ page }) => {
  await setup(page);
  await twoPads(page);
  await run(page, (w) => { w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.step(200); });
  expect(await run(page, (w) => { w.unplug(0); w.step(); return w.look(); })).toMatchObject({ paused: true, missing: [0] });
  // the other player mashing can neither resume, quit, nor take over player 1
  expect(await run(page, (w) => { for (const n of [0, 1, 2, 9]) w.tap(1, n); return w.look(); }))
    .toMatchObject({ screen: 'fight', paused: true, missing: [0], pads: [-1, 1] });
  // back in another slot: nothing until it presses a button, and that press doesn't resume by itself
  expect(await run(page, (w) => { w.plug(2); w.step(5); return w.look(); })).toMatchObject({ missing: [0] });
  expect(await run(page, (w) => { w.tap(2, 1); return w.look(); })).toMatchObject({ screen: 'fight', paused: true, missing: [], pads: [2, 1] });
  expect(await run(page, (w) => { w.tap(2, 9); return w.look(); })).toMatchObject({ paused: false });
  // seats survive a trip to the title screen, whoever opens the menu
  expect(await run(page, (w) => { w.tap(1, 9); w.step(40); w.tap(1, 12); w.tap(1, 0); w.tap(1, 13); w.tap(1, 0); return w.look(); }))
    .toMatchObject({ screen: 'select', pads: [2, 1] });
});

test('mashing as someone pauses does not resume or quit', async ({ page }) => {
  await setup(page);
  await twoPads(page);
  expect(await run(page, (w) => { w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.step(200); w.tap(0, 9); w.tap(1, 1); w.tap(1, 0); return w.look(); }))
    .toMatchObject({ screen: 'fight', paused: true });
  expect(await run(page, (w) => { w.step(40); w.tap(1, 0); return w.look(); })).toMatchObject({ paused: false });
});

test('one controller plus keyboard, with either as player 1', async ({ page }) => {
  await setup(page);
  expect(await run(page, (w) => {
    w.plug(0); w.step();
    w.tap(0, 13); w.tap(0, 13); w.tap(0, 0);
    w.key('KeyF'); w.key('Enter'); w.tap(0, 0); w.tap(0, 0);
    return [w.look(), w.g.seats.duo[1]];
  })).toMatchObject([{ screen: 'fight', pads: [0, -1] }, 'keys']);
  // the keyboard player keeps playing with their own keys when the controller drops, and Enter hands it over
  expect(await run(page, (w) => { w.unplug(0); w.step(); w.key('KeyF'); w.key('KeyJ'); return w.look(); })).toMatchObject({ paused: true, missing: [0] });
  expect(await run(page, (w) => { w.key('Enter'); w.key('KeyP'); return [w.look(), w.g.seats.duo]; })).toMatchObject([{ paused: false, missing: [] }, ['keys', 'keys']]);

  await run(page, (w) => { w.key('KeyP'); w.key('KeyW'); w.key('Enter'); w.key('KeyS'); w.key('KeyS'); w.key('Enter'); }); // QUIT, TWO PLAYERS
  expect(await run(page, (w) => {
    w.key('KeyF'); w.plug(0); w.tap(0, 0); w.key('KeyF'); w.tap(0, 0); w.key('Enter');
    return [w.look(), w.g.seats.duo[0]];
  })).toMatchObject([{ screen: 'fight', pads: [-1, 0] }, 'keys']);
});

test('keyboard only, two players on one keyboard', async ({ page }) => {
  await setup(page);
  expect(await run(page, (w) => {
    w.key('KeyS'); w.key('KeyS'); w.key('Enter');
    w.key('KeyF'); w.key('KeyJ'); w.key('KeyF'); w.key('KeyJ'); w.key('KeyF');
    w.step(200);
    const presses: unknown[] = [], think = w.g.inputs.bind(w.g);
    w.g.inputs = () => { const i = think(); presses.push([i[0].press, i[1].press]); return i; };
    w.key('KeyF'); w.key('KeyL');
    return [w.look(), presses.filter((p: any) => p[0] || p[1])];
  })).toMatchObject([{ screen: 'fight', paused: false }, [['lp', null], [null, 'lk']]]);
});

test('a solo fight can move from keyboard to controller and back', async ({ page }) => {
  await setup(page);
  expect(await run(page, (w) => { w.key('Enter'); w.key('Space'); w.step(200); w.plug(1); w.tap(1, 2); return [w.look(), w.g.seats.padOf('1p', 0)]; }))
    .toMatchObject([{ screen: 'fight', mode: '1p' }, 1]);
  expect(await run(page, (w) => { w.unplug(1); w.step(); return w.look(); })).toMatchObject({ paused: true, missing: [0] });
  expect(await run(page, (w) => { w.key('Enter'); w.key('KeyP'); return w.look(); })).toMatchObject({ paused: false, missing: [] });
});

test('watching a fight lets one controller pick both fighters', async ({ page }) => {
  await setup(page);
  const see = () => run(page, (w) => [w.g.screen, w.g.mode, w.g.pick, w.g.locked]);
  await run(page, (w) => { w.plug(0); w.step(); w.tap(0, 13); w.tap(0, 13); w.tap(0, 13); w.tap(0, 0); }); // WATCH A SLAUGHTER
  expect(await see()).toEqual(['select', 'demo', ['vesna', 'gozan'], [false, false]]);
  await run(page, (w) => { w.tap(0, 15); w.tap(0, 0); w.tap(0, 14); });
  expect(await see()).toEqual(['select', 'demo', ['gozan', 'vesna'], [true, false]]);
  // B takes back the first pick, and then leaves
  await run(page, (w) => w.tap(0, 1));
  expect(await see()).toEqual(['select', 'demo', ['gozan', 'vesna'], [false, false]]);
  await run(page, (w) => { w.tap(0, 0); w.tap(0, 0); w.tap(0, 0); });
  expect(await see()).toEqual(['fight', 'demo', ['gozan', 'vesna'], [true, true]]);
  expect(await run(page, (w) => w.g.sim.f.map((f: any) => f.ch))).toEqual(['gozan', 'vesna']);
});
