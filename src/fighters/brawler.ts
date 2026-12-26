import type { Clutch, Move } from '../moves.ts';

/** Where the fighters who carry no weapon start from. Their punches and kicks are their own. */
export const brawler: Record<'sp' | 'super', Move> = {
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

/** What a powered-up special does to whoever it catches: the same, and every blow of it does this much more. */
export const harder = (hold: Clutch, by: number): Clutch => ({
  ...hold,
  hits: hold.hits.map((h) => ({ ...h, dmg: h.dmg * by, gore: h.gore + 1 })),
  end: { ...hold.end, dmg: hold.end.dmg * by, gore: hold.end.gore + 1 },
});
