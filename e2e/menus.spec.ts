import { expect, test } from '@playwright/test';
import { BOSS, ROSTER } from '../src/moves.ts';
import { run, setup } from './drive.ts';

// Controller buttons: 0 A, 1 B, 9 Menu, 12 up, 13 down, 14 left, 15 right

test('two presses start a solo fight, on keyboard or controller', async ({ page }) => {
  await setup(page);
  // the CPU takes anyone else at random, and who there is to take depends on the models present
  const now = () => run(page, (w) => [w.g.screen, w.g.mode, w.g.sim.f[0].ch, w.g.sim.f[1].ch !== w.g.sim.f[0].ch, w.g.device]);
  await run(page, (w) => { w.key('Enter'); w.key('Space'); });
  expect(await now()).toEqual(['fight', '1p', 'vesna', true, 'keys']);
  await run(page, (w) => { w.g.home(); w.plug(0); w.step(); w.tap(0, 0); w.tap(0, 9); });
  expect(await now()).toEqual(['fight', '1p', 'vesna', true, 'pad']);
  expect(await run(page, (w) => w.g.seats.padOf('1p', 0))).toBe(0);
});

test('left and right on the solo line set how hard the CPU is, and it is remembered', async ({ page }) => {
  await setup(page);
  const level = () => run(page, (w) => JSON.parse(localStorage.getItem('hemotrip.settings') ?? '{}').cpu);
  await run(page, (w) => { w.key('ArrowRight'); w.key('ArrowRight'); w.key('ArrowRight'); w.g.draw(); });
  expect(await level()).toBe('nightmare');
  await run(page, (w) => { w.plug(0); w.step(); w.tap(0, 14); w.g.draw(); });
  expect(await level()).toBe('hard');
  expect(await run(page, (w) => { w.key('Enter'); w.key('Space'); return [w.g.screen, w.g.mode, w.g.ais[1].skill]; })).toEqual(['fight', '1p', 0.7]);
});

test('a player picks the CPU fighter, and a mirror match gets the second colours', async ({ page }) => {
  await setup(page);
  await run(page, (w) => { w.key('Enter'); w.key('Enter'); });
  expect(await run(page, (w) => [w.g.screen, w.g.locked, w.g.pick])).toEqual(['select', [true, false], ['vesna', 'random']]);
  expect(await run(page, (w) => { w.key('Escape'); return [w.g.screen, w.g.locked]; })).toEqual(['select', [false, false]]);
  await run(page, (w) => { w.key('Enter'); w.key('ArrowRight'); w.key('Enter'); w.key('Enter'); w.skip(); });
  expect(await run(page, (w) => [w.g.screen, ...w.g.sim.f.map((f: any) => f.ch)])).toEqual(['fight', 'vesna', 'vesna']);
  expect(await run(page, (w) => w.g.views.map((v: any) => v.look.pal.indexOf(v.pal)))).toEqual([0, 1]);
});

test('fighter select shows off whoever each player is on, on their own side', async ({ page }) => {
  await setup(page);
  const see = () => run(page, (w) => {
    w.step(20); w.g.draw();
    const { sim, views, cam } = w.g;
    return sim.f.map((f: any, i: number) => f.hidden ? null : [views[i].ch, views[i].alt, cam.toScreen(views[i].j.head.x, views[i].j.head.y)[0] < 0.5 ? 'left' : 'right', views[i].show.act]);
  });
  const names = await run(page, (w) => { w.key('ArrowDown'); w.key('ArrowDown'); w.key('Enter'); return w.g.pick; });
  // nobody has joined yet
  expect(await see()).toEqual([null, null]);
  await run(page, (w) => { w.plug(0); w.plug(1); w.tap(0, 0); });
  expect(await see()).toEqual([[names[0], false, 'left', 'taunt'], null]);
  await run(page, (w) => w.tap(1, 0));
  expect(await see()).toEqual([[names[0], false, 'left', 'taunt'], [names[1], false, 'right', 'taunt']]);
  // the same fighter twice: player 2 gets the second colours
  await run(page, (w) => { w.tap(0, 0); w.tap(1, 14); });
  expect(await see()).toEqual([[names[0], false, 'left', 'gloat'], [names[0], true, 'right', 'taunt']]);
  // the fight that follows starts from scratch
  await run(page, (w) => { w.tap(1, 0); w.tap(0, 0); w.skip(); w.step(120); });
  expect(await run(page, (w) => [w.g.screen, w.g.sim.phase, w.g.views.map((v: any) => [v.show, v.warp.turn])])).toEqual(['fight', 'fight', [[undefined, 0], [undefined, 0]]]);
});

test('hazards can be switched off on the arena screen, by keyboard or controller', async ({ page }) => {
  await setup(page);
  const see = () => run(page, (w) => { w.g.draw(); return [w.g.screen, w.g.hazards, w.g.sim.arena.hazards.length]; });
  await run(page, (w) => { w.key('Enter'); w.key('Enter'); w.key('Enter'); });
  expect(await see()).toEqual(['arena', true, 2]);
  await run(page, (w) => w.key('ArrowDown'));
  expect(await see()).toEqual(['arena', false, 0]);
  // the choice holds for every arena
  await run(page, (w) => w.key('ArrowRight'));
  expect(await run(page, (w) => [w.g.stageId, w.g.sim.arena.hazards.length])).toEqual(['abattoir', 0]);
  await run(page, (w) => w.key('ArrowLeft'));
  await run(page, (w) => { w.key('Enter'); w.skip(); });
  expect(await see()).toEqual(['fight', false, 0]);
  // and it stays off for the next fight, until someone switches it back on
  await run(page, (w) => { w.g.home(); w.plug(0); w.step(); w.tap(0, 0); w.tap(0, 0); w.tap(0, 0); });
  expect(await see()).toEqual(['arena', false, 0]);
  await run(page, (w) => { w.tap(0, 12); w.tap(0, 0); w.skip(); });
  expect(await see()).toEqual(['fight', true, 2]);
});

test('the arena screen comes after the fighters, and back returns to them', async ({ page }) => {
  await setup(page);
  await run(page, (w) => { w.key('Enter'); w.key('Enter'); w.key('Enter'); w.step(5); w.g.draw(); });
  expect(await run(page, (w) => [w.g.screen, w.g.mode, w.g.arena])).toEqual(['arena', '1p', 'lake']);
  expect(await run(page, (w) => { w.key('ArrowLeft'); w.g.draw(); return w.g.arena; })).toBe('random');
  expect(await run(page, (w) => { w.key('Escape'); return [w.g.screen, w.g.locked]; })).toEqual(['select', [false, false]]);
  expect(await run(page, (w) => { w.key('Enter'); w.key('Enter'); w.key('Enter'); w.skip(); return [w.g.screen, w.g.mode]; })).toEqual(['fight', '1p']);
});

test('a random arena shows all of them in turn', async ({ page }) => {
  await setup(page);
  const seen = await run(page, (w) => {
    w.key('Enter'); w.key('Enter'); w.key('Enter'); w.key('ArrowLeft');
    const all = new Set();
    for (let i = 0; i < 300; i++) { w.step(); all.add(w.g.stageId); }
    w.g.draw();
    return [w.g.arena, [...all].sort()];
  });
  expect(seen).toEqual(['random', ['abattoir', 'carnival', 'lake', 'theatre']]);
});

test('each line of an ending has its own shot, also when it is skipped to', async ({ page }) => {
  await setup(page);
  const cuts = await run(page, (w) => {
    w.key('ArrowDown'); w.key('Enter'); w.key('Enter');
    w.g.toEnding(); w.step(30);
    const at = () => [w.g.tale.lines, w.g.tale.shot];
    const seen = [at()];
    for (let i = 0; i < 2; i++) { w.step(20); w.key('Enter'); w.step(5); w.g.draw(); seen.push(at()); }
    return seen;
  });
  expect(cuts).toEqual([[1, 0], [2, 1], [3, 2]]);
});

test('each fighter is introduced alone before the first round, and any player can skip it', async ({ page }) => {
  await setup(page);
  const see = () => run(page, (w) => { w.g.draw(); return [w.g.screen, ...w.g.sim.f.map((f: any) => !f.hidden)]; });
  await run(page, (w) => {
    w.key('ArrowDown'); w.key('ArrowDown'); w.key('Enter');
    w.plug(0); w.plug(1); w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.tap(1, 0); w.tap(0, 0);
  });
  expect(await see()).toEqual(['versus', true, false]);
  // however long each of them takes
  const until = (was: unknown[]) =>
    run(page, `(w) => { for (let n = 0; n < 200 && w.g.sim.f.map((f) => !f.hidden).join() === '${was}'; n++) w.step(); }` as never);
  await until([true, false]);
  await run(page, (w) => w.step(60));
  expect(await see()).toEqual(['versus', false, true]);
  await until([false, true]);
  expect(await see()).toEqual(['versus', true, true]);
  // left alone, it goes on to the fight, from its very start and with the camera where it left off
  const x = await run(page, (w) => { let z = 0; while (w.g.screen === 'versus') { z = w.g.cam.z; w.step(); } return z; });
  const [zoom, ...rest] = await run(page, (w) => { return [w.g.cam.z, w.g.screen, w.g.mode, w.g.sim.phase, w.g.sim.round]; });
  expect(rest).toEqual(['fight', '2p', 'intro', 1]);
  expect(Math.abs(zoom - x)).toBeLessThan(0.05);
  // the second time, player 2 is in a hurry
  await run(page, (w) => { w.g.present('vesna', 'folly', '2p', 'lake'); w.tap(1, 0); });
  expect(await see()).toEqual(['versus', true, false]);
  await run(page, (w) => { w.step(20); w.tap(1, 0); });
  expect(await see()).toEqual(['fight', true, true]);
  expect(await run(page, (w) => [...w.g.sim.f.map((f: any) => f.ch), ...w.g.views.map((v: any) => v.show)])).toEqual(['vesna', 'folly', undefined, undefined]);
});

test('pause resumes, shows moves and settings, restarts and quits, by controller', async ({ page }) => {
  await setup(page);
  const see = () => run(page, (w) => [w.g.screen, w.g.paused, w.g.page, w.g.menu]);
  await run(page, (w) => { w.plug(0); w.step(); w.tap(0, 0); w.tap(0, 9); w.step(200); w.tap(0, 9); w.step(40); });
  expect(await see()).toEqual(['fight', true, null, 0]);
  await run(page, (w) => { w.tap(0, 13); w.tap(0, 0); w.g.draw(); });
  expect(await see()).toEqual(['fight', true, 'moves', 0]);
  expect(await run(page, (w) => { w.tap(0, 15); w.g.draw(); return w.g.moveList; })).toBe(1);
  await run(page, (w) => w.tap(0, 1));
  expect(await see()).toEqual(['fight', true, null, 1]);
  await run(page, (w) => { w.tap(0, 13); w.tap(0, 0); });
  expect(await see()).toEqual(['fight', true, 'settings', 0]);
  expect(await run(page, (w) => { const was = w.g.calm; w.tap(0, 0); return w.g.calm !== was; })).toBe(true);
  await run(page, (w) => { w.g.draw(); w.tap(0, 1); w.tap(0, 1); });
  expect(await see()).toEqual(['fight', false, null, 0]);
  // restart puts the clock and health back
  expect(await run(page, (w) => {
    w.g.sim.f[0].hp = 5;
    w.tap(0, 9); w.step(40); w.tap(0, 13); w.tap(0, 13); w.tap(0, 13); w.tap(0, 0);
    return [w.g.sim.phase, w.g.sim.f[0].hp, w.g.paused];
  })).toEqual(['intro', 100, false]);
  await run(page, (w) => { w.tap(0, 9); w.step(40); w.tap(0, 12); w.tap(0, 0); });
  expect(await see()).toEqual(['title', false, null, 0]);
});

test('no two lines of the move list are printed over each other', async ({ page }) => {
  await setup(page);
  await page.evaluate((all) => { (window as any).everyone = all; }, [...ROSTER, BOSS]);
  const clashes = await run(page, (w) => {
    const found: string[] = [], proto = CanvasRenderingContext2D.prototype, fill = proto.fillText;
    let seen: { s: string; l: number; r: number; t: number; b: number }[] = [];
    // where each text ends up on a picture 720 high. Capitals fill about seven tenths of the size of the letters
    proto.fillText = function (s: string, x: number, y: number, max?: number) {
      const m = this.getTransform(), k = 720 / this.canvas.height, wide = this.measureText(s).width * m.a * k,
        at = (m.a * x + m.c * y + m.e) * k - (this.textAlign === 'center' ? wide / 2 : this.textAlign === 'right' ? wide : 0),
        mid = (m.d * y + m.f) * k, high = parseFloat(/([\d.]+)px/.exec(this.font)![1]) * m.d * k * 0.35;
      if (s.trim()) seen.push({ s, l: at, r: at + wide, t: mid - high, b: mid + high });
      return max === undefined ? fill.call(this, s, x, y) : fill.call(this, s, x, y, max);
    };
    w.key('Enter'); w.key('Space'); w.step(120); w.key('KeyP');
    w.g.page = 'moves';
    for (const pad of [false, true]) {
      if (pad) w.plug(0);
      w.g.device = pad ? 'pad' : 'keys';
      for (const ch of w.everyone) {
        w.g.sim.f[0].ch = ch; w.g.moveList = 0; seen = []; w.g.draw();
        const list = seen;
        if (list.length < 40) found.push(`${ch}: only ${list.length} texts`);
        list.forEach((a, i) => list.slice(i + 1).forEach((b) => {
          if (a.s !== b.s && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b) found.push(`${ch}: ${a.s} / ${b.s}`);
        }));
      }
    }
    proto.fillText = fill;
    return found;
  });
  expect(clashes).toEqual([]);
});

test('results offer a rematch, other fighters and the main menu', async ({ page }) => {
  await setup(page);
  const end = () => run(page, (w) => {
    const { sim } = w.g;
    sim.phase = 'end'; sim.pt = 0;
    w.key('Enter'); // still mashing: ignored
    const early = w.g.sim === sim && w.g.sim.phase === 'end';
    w.step(70); w.g.draw();
    return early;
  });
  await run(page, (w) => { w.key('Enter'); w.key('Space'); w.step(200); });
  expect(await end()).toBe(true);
  // the winner stands clear of the text, which keeps to the left
  const [x, y] = await run(page, (w) => {
    const { cam, views, sim } = w.g, { head } = views[sim.winner].j;
    return cam.toScreen(head.x, head.y);
  });
  expect(x).toBeGreaterThan(0.55);
  expect(x).toBeLessThan(0.92);
  expect(y).toBeGreaterThan(0.5);
  expect(y).toBeLessThan(1);
  expect(await run(page, (w) => { w.key('Enter'); return [w.g.screen, w.g.sim.phase]; })).toEqual(['fight', 'intro']);
  await end();
  expect(await run(page, (w) => { w.key('ArrowDown'); w.key('Enter'); return [w.g.screen, w.g.mode, w.g.locked]; })).toEqual(['select', '1p', [false, false]]);
  await run(page, (w) => w.key('Space'));
  await end();
  expect(await run(page, (w) => { w.key('ArrowUp'); w.key('Enter'); return w.g.screen; })).toBe('title');
});

test('controls can be moved, work in a fight, and are still there after a reload', async ({ page }) => {
  await setup(page);
  // title > settings > controls > player 1 keyboard > light
  await run(page, (w) => {
    for (const k of ['ArrowUp', 'Enter']) w.key(k);
    for (let n = 0; n < 5; n++) w.key('ArrowDown');
    w.key('Enter'); w.key('Enter');
    for (let n = 0; n < 4; n++) w.key('ArrowDown');
    w.key('Enter'); w.g.draw(); w.key('KeyV'); w.g.draw();
  });
  // then player 1's controller: light goes on Y, so heavy takes X
  await run(page, (w) => {
    w.key('Escape'); w.key('ArrowDown'); w.plug(0); w.step();
    w.tap(0, 0); w.tap(0, 0); w.g.draw(); w.tap(0, 3); w.g.draw();
  });
  await page.reload();
  await page.waitForFunction(() => 'g' in window);
  const r = await run(page, (w) => {
    const saved = JSON.parse(localStorage.getItem('hemotrip.settings')!);
    w.g.render = w.g.show = () => {};
    w.key('Enter'); w.key('Space');
    while (w.g.sim.phase === 'intro') w.g.tick();
    w.key('KeyV'); w.step(3);
    return [saved.keys[0].lp, saved.pads[0].lp, saved.pads[0].hp, w.g.sim.f[0].st];
  });
  expect(r).toEqual([['KeyV'], [3], [2], 'attack']);
});

test('volume, shake and graphics are saved, and reset puts them back', async ({ page }) => {
  await setup(page);
  const saved = () => run(page, () => JSON.parse(localStorage.getItem('hemotrip.settings') ?? 'null'));
  await run(page, (w) => {
    w.key('ArrowUp'); w.key('Enter');
    w.key('ArrowDown'); w.key('ArrowRight'); // shake: reduced
    w.key('ArrowDown'); w.key('ArrowDown'); w.key('Enter'); w.key('Enter'); w.key('Enter'); // graphics: low
    w.key('ArrowDown'); w.key('Enter'); w.key('ArrowLeft'); w.key('ArrowLeft'); w.g.draw(); // master volume
    w.key('Escape');
  });
  expect(await saved()).toMatchObject({ shake: 'reduced', quality: 'low', volume: { master: 8 } });
  expect(await run(page, (w) => [w.g.scale, w.g.page, w.g.menu])).toEqual([1, 'settings', 4]);
  // reset asks twice
  await run(page, (w) => { w.key('ArrowDown'); w.key('ArrowDown'); w.key('Enter'); w.g.draw(); });
  expect(await saved()).not.toBeNull();
  await run(page, (w) => w.key('Enter'));
  expect(await saved()).toBeNull();
  expect(await run(page, (w) => w.g.scale)).toBe(2);
});
