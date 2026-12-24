// Recorded sounds that replace generated ones: bones, flesh, the crowd and cries. Everything that uses a sound
// then plays the recordings, with a different one each time. Until they have loaded, or if they can't be, the
// generated ones play instead.
//
// src/recorded/SOURCES.md says where each came from. All of them are in the public domain (CC0). Nothing else
// goes in here: the repository is public, and most "royalty-free" licences forbid passing the files on. Never
// use anyone's voice without their say.
//
// To change or add one, edit the cuts in scripts/cut-recordings.mjs, run it, and put how many takes there are
// here. test/recordings.test.ts wants two or more of each, and less than 10 MB in all.
import type { Foley } from './foley.ts';
import type { Cry } from './voices.ts';

const files = (name: string, takes: number) =>
  Array.from({ length: takes }, (_, n) => new URL(`./recorded/${name}-${n + 1}.flac`, import.meta.url).href);
const all = <K extends string>(counts: Partial<Record<K, number>>, of = '') =>
  Object.fromEntries(
    Object.entries<number | undefined>(counts).map(([s, n]) => [s, files(of + s, n!)]),
  ) as Partial<Record<K, string[]>>;

export const RECORDINGS = all<Foley>({
  crack: 5,
  snap: 4,
  crunch: 4,
  skull: 4,
  spine: 3,
  grind: 4,
  wet: 5,
  squish: 5,
  slurp: 4,
  chew: 3,
  stab: 4,
  cleave: 4,
  splat: 3,
  gush: 3,
  rip: 4,
  gulp: 4,
  crowd: 3,
});

/** Who can be heard crying out. */
export type Cast = 'man' | 'woman';
/** Cries, which speaker.ts plays at the pitch of whoever is in pain. What the woman lacks is generated. */
export const CRY_RECORDINGS: Record<Cast, Partial<Record<Cry, string[]>>> = {
  man: all<Cry>(
    {
      effort: 4,
      grunt: 6,
      yell: 6,
      scream: 5,
      death: 4,
      gasp: 5,
      plea: 3,
      whimper: 4,
      choke: 4,
      gurgle: 3,
      muffled: 4,
      shriek: 4,
      laugh: 3,
      burp: 3,
      moo: 4,
    },
    'man-',
  ),
  woman: all<Cry>({ grunt: 2, yell: 3, scream: 4, shriek: 3, death: 2, gasp: 2 }, 'woman-'),
};
