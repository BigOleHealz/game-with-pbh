export type CharId = 'vesna' | 'gozan';
export type Kind = 'slash' | 'blunt';

/** Frame data at 60fps. box = [forward offset, top (negative is up), width, height]. */
export interface Move {
  s: number;
  a: number;
  r: number;
  dmg: number;
  box: [number, number, number, number];
  kb: number;
  hs: number;
  gore: number;
  kind: Kind;
  up?: number;
  kd?: boolean;
  lvl?: 'low' | 'over';
  adv?: number;
  proj?: boolean;
}
export type MoveId = 'lp' | 'hp' | 'lk' | 'cl' | 'chp' | 'clk' | 'air' | 'sp' | 'fsp' | 'super';

export interface CharDef {
  name: string;
  title: string;
  kanji: string;
  speed: number;
  jump: number;
  half: number;
  height: number;
  dmgTaken: number;
  finisher: string;
  superName: string;
  moves: Record<MoveId, Move>;
}

export const CHARS: Record<CharId, CharDef> = {
  vesna: {
    name: 'VESNA KUROI',
    title: 'THE PALE GUILLOTINE',
    kanji: '斬',
    speed: 5.4,
    jump: 19,
    half: 32,
    height: 300,
    dmgTaken: 0.82,
    finisher: 'THOUSAND PETALS',
    superName: 'WHITE FUNERAL',
    moves: {
      lp: { s: 5, a: 3, r: 10, dmg: 4, box: [30, -250, 145, 60], kb: 5, hs: 16, gore: 1, kind: 'slash' },
      hp: {
        s: 13,
        a: 4,
        r: 21,
        dmg: 11,
        box: [10, -300, 175, 260],
        kb: 10,
        hs: 24,
        gore: 3,
        kind: 'slash',
        adv: 5,
      },
      lk: {
        s: 8,
        a: 4,
        r: 13,
        dmg: 7,
        box: [20, -230, 140, 90],
        kb: 9,
        hs: 18,
        gore: 1,
        kind: 'blunt',
        adv: 2,
      },
      cl: { s: 5, a: 3, r: 9, dmg: 4, box: [20, -150, 170, 60], kb: 5, hs: 15, gore: 1, kind: 'slash' },
      chp: {
        s: 8,
        a: 5,
        r: 24,
        dmg: 10,
        box: [10, -380, 130, 350],
        kb: 4,
        hs: 30,
        gore: 3,
        kind: 'slash',
        up: 17,
      },
      clk: {
        s: 8,
        a: 4,
        r: 17,
        dmg: 6,
        box: [20, -60, 145, 60],
        kb: 5,
        hs: 20,
        gore: 1,
        kind: 'blunt',
        kd: true,
        lvl: 'low',
      },
      air: {
        s: 6,
        a: 14,
        r: 4,
        dmg: 8,
        box: [-10, -220, 170, 240],
        kb: 7,
        hs: 20,
        gore: 2,
        kind: 'slash',
        lvl: 'over',
      },
      sp: {
        s: 16,
        a: 2,
        r: 22,
        dmg: 9,
        box: [0, 0, 0, 0],
        kb: 9,
        hs: 22,
        gore: 2,
        kind: 'slash',
        proj: true,
      },
      fsp: {
        s: 11,
        a: 12,
        r: 20,
        dmg: 13,
        box: [0, -240, 180, 180],
        kb: 12,
        hs: 26,
        gore: 4,
        kind: 'slash',
        adv: 22,
        kd: true,
      },
      super: {
        s: 6,
        a: 16,
        r: 28,
        dmg: 4,
        box: [-10, -300, 200, 300],
        kb: 6,
        hs: 30,
        gore: 3,
        kind: 'slash',
        adv: 26,
      },
    },
  },
  gozan: {
    name: 'GOZAN',
    title: 'ASH ONI OF THE NINTH PIT',
    kanji: '鬼',
    speed: 4.8,
    jump: 18,
    half: 46,
    height: 330,
    dmgTaken: 0.59,
    finisher: 'WISHBONE',
    superName: 'NINE PITS POUNDING',
    moves: {
      lp: { s: 6, a: 3, r: 10, dmg: 5, box: [30, -270, 145, 70], kb: 6, hs: 16, gore: 1, kind: 'blunt' },
      hp: {
        s: 15,
        a: 4,
        r: 21,
        dmg: 14,
        box: [20, -290, 170, 120],
        kb: 15,
        hs: 26,
        gore: 3,
        kind: 'blunt',
        adv: 7,
      },
      lk: {
        s: 10,
        a: 4,
        r: 15,
        dmg: 8,
        box: [20, -230, 145, 100],
        kb: 12,
        hs: 20,
        gore: 1,
        kind: 'blunt',
        adv: 2,
      },
      cl: { s: 6, a: 3, r: 10, dmg: 5, box: [20, -170, 145, 70], kb: 6, hs: 15, gore: 1, kind: 'blunt' },
      chp: {
        s: 10,
        a: 5,
        r: 26,
        dmg: 12,
        box: [10, -400, 125, 360],
        kb: 5,
        hs: 30,
        gore: 3,
        kind: 'blunt',
        up: 18,
      },
      clk: {
        s: 10,
        a: 4,
        r: 18,
        dmg: 7,
        box: [20, -60, 150, 60],
        kb: 6,
        hs: 20,
        gore: 1,
        kind: 'blunt',
        kd: true,
        lvl: 'low',
      },
      air: {
        s: 9,
        a: 14,
        r: 4,
        dmg: 10,
        box: [-10, -230, 145, 250],
        kb: 8,
        hs: 22,
        gore: 2,
        kind: 'blunt',
        lvl: 'over',
      },
      sp: {
        s: 20,
        a: 2,
        r: 24,
        dmg: 10,
        box: [0, 0, 0, 0],
        kb: 5,
        hs: 28,
        gore: 3,
        kind: 'blunt',
        proj: true,
        up: 13,
        lvl: 'low',
      },
      fsp: {
        s: 14,
        a: 14,
        r: 22,
        dmg: 14,
        box: [0, -270, 110, 220],
        kb: 17,
        hs: 28,
        gore: 4,
        kind: 'blunt',
        adv: 17,
        kd: true,
      },
      super: {
        s: 8,
        a: 18,
        r: 30,
        dmg: 4,
        box: [-10, -320, 150, 320],
        kb: 6,
        hs: 30,
        gore: 3,
        kind: 'blunt',
        adv: 21,
      },
    },
  },
};
