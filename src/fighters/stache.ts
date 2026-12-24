import type { CharDef } from '../moves.ts';
import { brawler } from './brawler.ts';

/** Heavy hands. Slow to start, and the ground wave makes people come to him. */
export const stache: CharDef = {
  name: 'STACHE',
  title: 'BARON OF THE CAGE',
  kanji: '髭',
  speed: 4.8,
  jump: 18,
  half: 42,
  height: 320,
  dmgTaken: 0.715,
  moves: {
    ...brawler,
    lp: { ...brawler.lp, s: 6, dmg: 5 },
    hp: { ...brawler.hp, s: 14, dmg: 14, kb: 15, hs: 26 },
    ahp: { ...brawler.ahp, s: 9, dmg: 11.5, spike: 18 },
    chp: { ...brawler.chp, s: 10, dmg: 12, up: 18 },
    sp: {
      ...brawler.sp,
      s: 20,
      dmg: 10,
      kb: 5,
      hs: 28,
      gore: 3,
      up: 13,
      lvl: 'low',
      proj: { y: 0, speed: 11, box: [-36, -80, 72, 80], hitY: -80 },
    },
    fsp: { ...brawler.fsp, s: 13, dmg: 14, adv: 18 },
  },
  combos: {
    easy: ['lp', 'lk', 'hp'],
    medium: ['chp', 'jump', 'alp', 'alk', 'ahp'],
    hard: ['lp', 'chp', 'jump', 'alk', 'ahp', 'chp', 'jump', 'alk', 'ahp'],
  },
  ultra: { name: 'FIVE ROUND FUNERAL', every: 8, hits: 9, dmg: 2.9, end: 92, endDmg: 14 },
  finisher: {
    name: 'SPLIT DECISION',
    zoom: 1.02,
    beats: [
      { do: 'close', to: 23, gap: 95 },
      { do: 'hit', at: 26, y: -200, gore: 3, kind: 'blunt' },
      { do: 'lift', from: 28, to: 139, over: 34, height: 305, turn: -90 },
      { do: 'strain', from: 80, to: 138, every: 6, y: -330 },
    ],
    kill: { at: 140, style: 'tear', stop: 14 },
    end: 300,
  },
};
