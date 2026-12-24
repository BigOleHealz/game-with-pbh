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
  dmgTaken: 0.742,
  moves: {
    ...brawler,
    lp: { ...brawler.lp, s: 4, r: 9, dmg: 4 },
    hp: { ...brawler.hp, s: 12, dmg: 11 },
    alk: { ...brawler.alk, s: 5 },
    ahp: { ...brawler.ahp, s: 7, dmg: 9 },
    sp: { ...brawler.sp, s: 19, dmg: 9, kb: 10, proj: { y: -200, speed: 21, box: [-22, -30, 44, 70] } },
    fsp: { ...brawler.fsp, s: 11, dmg: 12, adv: 21 },
  },
  combos: {
    easy: ['lp', 'lk', 'hp'],
    medium: ['chp', 'jump', 'alp', 'alk', 'ahp'],
    hard: ['lp', 'lk', 'chp', 'jump', 'alp', 'alk', 'ahp', 'chp', 'sp'],
  },
  throws: {
    fwd: {
      name: 'FASTBALL',
      path: [
        { at: 0, x: 88, y: 0, rot: 0 },
        { at: 14, x: 88, y: 0, rot: 0 },
        { at: 24, x: 20, y: -385, rot: -90 },
        { at: 33, x: -50, y: -370, rot: -80 },
        { at: 39, x: 85, y: -330, rot: -90, slam: true },
      ],
      hits: [{ at: 18, dmg: 4, y: -170, gore: 2, kind: 'blunt' }],
      end: { at: 39, dmg: 9, y: -300, gore: 4, kind: 'blunt', vx: 20, vy: -4 },
      done: 60,
    },
    back: {
      name: 'HOME RUN',
      path: [
        { at: 0, x: 88, y: 0, rot: 0 },
        { at: 14, x: 88, y: 0, rot: 0 },
        { at: 24, x: 10, y: -340, rot: 80 },
        { at: 33, x: -100, y: -340, rot: 170 },
        { at: 43, x: -125, y: -170, rot: 250 },
      ],
      hits: [{ at: 18, dmg: 3, y: -170, gore: 1, kind: 'blunt' }],
      end: { at: 43, dmg: 10, y: -220, gore: 5, kind: 'blunt', vx: 15, vy: -17 },
      turn: 29,
      done: 66,
    },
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
