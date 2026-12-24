import { expect, test } from '@playwright/test';
import { run, setup } from './drive.ts';

test('controllers shake harder for harder hits, and ones that cannot shake do no harm', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  const got = await run(page, (w) => {
    const felt: { pad: number; force: number; ms: number }[] = [];
    const listen = (i: number) => {
      w.slots[i].vibrationActuator.playEffect = async (_: string, o: any) => { felt.push({ pad: i, force: o.strongMagnitude + o.weakMagnitude, ms: o.duration }); };
    };
    w.plug(0); w.plug(1); listen(0); listen(1);
    w.key('ArrowDown'); w.key('Enter');
    w.tap(0, 0); w.tap(1, 0); w.tap(0, 0); w.tap(1, 0);
    if (w.g.screen === 'arena') w.tap(0, 0);
    felt.length = 0;
    const hit = (power: string, counter = false, off = false): any => {
      felt.length = 0;
      w.g.on({ e: 'hit', x: 0, y: -150, dir: 1, gore: 1, kind: 'blunt', vic: 1, dmg: 5, power, counter });
      if (off) return felt.length;
      const [a, b] = [0, 1].map((i) => felt.find((f) => f.pad === i)!);
      return { hurt: b.force * b.ms, gave: a.force * a.ms };
    };
    const all = [hit('light'), hit('heavy'), hit('special'), hit('special', true), hit('kill')];
    // switched off in the settings
    w.key('KeyP'); w.g.page = 'settings'; w.g.menu = 2; w.key('Enter'); w.key('Enter'); // full, reduced, off
    const off = hit('kill', false, true);
    w.key('Enter'); w.key('Escape'); w.key('KeyP');
    // a browser with no actuator, one without playEffect, one that throws and one that refuses
    for (const v of [undefined, null, {}, { playEffect() { throw new Error('no'); } }, { playEffect: () => Promise.reject(new Error('no')) }, { playEffect: () => undefined }]) {
      w.slots[1].vibrationActuator = v;
      w.g.on({ e: 'hit', x: 0, y: -150, dir: 1, gore: 1, kind: 'blunt', vic: 1, dmg: 5, power: 'kill' });
    }
    w.step(2);
    return { all, off, screen: w.g.screen };
  });
  expect(got.screen).toBe('fight');
  expect(got.off).toBe(0);
  for (const [i, h] of got.all.entries()) {
    expect(h.hurt).toBeGreaterThan(h.gave);
    if (i) expect(h.hurt).toBeGreaterThan(got.all[i - 1].hurt);
  }
  expect(errors).toEqual([]);
});

test('during a fight, blood on the camera and lettering stay out of the way', async ({ page }) => {
  await setup(page);
  const r = await run(page, (w) => {
    w.key('Enter'); w.key('Space');
    while (w.g.sim.phase === 'intro') w.g.tick();
    for (let n = 0; n < 30; n++) w.g.on({ e: 'hit', x: 0, y: -150, dir: 1, gore: 7, kind: 'blunt', vic: 1, dmg: 5, power: 'special', counter: true });
    w.g.draw();
    const { lens, words } = w.g.fx;
    return { n: lens.length, inWay: lens.filter((l: any) => l.x > 150 && l.x < 1130).length, low: words.filter((q: any) => q.y > -370).length };
  });
  expect(r).toEqual({ n: 22, inWay: 0, low: 0 });
});
