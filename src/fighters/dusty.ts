import type { CharDef } from '../moves.ts';
import { brawler } from './brawler.ts';

/** Fights from far away: a quick, flat shot, and a boot to keep people there. */
export const dusty: CharDef = {
  name: 'DUSTY',
  title: 'THE LAST GENTLEMAN',
  kanji: '荒',
  speed: 4.9,
  jump: 18,
  half: 38,
  height: 320,
  dmgTaken: 0.702,
  moves: {
    ...brawler,
    lk: { ...brawler.lk, box: [20, -230, 155, 100], kb: 14 },
    alk: { ...brawler.alk, box: [-10, -170, 162, 170] },
    sp: { ...brawler.sp, s: 15, dmg: 8, proj: { y: -190, speed: 17, box: [-28, -40, 56, 90] } },
  },
  combos: {
    easy: ['lp', 'lk', 'hp'],
    medium: ['chp', 'jump', 'alp', 'alk', 'ahp'],
    hard: ['lp', 'lk', 'chp', 'jump', 'alk', 'ahp', 'chp', 'sp'],
  },
  ultra: { name: 'HIGH NOON', every: 7, hits: 10, dmg: 2.6, end: 90, endDmg: 14 },
  finisher: {
    name: 'BURIED AT DAWN',
    zoom: 1.12,
    beats: [
      { do: 'close', to: 23, gap: 110 },
      { do: 'hit', at: 30, y: -120, gore: 3, kind: 'blunt' },
      { do: 'hit', at: 62, y: -250, gore: 4, kind: 'blunt' },
      { do: 'strain', from: 68, to: 116, every: 6, y: -270 },
    ],
    kill: { at: 124, style: 'burst', stop: 14 },
    end: 290,
  },
};
