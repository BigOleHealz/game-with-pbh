// The music, as written notes: a track for the menus and one for each arena, and how hard the fight drives it.
// Pure data and maths, so it can be tested in Node. band.ts plays it.
import type { Sim } from './sim.ts';

/** Parts of a track that come in one after another as the fight heats up. */
export const LAYERS = ['base', 'beat', 'lead', 'frenzy'] as const;
export type Layer = (typeof LAYERS)[number];
/** The tension at which each layer starts to be heard, and at which it is at full volume. */
const ENTERS: Record<Layer, [from: number, full: number]> = {
  base: [-1, 0],
  beat: [0.2, 0.34],
  lead: [0.42, 0.6],
  frenzy: [0.7, 0.9],
};
/** How loud a layer is, 0 to 1. */
export function loud(layer: Layer, tension: number) {
  const [from, full] = ENTERS[layer];
  return Math.max(0, Math.min(1, (tension - from) / (full - from)));
}

export type Drum = 'kick' | 'snare' | 'hat' | 'crash' | 'taiko' | 'clap' | 'anvil';
export type Voice = 'guitar' | 'bass' | 'acid' | 'choir' | 'lead' | 'pluck' | 'box';

/** One instrument's line. If it is shorter than the track, it repeats. Bar lines (|) are only for reading. */
type Part = { layer: Layer; vol: number } & (
  | {
      /** One character per step: X hard, x normal, o soft, - nothing. */
      drum: Drum;
      hits: string;
    }
  | {
      /** One word per step: a note, notes at once (E3+G3), `-` to hold the one before, `.` for silence. */
      on: Voice;
      notes: string;
    }
);
export interface Track {
  /** Beats a minute in a calm fight. A tense one is a little faster. */
  bpm: number;
  /** Steps in a bar, four to a beat. */
  bar: number;
  bars: number;
  parts: Part[];
}

/** The same thing `n` times over. */
const x = (n: number, s: string) => Array<string>(n).fill(s).join(' | ');

export const TRACKS = {
  /** A crooked music-box waltz in D minor, with a heart beating under it. */
  menu: {
    bpm: 126,
    bar: 12,
    bars: 16,
    parts: [
      {
        layer: 'base',
        on: 'box',
        vol: 0.5,
        notes: `A5 - - - F5 - - - D5 - - - | E5 - F5 - A5 - - - - - - - | A#5 - - - G5 - - - D5 - - - |
          A5 - - - - - - - F5 - - - | F5 - - - D5 - - - A#4 - - - | D5 - F5 - G5 - - - A#5 - - - |
          A5 - - - E5 - - - C#5 - - - | E5 - - - - - - - . . . . |
          A5 - - - F5 - - - D5 - - - | E5 - F5 - A5 - - - D6 - - - | D6 - - - A#5 - - - G5 - - - |
          A5 - - - F5 - - - D5 - - - | A#5 - - - G5 - - - D#5 - - - | C#5 - - - E5 - - - G5 - - - |
          F5 - - - D5 - - - - - - - | E5 - - - C#5 - - - A4 - - -`,
      },
      {
        layer: 'base',
        on: 'bass',
        vol: 0.42,
        notes: `D2 - - - . . . . . . . . | A1 - - - . . . . . . . . | G1 - - - . . . . . . . . |
          D2 - - - . . . . . . . . | A#1 - - - . . . . . . . . | G1 - - - . . . . . . . . |
          A1 - - - . . . . . . . . | E2 - - - . . . . . . . . |
          D2 - - - . . . . . . . . | A1 - - - . . . . . . . . | G1 - - - . . . . . . . . |
          D2 - - - . . . . . . . . | D#2 - - - . . . . . . . . | A1 - - - . . . . . . . . |
          D2 - - - . . . . . . . . | A1 - - - . . . . . . . .`,
      },
      {
        layer: 'base',
        on: 'choir',
        vol: 0.4,
        notes: `D3+F3+A3 ${'- '.repeat(23)} | D3+G3+A#3 ${'- '.repeat(11)} | D3+F3+A3 ${'- '.repeat(11)} |
          D3+F3+A#3 ${'- '.repeat(11)} | D3+G3+A#3 ${'- '.repeat(11)} | C#3+E3+A3 ${'- '.repeat(23)} |
          D3+F3+A3 ${'- '.repeat(23)} | D3+G3+A#3 ${'- '.repeat(11)} | D3+F3+A3 ${'- '.repeat(11)} |
          D#3+G3+A#3 ${'- '.repeat(11)} | C#3+E3+A3 ${'- '.repeat(11)} | D3+F3+A3 ${'- '.repeat(11)} |
          C#3+E3+A3 ${'- '.repeat(11)}`,
      },
      { layer: 'base', drum: 'taiko', vol: 0.55, hits: 'x-o--------- | ------------' },
      // oom-pah-pah
      {
        layer: 'beat',
        on: 'pluck',
        vol: 0.7,
        notes: `${x(2, '. . . . D4+F4+A4 . . . D4+F4+A4 . . .')} | . . . . D4+G4+A#4 . . . D4+G4+A#4 . . . |
          . . . . D4+F4+A4 . . . D4+F4+A4 . . . | . . . . D4+F4+A#4 . . . D4+F4+A#4 . . . |
          . . . . D4+G4+A#4 . . . D4+G4+A#4 . . . | ${x(2, '. . . . C#4+E4+A4 . . . C#4+E4+A4 . . .')} |
          ${x(2, '. . . . D4+F4+A4 . . . D4+F4+A4 . . .')} | . . . . D4+G4+A#4 . . . D4+G4+A#4 . . . |
          . . . . D4+F4+A4 . . . D4+F4+A4 . . . | . . . . D#4+G4+A#4 . . . D#4+G4+A#4 . . . |
          . . . . C#4+E4+A4 . . . C#4+E4+A4 . . . | . . . . D4+F4+A4 . . . D4+F4+A4 . . . |
          . . . . C#4+E4+A4 . . . C#4+E4+A4 . . .`,
      },
      { layer: 'beat', drum: 'kick', vol: 0.5, hits: 'x-----------' },
      { layer: 'beat', drum: 'hat', vol: 0.6, hits: '----x---x-o-' },
      { layer: 'lead', drum: 'clap', vol: 0.3, hits: '----x---x---' },
      {
        layer: 'lead',
        on: 'lead',
        vol: 0.4,
        notes: `D4 ${'- '.repeat(11)} | F4 ${'- '.repeat(11)} | G4 ${'- '.repeat(11)} | F4 ${'- '.repeat(11)} |
          D4 ${'- '.repeat(11)} | A#4 ${'- '.repeat(11)} | A4 ${'- '.repeat(11)} | G4 ${'- '.repeat(11)} |
          F4 ${'- '.repeat(11)} | A4 ${'- '.repeat(11)} | A#4 ${'- '.repeat(11)} | A4 ${'- '.repeat(11)} |
          G4 ${'- '.repeat(11)} | E4 ${'- '.repeat(11)} | D4 ${'- '.repeat(11)} | C#4 ${'- '.repeat(11)}`,
      },
    ],
  },

  /** The blood lake: war drums, a choir and down-tuned guitars in E minor. */
  lake: {
    bpm: 148,
    bar: 16,
    bars: 16,
    parts: [
      { layer: 'base', drum: 'taiko', vol: 0.45, hits: 'X--o--x---x-xxo- | X--o--x-x-x-xxxx' },
      {
        layer: 'base',
        on: 'choir',
        vol: 0.7,
        notes: `E3+G3+B3 ${'- '.repeat(31)} | F3+A3+C4 ${'- '.repeat(15)} | G3+B3+D4 ${'- '.repeat(15)} |
          E3+G3+B3 ${'- '.repeat(31)} | E3+G3+C4 ${'- '.repeat(15)} | D#3+F#3+B3 ${'- '.repeat(15)}`,
      },
      {
        layer: 'base',
        on: 'bass',
        vol: 0.5,
        notes: `${x(2, 'E1 - - - . . E1 - E1 - - - . . . .')} | F1 - - - . . F1 - F1 - - - . . . . |
          G1 - - - . . G1 - G1 - - - . . . . | ${x(2, 'E1 - - - . . E1 - E1 - - - . . . .')} |
          C2 - - - . . C2 - C2 - - - . . . . | B1 - - - . . B1 - B1 - - - D#2 - - -`,
      },
      {
        layer: 'beat',
        on: 'guitar',
        vol: 0.45,
        notes: `E2 . E2 E2 . . E2 . E2 E2 . . G2 - F2 - | E2 . E2 E2 . . E2 . E2 E2 . . A#2 - A2 - |
          F2 . F2 F2 . . F2 . F2 F2 . . C3 - A2 - | G2 . G2 G2 . . G2 . G2 G2 . . D3 - B2 - |
          E2 . E2 E2 . . E2 . E2 E2 . . G2 - F2 - | E2 . E2 E2 . . E2 . E2 E2 . . A#2 - A2 - |
          C3 . C3 C3 . . C3 . C3 C3 . . G2 - A2 - | B2 . B2 B2 . . B2 . B2 - - - D#3 - - -`,
      },
      { layer: 'beat', drum: 'kick', vol: 0.7, hits: 'X-xx--x-x-xx----' },
      { layer: 'beat', drum: 'snare', vol: 1, hits: `${x(3, '----X-------X---')} | ----X-------X-xx` },
      { layer: 'beat', drum: 'hat', vol: 0.7, hits: 'x-o-x-o-x-o-x-o-' },
      { layer: 'beat', drum: 'crash', vol: 0.6, hits: `X--------------- | ${x(7, '-'.repeat(16))}` },
      {
        layer: 'lead',
        on: 'lead',
        vol: 0.65,
        notes: `E5 - - - B4 - - - G4 - A4 - B4 - - - | B4 - - - A4 - - - G4 - - - F#4 - - - |
          F4 - A4 - C5 - - - A4 - C5 - F5 - - - | D5 - - - B4 - - - G4 - - - B4 - - - |
          E5 - - - B4 - - - G4 - A4 - B4 - - - | E5 - - - F#5 - - - G5 - - - - - - - |
          E5 - - - C5 - - - G4 - - - C5 - - - | D#5 - - - F#5 - - - B4 - - - D#5 - - - |
          E5 - G5 - B5 - - - A5 - G5 - F#5 - E5 - | B4 - - - E5 - - - D#5 - - - E5 - - - |
          F5 - - - E5 - F5 - A5 - - - F5 - - - | G5 - - - F#5 - G5 - B5 - - - G5 - - - |
          E5 - G5 - B5 - - - A5 - G5 - F#5 - E5 - | G5 - - - F#5 - - - E5 - - - B4 - - - |
          C5 - E5 - G5 - - - E5 - - - C5 - - - | B4 - D#5 - F#5 - - - A5 - - - F#5 - D#5 -`,
      },
      { layer: 'frenzy', drum: 'kick', vol: 0.6, hits: '-x--xx-x-x--xxxx' },
      { layer: 'frenzy', drum: 'hat', vol: 0.6, hits: '-x-x-x-x-x-x-x-x' },
      { layer: 'frenzy', drum: 'crash', vol: 0.5, hits: `x--------------- | ----------------` },
      {
        layer: 'frenzy',
        on: 'pluck',
        vol: 0.9,
        notes: `${x(2, 'E5 B4 G4 B4 E5 B4 G4 B4 E5 B4 G4 B4 G5 E5 B4 G4')} |
          F5 C5 A4 C5 F5 C5 A4 C5 F5 C5 A4 C5 A5 F5 C5 A4 | G5 D5 B4 D5 G5 D5 B4 D5 G5 D5 B4 D5 B5 G5 D5 B4 |
          ${x(2, 'E5 B4 G4 B4 E5 B4 G4 B4 E5 B4 G4 B4 G5 E5 B4 G4')} |
          G5 E5 C5 E5 G5 E5 C5 E5 G5 E5 C5 E5 C6 G5 E5 C5 | F#5 D#5 B4 D#5 F#5 D#5 B4 D#5 F#5 D#5 B4 D#5 B5 A5 F#5 D#5`,
      },
    ],
  },

  /** The slaughterhouse in the sky: a night drive in A minor, with meat hooks for cymbals. */
  abattoir: {
    bpm: 164,
    bar: 16,
    bars: 16,
    parts: [
      { layer: 'base', drum: 'kick', vol: 0.75, hits: 'x---x---x---x---' },
      // it leaves room for the kick, which is what makes it roll
      {
        layer: 'base',
        on: 'acid',
        vol: 0.45,
        notes: `${x(2, '. A1 A1 A1 . A1 A2 A1 . A1 A1 A1 . A1 A1 G1')} | . C2 C2 C2 . C2 C3 C2 . C2 C2 C2 . C2 C2 D2 |
          . G1 G1 G1 . G1 G2 G1 . G1 G1 G1 . G1 G1 E1 | ${x(2, '. F1 F1 F1 . F1 F2 F1 . F1 F1 F1 . F1 F1 F1')} |
          . G1 G1 G1 . G1 G2 G1 . G1 G1 G1 . G1 G1 G1 | . E1 E1 E1 . E1 E2 E1 . E1 E1 E1 . E1 G#1 B1`,
      },
      {
        layer: 'base',
        on: 'choir',
        vol: 0.6,
        notes: `C3+E3+A3 ${'- '.repeat(31)} | C3+E3+G3 ${'- '.repeat(15)} | B2+D3+G3 ${'- '.repeat(15)} |
          C3+F3+A3 ${'- '.repeat(31)} | D3+G3+B3 ${'- '.repeat(15)} | B2+E3+G#3 ${'- '.repeat(15)}`,
      },
      { layer: 'beat', drum: 'clap', vol: 0.7, hits: `${x(3, '----X-------X---')} | ----X--o----X-xx` },
      { layer: 'beat', drum: 'snare', vol: 0.8, hits: '----x-------x---' },
      { layer: 'beat', drum: 'hat', vol: 0.7, hits: 'o-X-o-X-o-X-o-Xo' },
      { layer: 'beat', drum: 'anvil', vol: 0.5, hits: 'X--x--x--------- | X--x--x---x--x--' },
      { layer: 'beat', drum: 'crash', vol: 0.6, hits: `X--------------- | ${x(7, '-'.repeat(16))}` },
      {
        layer: 'beat',
        on: 'pluck',
        vol: 0.75,
        notes: `${x(2, 'A3+C4+E4 . . A3+C4+E4 . . A3+C4+E4 . . . . . . . . .')} |
          G3+C4+E4 . . G3+C4+E4 . . G3+C4+E4 . . . . . . . . . | G3+B3+D4 . . G3+B3+D4 . . G3+B3+D4 . . . . . . . . . |
          ${x(2, 'A3+C4+F4 . . A3+C4+F4 . . A3+C4+F4 . . . . . . . . .')} |
          B3+D4+G4 . . B3+D4+G4 . . B3+D4+G4 . . . . . . . . . | B3+E4+G#4 . . B3+E4+G#4 . . B3+E4+G#4 . . . . . . . . .`,
      },
      {
        layer: 'lead',
        on: 'lead',
        vol: 0.7,
        notes: `A4 - - A4 - - C5 - D5 - C5 - A4 - - - | E5 - - E5 - - D5 - C5 - A4 - G4 - - - |
          G4 - - C5 - - E5 - G5 - E5 - C5 - - - | D5 - - B4 - - G4 - B4 - D5 - G5 - - - |
          A4 - - C5 - - F5 - E5 - C5 - A4 - - - | F5 - - E5 - - C5 - A4 - C5 - F5 - - - |
          G5 - - D5 - - B4 - D5 - G5 - A5 - - - | G#5 - - E5 - - B4 - E5 - G#5 - B5 - - - |
          A5 - - - - - - - E5 - - - C5 - - - | D5 - - - C5 - - - A4 - - - E5 - - - |
          G5 - - - - - - - E5 - - - C5 - - - | D5 - - - B4 - - - D5 - - - G5 - - - |
          F5 - - - - - - - C5 - - - A4 - - - | C5 - - - F5 - - - A5 - - - F5 - - - |
          G5 - - - - - - - D5 - - - B4 - - - | E5 - - - G#5 - - - B5 - - - G#5 - - -`,
      },
      {
        layer: 'frenzy',
        on: 'pluck',
        vol: 0.9,
        notes: `${x(2, 'A4 C5 E5 A5 E5 C5 A4 C5 E5 A5 C6 A5 E5 C5 A4 E5')} |
          G4 C5 E5 G5 E5 C5 G4 C5 E5 G5 C6 G5 E5 C5 G4 E5 | G4 B4 D5 G5 D5 B4 G4 B4 D5 G5 B5 G5 D5 B4 G4 D5 |
          ${x(2, 'A4 C5 F5 A5 F5 C5 A4 C5 F5 A5 C6 A5 F5 C5 A4 F5')} |
          B4 D5 G5 B5 G5 D5 B4 D5 G5 B5 D6 B5 G5 D5 B4 G5 | B4 E5 G#5 B5 G#5 E5 B4 E5 G#5 B5 E6 B5 G#5 E5 B4 G#5`,
      },
      { layer: 'frenzy', drum: 'snare', vol: 0.8, hits: `${x(3, '--o--o-o--o--o-o')} | o-o-x-x-xxxxXXXX` },
      { layer: 'frenzy', drum: 'hat', vol: 0.7, hits: '-x-x-x-x-x-x-x-x' },
      { layer: 'frenzy', drum: 'crash', vol: 0.6, hits: `x--------------- | ----------------` },
      { layer: 'frenzy', drum: 'kick', vol: 0.5, hits: '------x-------x-' },
    ],
  },
  /** A circus gallop in C minor, played by a barrel organ that has lost its mind. */
  carnival: {
    bpm: 172,
    bar: 16,
    bars: 16,
    parts: [
      { layer: 'base', drum: 'kick', vol: 0.6, hits: 'x-------x-------' },
      {
        layer: 'base',
        on: 'bass',
        vol: 0.5,
        notes: `${x(2, 'C2 - - . . . . . G1 - - . . . . .')} | ${x(2, 'G1 - - . . . . . D2 - - . . . . .')} |
          ${x(2, 'G1 - - . . . . . D2 - - . . . . .')} | ${x(2, 'C2 - - . . . . . G1 - - . . . . .')} |
          ${x(2, 'F1 - - . . . . . C2 - - . . . . .')} | ${x(2, 'C2 - - . . . . . D#2 - - . . . . .')} |
          G#1 - - . . . . . D#2 - - . . . . . | G1 - - . . . . . B1 - - . . . . . |
          C2 - - . . . . . G1 - - . . . . . | G1 - - . A1 - - . B1 - - . D2 - - .`,
      },
      {
        layer: 'base',
        on: 'choir',
        vol: 0.4,
        notes: `C3+D#3+G3 ${'- '.repeat(31)} | B2+D3+G3 ${'- '.repeat(31)} | B2+F3+G3 ${'- '.repeat(31)} |
          C3+D#3+G3 ${'- '.repeat(31)} | C3+F3+G#3 ${'- '.repeat(31)} | C3+D#3+G3 ${'- '.repeat(31)} |
          C3+D#3+F#3 ${'- '.repeat(15)} | B2+D3+F3 ${'- '.repeat(15)} | C3+D#3+G3 ${'- '.repeat(15)} | B2+D3+F3 ${'- '.repeat(15)}`,
      },
      {
        layer: 'base',
        on: 'box',
        vol: 0.62,
        notes: `C5 . D#5 . G5 . D#5 . C6 - B5 - C6 - - - | G5 . D#5 . C5 . G4 . A5 - G#5 - G5 - - - |
          F5 . D5 . B4 . D5 . G#5 - G5 - F5 - D5 - | G5 F5 D5 B4 G5 F5 D5 B4 G#5 - G5 - - - - - |
          B4 . D5 . F5 . D5 . B5 - A#5 - B5 - - - | F5 . D5 . B4 . G4 . G#5 - G5 - F#5 - F5 - |
          D#5 . G5 . C6 . G5 . D#6 - D6 - C6 - G5 - | C6 C5 C6 C5 B5 B4 B5 B4 C6 - - - . . . . |
          G#5 - - G5 - - F5 - C6 - - - G#5 - - - | F5 - - G5 - - G#5 - F6 - - - C6 - - - |
          G5 - - F#5 - - G5 - D#6 - - - C6 - - - | G5 D#5 C5 D#5 G5 D#5 C5 D#5 C6 - - - G5 - - - |
          F#5 . G#5 . C6 . G#5 . F#5 - D#5 - C5 - D#5 - | F5 . G5 . B5 . G5 . F5 - D5 - B4 - G4 - |
          C5 . . . G5 . . . C6 . C6 . C6 . . . | B5 A#5 A5 G#5 G5 F#5 F5 E5 D#5 D5 C#5 C5 B4 - - -`,
      },
      { layer: 'beat', drum: 'snare', vol: 0.75, hits: `${x(3, '----x-------x---')} | ----x--o----x-xx` },
      { layer: 'beat', drum: 'hat', vol: 0.55, hits: '--x---x---x---x-' },
      { layer: 'beat', drum: 'crash', vol: 0.55, hits: `X--------------- | ${x(7, '-'.repeat(16))}` },
      // the pah of the oom-pah
      {
        layer: 'beat',
        on: 'pluck',
        vol: 0.8,
        notes: `${x(2, '. . . . G4+C5+D#5 . . . . . . . G4+C5+D#5 . . .')} | ${x(4, '. . . . G4+B4+F5 . . . . . . . G4+B4+F5 . . .')} |
          ${x(2, '. . . . G4+C5+D#5 . . . . . . . G4+C5+D#5 . . .')} | ${x(2, '. . . . G#4+C5+F5 . . . . . . . G#4+C5+F5 . . .')} |
          ${x(2, '. . . . G4+C5+D#5 . . . . . . . G4+C5+D#5 . . .')} | . . . . G#4+C5+F#5 . . . . . . . G#4+C5+F#5 . . . |
          . . . . G4+B4+F5 . . . . . . . G4+B4+F5 . . . | . . . . G4+C5+D#5 . . . . . . . G4+C5+D#5 . . . |
          . . . . G4+B4+F5 . . . . . . . G4+B4+F5 . . .`,
      },
      // laughs on the way down
      {
        layer: 'lead',
        on: 'lead',
        vol: 0.62,
        notes: `C5 - - - - - D5 - D#5 - - - G5 - - - | D#5 - D5 - C5 - - - - - - - . . . . |
          B4 - - - - - C5 - D5 - - - F5 - - - | G#5 . G5 . F5 . D5 . B4 - - - . . . . |
          D5 - - - - - D#5 - F5 - - - G#5 - - - | G5 - F5 - D5 - - - - - - - . . . . |
          C5 - - - - - G5 - D#5 - - - C6 - - - | B5 . C6 . B5 . C6 . G5 - - - . . . . |
          F5 - - - - - G5 - G#5 - - - C6 - - - | C6 - A#5 - G#5 - - - F5 - - - - - - - |
          D#5 - - - - - F5 - G5 - - - C6 - - - | D#6 . D6 . C6 . G5 . D#5 - - - - - - - |
          C6 - - - G#5 - - - F#5 - - - D#5 - - - | B5 - - - G5 - - - F5 - - - D5 - - - |
          C5 - D#5 - G5 - C6 - D#6 - - - C6 - - - | B5 . . B5 . . B5 . G5 - - - . . . .`,
      },
      {
        layer: 'frenzy',
        on: 'pluck',
        vol: 0.85,
        notes: `${x(2, 'C5 G5 D#5 G5 C5 G5 D#5 G5 C6 G5 D#5 G5 C6 B5 C6 G5')} | ${x(4, 'B4 G5 D5 G5 B4 G5 D5 G5 F5 G5 D5 G5 G#5 G5 F5 D5')} |
          ${x(2, 'C5 G5 D#5 G5 C5 G5 D#5 G5 C6 G5 D#5 G5 D#6 D6 C6 G5')} | ${x(2, 'C5 G#5 F5 G#5 C5 G#5 F5 G#5 C6 G#5 F5 G#5 F6 C6 G#5 F5')} |
          ${x(2, 'C5 G5 D#5 G5 C5 G5 D#5 G5 C6 G5 D#5 G5 D#6 D6 C6 G5')} | C5 G#5 F#5 G#5 C5 G#5 F#5 G#5 C6 G#5 F#5 G#5 D#6 C6 G#5 F#5 |
          B4 G5 F5 G5 B4 G5 F5 G5 B5 G5 F5 G5 D6 B5 G5 F5 | C5 D#5 G5 C6 C5 D#5 G5 C6 C5 D#5 G5 C6 D#6 C6 G5 D#5 |
          B5 A#5 B5 A#5 A5 G#5 A5 G#5 G5 F#5 G5 F#5 F5 E5 D#5 D5`,
      },
      { layer: 'frenzy', drum: 'snare', vol: 0.75, hits: `${x(3, 'o-oo--oo-ooo--oo')} | x-xxx-xxxxxxXXXX` },
      { layer: 'frenzy', drum: 'hat', vol: 0.6, hits: 'x-x-x-x-x-x-x-x-' },
      { layer: 'frenzy', drum: 'anvil', vol: 0.45, hits: `----X------X---- | ----X-------X-X-` },
      { layer: 'frenzy', drum: 'kick', vol: 0.5, hits: '----x-------x---' },
    ],
  },
  /** A pulse, a machine that listens to it, and a march for people in rubber gloves, in F minor. */
  theatre: {
    bpm: 144,
    bar: 16,
    bars: 16,
    parts: [
      // lub, dub
      { layer: 'base', drum: 'kick', vol: 0.75, hits: 'x--o------------' },
      {
        layer: 'base',
        on: 'bass',
        vol: 0.55,
        notes: `${x(4, 'F1 - - F1 - - . . . . F1 . G#1 - . .')} | ${x(2, 'C#2 - - C#2 - - . . . . C#2 . C2 - . .')} |
          ${x(2, 'A#1 - - A#1 - - . . . . A#1 . C2 - . .')} | ${x(4, 'F1 - - F1 - - . . . . F1 . D#2 - . .')} |
          ${x(2, 'C#2 - - C#2 - - . . . . C#2 . A#1 - . .')} | ${x(2, 'C2 - - C2 - - . . . . C2 . E2 - . .')}`,
      },
      {
        layer: 'base',
        on: 'choir',
        vol: 0.42,
        notes: `F3+G#3+C4 ${'- '.repeat(63)} | F3+G#3+C#4 ${'- '.repeat(31)} | F3+A#3+C#4 ${'- '.repeat(31)} |
          F3+G#3+C4 ${'- '.repeat(63)} | F3+G#3+C#4 ${'- '.repeat(31)} | E3+G3+C4 ${'- '.repeat(31)}`,
      },
      // the monitor, which skips one when it feels like it
      {
        layer: 'base',
        on: 'box',
        vol: 0.5,
        notes: `${x(3, 'C6 - . . . . . . C6 - . . . . . .')} | C6 - . . . . . . C6 - . C6 . . C6 - |
          ${x(3, 'C#6 - . . . . . . C#6 - . . . . . .')} | A#5 - . . . . . . . . . . C6 . C6 . |
          ${x(3, 'C6 - . . . . . . C6 - . . . . . .')} | G#5 - . . . . . . C6 - . C6 . . C6 - |
          ${x(2, 'C#6 - . . . . . . C#6 - . . . . . .')} | G5 - . . . . . . C6 - . . . . . . | C6 ${'- '.repeat(12)} . . .`,
      },
      { layer: 'beat', drum: 'kick', vol: 0.6, hits: '----x---x---x---' },
      { layer: 'beat', drum: 'clap', vol: 0.55, hits: `${x(3, '----x-------x---')} | ----x-------x-ox` },
      { layer: 'beat', drum: 'hat', vol: 0.55, hits: '--x---x---x---xo' },
      {
        layer: 'beat',
        drum: 'anvil',
        vol: 0.3,
        hits: `---------------- | ----------x----- | ---------------- | ------x---x-----`,
      },
      {
        layer: 'beat',
        on: 'acid',
        vol: 0.55,
        notes: `${x(4, 'F2 . F2 F3 . F2 G#2 . F2 . C3 . F2 D#3 . C3')} | ${x(2, 'C#2 . C#2 C#3 . C#2 F2 . C#2 . G#2 . C#2 C3 . G#2')} |
          ${x(2, 'A#1 . A#1 A#2 . A#1 C#2 . A#1 . F2 . A#1 G#2 . F2')} | ${x(4, 'F2 . F2 F3 . F2 G#2 . F2 . C3 . F2 D#3 . C3')} |
          ${x(2, 'C#2 . C#2 C#3 . C#2 F2 . C#2 . G#2 . C#2 C3 . G#2')} | ${x(2, 'C2 . C2 C3 . C2 E2 . C2 . G2 . C2 A#2 . G2')}`,
      },
      {
        layer: 'lead',
        on: 'lead',
        vol: 0.6,
        notes: `F4 - - . F4 - G4 - G#4 - - - C5 - - - | A#4 - G#4 - G4 - - - F4 - - - . . . . |
          F4 - - . F4 - G4 - G#4 - - - D#5 - - - | C5 - - - - - - - . . C5 - A#4 - G#4 - |
          C#5 - - . C#5 - C5 - A#4 - - - G#4 - - - | F4 - - - G#4 - - - C#5 - - - F5 - - - |
          E5 - F5 - E5 - C#5 - A#4 - - - G4 - - - | G#4 - - - - - A#4 - C5 - - - . . . . |
          F5 - - . F5 - E5 - F5 - - - C5 - - - | D#5 - C#5 - C5 - - - G#4 - - - . . . . |
          F5 - - . F5 - G5 - G#5 - - - F5 - - - | C6 - - - - - - - . . A#5 - G#5 - G5 - |
          G#5 - - . G#5 - F5 - C#5 - - - F5 - - - | G#5 - G5 - F5 - C#5 - A#4 - - - - - - - |
          G5 - - . G5 - E5 - C5 - - - E5 - - - | A#5 - G#5 - G5 - E5 - C5 - - - . . . .`,
      },
      {
        layer: 'frenzy',
        on: 'guitar',
        vol: 0.6,
        notes: `${x(4, 'F2+C3 . F2+C3 F2+C3 . . F2+C3 . F2+C3 . F2+C3 F2+C3 . . G#2+D#3 -')} | ${x(2, 'C#2+G#2 . C#2+G#2 C#2+G#2 . . C#2+G#2 . C#2+G#2 . C#2+G#2 C#2+G#2 . . C3+G3 -')} |
          ${x(2, 'A#1+F2 . A#1+F2 A#1+F2 . . A#1+F2 . A#1+F2 . A#1+F2 A#1+F2 . . C2+G2 -')} | ${x(4, 'F2+C3 . F2+C3 F2+C3 . . F2+C3 . F2+C3 . F2+C3 F2+C3 . . D#2+A#2 -')} |
          ${x(2, 'C#2+G#2 . C#2+G#2 C#2+G#2 . . C#2+G#2 . C#2+G#2 . C#2+G#2 C#2+G#2 . . A#1+F2 -')} | ${x(2, 'C2+G2 . C2+G2 C2+G2 . . C2+G2 . C2+G2 . C2+G2 C2+G2 . . E2+B2 -')}`,
      },
      {
        layer: 'frenzy',
        on: 'pluck',
        vol: 0.7,
        notes: `${x(4, 'F5 C5 G#5 C5 C6 C5 G#5 C5 F5 C5 G#5 C5 D#6 C6 G#5 C5')} | ${x(2, 'F5 C#5 G#5 C#5 C#6 C#5 G#5 C#5 F5 C#5 G#5 C#5 F5 C#6 G#5 C#5')} |
          ${x(2, 'F5 C#5 A#5 C#5 C#6 C#5 A#5 C#5 F5 C#5 A#5 C#5 F5 C#6 A#5 C#5')} | ${x(4, 'F5 C5 G#5 C5 C6 C5 G#5 C5 F5 C5 G#5 C5 D#6 C6 G#5 C5')} |
          ${x(2, 'F5 C#5 G#5 C#5 C#6 C#5 G#5 C#5 F5 C#5 G#5 C#5 F5 C#6 G#5 C#5')} | ${x(2, 'E5 C5 G5 C5 C6 C5 G5 C5 E5 C5 A#5 C5 G5 C6 A#5 G5')}`,
      },
      { layer: 'frenzy', drum: 'snare', vol: 0.75, hits: `${x(3, '--o-x-o--o-ox-o-')} | x-x-x-xxxxxxXXXX` },
      { layer: 'frenzy', drum: 'hat', vol: 0.6, hits: 'x-xxx-xxx-xxx-xx' },
      { layer: 'frenzy', drum: 'crash', vol: 0.55, hits: `x--------------- | ${x(3, '-'.repeat(16))}` },
      { layer: 'frenzy', drum: 'kick', vol: 0.5, hits: '--x---x---x---xx' },
    ],
  },
} satisfies Record<string, Track>;
export type TrackId = keyof typeof TRACKS;

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** A note's pitch in Hz: A4 is 440. */
export function pitch(note: string) {
  const [, name, octave] = /^([A-G]#?)(\d)$/.exec(note) ?? [],
    n = NAMES.indexOf(name);
  if (n < 0) throw new Error(`no such note: ${note}`);
  return 440 * 2 ** (Number(octave) - 4 + (n - 9) / 12);
}

/** Something to play. `len` is in steps. */
export type Hit = { layer: Layer; vol: number } & (
  { drum: Drum } | { on: Voice; pitches: number[]; len: number }
);
const HARD: Record<string, number> = { X: 1, x: 0.75, o: 0.4 };

/** What to play on each step of a track, from its first to its last. */
export function compile({ bar, bars, parts }: Track): Hit[][] {
  const steps: Hit[][] = Array.from({ length: bar * bars }, () => []);
  for (const p of parts) {
    const text = 'drum' in p ? p.hits : p.notes,
      line = 'drum' in p ? [...text.replace(/[\s|]/g, '')] : text.replace(/\|/g, ' ').trim().split(/\s+/);
    if (!line.length || steps.length % line.length || line.length % bar)
      throw new Error(`${line.length} steps don't fit ${bars} bars of ${bar}: ${text.slice(0, 40)}`);
    steps.forEach((hits, i) => {
      const at = i % line.length,
        s = line[at],
        { layer } = p;
      if (s === '-' || s === '.') return;
      if ('drum' in p) {
        if (!HARD[s]) throw new Error(`no such hit: ${s}`);
        hits.push({ layer, vol: p.vol * HARD[s], drum: p.drum });
        return;
      }
      let len = 1;
      while (line[at + len] === '-') len++;
      hits.push({ layer, vol: p.vol, on: p.on, pitches: s.split('+').map(pitch), len });
    });
  }
  return steps;
}

/** How tense the fight is, 0 to 1. `blood` is how much has been spilled this match, 0 to 1, and `ultimate`
 *  whether one is under way. */
export function tension(
  s: Pick<Sim, 'phase' | 'clock' | 'sudden'> & { f: readonly { hp: number; wins: number }[] },
  blood = 0,
  ultimate = false,
) {
  if (s.phase === 'dizzy' || s.phase === 'finisher' || ultimate) return 1;
  // drums only, while the round is announced or over
  if (s.phase !== 'fight') return 0.12;
  const hurt = Math.max(0, Math.min(1, (100 - Math.min(...s.f.map((f) => f.hp))) / 80)),
    final = s.sudden || s.f.every((f) => f.wins > 0);
  return Math.min(1, 0.36 + 0.36 * hurt + (final ? 0.2 : 0) + (s.clock <= 600 ? 0.12 : 0) + 0.1 * blood);
}
