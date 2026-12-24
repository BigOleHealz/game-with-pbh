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
  throws: {
    fwd: {
      name: 'BODY WORK',
      path: [
        { at: 0, x: 84, y: 0, rot: 0 },
        { at: 14, x: 84, y: 0, rot: 0 },
        { at: 18, x: 90, y: -6, rot: 10 },
        { at: 21, x: 84, y: 0, rot: 4 },
        { at: 24, x: 90, y: -8, rot: 12 },
        { at: 27, x: 84, y: 0, rot: 4 },
        { at: 30, x: 92, y: -10, rot: 14 },
        { at: 38, x: 84, y: 0, rot: 0 },
      ],
      hits: [
        { at: 18, dmg: 3, y: -190, gore: 2, kind: 'blunt' },
        { at: 24, dmg: 3, y: -190, gore: 2, kind: 'blunt' },
        { at: 30, dmg: 3, y: -190, gore: 3, kind: 'blunt' },
      ],
      end: { at: 41, dmg: 7, y: -270, gore: 5, kind: 'blunt', vx: 7, vy: -18 },
      done: 64,
    },
    back: {
      name: 'CAGE DROP',
      path: [
        { at: 0, x: 72, y: 0, rot: 0 },
        { at: 14, x: 72, y: 0, rot: 0 },
        { at: 24, x: 40, y: -190, rot: 60 },
        { at: 30, x: -50, y: -190, rot: 120 },
        { at: 36, x: -140, y: 0, rot: 185, slam: true },
      ],
      hits: [],
      end: { at: 37, dmg: 14, y: -30, gore: 6, kind: 'blunt', vx: 5, vy: -9 },
      done: 64,
    },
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
