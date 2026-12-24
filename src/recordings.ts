// Recorded sounds that replace generated ones. There are none yet. To swap one in, put its files in
// src/recorded/ and add an entry here:
//
//   snap: {
//     files: [1, 2].map((n) => new URL(`./recorded/snap-${n}.ogg`, import.meta.url).href),
//     licence: 'CC0',
//     from: 'https://…',
//   },
//
// Everything that uses the sound then plays the recording, with a different file each time. Until it has
// loaded, or if it can't be, the generated sound plays instead. test/sound.test.ts wants a licence and a
// source for each, two files or more, and less than 10 MB in all. Never use anyone's voice without their say.
import type { Foley } from './foley.ts';

export interface Recording {
  files: string[];
  licence: string;
  /** Where it came from. */
  from: string;
}
export const RECORDINGS: Partial<Record<Foley, Recording>> = {};
