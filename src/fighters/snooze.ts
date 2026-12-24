import type { CharDef } from '../moves.ts';
import { brawler } from './brawler.ts';

/** Never in a hurry. A slow, floating slipper to hide behind, and long, lazy kicks. */
export const snooze: CharDef = {
  name: 'SNOOZE',
  title: 'NOT A MORNING PERSON',
  kanji: '眠',
  speed: 5,
  jump: 18.5,
  half: 38,
  height: 318,
  dmgTaken: 0.742,
  moves: {
    ...brawler,
    lk: { ...brawler.lk, s: 8, dmg: 8, box: [20, -230, 155, 100] },
    alk: { ...brawler.alk, a: 14, dmg: 7.5 },
    clk: { ...brawler.clk, dmg: 7, box: [20, -60, 158, 60] },
    sp: { ...brawler.sp, s: 16, dmg: 9, hs: 25, proj: { y: -180, speed: 9, box: [-32, -45, 64, 100] } },
  },
  combos: {
    easy: ['lp', 'lk', 'hp'],
    medium: ['chp', 'jump', 'alp', 'alk', 'ahp'],
    hard: ['lp', 'lk', 'chp', 'jump', 'alk', 'ahp', 'lk', 'fsp'],
  },
  ultra: { name: 'RUDE AWAKENING', every: 7, hits: 10, dmg: 2.6, end: 90, endDmg: 14 },
  finisher: {
    name: 'LIGHTS OUT',
    zoom: 1.1,
    beats: [
      { do: 'close', to: 40, gap: 105 },
      { do: 'hit', at: 70, y: -260, gore: 3, kind: 'blunt' },
      { do: 'hit', at: 82, y: -200, gore: 3, kind: 'blunt' },
      { do: 'hit', at: 94, y: -260, gore: 4, kind: 'blunt' },
      { do: 'strain', from: 98, to: 122, every: 5, y: -250 },
    ],
    kill: { at: 130, style: 'burst', stop: 14 },
    end: 290,
  },
};
