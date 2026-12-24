import { expect, test } from '@playwright/test';
import { run, setup } from './drive.ts';

// TRAINING is the fourth line of the title menu
const start = (w: any) => {
  for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter', 'Space']) w.key(k);
  w.g.draw();
};

test('training starts at once against a dummy, and Backspace puts everyone back', async ({ page }) => {
  await setup(page);
  await run(page, start);
  expect(await run(page, (w) => [w.g.screen, w.g.mode, w.g.practicing, w.g.sim.phase])).toEqual(['fight', '1p', true, 'fight']);
  const r = await run(page, (w) => {
    w.step(90);
    const still = [w.g.sim.f[1].st, w.g.sim.f[1].x];
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' })); w.step(40);
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD' }));
    w.g.sim.f[1].hp = 20; w.g.draw();
    w.key('Backspace');
    return [still, w.g.sim.f.map((f: any) => [f.x, f.hp])];
  });
  expect(r).toEqual([['idle', 210], [[-210, 100], [210, 100]]]);
});

test('the pause menu sets the dummy, the challenge and hitboxes, and quitting ends practice', async ({ page }) => {
  await setup(page);
  await run(page, start);
  const r = await run(page, (w) => {
    w.plug(0); w.step(); w.tap(0, 9); w.step(40); w.g.draw();
    const down = () => w.tap(0, 13);
    down(); down(); w.tap(0, 15); w.tap(0, 15); w.tap(0, 15); // dummy: blocks
    down(); w.tap(0, 15); // medium combo
    down(); w.tap(0, 0); w.g.draw(); // hitboxes on
    w.tap(0, 9); w.step(5);
    // a swing, with its boxes and numbers on screen
    w.tap(0, 2); w.step(3); w.g.draw(); w.step(30); w.g.draw();
    const t = w.g.training;
    return [t.dummy, t.challenge, t.boxes, w.g.paused];
  });
  expect(r).toEqual(['block', 'medium', true, false]);
  // View resets from the controller
  expect(await run(page, (w) => { w.g.sim.f[0].x = 0; w.tap(0, 8); return w.g.sim.f[0].x; })).toBe(-210);
  const after = await run(page, (w) => {
    w.tap(0, 9); w.step(40); w.tap(0, 12); w.tap(0, 0); // quit, the last line
    return [w.g.screen, w.g.practicing];
  });
  expect(after).toEqual(['title', false]);
  // and a normal solo fight is normal again
  expect(await run(page, (w) => { w.key('Enter'); w.key('Space'); return [w.g.practicing, w.g.sim.phase]; })).toEqual([false, 'intro']);
});
