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
  expect(await run(page, (w) => { w.tap(1, 14); w.tap(0, 0); w.tap(1, 0); w.tap(1, 0); w.skip(); return w.look(); })).toMatchObject({ screen: 'fight' });
  const r = await run(page, (w) => w.win(1));
  expect(r).toMatchObject({ winner: 1, me: 1 });
  expect(r.phases).toContain('finisher');
  expect(await run(page, (w) => { w.step(60); w.tap(0, 0); return [w.g.sim.phase, w.look()]; }))
    .toMatchObject(['intro', { screen: 'fight', pads: [0, 1], paused: false }]);
});

test('a lost controller pauses the fight, and comes back as the same player', async ({ page }) => {
  await setup(page);
  await twoPads(page);
  await run(page, (w) => { w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.skip(); w.step(200); });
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

test('a controller that drops out during the introductions comes back there and then', async ({ page }) => {
  await setup(page);
  await twoPads(page);
  await run(page, (w) => { w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.step(30); });
  expect(await run(page, (w) => { w.unplug(1); w.step(); w.plug(1); w.step(5); return w.look(); })).toMatchObject({ screen: 'versus', missing: [1] });
  // that press is only to say hello
  expect(await run(page, (w) => { w.tap(1, 0); return w.look(); })).toMatchObject({ screen: 'versus', missing: [], pads: [0, 1] });
  expect(await run(page, (w) => { w.tap(1, 0); w.step(5); return w.look(); })).toMatchObject({ screen: 'fight', paused: false });
});

test('both controllers drop and come back in each other\'s slots, and the first to press is player 1', async ({ page }) => {
  await setup(page);
  await twoPads(page);
  await run(page, (w) => { w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.skip(); w.step(200); });
  expect(await run(page, (w) => { w.unplug(0); w.unplug(1); w.step(); return w.look(); })).toMatchObject({ paused: true, missing: [0, 1] });
  // both are back, but neither fights until somebody presses a button on it
  expect(await run(page, (w) => { w.plug(1); w.plug(0); w.step(5); return w.look(); })).toMatchObject({ paused: true, missing: [0, 1] });
  expect(await run(page, (w) => { w.tap(1, 0); return w.look(); })).toMatchObject({ paused: true, missing: [1], pads: [1, -1] });
  expect(await run(page, (w) => { w.tap(0, 0); return w.look(); })).toMatchObject({ paused: true, missing: [], pads: [1, 0] });
  // and each one moves its own fighter
  expect(await run(page, (w) => {
    w.tap(1, 9);
    const at = () => w.g.sim.f.map((f: any) => f.x), a = at();
    w.hold(1, 14, true); w.step(20); w.hold(1, 14, false); w.step(20);
    const b = at();
    w.hold(0, 15, true); w.step(20); w.hold(0, 15, false);
    const c = at();
    return [w.g.paused, b[0] < a[0], b[1] === a[1], c[1] > b[1]];
  })).toEqual([false, true, true, true]);
});

test('a cable pulled and pushed back between two frames still asks for that player', async ({ page }) => {
  await setup(page);
  await twoPads(page);
  expect(await run(page, (w) => {
    w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.skip(); w.step(200);
    dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: { index: 0 } }));
    w.step();
    return w.look();
  })).toMatchObject({ paused: true, missing: [0], pads: [-1, 1] });
  expect(await run(page, (w) => { w.tap(0, 2); w.tap(0, 9); return w.look(); })).toMatchObject({ paused: false, missing: [], pads: [0, 1] });
});

test('a controller can drop at any point of a match, and the match goes on to a rematch with the same players', async ({ page }) => {
  await setup(page);
  await twoPads(page);
  const r = await run(page, (w) => {
    w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.skip();
    const g = w.g, seen: Record<string, unknown> = {};
    /** Player 1 drops out holding a button, comes back in another slot and resumes. */
    let slot = 0;
    const drop = (when: string) => {
      const { phase } = g.sim;
      w.hold(slot, 2, true); w.step(); w.unplug(slot); w.step();
      const paused = g.paused;
      slot = slot ? 0 : 2;
      w.plug(slot); w.step(); w.tap(slot, 0);
      const waits = g.paused;
      if (g.paused) w.tap(slot, 9);
      seen[when] = { phase, paused, waits, resumed: !g.paused, pads: w.look().pads, screen: g.screen };
    };
    const until = (phase: string) => {
      const [a, b] = g.sim.f;
      for (let i = 0; i < 3000 && g.sim.phase !== phase; i++) {
        if (g.sim.phase === 'fight') { a.wins = 1; b.hp = 1; a.x = b.x - 100; }
        if (g.sim.phase === 'dizzy') a.x = b.x - 120;
        const n = g.sim.phase === 'dizzy' ? 0 : 2;
        w.hold(slot, n, i % 20 === 0); w.step();
      }
      w.hold(slot, 0, false); w.hold(slot, 2, false); w.step();
    };
    drop('intro');
    until('fight'); w.step(5); drop('fight');
    until('dizzy'); drop('dizzy');
    until('finisher'); drop('finisher');
    until('end'); w.step(300);
    // on the results the fight is over, so there is nothing to pause
    w.unplug(slot); w.step();
    seen.end = { paused: g.paused, missing: g.missing() };
    w.plug(3); w.step(); w.tap(3, 0);
    seen.back = { pads: w.look().pads, phase: g.sim.phase };
    w.tap(3, 0); w.step(2);
    seen.rematch = { phase: g.sim.phase, look: w.look() };
    return seen;
  });
  for (const [phase, slot] of [['intro', 2], ['fight', 0], ['dizzy', 2], ['finisher', 0]] as const)
    expect(r[phase], phase).toEqual({ phase, paused: true, waits: true, resumed: true, pads: [slot, 1], screen: 'fight' });
  expect(r.end).toEqual({ paused: false, missing: [0] });
  expect(r.back).toEqual({ pads: [3, 1], phase: 'end' });
  expect(r.rematch).toMatchObject({ phase: 'intro', look: { paused: false, pads: [3, 1], missing: [] } });
});

test('mashing as someone pauses does not resume or quit', async ({ page }) => {
  await setup(page);
  await twoPads(page);
  expect(await run(page, (w) => { w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.skip(); w.step(200); w.tap(0, 9); w.tap(1, 1); w.tap(1, 0); return w.look(); }))
    .toMatchObject({ screen: 'fight', paused: true });
  expect(await run(page, (w) => { w.step(40); w.tap(1, 0); return w.look(); })).toMatchObject({ paused: false });
});

test('one controller plus keyboard, with either as player 1', async ({ page }) => {
  await setup(page);
  expect(await run(page, (w) => {
    w.plug(0); w.step();
    w.tap(0, 13); w.tap(0, 13); w.tap(0, 0);
    w.key('KeyF'); w.key('Enter'); w.tap(0, 0); w.tap(0, 0); w.skip();
    return [w.look(), w.g.seats.duo[1]];
  })).toMatchObject([{ screen: 'fight', pads: [0, -1] }, 'keys']);
  // the keyboard player keeps playing with their own keys when the controller drops, and Enter hands it over
  expect(await run(page, (w) => { w.unplug(0); w.step(); w.key('KeyF'); w.key('KeyJ'); return w.look(); })).toMatchObject({ paused: true, missing: [0] });
  expect(await run(page, (w) => { w.key('Enter'); w.key('KeyP'); return [w.look(), w.g.seats.duo]; })).toMatchObject([{ paused: false, missing: [] }, ['keys', 'keys']]);

  await run(page, (w) => { w.key('KeyP'); w.key('KeyW'); w.key('Enter'); w.key('KeyS'); w.key('KeyS'); w.key('Enter'); }); // QUIT, TWO PLAYERS
  expect(await run(page, (w) => {
    w.key('KeyF'); w.plug(0); w.tap(0, 0); w.key('KeyF'); w.tap(0, 0); w.key('Enter'); w.skip();
    return [w.look(), w.g.seats.duo[0]];
  })).toMatchObject([{ screen: 'fight', pads: [-1, 0] }, 'keys']);
});

test('keyboard only, two players on one keyboard', async ({ page }) => {
  await setup(page);
  expect(await run(page, (w) => {
    w.key('KeyS'); w.key('KeyS'); w.key('Enter');
    w.key('KeyF'); w.key('KeyJ'); w.key('KeyF'); w.key('KeyJ'); w.key('KeyF');
    w.skip(); w.step(200);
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
  await run(page, (w) => { w.tap(0, 0); w.tap(0, 0); w.tap(0, 0); w.skip(); });
  expect(await see()).toEqual(['fight', 'demo', ['gozan', 'vesna'], [true, true]]);
  expect(await run(page, (w) => w.g.sim.f.map((f: any) => f.ch))).toEqual(['gozan', 'vesna']);
});
