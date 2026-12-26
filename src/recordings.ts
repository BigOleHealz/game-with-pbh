// Recorded sounds that replace generated ones: bones, flesh, the crowd and cries. Everything that uses a sound
// then plays the recordings, with a different one each time. Until they have loaded, or if they can't be, the
// generated ones play instead.
//
// src/recorded/SOURCES.md says where each came from. All of them are in the public domain (CC0). Nothing else
// goes in here: the repository is public, and most "royalty-free" licences forbid passing the files on. Never
// use anyone's voice without their say.
//
// To change or add one, edit the cuts in scripts/cut-recordings.mjs, run it, and put how many takes there are
// here. test/recordings.test.ts wants two or more of each, and less than 12 MB in all.
import type { Foley } from './foley.ts';
import type { Cry } from './voices.ts';

const files = (name: string, takes: number) =>
  Array.from({ length: takes }, (_, n) => new URL(`./recorded/${name}-${n + 1}.flac`, import.meta.url).href);
const all = <K extends string>(counts: Partial<Record<K, number>>, of = '') =>
  Object.fromEntries(
    Object.entries<number | undefined>(counts).map(([s, n]) => [s, files(of + s, n!)]),
  ) as Partial<Record<K, string[]>>;

export const RECORDINGS = all<Foley>({
  crack: 9,
  snap: 7,
  crunch: 8,
  skull: 6,
  spine: 5,
  grind: 6,
  wet: 9,
  squish: 10,
  slurp: 7,
  chew: 6,
  stab: 6,
  cleave: 6,
  splat: 6,
  gush: 5,
  rip: 6,
  gulp: 4,
  crowd: 3,
  slap: 5,
  boot: 5,
  pad: 5,
  sock: 5,
  jingle: 4,
  swish: 5,
});

/** Who can be heard crying out. */
export type Cast = 'man' | 'woman' | 'pig' | 'beast' | 'fool' | 'vermin';
/** Cries. speaker.ts plays the man's at the pitch of whoever is in pain, and the others as they are. What somebody
 *  lacks is the man's, except for the woman, who gets a generated one. */
export const CRY_RECORDINGS: Record<Cast, Partial<Record<Cry, string[]>>> = {
  man: all<Cry>(
    {
      effort: 8,
      grunt: 8,
      yell: 12,
      scream: 12,
      death: 8,
      gasp: 5,
      plea: 4,
      whimper: 6,
      choke: 5,
      gurgle: 4,
      muffled: 6,
      shriek: 8,
      laugh: 8,
      burp: 3,
      moo: 4,
    },
    'man-',
  ),
  woman: all<Cry>({ grunt: 2, yell: 3, scream: 5, shriek: 3, death: 2, gasp: 2 }, 'woman-'),
  pig: all<Cry>({ effort: 2, grunt: 3, yell: 3, scream: 4, shriek: 3, death: 2, laugh: 2 }, 'pig-'),
  beast: all<Cry>({ yell: 3, scream: 4, shriek: 3, death: 2, laugh: 2 }, 'beast-'),
  fool: all<Cry>({ yell: 3, scream: 3, shriek: 2, death: 2, laugh: 3 }, 'fool-'),
  vermin: all<Cry>({ grunt: 2, yell: 3, scream: 3, shriek: 2, death: 2, laugh: 3 }, 'vermin-'),
};

/** How many fighters divide the man's cries between them, so that no two scream with the same recordings. */
const SHARES = 4;
/** One fighter's part of the man's recordings of a cry. Where there are too few to go round, they get them all. */
export const shareOf = <T>(all: T[], share: number): T[] =>
  all.length < SHARES * 2 ? all : all.filter((_, i) => i % SHARES === share % SHARES);
