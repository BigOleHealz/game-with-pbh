import type { Page } from '@playwright/test';

/** Simulated controllers. Frames are stepped by hand (`?step`), so nothing here depends on timing. */
export const setup = async (page: Page) => {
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
    /** Past the introductions of the fighters. */
    w.skip = () => { w.step(15); w.key('Enter'); };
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
        // a kick, since a heavy punch next to a boulder lifts it, and then there is a crushing instead of a finisher
        w.hold(i, s().phase === 'dizzy' ? 0 : 2, !far && n % 12 === 0);
        w.step();
        w.hold(i, 2, false); w.hold(i, 0, false);
      }
      w.hold(i, 14, false); w.hold(i, 15, false);
      return { winner: s().winner, me, phases: [...phases] };
    };
  });
  await page.goto('/?debug&step&seed=1');
  await page.waitForFunction(() => 'g' in window);
  await page.evaluate(() => { const g = (window as any).g; g.draw = g.render; g.render = g.show = () => {}; });
};
/** For tests that draw whole scenes: without a graphics card, a quarter of the usual pixels saves most of the time. */
export const coarse = (page: Page) => run(page, (w) => { w.settings.quality = 'low'; w.g.setQuality(); });
/** Runs in the page, where setup put its helpers on window. */
export const run = <T,>(page: Page, f: (w: any) => T) => page.evaluate(`(${f})(window)`) as Promise<T>;
