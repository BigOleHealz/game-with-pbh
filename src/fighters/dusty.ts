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
  throws: {
    fwd: {
      name: 'BOOT HILL',
      path: [
        { at: 0, x: 88, y: 0, rot: 0 },
        { at: 14, x: 88, y: 0, rot: 0 },
        { at: 18, x: 82, y: -8, rot: 6 },
        { at: 24, x: 90, y: 0, rot: 0 },
        { at: 28, x: 82, y: -14, rot: 8 },
        { at: 36, x: 98, y: 0, rot: 0 },
      ],
      hits: [
        { at: 18, dmg: 3, y: -160, gore: 2, kind: 'blunt' },
        { at: 28, dmg: 4, y: -160, gore: 2, kind: 'blunt' },
      ],
      end: { at: 43, dmg: 7, y: -190, gore: 4, kind: 'blunt', vx: 19, vy: -8 },
      done: 62,
    },
    back: {
      name: 'OVER THE FENCE',
      path: [
        { at: 0, x: 88, y: 0, rot: 0 },
        { at: 14, x: 88, y: 0, rot: 0 },
        { at: 24, x: 20, y: -290, rot: 90 },
        { at: 33, x: -120, y: 0, rot: 180, slam: true },
        { at: 42, x: -125, y: -50, rot: 200 },
      ],
      hits: [{ at: 33, dmg: 6, y: -30, gore: 4, kind: 'blunt' }],
      end: { at: 46, dmg: 7, y: -120, gore: 4, kind: 'blunt', vx: 16, vy: -7 },
      turn: 35,
      done: 66,
    },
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
