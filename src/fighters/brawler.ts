import type { Move } from '../moves.ts';

/** Where the fighters who carry no weapon start from. Their punches and kicks are their own. */
export const brawler: Record<'sp' | 'fsp' | 'super', Move> = {
  sp: {
    s: 17,
    a: 2,
    r: 23,
    dmg: 9,
    box: [0, 0, 0, 0],
    kb: 8,
    hs: 23,
    gore: 2,
    kind: 'blunt',
    proj: { y: -190, speed: 13, box: [-28, -40, 56, 90] },
  },
  fsp: {
    s: 12,
    a: 13,
    r: 21,
    dmg: 13,
    box: [0, -260, 135, 200],
    kb: 14,
    hs: 27,
    gore: 4,
    kind: 'blunt',
    adv: 19,
    kd: true,
  },
  super: {
    s: 13,
    a: 13,
    r: 37,
    dmg: 4,
    box: [-10, -100, 165, 100],
    // low enough to jump over, unless they are already falling
    caught: [-10, -310, 165, 310],
    kb: 6,
    hs: 30,
    gore: 3,
    kind: 'blunt',
    adv: 23,
  },
};
