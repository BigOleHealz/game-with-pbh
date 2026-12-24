import type { CharDef } from '../moves.ts';
import { brawler } from './brawler.ts';

/** The quickest of the brawlers. Light hits, a fastball, and little to protect him. */
export const ace: CharDef = {
  name: 'ACE',
  title: 'BOTTOM OF THE NINTH',
  kanji: '球',
  speed: 5.6,
  jump: 19.5,
  half: 34,
  height: 315,
  dmgTaken: 0.743,
  moves: {
    ...brawler,
    lp: { ...brawler.lp, s: 4, r: 9, dmg: 4 },
    hp: { ...brawler.hp, s: 12, dmg: 11 },
    air: { ...brawler.air, s: 6, dmg: 8 },
    sp: { ...brawler.sp, s: 19, dmg: 9, kb: 10, proj: { y: -200, speed: 21, box: [-22, -30, 44, 70] } },
    fsp: { ...brawler.fsp, s: 11, dmg: 12, adv: 21 },
  },
  ultra: { name: 'PERFECT GAME', every: 6, hits: 12, dmg: 2.2, end: 92, endDmg: 14, swap: 3 },
  finisher: {
    name: 'STRIKE THREE',
    zoom: 1.14,
    beats: [
      { do: 'close', to: 23, gap: 120 },
      { do: 'hit', at: 34, y: -140, gore: 2, kind: 'blunt' },
      { do: 'hit', at: 62, y: -190, gore: 3, kind: 'blunt' },
      { do: 'blink', at: 84, past: 130 },
      { do: 'hit', at: 96, y: -250, gore: 4, kind: 'blunt' },
    ],
    kill: { at: 128, style: 'petals', stop: 12 },
    end: 290,
  },
};
