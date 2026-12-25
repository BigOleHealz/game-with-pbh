// The boss has the appetite of the oni, and the reach of a much bigger animal.
import type { Encore, Fatality, Spot } from '../moves.ts';
import type { Cut } from '../ultimates/show.ts';
import { cuts as oni, endings as scenes, WISHES } from './gozan.ts';
import type { Cuts } from './index.ts';

const taller = (s: Spot): Spot => ({ ...s, x: s.x * 1.2, y: s.y && s.y * 1.28 });
const grown = (name: string, e: Fatality): Fatality => ({
  ...e,
  name,
  own: e.own.map(taller),
  foe: e.foe.map(taller),
});
export const endings: Record<Encore, Fatality> = {
  second: grown('SPARE RIBS', scenes.second),
  secret: grown('WHOLE HOG', scenes.secret),
};

/** The same scene, further away and in the colours of a pink neon church. */
const holy = (c: Cut): Cut => ({
  ...c,
  dye: [1.2, 0.5, 0.75],
  act: {
    ...c.act,
    shots: c.act.shots.map((s) => ({
      ...s,
      zoom: s.zoom * 0.86,
      h: s.look ? s.h : s.h && s.h * 1.18,
      to: s.to && { ...s.to, ...(s.to.zoom && { zoom: s.to.zoom * 0.86 }) },
    })),
  },
});
export const cuts: Cuts = (attacks, poses) => {
  const { first, second, secret } = oni(attacks, poses);
  // hooves can't hold a wishbone, so the scene ends on the kill
  const { act } = first,
    whole: Cut = {
      ...first,
      set: undefined,
      act: {
        ...act,
        shots: act.shots.filter((s) => s.at < WISHES),
        cues: act.cues.filter(([at]) => at < WISHES),
        faces: act.faces?.filter(([at]) => at < WISHES),
      },
    };
  return { first: holy(whole), second: holy(second), secret: holy(secret) };
};
