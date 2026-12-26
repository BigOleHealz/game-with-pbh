// Who sounds like what, and everything they say. All lines were written for this game, and none of the voices
// is meant to sound like a real person. Cries are recordings where recordings.ts has them. `say` spells a line
// in the sounds listed in voice.ts.
import type { CharId, Encore } from './moves.ts';
import type { Cast } from './recordings.ts';
import type { BackdropId } from './stages.ts';
import type { Line, Throat } from './voice.ts';

const line = (text: string, say: string, tune?: number[]): Line => ({ text, say, tune });

export const ANNOUNCER: Throat = { pitch: 82, size: 0.9, growl: 0.42, breath: 0.12, speed: 0.92, drive: 1.7 };

/** What the announcer says when. One is picked each time, never the same as the last. */
export const CALLS = {
  round1: [line('Round one!', 'r aw1 n d w ah2 n'), line('First course!', 'f er1 s t k ao2 r s')],
  round2: [line('Round two!', 'r aw1 n d t uw2'), line('Second helping!', 's eh1 k ax n d hh eh1 l p ih ng')],
  final: [line('Final round!', 'f ay1 n ax l r aw2 n d'), line('Last bite!', 'l ae1 s t b ay2 t')],
  sudden: [
    line('Sudden death!', 's ah1 d ax n d eh2 th'),
    line('Next drop wins!', 'n eh1 k s t d r aa1 p w ih1 n z'),
  ],
  fight: [
    line('Bleed!', 'b l iy2 d', [1.25, 1.35, 1.2, 0.8]),
    line('Fight!', 'f ay2 t', [1.2, 1.4, 1.2, 0.85]),
    line('Make a mess!', 'm ey1 k ax m eh2 s', [1.1, 1.1, 1.35, 0.85]),
  ],
  ko: [
    line('Slain!', 's l ey2 n'),
    line('Dead meat!', 'd eh1 d m iy2 t'),
    line('Down they go!', 'd aw1 n dh ey g ow2'),
    line('That was a spine!', 'dh ae1 t w ax z ax s p ay2 n'),
  ],
  draw: [
    line('Nobody wins!', 'n ow1 b aa d iy w ih1 n z'),
    line('Everybody dies!', 'eh1 v r iy b aa d iy d ay2 z'),
  ],
  finish: [
    line('End them!', 'eh2 n d dh eh1 m', [1.2, 1.3, 1, 0.75]),
    line('Open them up!', 'ow1 p ax n dh ax m ah2 p'),
    line('No leftovers!', 'n ow1 l eh1 f t ow v er1 z'),
  ],
  crush: [line('Flattened!', 'f l ae2 t ax n d'), line('Pancake!', 'p ae1 n k ey2 k')],
  burst: [line('Obliterated!', 'ax b l ih1 t er ey2 t ih d'), line('Get a mop!', 'g eh1 t ax m aa2 p')],
  perfect: [
    line('Not a scratch!', 'n aa1 t ax s k r ae2 t sh'),
    line('Spotless! Disgusting!', 's p aa1 t l ax s _ d ih s g ah2 s t ih ng'),
  ],
  combo5: [
    line('Juicy!', 'd sh uw1 s iy1', [1, 1.2, 1.1]),
    line('Tasty!', 't ey1 s t iy1', [1, 1.2, 1.1]),
    line('Tender!', 't eh1 n d er1', [1, 1.2, 1.1]),
  ],
  combo8: [
    line('Butchery!', 'b uh1 t sh er iy1', [1.2, 1.3, 1.1]),
    line('Oh, that is sick!', 'ow2 dh ae1 t ih z s ih1 k', [0.9, 1.3, 1.2, 1]),
  ],
} satisfies Record<string, Line[]>;
export type Call = keyof typeof CALLS;

export interface Voice {
  throat: Throat;
  /** Whose recorded cries they use. A man's, unless this says otherwise. */
  cast?: Cast;
  /** Which part of the man's recordings are theirs, if they have none of their own: see shareOf in recordings.ts. */
  share?: number;
  /** For '... wins!'. */
  name: string;
  /** The finisher's name, which the announcer calls out over the pieces. */
  finisher: Line;
  /** And those of the other two. */
  endings: Record<Encore, Line>;
  /** The signature line comes first. Said on the ultimate and after winning the match, in turn. */
  lines: Line[];
}
export const VOICES: Record<CharId, Voice> = {
  vesna: {
    throat: { pitch: 205, size: 1.14, growl: 0.02, breath: 0.4, speed: 0.95, drive: 1.6 },
    cast: 'woman',
    name: 'v eh1 s n ax',
    finisher: line('Thousand Petals!', 'th aw1 z ax n d p eh2 t ax l z'),
    endings: {
      second: line('Unravelled!', 'ah n r ae2 v ax l d'),
      secret: line('Omakase!', 'ow m ax k aa2 s ey'),
    },
    lines: [
      line('Hold still, and bloom.', 'hh ow1 l d s t ih1 l _ ae n d b l uw1 m'),
      line('You cut so easily.', 'y uw k ah1 t s ow iy1 z ih l iy'),
    ],
  },
  gozan: {
    throat: { pitch: 58, size: 0.76, growl: 0.75, breath: 0.2, speed: 0.88, drive: 3 },
    cast: 'beast',
    name: 'g ow1 z aa n',
    finisher: line('Wishbone!', 'w ih1 sh b ow2 n'),
    endings: {
      second: line('Backbone!', 'b ae1 k b ow2 n'),
      secret: line('Second helping!', 's eh1 k ax n d hh eh2 l p ih ng'),
    },
    lines: [
      line('The pit is hungry!', 'dh ax p ih1 t ih z hh ah1 ng g r iy'),
      line('I will wear your bones.', 'ay1 w ih l w eh1 r y ao r b ow1 n z'),
    ],
  },
  dusty: {
    throat: { pitch: 104, size: 0.95, growl: 0.12, breath: 0.15, speed: 0.86, drive: 1.8 },
    share: 0,
    name: 'd ah1 s t iy',
    finisher: line('Buried at dawn!', 'b eh1 r iy d ae t d ao2 n'),
    endings: {
      second: line('Cattle drive!', 'k ae1 t ax l d r ay2 v'),
      secret: line('Pinata!', 'p ih n y aa2 t ax'),
    },
    lines: [
      line('Nothing personal, partner.', 'n ah1 th ih ng p er1 s ax n ax l _ p aa1 r t n er'),
      line('Mind the boots.', 'm ay1 n d dh ax b uw1 t s'),
    ],
  },
  ace: {
    throat: { pitch: 142, size: 1.02, growl: 0.06, breath: 0.12, speed: 1.12, drive: 1.8 },
    share: 1,
    name: 'ey1 s',
    finisher: line('Strike three!', 's t r ay1 k th r iy2'),
    endings: {
      second: line('Down the middle!', 'd aw1 n dh ax m ih2 d ax l'),
      secret: line('Ballpark frank!', 'b ao1 l p aa r k f r ae2 ng k'),
    },
    lines: [
      line('Batter up!', 'b ae1 t er ah2 p', [1, 1.1, 1.4, 1]),
      line('And the crowd goes wild!', 'ae n d dh ax k r aw1 d g ow z w ay2 l d'),
    ],
  },
  stache: {
    throat: { pitch: 90, size: 0.9, growl: 0.4, breath: 0.12, speed: 1, drive: 2.3 },
    share: 2,
    name: 's t ae1 sh',
    finisher: line('Split decision!', 's p l ih1 t d ih s ih2 zh ax n'),
    endings: {
      second: line('Inside out!', 'ih1 n s ay d aw2 t'),
      secret: line('Speed bag!', 's p iy1 d b ae2 g'),
    },
    lines: [
      line('Ding ding, sunshine!', 'd ih1 ng d ih1 ng _ s ah1 n sh ay1 n'),
      line('Who is next?', 'hh uw1 ih z n eh1 k s t'),
    ],
  },
  snooze: {
    throat: { pitch: 112, size: 0.98, growl: 0.05, breath: 0.45, speed: 0.76, drive: 1.5 },
    share: 3,
    name: 's n uw1 z',
    finisher: line('Lights out!', 'l ay1 t s aw2 t'),
    endings: {
      second: line('Bedtime!', 'b eh1 d t ay2 m'),
      secret: line('Sleeping bag!', 's l iy1 p ih ng b ae2 g'),
    },
    lines: [
      line('Five more minutes.', 'f ay1 v m ao1 r m ih1 n ax t s', [1, 0.95, 0.9, 0.7]),
      line('Wake me when it is over.', 'w ey1 k m iy w eh n ih t s ow1 v er', [1, 0.95, 0.9, 0.7]),
    ],
  },
  nibbles: {
    // far too deep for the size of them
    throat: { pitch: 58, size: 0.86, growl: 0.55, breath: 0.2, speed: 0.94, drive: 2.4 },
    cast: 'vermin',
    name: 'n ih1 b ax l z',
    finisher: line('Bite sized!', 'b ay1 t s ay2 z d'),
    endings: {
      second: line('Inside job!', 'ih1 n s ay2 d d sh ao2 b'),
      secret: line('Puppet show!', 'p ah1 p ih t sh ow2'),
    },
    lines: [
      line('You look delicious.', 'y uw1 l uh1 k d ax l ih2 sh ax s', [1.2, 1.1, 1.35, 0.9]),
      line('Pet me. I dare you.', 'p eh1 t m iy2 _ ay d eh1 r y uw2', [1.3, 1.2, 1, 0.8]),
    ],
  },
  folly: {
    throat: { pitch: 168, size: 1.06, growl: 0.16, breath: 0.22, speed: 1.14, drive: 2 },
    cast: 'fool',
    name: 'f aa1 l iy',
    finisher: line('Sawn in half!', 's ao1 n ih n hh ae2 f'),
    endings: {
      second: line('Hand puppet!', 'hh ae1 n d p ah2 p ih t'),
      secret: line('Balloon animal!', 'b ax l uw1 n ae2 n ih m ax l'),
    },
    lines: [
      line('Pick a card. Any card.', 'p ih1 k ax k aa1 r d _ eh1 n iy k aa2 r d', [1, 1.3, 1.1, 1.5, 0.9]),
      line('Nothing up my sleeve!', 'n ah1 th ih ng ah1 p m ay s l iy2 v', [1, 1.2, 1.4, 1]),
      line('Why so quiet?', 'w ay1 s ow k w ay2 ax t', [1.1, 1, 1.5]),
    ],
  },
  swine: {
    throat: { pitch: 47, size: 0.66, growl: 0.6, breath: 0.3, speed: 0.8, drive: 2.8 },
    cast: 'pig',
    name: 's w ay1 n d ih v ay2 n',
    finisher: line('Halo goodbye!', 'hh ey1 l ow g uh2 d b ay1'),
    endings: {
      second: line('Spare ribs!', 's p eh1 r r ih2 b z'),
      secret: line('The Wurst!', 'dh ax w er1 s t'),
    },
    lines: [
      line('You are what I eat.', 'y uw1 aa r w ah1 t ay iy2 t'),
      line('Say grace.', 's ey1 g r ey2 s'),
    ],
  },
};
/** Each arena's own finisher. */
export const FEASTS: Record<BackdropId, Line> = {
  lake: line('Feed the eye!', 'f iy1 d dh iy ay2'),
  abattoir: line('Prime cuts!', 'p r ay1 m k ah2 t s'),
  carnival: line('Grand prize!', 'g r ae2 n d p r ay1 z'),
  theatre: line('Second opinion!', 's eh1 k ax n d ax p ih2 n y ax n'),
};
export const wins = (ch: CharId): Line =>
  line(`${ch} wins!`, `${VOICES[ch].name} w ih2 n z`, [1.05, 1.1, 1.15, 0.8]);

const cry = (say: string, tune: number[], rough: number): Line => ({ text: '', say, tune, rough });
/** Noises every fighter makes in their own voice, from the least to the most pain. */
export const CRIES = {
  effort: [
    cry('hh ah1', [1.5, 1.3, 1], 0.15),
    cry('hh eh1', [1.3, 1.6, 1.2], 0.15),
    cry('y ah1', [1.3, 1.7, 1.2], 0.2),
    cry('hh ao1', [1.2, 1.4, 1], 0.2),
  ],
  grunt: [
    cry('ah1 g', [1.6, 1.2, 0.9], 0.25),
    cry('uh1 m', [1.4, 1.1, 0.8], 0.25),
    cry('ao1 f', [1.7, 1.2, 0.9], 0.25),
    cry('eh1 n', [1.5, 1.3, 0.9], 0.25),
  ],
  yell: [
    cry('hh aa1 ah1', [1.8, 2.2, 1.6, 1.1], 0.35),
    cry('ae1 ah1 g', [2, 2.1, 1.5, 1], 0.35),
    cry('ao1 aa1', [1.6, 2.1, 1.7, 1.1], 0.35),
  ],
  scream: [
    cry('hh aa2 ah1', [2.2, 2.9, 2.7, 1.6], 0.5),
    cry('ae2 aa1 ah', [2.6, 3, 2.5, 1.4], 0.5),
    cry('n ow2 ow1', [2, 2.8, 2.6, 1.5], 0.5),
  ],
  // the last thing they do. It ends under all that blood
  death: [
    cry('ae2 aa2 ah1 g ah g uh', [2.6, 3.1, 2.8, 1.7, 0.9, 0.7], 0.6),
    cry('hh aa2 aa2 ah g l ah g', [2.2, 3, 3.2, 2, 1, 0.7], 0.6),
    cry('n ow2 aa2 ah1 g l uh', [2, 2.7, 3, 1.9, 0.9, 0.7], 0.6),
  ],
} satisfies Record<string, Line[]>;
/** Noises for one moment of a scene. */
export const THROES = {
  /** They have just seen what is coming. */
  gasp: [
    cry('hh2 ah hh', [1.6, 1.8, 1.4], 0.1),
    cry('hh2 eh hh', [1.8, 2, 1.5], 0.1),
    cry('hh2 ih hh', [1.7, 2, 1.6], 0.1),
  ],
  /** Begging. */
  plea: [
    cry('n ow1 _ n ow1 n ow1', [1.7, 1.9, 2.2, 1.9], 0.15),
    cry('n ow1 n ow1 _ n ow1', [1.9, 1.7, 2.1, 1.6], 0.15),
    cry('w ey1 t _ n ow1 n ow1', [1.8, 1.6, 2.1, 1.9], 0.15),
  ],
  whimper: [
    cry('m1 ih m n m', [2, 2.2, 1.9, 1.6], 0.15),
    cry('n1 uh n1 m', [2.1, 1.8, 2, 1.5], 0.15),
    cry('m1 m ih n1', [1.9, 2.3, 2, 1.7], 0.15),
  ],
  /** With something in the throat that shouldn't be. */
  choke: [
    cry('k hh1 g ax k g', [1.5, 1.2, 1.4, 0.9], 0.7),
    cry('g ah g k hh1 g', [1.6, 1.3, 1.1, 1], 0.7),
    cry('k ax g l k hh1 g', [1.4, 1.5, 1.1, 0.9], 0.7),
  ],
  /** Breath through blood. */
  gurgle: [
    cry('g l ah g l uh g l ax l', [1.2, 1, 0.9, 0.7], 0.8),
    cry('ah g l w uh g l ax g', [1.3, 1, 0.8, 0.7], 0.8),
    cry('uh l g ah l g l uh', [1.1, 1.1, 0.8, 0.6], 0.8),
  ],
  /** A scream from inside of something. */
  muffled: [
    cry('m2 n2 m', [2.3, 2.9, 2.6, 1.7], 0.4),
    cry('n2 m2 n', [2.5, 2.8, 2.9, 1.6], 0.4),
    cry('m2 ng2 m', [2.2, 3, 2.5, 1.8], 0.4),
  ],
  /** Higher and longer than any scream in a fight. */
  shriek: [
    cry('ae2 iy2 ae2', [2.6, 3.4, 3.7, 3.2], 0.35),
    cry('hh ah2 ae2 iy2', [2.4, 3.1, 3.8, 3.3], 0.35),
    cry('eh2 ae2 ah2', [2.8, 3.5, 3.6, 2.6], 0.4),
  ],
  laugh: [
    cry('hh ah1 hh ah1 hh ah1 hh ah', [1.7, 1.5, 1.3, 1], 0.1),
    cry('hh eh1 hh ah1 hh ah1', [1.4, 1.6, 1.3, 1], 0.1),
    cry('hh ah hh ah1 hh ao1', [1.3, 1.6, 1.4, 0.9], 0.1),
  ],
  burp: [cry('b uh2 ao2 r uh1', [1.1, 1.2, 0.9, 0.7], 0.9), cry('b ao2 uh2 r ax1', [1, 1.3, 1, 0.6], 0.9)],
  /** Not a person. */
  moo: [cry('m1 uw2 uw2', [0.9, 1.25, 1.1, 0.7], 0.45), cry('m1 ao2 uw2', [1, 1.3, 1.05, 0.65], 0.45)],
} satisfies Record<string, Line[]>;
/** The throat of a steer that has been dead for a while. */
export const STEER: Throat = { pitch: 88, size: 0.62, growl: 0.5, breath: 0.5, speed: 0.72, drive: 2 };
export type Pain = keyof typeof CRIES;
export type Cry = Pain | keyof typeof THROES;
/** From the least to the most pain. A bigger one cuts a smaller one off. */
export const PAIN = Object.keys(CRIES) as Pain[];
