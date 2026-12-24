import { expect, test } from '@playwright/test';
import { run, setup } from './drive.ts';

test('voices take the place of words on the screen, and the words are back when voices are off', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  await page.keyboard.press('KeyB'); // a real press: made-up ones don't count for the browser
  await page.waitForFunction(() => (window as any).g.snd.on, null, { polling: 100 });
  const r = await run(page, (w) => {
    const { g } = w,
      sp = g.speaker,
      said: { slot: string; text: string }[] = [],
      play = sp.play.bind(sp);
    sp.play = (slot: any, who: any, l: any, ...rest: any[]) => {
      const ok = play(slot, who, l, ...rest);
      if (ok) said.push({ slot: String(slot), text: l.text });
      return ok;
    };
    const boss = () => said.splice(0).filter((s) => s.slot === 'boss').map((s) => s.text);
    const menu = [...said];
    w.key('Enter'); w.key('Space');
    const out: Record<string, { said: string[]; words: string | null }> = {};
    const note = (k: string) => { out[k] = { said: boss(), words: g.hud.call?.s ?? null }; };
    note('round');
    g.inputs = () => [w.noInput(), w.noInput()];
    w.step(110);
    note('fight');
    const [a, b] = g.sim.f;
    const hit = { e: 'hit', x: 0, y: -150, dir: 1, gore: 1, kind: 'blunt', vic: 1, dmg: 5, power: 'light' };
    for (const n of [4, 5]) { sp.hush(); a.combo = n; g.on(hit); note(`combo${n}`); }
    a.mv = 'super'; sp.hush(); g.on(hit); note('ultimate'); a.mv = null;
    b.hp = 0;
    g.on({ e: 'ko' });
    const death = said.some((s) => s.slot === '1');
    note('ko');
    g.on({ e: 'ko' }); g.on({ e: 'crush', vic: 1, x: 0 });
    note('crush');
    g.on({ e: 'finishThem' }); note('finish');
    g.on({ e: 'dice', vic: 1, style: 'petals' }); note('dice');
    g.sim.fatal = true;
    g.on({ e: 'dice', vic: 1, style: 'head' });
    const headless = sp.now[1] === null;
    note('fatal');
    g.sim.fatal = false;
    g.on({ e: 'win', who: 0, perfect: true, gore: true }); note('perfect');
    sp.hush();
    g.on({ e: 'superStart', who: 0 });
    const line = said.splice(0);
    const fights = Array.from({ length: 12 }, () => { g.on({ e: 'fight' }); return boss()[0]; });
    // turned down in the settings
    const { volume } = w.settings;
    volume.voices = 0;
    g.hud.call = null; g.on({ e: 'fight' }); note('silent');
    volume.voices = 10;
    // back on the title, everyone shuts up
    g.on({ e: 'fight' }); g.home();
    return { menu, out, death, headless, line, fights, left: Object.values(sp.now).filter(Boolean).length };
  });
  expect(r.menu).toEqual([]);
  for (const k of ['round', 'fight', 'combo5', 'ko', 'finish', 'dice', 'perfect']) {
    expect(r.out[k].said, k).toHaveLength(1);
    expect(r.out[k].words, k).toBeNull();
  }
  expect(r.out.crush.said).toHaveLength(2);
  expect(r.out.crush.words).toBeNull();
  expect(r.out.combo4.said).toEqual([]);
  expect(r.out.ultimate.said).toEqual([]);
  expect(r.death).toBe(true);
  expect(r.headless).toBe(true);
  expect(['Obliterated!', 'Get a mop!']).toContain(r.out.fatal.said[0]);
  expect(r.out.fatal.words).toBeNull();
  expect(r.line.filter((s) => s.slot === '0')).toHaveLength(1);
  expect(r.fights.filter((t, i) => i && t === r.fights[i - 1])).toEqual([]);
  expect(new Set(r.fights).size).toBe(3);
  expect(r.out.silent).toEqual({ said: [], words: 'BLEED!' });
  expect(r.left).toBe(0);
  expect(errors).toEqual([]);
});
